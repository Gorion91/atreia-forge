export type Profession =
  | 'Alchemy'
  | 'Blacksmithing'
  | 'Cooking'
  | 'Handicrafting'
  | 'Armorsmithing';

export const ALL_PROFESSIONS: Profession[] = [
  'Blacksmithing',
  'Armorsmithing',
  'Handicrafting',
  'Alchemy',
  'Cooking',
];

export type Faction = 'elyos' | 'asmodian';
export type RecipeFaction = 'elyos' | 'asmodian' | 'both';
export type Rarity = 'Common' | 'Rare' | 'Epic' | 'Unique' | 'Heroic';
export type ItemSource = 'gather' | 'vendor' | 'crafted' | 'drop';
export type RecipeVariant =
  | 'standard'
  | 'batch'
  | 'guaranteed_bound'
  | 'transfer'
  | 'combo_proc';
export type ComboType = 'none' | 'yield_x2' | 'yield_x3' | 'upgrade_splendent';
export type EstimateMode = 'min' | 'avg' | 'safe85';
export type Language = 'it' | 'en';

export interface RecipeIngredient {
  itemId: string;
  name: string;
  qty: number;
  isTransferBase?: boolean;
}

export interface Recipe {
  id: string;
  resultItemId: string;
  name: string;
  profession: Profession;
  faction: RecipeFaction;
  rarity: Rarity;
  requiredMastery: number;
  outputQty: number;
  minSuccessRate: number;
  maxSuccessRate: number;
  variant: RecipeVariant;
  isTransferCraft: boolean;
  transferFromItemId: string | null;
  comboType: ComboType;
  comboActivationRate: number;
  comboSuccessRate: number;
  comboYieldMultiplier: number;
  sourceBaseRecipeId?: string;
  isCustom?: boolean;
  ingredients: RecipeIngredient[];
}

export interface ItemInfo {
  id: string;
  name: string;
  rarity: Rarity;
  source: ItemSource;
  sourceDetail: string;
  gatherNodeId: string | null;
  gatherMaps: string[];
  npcPrice: number | null;
  faction: RecipeFaction;
  gameItemIds: number[];
}

export interface RecipeOverride {
  successRate?: number;
  comboActivationRate?: number;
  comboSuccessRate?: number;
  comboYieldMultiplier?: number;
  ignoreCombo?: boolean;
}

export interface QueueEntry {
  id: string;
  recipeId: string;
  quantity: number;
}

export interface CraftingPreset {
  id: string;
  name: string;
  createdAt: string;
  updatedAt?: string;
  note?: string;
  queue: QueueEntry[];
}

export interface CharacterProfile {
  id: string;
  name: string;
  faction: Faction;
  professions: Record<Profession, number>;
  queue: QueueEntry[];
  activeListId?: string | null;
  ownedItems: Record<string, number>;
  buyOverrides: Record<string, boolean>;
  globalIgnoreCombo: boolean;
  estimateMode: EstimateMode;
  showKinahPanel: boolean;
  includeAbyssInGathering: boolean;
  presets: CraftingPreset[];
}

export interface PersistedAppState {
  schemaVersion: 1;
  language: Language;
  activeProfileId: string;
  profiles: CharacterProfile[];
  customRecipes: Recipe[];
  recipeOverrides: Record<string, RecipeOverride>;
  marketPrices: Record<string, number>;
  npcPriceOverrides: Record<string, number>;
}

export interface StepAttemptStats {
  minAttempts: number;
  avgAttempts: number;
  safe85Attempts: number;
  baseSuccessRate: number;
  effectiveSuccessRate: number;
  effectiveComboRate: number;
  comboApplied: boolean;
  expectedYieldPerAttempt: number;
  isUnderLeveled: boolean;
}

export interface TripletValue {
  min: number;
  avg: number;
  safe85: number;
}

export interface ShoppingListItem {
  itemId: string;
  name: string;
  rarity: Rarity;
  source: ItemSource;
  sourceDetail: string;
  isBuyOverride: boolean;
  gatherNodeId: string | null;
  gatherMaps: string[];
  gross: TripletValue;
  owned: number;
  needed: TripletValue;
  unitNpcPrice: number | null;
  unitMarketPrice: number | null;
  unitEffectivePrice: number | null;
  priceSource: 'npc' | 'market' | 'none';
  cost: TripletValue;
}

export interface CraftStepSummary {
  itemId: string;
  recipe: Recipe;
  depth: number;
  isTopTarget: boolean;
  isBuyOverride: boolean;
  owned: number;
  grossNeeded: TripletValue;
  netNeeded: TripletValue;
  attempts: TripletValue;
  stats: StepAttemptStats;
}

export interface CraftTreeNode {
  key: string;
  itemId: string;
  name: string;
  rarity: Rarity;
  source: ItemSource;
  sourceDetail: string;
  recipe: Recipe | null;
  isBuyOverride: boolean;
  isTopTarget: boolean;
  required: TripletValue;
  ownedApplied: number;
  netRequired: TripletValue;
  attempts: TripletValue | null;
  stats: StepAttemptStats | null;
  children: CraftTreeNode[];
}

export interface CalculationResult {
  shoppingList: ShoppingListItem[];
  craftSteps: CraftStepSummary[];
  tree: CraftTreeNode[];
  totals: {
    distinctBaseItems: number;
    gatherItemCount: number;
    vendorItemCount: number;
    dropItemCount: number;
    boughtIntermediateCount: number;
    totalCrafts: TripletValue;
    npcCost: TripletValue;
    marketCost: TripletValue;
    totalKinah: TripletValue;
    hasUnderLeveledSteps: boolean;
  };
}

export interface MapTeleport {
  id: string;
  kind: string;
  name: string;
  x: number;
  y: number;
}

export interface MapResourceLayer {
  id: string;
  name: string;
  gameItemId: number | null;
  points: [number, number][];
}

export interface MapData {
  key: string;
  name: string;
  faction: RecipeFaction;
  isAbyss: boolean;
  mapSize: number;
  tileZoom: number;
  generated: string | null;
  source: string;
  teleports: MapTeleport[];
  resources: Record<string, MapResourceLayer>;
}

export interface NeededGatherResource {
  nodeId: string;
  nodeName: string;
  totalNeeded: number;
  items: { itemId: string; name: string; needed: number }[];
  color: string;
}

export interface RouteWaypoint {
  index: number;
  x: number;
  y: number;
  nodeId: string;
  nodeName: string;
  color: string;
}

export interface GatheringHotspot {
  id: string;
  mapKey: string;
  mapName: string;
  isAbyss: boolean;
  rank: number;
  centerX: number;
  centerY: number;
  radius: number;
  nearestLandmark: MapTeleport | null;
  distanceToLandmark: number;
  coveredResourceIds: string[];
  totalRequestedResourceCount: number;
  coverageRatio: number;
  nodeCounts: Record<string, number>;
  totalNodesInCluster: number;
  score: number;
  route: RouteWaypoint[];
  routeLengthPx: number;
}
