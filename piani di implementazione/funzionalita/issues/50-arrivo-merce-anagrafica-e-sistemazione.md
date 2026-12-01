# Arrivo merce: anagrafica veloce e sistemazione guidata

Tipo: grilling + proposta. Stato: **aperto, schema** (1° dicembre 2026, sera). L'utente la chiama «solamente una
piccola idea»: da approfondire con lui prima del piano di dettaglio. Mappa: [`../map-4.md`](../map-4.md). Richieste:
[`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md), quarto messaggio. Si appoggia a FLU1
(Ricevimento, ticket 29 e 40), al ticket 48 (compilazione dalla foto), al ticket 42 (navigatore) e alla capienza degli
scaffali (ticket 14 e 15, già fatti).

## Richiesta dell'utente (riassunta)

Arriva la merce e bisogna farne l'anagrafica. Deve essere **veloce**, oppure basarsi **su quello che c'è già**: se ci
sono prodotti simili, caricarli direttamente. Poi, con le automazioni, la merce si va a **distribuire** e il
navigatore calcola **qual è il primo da mettere e dove**, tenendo conto del **volume che ogni scaffale può contenere**.

## Che cosa c'è adesso

- Aggiungi crea un prodotto alla volta, col modulo del modello scelto. Import da CSV e da ZIP (25/11).
- Gli scaffali sanno già quanto contengono: misure, peso e pezzi massimi, `fitsShelf`, `fitCount`, `fillLevel`, con la
  proposta di uno scaffale adatto quando quello scelto è pieno (S2 e S3, 24/11).
- Il Ricevimento merce (FLU1) è scritto nel ticket 29 e non è ancora fatto.

## Proposta, in due tempi

**1. Anagrafica veloce (fette ANA)**

- **ANA1 — «Come questo»**: da un prodotto esistente se ne crea uno uguale e si cambia solo quello che è diverso
  (taglia, colore, prezzo, foto). L'app propone i più simili mentre si scrive o dopo la prima foto.
- **ANA2 — in serie**: «10 capi come questo» in una volta, coi codici che nascono da soli e le etichette pronte da
  stampare; una griglia veloce per le differenze (taglie, colori).
- **ANA3 — dal documento del fornitore**: foto o file della bolla o della packing list del fornitore, letto e
  trasformato in righe da confermare (con l'IA del ticket 48); codici a barre del fornitore letti con lo Scanner.
- **ANA4 — dentro il Ricevimento**: l'automazione di arrivo (FLU1) usa queste tre strade al posto di «Crea prodotto»
  a mano, e alla fine sa che cosa è arrivato e che cosa manca rispetto all'ordine (ticket 41, DOC6).

**2. Sistemazione guidata (fetta SIS1, dopo NAV3 del ticket 42)**

Finita l'anagrafica, l'app prepara il **giro di sistemazione**:

1. per ogni capo sceglie lo scaffale: prima quelli della sua categoria, poi i generici, solo dove **entra davvero**
   (misure, peso, pezzi, volume rimasto), tenendo insieme i capi uguali;
2. mette le fermate nell'ordine che fa camminare meno, partendo dal punto d'arrivo della merce;
3. guida con il navigatore: «Porta questi 3 a Rex, ripiano 2»; la lettura dello scaffale conferma e registra lo
   spostamento;
4. se lo scaffale nel frattempo si è riempito, propone il successivo e ricalcola.

Senza la mappa (prima del navigatore) lo stesso giro funziona come elenco ordinato per posizione e scaffale.

## Verifica

Jest: scelta dello scaffale (categoria, capienza, volume, capi uguali insieme), ordine delle fermate, scaffale che si
riempie a metà giro. Sul telefono: un arrivo vero di una decina di capi, dall'anagrafica all'ultimo scaffale.

## Da confermare con l'utente

- Come arriva di solito la merce: quanti capi per volta, con quale documento del fornitore, già con codici a barre?
- I capi che arrivano insieme sono di solito **uguali tra loro** (stesso modello in più taglie) o tutti diversi?
- Regole sue per la sistemazione: per categoria, per stagione, i più venduti vicino all'uscita, i più pesanti in basso.
