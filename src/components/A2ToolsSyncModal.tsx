import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Cpu,
  Download,
  HelpCircle,
  Send,
} from 'lucide-react';
import {
  buildA2ToolsTargetExport,
  buildOwnedMapFromA2Tools,
  decodeA2ToolsInventoryCode,
  type A2ToolsScope,
} from '../domain/a2toolsBridge';
import type {
  CalculationResult,
  EstimateMode,
  ItemInfo,
} from '../domain/types';
import type { Translations } from '../i18n/translations';
import { NativeDialog } from './NativeDialog';

interface A2ToolsSyncModalProps {
  open: boolean;
  onClose: () => void;
  t: Translations;
  activeListName: string;
  estimateMode: EstimateMode;
  result: CalculationResult;
  itemsById: Map<string, ItemInfo>;
  onApplyOwnedMap: (owned: Record<string, number>, replaceAll: boolean) => void;
}

type SyncTab = 'export' | 'import' | 'setup';

export function A2ToolsSyncModal({
  open,
  onClose,
  t,
  activeListName,
  estimateMode,
  result,
  itemsById,
  onApplyOwnedMap,
}: A2ToolsSyncModalProps) {
  const [tab, setTab] = useState<SyncTab>('export');
  const [includeGather, setIncludeGather] = useState(true);
  const [includeDrop, setIncludeDrop] = useState(true);
  const [includeVendor, setIncludeVendor] = useState(false);
  const [includeBought, setIncludeBought] = useState(false);
  const [useGross, setUseGross] = useState(false);
  const [copied, setCopied] = useState(false);

  const [invCodeInput, setInvCodeInput] = useState('');
  const [importScope, setImportScope] = useState<A2ToolsScope>('all');

  const exportBundle = useMemo(
    () =>
      buildA2ToolsTargetExport(result.shoppingList, itemsById, {
        listName: activeListName || 'Atreia Forge',
        mode: estimateMode,
        includeGather,
        includeDrop,
        includeVendor,
        includeBought,
        useGrossInsteadOfNeeded: useGross,
      }),
    [
      result.shoppingList,
      itemsById,
      activeListName,
      estimateMode,
      includeGather,
      includeDrop,
      includeVendor,
      includeBought,
      useGross,
    ]
  );

  const decodedInv = useMemo(() => {
    if (!invCodeInput.trim()) return { ok: null, error: false };
    try {
      return { ok: decodeA2ToolsInventoryCode(invCodeInput, itemsById), error: false };
    } catch {
      return { ok: null, error: true };
    }
  }, [invCodeInput, itemsById]);

  useEffect(() => {
    if (decodedInv.ok) {
      setImportScope(decodedInv.ok.defaultScope);
    }
  }, [decodedInv.ok?.rawCode]);

  const handleCopyCode = async () => {
    if (!exportBundle.code) return;
    try {
      await navigator.clipboard.writeText(exportBundle.code);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = exportBundle.code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const mappedCount = exportBundle.rows.filter((r) => r.gameItemIds.length > 0).length;

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title={t.a2tModalTitle}
      subtitle={t.a2tModalSubtitle}
      closeLabel={t.close}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-3">
          {(
            [
              { id: 'export', label: t.a2tTabExport, icon: Send },
              { id: 'import', label: t.a2tTabImport, icon: Download },
              { id: 'setup', label: t.a2tTabSetup, icon: HelpCircle },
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

        {/* TAB 1: EXPORT TARGETS TO A2TOOLS */}
        {tab === 'export' && (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-slate-400">{t.a2tExportHint}</p>

            <div className="flex flex-wrap gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-xs text-slate-300">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeGather}
                  onChange={(e) => setIncludeGather(e.target.checked)}
                />
                Gather
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeDrop}
                  onChange={(e) => setIncludeDrop(e.target.checked)}
                />
                Drop / Abyss
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeVendor}
                  onChange={(e) => setIncludeVendor(e.target.checked)}
                />
                Vendor NPC
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeBought}
                  onChange={(e) => setIncludeBought(e.target.checked)}
                />
                Bought
              </label>
              <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-amber-200">
                <input
                  type="checkbox"
                  checked={useGross}
                  onChange={(e) => setUseGross(e.target.checked)}
                />
                {t.a2tUseGrossLabel}
              </label>
            </div>

            {exportBundle.rows.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-400">
                {t.a2tNoTargets}
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {exportBundle.rows.length} {t.a2tTargetsReady} ({mappedCount}/{exportBundle.rows.length}{' '}
                    IDs)
                  </span>
                  <span className="font-mono-num uppercase text-slate-300">{estimateMode}</span>
                </div>

                <div className="flex max-h-40 flex-col gap-1 overflow-y-auto pr-1">
                  {exportBundle.rows.map((r) => (
                    <div
                      key={r.itemId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/70 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-300">
                          {r.source}
                        </span>
                        <span className="truncate font-semibold text-slate-100">{r.name}</span>
                        {r.gameItemIds.length === 0 && (
                          <span className="text-[10px] text-amber-300">(no ID)</span>
                        )}
                      </div>
                      <span className="font-mono-num shrink-0 font-bold text-slate-200">
                        ×{r.qty}
                      </span>
                    </div>
                  ))}
                </div>

                <textarea
                  readOnly
                  rows={3}
                  value={exportBundle.code}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label="A2Tools Target Code AFT1"
                  className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#070b14] p-3 text-xs text-emerald-200"
                />

                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="inline-flex w-fit items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-slate-950"
                  style={{ background: 'var(--accent-primary)' }}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? t.copiedLabel : t.a2tCopyTargetBtn}
                </button>
              </>
            )}
          </div>
        )}

        {/* TAB 2: IMPORT INVENTORY SNAPSHOT FROM A2TOOLS */}
        {tab === 'import' && (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-slate-400">{t.a2tImportHint}</p>

            <textarea
              rows={3}
              value={invCodeInput}
              onChange={(e) => setInvCodeInput(e.target.value)}
              placeholder={t.a2tImportPlaceholder}
              className="font-mono-num w-full rounded-xl border border-slate-700 bg-[#070b14] p-3 text-xs text-slate-100 placeholder:text-slate-500"
            />

            {decodedInv.error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.a2tInvalidInvError}</span>
              </div>
            )}

            {decodedInv.ok && (
              <div className="flex flex-col gap-3 rounded-xl border border-sky-500/35 bg-sky-500/5 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Cpu className="h-4 w-4 text-sky-300" aria-hidden="true" />
                    <span className="text-sm font-bold text-slate-100">
                      {decodedInv.ok.characterName}
                    </span>
                    <span className="font-mono-num rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                      {decodedInv.ok.rows.length} items
                    </span>
                  </div>

                  {/* Scope selector (allows ignoring Storage when applying to Owned!) */}
                  <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950/90 p-0.5 text-[11px]">
                    {(
                      [
                        { id: 'all', label: 'Bag + Storage' },
                        { id: 'bag', label: 'Solo Bag' },
                        { id: 'session', label: 'Ex-Novo' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setImportScope(s.id)}
                        className="rounded-md px-2 py-1 font-semibold"
                        style={
                          importScope === s.id
                            ? {
                                background: 'var(--accent-soft)',
                                color: 'var(--accent-primary)',
                              }
                            : { color: 'var(--text-muted)' }
                        }
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex max-h-44 flex-col gap-1 overflow-y-auto pr-1">
                  {decodedInv.ok.rows.map((row) => {
                    const effective =
                      importScope === 'session'
                        ? row.session
                        : importScope === 'bag'
                          ? row.bag
                          : row.bag + row.storage;
                    return (
                      <div
                        key={row.itemId}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-100">{row.name}</span>
                          <span className="ml-2 text-[10px] text-slate-400">
                            Bag {row.bag} · Storage {row.storage} · Sess {row.session}
                          </span>
                        </div>
                        <span className="font-mono-num shrink-0 font-bold text-emerald-300">
                          → {effective}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const map = buildOwnedMapFromA2Tools(decodedInv.ok!, importScope);
                      onApplyOwnedMap(map, true);
                      setInvCodeInput('');
                      onClose();
                    }}
                    className="rounded-lg px-4 py-2 text-xs font-bold text-slate-950"
                    style={{ background: 'var(--accent-primary)' }}
                  >
                    {t.a2tApplyReplaceBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const map = buildOwnedMapFromA2Tools(decodedInv.ok!, importScope);
                      onApplyOwnedMap(map, false);
                      setInvCodeInput('');
                      onClose();
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
                  >
                    {t.a2tApplyMergeBtn}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PLUGIN INSTALL GUIDE */}
        {tab === 'setup' && (
          <div className="flex flex-col gap-3 text-xs leading-relaxed text-slate-300">
            <p>{t.a2tSetupIntro}</p>
            <ol className="list-decimal space-y-2 pl-5 text-slate-300">
              <li>
                Trovi il plugin nella cartella{' '}
                <code className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-100">
                  a2tools-plugin/atreia-forge-tracker
                </code>{' '}
                del repository GitHub <strong>Gorion91/atreia-forge</strong>.
              </li>
              <li>
                Apri <strong>A2Tools DPS Meter (v2.1.12+)</strong> →{' '}
                <strong>Settings → Plugins</strong> e attiva <strong>Plugin developer mode</strong>.
              </li>
              <li>
                Clicca <strong>Load plugin folder…</strong> e seleziona{' '}
                <code>atreia-forge-tracker</code>.
              </li>
              <li>
                Copia un codice <code>AFT1:...</code> dal tab <strong>Invia ad A2Tools</strong> e
                incollalo nel plugin: il widget HUD seguirà in tempo reale <strong>Borsa</strong>,{' '}
                <strong>Warehouse</strong>, <strong>Server Storage</strong>, <strong>Gather</strong> e{' '}
                <strong>Drop in Abisso</strong> (con modalità <em>Ex-Novo da 0</em> inclusa).
              </li>
            </ol>
          </div>
        )}
      </div>
    </NativeDialog>
  );
}
