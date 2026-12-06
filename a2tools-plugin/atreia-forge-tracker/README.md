# Atreia Forge Crafting Tracker (Plugin per A2Tools DPS Meter)

Plugin companion ufficiale per **Atreia Forge** (AION 2 Global) che collega il tuo calcolatore di crafting in tempo reale al client di gioco tramite le API sicure di **A2Tools DPS Meter** (v2.1.12+, 100% sandboxed, zero richieste di rete, zero modifiche al client).

## Cosa fa
* **Legge Borsa, Magazzino PG e Server Storage** (`events:inventory`) e mostra subito cosa possiedi già.
* **3 Modalità di Tracking:**
  * **Bag + Storage:** conta tutto (`bag + warehouse + server`).
  * **Solo Bag:** ignora magazzino e Server Storage.
  * **Ex-Novo (0):** ignora l'inventario preesistente e conta **solo** ciò che raccogli (gather) e droppi dai mob in questa sessione!
* **Tracking Live Gathering & Drop in Abisso (`events:loot`):** conta automaticamente sia i nodi raccolti (inclusi i proc *Fine / Pure / Radiant / Fresh*) sia i drop dai mob (es. *Soft Balaur Meat*, *Wrathful Mind*, *Balaur's Essence*) e ti invia una **notifica** quando raggiungi la quota di un materiale e quando sei **pronto a craftare tutto**.
* **Widget HUD Overlay:** finestra compatta trascinabile e bloccabile (*click-through*) sopra il gioco con le barre di avanzamento.
* **Sync Inverso verso il Sito (`AFI1:...`):** 1 click su *Copy Inventory (AFI1)* per compilare automaticamente tutta la colonna **"In Borsa"** su Atreia Forge e aggiornare subito la mappa di gathering.

## Come installarlo in A2Tools DPS Meter (Developer Mode)
1. Copia la cartella `a2tools-plugin/atreia-forge-tracker` sul tuo PC da gaming (o prendila dal repo GitHub `Gorion91/atreia-forge`).
2. Apri **A2Tools DPS Meter** (versione **2.1.12** o superiore).
3. Vai su **Settings → Plugins** e attiva **Plugin developer mode**.
4. Clicca **Load plugin folder…** e seleziona la cartella `atreia-forge-tracker`.
5. Apri il pannello del plugin, clicca **HUD** se vuoi l'overlay sopra il gioco, e incolla il codice **`AFT1:...`** generato da Atreia Forge!
