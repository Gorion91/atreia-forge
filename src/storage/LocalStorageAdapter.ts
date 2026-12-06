import type { CharacterProfile, PersistedAppState, Profession } from '../domain/types';
import type { StorageAdapter } from './StorageAdapter';

const STORAGE_KEY = 'atreia-forge:aion2-global:v1';

export function createDefaultProfessions(defaultLevel = 50): Record<Profession, number> {
  return {
    Blacksmithing: defaultLevel,
    Armorsmithing: defaultLevel,
    Handicrafting: defaultLevel,
    Alchemy: defaultLevel,
    Cooking: defaultLevel,
  };
}

export function createProfile(
  name: string,
  faction: 'elyos' | 'asmodian',
  defaultLevel = 55
): CharacterProfile {
  return {
    id: `prof-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    faction,
    professions: createDefaultProfessions(defaultLevel),
    queue: [],
    activeListId: null,
    ownedItems: {},
    buyOverrides: {},
    globalIgnoreCombo: false,
    estimateMode: 'avg',
    showKinahPanel: false,
    includeAbyssInGathering: true,
    presets: [],
  };
}

export function createInitialState(): PersistedAppState {
  const mainProfile: CharacterProfile = {
    id: 'main-elyos',
    name: 'Main Daeva',
    faction: 'elyos',
    professions: {
      Blacksmithing: 65,
      Armorsmithing: 60,
      Handicrafting: 55,
      Alchemy: 60,
      Cooking: 70,
    },
    queue: [],
    activeListId: null,
    ownedItems: {},
    buyOverrides: {},
    globalIgnoreCombo: false,
    estimateMode: 'avg',
    showKinahPanel: false,
    includeAbyssInGathering: true,
    presets: [],
  };

  return {
    schemaVersion: 1,
    language: 'it',
    activeProfileId: mainProfile.id,
    profiles: [mainProfile],
    customRecipes: [],
    recipeOverrides: {},
    marketPrices: {},
    npcPriceOverrides: {},
  };
}

function validatePersistedState(parsed: unknown): PersistedAppState {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup JSON: expected an object');
  }
  const obj = parsed as Partial<PersistedAppState>;
  if (!Array.isArray(obj.profiles) || obj.profiles.length === 0) {
    throw new Error('Invalid backup JSON: profiles array is missing or empty');
  }

  const normalizedProfiles: CharacterProfile[] = obj.profiles.map((p, idx) => ({
    id: typeof p.id === 'string' && p.id ? p.id : `profile-${idx + 1}`,
    name: typeof p.name === 'string' && p.name ? p.name : `Character ${idx + 1}`,
    faction: p.faction === 'asmodian' ? 'asmodian' : 'elyos',
    professions: {
      ...createDefaultProfessions(50),
      ...(p.professions || {}),
    },
    queue: Array.isArray(p.queue) ? p.queue : [],
    activeListId: typeof p.activeListId === 'string' ? p.activeListId : null,
    ownedItems: p.ownedItems && typeof p.ownedItems === 'object' ? p.ownedItems : {},
    buyOverrides: p.buyOverrides && typeof p.buyOverrides === 'object' ? p.buyOverrides : {},
    globalIgnoreCombo: Boolean(p.globalIgnoreCombo),
    estimateMode:
      p.estimateMode === 'min' || p.estimateMode === 'safe85' ? p.estimateMode : 'avg',
    showKinahPanel: Boolean(p.showKinahPanel),
    includeAbyssInGathering: p.includeAbyssInGathering !== false,
    presets: Array.isArray(p.presets) ? p.presets : [],
  }));

  const activeProfileId = normalizedProfiles.some((p) => p.id === obj.activeProfileId)
    ? (obj.activeProfileId as string)
    : normalizedProfiles[0].id;

  return {
    schemaVersion: 1,
    language: obj.language === 'en' ? 'en' : 'it',
    activeProfileId,
    profiles: normalizedProfiles,
    customRecipes: Array.isArray(obj.customRecipes) ? obj.customRecipes : [],
    recipeOverrides:
      obj.recipeOverrides && typeof obj.recipeOverrides === 'object' ? obj.recipeOverrides : {},
    marketPrices:
      obj.marketPrices && typeof obj.marketPrices === 'object' ? obj.marketPrices : {},
    npcPriceOverrides:
      obj.npcPriceOverrides && typeof obj.npcPriceOverrides === 'object'
        ? obj.npcPriceOverrides
        : {},
  };
}

export class LocalStorageAdapter implements StorageAdapter {
  readonly kind = 'localStorage' as const;

  async load(): Promise<PersistedAppState | null> {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return validatePersistedState(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  async save(state: PersistedAppState): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('Failed to persist state to localStorage:', err);
    }
  }

  exportJson(state: PersistedAppState): string {
    return JSON.stringify(state, null, 2);
  }

  importJson(rawJson: string): PersistedAppState {
    const parsed = JSON.parse(rawJson);
    return validatePersistedState(parsed);
  }
}

export const storageAdapter: StorageAdapter = new LocalStorageAdapter();
