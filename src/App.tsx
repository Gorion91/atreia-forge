import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  GitBranch,
  Hammer,
  Leaf,
  Package,
  RefreshCw,
  Store,
} from 'lucide-react';
import { useUpdateChecker } from './hooks/useUpdateChecker';
import { ALL_MAPS, buildMergedDatabase, DATA_META } from './data/database';
import { calculateCraftingPlan } from './domain/calculator';
import type {
  CharacterProfile,
  EstimateMode,
  Faction,
  PersistedAppState,
  Profession,
  QueueEntry,
  Recipe,
  RecipeOverride,
} from './domain/types';
import { TRANSLATIONS } from './i18n/translations';
import {
  createInitialState,
  createProfile,
  storageAdapter,
} from './storage/LocalStorageAdapter';
import { TopBar } from './components/TopBar';
import { RecipePickerAndQueue } from './components/RecipePickerAndQueue';
import { ShoppingListPanel } from './components/ShoppingListPanel';
import { CraftTreePanel } from './components/CraftTreePanel';
import { GatheringPlannerPanel } from './components/GatheringPlannerPanel';
import { ProfileModal } from './components/ProfileModal';
import { RecipeEditorModal } from './components/RecipeEditorModal';
import { BackupModal } from './components/BackupModal';
import { RecipeOverrideModal } from './components/RecipeOverrideModal';
import { CraftingListsModal, type ListsModalTab } from './components/CraftingListsModal';
import { A2ToolsSyncModal } from './components/A2ToolsSyncModal';
import {
  extractCraftingListCode,
  type DecodedCraftingList,
} from './domain/craftingListCodec';

type ActiveTab = 'shopping' | 'tree' | 'gathering';

export default function App() {
  const [state, setState] = useState<PersistedAppState>(() => createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('shopping');

  const [profilesOpen, setProfilesOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [a2ToolsOpen, setA2ToolsOpen] = useState(false);
  const [overrideModalRecipe, setOverrideModalRecipe] = useState<Recipe | null>(null);
  const [listsModalState, setListsModalState] = useState<{
    open: boolean;
    tab: ListsModalTab;
    importCode?: string;
  }>({ open: false, tab: 'saved' });
  const { status: updateStatus, checkForUpdates, reloadNow } = useUpdateChecker();

  // Hydrate persisted state from StorageAdapter on mount
  useEffect(() => {
    let active = true;
    storageAdapter.load().then((loaded) => {
      if (active && loaded) {
        setState(loaded);
      }
      if (active) setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist changes through StorageAdapter
  useEffect(() => {
    if (!hydrated) return;
    storageAdapter.save(state);
  }, [state, hydrated]);

  // Detect shared crafting list link (?list=AF1:...) on mount and open import preview
  useEffect(() => {
    if (!hydrated) return;
    const params = new URLSearchParams(window.location.search);
    const listParam = params.get('list');
    if (!listParam) return;
    const extracted = extractCraftingListCode(listParam);
    if (extracted) {
      setListsModalState({ open: true, tab: 'import', importCode: extracted });
      params.delete('list');
      const cleanQuery = params.toString();
      const nextUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, document.title, nextUrl);
    }
  }, [hydrated]);

  const activeProfile: CharacterProfile = useMemo(() => {
    return (
      state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0]
    );
  }, [state.profiles, state.activeProfileId]);

  // Apply faction-adaptive theme + lang attribute on <html>
  useEffect(() => {
    document.documentElement.dataset.faction = activeProfile.faction;
    document.documentElement.lang = state.language;
  }, [activeProfile.faction, state.language]);

  const t = TRANSLATIONS[state.language];

  const { recipes, itemsById } = useMemo(
    () => buildMergedDatabase(state.customRecipes),
    [state.customRecipes]
  );

  const calculation = useMemo(
    () =>
      calculateCraftingPlan({
        recipes,
        itemsById,
        profile: activeProfile,
        recipeOverrides: state.recipeOverrides,
        marketPrices: state.marketPrices,
        npcPriceOverrides: state.npcPriceOverrides,
      }),
    [
      recipes,
      itemsById,
      activeProfile,
      state.recipeOverrides,
      state.marketPrices,
      state.npcPriceOverrides,
    ]
  );

  const updateActiveProfile = (updater: (p: CharacterProfile) => CharacterProfile) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === activeProfile.id ? updater(p) : p
      ),
    }));
  };

  const handleAddToQueue = (recipeId: string, qty = 1) => {
    updateActiveProfile((p) => {
      const existing = p.queue.find((q) => q.recipeId === recipeId);
      if (existing) {
        return {
          ...p,
          queue: p.queue.map((q) =>
            q.id === existing.id ? { ...q, quantity: q.quantity + qty } : q
          ),
        };
      }
      return {
        ...p,
        queue: [
          ...p.queue,
          { id: `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`, recipeId, quantity: qty },
        ],
      };
    });
  };

  const handleLoadDemo = () => {
    const isElyos = activeProfile.faction === 'elyos';
    const weaponName = isElyos ? 'True Dragon Lord Longsword' : 'Star Dragon Lord Longsword';
    const foodName = isElyos ? "White Dragon's Beef Wellington" : "Dark Dragon's Beef Wellington";
    const weapon = recipes.find((r) => r.name === weaponName && r.variant === 'standard');
    const food = recipes.find((r) => r.name === foodName);

    const demoQueue: QueueEntry[] = [];
    if (weapon) demoQueue.push({ id: 'demo-w', recipeId: weapon.id, quantity: 1 });
    if (food) demoQueue.push({ id: 'demo-f', recipeId: food.id, quantity: 15 });

    updateActiveProfile((p) => ({
      ...p,
      queue: demoQueue,
      activeListId: null,
      ownedItems: {},
      buyOverrides: {},
    }));
  };

  const handleLoadLudraDemo = () => {
    const suffix = activeProfile.faction === 'elyos' ? 'elyos' : 'asmodian';
    const foodId =
      activeProfile.faction === 'elyos'
        ? 'cooking-white-dragons-beef-wellington-elyos'
        : 'cooking-dark-dragons-beef-wellington-asmodian';

    const wanted: [string, number][] = [
      [`alchemy-superior-speed-scroll-${suffix}`, 14],
      [`alchemy-superior-courage-scroll-${suffix}`, 14],
      [`alchemy-superior-benediction-scroll-${suffix}`, 14],
      [`alchemy-superior-life-potion-${suffix}`, 30],
      [`alchemy-superior-life-serum-${suffix}`, 15],
      [foodId, 15],
    ];

    const availableIds = new Set(recipes.map((r) => r.id));
    const ludraQueue: QueueEntry[] = wanted
      .filter(([id]) => availableIds.has(id))
      .map(([recipeId, quantity], i) => ({
        id: `ludra-${i}-${Date.now().toString(36)}`,
        recipeId,
        quantity,
      }));

    const listId = `preset-ludra-${Date.now().toString(36)}`;
    updateActiveProfile((p) => ({
      ...p,
      queue: ludraQueue,
      activeListId: listId,
      presets: [
        {
          id: listId,
          name: 'Ludra Raid Prep',
          note: '14× Scroll, 30× Potion, 15× Serum, 15× Food',
          createdAt: new Date().toISOString(),
          queue: ludraQueue.map((q) => ({ ...q })),
        },
        ...p.presets,
      ],
    }));
  };

  const handleSaveList = (name: string, note?: string) => {
    const listId = `preset-${Date.now().toString(36)}`;
    updateActiveProfile((p) => ({
      ...p,
      activeListId: listId,
      presets: [
        {
          id: listId,
          name,
          note,
          createdAt: new Date().toISOString(),
          queue: p.queue.map((q) => ({ ...q })),
        },
        ...p.presets,
      ],
    }));
  };

  const handleUpdateActiveList = () => {
    updateActiveProfile((p) => {
      if (!p.activeListId) return p;
      return {
        ...p,
        presets: p.presets.map((pr) =>
          pr.id === p.activeListId
            ? {
                ...pr,
                updatedAt: new Date().toISOString(),
                queue: p.queue.map((q) => ({ ...q })),
              }
            : pr
        ),
      };
    });
  };

  const mergeQueueEntries = (existing: QueueEntry[], incoming: { recipeId: string; quantity: number }[]) => {
    const next = existing.map((q) => ({ ...q }));
    for (const item of incoming) {
      const found = next.find((q) => q.recipeId === item.recipeId);
      if (found) found.quantity += item.quantity;
      else {
        next.push({
          id: `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          recipeId: item.recipeId,
          quantity: item.quantity,
        });
      }
    }
    return next;
  };

  const handleImportDecodedList = (
    decoded: DecodedCraftingList,
    action: 'load_and_save' | 'load_only' | 'merge'
  ) => {
    const newEntries: QueueEntry[] = decoded.entries.map((e, idx) => ({
      id: `imp-${idx}-${Date.now().toString(36)}`,
      recipeId: e.recipe.id,
      quantity: e.quantity,
    }));

    updateActiveProfile((p) => {
      if (action === 'merge') {
        return {
          ...p,
          queue: mergeQueueEntries(p.queue, newEntries),
        };
      }
      if (action === 'load_only') {
        return {
          ...p,
          queue: newEntries,
          activeListId: null,
        };
      }
      const listId = `preset-${Date.now().toString(36)}`;
      return {
        ...p,
        queue: newEntries,
        activeListId: listId,
        presets: [
          {
            id: listId,
            name: decoded.name,
            note: decoded.note,
            createdAt: new Date().toISOString(),
            queue: newEntries.map((q) => ({ ...q })),
          },
          ...p.presets,
        ],
      };
    });
  };

  const handleUpdateProfession = (prof: Profession, level: number) => {
    updateActiveProfile((p) => ({
      ...p,
      professions: { ...p.professions, [prof]: level },
    }));
  };

  const handleSetAllProfessions = (level: number) => {
    updateActiveProfile((p) => ({
      ...p,
      professions: {
        Blacksmithing: level,
        Armorsmithing: level,
        Handicrafting: level,
        Alchemy: level,
        Cooking: level,
      },
    }));
  };

  const handleSaveOverride = (recipeId: string, override: RecipeOverride | null) => {
    setState((prev) => {
      const next = { ...prev.recipeOverrides };
      if (!override) delete next[recipeId];
      else next[recipeId] = override;
      return { ...prev, recipeOverrides: next };
    });
  };

  const mode = activeProfile.estimateMode;

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        t={t}
        language={state.language}
        profiles={state.profiles}
        activeProfile={activeProfile}
        overrideCount={Object.keys(state.recipeOverrides).length}
        customRecipeCount={state.customRecipes.length}
        onSelectProfile={(id) => setState((prev) => ({ ...prev, activeProfileId: id }))}
        onChangeFaction={(faction: Faction) =>
          updateActiveProfile((p) => ({ ...p, faction }))
        }
        onChangeMode={(estimateMode: EstimateMode) =>
          updateActiveProfile((p) => ({ ...p, estimateMode }))
        }
        onToggleIgnoreCombo={(globalIgnoreCombo) =>
          updateActiveProfile((p) => ({ ...p, globalIgnoreCombo }))
        }
        onToggleLanguage={() =>
          setState((prev) => ({ ...prev, language: prev.language === 'it' ? 'en' : 'it' }))
        }
        onOpenProfiles={() => setProfilesOpen(true)}
        onOpenRecipeEditor={() => setEditorOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
        onOpenA2Tools={() => setA2ToolsOpen(true)}
      />

      {/* Update Banner (Docker Watchtower / Firebase Hosting / GitHub) */}
      {(updateStatus.serverUpdateAvailable || updateStatus.githubAheadCommit) && (
        <div className="border-b border-sky-500/35 bg-sky-500/10 px-4 py-2 text-xs text-sky-200">
          <div className="mx-auto flex max-w-[1620px] flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <RefreshCw className="h-3.5 w-3.5 shrink-0 text-sky-300" aria-hidden="true" />
              {updateStatus.serverUpdateAvailable ? (
                <span>
                  {t.updateReadyBanner}{' '}
                  {updateStatus.serverVersion && (
                    <span className="font-mono-num text-sky-300">
                      ({updateStatus.serverVersion.commitSha} · {updateStatus.serverVersion.recipeCount} recipes)
                    </span>
                  )}
                </span>
              ) : (
                <span>
                  {t.githubAheadBanner}{' '}
                  <code className="rounded bg-sky-950/70 px-1.5 py-0.5 font-mono text-[11px] text-sky-200">
                    {updateStatus.githubAheadCommit?.sha}
                  </code>{' '}
                  — {updateStatus.githubAheadCommit?.message}
                </span>
              )}
            </div>
            {updateStatus.serverUpdateAvailable && (
              <button
                type="button"
                onClick={reloadNow}
                className="rounded-lg border border-sky-400/50 bg-sky-400/20 px-3 py-1 text-[11px] font-bold text-sky-100 hover:bg-sky-400/30"
              >
                {t.reloadNowBtn}
              </button>
            )}
          </div>
        </div>
      )}

      <main className="mx-auto grid w-full max-w-[1620px] flex-1 grid-cols-1 gap-5 px-4 py-5 lg:grid-cols-12">
        {/* Left Column: Search + Crafting Queue */}
        <div className="lg:col-span-4 xl:col-span-4">
          <RecipePickerAndQueue
            t={t}
            recipes={recipes}
            profile={activeProfile}
            recipeOverrides={state.recipeOverrides}
            onAddToQueue={handleAddToQueue}
            onUpdateQueueQty={(entryId, quantity) =>
              updateActiveProfile((p) => ({
                ...p,
                queue: p.queue.map((q) => (q.id === entryId ? { ...q, quantity } : q)),
              }))
            }
            onRemoveQueueEntry={(entryId) =>
              updateActiveProfile((p) => ({
                ...p,
                queue: p.queue.filter((q) => q.id !== entryId),
              }))
            }
            onClearQueue={() => updateActiveProfile((p) => ({ ...p, queue: [], activeListId: null }))}
            onSavePreset={(name) => handleSaveList(name)}
            onUpdateActiveList={handleUpdateActiveList}
            onOpenListsModal={(tab) => setListsModalState({ open: true, tab })}
            onLoadDemo={handleLoadDemo}
            onLoadLudraDemo={handleLoadLudraDemo}
          />
        </div>

        {/* Right Column: Summary KPIs + Tabbed Views (Shopping / Tree / Gathering Map) */}
        <div className="flex flex-col gap-4 lg:col-span-8 xl:col-span-8">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="aether-panel px-3.5 py-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                <span>{t.summaryTotalCrafts}</span>
                <Hammer className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
              </div>
              <p className="font-mono-num mt-1 text-xl font-bold text-slate-100">
                {Math.round(calculation.totals.totalCrafts[mode]).toLocaleString()}
              </p>
              <p className="font-mono-num text-[10px] text-slate-400">
                Min {calculation.totals.totalCrafts.min} · 85% {calculation.totals.totalCrafts.safe85}
              </p>
            </div>

            <div className="aether-panel px-3.5 py-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                <span>{t.summaryBaseMats}</span>
                <Package className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
              </div>
              <p className="font-mono-num mt-1 text-xl font-bold text-slate-100">
                {calculation.totals.distinctBaseItems}
              </p>
              <p className="text-[10px] text-slate-400">
                {calculation.craftSteps.length} step craft
              </p>
            </div>

            <div className="aether-panel px-3.5 py-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                <span>{t.summaryGatherable}</span>
                <Leaf className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              </div>
              <p className="font-mono-num mt-1 text-xl font-bold text-emerald-300">
                {calculation.totals.gatherItemCount}
              </p>
              <p className="text-[10px] text-slate-400">Essence Extraction</p>
            </div>

            <div className="aether-panel px-3.5 py-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                <span>{t.summaryVendor}</span>
                <Store className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              </div>
              <p className="font-mono-num mt-1 text-xl font-bold text-amber-300">
                {calculation.totals.vendorItemCount}
              </p>
              <p className="font-mono-num text-[10px] text-slate-400">
                ~{calculation.totals.npcCost[mode].toLocaleString()} Kinah NPC
              </p>
            </div>
          </div>

          {calculation.totals.hasUnderLeveledSteps && (
            <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <span>{t.underLeveledWarning}</span>
              <button
                type="button"
                onClick={() => setProfilesOpen(true)}
                className="ml-auto shrink-0 rounded-md border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-400/25"
              >
                {t.professionsBtn}
              </button>
            </div>
          )}

          {/* Main Tabbed Surface */}
          <section className="aether-panel flex flex-1 flex-col overflow-hidden">
            <div role="tablist" aria-label="Calculator views" className="aether-tablist px-3 pt-1">
              <button
                type="button"
                role="tab"
                id="tab-shopping"
                aria-selected={activeTab === 'shopping'}
                onClick={() => setActiveTab('shopping')}
                className="aether-tab"
              >
                <Package className="h-4 w-4" aria-hidden="true" />
                <span>{t.tabShopping}</span>
                <span className="font-mono-num rounded-full bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                  {calculation.shoppingList.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                id="tab-tree"
                aria-selected={activeTab === 'tree'}
                onClick={() => setActiveTab('tree')}
                className="aether-tab"
              >
                <GitBranch className="h-4 w-4" aria-hidden="true" />
                <span>{t.tabTree}</span>
                <span className="font-mono-num rounded-full bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                  {calculation.craftSteps.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                id="tab-gathering"
                aria-selected={activeTab === 'gathering'}
                onClick={() => setActiveTab('gathering')}
                className="aether-tab"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>{t.tabGathering}</span>
                <span className="font-mono-num rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  {calculation.totals.gatherItemCount}
                </span>
              </button>
            </div>

            <div className="flex-1 p-4">
              {activeTab === 'shopping' && (
                <div role="tabpanel" aria-labelledby="tab-shopping">
                  <ShoppingListPanel
                    t={t}
                    result={calculation}
                    estimateMode={mode}
                    showKinahPanel={activeProfile.showKinahPanel}
                    onToggleKinah={(showKinahPanel) =>
                      updateActiveProfile((p) => ({ ...p, showKinahPanel }))
                    }
                    onUpdateOwned={(itemId, qty) =>
                      updateActiveProfile((p) => {
                        const next = { ...p.ownedItems };
                        if (qty <= 0) delete next[itemId];
                        else next[itemId] = qty;
                        return { ...p, ownedItems: next };
                      })
                    }
                    onResetOwned={() => updateActiveProfile((p) => ({ ...p, ownedItems: {} }))}
                    onUpdateMarketPrice={(itemId, price) =>
                      setState((prev) => {
                        const next = { ...prev.marketPrices };
                        if (price === null || price <= 0) delete next[itemId];
                        else next[itemId] = price;
                        return { ...prev, marketPrices: next };
                      })
                    }
                    onRestoreCraft={(itemId) =>
                      updateActiveProfile((p) => {
                        const next = { ...p.buyOverrides };
                        delete next[itemId];
                        return { ...p, buyOverrides: next };
                      })
                    }
                  />
                </div>
              )}

              {activeTab === 'tree' && (
                <div role="tabpanel" aria-labelledby="tab-tree">
                  <CraftTreePanel
                    t={t}
                    result={calculation}
                    estimateMode={mode}
                    globalIgnoreCombo={activeProfile.globalIgnoreCombo}
                    recipeOverrides={state.recipeOverrides}
                    onToggleBuyOverride={(itemId) =>
                      updateActiveProfile((p) => {
                        const next = { ...p.buyOverrides };
                        if (next[itemId]) delete next[itemId];
                        else next[itemId] = true;
                        return { ...p, buyOverrides: next };
                      })
                    }
                    onUpdateOwned={(itemId, qty) =>
                      updateActiveProfile((p) => {
                        const next = { ...p.ownedItems };
                        if (qty <= 0) delete next[itemId];
                        else next[itemId] = qty;
                        return { ...p, ownedItems: next };
                      })
                    }
                    onOpenOverrideModal={(rec) => setOverrideModalRecipe(rec)}
                  />
                </div>
              )}

              {activeTab === 'gathering' && (
                <div role="tabpanel" aria-labelledby="tab-gathering">
                  <GatheringPlannerPanel
                    t={t}
                    maps={ALL_MAPS}
                    result={calculation}
                    faction={activeProfile.faction}
                    estimateMode={mode}
                    includeAbyss={activeProfile.includeAbyssInGathering}
                    onToggleAbyss={(includeAbyssInGathering) =>
                      updateActiveProfile((p) => ({ ...p, includeAbyssInGathering }))
                    }
                  />
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Footer with Data Credits & Patch Info */}
      <footer className="border-t border-slate-800/70 bg-[#050811]/80 px-4 py-3 text-[11px] text-slate-500">
        <div className="mx-auto flex max-w-[1620px] flex-wrap items-center justify-between gap-2">
          <div>
            {t.creditsPrefix}{' '}
            <a
              href="https://shugo.gg"
              target="_blank"
              rel="noreferrer"
              className="text-slate-300 underline decoration-slate-600 hover:text-white"
            >
              Shugo.GG
            </a>{' '}
            &amp;{' '}
            <a
              href="https://github.com/Noragiri/daeva_radar"
              target="_blank"
              rel="noreferrer"
              className="text-slate-300 underline decoration-slate-600 hover:text-white"
            >
              daeva_radar
            </a>{' '}
            · {DATA_META.recipeCount} recipes · {DATA_META.itemCount} items · Sync:{' '}
            {DATA_META.syncedAt.slice(0, 10)}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span>
              {t.syncNote}{' '}
              <code className="rounded bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                npm run sync-data
              </code>
            </span>
            <button
              type="button"
              onClick={() => void checkForUpdates(true)}
              disabled={updateStatus.checking}
              className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900/80 px-2 py-1 text-[10px] font-semibold text-slate-300 transition hover:border-slate-600 hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${updateStatus.checking ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {updateStatus.checking
                ? t.checkingUpdates
                : updateStatus.lastCheckedAt &&
                    !updateStatus.serverUpdateAvailable &&
                    !updateStatus.githubAheadCommit
                  ? `${t.upToDateLabel} (${updateStatus.current.commitSha})`
                  : t.checkUpdatesBtn}
            </button>
          </div>
        </div>
      </footer>

      {/* Native Modal Dialogs */}
      <ProfileModal
        open={profilesOpen}
        onClose={() => setProfilesOpen(false)}
        t={t}
        profiles={state.profiles}
        activeProfile={activeProfile}
        onSelectProfile={(id) => setState((prev) => ({ ...prev, activeProfileId: id }))}
        onCreateProfile={(name, faction) => {
          const created = createProfile(name, faction);
          setState((prev) => ({
            ...prev,
            activeProfileId: created.id,
            profiles: [...prev.profiles, created],
          }));
        }}
        onDeleteProfile={(id) => {
          setState((prev) => {
            if (prev.profiles.length <= 1) return prev;
            const remaining = prev.profiles.filter((p) => p.id !== id);
            return {
              ...prev,
              profiles: remaining,
              activeProfileId:
                prev.activeProfileId === id ? remaining[0].id : prev.activeProfileId,
            };
          });
        }}
        onUpdateProfession={handleUpdateProfession}
        onSetAllProfessions={handleSetAllProfessions}
      />

      <RecipeEditorModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        t={t}
        allRecipes={recipes}
        customRecipes={state.customRecipes}
        recipeOverrides={state.recipeOverrides}
        onAddCustomRecipe={(recipe) =>
          setState((prev) => ({
            ...prev,
            customRecipes: [recipe, ...prev.customRecipes],
          }))
        }
        onDeleteCustomRecipe={(id) =>
          setState((prev) => ({
            ...prev,
            customRecipes: prev.customRecipes.filter((r) => r.id !== id),
          }))
        }
        onClearOverride={(recipeId) => handleSaveOverride(recipeId, null)}
      />

      <BackupModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        t={t}
        state={state}
        onImportState={(next) => setState(next)}
      />

      <RecipeOverrideModal
        recipe={overrideModalRecipe}
        professionLevel={
          overrideModalRecipe
            ? activeProfile.professions[overrideModalRecipe.profession] ?? 1
            : 50
        }
        currentOverride={
          overrideModalRecipe ? state.recipeOverrides[overrideModalRecipe.id] : undefined
        }
        onClose={() => setOverrideModalRecipe(null)}
        onSave={handleSaveOverride}
        t={t}
      />

      <CraftingListsModal
        open={listsModalState.open}
        initialTab={listsModalState.tab}
        initialImportCode={listsModalState.importCode}
        onClose={() => setListsModalState((prev) => ({ ...prev, open: false, importCode: undefined }))}
        t={t}
        profile={activeProfile}
        recipes={recipes}
        onSaveList={handleSaveList}
        onUpdateActiveList={handleUpdateActiveList}
        onLoadList={(presetId) =>
          updateActiveProfile((p) => {
            const found = p.presets.find((pr) => pr.id === presetId);
            if (!found) return p;
            return {
              ...p,
              queue: found.queue.map((q) => ({ ...q })),
              activeListId: found.id,
            };
          })
        }
        onMergeList={(presetId) =>
          updateActiveProfile((p) => {
            const found = p.presets.find((pr) => pr.id === presetId);
            if (!found) return p;
            return {
              ...p,
              queue: mergeQueueEntries(p.queue, found.queue),
            };
          })
        }
        onDeleteList={(presetId) =>
          updateActiveProfile((p) => ({
            ...p,
            activeListId: p.activeListId === presetId ? null : p.activeListId,
            presets: p.presets.filter((pr) => pr.id !== presetId),
          }))
        }
        onImportDecoded={handleImportDecodedList}
      />

      <A2ToolsSyncModal
        open={a2ToolsOpen}
        onClose={() => setA2ToolsOpen(false)}
        t={t}
        activeListName={
          activeProfile.presets.find((pr) => pr.id === activeProfile.activeListId)?.name ||
          'Atreia Forge'
        }
        estimateMode={mode}
        result={calculation}
        itemsById={itemsById}
        onApplyOwnedMap={(ownedMap, replaceAll) =>
          updateActiveProfile((p) => ({
            ...p,
            ownedItems: replaceAll ? ownedMap : { ...p.ownedItems, ...ownedMap },
          }))
        }
      />
    </div>
  );
}
