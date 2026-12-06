import type { Recipe, RecipeOverride, StepAttemptStats } from './types';

/**
 * In AION 2 Global, crafting success rate scales upward as profession mastery
 * exceeds the recipe requirement, reaching its cap around +45 levels above the recipe.
 */
export const MASTERY_CAP_GAP = 45;
const Z_85 = 1.0364333894937898; // 85th percentile of standard normal

export function formatMasteryStage(level: number): {
  stage: 'Novice' | 'Professional';
  stageLevel: number;
  totalLevel: number;
} {
  const clamped = Math.max(1, Math.min(100, Math.round(level)));
  if (clamped <= 50) {
    return { stage: 'Novice', stageLevel: clamped, totalLevel: clamped };
  }
  return { stage: 'Professional', stageLevel: clamped - 50, totalLevel: clamped };
}

export function computeBaseSuccessRate(
  recipe: Recipe,
  professionLevel: number,
  override?: RecipeOverride
): { rate: number; isUnderLeveled: boolean } {
  const isUnderLeveled = recipe.requiredMastery > 0 && professionLevel < recipe.requiredMastery;

  if (override?.successRate !== undefined && Number.isFinite(override.successRate)) {
    return {
      rate: Math.max(0.01, Math.min(1, override.successRate)),
      isUnderLeveled,
    };
  }

  if (
    recipe.isTransferCraft ||
    recipe.variant === 'guaranteed_bound' ||
    recipe.minSuccessRate >= 1
  ) {
    return { rate: 1, isUnderLeveled };
  }

  const gap = Math.max(0, professionLevel - recipe.requiredMastery);
  const ratio = Math.min(1, gap / MASTERY_CAP_GAP);
  const interpolated =
    recipe.minSuccessRate + (recipe.maxSuccessRate - recipe.minSuccessRate) * ratio;

  return {
    rate: Math.max(0.01, Math.min(1, interpolated)),
    isUnderLeveled,
  };
}

/**
 * Exact discrete 85th percentile for Negative Binomial(r, p):
 * smallest integer n >= r such that P(Binomial(n, p) >= r) >= 0.85.
 * Uses log-space recurrence for numerical stability, falling back to normal approx for large r.
 */
export function negBinQuantile(r: number, p: number, quantile = 0.85): number {
  if (r <= 0) return 0;
  if (p >= 0.999999) return r;

  const clampedP = Math.max(0.005, Math.min(0.999999, p));

  if (r > 180) {
    const mean = r / clampedP;
    const variance = (r * (1 - clampedP)) / (clampedP * clampedP);
    return Math.max(Math.ceil(mean), Math.ceil(mean + Z_85 * Math.sqrt(variance)));
  }

  // Exact PMF recurrence for NegBin:
  // P(N = r) = p^r
  // P(N = n+1) = P(N = n) * (n / (n + 1 - r)) * (1 - p)
  const q = 1 - clampedP;
  let logPmf = r * Math.log(clampedP);
  let cdf = Math.exp(logPmf);
  let n = r;
  const maxIter = Math.max(5000, Math.ceil((r / clampedP) * 8));

  while (cdf < quantile && n < maxIter) {
    logPmf += Math.log(n) - Math.log(n + 1 - r) + Math.log(q);
    n += 1;
    cdf += Math.exp(logPmf);
  }

  return Math.max(r, Math.ceil(r / clampedP), n);
}

/**
 * Exact discrete renewal DP for yield-multiplier combos (e.g. Cooking x3 or Alchemy x2):
 * Each attempt yields:
 *   0           with prob (1 - pBase)
 *   baseQty     with prob pBase * (1 - pCombo)
 *   mult*baseQty with prob pBase * pCombo
 * Returns exact expected attempts & 85th percentile attempts to accumulate >= targetQty.
 */
function solveYieldComboExact(
  targetQty: number,
  baseQty: number,
  pBase: number,
  pCombo: number,
  multiplier: number,
  quantile = 0.85
): { avgAttempts: number; safe85Attempts: number } {
  const unitsNeeded = Math.ceil(targetQty / baseQty);
  if (unitsNeeded <= 0) return { avgAttempts: 0, safe85Attempts: 0 };

  const pFail = 1 - pBase;
  const pSingle = pBase * (1 - pCombo);
  const pMult = pBase * pCombo;
  const meanYieldUnits = pSingle + multiplier * pMult;

  if (unitsNeeded > 220) {
    // Renewal CLT approximation for large batches
    const secondMoment = pSingle + multiplier * multiplier * pMult;
    const varY = Math.max(0, secondMoment - meanYieldUnits * meanYieldUnits);
    const meanN = unitsNeeded / meanYieldUnits;
    const sdN = Math.sqrt(varY * unitsNeeded) / Math.pow(meanYieldUnits, 1.5);
    return {
      avgAttempts: meanN,
      safe85Attempts: Math.max(Math.ceil(meanN), Math.ceil(meanN + Z_85 * sdN)),
    };
  }

  // Exact expected attempts E[N(k)] via backward DP:
  // E[N(k)] = (1 + pSingle * E[N(k-1)] + pMult * E[N(k-mult)]) / (1 - pFail)
  const E = new Float64Array(unitsNeeded + 1);
  for (let k = 1; k <= unitsNeeded; k++) {
    const prev1 = E[Math.max(0, k - 1)];
    const prevM = E[Math.max(0, k - multiplier)];
    E[k] = (1 + pSingle * prev1 + pMult * prevM) / pBase;
  }

  // Exact CDF P(total yield after n attempts >= unitsNeeded) via forward state DP
  let dist = new Float64Array(unitsNeeded + 1);
  dist[0] = 1;
  let n = 0;
  let safe85 = Math.ceil(E[unitsNeeded]);
  const maxSteps = Math.max(4000, Math.ceil(E[unitsNeeded] * 6));

  while (dist[unitsNeeded] < quantile && n < maxSteps) {
    const next = new Float64Array(unitsNeeded + 1);
    next[unitsNeeded] = dist[unitsNeeded];
    for (let s = 0; s < unitsNeeded; s++) {
      const prob = dist[s];
      if (prob === 0) continue;
      next[s] += prob * pFail;
      next[Math.min(unitsNeeded, s + 1)] += prob * pSingle;
      next[Math.min(unitsNeeded, s + multiplier)] += prob * pMult;
    }
    dist = next;
    n += 1;
  }
  safe85 = Math.max(Math.ceil(E[unitsNeeded]), n);

  return {
    avgAttempts: E[unitsNeeded],
    safe85Attempts: safe85,
  };
}

/**
 * Computes Min, Average (Expected Value), and Prudent 85th-percentile attempts
 * for crafting `targetOutputQty` of `recipe` at `professionLevel`.
 */
export function computeStepAttemptStats(
  recipe: Recipe,
  targetOutputQty: number,
  professionLevel: number,
  options: {
    globalIgnoreCombo: boolean;
    override?: RecipeOverride;
  }
): StepAttemptStats {
  const qty = Math.max(0, targetOutputQty);
  const { rate: baseSuccessRate, isUnderLeveled } = computeBaseSuccessRate(
    recipe,
    professionLevel,
    options.override
  );

  if (qty === 0) {
    return {
      minAttempts: 0,
      avgAttempts: 0,
      safe85Attempts: 0,
      baseSuccessRate,
      effectiveSuccessRate: baseSuccessRate,
      effectiveComboRate: 0,
      comboApplied: false,
      expectedYieldPerAttempt: recipe.outputQty * baseSuccessRate,
      isUnderLeveled,
    };
  }

  const ignoreCombo = Boolean(options.globalIgnoreCombo || options.override?.ignoreCombo);
  const minAttempts = Math.ceil(qty / Math.max(1, recipe.outputQty));

  const comboAct =
    options.override?.comboActivationRate !== undefined
      ? Math.max(0, Math.min(1, options.override.comboActivationRate))
      : recipe.comboActivationRate;

  const comboSucc =
    options.override?.comboSuccessRate !== undefined
      ? Math.max(0.01, Math.min(1, options.override.comboSuccessRate))
      : recipe.comboSuccessRate;

  const comboMult =
    options.override?.comboYieldMultiplier !== undefined
      ? Math.max(1, options.override.comboYieldMultiplier)
      : recipe.comboYieldMultiplier;

  // Case 1: Splendent combo-proc recipe (fishing for an upgraded Splendent piece)
  if (
    recipe.variant === 'combo_proc' &&
    recipe.comboType === 'upgrade_splendent' &&
    !ignoreCombo &&
    comboAct > 0
  ) {
    const effectiveRate = Math.max(0.005, baseSuccessRate * comboAct * comboSucc);
    const r = Math.ceil(qty / Math.max(1, recipe.outputQty));
    const avgAttempts = r / effectiveRate;
    const safe85Attempts = negBinQuantile(r, effectiveRate, 0.85);

    return {
      minAttempts,
      avgAttempts,
      safe85Attempts,
      baseSuccessRate,
      effectiveSuccessRate: effectiveRate,
      effectiveComboRate: comboAct * comboSucc,
      comboApplied: true,
      expectedYieldPerAttempt: recipe.outputQty * effectiveRate,
      isUnderLeveled,
    };
  }

  // Case 2: Yield-multiplier combo (Cooking x3 / Alchemy x2)
  if (
    (recipe.comboType === 'yield_x3' || recipe.comboType === 'yield_x2') &&
    !ignoreCombo &&
    comboAct > 0 &&
    comboMult > 1
  ) {
    const { avgAttempts, safe85Attempts } = solveYieldComboExact(
      qty,
      Math.max(1, recipe.outputQty),
      baseSuccessRate,
      comboAct,
      comboMult,
      0.85
    );
    const expectedYieldPerAttempt =
      baseSuccessRate * recipe.outputQty * (1 + (comboMult - 1) * comboAct);

    return {
      minAttempts,
      avgAttempts,
      safe85Attempts,
      baseSuccessRate,
      effectiveSuccessRate: baseSuccessRate,
      effectiveComboRate: comboAct,
      comboApplied: true,
      expectedYieldPerAttempt,
      isUnderLeveled,
    };
  }

  // Case 3: Standard craft (or Combo ignored / Transfer Crafting / Guaranteed Bound)
  const r = Math.ceil(qty / Math.max(1, recipe.outputQty));
  const avgAttempts = r / baseSuccessRate;
  const safe85Attempts = negBinQuantile(r, baseSuccessRate, 0.85);

  return {
    minAttempts,
    avgAttempts,
    safe85Attempts,
    baseSuccessRate,
    effectiveSuccessRate: baseSuccessRate,
    effectiveComboRate: 0,
    comboApplied: false,
    expectedYieldPerAttempt: recipe.outputQty * baseSuccessRate,
    isUnderLeveled,
  };
}
