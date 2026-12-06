import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { Recipe, RecipeOverride } from '../domain/types';
import { computeBaseSuccessRate } from '../domain/probability';
import type { Translations } from '../i18n/translations';
import { NativeDialog } from './NativeDialog';

interface RecipeOverrideModalProps {
  recipe: Recipe | null;
  professionLevel: number;
  currentOverride?: RecipeOverride;
  onClose: () => void;
  onSave: (recipeId: string, override: RecipeOverride | null) => void;
  t: Translations;
}

export function RecipeOverrideModal({
  recipe,
  professionLevel,
  currentOverride,
  onClose,
  onSave,
  t,
}: RecipeOverrideModalProps) {
  const [successPct, setSuccessPct] = useState('');
  const [comboPct, setComboPct] = useState('');
  const [ignoreCombo, setIgnoreCombo] = useState(false);

  useEffect(() => {
    if (!recipe) return;
    const autoBase = computeBaseSuccessRate(recipe, professionLevel).rate;
    setSuccessPct(
      currentOverride?.successRate !== undefined
        ? (currentOverride.successRate * 100).toFixed(1)
        : (autoBase * 100).toFixed(1)
    );
    setComboPct(
      currentOverride?.comboActivationRate !== undefined
        ? (currentOverride.comboActivationRate * 100).toFixed(1)
        : (recipe.comboActivationRate * 100).toFixed(1)
    );
    setIgnoreCombo(Boolean(currentOverride?.ignoreCombo));
  }, [recipe, professionLevel, currentOverride]);

  if (!recipe) return null;

  const autoBase = computeBaseSuccessRate(recipe, professionLevel).rate;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSucc = parseFloat(successPct);
    const parsedCombo = parseFloat(comboPct);

    const next: RecipeOverride = {};
    if (Number.isFinite(parsedSucc)) {
      const clamped = Math.max(1, Math.min(100, parsedSucc)) / 100;
      if (Math.abs(clamped - autoBase) > 0.0005) next.successRate = clamped;
    }
    if (recipe.comboType !== 'none' && Number.isFinite(parsedCombo)) {
      const clampedC = Math.max(0, Math.min(100, parsedCombo)) / 100;
      if (Math.abs(clampedC - recipe.comboActivationRate) > 0.0005) {
        next.comboActivationRate = clampedC;
      }
    }
    if (ignoreCombo) {
      next.ignoreCombo = true;
    }

    onSave(recipe.id, Object.keys(next).length > 0 ? next : null);
    onClose();
  };

  return (
    <NativeDialog
      open={Boolean(recipe)}
      onClose={onClose}
      title={recipe.name}
      subtitle={`${recipe.profession} · ${t.masteryReq} ${recipe.requiredMastery} (Auto: ${(autoBase * 100).toFixed(1)}%)`}
      closeLabel={t.close}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-300">
          <span>{t.successRateLabel} (1–100%)</span>
          <input
            type="number"
            step="0.1"
            min={1}
            max={100}
            value={successPct}
            onChange={(e) => setSuccessPct(e.target.value)}
            className="font-mono-num rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-sm text-slate-100"
          />
        </label>

        {recipe.comboType !== 'none' && (
          <>
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-300">
              <span>{t.comboRateLabel} (0–100%)</span>
              <input
                type="number"
                step="0.5"
                min={0}
                max={100}
                value={comboPct}
                onChange={(e) => setComboPct(e.target.value)}
                className="font-mono-num rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-sm text-slate-100"
              />
            </label>

            <label className="aether-switch text-xs font-semibold text-slate-200">
              <input
                type="checkbox"
                role="switch"
                checked={ignoreCombo}
                onChange={(e) => setIgnoreCombo(e.target.checked)}
              />
              <span>{t.comboDisabledLocal}</span>
            </label>
          </>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => {
              onSave(recipe.id, null);
              onClose();
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {t.resetOverride}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-500"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="rounded-lg px-4 py-1.5 text-xs font-bold text-slate-950"
              style={{ background: 'var(--accent-primary)' }}
            >
              {t.save}
            </button>
          </div>
        </div>
      </form>
    </NativeDialog>
  );
}
