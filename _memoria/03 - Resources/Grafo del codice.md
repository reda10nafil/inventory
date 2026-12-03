---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "procedura"
title: "Grafo del codice"
fonti_lette: "2026-12-03"
---
# Grafo del codice

Il grafo è la mappa di chi usa che cosa nel codice. Sta in `graphify-out/` (tracciato in git) e si interroga dalla
radice del progetto, senza costi: è fatto solo leggendo il codice (AST), senza modelli di IA.
Panoramica dell'app: [[Syncro Flow - Panoramica]]. Note per area: [04 - Aree](../04%20-%20Aree/04%20-%20Aree.md).

## Stato (3 dicembre 2026)

- Aggiornato sul `main` del 3/12. I numeri dell'ultimo aggiornamento sono in [PROJECT.md](../../PROJECT.md).
- `syncro_flow_flutter/` è fuori dal grafo: è un altro prodotto. Lo esclude il file `.graphifyignore` nella radice.
- Copertura controllata il 3/12: tutti i file di codice di `contexts/` (15), `src/screens/` (46), `src/services/` (13,
  con `sync/` e `chat/`), `utils/` (70, con `utils/chat/` e `utils/sync/`), `components/` (36), `src/navigation/`,
  `src/db/`, `backend-auth/` e la parte Android in `android/app/src/main/java/` (13 file, con `notify/`, `sound/` e
  `teamlink/`) hanno i loro nodi.
- Nel grafo ci sono anche i titoli dei documenti: `piani di implementazione/` (mappe, ticket, cronologia) e questo
  vault. Per questo una domanda a parole libere pesca spesso un titolo di un piano invece del codice.

## Come interrogarlo

Usare **nomi di file o di simboli**, non frasi. Comandi provati il 3/12:

```powershell
graphify explain "teamSync.ts"
```

Dice che cos'è un nodo e a che cosa è collegato (chi lo importa, che cosa importa, che cosa contiene). Funziona con il
nome del file (`InventoryContext.tsx`, `csvImport.ts`, `TimelineScreen.tsx`, `ChatHeads.kt`) o di una classe o
funzione di primo livello (`ChatEngine`, `useInventory()`).

```powershell
graphify path "TeamScreen.tsx" "ChatEngine"
```

Trova la strada più corta tra due nodi. Risposta del 3/12: `TeamScreen.tsx → ChatContext.tsx → ChatEngine`.
Se dice «No directed path», riprovare con `--undirected`.

```powershell
graphify affected "useInventory()" --depth 1
```

Elenca chi si rompe se cambio quel simbolo. Utile prima di toccare un contesto o una funzione di `utils/`.

```powershell
graphify query "teamSync hub replica lanes" --budget 1500
```

Parte da più nomi insieme e allarga ai vicini. Con nomi di codice risponde bene (trova `utils/sync/lanes.ts`,
`src/services/sync/teamSync.ts`, `utils/sync/replica.ts`, `src/services/sync/hub.ts`). Alzare `--budget` se la risposta
esce tagliata.

```powershell
graphify god-nodes --top 15
```

I nodi più collegati. Tra i primi del codice: `useTheme()`, `useInventory()`, `PeerId`, `ChatEngine`, `makeStyles()`.

## Limiti da sapere

- **Frasi in italiano**: «come passa una modifica agli altri telefoni» ha restituito titoli dei piani e script di
  prova, non `src/services/sync/`. Prima trovare i nomi dei file nella nota dell'area, poi chiedere al grafo.
- **Funzioni dentro un componente o un contesto** non sono nodi: `addTimelineEvent` (dentro `InventoryContext.tsx`) non
  si trova. Chiedere il file e poi leggere il codice.
- **Cartelle residue**: `app/` (vecchio expo-router) e `template/` sono ancora nel grafo. `affected` le elenca insieme
  al codice vivo, che è in `src/`, `contexts/`, `components/`, `utils/`, `android/`.
- **File letti in parte**: `android/…/notify/ChatHeads.kt` ha un errore di lettura alla riga 47 (16 simboli estratti);
  `android/app/build.gradle` e `android/settings.gradle` non danno simboli.
- **SQL assente**: i 3 file `.sql` di `backend-auth/supabase/` non entrano nel grafo (manca il lettore SQL di graphify).
  La struttura del cloud va letta nei file.
- I nomi delle comunità sono quelli automatici (il nodo più collegato). `graphify label` li rinomina con un modello di
  IA: non lanciarlo senza il sì dell'utente.

## Tenerlo aggiornato

Dopo ogni modifica al codice, dalla radice:

```powershell
graphify update .
```

Se il codice tolto è più di quello aggiunto, il comando si rifiuta di scrivere un grafo più piccolo: aggiungere
`--force`. `graphify-out/cache/` e le copie datate `graphify-out/2026-*/` sono ignorate da git.

Fonti: [AGENTS.md](../../AGENTS.md) (regole di graphify), [CLAUDE.md](../../CLAUDE.md), prove fatte il 3/12 su questo
worktree.

[Indice del vault](../VAULT-INDEX.md)
