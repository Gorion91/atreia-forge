import { describe, expect, it } from 'vitest';
import { computeBaseSuccessRate, computeStepAttemptStats } from '../probability';
import { calculateCraftingPlan } from '../calculator';
import {
  buildOptimizedFarmingLoop,
  computeGatheringHotspots,
  computeLoopLength,
  extractNeededGatherResources,
} from '../gathering';
import {
  decodeCraftingList,
  encodeCraftingList,
} from '../craftingListCodec';
import {
  buildA2ToolsTargetExport,
  buildOwnedMapFromA2Tools,
  decodeA2ToolsInventoryCode,
} from '../a2toolsBridge';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const pluginLogicSrc = fs.readFileSync(
  path.resolve(__dirname, '../../../a2tools-plugin/atreia-forge-tracker/logic.js'),
  'utf-8'
);
const pluginSandbox: Record<string, unknown> = {
  btoa,
  atob,
  TextEncoder,
  TextDecoder,
};
pluginSandbox.globalThis = pluginSandbox;
vm.runInNewContext(pluginLogicSrc, pluginSandbox);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pluginLogic = pluginSandbox.ATREIA_TRACKER_LOGIC as any;
import { ALL_MAPS, buildMergedDatabase } from '../../data/database';
import { createInitialState } from '../../storage/LocalStorageAdapter';
import type { Recipe } from '../types';

const { recipes, itemsById } = buildMergedDatabase([]);

describe('Probability Engine', () => {
  it('scales base success rate monotonically with profession mastery up to cap', () => {
    const sample = recipes.find((r) => r.name === 'Orichalcum Longsword' && r.variant === 'standard')!;
    expect(sample).toBeDefined();

    const atReq = computeBaseSuccessRate(sample, sample.requiredMastery);
    const mid = computeBaseSuccessRate(sample, sample.requiredMastery + 20);
    const capped = computeBaseSuccessRate(sample, sample.requiredMastery + 60);

    expect(atReq.isUnderLeveled).toBe(false);
    expect(atReq.rate).toBeCloseTo(sample.minSuccessRate, 5);
    expect(mid.rate).toBeGreaterThan(atReq.rate);
    expect(mid.rate).toBeLessThan(sample.maxSuccessRate);
    expect(capped.rate).toBeCloseTo(sample.maxSuccessRate, 5);

    const under = computeBaseSuccessRate(sample, sample.requiredMastery - 1);
    expect(under.isUnderLeveled).toBe(true);
  });

  it('Cooking x3 combo reduces average attempts when enabled, and ignoring combo increases them', () => {
    const food = recipes.find((r) => r.profession === 'Cooking' && r.comboType === 'yield_x3')!;
    expect(food).toBeDefined();

    const withCombo = computeStepAttemptStats(food, 30, 80, { globalIgnoreCombo: false });
    const withoutCombo = computeStepAttemptStats(food, 30, 80, { globalIgnoreCombo: true });

    expect(withCombo.comboApplied).toBe(true);
    expect(withoutCombo.comboApplied).toBe(false);
    expect(withCombo.avgAttempts).toBeLessThan(withoutCombo.avgAttempts);
    expect(withoutCombo.safe85Attempts).toBeGreaterThanOrEqual(Math.ceil(withoutCombo.avgAttempts));
    expect(withCombo.safe85Attempts).toBeGreaterThanOrEqual(Math.ceil(withCombo.avgAttempts));
  });

  it('Splendent combo-proc increases expected attempts vs ignoring combo', () => {
    const splendent = recipes.find(
      (r) => r.name === "Artisan's Splendent Orichalcum Longsword" && r.variant === 'combo_proc'
    )!;
    expect(splendent).toBeDefined();

    const withCombo = computeStepAttemptStats(splendent, 1, 75, { globalIgnoreCombo: false });
    const withoutCombo = computeStepAttemptStats(splendent, 1, 75, { globalIgnoreCombo: true });

    expect(withCombo.comboApplied).toBe(true);
    expect(withCombo.avgAttempts).toBeGreaterThan(3.5);
    expect(withoutCombo.avgAttempts).toBeLessThan(1.5);
    expect(withCombo.safe85Attempts).toBeGreaterThanOrEqual(Math.ceil(withCombo.avgAttempts));
  });

  it('Transfer Crafting recipes have 100% guaranteed success (min = avg = safe85)', () => {
    const transfer = recipes.find((r) => r.isTransferCraft)!;
    expect(transfer).toBeDefined();

    const stats = computeStepAttemptStats(transfer, 2, 1, { globalIgnoreCombo: false });
    expect(stats.baseSuccessRate).toBe(1);
    expect(stats.minAttempts).toBe(2);
    expect(stats.avgAttempts).toBe(2);
    expect(stats.safe85Attempts).toBe(2);
  });
});

describe('Recursive DAG Crafting Calculator', () => {
  it('expands full Dragon Lord chain down to base Orichalcum Ore and Odyle', () => {
    const state = createInitialState();
    const profile = state.profiles[0];
    const tdl = recipes.find(
      (r) => r.name === 'True Dragon Lord Longsword' && r.variant === 'standard'
    )!;
    expect(tdl).toBeDefined();

    profile.queue = [{ id: 'q1', recipeId: tdl.id, quantity: 1 }];
    const result = calculateCraftingPlan({
      recipes,
      itemsById,
      profile,
      recipeOverrides: {},
      marketPrices: {},
      npcPriceOverrides: {},
    });

    const itemIds = new Set(result.shoppingList.map((i) => i.itemId));
    expect(itemIds.has('orichalcum-ore')).toBe(true);
    expect(itemIds.has('odyle')).toBe(true);
    expect(itemIds.has('radiant-orichalcum-ore')).toBe(true);
    expect(itemIds.has('wrathful-mind')).toBe(true);

    // Average and Safe85 should exceed Min across the RNG chain
    const ore = result.shoppingList.find((i) => i.itemId === 'orichalcum-ore')!;
    expect(ore.needed.avg).toBeGreaterThan(ore.needed.min);
    expect(ore.needed.safe85).toBeGreaterThanOrEqual(Math.ceil(ore.needed.avg));
  });

  it('collapses subtree when buy override or owned intermediate is set', () => {
    const state = createInitialState();
    const profile = state.profiles[0];
    const tdl = recipes.find(
      (r) => r.name === 'True Dragon Lord Longsword' && r.variant === 'standard'
    )!;
    profile.queue = [{ id: 'q1', recipeId: tdl.id, quantity: 1 }];
    profile.buyOverrides = { 'artisans-splendent-orichalcum-longsword': true };

    const resBought = calculateCraftingPlan({
      recipes,
      itemsById,
      profile,
      recipeOverrides: {},
      marketPrices: {},
      npcPriceOverrides: {},
    });

    const boughtItem = resBought.shoppingList.find(
      (i) => i.itemId === 'artisans-splendent-orichalcum-longsword'
    );
    expect(boughtItem).toBeDefined();
    expect(boughtItem?.isBuyOverride).toBe(true);
    // Base Orichalcum Ore from the collapsed Orichalcum Longsword chain should no longer be required
    expect(resBought.shoppingList.some((i) => i.itemId === 'orichalcum-ore')).toBe(false);
  });

  it('handles multi-item queue with shared owned ingredients without double subtraction', () => {
    const state = createInitialState();
    const profile = state.profiles[0];
    const r1 = recipes.find((r) => r.name === 'Orichalcum Ingot' && r.outputQty === 1)!;
    const r2 = recipes.find((r) => r.name === 'Orichalcum Longsword' && r.variant === 'standard')!;
    profile.queue = [
      { id: 'q1', recipeId: r1.id, quantity: 5 },
      { id: 'q2', recipeId: r2.id, quantity: 2 },
    ];
    profile.ownedItems = { 'orichalcum-ore': 10 };
    profile.globalIgnoreCombo = true;

    const result = calculateCraftingPlan({
      recipes,
      itemsById,
      profile,
      recipeOverrides: {},
      marketPrices: {},
      npcPriceOverrides: {},
    });

    const ore = result.shoppingList.find((i) => i.itemId === 'orichalcum-ore')!;
    // Min gross: 5*2 (for 5 ingots) + 2*3*2 (for 6 ingots in 2 longswords) = 22; minus 10 owned = 12
    expect(ore.gross.min).toBe(22);
    expect(ore.needed.min).toBe(12);
  });

  it('respects custom recipe overrides cleanly', () => {
    const custom: Recipe = {
      id: 'custom-test',
      resultItemId: 'custom-potion',
      name: 'Custom Guild Potion',
      profession: 'Alchemy',
      faction: 'both',
      rarity: 'Epic',
      requiredMastery: 10,
      outputQty: 1,
      minSuccessRate: 0.5,
      maxSuccessRate: 0.9,
      variant: 'standard',
      isTransferCraft: false,
      transferFromItemId: null,
      comboType: 'yield_x3',
      comboActivationRate: 0.25,
      comboSuccessRate: 1,
      comboYieldMultiplier: 3,
      isCustom: true,
      ingredients: [{ itemId: 'odyle', name: 'Odyle', qty: 4 }],
    };

    const merged = buildMergedDatabase([custom]);
    const state = createInitialState();
    state.profiles[0].queue = [{ id: 'c1', recipeId: custom.id, quantity: 10 }];

    const res = calculateCraftingPlan({
      recipes: merged.recipes,
      itemsById: merged.itemsById,
      profile: state.profiles[0],
      recipeOverrides: { 'custom-test': { successRate: 1, ignoreCombo: true } },
      marketPrices: {},
      npcPriceOverrides: {},
    });

    const odyle = res.shoppingList.find((i) => i.itemId === 'odyle')!;
    expect(odyle.needed.min).toBe(40);
    expect(odyle.needed.avg).toBe(40);
  });
});

describe('Gathering Hotspot Clustering & Loop Route Solver', () => {
  it('ranks multi-resource hotspots on faction map and generates a non-empty closed loop', () => {
    const state = createInitialState();
    const profile = state.profiles[0];
    profile.faction = 'elyos';

    const tdl = recipes.find(
      (r) => r.name === 'True Dragon Lord Longsword' && r.variant === 'standard'
    )!;
    const food = recipes.find((r) => r.name === "White Dragon's Beef Wellington")!;
    profile.queue = [
      { id: 'q1', recipeId: tdl.id, quantity: 1 },
      { id: 'q2', recipeId: food.id, quantity: 10 },
    ];

    const plan = calculateCraftingPlan({
      recipes,
      itemsById,
      profile,
      recipeOverrides: {},
      marketPrices: {},
      npcPriceOverrides: {},
    });

    const needed = extractNeededGatherResources(plan.shoppingList, 'avg');
    expect(needed.length).toBeGreaterThanOrEqual(3); // Orichalcum Ore, Odyle, Inina, Kukuru

    const hotspots = computeGatheringHotspots(ALL_MAPS, needed, {
      faction: 'elyos',
      includeAbyss: true,
    });

    expect(hotspots.length).toBeGreaterThan(0);
    // Elyos should only see Verteron and Lower Reshanta (never Altgard)
    expect(hotspots.every((h) => h.mapKey !== 'altgard')).toBe(true);
    expect(hotspots[0].coveredResourceIds.length).toBeGreaterThanOrEqual(2);
    expect(hotspots[0].nearestLandmark).not.toBeNull();
    expect(hotspots[0].route.length).toBeGreaterThan(3);
  });

  it('2-opt optimization produces a valid loop no longer than naive order', () => {
    const pts = [
      { x: 0, y: 0, nodeId: 'a', nodeName: 'A', color: '#fff' },
      { x: 100, y: 100, nodeId: 'b', nodeName: 'B', color: '#fff' },
      { x: 100, y: 0, nodeId: 'a', nodeName: 'A', color: '#fff' },
      { x: 0, y: 100, nodeId: 'b', nodeName: 'B', color: '#fff' },
    ];
    const naiveLen = computeLoopLength(pts); // Figure-8 crossing = 2*141.4 + 2*100 = 482.8
    const opt = buildOptimizedFarmingLoop(pts, { x: 0, y: 0 }, 10);
    expect(opt.route).toHaveLength(4);
    expect(opt.lengthPx).toBeLessThan(naiveLen);
    expect(opt.lengthPx).toBeCloseTo(400, -1); // Clean square perimeter = 400
  });
});

describe('Shareable Crafting List Codec (AF1:...)', () => {
  it('encodes and decodes a Ludra raid prep list (scrolls, potions, serums, food)', () => {
    const queue = [
      { recipeId: 'alchemy-superior-speed-scroll-elyos', quantity: 14 },
      { recipeId: 'alchemy-superior-courage-scroll-elyos', quantity: 14 },
      { recipeId: 'alchemy-superior-life-potion-elyos', quantity: 30 },
      { recipeId: 'alchemy-superior-life-serum-elyos', quantity: 15 },
      { recipeId: 'cooking-white-dragons-beef-wellington-elyos', quantity: 15 },
    ];

    const code = encodeCraftingList({
      name: 'Ludra Raid Prep',
      note: '14 scroll, 30 potion, 15 serum + food',
      faction: 'elyos',
      queue,
    });

    expect(code.startsWith('AF1:')).toBe(true);

    // Should extract cleanly even when embedded inside a Discord message
    const decoded = decodeCraftingList(
      `@everyone lista per Ludra di stasera: ${code} fatela prima delle 21!`,
      recipes,
      { targetFaction: 'elyos' }
    );

    expect(decoded.name).toBe('Ludra Raid Prep');
    expect(decoded.note).toBe('14 scroll, 30 potion, 15 serum + food');
    expect(decoded.missingRecipeIds).toHaveLength(0);
    expect(decoded.entries).toHaveLength(5);
    expect(decoded.entries[0].quantity).toBe(14);
    expect(decoded.entries[2].quantity).toBe(30);
    expect(decoded.entries[3].quantity).toBe(15);
  });

  it('auto-adapts faction counterparts when an Asmodian imports an Elyos list code', () => {
    const code = encodeCraftingList({
      name: 'Ludra Elyos',
      faction: 'elyos',
      queue: [
        { recipeId: 'alchemy-superior-speed-scroll-elyos', quantity: 14 },
        { recipeId: 'cooking-white-dragons-chopped-steak-elyos', quantity: 10 },
      ],
    });

    const decodedAsmo = decodeCraftingList(
      `https://atreia.local/?list=${encodeURIComponent(code)}`,
      recipes,
      { targetFaction: 'asmodian', adaptFaction: true }
    );

    expect(decodedAsmo.entries).toHaveLength(2);
    expect(decodedAsmo.entries[0].recipe.id).toBe('alchemy-superior-speed-scroll-asmodian');
    expect(decodedAsmo.entries[0].adaptedForFaction).toBe(true);
    expect(decodedAsmo.entries[1].recipe.id).toBe('cooking-dark-dragons-chopped-steak-asmodian');
    expect(decodedAsmo.entries[1].adaptedForFaction).toBe(true);
  });

  it('throws on invalid or corrupted list codes', () => {
    expect(() => decodeCraftingList('not-a-valid-code', recipes)).toThrow();
    expect(() => decodeCraftingList('AF1:%%%corrupted%%%', recipes)).toThrow();
  });
});

describe('A2Tools Plugin Bridge & Live Tracker Logic (AFT1 / AFI1)', () => {
  it('roundtrips Ludra targets -> A2Tools plugin (Bag/Storage/Ex-Novo + Abyss drops + Gather) -> AFI1 back to web app', () => {
    const state = createInitialState();
    const profile = state.profiles[0];
    profile.faction = 'elyos';
    profile.queue = [
      { id: 'l1', recipeId: 'cooking-white-dragons-beef-wellington-elyos', quantity: 15 },
      { id: 'l2', recipeId: 'alchemy-superior-speed-scroll-elyos', quantity: 14 },
    ];

    const plan = calculateCraftingPlan({
      recipes,
      itemsById,
      profile,
      recipeOverrides: {},
      marketPrices: {},
      npcPriceOverrides: {},
    });

    // 1. Export target code from Web App (Gather + Drop)
    const exp = buildA2ToolsTargetExport(plan.shoppingList, itemsById, {
      listName: 'Ludra Prep',
      mode: 'avg',
      includeGather: true,
      includeDrop: true,
      includeVendor: false,
      includeBought: false,
      useGrossInsteadOfNeeded: false,
    });
    expect(exp.code.startsWith('AFT1:')).toBe(true);
    const meatRow = exp.rows.find((r) => r.itemId === 'soft-balaur-meat');
    expect(meatRow).toBeDefined();
    expect(meatRow!.gameItemIds).toContain(610512002); // Soft Balaur Meat official ID

    // 2. Decode target code inside A2Tools plugin logic
    const decodedTarget = pluginLogic.decodeTargetCode(exp.code);
    expect(decodedTarget.name).toBe('Ludra Prep');
    expect(decodedTarget.targets.length).toBe(exp.rows.length);

    // 3. Simulate A2Tools `character.inventory` packet (Bag + Personal Warehouse + Server Storage)
    const invStacks = [
      { item: 610512002, count: 5, place: 'bag' }, // 5 Soft Balaur Meat in bag
      { item: 630512002, count: 10, place: 'server' }, // 10 Soft Balaur Meat (Bound) in Server Storage
      { item: 610610013, count: 20, place: 'warehouse' }, // 20 Odyle in Personal Warehouse
    ];
    const invByItem = pluginLogic.aggregateInventoryStacks(invStacks, {}, decodedTarget.targets);
    expect(invByItem['soft-balaur-meat']).toEqual({ bag: 5, warehouse: 0, server: 10 });

    // 4. Simulate live Abyss farming: Soft Balaur Meat drop + matching inventory echo (must NOT double count!)
    const trackerState: {
      sessionGained: Record<string, number>;
      recentCredits: unknown[];
    } = { sessionGained: {}, recentCredits: [] };
    const t0 = 1796560000000;
    pluginLogic.processLootEvent(
      {
        kind: 'drops',
        at: t0,
        drops: [
          { item: 610512002, count: 3, owner: 'you' },
          { item: 610512002, count: 5, owner: 'party' }, // party member drop must be ignored!
        ],
      },
      trackerState,
      {},
      decodedTarget.targets
    );
    // Echo items event 300ms later with same gid & qty must be deduplicated
    pluginLogic.processLootEvent(
      {
        kind: 'items',
        at: t0 + 300,
        items: [{ item: 610512002, total: 8, change: 'changed', gained: 3 }],
      },
      trackerState,
      {},
      decodedTarget.targets
    );
    // Live gather event with bonus proc on Odyle
    pluginLogic.processLootEvent(
      {
        kind: 'gather',
        at: t0 + 5000,
        gather: { type: 'done', node: 1, status: 1, item: 610610013, count: 2, bonus: 2 },
      },
      trackerState,
      {},
      decodedTarget.targets
    );

    expect(trackerState.sessionGained['soft-balaur-meat']).toBe(3);
    expect(trackerState.sessionGained['odyle']).toBe(4);

    // 5. Compare all 3 modes: "all" (Bag+Storage), "bag" (ignore storage), "session" (Ex-Novo from 0)
    const pAll = pluginLogic.computeProgress(decodedTarget, invByItem, trackerState.sessionGained, 'all');
    const pBag = pluginLogic.computeProgress(decodedTarget, invByItem, trackerState.sessionGained, 'bag');
    const pSess = pluginLogic.computeProgress(decodedTarget, invByItem, trackerState.sessionGained, 'session');

    expect(pAll.rows.find((r: { id: string }) => r.id === 'soft-balaur-meat').current).toBe(15);
    expect(pBag.rows.find((r: { id: string }) => r.id === 'soft-balaur-meat').current).toBe(5);
    expect(pSess.rows.find((r: { id: string }) => r.id === 'soft-balaur-meat').current).toBe(3);

    // 6. Export inventory snapshot AFI1 from plugin -> decode back in Web App
    const invCode = pluginLogic.encodeInventoryCode({
      characterName: 'Gorion',
      scope: 'bag',
      rows: [
        { id: 'soft-balaur-meat', bag: 5, storage: 10, session: 3 },
        { id: 'odyle', bag: 0, storage: 20, session: 4 },
      ],
    });
    expect(invCode.startsWith('AFI1:')).toBe(true);

    const decodedInv = decodeA2ToolsInventoryCode(invCode, itemsById);
    expect(decodedInv.characterName).toBe('Gorion');
    expect(decodedInv.defaultScope).toBe('bag');

    expect(buildOwnedMapFromA2Tools(decodedInv, 'all')).toEqual({
      'soft-balaur-meat': 15,
      odyle: 20,
    });
    expect(buildOwnedMapFromA2Tools(decodedInv, 'bag')).toEqual({
      'soft-balaur-meat': 5,
    });
    expect(buildOwnedMapFromA2Tools(decodedInv, 'session')).toEqual({
      'soft-balaur-meat': 3,
      odyle: 4,
    });
  });
});
