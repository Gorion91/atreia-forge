import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  Copy,
  Download,
  FolderOpen,
  Link2,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  buildShareListUrl,
  decodeCraftingList,
  encodeCraftingList,
  type DecodedCraftingList,
} from '../domain/craftingListCodec';
import type { CharacterProfile, CraftingPreset, QueueEntry, Recipe } from '../domain/types';
import type { Translations } from '../i18n/translations';
import { NativeDialog } from './NativeDialog';

export type ListsModalTab = 'saved' | 'import' | 'share';

interface CraftingListsModalProps {
  open: boolean;
  initialTab: ListsModalTab;
  initialImportCode?: string;
  onClose: () => void;
  t: Translations;
  profile: CharacterProfile;
  recipes: Recipe[];
  onSaveList: (name: string, note?: string) => void;
  onUpdateActiveList: () => void;
  onLoadList: (presetId: string) => void;
  onMergeList: (presetId: string) => void;
  onDeleteList: (presetId: string) => void;
  onImportDecoded: (
    decoded: DecodedCraftingList,
    action: 'load_and_save' | 'load_only' | 'merge'
  ) => void;
}

export function CraftingListsModal({
  open,
  initialTab,
  initialImportCode,
  onClose,
  t,
  profile,
  recipes,
  onSaveList,
  onUpdateActiveList,
  onLoadList,
  onMergeList,
  onDeleteList,
  onImportDecoded,
}: CraftingListsModalProps) {
  const [tab, setTab] = useState<ListsModalTab>(initialTab);
  const [prevOpen, setPrevOpen] = useState(open);
  const [newName, setNewName] = useState('');
  const [newNote, setNewNote] = useState('');
  const [shareName, setShareName] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [importInput, setImportInput] = useState('');
  const [adaptFaction, setAdaptFaction] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const recipesById = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);
  const activeList = useMemo(
    () => profile.presets.find((p) => p.id === profile.activeListId) || null,
    [profile.presets, profile.activeListId]
  );

  // Sync active tab synchronously when modal opens so the first painted frame always matches initialTab
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setTab(initialTab);
      if (initialImportCode) setImportInput(initialImportCode);
      if (initialTab === 'share') {
        setShareName(activeList?.name || 'Ludra Raid Prep');
        setShareNote(activeList?.note || '');
      }
    }
  }

  useEffect(() => {
    if (open && initialImportCode) {
      setImportInput(initialImportCode);
      setTab('import');
    }
  }, [open, initialImportCode]);

  const copyText = async (text: string, badgeKey: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(badgeKey);
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === badgeKey ? null : cur));
    }, 2000);
  };

  const liveShareCode = useMemo(() => {
    if (profile.queue.length === 0) return '';
    return encodeCraftingList({
      name: shareName.trim() || activeList?.name || 'Crafting List',
      note: shareNote.trim() || undefined,
      faction: profile.faction,
      queue: profile.queue,
    });
  }, [profile.queue, profile.faction, shareName, shareNote, activeList?.name]);

  const decodedPreview = useMemo(() => {
    if (!importInput.trim()) return { ok: null as DecodedCraftingList | null, error: false };
    try {
      const res = decodeCraftingList(importInput, recipes, {
        targetFaction: profile.faction,
        adaptFaction,
      });
      return { ok: res, error: false };
    } catch {
      return { ok: null, error: true };
    }
  }, [importInput, recipes, profile.faction, adaptFaction]);

  const renderQueuePreviewChips = (queue: QueueEntry[]) => {
    const shown = queue.slice(0, 5);
    const rest = queue.length - shown.length;
    return (
      <div className="mt-1.5 flex flex-wrap gap-1">
        {shown.map((q) => {
          const rec = recipesById.get(q.recipeId);
          return (
            <span
              key={`${q.id}-${q.recipeId}`}
              className="inline-flex items-center gap-1 rounded bg-slate-900/90 px-1.5 py-0.5 text-[10px] text-slate-300 ring-1 ring-slate-800"
            >
              <strong className="font-mono-num text-slate-100">{q.quantity}×</strong>
              <span className="max-w-[160px] truncate">{rec?.name ?? q.recipeId}</span>
            </span>
          );
        })}
        {rest > 0 && (
          <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] text-slate-400">
            +{rest}
          </span>
        )}
      </div>
    );
  };

  const handleSaveCurrent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || profile.queue.length === 0) return;
    onSaveList(newName.trim(), newNote.trim() || undefined);
    setNewName('');
    setNewNote('');
  };

  const handleCopyPresetCode = (preset: CraftingPreset, asLink: boolean) => {
    const code = encodeCraftingList({
      name: preset.name,
      note: preset.note,
      faction: profile.faction,
      queue: preset.queue,
    });
    const text = asLink ? buildShareListUrl(code) : code;
    void copyText(text, `${preset.id}-${asLink ? 'link' : 'code'}`);
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title={t.listsModalTitle}
      closeLabel={t.close}
    >
      <div className="flex flex-col gap-4">
        {/* Modal tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-3">
          {(
            [
              { id: 'saved', label: `${t.listsTabSaved} (${profile.presets.length})`, icon: FolderOpen },
              { id: 'import', label: t.listsTabImport, icon: Download },
              { id: 'share', label: t.listsTabShare, icon: Share2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition"
                style={
                  active
                    ? {
                        background: 'var(--accent-soft)',
                        color: 'var(--accent-primary)',
                        boxShadow: 'inset 0 0 0 1px var(--accent-border)',
                      }
                    : { color: 'var(--text-muted)' }
                }
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: SAVED CRAFTING LISTS */}
        {tab === 'saved' && (
          <div className="flex flex-col gap-4">
            {profile.queue.length > 0 && (
              <form
                onSubmit={handleSaveCurrent}
                className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/75 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    {t.savePreset} ({profile.queue.length} items)
                  </span>
                  {activeList && (
                    <button
                      type="button"
                      onClick={() => onUpdateActiveList()}
                      className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                    >
                      {t.updateActiveListBtn}: {activeList.name}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={t.presetNamePlaceholder}
                    className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder={t.listNotePlaceholder}
                    className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!newName.trim()}
                  className="inline-flex w-fit items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40"
                  style={{ background: 'var(--accent-primary)' }}
                >
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.savePreset}
                </button>
              </form>
            )}

            {profile.presets.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
                {t.noPresets}
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {profile.presets.map((pr) => {
                  const isActive = pr.id === profile.activeListId;
                  return (
                    <div
                      key={pr.id}
                      className="rounded-xl border bg-slate-950/80 p-3.5"
                      style={{
                        borderColor: isActive ? 'var(--accent-border)' : 'rgba(51, 65, 85, 0.5)',
                      }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-100">{pr.name}</h3>
                            {isActive && (
                              <span
                                className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                                style={{
                                  background: 'var(--accent-soft)',
                                  color: 'var(--accent-primary)',
                                }}
                              >
                                {t.activeListBadge}
                              </span>
                            )}
                          </div>
                          {pr.note && <p className="mt-0.5 text-[11px] text-slate-400">{pr.note}</p>}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onLoadList(pr.id);
                              onClose();
                            }}
                            className="rounded-lg px-2.5 py-1 text-xs font-bold text-slate-950"
                            style={{ background: 'var(--accent-primary)' }}
                          >
                            {t.loadPreset}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onMergeList(pr.id);
                              onClose();
                            }}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-slate-200 hover:border-slate-500"
                          >
                            {t.mergeToQueueBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyPresetCode(pr, false)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-slate-200 hover:border-slate-500"
                          >
                            {copiedId === `${pr.id}-code` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-slate-400" />
                            )}
                            {copiedId === `${pr.id}-code` ? t.copiedLabel : t.copyCodeBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyPresetCode(pr, true)}
                            title={t.copyLinkBtn}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-slate-300 hover:border-slate-500"
                          >
                            {copiedId === `${pr.id}-link` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Link2 className="h-3.5 w-3.5 text-slate-400" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteList(pr.id)}
                            aria-label={`${t.deletePreset} ${pr.name}`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {renderQueuePreviewChips(pr.queue)}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: IMPORT SHAREABLE CODE */}
        {tab === 'import' && (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-slate-400">{t.importCodeHint}</p>
            <textarea
              rows={3}
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
              placeholder={t.importCodePlaceholder}
              className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#070b14] p-3 text-xs text-slate-100 placeholder:text-slate-500"
            />

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={adaptFaction}
                onChange={(e) => setAdaptFaction(e.target.checked)}
              />
              {t.adaptFactionToggle}
            </label>

            {decodedPreview.error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.invalidListCodeError}</span>
              </div>
            )}

            {decodedPreview.ok && (
              <div className="flex flex-col gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/5 p-3.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-100">{decodedPreview.ok.name}</h3>
                    <span className="font-mono-num rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      {decodedPreview.ok.entries.length} items
                    </span>
                  </div>
                  {decodedPreview.ok.note && (
                    <p className="mt-0.5 text-xs text-slate-400">{decodedPreview.ok.note}</p>
                  )}
                </div>

                <div className="flex max-h-48 flex-col gap-1 overflow-y-auto pr-1">
                  {decodedPreview.ok.entries.map((entry) => (
                    <div
                      key={entry.recipe.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full rarity-dot-${entry.recipe.rarity}`}
                          aria-hidden="true"
                        />
                        <span className={`truncate font-semibold rarity-${entry.recipe.rarity}`}>
                          {entry.recipe.name}
                        </span>
                        <span className="text-[10px] text-slate-500">{entry.recipe.profession}</span>
                        {entry.adaptedForFaction && (
                          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-sky-300">
                            {t.adaptedFactionBadge}
                          </span>
                        )}
                      </div>
                      <span className="font-mono-num shrink-0 font-bold text-slate-100">
                        ×{entry.quantity}
                      </span>
                    </div>
                  ))}
                </div>

                {decodedPreview.ok.missingRecipeIds.length > 0 && (
                  <p className="text-[11px] text-amber-300">
                    {t.missingRecipesWarning} {decodedPreview.ok.missingRecipeIds.join(', ')}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={decodedPreview.ok.entries.length === 0}
                    onClick={() => {
                      onImportDecoded(decodedPreview.ok!, 'load_and_save');
                      setImportInput('');
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold text-slate-950 disabled:opacity-40"
                    style={{ background: 'var(--accent-primary)' }}
                  >
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.importLoadAndSaveBtn}
                  </button>
                  <button
                    type="button"
                    disabled={decodedPreview.ok.entries.length === 0}
                    onClick={() => {
                      onImportDecoded(decodedPreview.ok!, 'load_only');
                      setImportInput('');
                      onClose();
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500 disabled:opacity-40"
                  >
                    {t.importLoadOnlyBtn}
                  </button>
                  <button
                    type="button"
                    disabled={decodedPreview.ok.entries.length === 0}
                    onClick={() => {
                      onImportDecoded(decodedPreview.ok!, 'merge');
                      setImportInput('');
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.importMergeBtn}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SHARE CURRENT QUEUE */}
        {tab === 'share' && (
          <div className="flex flex-col gap-3">
            {profile.queue.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-400">
                {t.shareEmptyQueueHint}
              </p>
            ) : (
              <>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    {t.shareCodeTitle}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">{t.shareCodeHint}</p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={shareName}
                    onChange={(e) => setShareName(e.target.value)}
                    placeholder={t.presetNamePlaceholder}
                    className="rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100"
                  />
                  <input
                    type="text"
                    value={shareNote}
                    onChange={(e) => setShareNote(e.target.value)}
                    placeholder={t.listNotePlaceholder}
                    className="rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100"
                  />
                </div>

                <textarea
                  readOnly
                  rows={3}
                  value={liveShareCode}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label="Shareable crafting list code"
                  className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#070b14] p-3 text-xs text-amber-200"
                />

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText(liveShareCode, 'live-code')}
                    className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-slate-950"
                    style={{ background: 'var(--accent-primary)' }}
                  >
                    {copiedId === 'live-code' ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedId === 'live-code' ? t.copiedLabel : t.copyCodeBtn}
                  </button>

                  <button
                    type="button"
                    onClick={() => void copyText(buildShareListUrl(liveShareCode), 'live-link')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
                  >
                    {copiedId === 'live-link' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5 text-slate-400" />
                    )}
                    {copiedId === 'live-link' ? t.copiedLabel : t.copyLinkBtn}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </NativeDialog>
  );
}
