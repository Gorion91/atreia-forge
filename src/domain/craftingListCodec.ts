import type { Faction, QueueEntry, Recipe } from './types';

export const LIST_CODE_PREFIX = 'AF1:';
const CODE_EXTRACT_RE = /AF1:[A-Za-z0-9_-]+/;

interface WirePayloadV1 {
  v: 1;
  n: string;
  d?: string; // optional short note
  f?: Faction; // source faction hint
  q: [string, number][]; // [recipeId, quantity]
}

export interface DecodedCraftingList {
  name: string;
  note?: string;
  sourceFaction?: Faction;
  entries: {
    recipe: Recipe;
    quantity: number;
    adaptedForFaction: boolean;
  }[];
  missingRecipeIds: string[];
  rawCode: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Encodes a Crafting List (name + queue entries) into a compact Discord-safe code (`AF1:...`).
 */
export function encodeCraftingList(params: {
  name: string;
  note?: string;
  faction?: Faction;
  queue: Pick<QueueEntry, 'recipeId' | 'quantity'>[];
}): string {
  const cleanQueue: [string, number][] = [];
  const merged = new Map<string, number>();

  for (const item of params.queue) {
    const qty = Math.max(0, Math.round(item.quantity));
    if (!item.recipeId || qty <= 0) continue;
    merged.set(item.recipeId, (merged.get(item.recipeId) || 0) + qty);
  }
  for (const [id, qty] of merged.entries()) {
    cleanQueue.push([id, qty]);
  }

  const payload: WirePayloadV1 = {
    v: 1,
    n: params.name.trim().slice(0, 64) || 'Crafting List',
    ...(params.note?.trim() ? { d: params.note.trim().slice(0, 120) } : {}),
    ...(params.faction ? { f: params.faction } : {}),
    q: cleanQueue,
  };

  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return `${LIST_CODE_PREFIX}${bytesToBase64Url(bytes)}`;
}

const FACTION_NAME_SWAPS: [string, string][] = [
  ['True Dragon', 'Star Dragon'],
  ['White Dragon', 'Dark Dragon'],
  ['Wise Dragon', 'Ebony Dragon'],
  ['Yggdrasil', 'Asvata'],
  ['Cypri', 'Pujery'],
  ['Inina', 'Conide'],
  ['Kukuru', 'Ohkra'],
  ['Verteron', 'Altgard'],
  ['Aria', 'Azpha'],
  ['Targena', 'Calendula'],
  ['Mela', 'Raydam'],
  ['Coriolus', 'Morfa'],
];

function findFactionCounterpart(
  recipe: Recipe,
  targetFaction: Faction,
  recipes: Recipe[]
): Recipe | null {
  if (recipe.faction === 'both' || recipe.faction === targetFaction) return null;

  // 1. Direct ID suffix swap (e.g. alchemy-superior-speed-scroll-elyos <-> -asmodian)
  const swappedId =
    targetFaction === 'asmodian'
      ? recipe.id.replace(/-elyos$/, '-asmodian')
      : recipe.id.replace(/-asmodian$/, '-elyos');
  if (swappedId !== recipe.id) {
    const byId = recipes.find((r) => r.id === swappedId);
    if (byId) return byId;
  }

  // 2. Exact same name & profession for the target faction
  const sameName = recipes.find(
    (r) =>
      r.name === recipe.name &&
      r.profession === recipe.profession &&
      r.variant === recipe.variant &&
      r.outputQty === recipe.outputQty &&
      (r.faction === targetFaction || r.faction === 'both')
  );
  if (sameName) return sameName;

  // 3. Known Elyos <-> Asmodian naming counterpart (e.g. White Dragon's <-> Dark Dragon's)
  let altName = recipe.name;
  for (const [ely, asmo] of FACTION_NAME_SWAPS) {
    if (targetFaction === 'asmodian' && altName.includes(ely)) {
      altName = altName.replace(ely, asmo);
    } else if (targetFaction === 'elyos' && altName.includes(asmo)) {
      altName = altName.replace(asmo, ely);
    }
  }
  if (altName !== recipe.name) {
    const byAltName = recipes.find(
      (r) =>
        r.name === altName &&
        r.profession === recipe.profession &&
        r.variant === recipe.variant &&
        r.outputQty === recipe.outputQty
    );
    if (byAltName) return byAltName;
  }

  return null;
}

/**
 * Extracts an `AF1:...` code from a raw string, full Discord message, or shareable URL (`?list=AF1:...`).
 */
export function extractCraftingListCode(input: string): string | null {
  if (!input) return null;
  const trimmed = input.trim();

  // Try URL query parameter first
  if (trimmed.includes('list=')) {
    try {
      const url = new URL(trimmed);
      const param = url.searchParams.get('list');
      if (param && CODE_EXTRACT_RE.test(param)) {
        return param.match(CODE_EXTRACT_RE)![0];
      }
    } catch {
      // Fall through to regex extraction
    }
  }

  const match = trimmed.match(CODE_EXTRACT_RE);
  return match ? match[0] : null;
}

/**
 * Decodes an `AF1:...` code against the active recipe catalog.
 * Optionally adapts faction-specific recipes to `targetFaction` (e.g. Elyos <-> Asmodian scrolls/food).
 */
export function decodeCraftingList(
  rawInput: string,
  recipes: Recipe[],
  options?: { targetFaction?: Faction; adaptFaction?: boolean }
): DecodedCraftingList {
  const code = extractCraftingListCode(rawInput);
  if (!code) {
    throw new Error('INVALID_CODE_PREFIX');
  }

  const b64 = code.slice(LIST_CODE_PREFIX.length);
  let parsed: unknown;
  try {
    const bytes = base64UrlToBytes(b64);
    const json = new TextDecoder().decode(bytes);
    parsed = JSON.parse(json);
  } catch {
    throw new Error('INVALID_CODE_ENCODING');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('INVALID_CODE_PAYLOAD');
  }

  const wire = parsed as Partial<WirePayloadV1>;
  if (wire.v !== 1 || !Array.isArray(wire.q) || wire.q.length === 0) {
    throw new Error('INVALID_CODE_VERSION_OR_EMPTY');
  }

  const recipesById = new Map(recipes.map((r) => [r.id, r]));
  const entries: DecodedCraftingList['entries'] = [];
  const missingRecipeIds: string[] = [];

  for (const row of wire.q) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const [recipeId, rawQty] = row;
    const qty = Math.max(1, Math.min(9999, Math.round(Number(rawQty) || 0)));
    if (typeof recipeId !== 'string' || qty <= 0) continue;

    let recipe = recipesById.get(recipeId);
    let adaptedForFaction = false;

    if (!recipe) {
      missingRecipeIds.push(recipeId);
      continue;
    }

    if (
      options?.adaptFaction !== false &&
      options?.targetFaction &&
      recipe.faction !== 'both' &&
      recipe.faction !== options.targetFaction
    ) {
      const counterpart = findFactionCounterpart(recipe, options.targetFaction, recipes);
      if (counterpart) {
        recipe = counterpart;
        adaptedForFaction = true;
      }
    }

    entries.push({ recipe, quantity: qty, adaptedForFaction });
  }

  return {
    name: typeof wire.n === 'string' && wire.n.trim() ? wire.n.trim() : 'Imported List',
    note: typeof wire.d === 'string' && wire.d.trim() ? wire.d.trim() : undefined,
    sourceFaction: wire.f === 'elyos' || wire.f === 'asmodian' ? wire.f : undefined,
    entries,
    missingRecipeIds,
    rawCode: code,
  };
}

export function buildShareListUrl(code: string): string {
  if (typeof window === 'undefined') return `?list=${encodeURIComponent(code)}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('list', code);
  return url.toString();
}
