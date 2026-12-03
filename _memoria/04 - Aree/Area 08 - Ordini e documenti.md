---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 08 - Ordini e documenti"
stato: "Non iniziato"
fonti_lette: "2026-12-03"
---
# Area 08 - Ordini e documenti

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 8 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Dovrà seguire un ordine dall'inizio alla spedizione. Da un ordine (un cliente, delle righe, uno stato) nascono i
documenti: la lista di prelievo (che cosa prendere e dove), la lista di imballo (che cosa c'è in ogni collo) e il
documento di spedizione per il cliente. Ogni documento ha un numero, un codice da leggere, uno stato e la sua storia.
Oggi **non esiste niente**: nessun ordine, documento, prelievo, imballo o spedizione (ticket 41, letto nel codice).

**Che cosa ha chiesto l'utente** (1° dicembre, punto D):

> «La possibilità anche di fare le documentazioni. Esempio, picking and packing list […] i documenti di spedizione
> per il cliente, eccetera. E devono avere anche una cronologia delle cose fatte.»

In più ha approvato il consiglio 4: la lista di prelievo che dice dove andare, nell'ordine più corto.
Nel navigatore lo ha descritto così: arriva una packing list, la leggo, vedo che cosa prelevare e parto.

## Fatto e verificato

Niente di fatto. Pezzi dell'app di oggi che verrebbero riusati:

- **Contatti** (clienti e fornitori), oggi legati solo ai movimenti di giacenza. Provati sul computer e con i test
  il 22/11 (M10); mai sui telefoni. Dettagli in [[Area 02 - Inventario e magazzino]].
- **PDF**: scheda del prodotto ed etichette, con QR e Code 128 disegnati in locale. Stampa e condivisione sono
  *Fatto ma mai provato sui telefoni* (sezione 27, CF-T4).
- **Posizione e scaffale** di ogni prodotto, per mettere le righe in ordine di percorso ([[Area 03 - Scaffali]]).
- **Scanner e NFC** per confermare ogni capo con una lettura ([[Area 04 - Codici etichette NFC e scanner]]).
- **Cronologia con l'autore**, per la storia dei documenti ([[Area 17 - Cronologia]]).

## Che cosa manca

Tutto *Non iniziato* (ticket 41, riga 19 di `map-4`). Il ticket è uno schema: il piano di dettaglio si scrive dopo le
risposte dell'utente.

- **DOC1 — ordine**: elenco e nuovo ordine, righe dall'Inventario o dallo Scanner, stati; la merce dell'ordine
  risulta prenotata (si lega a CLI2, [[Area 19 - Clienti e vendita]]).
- **DOC2 — lista di prelievo**: PDF e prelievo guidato, righe in ordine di posizione e scaffale, «non trovato» come
  anomalia, più ordini insieme. La lista si dà a un operatore, si divide o si passa a metà: è un compito (LAV4,
  [[Area 14 - Compiti]]).
- **DOC3 — lista di imballo**: colli, controllo alla lettura, pesi e misure, etichetta del collo, PDF. Il suono che
  sale a ogni conferma non è fatto: aspetta il modello «Packing list» (`suoni-e-notifiche.md`).
- **DOC4 — documento di spedizione**: PDF con numero, dati e logo del negozio, corriere, firma, condivisione.
- **DOC5 — archivio**: elenco con filtri, stato, storia (creato, prelevato da, imballato da, spedito), ristampa, export.
- **DOC6 — arrivi**: ordine al fornitore e documento di ricevimento.

**Da che cosa dipende**

- Prima servono le risposte dell'utente (D25) e FLU1, cioè Ricevimento e Uscita nelle automazioni: *Non iniziato*
  ([[Area 07 - Automazioni]]). DOC6 viene dopo FLU1 e il riordino (RIO).
- Chi aspetta quest'area: le automazioni pronte Prelievo, Imballo e Spedizione (PRONTE, dopo DOC2); il giro di
  prelievo del navigatore (NAV5, dopo DOC2, [[Area 09 - Navigatore del magazzino]]); gli ordini dallo shop (SHOP3,
  dopo DOC1, [[Area 21 - Blocchi futuri]]); «arrivato e mancante» all'arrivo merce (ANA4 con DOC6,
  [[Area 10 - Arrivo merce e sistemazione]]).

## Difetti noti

Nessuno scritto nelle fonti (non c'è ancora codice).

## Decisioni prese

**Dell'utente**

- 1/12: vuole picking list, packing list e documenti di spedizione, con la cronologia delle cose fatte.
- 1/12: approvato il consiglio 4 (lista di prelievo).

**Scelte dell'agente, mai riviste dall'utente**

- Nessuna riga su ordini e documenti in [[Syncro Flow - Decisioni da rivedere]].
- Proposta del ticket 41, non ancora approvata: l'ordine è l'inizio di tutto; ogni passaggio muove la merce davvero
  (prenotata, prelevata, imballata, uscita) e scrive in Cronologia chi l'ha fatto.
- Fatture, IVA, contabilità e pagamenti sono «fuori» nelle mappe 1, 2 e 4. Chi l'ha deciso: da verificare.

## Domande aperte per l'utente

- D25 — Gli ordini da dove arrivano (a mano, WhatsApp, shop, file)? Che dati vanno sui documenti (ragione sociale,
  partita IVA, logo, numerazione)? Serve il DDT con valore fiscale o basta un documento interno? Quali corrieri?

## Codice e grafo

Nessun file di quest'area. File di oggi da cui partire:

- PDF e stampa: `utils/productPdf.ts`, `utils/labelHtml.ts`, `src/lib/print.ts` (`expo-print`, `expo-sharing`).
- Contatti: `utils/contacts.ts`, `contexts/ContactsContext.tsx`.
- Grafo: `graphify explain "productPdf.ts"`, `graphify path "DetailScreen.tsx" "productPdf.ts"`,
  `graphify explain "labelHtml.ts"`.

## Ticket e fonti

- [Ticket 41](../../piani%20di%20implementazione/funzionalita/issues/41-ordini-e-documenti.md) (DOC1-DOC6)
- [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md), riga 19 e tabella di copertura (D, 4)
- [Richieste del 1° dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md), punti D, H e I.4
- [Suoni e notifiche](../../piani%20di%20implementazione/funzionalita/suoni-e-notifiche.md) (suono della packing list)

Aree collegate: [[Area 07 - Automazioni]], [[Area 09 - Navigatore del magazzino]],
[[Area 10 - Arrivo merce e sistemazione]], [[Area 14 - Compiti]], [[Area 17 - Cronologia]],
[[Area 19 - Clienti e vendita]], [[Area 21 - Blocchi futuri]]
