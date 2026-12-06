import { computeStepAttemptStats } from './probability';
import type {
  CalculationResult,
  CharacterProfile,
  CraftStepSummary,
  CraftTreeNode,
  EstimateMode,
  Faction,
  ItemInfo,
  Recipe,
  RecipeOverride,
  ShoppingListItem,
  StepAttemptStats,
  TripletValue,
} from './types';

export interface CalculatorContext {
  recipes: Recipe[];
  itemsById: Map<string, ItemInfo>;
  profile: CharacterProfile;
  recipeOverrides: Record<string, RecipeOverride>;
  marketPrices: Record<string, number>;
  npcPriceOverrides: Record<string, number>;
}

const VARIANT_PRIORITY: Record<Recipe['variant'], number> = {
  standard: 0,
  combo_proc: 1,
  transfer: 2,
  guaranteed_bound: 3,
  batch: 4,
};

/**
 * Picks the canonical recipe for expanding an intermediate itemId given the active faction.
 * Prefers faction-matching 1x standard crafts over batch (x10/x30) or bound alternatives.
 */
export function resolveIntermediateRecipe(
  itemId: string,
  faction: Faction,
  recipesByResultItem: Map<string, Recipe[]>
): Recipe | null {
  const candidates = recipesByResultItem.get(itemId);
  if (!candidates || candidates.length === 0) return null;

  const factionMatches = candidates.filter(
    (r) => r.faction === 'both' || r.faction === faction
  );
  const pool = factionMatches.length > 0 ? factionMatches : candidates;

  return [...pool].sort((a, b) => {
    const varDiff = VARIANT_PRIORITY[a.variant] - VARIANT_PRIORITY[b.variant];
    if (varDiff !== 0) return varDiff;
    if (a.outputQty !== b.outputQty) return a.outputQty - b.outputQty;
    return a.requiredMastery - b.requiredMastery;
  })[0];
}

interface ScenarioOutput {
  shoppingGross: Map<string, number>;
  shoppingOwned: Map<string, number>;
  shoppingNeeded: Map<string, number>;
  shoppingIsBuyOverride: Set<string>;
  stepGross: Map<string, number>;
  stepNet: Map<string, number>;
  stepOwned: Map<string, number>;
  stepAttempts: Map<string, number>;
  stepRecipe: Map<string, Recipe>;
  stepStats: Map<string, StepAttemptStats>;
  stepDepth: Map<string, number>;
  topTargetRecipeIds: Set<string>;
}

function pickModeAttempts(stats: StepAttemptStats, mode: EstimateMode): number {
  if (mode === 'min') return stats.minAttempts;
  if (mode === 'avg') return stats.avgAttempts;
  return stats.safe85Attempts;
}

function runScenario(
  ctx: CalculatorContext,
  recipesById: Map<string, Recipe>,
  recipesByResultItem: Map<string, Recipe[]>,
  mode: EstimateMode
): ScenarioOutput {
  const { profile, recipeOverrides } = ctx;

  // Step 1: Collect top-level queued recipes (aggregate duplicates of the exact same recipeId)
  const queuedByRecipeId = new Map<string, number>();
  for (const entry of profile.queue) {
    if (entry.quantity <= 0) continue;
    if (!recipesById.has(entry.recipeId)) continue;
    queuedByRecipeId.set(
      entry.recipeId,
      (queuedByRecipeId.get(entry.recipeId) || 0) + entry.quantity
    );
  }

  const shoppingGross = new Map<string, number>();
  const shoppingOwned = new Map<string, number>();
  const shoppingNeeded = new Map<string, number>();
  const shoppingIsBuyOverride = new Set<string>();

  const stepGross = new Map<string, number>();
  const stepNet = new Map<string, number>();
  const stepOwned = new Map<string, number>();
  const stepAttempts = new Map<string, number>();
  const stepRecipe = new Map<string, Recipe>();
  const stepStats = new Map<string, StepAttemptStats>();
  const stepDepth = new Map<string, number>();
  const topTargetRecipeIds = new Set<string>(queuedByRecipeId.keys());

  // Build reachable intermediate DAG from queue ingredients so we can process in topological order
  // and subtract `ownedItems` once per shared intermediate item (avoiding double counting).
  const intermediateRecipeByItem = new Map<string, Recipe>();
  const deps = new Map<string, Set<string>>(); // itemId -> set of ingredient itemIds
  const visited = new Set<string>();

  function discover(itemId: string, stack: Set<string>) {
    if (visited.has(itemId) || stack.has(itemId)) return;
    if (profile.buyOverrides[itemId]) return;
    const rec = resolveIntermediateRecipe(itemId, profile.faction, recipesByResultItem);
    if (!rec) return;

    visited.add(itemId);
    intermediateRecipeByItem.set(itemId, rec);
    stack.add(itemId);
    const childSet = new Set<string>();
    for (const ing of rec.ingredients) {
      if (ing.itemId === itemId || stack.has(ing.itemId)) continue;
      childSet.add(ing.itemId);
      discover(ing.itemId, stack);
    }
    deps.set(itemId, childSet);
    stack.delete(itemId);
  }

  for (const recipeId of queuedByRecipeId.keys()) {
    const rec = recipesById.get(recipeId)!;
    const stack = new Set<string>([rec.resultItemId]);
    for (const ing of rec.ingredients) {
      discover(ing.itemId, stack);
    }
  }

  // Topological sort of craftable intermediate items (parents before children)
  // Using Kahn's algorithm on edges parent -> child
  const inDegree = new Map<string, number>();
  for (const itemId of intermediateRecipeByItem.keys()) {
    inDegree.set(itemId, 0);
  }
  for (const [, children] of deps.entries()) {
    for (const c of children) {
      if (inDegree.has(c)) {
        inDegree.set(c, (inDegree.get(c) || 0) + 1);
      }
    }
  }

  const topoOrder: string[] = [];
  const queueNodes: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queueNodes.push(id);
  }
  while (queueNodes.length > 0) {
    const cur = queueNodes.shift()!;
    topoOrder.push(cur);
    for (const c of deps.get(cur) || []) {
      if (!inDegree.has(c)) continue;
      const nextDeg = (inDegree.get(c) || 1) - 1;
      inDegree.set(c, nextDeg);
      if (nextDeg === 0) queueNodes.push(c);
    }
  }
  // Safety fallback if any node remained due to unexpected cycle
  for (const id of intermediateRecipeByItem.keys()) {
    if (!topoOrder.includes(id)) topoOrder.push(id);
  }

  // Track demand on all ingredient items (intermediate + raw)
  const itemDemand = new Map<string, number>();
  const itemMaxDepth = new Map<string, number>();

  // Step 2: Process top-level queued targets directly (user explicitly requested crafting `qty`)
  for (const [recipeId, targetQty] of queuedByRecipeId.entries()) {
    const recipe = recipesById.get(recipeId)!;
    const profLevel = profile.professions[recipe.profession] ?? 1;
    const stats = computeStepAttemptStats(recipe, targetQty, profLevel, {
      globalIgnoreCombo: profile.globalIgnoreCombo,
      override: recipeOverrides[recipe.id],
    });
    const attempts = pickModeAttempts(stats, mode);

    const stepKey = `target:${recipe.id}`;
    stepGross.set(stepKey, targetQty);
    stepNet.set(stepKey, targetQty);
    stepOwned.set(stepKey, 0);
    stepAttempts.set(stepKey, attempts);
    stepRecipe.set(stepKey, recipe);
    stepStats.set(stepKey, stats);
    stepDepth.set(stepKey, 0);

    for (const ing of recipe.ingredients) {
      const addQty = attempts * ing.qty;
      itemDemand.set(ing.itemId, (itemDemand.get(ing.itemId) || 0) + addQty);
      itemMaxDepth.set(ing.itemId, Math.max(itemMaxDepth.get(ing.itemId) || 0, 1));
    }
  }

  // Step 3: Process craftable intermediates in topological order (parents -> children)
  for (const itemId of topoOrder) {
    const gross = itemDemand.get(itemId) || 0;
    if (gross <= 0) continue;

    const ownedTotal = Math.max(0, profile.ownedItems[itemId] || 0);
    const ownedUsed = Math.min(gross, ownedTotal);
    const net = Math.max(0, gross - ownedUsed);
    const depth = itemMaxDepth.get(itemId) || 1;
    const recipe = intermediateRecipeByItem.get(itemId)!;
    const profLevel = profile.professions[recipe.profession] ?? 1;

    const stats = computeStepAttemptStats(recipe, net, profLevel, {
      globalIgnoreCombo: profile.globalIgnoreCombo,
      override: recipeOverrides[recipe.id],
    });
    const attempts = pickModeAttempts(stats, mode);

    const stepKey = `sub:${itemId}`;
    stepGross.set(stepKey, gross);
    stepNet.set(stepKey, net);
    stepOwned.set(stepKey, ownedUsed);
    stepAttempts.set(stepKey, attempts);
    stepRecipe.set(stepKey, recipe);
    stepStats.set(stepKey, stats);
    stepDepth.set(stepKey, depth);

    if (attempts > 0) {
      for (const ing of recipe.ingredients) {
        const addQty = attempts * ing.qty;
        itemDemand.set(ing.itemId, (itemDemand.get(ing.itemId) || 0) + addQty);
        itemMaxDepth.set(
          ing.itemId,
          Math.max(itemMaxDepth.get(ing.itemId) || 0, depth + 1)
        );
      }
    }
  }

  // Step 4: Collect all leaf / buy-override items into the shopping list
  for (const [itemId, gross] of itemDemand.entries()) {
    if (gross <= 0) continue;
    const isCraftedIntermediate = intermediateRecipeByItem.has(itemId);
    if (isCraftedIntermediate) continue;

    const ownedTotal = Math.max(0, profile.ownedItems[itemId] || 0);
    const ownedUsed = Math.min(gross, ownedTotal);
    const net = Math.max(0, gross - ownedUsed);

    shoppingGross.set(itemId, gross);
    shoppingOwned.set(itemId, ownedUsed);
    shoppingNeeded.set(itemId, net);
    if (profile.buyOverrides[itemId]) {
      shoppingIsBuyOverride.add(itemId);
    }
  }

  return {
    shoppingGross,
    shoppingOwned,
    shoppingNeeded,
    shoppingIsBuyOverride,
    stepGross,
    stepNet,
    stepOwned,
    stepAttempts,
    stepRecipe,
    stepStats,
    stepDepth,
    topTargetRecipeIds,
  };
}

function roundStat(val: number): number {
  if (Math.abs(val - Math.round(val)) < 1e-6) return Math.round(val);
  return Math.round(val * 10) / 10;
}

export function calculateCraftingPlan(ctx: CalculatorContext): CalculationResult {
  const { recipes, itemsById, profile, recipeOverrides, marketPrices, npcPriceOverrides } = ctx;

  const recipesById = new Map<string, Recipe>();
  const recipesByResultItem = new Map<string, Recipe[]>();
  for (const r of recipes) {
    recipesById.set(r.id, r);
    const list = recipesByResultItem.get(r.resultItemId) || [];
    list.push(r);
    recipesByResultItem.set(r.resultItemId, list);
  }

  const sMin = runScenario(ctx, recipesById, recipesByResultItem, 'min');
  const sAvg = runScenario(ctx, recipesById, recipesByResultItem, 'avg');
  const sSafe = runScenario(ctx, recipesById, recipesByResultItem, 'safe85');

  // Build Shopping List
  const allShoppingIds = new Set<string>([
    ...sMin.shoppingGross.keys(),
    ...sAvg.shoppingGross.keys(),
    ...sSafe.shoppingGross.keys(),
  ]);

  const shoppingList: ShoppingListItem[] = [];
  let gatherItemCount = 0;
  let vendorItemCount = 0;
  let dropItemCount = 0;
  let boughtIntermediateCount = 0;
  const npcCost: TripletValue = { min: 0, avg: 0, safe85: 0 };
  const marketCost: TripletValue = { min: 0, avg: 0, safe85: 0 };
  const totalKinah: TripletValue = { min: 0, avg: 0, safe85: 0 };

  for (const itemId of allShoppingIds) {
    const info = itemsById.get(itemId);
    const name = info?.name ?? itemId;
    const rarity = info?.rarity ?? 'Common';
    const isBuyOverride = Boolean(profile.buyOverrides[itemId]);
    const source = info?.source ?? 'drop';
    const sourceDetail = info?.sourceDetail ?? 'Unknown';

    const gross: TripletValue = {
      min: Math.ceil(sMin.shoppingGross.get(itemId) || 0),
      avg: roundStat(sAvg.shoppingGross.get(itemId) || 0),
      safe85: Math.ceil(sSafe.shoppingGross.get(itemId) || 0),
    };
    const owned = Math.max(0, profile.ownedItems[itemId] || 0);
    const needed: TripletValue = {
      min: Math.ceil(sMin.shoppingNeeded.get(itemId) || 0),
      avg: roundStat(sAvg.shoppingNeeded.get(itemId) || 0),
      safe85: Math.ceil(sSafe.shoppingNeeded.get(itemId) || 0),
    };

    const unitNpcPrice =
      npcPriceOverrides[itemId] !== undefined
        ? npcPriceOverrides[itemId]
        : info?.npcPrice ?? null;
    const unitMarketPrice =
      marketPrices[itemId] !== undefined && marketPrices[itemId] > 0
        ? marketPrices[itemId]
        : null;

    let unitEffectivePrice: number | null = null;
    let priceSource: 'npc' | 'market' | 'none' = 'none';
    if (unitMarketPrice !== null) {
      unitEffectivePrice = unitMarketPrice;
      priceSource = 'market';
    } else if (unitNpcPrice !== null) {
      unitEffectivePrice = unitNpcPrice;
      priceSource = 'npc';
    }

    const cost: TripletValue =
      unitEffectivePrice !== null
        ? {
            min: Math.round(needed.min * unitEffectivePrice),
            avg: Math.round(needed.avg * unitEffectivePrice),
            safe85: Math.round(needed.safe85 * unitEffectivePrice),
          }
        : { min: 0, avg: 0, safe85: 0 };

    if (priceSource === 'npc') {
      npcCost.min += cost.min;
      npcCost.avg += cost.avg;
      npcCost.safe85 += cost.safe85;
    } else if (priceSource === 'market') {
      marketCost.min += cost.min;
      marketCost.avg += cost.avg;
      marketCost.safe85 += cost.safe85;
    }
    totalKinah.min += cost.min;
    totalKinah.avg += cost.avg;
    totalKinah.safe85 += cost.safe85;

    if (isBuyOverride) boughtIntermediateCount++;
    else if (source === 'gather') gatherItemCount++;
    else if (source === 'vendor') vendorItemCount++;
    else dropItemCount++;

    shoppingList.push({
      itemId,
      name,
      rarity,
      source,
      sourceDetail,
      isBuyOverride,
      gatherNodeId: info?.gatherNodeId ?? null,
      gatherMaps: info?.gatherMaps ?? [],
      gross,
      owned,
      needed,
      unitNpcPrice,
      unitMarketPrice,
      unitEffectivePrice,
      priceSource,
      cost,
    });
  }

  // Sort shopping list: gather -> vendor -> bought intermediates -> drop, then by avg needed desc
  const sourceRank = (it: ShoppingListItem) => {
    if (it.isBuyOverride) return 2;
    if (it.source === 'gather') return 0;
    if (it.source === 'vendor') return 1;
    return 3;
  };
  shoppingList.sort((a, b) => {
    const sr = sourceRank(a) - sourceRank(b);
    if (sr !== 0) return sr;
    return b.needed.avg - a.needed.avg || a.name.localeCompare(b.name);
  });

  // Build Craft Steps (ordered bottom-up: deepest intermediates first, top targets last)
  const allStepKeys = new Set<string>([
    ...sMin.stepRecipe.keys(),
    ...sAvg.stepRecipe.keys(),
    ...sSafe.stepRecipe.keys(),
  ]);

  const craftSteps: CraftStepSummary[] = [];
  const totalCrafts: TripletValue = { min: 0, avg: 0, safe85: 0 };
  let hasUnderLeveledSteps = false;

  for (const key of allStepKeys) {
    const recipe = sAvg.stepRecipe.get(key) || sMin.stepRecipe.get(key)!;
    const isTopTarget = key.startsWith('target:');
    const itemId = recipe.resultItemId;
    const depth = Math.max(
      sMin.stepDepth.get(key) || 0,
      sAvg.stepDepth.get(key) || 0,
      sSafe.stepDepth.get(key) || 0
    );
    const stats =
      sAvg.stepStats.get(key) ||
      sMin.stepStats.get(key) ||
      computeStepAttemptStats(recipe, 1, profile.professions[recipe.profession] ?? 1, {
        globalIgnoreCombo: profile.globalIgnoreCombo,
        override: recipeOverrides[recipe.id],
      });

    if (stats.isUnderLeveled) hasUnderLeveledSteps = true;

    const attempts: TripletValue = {
      min: Math.ceil(sMin.stepAttempts.get(key) || 0),
      avg: roundStat(sAvg.stepAttempts.get(key) || 0),
      safe85: Math.ceil(sSafe.stepAttempts.get(key) || 0),
    };
    totalCrafts.min += attempts.min;
    totalCrafts.avg = roundStat(totalCrafts.avg + attempts.avg);
    totalCrafts.safe85 += attempts.safe85;

    craftSteps.push({
      itemId,
      recipe,
      depth,
      isTopTarget,
      isBuyOverride: Boolean(profile.buyOverrides[itemId]),
      owned: isTopTarget ? 0 : Math.max(0, profile.ownedItems[itemId] || 0),
      grossNeeded: {
        min: Math.ceil(sMin.stepGross.get(key) || 0),
        avg: roundStat(sAvg.stepGross.get(key) || 0),
        safe85: Math.ceil(sSafe.stepGross.get(key) || 0),
      },
      netNeeded: {
        min: Math.ceil(sMin.stepNet.get(key) || 0),
        avg: roundStat(sAvg.stepNet.get(key) || 0),
        safe85: Math.ceil(sSafe.stepNet.get(key) || 0),
      },
      attempts,
      stats,
    });
  }

  // Bottom-up execution order: deepest intermediates first, targets last
  craftSteps.sort((a, b) => {
    if (b.depth !== a.depth) return b.depth - a.depth;
    if (a.isTopTarget !== b.isTopTarget) return a.isTopTarget ? 1 : -1;
    return a.recipe.name.localeCompare(b.recipe.name);
  });

  // Build hierarchical Craft Tree for UI display
  function buildTreeBranch(
    itemId: string,
    recipe: Recipe | null,
    reqMin: number,
    reqAvg: number,
    reqSafe: number,
    isTopTarget: boolean,
    pathKey: string,
    ancestors: Set<string>
  ): CraftTreeNode {
    const info = itemsById.get(itemId);
    const isBuyOverride = !isTopTarget && Boolean(profile.buyOverrides[itemId]);
    const ownedAvail = isTopTarget ? 0 : Math.max(0, profile.ownedItems[itemId] || 0);

    const netMin = Math.max(0, reqMin - ownedAvail);
    const netAvg = Math.max(0, reqAvg - ownedAvail);
    const netSafe = Math.max(0, reqSafe - ownedAvail);

    const effectiveRecipe =
      recipe ??
      (!isBuyOverride
        ? resolveIntermediateRecipe(itemId, profile.faction, recipesByResultItem)
        : null);

    let attempts: TripletValue | null = null;
    let stats: StepAttemptStats | null = null;
    const children: CraftTreeNode[] = [];

    if (effectiveRecipe && !isBuyOverride && !ancestors.has(itemId)) {
      const profLevel = profile.professions[effectiveRecipe.profession] ?? 1;
      const stMin = computeStepAttemptStats(effectiveRecipe, netMin, profLevel, {
        globalIgnoreCombo: profile.globalIgnoreCombo,
        override: recipeOverrides[effectiveRecipe.id],
      });
      const stAvg = computeStepAttemptStats(effectiveRecipe, netAvg, profLevel, {
        globalIgnoreCombo: profile.globalIgnoreCombo,
        override: recipeOverrides[effectiveRecipe.id],
      });
      const stSafe = computeStepAttemptStats(effectiveRecipe, netSafe, profLevel, {
        globalIgnoreCombo: profile.globalIgnoreCombo,
        override: recipeOverrides[effectiveRecipe.id],
      });

      stats = stAvg;
      attempts = {
        min: stMin.minAttempts,
        avg: roundStat(stAvg.avgAttempts),
        safe85: stSafe.safe85Attempts,
      };

      const nextAnc = new Set(ancestors);
      nextAnc.add(itemId);

      for (const ing of effectiveRecipe.ingredients) {
        children.push(
          buildTreeBranch(
            ing.itemId,
            null,
            stMin.minAttempts * ing.qty,
            stAvg.avgAttempts * ing.qty,
            stSafe.safe85Attempts * ing.qty,
            false,
            `${pathKey}>${ing.itemId}`,
            nextAnc
          )
        );
      }
    }

    return {
      key: pathKey,
      itemId,
      name: info?.name ?? effectiveRecipe?.name ?? itemId,
      rarity: info?.rarity ?? effectiveRecipe?.rarity ?? 'Common',
      source: info?.source ?? (effectiveRecipe ? 'crafted' : 'drop'),
      sourceDetail: info?.sourceDetail ?? effectiveRecipe?.profession ?? '',
      recipe: effectiveRecipe,
      isBuyOverride,
      isTopTarget,
      required: {
        min: Math.ceil(reqMin),
        avg: roundStat(reqAvg),
        safe85: Math.ceil(reqSafe),
      },
      ownedApplied: ownedAvail,
      netRequired: {
        min: Math.ceil(netMin),
        avg: roundStat(netAvg),
        safe85: Math.ceil(netSafe),
      },
      attempts,
      stats,
      children,
    };
  }

  const tree: CraftTreeNode[] = [];
  for (const entry of profile.queue) {
    if (entry.quantity <= 0) continue;
    const rec = recipesById.get(entry.recipeId);
    if (!rec) continue;
    tree.push(
      buildTreeBranch(
        rec.resultItemId,
        rec,
        entry.quantity,
        entry.quantity,
        entry.quantity,
        true,
        `q:${entry.id}`,
        new Set<string>()
      )
    );
  }

  return {
    shoppingList,
    craftSteps,
    tree,
    totals: {
      distinctBaseItems: shoppingList.length,
      gatherItemCount,
      vendorItemCount,
      dropItemCount,
      boughtIntermediateCount,
      totalCrafts,
      npcCost,
      marketCost,
      totalKinah,
      hasUnderLeveledSteps,
    },
  };
}
