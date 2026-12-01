# Ordini e documenti: picking list, packing list, documenti di spedizione

Tipo: grilling + proposta. Stato: **aperto, schema** (1° dicembre 2026): servono le risposte dell'utente prima del piano
di dettaglio. Mappa: [`../map-4.md`](../map-4.md). Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md),
punto D e consiglio 4 (lista di prelievo). Toglie dalla nebbia di `map.md` «ordini e documenti di trasporto».

## Richiesta dell'utente

> «La possibilità anche di fare le documentazioni. Esempio, picking and packing list, o fare il documento del picking
> list, eccetera, i documenti di spedizione per il cliente, eccetera. E devono avere anche una cronologia delle cose
> fatte.»

## Che cosa c'è adesso (letto nel codice il 1/12)

- **Nessun** ordine, documento, prelievo, imballo o spedizione.
- Ci sono i **contatti** (clienti e fornitori: `utils/contacts.ts`, `contexts/ContactsContext.tsx`), legati solo ai
  movimenti di giacenza.
- L'app sa già fare **PDF**: scheda del prodotto ed etichette, con QR e Code 128 disegnati in locale
  (`utils/productPdf.ts`, `utils/labelHtml.ts`, `src/lib/print.ts` con `expo-print` ed `expo-sharing`).

## Proposta

Un **ordine** è l'inizio di tutto: un cliente, delle righe (prodotto e quantità), uno stato. Dall'ordine nascono, uno
dopo l'altro, i documenti; ognuno ha un numero, un codice da scansionare, uno stato e la sua storia.

| Documento | A che cosa serve | Come si usa |
| --- | --- | --- |
| Ordine | Che cosa vuole il cliente | Si scrive nell'app o si sceglie dall'Inventario; più avanti arriva dallo shop (ticket 49) |
| Picking list (prelievo) | Che cosa prendere e **dove** | Righe in ordine di percorso; ogni capo si conferma con una lettura; da qui parte il Navigatore (ticket 42) |
| Packing list (imballo) | Che cosa c'è in ogni collo | Si rilegge ogni capo mentre entra nel collo; pesi e misure; etichetta del collo |
| Documento di spedizione | Carta che accompagna la merce | PDF con i dati del negozio, del cliente, i colli, il corriere |

Ogni passaggio muove la merce davvero (prenotata, prelevata, imballata, uscita) e scrive in Cronologia chi l'ha fatto.

## Fette

- **DOC1 — ordine**: elenco, nuovo ordine, righe dall'Inventario o dallo Scanner, stati, la merce dell'ordine risulta
  **prenotata** (legato al ticket 45).
- **DOC2 — picking list**: PDF e schermata di prelievo guidata (automazione «Prelievo» del ticket 40), righe ordinate
  per posizione e scaffale, «non trovato» come anomalia, prelievo di più ordini insieme. Una lista si dà a un
  operatore, si divide tra due e si passa a metà a un collega: è un **compito** (ticket
  [`53`](53-compiti-assegnati-e-passati.md), fetta LAV4; richiesta della sera del 1/12).
- **DOC3 — packing list**: colli, controllo alla lettura, etichetta del collo, PDF.
- **DOC4 — documento di spedizione**: PDF con numerazione, dati del negozio e logo, corriere, firma; condivisione.
- **DOC5 — archivio dei documenti**: elenco con filtri, stato, **storia** di ogni documento (creato, prelevato da,
  imballato da, spedito), ristampa, export.
- **DOC6 — arrivi**: ordine al fornitore e documento di ricevimento (dopo FLU1 e RIO).

## Verifica

Jest per stati e quantità (un capo non si preleva due volte, ordine parziale, annullo che libera la merce); prova web
dell'intero giro; sul telefono un ordine vero dall'inizio alla stampa.

## Da confermare con l'utente (prima di DOC1)

- Gli ordini **da dove arrivano**: scritti a mano nell'app, da WhatsApp, dallo shop online, da un file.
- I dati che devono stare sui documenti: ragione sociale, partita IVA, indirizzo, logo, numerazione.
- Il **documento di trasporto** con valore fiscale (DDT) serve davvero, o basta un documento interno di
  accompagnamento. Fatture, IVA e pagamenti restano fuori (deciso in `map-2.md`).
- Si spedisce con corrieri? Quali.
