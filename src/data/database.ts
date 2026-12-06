import recipesRaw from './recipes.json';
import itemsRaw from './items.json';
import metaRaw from './meta.json';
import verteronMapRaw from './maps/verteron.json';
import altgardMapRaw from './maps/altgard.json';
import reshantaLowerMapRaw from './maps/reshanta-lower.json';
import type { ItemInfo, MapData, Recipe } from '../domain/types';

export const BASE_RECIPES: Recipe[] = recipesRaw as Recipe[];
export const BASE_ITEMS: ItemInfo[] = itemsRaw as ItemInfo[];
export const ALL_MAPS: MapData[] = [
  verteronMapRaw as unknown as MapData,
  altgardMapRaw as unknown as MapData,
  reshantaLowerMapRaw as unknown as MapData,
];

export const DATA_META = metaRaw as {
  version: string;
  syncedAt: string;
  recipeCount: number;
  itemCount: number;
  maps: {
    key: string;
    name: string;
    faction: string;
    isAbyss: boolean;
    resourceCount: number;
    nodeCount: number;
  }[];
  credits: { name: string; url: string; note: string }[];
};

export function buildMergedDatabase(customRecipes: Recipe[]) {
  const recipes = [...BASE_RECIPES, ...customRecipes];
  const itemsById = new Map<string, ItemInfo>();

  for (const item of BASE_ITEMS) {
    itemsById.set(item.id, item);
  }

  // Ensure any items referenced by custom recipes exist in itemsById
  for (const rec of customRecipes) {
    if (!itemsById.has(rec.resultItemId)) {
      itemsById.set(rec.resultItemId, {
        id: rec.resultItemId,
        name: rec.name,
        rarity: rec.rarity,
        source: 'crafted',
        sourceDetail: `${rec.profession} (Custom)`,
        gatherNodeId: null,
        gatherMaps: [],
        npcPrice: null,
        faction: rec.faction,
        gameItemIds: [],
      });
    }
    for (const ing of rec.ingredients) {
      if (!itemsById.has(ing.itemId)) {
        itemsById.set(ing.itemId, {
          id: ing.itemId,
          name: ing.name,
          rarity: 'Common',
          source: 'drop',
          sourceDetail: 'Custom Ingredient',
          gatherNodeId: null,
          gatherMaps: [],
          npcPrice: null,
          faction: 'both',
          gameItemIds: [],
        });
      }
    }
  }

  return { recipes, itemsById };
}
