import type { EstimateMode, ItemInfo, ShoppingListItem } from './types';

export const A2T_TARGET_PREFIX = 'AFT1:';
export const A2T_INV_PREFIX = 'AFI1:';
const INV_CODE_RE = /AFI1:[A-Za-z0-9_-]+/;

export type A2ToolsScope = 'all' | 'bag' | 'session';

export interface A2ToolsTargetExportOptions {
  listName: string;
  mode: EstimateMode;
  includeGather: boolean;
  includeDrop: boolean;
  includeVendor: boolean;
  includeBought: boolean;
  useGrossInsteadOfNeeded: boolean;
}

export interface A2ToolsTargetPreviewRow {
  itemId: string;
  name: string;
  source: string;
  qty: number;
  gameItemIds: number[];
}

export interface DecodedA2ToolsInventory {
  characterName: string;
  defaultScope: A2ToolsScope;
  rows: {
    itemId: string;
    name: string;
    bag: number;
    storage: number;
    session: number;
    matchedInDb: boolean;
  }[];
  rawCode: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded =
    b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

/**
 * Builds the filtered target rows and encodes an `AFT1:...` code ready to paste
 * into the Atreia Forge Tracker plugin inside A2Tools DPS Meter.
 */
export function buildA2ToolsTargetExport(
  shoppingList: ShoppingListItem[],
  itemsById: Map<string, ItemInfo>,
  opts: A2ToolsTargetExportOptions
): { code: string; rows: A2ToolsTargetPreviewRow[] } {
  const rows: A2ToolsTargetPreviewRow[] = [];

  for (const item of shoppingList) {
    if (item.isBuyOverride && !opts.includeBought) continue;
    if (!item.isBuyOverride) {
      if (item.source === 'gather' && !opts.includeGather) continue;
      if (item.source === 'drop' && !opts.includeDrop) continue;
      if (item.source === 'vendor' && !opts.includeVendor) continue;
    }

    const rawQty = opts.useGrossInsteadOfNeeded
      ? item.gross[opts.mode]
      : item.needed[opts.mode];
    const qty = Math.ceil(rawQty);
    if (qty <= 0) continue;

    const info = itemsById.get(item.itemId);
    const gameItemIds = info?.gameItemIds || [];

    rows.push({
      itemId: item.itemId,
      name: item.name,
      source: item.isBuyOverride ? 'bought' : item.source,
      qty,
      gameItemIds,
    });
  }

  if (rows.length === 0) {
    return { code: '', rows };
  }

  const payload = {
    v: 1,
    n: opts.listName.trim().slice(0, 64) || 'Atreia Forge',
    m: opts.mode,
    t: rows.map((r) => [r.itemId, r.name, r.source, r.qty, r.gameItemIds]),
  };

  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return {
    code: `${A2T_TARGET_PREFIX}${bytesToBase64Url(bytes)}`,
    rows,
  };
}

/**
 * Decodes an `AFI1:...` inventory snapshot code exported from the A2Tools plugin.
 */
export function decodeA2ToolsInventoryCode(
  rawInput: string,
  itemsById: Map<string, ItemInfo>
): DecodedA2ToolsInventory {
  const match = rawInput.trim().match(INV_CODE_RE);
  if (!match) {
    throw new Error('INVALID_INVENTORY_PREFIX');
  }
  const code = match[0];

  let parsed: unknown;
  try {
    const bytes = base64UrlToBytes(code.slice(A2T_INV_PREFIX.length));
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error('INVALID_INVENTORY_ENCODING');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('INVALID_INVENTORY_PAYLOAD');
  }

  const wire = parsed as {
    v?: number;
    c?: string;
    s?: string;
    d?: unknown[];
  };
  if (wire.v !== 1 || !Array.isArray(wire.d)) {
    throw new Error('INVALID_INVENTORY_VERSION');
  }

  const defaultScope: A2ToolsScope =
    wire.s === 'bag' || wire.s === 'session' ? wire.s : 'all';

  const rows: DecodedA2ToolsInventory['rows'] = [];
  for (const entry of wire.d) {
    if (!Array.isArray(entry) || entry.length < 4) continue;
    const itemId = String(entry[0]);
    const bag = Math.max(0, Math.round(Number(entry[1]) || 0));
    const storage = Math.max(0, Math.round(Number(entry[2]) || 0));
    const session = Math.max(0, Math.round(Number(entry[3]) || 0));
    if (!itemId) continue;
    const info = itemsById.get(itemId);
    rows.push({
      itemId,
      name: info?.name ?? itemId,
      bag,
      storage,
      session,
      matchedInDb: Boolean(info),
    });
  }

  return {
    characterName: typeof wire.c === 'string' && wire.c.trim() ? wire.c.trim() : 'Daeva',
    defaultScope,
    rows,
    rawCode: code,
  };
}

/**
 * Converts a decoded A2Tools inventory snapshot into an `ownedItems` map
 * honoring the chosen scope (`all` = bag + storage, `bag` = ignore storage, `session` = fresh session).
 */
export function buildOwnedMapFromA2Tools(
  decoded: DecodedA2ToolsInventory,
  scope: A2ToolsScope
): Record<string, number> {
  const owned: Record<string, number> = {};
  for (const row of decoded.rows) {
    const qty =
      scope === 'session'
        ? row.session
        : scope === 'bag'
          ? row.bag
          : row.bag + row.storage;
    if (qty > 0) {
      owned[row.itemId] = qty;
    }
  }
  return owned;
}
