---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 17 - Cronologia"
stato: "In uso, con un difetto noto: il nome di chi ha fatto la cosa non si vede"
fonti_lette: "2026-12-03"
---
# Area 17 - Cronologia

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 17 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

È la scheda «Cronologia» della barra in basso: l'elenco di tutto quello che è successo ai prodotti dello spazio
(creato, spostato, modificato, venduto, scansionato, foto aggiunta, eliminato, ripristinato, movimento di giacenza).
Ogni riga dice che cosa, chi e quando. Si filtra per tipo di evento e per periodo (oggi, settimana, mese).
La Scheda di un prodotto mostra solo i suoi eventi. Con la rete del team la Cronologia è la stessa su tutti i telefoni.

## Aggiornamento del 3 dicembre, pomeriggio (`claude/admiring-murdock-622b10`)

- «Il nome non si vede»: la lista lo mostrava già (anche sul Poco); mancava nella «Cronologia dettagliata» della Scheda e nel PDF. *Fatto*, provato sul web. Avatar con la foto in ogni riga; gli eventi nuovi portano l'id di chat (`author.peer`).
- **Prova sul Poco (3/12, APK `23a34e1`)**: foto e nome in ogni riga della Cronologia. La «Cronologia dettagliata» della Scheda è provata solo sul web, il PDF non è stato aperto.

## Fatto e verificato

**Provato sui telefoni**

- Cronologia uguale su S25 Ultra, Poco X3 Pro e computer (58 eventi, 28 prodotti), voci nuove in alto anche nella
  Scheda — 2/12, APK `SyncroFlow-2dic-t-rete.apk` (`6820439`) — `rete-resoconto.md`.
- Corretto lo stesso giorno: sull'S25 le voci nuove finivano in fondo, perché il vecchio cloud dell'inventario
  riscriveva l'elenco intero (`13d8bc3`, `c51a391`) — `rete-resoconto.md`.

**Provato solo sul computer (app web)**

- Ogni modifica lascia una riga per campo cambiato, con i numeri all'italiana («Peso: 2,1 → 2,5»); un salvataggio
  senza cambi non scrive nulla — 22/11, fetta C10, prove `a1-mod-*` e `a1-inv-cartelle` — CRONOLOGIA «C10».
- Autore in ogni evento nuovo: «Mario · Banco 1 · 24 nov 2026, 10:42»; senza nomi «Questo telefono»; eventi di prima
  «—» — 24/11, fetta ACC1, prove `acc1-autore` e `acc1-storage-rotto`, collaudo CF-H4 — CRONOLOGIA «ACC1».
  **Sui telefoni l'autore non ha una prova scritta.**
- Nome del fornitore o del cliente in fondo ai movimenti («· Fornitore Rossi») — 22/11, fetta M10 — CRONOLOGIA «M10».
- Ultima riga sopra la barra in basso — 2/12, browser 375×812 — `invito-e-collegamento.md`.

**Solo test automatici**: `__tests__/productChanges.test.ts`, `profile.test.ts`, `productCsv.test.ts`.

## Che cosa manca

- **CRO1 — il nome c'è sempre** (ticket 39, dopo OP1 del ticket 35): riprodurre il difetto e correggere la causa
  vera; avatar e nome in ogni riga; nessun evento nuovo senza autore; eventi vecchi con «autore non registrato»;
  autore anche nella cronologia della Scheda e nel PDF. *Non iniziato*, tranne il difetto qui sotto.
  L'avatar oggi c'è solo in Chat e Team (sezione 13, *Fatto in parte*): vedi [[Area 13 - Team operatori e profilo]].
- **Nomi di categoria e posizione al posto dei codici interni** (ticket 33): le righe «modificato» scrivono l'id
  della categoria («pellicce»), non il nome. *Non iniziato*.
- **CRO2 — cronologia più completa**: filtri per operatore, prodotto, posizione e date libere; filtri per eliminati,
  ripristinati, scansionati; ricerca; riepilogo in testa («Oggi: 12 spostamenti…»); tracce nuove (automazioni,
  documenti, operatori aggiunti o tolti, import ed export, impostazioni, eliminazione definitiva). *Non iniziato*.
- **CRO3 — export**: CSV e PDF di quello che i filtri mostrano, quindi anche un operatore solo; «Attività per
  operatore»; colonna dell'operatore nel CSV dei movimenti (oggi non c'è); chi può esportare secondo il ruolo.
  *Non iniziato*. Oggi si esporta solo il CSV dei movimenti di giacenza; il PDF della Scheda ha gli ultimi 10 eventi.
- **Riga unica di filtri con «Periodo»** (UX1-6, sezione 26): *Non iniziato*. Vedi [[Area 26 - Interfaccia]].
- Altre aree che scriveranno qui: esecuzioni delle automazioni (RUN2, [[Area 07 - Automazioni]]), storia dei
  documenti (DOC5, [[Area 08 - Ordini e documenti]]), «Annulla» sull'ultima riga (VEL2, [[Area 21 - Blocchi futuri]]).

## Difetti noti

1. **Operatore assente: il nome di chi ha fatto la cosa non si vede** (CRO1, ticket 39). *Difetto noto*: il nome è nel
   codice dal 24/11, l'utente il 1/12 dice che non lo vede. L'incarico di questa nota lo mette tra i difetti urgenti
   scelti dall'utente. **Va riprodotto sul telefono guardando un evento di oggi**, non riscritto da zero (`map-4`).
   Le cinque ipotesi del ticket 39:
   1. eventi di prima del 24/11: non hanno autore e mostrano «—»;
   2. profilo senza nome: l'evento mostra «Questo telefono», anche se viene da un altro telefono;
   3. profilo non ancora caricato quando nasce l'evento: nessun autore;
   4. il nome è poco visibile nella riga (oggi sta nella stessa riga della data);
   5. eventi arrivati dal cloud tengono l'autore che avevano, anche vuoto (dal 2/12 arrivano anche dalla rete del team).
2. **Dati di prova rimasti nella Cronologia vera**: tre voci «Note aggiornate» su LOG-2026-004 (prove del 2/12).
   Pulizia: *Non iniziato* (sezione 28): vedi [[Area 27 - Prove collaudo e pulizia]].

## Decisioni prese

**Dell'utente**

- 24/11 (secondo messaggio): nella Cronologia si deve leggere chi ha fatto che cosa e quando.
- 1/12 (punto F): deve riportare il nome di chi ha fatto che cosa; deve essere esportabile, anche per operatore;
  «la cronologia è da fare più correttamente».

**Scelte dell'agente, mai riviste dall'utente** (le più importanti; tutte in [[Syncro Flow - Decisioni da rivedere]])

- L'autore è un'istantanea: rinominare il profilo non cambia gli eventi di prima; nessuna migrazione (ACC1, 24/11).
- L'autore è dichiarato, non verificato: senza account chiunque può scrivere un nome in Accesso (ACC1, 24/11).
- Il CSV dei movimenti contiene solo gli eventi di giacenza: vendite e spostamenti dei pezzi unici no (M08, 22/11).
- Un articolo contato uguale alla giacenza non lascia traccia (M07, 22/11).
- Il nome del contatto si vede a schermo e nel CSV, non nel PDF della Scheda né nei testi condivisi (M10, 22/11).
- Le righe vecchie restano col testo di allora: la Cronologia salva testo, non si riscrive (C1, 22/11).

## Domande aperte per l'utente

- D27 — Gli operatori vedono la cronologia di tutti o solo la propria? (Proposta del ticket 39: tutti la vedono,
  esporta solo il titolare.)

## Codice e grafo

- Schermata: `src/screens/tabs/TimelineScreen.tsx` (filtri per tipo e periodo; l'autore è scritto con `authorText`).
- Dati: `contexts/InventoryContext.tsx` (`addTimelineEvent` mette l'autore e manda la voce al team),
  `types/index.ts` (`TimelineEvent`, `EventAuthor`).
- Autore: `contexts/ProfileContext.tsx` (`useEventAuthor`), `utils/profile.ts` (`authorText`).
- Testi ed export: `utils/productChanges.ts` (`describeChanges`), `utils/productCsv.ts` (`MOVEMENT_CSV_HEADER`,
  `movementCsvRows`), `utils/productPdf.ts`; cronologia della Scheda in `src/screens/product/DetailScreen.tsx`.
- Residui, non vivi: `app/(tabs)/timeline.tsx`; `src/db/models/TimelineEvent.ts` non è su questo percorso (ACC1).
- Grafo: `graphify explain "TimelineScreen.tsx"`, `graphify path "TimelineScreen.tsx" "authorText()"`,
  `graphify explain "describeChanges()"`, `graphify affected "movementCsvRows()" --depth 1`.
  (`addTimelineEvent()` non è un nodo del grafo: cercare `InventoryContext.tsx`.)

## Ticket e fonti

- [Ticket 39](../../piani%20di%20implementazione/funzionalita/issues/39-cronologia-autore-ed-export.md) (CRO1-CRO3)
- [Ticket 33](../../piani%20di%20implementazione/funzionalita/issues/33-categorie-semplici.md) (nomi al posto dei codici)
- [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md), righe 3 e 15; correzione 2 nelle note
- [Richieste del 1° dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md), punto F
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voci «C10» (22/11), «M10» (22/11 sera), «ACC1» (24/11)
- [rete-resoconto](../../piani%20di%20implementazione/funzionalita/rete-resoconto.md) (prova del 2/12 sui telefoni)

Aree collegate: [[Area 02 - Inventario e magazzino]], [[Area 13 - Team operatori e profilo]],
[[Area 15 - Rete e telefoni]], [[Area 06 - Import export e backup]], [[Area 26 - Interfaccia]]
