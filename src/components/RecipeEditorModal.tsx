import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  ALL_PROFESSIONS,
  type ComboType,
  type Profession,
  type Recipe,
  type RecipeFaction,
  type RecipeOverride,
} from '../domain/types';
import type { Translations } from '../i18n/translations';
import { NativeDialog } from './NativeDialog';

interface RecipeEditorModalProps {
  open: boolean;
  onClose: () => void;
  t: Translations;
  allRecipes: Recipe[];
  customRecipes: Recipe[];
  recipeOverrides: Record<string, RecipeOverride>;
  onAddCustomRecipe: (recipe: Recipe) => void;
  onDeleteCustomRecipe: (id: string) => void;
  onClearOverride: (recipeId: string) => void;
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function RecipeEditorModal({
  open,
  onClose,
  t,
  allRecipes,
  customRecipes,
  recipeOverrides,
  onAddCustomRecipe,
  onDeleteCustomRecipe,
  onClearOverride,
}: RecipeEditorModalProps) {
  const [tab, setTab] = useState<'custom' | 'overrides'>('custom');
  const [name, setName] = useState('');
  const [profession, setProfession] = useState<Profession>('Cooking');
  const [faction, setFaction] = useState<RecipeFaction>('both');
  const [mastery, setMastery] = useState(50);
  const [outputQty, setOutputQty] = useState(1);
  const [minSucc, setMinSucc] = useState(75);
  const [maxSucc, setMaxSucc] = useState(95);
  const [comboType, setComboType] = useState<ComboType>('yield_x3');
  const [ingredients, setIngredients] = useState<{ name: string; qty: number }[]>([
    { name: 'Odyle', qty: 2 },
  ]);

  const overrideEntries = Object.entries(recipeOverrides);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const validIngs = ingredients
      .map((i) => ({ name: i.name.trim(), qty: Math.max(1, i.qty) }))
      .filter((i) => i.name.length > 0);
    if (!cleanName || validIngs.length === 0) return;

    const id = `custom-${slugify(cleanName)}-${Date.now().toString(36)}`;
    const recipe: Recipe = {
      id,
      resultItemId: slugify(cleanName),
      name: cleanName,
      profession,
      faction,
      rarity: 'Epic',
      requiredMastery: Math.max(0, Math.min(100, mastery)),
      outputQty: Math.max(1, outputQty),
      minSuccessRate: Math.max(0.05, Math.min(1, minSucc / 100)),
      maxSuccessRate: Math.max(0.05, Math.min(1, maxSucc / 100)),
      variant: minSucc >= 100 && maxSucc >= 100 ? 'transfer' : 'standard',
      isTransferCraft: minSucc >= 100 && maxSucc >= 100 && mastery === 0,
      transferFromItemId: null,
      comboType,
      comboActivationRate: comboType === 'none' ? 0 : 0.25,
      comboSuccessRate: comboType === 'upgrade_splendent' ? 0.9 : 1,
      comboYieldMultiplier: comboType === 'yield_x3' ? 3 : comboType === 'yield_x2' ? 2 : 1,
      isCustom: true,
      ingredients: validIngs.map((i) => ({
        itemId: slugify(i.name),
        name: i.name,
        qty: i.qty,
      })),
    };

    onAddCustomRecipe(recipe);
    setName('');
    setIngredients([{ name: 'Odyle', qty: 2 }]);
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title={t.recipeEditorTitle}
      closeLabel={t.close}
    >
      <div className="flex flex-col gap-4">
        <div className="flex gap-2 border-b border-slate-800 pb-2">
          <button
            type="button"
            onClick={() => setTab('custom')}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold"
            style={
              tab === 'custom'
                ? { background: 'var(--accent-soft)', color: 'var(--accent-primary)' }
                : { color: 'var(--text-muted)' }
            }
          >
            {t.customRecipesTab} ({customRecipes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('overrides')}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold"
            style={
              tab === 'overrides'
                ? { background: 'var(--accent-soft)', color: 'var(--accent-primary)' }
                : { color: 'var(--text-muted)' }
            }
          >
            {t.overridesTab} ({overrideEntries.length})
          </button>
        </div>

        {tab === 'custom' ? (
          <div className="flex flex-col gap-4">
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4"
            >
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                {t.newRecipeBtn}
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs text-slate-300 sm:col-span-2">
                  <span>{t.recipeNameLabel}</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Season 2 Heroic Feast"
                    className="rounded-lg border border-slate-700 bg-[#070b14] px-3 py-1.5 text-xs text-slate-100"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  <span>{t.professionLabel}</span>
                  <select
                    value={profession}
                    onChange={(e) => setProfession(e.target.value as Profession)}
                    className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    {ALL_PROFESSIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  <span>{t.factionLabel}</span>
                  <select
                    value={faction}
                    onChange={(e) => setFaction(e.target.value as RecipeFaction)}
                    className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    <option value="both">Both</option>
                    <option value="elyos">{t.factionElyos}</option>
                    <option value="asmodian">{t.factionAsmodian}</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  <span>{t.masteryLabel}</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={mastery}
                    onChange={(e) => setMastery(Number(e.target.value))}
                    className="font-mono-num rounded-lg border border-slate-700 bg-[#070b14] px-3 py-1.5 text-xs text-slate-100"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  <span>{t.outputQtyLabel}</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={outputQty}
                    onChange={(e) => setOutputQty(Number(e.target.value))}
                    className="font-mono-num rounded-lg border border-slate-700 bg-[#070b14] px-3 py-1.5 text-xs text-slate-100"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  <span>{t.minSuccessLabel}</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step="0.1"
                    value={minSucc}
                    onChange={(e) => setMinSucc(Number(e.target.value))}
                    className="font-mono-num rounded-lg border border-slate-700 bg-[#070b14] px-3 py-1.5 text-xs text-slate-100"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  <span>{t.maxSuccessLabel}</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step="0.1"
                    value={maxSucc}
                    onChange={(e) => setMaxSucc(Number(e.target.value))}
                    className="font-mono-num rounded-lg border border-slate-700 bg-[#070b14] px-3 py-1.5 text-xs text-slate-100"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs text-slate-300 sm:col-span-2">
                  <span>{t.comboTypeLabel}</span>
                  <select
                    value={comboType}
                    onChange={(e) => setComboType(e.target.value as ComboType)}
                    className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    <option value="none">None / Transfer (No Combo)</option>
                    <option value="yield_x3">Cooking / Yield ×3 (25%)</option>
                    <option value="yield_x2">Double Craft ×2 (25%)</option>
                    <option value="upgrade_splendent">Equipment Splendent Proc (25%)</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">{t.ingredientsLabel}</span>
                  <button
                    type="button"
                    onClick={() => setIngredients((prev) => [...prev, { name: '', qty: 1 }])}
                    className="text-xs font-semibold text-sky-300 hover:underline"
                  >
                    {t.addIngredient}
                  </button>
                </div>
                {ingredients.map((ing, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      type="text"
                      value={ing.name}
                      placeholder="Item name (e.g. Orichalcum Ore)"
                      onChange={(e) =>
                        setIngredients((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                        )
                      }
                      className="flex-1 rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1 text-xs text-slate-100"
                    />
                    <input
                      type="number"
                      min={1}
                      value={ing.qty}
                      onChange={(e) =>
                        setIngredients((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, qty: Math.max(1, Number(e.target.value)) } : row
                          )
                        )
                      }
                      className="font-mono-num w-20 rounded-lg border border-slate-700 bg-[#070b14] px-2 py-1 text-center text-xs text-slate-100"
                    />
                    {ingredients.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setIngredients((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="submit"
                className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-slate-950"
                style={{ background: 'var(--accent-primary)' }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {t.save}
              </button>
            </form>

            {customRecipes.length > 0 && (
              <div className="flex flex-col gap-2">
                {customRecipes.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-100">{r.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {r.profession} · M{r.requiredMastery} ·{' '}
                        {r.ingredients.map((i) => `${i.name} ×${i.qty}`).join(', ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomRecipe(r.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3 w-3" />
                      {t.deleteCustomRecipe}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {overrideEntries.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">0 overrides</p>
            ) : (
              overrideEntries.map(([recipeId, ov]) => {
                const rec = allRecipes.find((r) => r.id === recipeId);
                return (
                  <div
                    key={recipeId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-100">{rec?.name ?? recipeId}</p>
                      <p className="font-mono-num text-[11px] text-slate-400">
                        {ov.successRate !== undefined &&
                          `Success ${(ov.successRate * 100).toFixed(1)}% · `}
                        {ov.comboActivationRate !== undefined &&
                          `Combo ${(ov.comboActivationRate * 100).toFixed(1)}% · `}
                        {ov.ignoreCombo ? 'No Combo' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onClearOverride(recipeId)}
                      className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
                    >
                      {t.resetOverride}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </NativeDialog>
  );
}
