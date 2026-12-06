import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Download,
  FolderOpen,
  Minus,
  Plus,
  Search,
  Share2,
  Sparkles,
  Swords,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  ALL_PROFESSIONS,
  type CharacterProfile,
  type Profession,
  type Recipe,
  type RecipeOverride,
} from '../domain/types';
import { computeBaseSuccessRate } from '../domain/probability';
import type { Translations } from '../i18n/translations';

interface RecipePickerAndQueueProps {
  t: Translations;
  recipes: Recipe[];
  profile: CharacterProfile;
  recipeOverrides: Record<string, RecipeOverride>;
  onAddToQueue: (recipeId: string, qty?: number) => void;
  onUpdateQueueQty: (entryId: string, qty: number) => void;
  onRemoveQueueEntry: (entryId: string) => void;
  onClearQueue: () => void;
  onSavePreset: (name: string) => void;
  onUpdateActiveList: () => void;
  onOpenListsModal: (tab: 'saved' | 'import' | 'share') => void;
  onLoadDemo: () => void;
  onLoadLudraDemo: () => void;
}

export function RecipePickerAndQueue({
  t,
  recipes,
  profile,
  recipeOverrides,
  onAddToQueue,
  onUpdateQueueQty,
  onRemoveQueueEntry,
  onClearQueue,
  onSavePreset,
  onUpdateActiveList,
  onOpenListsModal,
  onLoadDemo,
  onLoadLudraDemo,
}: RecipePickerAndQueueProps) {
  const [query, setQuery] = useState('');
  const [selectedProf, setSelectedProf] = useState<Profession | 'ALL'>('ALL');
  const [showAllFactions, setShowAllFactions] = useState(false);
  const [transferOnly, setTransferOnly] = useState(false);
  const [presetName, setPresetName] = useState('');

  const activeList = useMemo(
    () => profile.presets.find((p) => p.id === profile.activeListId) || null,
    [profile.presets, profile.activeListId]
  );

  const recipesById = useMemo(() => {
    const m = new Map<string, Recipe>();
    for (const r of recipes) m.set(r.id, r);
    return m;
  }, [recipes]);

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipes
      .filter((r) => {
        // Hide synthetic combo_proc recipes from top-level search unless user specifically searches "Splendent"
        if (r.variant === 'combo_proc' && !q.includes('splendent')) return false;
        if (selectedProf !== 'ALL' && r.profession !== selectedProf) return false;
        if (!showAllFactions && r.faction !== 'both' && r.faction !== profile.faction) return false;
        if (transferOnly && !r.isTransferCraft && r.variant !== 'guaranteed_bound') return false;
        if (q) {
          const inName = r.name.toLowerCase().includes(q);
          const inProf = r.profession.toLowerCase().includes(q);
          const inIng = r.ingredients.some((i) => i.name.toLowerCase().includes(q));
          if (!inName && !inProf && !inIng) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Rank exact prefix matches higher when searching
        if (q) {
          const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
          const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
          if (aStarts !== bStarts) return aStarts - bStarts;
        }
        // Highlight higher-tier / endgame or standard recipes cleanly
        return b.requiredMastery - a.requiredMastery || a.name.localeCompare(b.name);
      });
  }, [recipes, query, selectedProf, showAllFactions, transferOnly, profile.faction]);

  const displayedRecipes = filteredRecipes.slice(0, 60);

  const renderVariantBadge = (r: Recipe) => {
    if (r.isTransferCraft) {
      return (
        <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300 ring-1 ring-cyan-400/30">
          {t.transferTag}
        </span>
      );
    }
    if (r.variant === 'guaranteed_bound') {
      return (
        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
          {t.guaranteedTag}
        </span>
      );
    }
    if (r.variant === 'combo_proc') {
      return (
        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 ring-1 ring-amber-400/30">
          {t.comboSplendentTag}
        </span>
      );
    }
    if (r.comboType === 'yield_x3') {
      return (
        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 ring-1 ring-amber-400/30">
          {t.comboX3Tag}
        </span>
      );
    }
    if (r.comboType === 'yield_x2') {
      return (
        <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300 ring-1 ring-indigo-400/30">
          {t.comboX2Tag}
        </span>
      );
    }
    if (r.variant === 'batch') {
      return (
        <span className="rounded bg-slate-700/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
          {t.batchTag} ×{r.outputQty}
        </span>
      );
    }
    return null;
  };

  const handleSavePresetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed || profile.queue.length === 0) return;
    onSavePreset(trimmed);
    setPresetName('');
  };

  return (
    <aside className="flex flex-col gap-4">
      {/* Recipe Catalog Search Card */}
      <section className="aether-panel flex flex-col gap-3 p-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            className="w-full rounded-xl border border-slate-700/80 bg-[#0a0f1d] py-2.5 pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-slate-500"
          />
        </div>

        {/* Profession filter pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedProf('ALL')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              selectedProf === 'ALL'
                ? 'text-slate-950'
                : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
            }`}
            style={selectedProf === 'ALL' ? { background: 'var(--accent-primary)' } : undefined}
          >
            {t.allProfessions}
          </button>
          {ALL_PROFESSIONS.map((prof) => {
            const active = selectedProf === prof;
            return (
              <button
                key={prof}
                type="button"
                onClick={() => setSelectedProf(prof)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'text-slate-950'
                    : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                }`}
                style={active ? { background: 'var(--accent-primary)' } : undefined}
              >
                {prof}
              </button>
            );
          })}
        </div>

        {/* Sub-filters */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={transferOnly}
              onChange={(e) => setTransferOnly(e.target.checked)}
              className="rounded"
            />
            {t.showTransferOnly}
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={showAllFactions}
              onChange={(e) => setShowAllFactions(e.target.checked)}
              className="rounded"
            />
            {t.showAllFactions}
          </label>
        </div>

        {/* Scrollable Recipe Results */}
        <div className="flex max-h-[340px] flex-col gap-1.5 overflow-y-auto pr-1">
          {displayedRecipes.map((r) => {
            const profLvl = profile.professions[r.profession] ?? 1;
            const { rate, isUnderLeveled } = computeBaseSuccessRate(
              r,
              profLvl,
              recipeOverrides[r.id]
            );
            return (
              <div
                key={r.id}
                className="group flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2 transition hover:border-slate-600/80 hover:bg-slate-900/80"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full rarity-dot-${r.rarity}`}
                      aria-hidden="true"
                    />
                    <span className={`truncate text-xs font-semibold rarity-${r.rarity}`}>
                      {r.name}
                    </span>
                    {r.outputQty > 1 && (
                      <span className="font-mono-num text-[11px] text-slate-400">×{r.outputQty}</span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                    <span>{r.profession}</span>
                    <span>·</span>
                    <span
                      className={`font-mono-num inline-flex items-center gap-0.5 ${
                        isUnderLeveled ? 'text-amber-400' : 'text-slate-400'
                      }`}
                    >
                      {isUnderLeveled && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                      M{r.requiredMastery}
                    </span>
                    <span>·</span>
                    <span className="font-mono-num text-slate-300">{(rate * 100).toFixed(1)}%</span>
                    {renderVariantBadge(r)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onAddToQueue(r.id, 1)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition"
                  style={{
                    borderColor: 'var(--accent-border)',
                    background: 'var(--accent-soft)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.addToQueue}</span>
                </button>
              </div>
            );
          })}
          {filteredRecipes.length > displayedRecipes.length && (
            <p className="py-1 text-center text-[11px] text-slate-500">
              +{filteredRecipes.length - displayedRecipes.length} ...
            </p>
          )}
        </div>
      </section>

      {/* Active Crafting Queue Card */}
      <section className="aether-panel aether-panel-accent flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-100">
              {t.queueTitle}
            </h2>
            <span
              className="font-mono-num rounded-full px-2 py-0.5 text-xs font-bold"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
            >
              {profile.queue.length}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenListsModal('saved')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              <FolderOpen className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
              {t.presetsTitle} ({profile.presets.length})
            </button>
            <button
              type="button"
              onClick={() => onOpenListsModal('import')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-900/70 px-2 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {t.importCodeBtn}
            </button>
            {profile.queue.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenListsModal('share')}
                  className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition"
                  style={{
                    borderColor: 'var(--accent-border)',
                    background: 'var(--accent-soft)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.shareCodeBtn}
                </button>
                <button
                  type="button"
                  onClick={onClearQueue}
                  aria-label={t.clearQueue}
                  title={t.clearQueue}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>

        {activeList && profile.queue.length > 0 && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/75 px-2.5 py-1.5 text-[11px]">
            <span className="truncate text-slate-300">
              <span className="text-slate-500">{t.activeListBadge}: </span>
              <strong style={{ color: 'var(--accent-primary)' }}>{activeList.name}</strong>
            </span>
            <button
              type="button"
              onClick={onUpdateActiveList}
              className="shrink-0 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-slate-500"
            >
              {t.updateActiveListBtn}
            </button>
          </div>
        )}

        {profile.queue.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-slate-700/70 bg-slate-950/50 px-4 py-6 text-center">
            <Sparkles className="h-6 w-6 text-slate-500" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-slate-300">{t.queueEmpty}</p>
              <p className="mt-1 text-xs text-slate-400">{t.queueEmptyHint}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={onLoadLudraDemo}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
                style={{
                  borderColor: 'var(--accent-border)',
                  background: 'var(--accent-soft)',
                  color: 'var(--accent-primary)',
                }}
              >
                <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                {t.quickLudraDemoBtn}
              </button>
              <button
                type="button"
                onClick={onLoadDemo}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500"
              >
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t.quickDemoBtn}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {profile.queue.map((entry) => {
              const r = recipesById.get(entry.recipeId);
              if (!r) return null;
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-700/60 bg-slate-950/75 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full rarity-dot-${r.rarity}`}
                        aria-hidden="true"
                      />
                      <span className={`truncate text-xs font-semibold rarity-${r.rarity}`}>
                        {r.name}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                      <span>{r.profession}</span>
                      {renderVariantBadge(r)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => onUpdateQueueQty(entry.id, Math.max(1, entry.quantity - 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500 hover:text-white"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      value={entry.quantity}
                      aria-label={`Quantity for ${r.name}`}
                      onChange={(e) =>
                        onUpdateQueueQty(entry.id, Math.max(1, parseInt(e.target.value, 10) || 1))
                      }
                      className="font-mono-num h-7 w-14 rounded-lg border border-slate-700 bg-[#070b14] text-center text-xs font-semibold text-slate-100"
                    />
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => onUpdateQueueQty(entry.id, entry.quantity + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500 hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${r.name}`}
                      onClick={() => onRemoveQueueEntry(entry.id)}
                      className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Save preset form */}
            <form onSubmit={handleSavePresetSubmit} className="mt-1 flex gap-1.5">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder={t.presetNamePlaceholder}
                className="min-w-0 flex-1 rounded-lg border border-slate-700/80 bg-[#0a0f1d] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={!presetName.trim()}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 disabled:opacity-40"
              >
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                {t.savePreset}
              </button>
            </form>
          </div>
        )}

      </section>
    </aside>
  );
}
