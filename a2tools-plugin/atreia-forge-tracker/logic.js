// Pure testable logic for Atreia Forge Crafting Tracker (A2Tools plugin).
// Loaded both by the A2Tools plugin page (as a classic script) and by unit tests.
(function (root) {
  const TARGET_PREFIX = "AFT1:";
  const INV_PREFIX = "AFI1:";
  const TARGET_RE = /AFT1:[A-Za-z0-9_-]+/;

  function bytesToBase64Url(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToBytes(b64url) {
    const padded =
      b64url.replace(/-/g, "+").replace(/_/g, "/") +
      "===".slice((b64url.length + 3) % 4);
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  function extractTargetCode(raw) {
    if (!raw || typeof raw !== "string") return null;
    const m = raw.trim().match(TARGET_RE);
    return m ? m[0] : null;
  }

  /**
   * Decodes an `AFT1:...` target list exported from Atreia Forge web app.
   * Wire format:
   * { v: 1, n: string, m: "min"|"avg"|"safe85", t: [[itemId, name, source, targetQty, [gid...]], ...] }
   */
  function decodeTargetCode(rawInput) {
    const code = extractTargetCode(rawInput);
    if (!code) throw new Error("INVALID_TARGET_PREFIX");

    let parsed;
    try {
      const bytes = base64UrlToBytes(code.slice(TARGET_PREFIX.length));
      parsed = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw new Error("INVALID_TARGET_ENCODING");
    }

    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.t) || parsed.t.length === 0) {
      throw new Error("INVALID_TARGET_PAYLOAD");
    }

    const targets = [];
    for (const row of parsed.t) {
      if (!Array.isArray(row) || row.length < 5) continue;
      const [id, name, source, qty, gids] = row;
      const cleanQty = Math.max(1, Math.ceil(Number(qty) || 0));
      if (!id || !name || cleanQty <= 0) continue;
      const cleanGids = Array.isArray(gids)
        ? gids.map((g) => Number(g)).filter((g) => Number.isFinite(g) && g > 0)
        : [];
      targets.push({
        id: String(id),
        name: String(name),
        source: String(source || "drop"),
        targetQty: cleanQty,
        gids: cleanGids,
      });
    }

    if (targets.length === 0) throw new Error("EMPTY_TARGET_LIST");

    return {
      name: typeof parsed.n === "string" && parsed.n.trim() ? parsed.n.trim() : "Atreia Forge List",
      mode: parsed.m === "min" || parsed.m === "safe85" ? parsed.m : "avg",
      targets,
      rawCode: code,
    };
  }

  /**
   * Encodes live character inventory counts into an `AFI1:...` code to paste back into Atreia Forge.
   * Wire format:
   * { v: 1, c: charName, s: "all"|"bag"|"session", d: [[itemId, bagQty, storageQty, sessionQty], ...] }
   */
  function encodeInventoryCode(params) {
    const rows = [];
    for (const entry of params.rows || []) {
      const bag = Math.max(0, Math.round(Number(entry.bag) || 0));
      const storage = Math.max(0, Math.round(Number(entry.storage) || 0));
      const session = Math.max(0, Math.round(Number(entry.session) || 0));
      if (bag === 0 && storage === 0 && session === 0) continue;
      rows.push([String(entry.id), bag, storage, session]);
    }
    const payload = {
      v: 1,
      c: String(params.characterName || "Daeva").slice(0, 40),
      s: params.scope || "all",
      d: rows,
    };
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    return `${INV_PREFIX}${bytesToBase64Url(bytes)}`;
  }

  /**
   * Maps A2Tools `character.inventory` stacks into per-Atreia-item counts split by
   * `bag`, `warehouse`, and `server` (Server Storage).
   */
  function aggregateInventoryStacks(stacks, itemsByGid, extraTargets) {
    const gidToItemId = new Map();
    if (itemsByGid && typeof itemsByGid === "object") {
      for (const [gidStr, meta] of Object.entries(itemsByGid)) {
        if (meta && meta.id) gidToItemId.set(Number(gidStr), meta.id);
      }
    }
    if (Array.isArray(extraTargets)) {
      for (const t of extraTargets) {
        for (const gid of t.gids || []) {
          gidToItemId.set(Number(gid), t.id);
        }
      }
    }

    const counts = {};
    for (const stack of stacks || []) {
      if (!stack) continue;
      const gid = Number(stack.item);
      const count = Math.max(0, Number(stack.count) || 0);
      if (!gid || count <= 0) continue;
      const itemId = gidToItemId.get(gid);
      if (!itemId) continue;

      if (!counts[itemId]) {
        counts[itemId] = { bag: 0, warehouse: 0, server: 0 };
      }
      if (stack.place === "warehouse") counts[itemId].warehouse += count;
      else if (stack.place === "server") counts[itemId].server += count;
      else counts[itemId].bag += count;
    }

    return counts;
  }

  /**
   * Resolves a numeric game item ID into { id, name, source } using active targets first,
   * then the bundled items-db dictionary.
   */
  function resolveGameItem(gid, itemsByGid, targets) {
    const num = Number(gid);
    if (!num) return null;
    if (Array.isArray(targets)) {
      for (const t of targets) {
        if ((t.gids || []).includes(num)) {
          return { id: t.id, name: t.name, source: t.source };
        }
      }
    }
    const found = itemsByGid && itemsByGid[String(num)];
    if (found) {
      return { id: found.id, name: found.name, source: found.source };
    }
    return null;
  }

  /**
   * Processes an A2Tools `a2.on("loot", e)` event to update fresh-session counters
   * (`gather` harvests, monster `drops` owned by you, and direct `items` gains).
   *
   * To prevent double-counting when the server emits both a `gather`/`drops` packet
   * AND a subsequent `items` inventory-delta packet for the same pickup within ~1.5s,
   * we record recent `gather`/`drops` credits and ignore matching `items` delta echoes.
   */
  function processLootEvent(event, state, itemsByGid, targets) {
    const gains = [];
    if (!event || typeof event !== "object") return gains;

    const now = Number(event.at) || Date.now();
    state.recentCredits = (state.recentCredits || []).filter((c) => now - c.at < 1800);

    const credit = (gid, qty, origin, extraLabel) => {
      const amount = Math.max(0, Math.round(Number(qty) || 0));
      if (!gid || amount <= 0) return;
      const resolved = resolveGameItem(gid, itemsByGid, targets);
      if (!resolved) return;

      state.sessionGained[resolved.id] = (state.sessionGained[resolved.id] || 0) + amount;
      gains.push({
        at: now,
        itemId: resolved.id,
        name: resolved.name,
        source: resolved.source,
        qty: amount,
        origin,
        extraLabel: extraLabel || "",
      });
    };

    if (event.kind === "gather" && event.gather && event.gather.type === "done") {
      const g = event.gather;
      if (g.status !== 2) {
        const mainQty = (Number(g.count) || 0) + (Number(g.bonus) || 0);
        const tag = g.status === 1 ? "proc" : "";
        if (g.item && mainQty > 0) {
          credit(g.item, mainQty, "gather", tag);
          state.recentCredits.push({ gid: Number(g.item), qty: mainQty, at: now });
        }
        if (g.extraItem && Number(g.extraCount) > 0) {
          const exQty = Number(g.extraCount);
          credit(g.extraItem, exQty, "gather", "bonus");
          state.recentCredits.push({ gid: Number(g.extraItem), qty: exQty, at: now });
        }
      }
      return gains;
    }

    if (event.kind === "drops" && Array.isArray(event.drops)) {
      for (const d of event.drops) {
        if (!d || (d.owner && d.owner !== "you")) continue;
        const qty = Number(d.count) || 0;
        if (d.item && qty > 0) {
          credit(d.item, qty, "drop", "");
          state.recentCredits.push({ gid: Number(d.item), qty, at: now });
        }
      }
      return gains;
    }

    if (event.kind === "items" && Array.isArray(event.items)) {
      for (const entry of event.items) {
        if (!entry) continue;
        const gained = Number(entry.gained) || 0;
        const gid = Number(entry.item);
        if (!gid || gained <= 0) continue;

        // Skip echo if already credited by a gather/drop event within the last 1.8s
        const echoIdx = state.recentCredits.findIndex(
          (c) => c.gid === gid && c.qty === gained
        );
        if (echoIdx >= 0) {
          state.recentCredits.splice(echoIdx, 1);
          continue;
        }
        credit(gid, gained, "pickup", "");
      }
    }

    return gains;
  }

  /**
   * Computes current progress rows for all active targets under the selected scope:
   * - "all": bag + warehouse + server storage
   * - "bag": bag only (ignores warehouse & server storage)
   * - "session": fresh-start mode (ignores existing inventory, tracks live gathers & drops from 0)
   */
  function computeProgress(targetList, invByItem, sessionGained, scope, filters) {
    if (!targetList || !Array.isArray(targetList.targets)) {
      return {
        rows: [],
        visibleRows: [],
        completedCount: 0,
        totalCount: 0,
        allReady: false,
      };
    }

    const f = filters || {
      showGather: true,
      showDrop: true,
      showVendor: false,
      hideCompleted: false,
    };

    const rows = targetList.targets.map((t) => {
      const inv = (invByItem && invByItem[t.id]) || { bag: 0, warehouse: 0, server: 0 };
      const storageTotal = inv.warehouse + inv.server;
      const session = Math.max(0, Number(sessionGained && sessionGained[t.id]) || 0);

      let current = 0;
      if (scope === "session") {
        current = session;
      } else if (scope === "bag") {
        // If login inventory snapshot hasn't arrived yet, gracefully fall back to live session gains
        current = inv.bag > 0 ? inv.bag : session;
      } else {
        const totalInv = inv.bag + storageTotal;
        current = totalInv > 0 ? totalInv : session;
      }

      const remaining = Math.max(0, t.targetQty - current);
      const ratio = t.targetQty > 0 ? Math.min(1, current / t.targetQty) : 1;
      const done = remaining === 0;

      return {
        id: t.id,
        name: t.name,
        source: t.source,
        targetQty: t.targetQty,
        current,
        remaining,
        ratio,
        done,
        bag: inv.bag,
        warehouse: inv.warehouse,
        server: inv.server,
        storageTotal,
        session,
        hasGids: (t.gids || []).length > 0,
      };
    });

    const sourceFiltered = rows.filter((r) => {
      if (r.source === "gather" && !f.showGather) return false;
      if (r.source === "drop" && !f.showDrop) return false;
      if (r.source === "vendor" && !f.showVendor) return false;
      return true;
    });

    const completedCount = sourceFiltered.filter((r) => r.done).length;
    const totalCount = sourceFiltered.length;
    const allReady = totalCount > 0 && completedCount === totalCount;

    const visibleRows = f.hideCompleted
      ? sourceFiltered.filter((r) => !r.done)
      : sourceFiltered;

    return {
      rows: sourceFiltered,
      visibleRows,
      completedCount,
      totalCount,
      allReady,
    };
  }

  const api = {
    TARGET_PREFIX,
    INV_PREFIX,
    extractTargetCode,
    decodeTargetCode,
    encodeInventoryCode,
    aggregateInventoryStacks,
    resolveGameItem,
    processLootEvent,
    computeProgress,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.ATREIA_TRACKER_LOGIC = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
