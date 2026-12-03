---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 10 - Arrivo merce e sistemazione"
stato: "Non iniziato"
fonti_lette: "2026-12-03"
---
# Area 10 - Arrivo merce e sistemazione

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 10 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Dovrà rendere veloce l'arrivo della merce, in due tempi. Primo: l'anagrafica dei capi arrivati, senza scriverli uno
per uno. Secondo: il giro di sistemazione, cioè l'app dice quale capo mettere per primo e su quale scaffale.
Oggi **non esiste niente di questo**: Aggiungi crea un prodotto alla volta (ticket 50).

**Che cosa ha chiesto l'utente** (1° dicembre sera, quarto messaggio; lui la chiama «solamente una piccola idea»):
arriva la merce e va fatta l'anagrafica; deve essere veloce, o basarsi su quello che c'è già (prodotti simili da
caricare direttamente). Poi con le automazioni si va a distribuire, e il navigatore calcola qual è il primo da
mettere e dove, in base al volume che ogni scaffale può contenere.

## Fatto e verificato

Niente di fatto. Pezzi dell'app di oggi che verrebbero riusati:

- **Aggiungi** col modulo del modello scelto: è il punto di partenza di «Come questo» ([[Area 01 - Campi e moduli]]).
- **Capienza degli scaffali** (fette S2 e S3 del 24/11): misure, peso e pezzi massimi, quanti capi entrano ancora,
  proposta di uno scaffale adatto quando quello scelto è pieno. Il blocco con la proposta è *Fatto ma mai provato sui
  telefoni* (l'avviso in Aggiungi sì): sezione 3 dell'elenco, [[Area 03 - Scaffali]].
- **Scanner** per i codici a barre del fornitore ([[Area 04 - Codici etichette NFC e scanner]]).
- **Etichette in PDF** per i capi creati in serie.
- **Import da CSV e da ZIP**: c'è dal 25/11, ma per l'utente l'import non funziona ([[Area 06 - Import export e backup]]):
  non contarlo come pezzo pronto.

## Che cosa manca

Tutto *Non iniziato* (ticket 50, riga 30 di `map-4`). Il ticket è uno schema, da approfondire con l'utente.

**Anagrafica veloce**

- **ANA1 — «Come questo»**: da un prodotto esistente se ne crea uno uguale e si cambia solo quello che è diverso
  (taglia, colore, prezzo, foto). L'app propone i più simili.
- **ANA2 — in serie**: «10 capi come questo» in una volta, coi codici che nascono da soli, le etichette pronte e una
  griglia veloce per le differenze.
- **ANA3 — dal documento del fornitore**: foto o file della bolla letto e trasformato in righe da confermare; codici
  a barre del fornitore letti con lo Scanner.
- **ANA4 — dentro il Ricevimento**: l'automazione di arrivo usa queste tre strade al posto di «Crea prodotto» a mano,
  e alla fine sa che cosa è arrivato e che cosa manca rispetto all'ordine.

**Sistemazione guidata**

- **SIS1 — giro di sistemazione**: per ogni capo lo scaffale dove entra davvero (prima quelli della sua categoria,
  poi i generici; capi uguali insieme); fermate nell'ordine che fa camminare meno; la lettura dello scaffale conferma
  e registra lo spostamento; se lo scaffale si è riempito, propone il successivo e ricalcola.

**Da che cosa dipende**

- **FLU1**, il Ricevimento merce nelle automazioni: *Non iniziato* ([[Area 07 - Automazioni]]). ANA4 ci vive dentro.
- **ANA3** usa l'IA sulle foto (ticket 48), che parte da uno studio mai fatto ([[Area 21 - Blocchi futuri]]).
- **ANA4** confronta con l'ordine al fornitore (DOC6, [[Area 08 - Ordini e documenti]]).
- **SIS1** viene dopo NAV3 del navigatore, che l'utente ha rimandato ([[Area 09 - Navigatore del magazzino]]).
  Proposta del ticket: senza la mappa lo stesso giro funziona come elenco ordinato per posizione e scaffale.

## Difetti noti

Nessuno scritto nelle fonti (non c'è ancora codice).

## Decisioni prese

**Dell'utente**

- 1/12 sera: anagrafica veloce partendo dai prodotti simili, poi sistemazione guidata dal navigatore secondo il volume
  degli scaffali. È un'idea da approfondire, non un progetto chiuso.

**Scelte dell'agente, mai riviste dall'utente**

- Nessuna riga sull'arrivo merce in [[Syncro Flow - Decisioni da rivedere]].
- Proposte del ticket 50, non approvate: le quattro strade ANA; l'ordine di scelta dello scaffale (categoria, poi
  generici, solo dove entra); il giro che funziona anche senza mappa.
- Le regole di capienza già nell'app (blocco quando non entra, proposta dello scaffale) sono scelte dell'agente del
  24/11: stanno in [[Area 03 - Scaffali]].

## Domande aperte per l'utente

- D35 — Quanti capi arrivano per volta, e con quale documento del fornitore? Hanno già i codici a barre?
- Nel ticket 50, senza numero: i capi che arrivano insieme sono uguali tra loro (stesso modello in più taglie) o
  tutti diversi? Che regole vuole per la sistemazione (per categoria, per stagione, i più venduti vicino all'uscita,
  i più pesanti in basso)?

## Codice e grafo

Nessun file di quest'area. File di oggi da cui partire:

- `src/screens/tabs/AddScreen.tsx` (Aggiungi), `utils/shelves.ts` (`fitsShelf`, `fitCount`, `fillLevel`,
  `proposeShelf`, `checkShelfLoad`), `components/ShelfSpace.tsx`, `utils/labelHtml.ts` (etichette).
- Grafo: `graphify affected "fitsShelf()" --depth 1`, `graphify affected "proposeShelf()" --depth 1`,
  `graphify explain "AddScreen.tsx"`.

## Ticket e fonti

- [Ticket 50](../../piani%20di%20implementazione/funzionalita/issues/50-arrivo-merce-anagrafica-e-sistemazione.md) (ANA1-ANA4, SIS1)
- [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md), riga 30
- [Richieste del 1° dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md), quarto messaggio
- [Ticket 42](../../piani%20di%20implementazione/funzionalita/issues/42-navigatore-del-magazzino.md), fondo: giro di sistemazione

Aree collegate: [[Area 01 - Campi e moduli]], [[Area 03 - Scaffali]], [[Area 07 - Automazioni]],
[[Area 08 - Ordini e documenti]], [[Area 09 - Navigatore del magazzino]], [[Area 21 - Blocchi futuri]]
