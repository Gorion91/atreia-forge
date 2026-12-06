import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  GitBranch,
  Hammer,
  ListOrdered,
  ShoppingBag,
  Sliders,
} from 'lucide-react';
import type {
  CalculationResult,
  CraftTreeNode,
  EstimateMode,
  Recipe,
  RecipeOverride,
} from '../domain/types';
import type { Translations } from '../i18n/translations';

interface CraftTreePanelProps {
  t: Translations;
  result: CalculationResult;
  estimateMode: EstimateMode;
  globalIgnoreCombo: boolean;
  recipeOverrides: Record<string, RecipeOverride>;
  onToggleBuyOverride: (itemId: string) => void;
  onUpdateOwned: (itemId: string, qty: number) => void;
  onOpenOverrideModal: (recipe: Recipe) => void;
}

function fmt(v: number): string {
  if (Math.abs(v - Math.round(v)) < 0.05) return Math.round(v).toLocaleString();
  return v.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function CraftTreePanel({
  t,
  result,
  estimateMode,
  globalIgnoreCombo,
  recipeOverrides,
  onToggleBuyOverride,
  onUpdateOwned,
  onOpenOverrideModal,
}: CraftTreePanelProps) {
  const [viewMode, setViewMode] = useState<'tree' | 'order'>('tree');
  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(new Set());

  const toggleCollapse = (key: string) => {
    setCollapsedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const renderTreeNode = (node: CraftTreeNode, depth: number) => {
    const hasChildren = node.children.length > 0;
    const isCollapsed = collapsedKeys.has(node.key);
    const hasOverride = Boolean(node.recipe && recipeOverrides[node.recipe.id]);
    const canToggleBuy = !node.isTopTarget && (node.recipe !== null || node.isBuyOverride);

    return (
      <div key={node.key} className={depth > 0 ? 'ml-4 border-l border-slate-800 pl-3' : ''}>
        <div
          className={`my-1.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 transition ${
            node.isTopTarget
              ? 'border-amber-400/35 bg-slate-900/90'
              : node.isBuyOverride
                ? 'border-sky-500/35 bg-sky-950/20'
                : node.recipe
                  ? 'border-slate-800 bg-slate-950/75'
                  : 'border-slate-800/50 bg-[#090d19]'
          }`}
        >
          {/* Left: expand chevron + name + badges */}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleCollapse(node.key)}
                aria-label={isCollapsed ? 'Expand' : 'Collapse'}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                {isCollapsed ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
            ) : (
              <span className="w-6 shrink-0" />
            )}

            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full rarity-dot-${node.rarity}`}
              aria-hidden="true"
            />

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`text-xs font-semibold rarity-${node.rarity}`}>
                  {node.name}
                </span>
                <span className="font-mono-num rounded bg-slate-800/90 px-1.5 py-0.5 text-[11px] font-semibold text-slate-200">
                  ×{fmt(node.required[estimateMode])}
                </span>

                {node.recipe && node.stats && (
                  <>
                    <span className="text-[11px] text-slate-400">
                      {node.recipe.profession} · M{node.recipe.requiredMastery}
                    </span>
                    {node.stats.isUnderLeveled && (
                      <span
                        className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300"
                        title={t.underLeveledWarning}
                      >
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        Low M
                      </span>
                    )}
                    <span className="font-mono-num rounded bg-slate-800/70 px-1.5 py-0.5 text-[10px] text-slate-300">
                      {(node.stats.effectiveSuccessRate * 100).toFixed(1)}%
                    </span>
                    {node.recipe.isTransferCraft ? (
                      <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                        {t.transferTag}
                      </span>
                    ) : node.stats.comboApplied ? (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                        {node.recipe.comboType === 'yield_x3'
                          ? t.comboX3Tag
                          : node.recipe.comboType === 'yield_x2'
                            ? t.comboX2Tag
                            : t.comboSplendentTag}
                      </span>
                    ) : node.recipe.comboType !== 'none' &&
                      (globalIgnoreCombo || recipeOverrides[node.recipe.id]?.ignoreCombo) ? (
                      <span className="rounded bg-slate-700/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                        {t.noComboTag}
                      </span>
                    ) : null}
                  </>
                )}

                {!node.recipe && !node.isBuyOverride && (
                  <span className="text-[10px] text-slate-500">{node.sourceDetail}</span>
                )}
              </div>

              {node.attempts && (
                <div className="font-mono-num mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                  <span>
                    Min: <strong className="text-slate-300">{fmt(node.attempts.min)}</strong>
                  </span>
                  <span>
                    Avg: <strong className="text-slate-200">{fmt(node.attempts.avg)}</strong>
                  </span>
                  <span>
                    85%: <strong className="text-slate-300">{fmt(node.attempts.safe85)}</strong>
                  </span>
                  <span className="text-slate-500">{t.attempts}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right: inline Owned + Craft/Buy toggle + Override % */}
          <div className="flex flex-wrap items-center gap-1.5">
            {!node.isTopTarget && (
              <label className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                <span>{t.colOwned}</span>
                <input
                  type="number"
                  min={0}
                  max={999999}
                  value={node.ownedApplied || ''}
                  placeholder="0"
                  onChange={(e) =>
                    onUpdateOwned(node.itemId, Math.max(0, parseInt(e.target.value, 10) || 0))
                  }
                  className="font-mono-num h-6 w-14 rounded border border-slate-700 bg-[#070b14] px-1 text-center text-[11px] text-slate-100"
                />
              </label>
            )}

            {canToggleBuy && (
              <button
                type="button"
                onClick={() => onToggleBuyOverride(node.itemId)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                  node.isBuyOverride
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
              >
                {node.isBuyOverride ? (
                  <>
                    <ShoppingBag className="h-3 w-3" aria-hidden="true" />
                    {t.buyAction}
                  </>
                ) : (
                  <>
                    <Hammer className="h-3 w-3" aria-hidden="true" />
                    {t.craftAction}
                  </>
                )}
              </button>
            )}

            {node.recipe && !node.isBuyOverride && (
              <button
                type="button"
                onClick={() => onOpenOverrideModal(node.recipe!)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                  hasOverride
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                    : 'border-slate-700/80 bg-slate-900/80 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                }`}
              >
                <Sliders className="h-3 w-3" aria-hidden="true" />
                {t.overrideRatesBtn}
              </button>
            )}
          </div>
        </div>

        {hasChildren && !isCollapsed && (
          <div>{node.children.map((child) => renderTreeNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Mode switcher: Hierarchy Tree vs Bottom-Up Execution Order */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900/90 p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('tree')}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition"
            style={
              viewMode === 'tree'
                ? {
                    background: 'var(--accent-soft)',
                    color: 'var(--accent-primary)',
                  }
                : { color: 'var(--text-muted)' }
            }
          >
            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
            {t.treeHierarchyTitle}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('order')}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition"
            style={
              viewMode === 'order'
                ? {
                    background: 'var(--accent-soft)',
                    color: 'var(--accent-primary)',
                  }
                : { color: 'var(--text-muted)' }
            }
          >
            <ListOrdered className="h-3.5 w-3.5" aria-hidden="true" />
            {t.treeOrderTitle}
          </button>
        </div>
      </div>

      {viewMode === 'tree' ? (
        <div className="flex flex-col gap-2">
          {result.tree.map((root) => renderTreeNode(root, 0))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {result.craftSteps.map((step, idx) => {
            const hasOverride = Boolean(recipeOverrides[step.recipe.id]);
            return (
              <div
                key={`${step.recipe.id}-${step.isTopTarget ? 't' : 's'}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold"
                    style={{
                      borderColor: 'var(--accent-border)',
                      background: 'var(--accent-soft)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`text-xs font-semibold rarity-${step.recipe.rarity}`}>
                        {step.recipe.name}
                      </span>
                      <span className="font-mono-num text-xs text-slate-300">
                        ×{fmt(step.netNeeded[estimateMode])}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        ({step.recipe.profession} · M{step.recipe.requiredMastery})
                      </span>
                      {step.stats.isUnderLeveled && (
                        <AlertTriangle
                          className="h-3.5 w-3.5 text-amber-400"
                          aria-label={t.underLeveledWarning}
                        />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {step.recipe.ingredients.map((i) => `${i.name} ×${i.qty}`).join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="font-mono-num text-right text-xs">
                    <div className="font-semibold text-slate-100">
                      {fmt(step.attempts[estimateMode])} {t.attempts}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Min {fmt(step.attempts.min)} · Avg {fmt(step.attempts.avg)} · 85%{' '}
                      {fmt(step.attempts.safe85)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenOverrideModal(step.recipe)}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                      hasOverride
                        ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <Sliders className="h-3.5 w-3.5" aria-label={t.overrideRatesBtn} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
