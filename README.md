# Atreia Forge — AION 2 Global Crafting & Gathering Planner

Calcolatore di crafting e pianificatore di raccolta multi-risorsa costruito su misura per **AION 2 Global (Season 1)**, pronto per girare in Docker su un mini-PC locale con allineamento automatico a GitHub e predisposto per la futura migrazione a **Firebase**.

## Funzionalità principali

* **Solo AION 2 Global:** 513 ricette normalizzate su tutte e 5 le professioni (*Blacksmithing, Armorsmithing, Handicrafting, Alchemy, Cooking*), inclusi 63 link automatici ai proc *Splendent* e le ricette *Transfer Crafting*, senza armi mitiche KR-only.
* **Coda multi-oggetto + Crafting List condivisibili (`AF1:...`):** combina X oggetti diversi e Y copie, salva liste riutilizzabili (es. *Ludra Raid Prep*), unisci più liste nella coda e **condividile su Discord** tramite codice compatto `AF1:...` o link diretto `?list=AF1:...` (con anteprima di importazione e adattamento automatico Elyos ↔ Asmodian).
* **Calcolo Probabilistico & Combo:**
  * Livelli professioni (1–100, mostrati anche come *Novice 1–50 / Professional 1–50*).
  * **Minimo** (0 fallimenti), **Medio (EV)** e **Prudente 85%** (Binomiale Negativa / DP esatta).
  * Toggle globale e per ricetta **"Senza Combo"** (disattiva sia il moltiplicatore ×3/×2 di Cooking/Alchemy sia il proc 25% *Splendent*, utile per **Transfer Crafting** e pianificazione conservativa).
  * Override manuale delle `%` per singola ricetta e creazione di ricette custom.
* **Albero Ricorsivo & Inventario:** espansione automatica dei passaggi intermedi, input *"In Borsa"* che sottrae materiali e aggiorna la mappa, e toggle **Crafta / Compra** su ogni semilavorato.
* **Sourcing & Kinah:** distinzione chiara tra *Gather*, *Vendor NPC*, *Drop/Dungeon* e semilavorati comprati, con costo NPC automatico e vista opzionale prezzi d'asta in Kinah.
* **Mappa Interattiva & Percorso Gathering (Hotspot + Loop):** clustering multi-risorsa sulle coordinate reali (Verteron per Elyos, Altgard per Asmodian, Lower Reshanta per Abyss), classifica aree vicine ai teletrasporti/landmark e generazione automatica del **percorso ad anello ottimizzato (2-opt)** con tile WebP 100% locali.
* **Plugin Companion per A2Tools DPS Meter (`a2tools-plugin/atreia-forge-tracker/`):** traccia in tempo reale Borsa, Magazzino PG, Server Storage, Gathering e Drop in Abisso (es. *Soft Balaur Meat*) con overlay HUD sopra il gioco, modalità *Bag+Storage / Solo Bag / Ex-Novo da 0*, avvisi di quota raggiunta e sincronizzazione bidirezionale (`AFT1` / `AFI1`) con la web app.
* **Auto-allineamento GitHub (Docker + Firebase):** `/version.json` generato ad ogni build con banner in-app *"Nuova versione disponibile — Ricarica app"* + pulsante *"Controlla aggiornamenti"* nel footer.

---

## Avvio rapido in locale (sviluppo)

```bash
npm install
npm run dev
```

---

## Deploy & Auto-Aggiornamento sul mini-PC (Docker)

### Modalità A — Build da `git pull` (semplice e diretta)

```bash
git clone <URL-DEL-TUO-REPO>
cd <NOME-REPO>
cp .env.example .env
docker compose up -d --build
```

Per aggiornare in seguito basta eseguire sul mini-PC:

```bash
./scripts/update-minipc.sh
```

*(Opzionale: puoi schedulare `scripts/update-minipc.sh` in `crontab` sul mini-PC.)*

### Modalità B — Zero-Touch da GitHub Container Registry + Watchtower

Ad ogni push su `main`, la GitHub Action `.github/workflows/ci-cd.yml` pubblica automaticamente l'immagine multi-arch (`amd64` + `arm64`) su `ghcr.io/<utente>/<repo>:latest`.

1. Copia `.env.example` in `.env` e imposta:
   ```env
   APP_PORT=8080
   IMAGE_NAME=ghcr.io/<utente-minuscolo>/<repo-minuscolo>:latest
   VITE_GITHUB_REPO=<Utente>/<Repo>
   WATCHTOWER_INTERVAL=3600
   ```
   *(Se il repo è privato, imposta la visibilità del package GHCR su public oppure esegui una sola volta `docker login ghcr.io` sul mini-PC.)*
2. Avvia con il profilo `autoupdate`:
   ```bash
   docker compose --profile autoupdate up -d
   ```

Watchtower controllerà solo `atreia-forge` (via label opt-in) e lo aggiornerà automaticamente ogni ora quando su GitHub esce una nuova build; il browser mostrerà il banner per ricaricare senza perdere i profili salvati.

---

## Aggiornamento Season 2 (16 Dicembre) e Patch future

* **1-Click da GitHub:** vai su *Actions → Sync AION 2 Global Data (Shugo.GG) → Run workflow*. Il workflow esegue `npm run sync-data`, verifica i test, committa i nuovi JSON su `main` e ricostruisce automaticamente l'immagine GHCR (e Firebase quando attivo). Inoltre gira da solo ogni giovedì mattina.
* **Oppure in locale:** `npm run sync-data && git commit -am "chore(data): Season 2 sync" && git push`.

---

## Attivazione futura di Firebase (Hosting + Firestore)

1. **Firebase Hosting (auto-deploy da GitHub):** `firebase.json` e il job `firebase-hosting` in `.github/workflows/ci-cd.yml` sono già pronti (con `Cache-Control: no-store` su `/version.json`). Nelle impostazioni del repo GitHub (*Settings → Secrets and variables → Actions*) aggiungi:
   * **Variable** `FIREBASE_ENABLED` = `true`
   * **Variable** `FIREBASE_PROJECT_ID` = `<tuo-project-id>`
   * **Secret** `FIREBASE_SERVICE_ACCOUNT` = JSON della service account Firebase
2. **Firebase Firestore (sync profili cloud):** tutta la persistenza passa da `StorageAdapter` in `src/storage/StorageAdapter.ts`. Basterà aggiungere `FirestoreAdapter` e scambiarlo in `src/storage/LocalStorageAdapter.ts` senza modificare UI né motori di calcolo.

---

## Crediti dati
* **Shugo.GG** (<https://shugo.gg>) — Database ricette Global, mastery, percentuali di riuscita e dati mappa.
* **Noragiri/daeva_radar** (<https://github.com/Noragiri/daeva_radar>) — Indici coordinate raccolta, landmark/teletrasporti e tile WebP.
