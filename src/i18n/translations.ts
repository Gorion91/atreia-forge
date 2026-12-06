import type { Language } from '../domain/types';

export interface Translations {
  appTitle: string;
  appSubtitle: string;
  serverBadge: string;
  factionElyos: string;
  factionAsmodian: string;
  professionsBtn: string;
  recipesEditorBtn: string;
  backupBtn: string;
  ignoreComboLabel: string;
  ignoreComboHint: string;
  modeMin: string;
  modeAvg: string;
  modeSafe85: string;
  modeMinDesc: string;
  modeAvgDesc: string;
  modeSafe85Desc: string;
  searchPlaceholder: string;
  allProfessions: string;
  showAllFactions: string;
  showTransferOnly: string;
  addToQueue: string;
  queueTitle: string;
  queueEmpty: string;
  queueEmptyHint: string;
  clearQueue: string;
  savePreset: string;
  presetsTitle: string;
  presetNamePlaceholder: string;
  loadPreset: string;
  deletePreset: string;
  noPresets: string;
  tabShopping: string;
  tabTree: string;
  tabGathering: string;
  summaryTotalCrafts: string;
  summaryBaseMats: string;
  summaryGatherable: string;
  summaryVendor: string;
  summaryKinah: string;
  underLeveledWarning: string;
  showKinahToggle: string;
  filterAll: string;
  filterGather: string;
  filterVendor: string;
  filterDrop: string;
  filterBought: string;
  colMaterial: string;
  colSource: string;
  colOwned: string;
  colMin: string;
  colAvg: string;
  colSafe85: string;
  colUnitPrice: string;
  colEstCost: string;
  sourceGather: string;
  sourceVendor: string;
  sourceDrop: string;
  sourceCrafted: string;
  sourceBoughtOverride: string;
  resetOwned: string;
  treeHierarchyTitle: string;
  treeOrderTitle: string;
  craftAction: string;
  buyAction: string;
  noComboTag: string;
  comboX3Tag: string;
  comboX2Tag: string;
  comboSplendentTag: string;
  transferTag: string;
  guaranteedTag: string;
  batchTag: string;
  overrideRatesBtn: string;
  successRateLabel: string;
  comboRateLabel: string;
  comboDisabledLocal: string;
  resetOverride: string;
  save: string;
  cancel: string;
  close: string;
  attempts: string;
  masteryReq: string;
  gatheringEmpty: string;
  gatheringEmptyHint: string;
  includeAbyssLabel: string;
  hotspotRankTitle: string;
  hotspotRadiusLabel: string;
  routeNodesLabel: string;
  nearestLandmark: string;
  coverageLabel: string;
  nodesInArea: string;
  loopLengthLabel: string;
  startPointHint: string;
  resourceFilterTitle: string;
  showAllNodesToggle: string;
  resetMapView: string;
  profilesModalTitle: string;
  activeProfileLabel: string;
  newProfileName: string;
  createProfile: string;
  deleteProfile: string;
  professionsTitle: string;
  noviceStage: string;
  professionalStage: string;
  backupModalTitle: string;
  exportJsonBtn: string;
  importJsonBtn: string;
  importSuccess: string;
  importError: string;
  recipeEditorTitle: string;
  customRecipesTab: string;
  overridesTab: string;
  newRecipeBtn: string;
  recipeNameLabel: string;
  professionLabel: string;
  factionLabel: string;
  masteryLabel: string;
  outputQtyLabel: string;
  minSuccessLabel: string;
  maxSuccessLabel: string;
  comboTypeLabel: string;
  ingredientsLabel: string;
  addIngredient: string;
  deleteCustomRecipe: string;
  creditsPrefix: string;
  syncNote: string;
  quickDemoBtn: string;
  npcAutoLabel: string;
  ahPricePlaceholder: string;
  alreadyDoneBadge: string;
  restoreCraft: string;
  checkUpdatesBtn: string;
  checkingUpdates: string;
  upToDateLabel: string;
  updateReadyBanner: string;
  reloadNowBtn: string;
  githubAheadBanner: string;
  listsBtn: string;
  importCodeBtn: string;
  shareCodeBtn: string;
  listsModalTitle: string;
  listsTabSaved: string;
  listsTabImport: string;
  listsTabShare: string;
  activeListBadge: string;
  updateActiveListBtn: string;
  mergeToQueueBtn: string;
  copyCodeBtn: string;
  copyLinkBtn: string;
  copiedLabel: string;
  listNotePlaceholder: string;
  importCodePlaceholder: string;
  importCodeHint: string;
  adaptFactionToggle: string;
  importLoadAndSaveBtn: string;
  importLoadOnlyBtn: string;
  importMergeBtn: string;
  invalidListCodeError: string;
  adaptedFactionBadge: string;
  missingRecipesWarning: string;
  shareCodeTitle: string;
  shareCodeHint: string;
  shareEmptyQueueHint: string;
  quickLudraDemoBtn: string;
  a2tBtn: string;
  a2tModalTitle: string;
  a2tModalSubtitle: string;
  a2tTabExport: string;
  a2tTabImport: string;
  a2tTabSetup: string;
  a2tExportHint: string;
  a2tUseGrossLabel: string;
  a2tNoTargets: string;
  a2tTargetsReady: string;
  a2tCopyTargetBtn: string;
  a2tImportHint: string;
  a2tImportPlaceholder: string;
  a2tInvalidInvError: string;
  a2tApplyReplaceBtn: string;
  a2tApplyMergeBtn: string;
  a2tSetupIntro: string;
}

const it: Translations = {
  appTitle: 'Atreia Forge',
  appSubtitle: 'Crafting Calculator & Gathering Planner',
  serverBadge: 'Global S1',
  factionElyos: 'Elyos',
  factionAsmodian: 'Asmodian',
  professionsBtn: 'Professioni & PG',
  recipesEditorBtn: 'Ricette & Override',
  backupBtn: 'Backup JSON',
  ignoreComboLabel: 'Senza Combo',
  ignoreComboHint:
    'Esclude sia i proc Splendent (utile per Transfer Crafting) sia il moltiplicatore x3/x2 di Cooking e Alchemy',
  modeMin: 'Minimo',
  modeAvg: 'Medio (EV)',
  modeSafe85: 'Prudente 85%',
  modeMinDesc: '0 fallimenti (caso ideale)',
  modeAvgDesc: 'Media statistica attesa',
  modeSafe85Desc: 'Copre l\'85% delle sessioni',
  searchPlaceholder: 'Cerca ricetta o oggetto (es. Dragon Lord, Wellington, Orichalcum)...',
  allProfessions: 'Tutte',
  showAllFactions: 'Mostra anche altra fazione',
  showTransferOnly: 'Solo Transfer / Garantite',
  addToQueue: 'Aggiungi',
  queueTitle: 'Coda di Crafting',
  queueEmpty: 'Nessun oggetto in coda',
  queueEmptyHint: 'Cerca una o più ricette sopra, oppure carica un esempio rapido per vedere il calcolo completo.',
  clearQueue: 'Svuota',
  savePreset: 'Salva Preset',
  presetsTitle: 'Preset',
  presetNamePlaceholder: 'Nome preset (es. Raid Food Settimanale)...',
  loadPreset: 'Carica',
  deletePreset: 'Elimina',
  noPresets: 'Nessun preset salvato per questo personaggio.',
  tabShopping: 'Lista Materiali',
  tabTree: 'Albero & Passaggi',
  tabGathering: 'Mappa & Percorso Gathering',
  summaryTotalCrafts: 'Tentativi Totali',
  summaryBaseMats: 'Materiali Base',
  summaryGatherable: 'Da Raccogliere',
  summaryVendor: 'Da Mercante NPC',
  summaryKinah: 'Costo Kinah Stimato',
  underLeveledWarning: 'Alcuni passaggi richiedono una Mastery superiore al tuo livello attuale.',
  showKinahToggle: 'Costi Kinah / Asta',
  filterAll: 'Tutti',
  filterGather: 'Gather',
  filterVendor: 'Vendor NPC',
  filterDrop: 'Drop / Dungeon',
  filterBought: 'Semilavorati Comprati',
  colMaterial: 'Materiale',
  colSource: 'Fonte',
  colOwned: 'In Borsa',
  colMin: 'Minimo',
  colAvg: 'Medio',
  colSafe85: 'Prudente 85%',
  colUnitPrice: 'Prezzo Unit.',
  colEstCost: 'Subtotale',
  sourceGather: 'Gather',
  sourceVendor: 'Vendor NPC',
  sourceDrop: 'Drop / Altro',
  sourceCrafted: 'Craft',
  sourceBoughtOverride: 'Comprato',
  resetOwned: 'Azzera In Borsa',
  treeHierarchyTitle: 'Albero Ricorsivo (Top-Down)',
  treeOrderTitle: 'Ordine di Esecuzione (Bottom-Up)',
  craftAction: 'Crafta',
  buyAction: 'Compra',
  noComboTag: 'No Combo',
  comboX3Tag: 'Combo x3',
  comboX2Tag: 'Combo x2',
  comboSplendentTag: 'Proc Splendent',
  transferTag: 'Transfer 100%',
  guaranteedTag: 'Garantita Bound',
  batchTag: 'Batch',
  overrideRatesBtn: 'Modifica %',
  successRateLabel: '% Riuscita Base',
  comboRateLabel: '% Attivazione Combo',
  comboDisabledLocal: 'Ignora combo solo per questa ricetta',
  resetOverride: 'Ripristina default',
  save: 'Salva',
  cancel: 'Annulla',
  close: 'Chiudi',
  attempts: 'tentativi',
  masteryReq: 'Mastery',
  gatheringEmpty: 'Nessun materiale gatherabile mancante',
  gatheringEmptyHint:
    'Aggiungi ricette che richiedono minerali, gemme, legna, erbe o Odyle (oppure riduci la quantità già in borsa).',
  includeAbyssLabel: 'Includi Abyss (Reshanta)',
  hotspotRankTitle: 'Aree Consigliate (Hotspot Multi-Risorsa)',
  hotspotRadiusLabel: 'Raggio Area',
  routeNodesLabel: 'Nodi nel Giro',
  nearestLandmark: 'Vicino a',
  coverageLabel: 'Copertura',
  nodesInArea: 'nodi nell\'area',
  loopLengthLabel: 'Lunghezza Giro',
  startPointHint: 'Partenza consigliata dal teletrasporto/landmark indicato',
  resourceFilterTitle: 'Risorse Mancanti sulla Mappa',
  showAllNodesToggle: 'Mostra tutti i nodi mappa',
  resetMapView: 'Centra Hotspot',
  profilesModalTitle: 'Profili Personaggio & Livelli Professioni',
  activeProfileLabel: 'Personaggio Attivo',
  newProfileName: 'Nome nuovo PG (es. Alt Cleric)...',
  createProfile: 'Crea PG',
  deleteProfile: 'Elimina PG',
  professionsTitle: 'Livelli Professioni (1–100)',
  noviceStage: 'Novice',
  professionalStage: 'Professional',
  backupModalTitle: 'Backup & Condivisione Profili (JSON)',
  exportJsonBtn: 'Scarica Backup JSON',
  importJsonBtn: 'Importa JSON',
  importSuccess: 'Backup importato correttamente!',
  importError: 'File JSON non valido: controlla il formato.',
  recipeEditorTitle: 'Gestore Ricette Custom & Override Patch',
  customRecipesTab: 'Ricette Custom',
  overridesTab: 'Override % Attivi',
  newRecipeBtn: 'Nuova Ricetta Custom',
  recipeNameLabel: 'Nome Oggetto Risultante',
  professionLabel: 'Professione',
  factionLabel: 'Fazione',
  masteryLabel: 'Mastery Richiesta (0–100)',
  outputQtyLabel: 'Quantità Prodotta',
  minSuccessLabel: '% Riuscita Min',
  maxSuccessLabel: '% Riuscita Max',
  comboTypeLabel: 'Tipo Combo',
  ingredientsLabel: 'Ingredienti',
  addIngredient: '+ Ingrediente',
  deleteCustomRecipe: 'Elimina',
  creditsPrefix: 'Dati Global S1 da',
  syncNote: 'Pronto per la Season 2 (16 Dic) via',
  quickDemoBtn: 'Carica Esempio (Dragon Lord + Cooking)',
  npcAutoLabel: 'NPC',
  ahPricePlaceholder: 'Asta',
  alreadyDoneBadge: 'Completato',
  restoreCraft: 'Torna a Craftare',
  checkUpdatesBtn: 'Controlla aggiornamenti',
  checkingUpdates: 'Controllo...',
  upToDateLabel: 'Aggiornato',
  updateReadyBanner: 'Nuova versione o dati Season disponibili sul server.',
  reloadNowBtn: 'Ricarica app',
  githubAheadBanner: 'Su GitHub è disponibile un nuovo commit rispetto a questo container/deploy:',
  listsBtn: 'Crafting List',
  importCodeBtn: 'Importa',
  shareCodeBtn: 'Condividi',
  listsModalTitle: 'Crafting List & Codici Condivisibili',
  listsTabSaved: 'Le Mie Liste',
  listsTabImport: 'Importa Codice',
  listsTabShare: 'Condividi Codice',
  activeListBadge: 'Lista attiva',
  updateActiveListBtn: 'Aggiorna salvata',
  mergeToQueueBtn: '+ Unisci',
  copyCodeBtn: 'Copia Codice',
  copyLinkBtn: 'Copia Link',
  copiedLabel: 'Copiato!',
  listNotePlaceholder: 'Nota opzionale (es. Raid Ludra stasera)...',
  importCodePlaceholder: 'Incolla qui un codice AF1:... (anche copiando l\'intero messaggio Discord o un link)...',
  importCodeHint: 'Puoi incollare il codice AF1:..., un link diretto o l\'intero messaggio di Discord: il codice viene estratto automaticamente.',
  adaptFactionToggle: 'Adatta automaticamente le ricette alla mia fazione (Elyos / Asmodian)',
  importLoadAndSaveBtn: 'Carica e Salva',
  importLoadOnlyBtn: 'Solo Carica',
  importMergeBtn: '+ Unisci alla Coda',
  invalidListCodeError: 'Codice non riconosciuto. Verifica che inizi con AF1: e sia completo.',
  adaptedFactionBadge: 'Adattata fazione',
  missingRecipesWarning: 'Alcune ricette del codice non sono presenti nel database attuale:',
  shareCodeTitle: 'Condividi la coda con la gilda',
  shareCodeHint: 'Incolla il codice AF1:... su Discord o manda il link diretto: ogni gildano vedrà i materiali calcolati sui propri livelli professione e sul proprio inventario.',
  shareEmptyQueueHint: 'Aggiungi almeno una ricetta alla coda prima di generare un codice da condividere.',
  quickLudraDemoBtn: 'Esempio Ludra (Scroll + Potion + Serum + Food)',
  a2tBtn: 'A2Tools Sync',
  a2tModalTitle: 'A2Tools DPS Meter — Companion Sync',
  a2tModalSubtitle: 'Esporta i target (Gather & Drop) al widget HUD in-game o importa Borsa/Storage',
  a2tTabExport: 'Invia ad A2Tools (AFT1)',
  a2tTabImport: 'Importa Inventario (AFI1)',
  a2tTabSetup: 'Installazione Plugin',
  a2tExportHint: 'Genera il codice AFT1:... con gli ID numerici di gioco per tracciare in tempo reale Borsa, Storage, Gathering e Drop in Abisso dentro A2Tools.',
  a2tUseGrossLabel: 'Ex-Novo (ignora "In Borsa")',
  a2tNoTargets: 'Nessun materiale corrisponde ai filtri selezionati (aggiungi prima ricette alla coda).',
  a2tTargetsReady: 'materiali da tracciare',
  a2tCopyTargetBtn: 'Copia Codice AFT1 per A2Tools',
  a2tImportHint: 'Nel plugin A2Tools clicca "Copy Inventory (AFI1)" e incolla qui il codice: compilerà automaticamente "In Borsa" e aggiornerà la mappa di gathering.',
  a2tImportPlaceholder: 'Incolla qui il codice AFI1:... copiato dal plugin A2Tools...',
  a2tInvalidInvError: 'Codice AFI1:... non valido o incompleto.',
  a2tApplyReplaceBtn: 'Sostituisci "In Borsa"',
  a2tApplyMergeBtn: 'Unisci a "In Borsa"',
  a2tSetupIntro: 'Il plugin gira interamente nella sandbox sicura di A2Tools (zero chiamate di rete, zero modifiche al client) usando le API ufficiali events:inventory, events:loot e widgets.',
};

const en: Translations = {
  appTitle: 'Atreia Forge',
  appSubtitle: 'Crafting Calculator & Gathering Planner',
  serverBadge: 'Global S1',
  factionElyos: 'Elyos',
  factionAsmodian: 'Asmodian',
  professionsBtn: 'Professions & Chars',
  recipesEditorBtn: 'Recipes & Overrides',
  backupBtn: 'JSON Backup',
  ignoreComboLabel: 'Ignore Combo',
  ignoreComboHint:
    'Disables both Splendent upgrade procs (for Transfer Crafting) and x3/x2 yield bonuses on Cooking & Alchemy',
  modeMin: 'Minimum',
  modeAvg: 'Average (EV)',
  modeSafe85: 'Prudent 85%',
  modeMinDesc: '0 failures (best case)',
  modeAvgDesc: 'Statistical expected value',
  modeSafe85Desc: 'Covers 85% of crafting sessions',
  searchPlaceholder: 'Search recipe or item (e.g. Dragon Lord, Wellington, Orichalcum)...',
  allProfessions: 'All',
  showAllFactions: 'Show opposite faction too',
  showTransferOnly: 'Transfer / Guaranteed only',
  addToQueue: 'Add',
  queueTitle: 'Crafting Queue',
  queueEmpty: 'No items in queue',
  queueEmptyHint: 'Search for one or more recipes above, or load a quick example to preview the full calculation.',
  clearQueue: 'Clear',
  savePreset: 'Save Preset',
  presetsTitle: 'Presets',
  presetNamePlaceholder: 'Preset name (e.g. Weekly Raid Food)...',
  loadPreset: 'Load',
  deletePreset: 'Delete',
  noPresets: 'No presets saved for this character yet.',
  tabShopping: 'Shopping List',
  tabTree: 'Craft Tree & Steps',
  tabGathering: 'Gathering Map & Loop',
  summaryTotalCrafts: 'Total Attempts',
  summaryBaseMats: 'Base Materials',
  summaryGatherable: 'Gatherable',
  summaryVendor: 'NPC Vendor',
  summaryKinah: 'Estimated Kinah',
  underLeveledWarning: 'Some steps require higher Mastery than your current profession level.',
  showKinahToggle: 'Kinah / AH Costs',
  filterAll: 'All',
  filterGather: 'Gather',
  filterVendor: 'NPC Vendor',
  filterDrop: 'Drop / Dungeon',
  filterBought: 'Bought Intermediates',
  colMaterial: 'Material',
  colSource: 'Source',
  colOwned: 'Owned',
  colMin: 'Min',
  colAvg: 'Avg',
  colSafe85: 'Safe 85%',
  colUnitPrice: 'Unit Price',
  colEstCost: 'Subtotal',
  sourceGather: 'Gather',
  sourceVendor: 'NPC Vendor',
  sourceDrop: 'Drop / Other',
  sourceCrafted: 'Craft',
  sourceBoughtOverride: 'Bought',
  resetOwned: 'Reset Owned',
  treeHierarchyTitle: 'Recursive Tree (Top-Down)',
  treeOrderTitle: 'Crafting Order (Bottom-Up)',
  craftAction: 'Craft',
  buyAction: 'Buy',
  noComboTag: 'No Combo',
  comboX3Tag: 'x3 Combo',
  comboX2Tag: 'x2 Combo',
  comboSplendentTag: 'Splendent Proc',
  transferTag: 'Transfer 100%',
  guaranteedTag: 'Guaranteed Bound',
  batchTag: 'Batch',
  overrideRatesBtn: 'Edit %',
  successRateLabel: 'Base Success %',
  comboRateLabel: 'Combo Activation %',
  comboDisabledLocal: 'Ignore combo for this recipe only',
  resetOverride: 'Reset default',
  save: 'Save',
  cancel: 'Cancel',
  close: 'Close',
  attempts: 'attempts',
  masteryReq: 'Mastery',
  gatheringEmpty: 'No missing gatherable materials',
  gatheringEmptyHint:
    'Queue recipes requiring ores, gems, logs, herbs, or Odyle (or reduce your owned inventory counts).',
  includeAbyssLabel: 'Include Abyss (Reshanta)',
  hotspotRankTitle: 'Best Multi-Resource Hotspots',
  hotspotRadiusLabel: 'Area Radius',
  routeNodesLabel: 'Loop Waypoints',
  nearestLandmark: 'Near',
  coverageLabel: 'Coverage',
  nodesInArea: 'nodes in area',
  loopLengthLabel: 'Loop Distance',
  startPointHint: 'Recommended start from the nearest teleport/landmark',
  resourceFilterTitle: 'Missing Resources on Map',
  showAllNodesToggle: 'Show all map nodes',
  resetMapView: 'Focus Hotspot',
  profilesModalTitle: 'Character Profiles & Profession Levels',
  activeProfileLabel: 'Active Character',
  newProfileName: 'New character name (e.g. Alt Cleric)...',
  createProfile: 'Create',
  deleteProfile: 'Delete',
  professionsTitle: 'Profession Levels (1–100)',
  noviceStage: 'Novice',
  professionalStage: 'Professional',
  backupModalTitle: 'Backup & Share Profiles (JSON)',
  exportJsonBtn: 'Download JSON Backup',
  importJsonBtn: 'Import JSON',
  importSuccess: 'Backup imported successfully!',
  importError: 'Invalid JSON file: please check format.',
  recipeEditorTitle: 'Custom Recipes & Patch Overrides',
  customRecipesTab: 'Custom Recipes',
  overridesTab: 'Active % Overrides',
  newRecipeBtn: 'New Custom Recipe',
  recipeNameLabel: 'Result Item Name',
  professionLabel: 'Profession',
  factionLabel: 'Faction',
  masteryLabel: 'Required Mastery (0–100)',
  outputQtyLabel: 'Output Qty',
  minSuccessLabel: 'Min Success %',
  maxSuccessLabel: 'Max Success %',
  comboTypeLabel: 'Combo Type',
  ingredientsLabel: 'Ingredients',
  addIngredient: '+ Ingredient',
  deleteCustomRecipe: 'Delete',
  creditsPrefix: 'Global S1 data from',
  syncNote: 'Ready for Season 2 (Dec 16) via',
  quickDemoBtn: 'Load Demo (Dragon Lord + Cooking)',
  npcAutoLabel: 'NPC',
  ahPricePlaceholder: 'AH',
  alreadyDoneBadge: 'Complete',
  restoreCraft: 'Switch to Craft',
  checkUpdatesBtn: 'Check for updates',
  checkingUpdates: 'Checking...',
  upToDateLabel: 'Up to date',
  updateReadyBanner: 'A newer build or game dataset is live on the server.',
  reloadNowBtn: 'Reload app',
  githubAheadBanner: 'A newer commit is available on GitHub compared to this build:',
  listsBtn: 'Crafting Lists',
  importCodeBtn: 'Import',
  shareCodeBtn: 'Share',
  listsModalTitle: 'Crafting Lists & Share Codes',
  listsTabSaved: 'Saved Lists',
  listsTabImport: 'Import Code',
  listsTabShare: 'Share Code',
  activeListBadge: 'Active list',
  updateActiveListBtn: 'Update saved',
  mergeToQueueBtn: '+ Merge',
  copyCodeBtn: 'Copy Code',
  copyLinkBtn: 'Copy Link',
  copiedLabel: 'Copied!',
  listNotePlaceholder: 'Optional note (e.g. Ludra raid prep)...',
  importCodePlaceholder: 'Paste an AF1:... code here (even a full Discord message or share URL)...',
  importCodeHint: 'Paste an AF1:... code, a share link, or a whole Discord message — the code is extracted automatically.',
  adaptFactionToggle: 'Auto-adapt faction recipes to my faction (Elyos / Asmodian)',
  importLoadAndSaveBtn: 'Load & Save',
  importLoadOnlyBtn: 'Load Only',
  importMergeBtn: '+ Merge into Queue',
  invalidListCodeError: 'Unrecognized code. Make sure it starts with AF1: and was copied completely.',
  adaptedFactionBadge: 'Faction adapted',
  missingRecipesWarning: 'Some recipes in this code were not found in the current database:',
  shareCodeTitle: 'Share this queue with your guild',
  shareCodeHint: 'Paste the AF1:... code on Discord or send the direct link: each guildmate gets materials tailored to their own profession levels and inventory.',
  shareEmptyQueueHint: 'Add at least one recipe to your queue before generating a share code.',
  quickLudraDemoBtn: 'Ludra Prep Demo (Scrolls + Potions + Serums + Food)',
  a2tBtn: 'A2Tools Sync',
  a2tModalTitle: 'A2Tools DPS Meter — Companion Sync',
  a2tModalSubtitle: 'Send Gather & Drop targets to the in-game HUD overlay or import Bag/Storage counts',
  a2tTabExport: 'Send to A2Tools (AFT1)',
  a2tTabImport: 'Import Inventory (AFI1)',
  a2tTabSetup: 'Plugin Setup',
  a2tExportHint: 'Generates an AFT1:... code with official game item IDs to track Bag, Storage, Gathering, and Abyss drops live inside A2Tools.',
  a2tUseGrossLabel: 'Fresh Run (ignore Owned)',
  a2tNoTargets: 'No materials match the active filters (queue at least one recipe first).',
  a2tTargetsReady: 'materials to track',
  a2tCopyTargetBtn: 'Copy AFT1 Code for A2Tools',
  a2tImportHint: 'Click "Copy Inventory (AFI1)" inside the A2Tools plugin and paste it here to auto-fill Owned quantities and update the gathering map.',
  a2tImportPlaceholder: 'Paste the AFI1:... code copied from the A2Tools plugin...',
  a2tInvalidInvError: 'Invalid or incomplete AFI1:... code.',
  a2tApplyReplaceBtn: 'Replace "Owned"',
  a2tApplyMergeBtn: 'Merge into "Owned"',
  a2tSetupIntro: 'The plugin runs inside A2Tools official zero-network sandbox using events:inventory, events:loot, and widgets.',
};

export const TRANSLATIONS: Record<Language, Translations> = { it, en };
