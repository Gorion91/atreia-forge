import { useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Leaf,
  Package,
  RotateCcw,
  ShoppingBag,
  Skull,
  Store,
} from 'lucide-react';
import type { CalculationResult, EstimateMode, ShoppingListItem } from '../domain/types';
import type { Translations } from '../i18n/translations';

interface ShoppingListPanelProps {
  t: Translations;
  result: CalculationResult;
  estimateMode: EstimateMode;
  showKinahPanel: boolean;
  onToggleKinah: (show: boolean) => void;
  onUpdateOwned: (itemId: string, qty: number) => void;
  onResetOwned: () => void;
  onUpdateMarketPrice: (itemId: string, price: number | null) => void;
  onRestoreCraft: (itemId: string) => void;
}

type SourceFilter = 'all' | 'gather' | 'vendor' | 'drop' | 'bought';

function formatNum(v: number): string {
  if (Math.abs(v - Math.round(v)) < 0.05) {
    return Math.round(v).toLocaleString();
  }
  return v.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function formatKinah(v: number): string {
  if (v <= 0) return '—';
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  return Math.round(v).toLocaleString();
}

export function ShoppingListPanel({
  t,
  result,
  estimateMode,
  showKinahPanel,
  onToggleKinah,
  onUpdateOwned,
  onResetOwned,
  onUpdateMarketPrice,
  onRestoreCraft,
}: ShoppingListPanelProps) {
  const [filter, setFilter] = useState<SourceFilter>('all');

  const filtered = useMemo(() => {
    return result.shoppingList.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'bought') return item.isBuyOverride;
      if (item.isBuyOverride) return false;
      return item.source === filter;
    });
  }, [result.shoppingList, filter]);

  const hasAnyOwned = result.shoppingList.some((i) => i.owned > 0);

  const renderSourceBadge = (item: ShoppingListItem) => {
    if (item.isBuyOverride) {
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300 ring-1 ring-sky-400/30">
            <ShoppingBag className="h-3 w-3" aria-hidden="true" />
            {t.sourceBoughtOverride}
          </span>
          <button
            type="button"
            onClick={() => onRestoreCraft(item.itemId)}
            className="text-[10px] font-semibold text-slate-400 underline decoration-slate-600 hover:text-slate-200"
          >
            {t.restoreCraft}
          </button>
        </div>
      );
    }
    if (item.source === 'gather') {
      return (
        <div className="flex flex-col gap-0.5">
          <span className="inline-flex w-fit items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
            <Leaf className="h-3 w-3" aria-hidden="true" />
            {t.sourceGather}
          </span>
          {item.gatherMaps.length > 0 && (
            <span className="text-[10px] capitalize text-slate-400">
              {item.gatherMaps.map((m) => m.replace('-', ' ')).join(', ')}
            </span>
          )}
        </div>
      );
    }
    if (item.source === 'vendor') {
      return (
        <div className="flex flex-col gap-0.5">
          <span className="inline-flex w-fit items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-400/30">
            <Store className="h-3 w-3" aria-hidden="true" />
            {t.sourceVendor}
          </span>
          <span className="text-[10px] text-slate-400">{item.sourceDetail}</span>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-0.5">
        <span className="inline-flex w-fit items-center gap-1 rounded-md bg-purple-500/15 px-2 py-0.5 text-[11px] font-semibold text-purple-300 ring-1 ring-purple-400/30">
          <Skull className="h-3 w-3" aria-hidden="true" />
          {t.sourceDrop}
        </span>
        <span className="text-[10px] text-slate-400">{item.sourceDetail}</span>
      </div>
    );
  };

  const counts = {
    all: result.shoppingList.length,
    gather: result.totals.gatherItemCount,
    vendor: result.totals.vendorItemCount,
    drop: result.totals.dropItemCount,
    bought: result.totals.boughtIntermediateCount,
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar: Source filters + Kinah switch + Reset Owned */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: t.filterAll, count: counts.all },
              { id: 'gather', label: t.filterGather, count: counts.gather },
              { id: 'vendor', label: t.filterVendor, count: counts.vendor },
              { id: 'drop', label: t.filterDrop, count: counts.drop },
              ...(counts.bought > 0
                ? [{ id: 'bought' as const, label: t.filterBought, count: counts.bought }]
                : []),
            ] as const
          ).map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'text-slate-950'
                    : 'border border-slate-800 bg-slate-900/75 text-slate-300 hover:border-slate-600'
                }`}
                style={active ? { background: 'var(--accent-primary)' } : undefined}
              >
                <span>{pill.label}</span>
                <span
                  className={`font-mono-num rounded px-1 text-[10px] ${
                    active ? 'bg-black/20 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {hasAnyOwned && (
            <button
              type="button"
              onClick={onResetOwned}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {t.resetOwned}
            </button>
          )}
          <label className="aether-switch text-xs font-semibold text-slate-300">
            <input
              type="checkbox"
              role="switch"
              checked={showKinahPanel}
              onChange={(e) => onToggleKinah(e.target.checked)}
            />
            <span className="inline-flex items-center gap-1">
              <Coins className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              {t.showKinahToggle}
            </span>
          </label>
        </div>
      </div>

      {/* Responsive Semantic Table */}
      <div
        tabIndex={0}
        role="region"
        aria-label={t.tabShopping}
        className="aether-table-wrapper"
      >
        <table className="aether-table">
          <thead>
            <tr>
              <th scope="col">{t.colMaterial}</th>
              <th scope="col">{t.colSource}</th>
              <th scope="col" className="text-center">
                {t.colOwned}
              </th>
              <th
                scope="col"
                className={`text-right ${estimateMode === 'min' ? 'text-amber-300!' : ''}`}
              >
                {t.colMin}
              </th>
              <th
                scope="col"
                className={`text-right ${estimateMode === 'avg' ? 'text-amber-300!' : ''}`}
              >
                {t.colAvg}
              </th>
              <th
                scope="col"
                className={`text-right ${estimateMode === 'safe85' ? 'text-amber-300!' : ''}`}
              >
                {t.colSafe85}
              </th>
              {showKinahPanel && (
                <>
                  <th scope="col" className="text-right">
                    {t.colUnitPrice}
                  </th>
                  <th scope="col" className="text-right">
                    {t.colEstCost}
                  </th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => {
              const targetNeeded = item.needed[estimateMode];
              const isDone = targetNeeded <= 0;
              const targetGross = Math.ceil(item.gross[estimateMode]);

              return (
                <tr key={item.itemId} className={isDone ? 'opacity-55' : ''}>
                  <th scope="row">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full rarity-dot-${item.rarity}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`font-semibold rarity-${item.rarity}`}>
                            {item.name}
                          </span>
                          {isDone && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                              <Check className="h-2.5 w-2.5" aria-hidden="true" />
                              {t.alreadyDoneBadge}
                            </span>
                          )}
                        </div>
                        {item.owned > 0 && (
                          <span className="font-mono-num text-[10px] text-slate-400">
                            {formatNum(item.gross[estimateMode])} − {item.owned}
                          </span>
                        )}
                      </div>
                    </div>
                  </th>

                  <td data-label={t.colSource}>{renderSourceBadge(item)}</td>

                  <td data-label={t.colOwned}>
                    <div className="flex items-center justify-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={999999}
                        value={item.owned || ''}
                        placeholder="0"
                        aria-label={`${t.colOwned} ${item.name}`}
                        onChange={(e) =>
                          onUpdateOwned(item.itemId, Math.max(0, parseInt(e.target.value, 10) || 0))
                        }
                        className="font-mono-num h-7 w-16 rounded-md border border-slate-700/80 bg-[#070b14] px-1.5 text-center text-xs text-slate-100"
                      />
                      <button
                        type="button"
                        title={isDone ? 'Reset to 0' : `Set owned to ${targetGross}`}
                        aria-label={isDone ? `Reset owned ${item.name}` : `Mark ${item.name} complete`}
                        onClick={() => onUpdateOwned(item.itemId, isDone ? 0 : targetGross)}
                        className={`flex h-7 w-7 items-center justify-center rounded-md border transition ${
                          isDone
                            ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                            : 'border-slate-700/80 bg-slate-900 text-slate-400 hover:border-emerald-500/40 hover:text-emerald-300'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>

                  <td
                    data-label={t.colMin}
                    className={`font-mono-num text-right ${
                      estimateMode === 'min' ? 'col-active-mode' : 'text-slate-300'
                    }`}
                  >
                    {formatNum(item.needed.min)}
                  </td>

                  <td
                    data-label={t.colAvg}
                    className={`font-mono-num text-right ${
                      estimateMode === 'avg' ? 'col-active-mode' : 'text-slate-200'
                    }`}
                  >
                    {formatNum(item.needed.avg)}
                  </td>

                  <td
                    data-label={t.colSafe85}
                    className={`font-mono-num text-right ${
                      estimateMode === 'safe85' ? 'col-active-mode' : 'text-slate-300'
                    }`}
                  >
                    {formatNum(item.needed.safe85)}
                  </td>

                  {showKinahPanel && (
                    <>
                      <td data-label={t.colUnitPrice} className="text-right">
                        <div className="inline-flex items-center gap-1">
                          {item.priceSource === 'npc' && (
                            <span className="rounded bg-amber-500/15 px-1 py-0.5 text-[9px] font-bold text-amber-300">
                              {t.npcAutoLabel}
                            </span>
                          )}
                          <input
                            type="number"
                            min={0}
                            value={item.unitMarketPrice ?? ''}
                            placeholder={
                              item.unitNpcPrice !== null
                                ? String(item.unitNpcPrice)
                                : t.ahPricePlaceholder
                            }
                            aria-label={`${t.colUnitPrice} ${item.name}`}
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              onUpdateMarketPrice(
                                item.itemId,
                                raw === '' ? null : Math.max(0, parseInt(raw, 10) || 0)
                              );
                            }}
                            className="font-mono-num h-7 w-20 rounded-md border border-slate-700/80 bg-[#070b14] px-1.5 text-right text-xs text-slate-100 placeholder:text-slate-500"
                          />
                        </div>
                      </td>
                      <td
                        data-label={t.colEstCost}
                        className="font-mono-num text-right font-semibold text-amber-300"
                      >
                        {formatKinah(item.cost[estimateMode])}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={showKinahPanel ? 8 : 6} className="py-8 text-center text-xs text-slate-500">
                  <Package className="mx-auto mb-2 h-5 w-5 opacity-50" aria-hidden="true" />
                  0 items
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Kinah Subtotal Bar when Kinah Panel is expanded */}
      {showKinahPanel && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-amber-500/5 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-amber-200">
            <Coins className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <span className="font-semibold">{t.summaryKinah}</span>
          </div>
          <div className="font-mono-num flex flex-wrap items-center gap-4">
            <span className="text-slate-400">
              NPC: <strong className="text-amber-300">{formatKinah(result.totals.npcCost[estimateMode])}</strong>
            </span>
            <span className="text-slate-400">
              AH: <strong className="text-sky-300">{formatKinah(result.totals.marketCost[estimateMode])}</strong>
            </span>
            <span className="text-slate-200">
              Tot ({estimateMode}):{' '}
              <strong className="text-sm text-amber-300">
                {formatKinah(result.totals.totalKinah[estimateMode])} Kinah
              </strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
