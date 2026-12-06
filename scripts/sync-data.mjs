/**
 * Syncs AION 2 Global crafting recipes, item sourcing metadata, gathering map coordinates,
 * teleports, and local map tiles from public community sources:
 * - Crafting recipes: Shugo.GG (https://shugo.gg/crafting — Global Season 1 SSR dataset)
 * - Map markers, teleports, and WebP tiles: Noragiri/daeva_radar (originally sourced from Shugo.GG)
 *
 * Run with: npm run sync-data
 * Re-run after game patches (e.g., Season 2 on Dec 16) to update local JSON files.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'src', 'data');
const MAPS_DIR = path.join(DATA_DIR, 'maps');
const TILES_DIR = path.join(ROOT, 'public', 'map_tiles');

const USER_AGENT = 'AtreiaForge/1.0 (personal AION 2 Global crafting calculator; credit Shugo.GG)';
const INCLUDE_KR_ONLY = process.argv.includes('--include-kr');
const SKIP_TILES = process.argv.includes('--skip-tiles');

// Filter guard to exclude KR-only / Mythic / post-Global recipes if ever present
const KR_ONLY_PATTERN = /\b(Mythic|Noble Dragon|Horned Dragon|Sovereign|Transcendent)\b/i;

const ELYOS_HINTS = [
  'Yggdrasil',
  'Verteron',
  'True Dragon',
  'White Dragon',
  'Wise Dragon',
  'Cypri',
  'Inina',
  'Kukuru',
  'Aria',
  'Targena',
  'Mela',
  'Coriolus',
  'Eltnen',
  'Poeta',
];

const ASMODIAN_HINTS = [
  'Asvata',
  'Altgard',
  'Star Dragon',
  'Dark Dragon',
  'Ebony Dragon',
  'Pujery',
  'Conide',
  'Ohkra',
  'Azpha',
  'Calendula',
  'Raydam',
  'Morfa',
  'Morheim',
  'Ishalgen',
];

// Maps quality-proc resource names (Fine / Pure / Radiant / Fresh) to their base gathering node
const QUALITY_PREFIX_RE = /^(?:Fine|Pure|Radiant|Fresh)\s+/;

// Known base gathering resources on AION 2 Global maps
const KNOWN_GATHERABLES = new Set([
  'Odyle',
  'Orichalcum Ore',
  'Ruby Gemstone',
  'Sapphire Gemstone',
  'Diamond Gemstone',
  'Yggdrasil Log',
  'Asvata Log',
  'Aria',
  'Targena',
  'Azpha',
  'Calendula',
  'Cypri',
  'Pujery',
  'Inina',
  'Conide',
  'Kukuru',
  'Ohkra',
  'Mela',
  'Coriolus',
  'Raydam',
  'Morfa',
  'Spiritstone',
  'Fresh Fruit',
]);

// Helpful source hints and approximate NPC Kinah prices for common vendor/drop reagents
const VENDOR_NPC_PRICES = {
  'Catalyst (Bound)': 120,
  'Orichalcum Solvent (Bound)': 150,
  'Abrasive (Bound)': 180,
  'Sandpaper (Bound)': 150,
  'Glass Bottle (Bound)': 120,
  'Professional Glass Bottle (Bound)': 450,
  'Exceptional Ink (Bound)': 320,
  'Professional Ink (Bound)': 650,
  'Salt (Bound)': 80,
  'Curry Powder (Bound)': 100,
  'Soy Sauce (Bound)': 100,
  'Cheese (Bound)': 120,
  'Abex Butter (Bound)': 150,
  'Ulmus Oil (Bound)': 140,
  'Raw Triora Noodles (Bound)': 120,
  'Verteron Pepper (Bound)': 100,
  'Altgard Pepper (Bound)': 100,
  'Lesser Dragon Scale Hardener (Bound)': 1200,
  'Intermediate Dragon Scale Hardener (Bound)': 2800,
  'Superior Dragon Scale Hardener (Bound)': 5200,
  'Lesser Dragon Leather Softener (Bound)': 1200,
  'Intermediate Dragon Leather Softener (Bound)': 2800,
  'Superior Dragon Leather Softener (Bound)': 5200,
  'Zircon Hammer (Bound)': 1200,
  'Lazuli Hammer (Bound)': 2800,
  'Moonstone Hammer (Bound)': 5200,
  'Life Potion (Bound)': 250,
  'Healing Potion (Bound)': 300,
  'Speed Scroll (Bound)': 250,
  'Courage Scroll (Bound)': 250,
  'Benediction Scroll (Bound)': 250,
};

const DROP_HINTS = {
  'Wrathful Mind': 'Dungeons / Balaur / Season Shop',
  'Wrathful Will': 'Dungeons / Krao Cave / Season Shop',
  'Wrathful Ego': 'Endgame Dungeons / Season Shop',
  "Balaur's Essence": 'Balaur Monsters / Rifts',
  'Refining Stone': 'Extraction / Dungeon / Auction House',
  "Expert's Refining Stone": 'Extraction / Dungeon / Auction House',
  "Artisan's Refining Stone": 'Extraction / Dungeon / Auction House',
  "Artisan's Ultimate Refining Stone": 'Endgame Extraction / Dungeon / AH',
  'Fresh Raw Meat': 'Beasts / Hunting',
  'Soft Balaur Meat': 'Balaur / Hunting',
  'Raw Leather': 'Beasts / Hunting',
  'Lesser Manastone': 'Monster Drops / Quests / AH',
  'Lesser Soulstone': 'Monster Drops / Quests / AH',
  'Lesser Abyssal Manastone': 'Abyss / Reshanta',
  'Lesser Abyssal Soulstone': 'Abyss / Reshanta',
  'Spiritstone': 'Gathering / Monster Drops / Morph',
  'Fresh Fruit': 'Gathering / Overworld / Vendor',
};

function decodeHtml(s) {
  return s
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function detectFactionFromText(text) {
  const hasElyos = ELYOS_HINTS.some((h) => text.includes(h));
  const hasAsmo = ASMODIAN_HINTS.some((h) => text.includes(h));
  if (hasElyos && !hasAsmo) return 'elyos';
  if (hasAsmo && !hasElyos) return 'asmodian';
  return 'both';
}

function inferRarity(name) {
  if (/\b(Wise|Ebony|White|Dark)\s+Dragon Lord\b/i.test(name)) {
    return name.startsWith('Splendent ') ? 'Heroic' : 'Unique';
  }
  if (/\b(True|Star)\s+Dragon Lord\b/i.test(name)) {
    return name.startsWith('Splendent ') ? 'Unique' : 'Epic';
  }
  if (/\bArtisan's Splendent\b/i.test(name) || /\bRadiant\b/i.test(name) || /\bWrathful Ego\b/i.test(name)) {
    return 'Unique';
  }
  if (
    /\bArtisan's\b/i.test(name) ||
    /\bExpert's Splendent\b/i.test(name) ||
    /\bPure\b/i.test(name) ||
    /\bWrathful Will\b/i.test(name) ||
    /\bProfessional\b/i.test(name) ||
    /\b(White|Dark) Dragon's\b/i.test(name)
  ) {
    return 'Epic';
  }
  if (
    /\bExpert's\b/i.test(name) ||
    /\bSplendent\b/i.test(name) ||
    /\bFine\b/i.test(name) ||
    /\bFresh\b/i.test(name) ||
    /\bEnhanced\b/i.test(name) ||
    /\bTanned\b/i.test(name) ||
    /\bWrathful Mind\b/i.test(name) ||
    /\bNovice\b/i.test(name) ||
    /\bSuperior\b/i.test(name) ||
    /\bIntermediate\b/i.test(name)
  ) {
    return 'Rare';
  }
  return 'Common';
}

function inferEquipmentFlag(name, profession) {
  if (profession === 'Cooking') return false;
  return /\b(Longsword|Greatsword|Dagger|Mace|Guard|Shield|Bow|Staff|Spellbook|Orb|Breastplate|Greaves|Helm|Pauldrons|Gloves|Boots|Cloak|Ring|Earrings|Necklace)\b/i.test(
    name
  );
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function fetchShugoRecipes() {
  console.log('Fetching Global crafting recipes from https://shugo.gg/crafting ...');
  const html = await fetchText('https://shugo.gg/crafting');
  const ssrStart = html.indexOf('data-ssr="crafting"');
  if (ssrStart < 0) throw new Error('Could not find data-ssr="crafting" block on Shugo.GG');
  const ssrEnd = html.indexOf('</section>', ssrStart);
  const ssr = html.slice(ssrStart, ssrEnd);

  const rawEntries = [];
  const sections = ssr.split('<h2>').slice(1);
  for (const sec of sections) {
    const profession = decodeHtml(sec.split('</h2>')[0].trim());
    const re = /<li><strong>([^<]+)<\/strong>([^<]*)<\/li>/g;
    let m;
    while ((m = re.exec(sec)) !== null) {
      const name = decodeHtml(m[1].trim());
      if (!INCLUDE_KR_ONLY && KR_ONLY_PATTERN.test(name)) continue;
      const rest = decodeHtml(m[2].trim());
      const pm = rest.match(/^(?:×(\d+)\s*)?\(mastery\s+(\d+)(?:,\s*([\d.]+)[–-]([\d.]+)%\s*success)?\):\s*(.+)$/);
      if (!pm) continue;
      const ingredients = pm[5].split(/,\s*/).map((s) => {
        const im = s.match(/^(.+?)\s*×(\d+)$/);
        return im ? { name: im[1].trim(), qty: Number(im[2]) } : { name: s.trim(), qty: 1 };
      });
      rawEntries.push({
        profession,
        name,
        outputQty: pm[1] ? Number(pm[1]) : 1,
        requiredMastery: Number(pm[2]),
        minSuccessRate: pm[3] ? Number(pm[3]) / 100 : 1,
        maxSuccessRate: pm[4] ? Number(pm[4]) / 100 : 1,
        hasSuccessRange: Boolean(pm[3]),
        ingredients,
      });
    }
  }

  console.log(`Parsed ${rawEntries.length} raw SSR entries across professions.`);

  // Deduplicate faction pairs while preserving distinct variants (standard vs guaranteed bound vs batch)
  const deduped = [];
  const seenKeys = new Map();

  for (let i = 0; i < rawEntries.length; i++) {
    const cur = rawEntries[i];
    const ingKey = cur.ingredients.map((x) => `${x.name}:${x.qty}`).join('|');
    const exactKey = `${cur.profession}|${cur.name}|${cur.outputQty}|${cur.requiredMastery}|${cur.minSuccessRate}|${cur.maxSuccessRate}|${ingKey}`;

    if (seenKeys.has(exactKey)) {
      // Exact duplicate (e.g. Elyos & Asmodian identical recipe) -> mark as 'both'
      const existing = seenKeys.get(exactKey);
      const textFaction = detectFactionFromText(`${cur.name} ${ingKey}`);
      existing.faction = textFaction === 'both' ? 'both' : textFaction;
      continue;
    }

    const textFaction = detectFactionFromText(`${cur.name} ${ingKey}`);
    const recipeObj = {
      ...cur,
      faction: textFaction,
    };

    // Check if same name & mastery already exists with different ingredients (e.g. Fruit Salad Elyos vs Asmodian)
    const pairKey = `${cur.profession}|${cur.name}|${cur.outputQty}|${cur.requiredMastery}|${cur.minSuccessRate}`;
    const priorSameName = deduped.find(
      (r) =>
        `${r.profession}|${r.name}|${r.outputQty}|${r.requiredMastery}|${r.minSuccessRate}` === pairKey &&
        r !== recipeObj
    );
    if (priorSameName && priorSameName.faction === 'both' && recipeObj.faction === 'both') {
      priorSameName.faction = 'elyos';
      recipeObj.faction = 'asmodian';
    }

    seenKeys.set(exactKey, recipeObj);
    deduped.push(recipeObj);
  }

  // Classify variants, combo mechanics, and Transfer Crafting links
  const recipes = [];
  const usedIds = new Set();

  function makeUniqueId(base) {
    let id = slugify(base);
    if (!usedIds.has(id)) {
      usedIds.add(id);
      return id;
    }
    let idx = 2;
    while (usedIds.has(`${id}-${idx}`)) idx++;
    const unique = `${id}-${idx}`;
    usedIds.add(unique);
    return unique;
  }

  // Detect items that have both an RNG recipe and a 100% guaranteed bound recipe at the same mastery
  const hasRngVersion = new Set(
    deduped.filter((r) => r.hasSuccessRange).map((r) => `${r.profession}|${r.name}|${r.requiredMastery}`)
  );

  for (const r of deduped) {
    const isEquip = inferEquipmentFlag(r.name, r.profession);
    const isPromotionItem = r.name.includes('(Bound)') && (r.requiredMastery === 50 || r.requiredMastery === 100);
    const isTransfer = r.requiredMastery === 0 && !r.hasSuccessRange;
    const isGuaranteedBound =
      !isTransfer &&
      !r.hasSuccessRange &&
      !isPromotionItem &&
      hasRngVersion.has(`${r.profession}|${r.name}|${r.requiredMastery}`);
    const isBatch = r.outputQty >= 10;

    let variant = 'standard';
    if (isTransfer) variant = 'transfer';
    else if (isGuaranteedBound) variant = 'guaranteed_bound';
    else if (isBatch) variant = 'batch';

    // Determine combo type
    let comboType = 'none';
    let comboActivationRate = 0;
    let comboSuccessRate = 1;
    let comboYieldMultiplier = 1;

    if (!isTransfer && !isGuaranteedBound && !isPromotionItem && r.hasSuccessRange) {
      if (r.profession === 'Cooking') {
        // Cooking combos produce 3x quantity
        comboType = 'yield_x3';
        comboActivationRate = 0.25;
        comboYieldMultiplier = 3;
      } else if (isEquip) {
        // Equipment crafts can combo-proc into Splendent upgraded gear (25% activation)
        comboType = 'upgrade_splendent';
        comboActivationRate = 0.25;
        comboSuccessRate = 0.9;
      } else if (r.profession === 'Alchemy' && !r.name.includes('Scale') && !r.name.includes('Stone')) {
        // Alchemy consumables / bulk crafts have double-craft combo chance
        comboType = 'yield_x2';
        comboActivationRate = 0.25;
        comboYieldMultiplier = 2;
      }
    }

    // For Transfer Splendent Dragon Lord recipes (e.g. "Splendent True Dragon Lord Longsword"),
    // Shugo.GG lists only the transfer upgrade reagents; link the base Dragon Lord piece as a
    // transferable ingredient so from-scratch calculation includes it (and marking it Owned collapses it).
    const ingredients = r.ingredients.map((ing) => ({
      itemId: slugify(ing.name),
      name: ing.name,
      qty: ing.qty,
    }));

    let transferFromItemId = null;
    if (isTransfer && r.name.startsWith('Splendent ')) {
      const baseName = r.name.replace(/^Splendent\s+/, '');
      const baseExists = deduped.some((other) => other.name === baseName);
      if (baseExists && !ingredients.some((i) => i.name === baseName)) {
        transferFromItemId = slugify(baseName);
        ingredients.unshift({
          itemId: transferFromItemId,
          name: baseName,
          qty: 1,
          isTransferBase: true,
        });
      }
    }

    const idParts = [r.profession, r.name];
    if (r.outputQty > 1) idParts.push(`x${r.outputQty}`);
    if (variant !== 'standard') idParts.push(variant);
    if (r.faction !== 'both') idParts.push(r.faction);

    recipes.push({
      id: makeUniqueId(idParts.join('-')),
      resultItemId: slugify(r.name),
      name: r.name,
      profession: r.profession,
      faction: r.faction,
      rarity: inferRarity(r.name),
      requiredMastery: r.requiredMastery,
      outputQty: r.outputQty,
      minSuccessRate: r.minSuccessRate,
      maxSuccessRate: r.maxSuccessRate,
      variant,
      isTransferCraft: isTransfer,
      transferFromItemId,
      comboType,
      comboActivationRate,
      comboSuccessRate,
      comboYieldMultiplier,
      ingredients,
    });
  }

  // Generate virtual combo-proc recipes for mid-tier Splendent items used as ingredients
  // (e.g. "Artisan's Splendent Orichalcum Longsword" is produced via 25% combo proc of "Artisan's Orichalcum Longsword")
  const existingResultIds = new Set(recipes.map((r) => r.resultItemId));
  const allIngredientNames = new Map();
  for (const r of recipes) {
    for (const ing of r.ingredients) {
      allIngredientNames.set(ing.itemId, ing.name);
    }
  }

  let syntheticProcCount = 0;
  for (const [itemId, itemName] of allIngredientNames.entries()) {
    if (existingResultIds.has(itemId)) continue;
    if (!itemName.includes('Splendent ')) continue;

    const baseName = itemName.replace(/\bSplendent\s+/, '');
    const baseRecipe = recipes.find(
      (r) => r.name === baseName && r.variant === 'standard' && r.comboType === 'upgrade_splendent'
    );
    if (!baseRecipe) continue;

    recipes.push({
      id: makeUniqueId(`${baseRecipe.profession}-${itemName}-combo-proc`),
      resultItemId: itemId,
      name: itemName,
      profession: baseRecipe.profession,
      faction: baseRecipe.faction,
      rarity: inferRarity(itemName),
      requiredMastery: baseRecipe.requiredMastery,
      outputQty: 1,
      minSuccessRate: baseRecipe.minSuccessRate,
      maxSuccessRate: baseRecipe.maxSuccessRate,
      variant: 'combo_proc',
      isTransferCraft: false,
      transferFromItemId: null,
      comboType: 'upgrade_splendent',
      comboActivationRate: baseRecipe.comboActivationRate || 0.25,
      comboSuccessRate: baseRecipe.comboSuccessRate || 0.9,
      comboYieldMultiplier: 1,
      sourceBaseRecipeId: baseRecipe.id,
      ingredients: baseRecipe.ingredients.map((i) => ({ ...i })),
    });
    existingResultIds.add(itemId);
    syntheticProcCount++;
  }

  console.log(`Built ${recipes.length} normalized Global recipes (including ${syntheticProcCount} Splendent combo-proc links).`);
  return recipes;
}

async function fetchMapsAndTiles() {
  const mapSpecs = [
    { key: 'verteron', name: 'Verteron', faction: 'elyos', isAbyss: false },
    { key: 'altgard', name: 'Altgard', faction: 'asmodian', isAbyss: false },
    { key: 'reshanta-lower', name: 'Lower Reshanta', faction: 'both', isAbyss: true },
  ];

  console.log('Fetching teleports & gathering map data from Noragiri/daeva_radar (credit: Shugo.GG)...');
  const teleportsAll = await fetchJson(
    'https://raw.githubusercontent.com/Noragiri/daeva_radar/main/data/teleports.json'
  );

  const mapsSummary = [];
  const gatherNodeToMaps = new Map();

  await fs.mkdir(MAPS_DIR, { recursive: true });

  for (const spec of mapSpecs) {
    const raw = await fetchJson(
      `https://raw.githubusercontent.com/Noragiri/daeva_radar/main/data/maps/${spec.key}.json`
    );

    const resources = {};
    let totalNodes = 0;
    for (const [catId, cat] of Object.entries(raw.categories || {})) {
      if (!catId.startsWith('Gather_')) continue;
      const resName = cat.name;
      const points = (cat.points || []).map(([x, y]) => [Math.round(x), Math.round(y)]);
      resources[slugify(resName)] = {
        id: slugify(resName),
        name: resName,
        gameItemId: cat.item ?? null,
        points,
      };
      totalNodes += points.length;
      if (!gatherNodeToMaps.has(resName)) gatherNodeToMaps.set(resName, new Set());
      gatherNodeToMaps.get(resName).add(spec.key);
    }

    const rawTeleports = teleportsAll[spec.key] || [];
    const teleports = rawTeleports.map((entry, idx) => ({
      id: `${spec.key}-tp-${idx}`,
      kind: entry[0] || 'landmark',
      name: entry[1],
      x: Math.round(entry[2]),
      y: Math.round(entry[3]),
    }));

    const mapData = {
      key: spec.key,
      name: spec.name,
      faction: spec.faction,
      isAbyss: spec.isAbyss,
      mapSize: 4096,
      tileZoom: 2, // 4x4 grid of 256px WebP tiles = 1024x1024 crisp lightweight map
      generated: raw.generated || null,
      source: raw.source || `https://shugo.gg/maps/${spec.key}/markers.json (credit: Shugo.GG)`,
      teleports,
      resources,
    };

    await fs.writeFile(path.join(MAPS_DIR, `${spec.key}.json`), JSON.stringify(mapData), 'utf-8');
    console.log(`  Map ${spec.key}: ${Object.keys(resources).length} resources, ${totalNodes} nodes, ${teleports.length} landmarks.`);
    mapsSummary.push({
      key: spec.key,
      name: spec.name,
      faction: spec.faction,
      isAbyss: spec.isAbyss,
      resourceCount: Object.keys(resources).length,
      nodeCount: totalNodes,
    });

    if (!SKIP_TILES) {
      // Download zoom 2 (4x4 = 16 tiles per map) + zoom 3 (8x8 = 64 tiles for Verteron & Altgard? Let's stick to zoom 2 = 1024px + zoom 3 = 2048px!)
      // Wait: check if zoom 2 (16 tiles) is super fast and crisp; let's fetch zoom 2 for all 3 maps (48 tiny files total!)
      const zoom = 2;
      const grid = 1 << zoom; // 4
      const outDir = path.join(TILES_DIR, spec.key, String(zoom));
      await fs.mkdir(outDir, { recursive: true });
      const tasks = [];
      for (let x = 0; x < grid; x++) {
        for (let y = 0; y < grid; y++) {
          const tileFile = path.join(outDir, `${x}_${y}.webp`);
          const url = `https://raw.githubusercontent.com/Noragiri/daeva_radar/main/data/map_tiles/${spec.key}/${zoom}/${x}_${y}.webp`;
          tasks.push(
            fetch(url, { headers: { 'User-Agent': USER_AGENT } })
              .then(async (res) => {
                if (!res.ok) return false;
                const buf = Buffer.from(await res.arrayBuffer());
                await fs.writeFile(tileFile, buf);
                return true;
              })
              .catch(() => false)
          );
        }
      }
      const results = await Promise.all(tasks);
      console.log(`  Tiles ${spec.key} (z=${zoom}): downloaded ${results.filter(Boolean).length}/${grid * grid} WebP tiles.`);
    }
  }

  return { mapsSummary, gatherNodeToMaps };
}

async function fetchItemIdsAndVendorPrices() {
  console.log('Fetching official numeric item IDs & NPC vendor prices (credit: kinah-ledger / NCSOFT / MetaBot)...');
  const [gath, extra, tw, vend] = await Promise.all([
    fetchJson('https://raw.githubusercontent.com/StevenMacchia/kinah-ledger/main/data/gathering-items.json'),
    fetchJson('https://raw.githubusercontent.com/StevenMacchia/kinah-ledger/main/data/extra-items.json'),
    fetchJson('https://raw.githubusercontent.com/StevenMacchia/kinah-ledger/main/data/tw-items.json'),
    fetchJson('https://raw.githubusercontent.com/StevenMacchia/kinah-ledger/main/data/vendor-prices.json'),
  ]);

  const idsByName = new Map();
  const addId = (name, id) => {
    const num = Number(id);
    if (!name || !Number.isFinite(num) || num <= 0) return;
    const clean = String(name).trim();
    const base = clean.replace(/\s*\(Bound\)\s*$/i, '').trim();
    for (const key of new Set([clean, base])) {
      if (!idsByName.has(key)) idsByName.set(key, new Set());
      idsByName.get(key).add(num);
    }
  };

  for (const it of gath.items || []) {
    for (const id of it.ids || []) addId(it.name, id);
  }
  const extraArr = Array.isArray(extra)
    ? extra
    : extra.items || Object.entries(extra).map(([id, v]) => ({ id, ...(typeof v === 'object' ? v : { name: v }) }));
  for (const it of extraArr) addId(it.name || it.en, it.id);

  const twArr = Array.isArray(tw) ? tw : tw.items || Object.values(tw);
  for (const it of twArr) {
    if (it && (it.id || it.itemId)) addId(it.name || it.en, it.id || it.itemId);
  }

  return {
    idsByName,
    vendorPrices: vend.prices || {},
  };
}

function buildItemsCatalog(recipes, gatherNodeToMaps, idsByName, vendorPrices) {
  const items = new Map();
  const craftedItemIds = new Set(recipes.map((r) => r.resultItemId));

  function ensureItem(name) {
    const id = slugify(name);
    if (items.has(id)) return items.get(id);

    const isCrafted = craftedItemIds.has(id);
    const isBoundVendor = /\(Bound\)$/.test(name) && !isCrafted;
    const baseGatherName = name.replace(QUALITY_PREFIX_RE, '');
    const isMappedGatherNode = gatherNodeToMaps.has(name) || gatherNodeToMaps.has(baseGatherName);
    const isGatherable = !isCrafted && !isBoundVendor && (isMappedGatherNode || KNOWN_GATHERABLES.has(baseGatherName));

    let source = 'drop';
    let sourceDetail = DROP_HINTS[name] || 'Monster Drop / Dungeon / Auction House';
    let gatherNodeId = null;
    let gatherMaps = [];
    let npcPrice = null;

    if (isCrafted) {
      source = 'crafted';
      const producingRecipe = recipes.find((r) => r.resultItemId === id);
      sourceDetail = producingRecipe ? `${producingRecipe.profession}` : 'Crafted';
    } else if (isBoundVendor) {
      source = 'vendor';
      sourceDetail = 'Crafting Merchant NPC';
      npcPrice = vendorPrices[name] ?? VENDOR_NPC_PRICES[name] ?? 200;
    } else if (isGatherable) {
      source = 'gather';
      const nodeName = gatherNodeToMaps.has(name) ? name : baseGatherName;
      gatherNodeId = gatherNodeToMaps.has(nodeName) ? slugify(nodeName) : null;
      gatherMaps = gatherNodeToMaps.has(nodeName) ? [...gatherNodeToMaps.get(nodeName)] : [];
      sourceDetail =
        nodeName !== name
          ? `Essence Extraction (${nodeName} proc)`
          : 'Essence Extraction';
    }

    const baseName = name.replace(/\s*\(Bound\)\s*$/i, '').trim();
    const idSet = new Set([
      ...(idsByName.get(name) || []),
      ...(idsByName.get(baseName) || []),
    ]);

    const item = {
      id,
      name,
      rarity: inferRarity(name),
      source,
      sourceDetail,
      gatherNodeId,
      gatherMaps,
      npcPrice,
      faction: detectFactionFromText(name),
      gameItemIds: [...idSet].sort((a, b) => a - b),
    };
    items.set(id, item);
    return item;
  }

  for (const r of recipes) {
    ensureItem(r.name);
    for (const ing of r.ingredients) {
      ensureItem(ing.name);
    }
  }

  return [...items.values()].sort((a, b) => a.name.localeCompare(b.name));
}

async function main() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const recipes = await fetchShugoRecipes();
  const { mapsSummary, gatherNodeToMaps } = await fetchMapsAndTiles();
  const { idsByName, vendorPrices } = await fetchItemIdsAndVendorPrices();
  const items = buildItemsCatalog(recipes, gatherNodeToMaps, idsByName, vendorPrices);

  const meta = {
    version: 'Global Season 1',
    syncedAt: new Date().toISOString(),
    recipeCount: recipes.length,
    itemCount: items.length,
    mappedGameIdCount: items.filter((i) => i.gameItemIds.length > 0).length,
    maps: mapsSummary,
    credits: [
      { name: 'Shugo.GG', url: 'https://shugo.gg', note: 'Crafting recipes, mastery, success rates & map data' },
      { name: 'Noragiri/daeva_radar', url: 'https://github.com/Noragiri/daeva_radar', note: 'Indexed map markers, teleports & tiles' },
      { name: 'StevenMacchia/kinah-ledger', url: 'https://github.com/StevenMacchia/kinah-ledger', note: 'Official numeric item IDs & NPC vendor prices' },
    ],
  };

  await fs.writeFile(path.join(DATA_DIR, 'recipes.json'), JSON.stringify(recipes, null, 2), 'utf-8');
  await fs.writeFile(path.join(DATA_DIR, 'items.json'), JSON.stringify(items, null, 2), 'utf-8');
  await fs.writeFile(path.join(DATA_DIR, 'meta.json'), JSON.stringify(meta, null, 2), 'utf-8');

  // Also refresh compact item-ID dictionary for the A2Tools companion plugin if folder exists
  const pluginDir = path.join(ROOT, 'a2tools-plugin', 'atreia-forge-tracker');
  await fs.mkdir(pluginDir, { recursive: true });
  const pluginItems = {};
  for (const it of items) {
    if (it.gameItemIds.length === 0) continue;
    for (const gid of it.gameItemIds) {
      pluginItems[String(gid)] = {
        id: it.id,
        name: it.name,
        source: it.source,
        rarity: it.rarity,
      };
    }
  }
  await fs.writeFile(
    path.join(pluginDir, 'items-db.js'),
    `// Auto-generated by scripts/sync-data.mjs — do not edit manually.\n` +
      `// Maps official numeric AION 2 Global item IDs (tradable + bound) to Atreia Forge items.\n` +
      `globalThis.ATREIA_ITEMS_BY_GID = ${JSON.stringify(pluginItems)};\n`,
    'utf-8'
  );

  const sourceCounts = items.reduce((acc, it) => {
    acc[it.source] = (acc[it.source] || 0) + 1;
    return acc;
  }, {});
  console.log('\nSync complete!');
  console.log('Items by source:', sourceCounts);
  console.log(`Mapped numeric game IDs: ${meta.mappedGameIdCount}/${meta.itemCount} items (${Object.keys(pluginItems).length} numeric IDs).`);
}

main().catch((err) => {
  console.error('Sync failed:', err);
  process.exit(1);
});
