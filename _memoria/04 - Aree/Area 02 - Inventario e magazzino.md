---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 02 - Inventario e magazzino"
stato: "In uso; provato quasi solo sul computer, scelte del magazzino da rivedere con l'utente"
fonti_lette: "2026-12-03"
---
# Area 02 - Inventario e magazzino

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 2 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Tiene l'inventario di qualsiasi prodotto, non solo pellicce. Un prodotto è un **pezzo unico** (un capo, una posizione,
disponibile o venduto) oppure un **articolo a quantità** (giacenza per posizione, unità di misura, scorta minima).
Ogni carico, scarico, trasferimento e rettifica resta in Cronologia con la causale. Ci sono la Conta di magazzino,
l'avviso sotto la scorta minima, fornitori e clienti, le categorie con sottocategorie, i report di giacenze e movimenti.

## Fatto e verificato

**Provato sui telefoni**: per movimenti, Conta, scorta minima, contatti e categorie non c'è nessuna prova scritta.
Ci sono solo due prove vicine:
- 30/11, telefono non precisato nella fonte: Scheda con i riquadri Categoria, Tipo di pelle e Scaffale, senza la
  sezione Giacenza per il pezzo unico (consegna 1h, `174d7e2`).
- 2/12, S25, Poco e computer: prodotti, Cronologia e impostazioni passano da un telefono all'altro con la rete del
  team (`PROJECT.md`). Il resoconto mette tra le cose che passano anche posizioni, contatti e categorie, senza una
  prova fatta apposta. Dettagli in [[Area 15 - Rete e telefoni]].

**Provato solo sul computer** (app web, 22-24/11, uno script per fetta in `funzionalita/prova/`):
- Prova di tutte le funzioni (22/11) e correzioni C01-C15: numeri in formato italiano, Modifica che salva i dati
  giusti, niente vendite doppie né dal cestino, niente prodotti orfani, ricerca, Cronologia con tutte le modifiche.
- M03: articoli a quantità (8 scenari). M02, la logica della giacenza, ha solo i test.
- M04: «Movimenta» nella Scheda e filtro Movimenti (6 scenari). M09: Carico e Scarico dall'Azione rapida (4 scenari).
- M06: scorta minima e avviso (4). M07: Conta di magazzino (4). M08: giacenza nel CSV, report giacenze e movimenti
  (4). M10: fornitori e clienti (7 scenari).
- M01 (categorie modificabili) è superato da C1: categorie = cartelle con sottocategorie, «Tipo di pelle» campo
  facoltativo (6 scenari). CAT1 (24/11): albero, «+ Sottocategoria» sulla riga, «Sposta ed elimina» (12 scenari).

**Solo test automatici**: `stock.test.ts`, `inventoryOps.test.ts`, `categories.test.ts`, `contacts.test.ts`.

**Scritto come «non verificato» nelle fonti**: su Android la finestra Movimenta lunga (prezzo, contatti, scaffali),
la tastiera sui moduli, il tasto Indietro nella Conta e nella scheda del contatto, l'albero delle categorie col dito.

## Che cosa manca

- **Vendita e contatti (resto di M10, FLU1).** *Non iniziato*: vendita con il cliente da Vendita flash, Azione rapida
  e automazioni (oggi la vendita veloce non dice a chi); telefono ed email dei contatti toccabili; nascondere un
  contatto. *Fatto ma mai provato sui telefoni*: le verifiche dei contatti (Movimenta lunga, tastiera, Indietro).
- **Riordino (ticket 05, RIO).** *Non iniziato*: «Da riordinare» con i prodotti sotto scorta e il tasto «Ricevi».
- **Conta (ticket 06).** *Non iniziato*: aggiungere articoli trovati dove non erano attesi; confronto con la giacenza
  vista all'apertura. Conta col lettore e scaffali nella Conta sono in [[Area 07 - Automazioni]] (CON).
- **Più telefoni e cloud.** *Fatto in parte*: l'inventario è uguale su più telefoni con la rete del team; col cloud
  dell'account Google manca la prova su due telefoni (ticket 10, NET0). *Stato da verificare*: contatti e scaffali nel
  cloud dell'account (L2); nella rete del team passano.
- **Scelte del magazzino (M01-M10).** *Stato da verificare*: prese senza l'utente, da rivedere con lui.
- Non ancora specificati nelle mappe: lotti e scadenze, valore di magazzino, magazzini con posizioni annidate.

## Difetti noti

Nessun «Difetto noto» nella sezione 2 dell'elenco. Annotato nel ticket 33, non come difetto: la Cronologia scrive
l'id della categoria («pellicce») e non il nome quando un prodotto cambia categoria.

## Decisioni prese

**Dell'utente**
- 22/11 sera: l'app deve servire «come gestionale per l'inventario e logistica […] su qualsiasi tipo di prodotto».
- 22/11 sera (ticket 19): le cartelle sono le categorie, con sottocategorie; «Tipo di pelle» è un campo facoltativo.
- 24/11: «Le categorie non è stata fatta come ho richiesto»: da qui CAT1. La forma (albero, «Dove sta», «Sposta ed
  elimina») l'ha decisa l'orchestratore.
- «31/11» (data scritta così nella fonte): via «Giacenza / pezzo unico» dalla Scheda; supera la scelta M04.

**Scelte dell'agente, mai riviste dall'utente** (ticket 01-07 e 09; vedi [[Syncro Flow - Decisioni da rivedere]])
- Un pezzo unico diventa articolo a quantità al primo movimento e non torna indietro (ticket 01, M02).
- «Venduto» vale solo per i pezzi unici; per gli articoli a quantità la vendita è uno scarico (ticket 03).
- I movimenti sono eventi `stock` della Cronologia, non un registro a parte (ticket 02).
- Scorta minima come avviso nell'app, senza un filtro «Da riordinare» (ticket 05, M06).
- Conta: la quantità contata è assoluta e vale alla conferma; gli articoli non attesi non si aggiungono (M07).
- Contatti solo sul dispositivo, fuori dalla copia cloud; un contatto usato non si elimina (M10).
- CAT1: «Pellicce» resta la categoria di partenza di ogni spazio nuovo, in attesa della risposta.

## Domande aperte per l'utente

- D7 — Uno spazio nuovo deve partire con la categoria «Pellicce» già creata? (ticket 33)

## Codice e grafo

- Contesti: `contexts/InventoryContext.tsx`, `ContactsContext.tsx`, `LocationsContext.tsx`, `FurTypesContext.tsx`.
- Schermate: `src/screens/tabs/HomeScreen.tsx`, `AddScreen.tsx`; `src/screens/product/DetailScreen.tsx`,
  `EditScreen.tsx`; `src/screens/automations/CountScreen.tsx`, `AuditScreen.tsx`; `src/screens/settings/`
  `ContactsScreen.tsx`, `FoldersScreen.tsx` (Categorie), `LocationsScreen.tsx`; `components/MovementSheet.tsx`.
- Logica: `utils/stock.ts` (`stockOf`, `isAt`, `qtyAt`, `applyMovement`), `utils/inventoryOps.ts`,
  `utils/categories.ts`, `utils/contacts.ts`, `utils/inventoryFilter.ts`; nella rete `utils/sync/stockMerge.ts`.
- Grafo: `graphify explain "stock.ts"`; `graphify affected "applyMovement()" --depth 1`;
  `graphify path "CountScreen.tsx" "inventoryOps.ts"`.

## Ticket e fonti

- Ticket [01](../../piani%20di%20implementazione/funzionalita/issues/01-modello-quantita.md) ·
  [02](../../piani%20di%20implementazione/funzionalita/issues/02-movimenti.md) ·
  [03](../../piani%20di%20implementazione/funzionalita/issues/03-venduto-esaurito.md) ·
  [04](../../piani%20di%20implementazione/funzionalita/issues/04-categorie.md) ·
  [05](../../piani%20di%20implementazione/funzionalita/issues/05-scorta-minima.md) ·
  [06](../../piani%20di%20implementazione/funzionalita/issues/06-conta-fisica.md) ·
  [07](../../piani%20di%20implementazione/funzionalita/issues/07-contatti.md) ·
  [09](../../piani%20di%20implementazione/funzionalita/issues/09-report-csv.md) ·
  [19](../../piani%20di%20implementazione/funzionalita/issues/19-cartelle-categorie.md) ·
  [33](../../piani%20di%20implementazione/funzionalita/issues/33-categorie-semplici.md)
- [map](../../piani%20di%20implementazione/funzionalita/map.md) (ticket 01-10) e
  [map-2](../../piani%20di%20implementazione/funzionalita/map-2.md) (fette M10, C1)
- [prova-funzioni](../../piani%20di%20implementazione/funzionalita/prova-funzioni.md) (prova del 22/11 e correzioni)
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voci «Fase B, C01»…«C15», «M01»…«M10» (22/11),
  «C1» (22/11 sera), «CAT1» (24/11)
- [Richieste del 30/11](../../piani%20di%20implementazione/funzionalita/richieste-utente-30-novembre.md), consegna 1h
- [rete-resoconto](../../piani%20di%20implementazione/funzionalita/rete-resoconto.md), «Cosa passa»

Aree collegate: [[Area 01 - Campi e moduli]], [[Area 03 - Scaffali]], [[Area 06 - Import export e backup]],
[[Area 07 - Automazioni]], [[Area 15 - Rete e telefoni]], [[Area 17 - Cronologia]], [[Area 19 - Clienti e vendita]]
