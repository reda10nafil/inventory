---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 07 - Automazioni"
stato: "Fatto in parte: 5 automazioni pronte e 6 passi corretti il 23/11; flussi nuovi ed esecuzione che spiega non iniziati"
fonti_lette: "2026-12-03"
---
# Area 07 - Automazioni

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 7 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Le automazioni fanno fare in fila un lavoro ripetuto: si legge un codice dopo l'altro e l'app esegue. Ce ne sono 5
pronte, ognuna con la sua schermata: Spostamento rapido, Vendita flash, Audit di una posizione, Conta di magazzino,
Tagging di massa. In più l'utente costruisce le sue con 6 passi: Scansiona Prodotto, Scansiona Posizione, Sposta
Prodotto, Segna Venduto, Aggiungi Tag, Imposta Campo. La schermata «Mappa del flusso» mostra i passi e un QR d'avvio.

## Fatto e verificato

**Provato sui telefoni**

- Solo il lettore, 30/11 (APK `fdf6367`), telefono dell'utente, modello non scritto nella fonte: in Spostamento
  rapido › Scansiona Posizione ci sono i due pulsanti Fotocamera | NFC, con l'NFC in ascolto. Fonte: richieste del
  30/11, «Scanner, 30/11».
- Nessuna fonte racconta un giro intero di un'automazione fatto su un telefono.

**Provato solo sul computer (app web)**, con la lettura simulata o «Scrivi il codice»

- Prova di tutte le funzioni (22/11, `prova-funzioni.md`, gruppo A3): le automazioni funzionano nel caso semplice.
- Esecuzione corretta (ESE, 23/11): prezzo con la virgola, note in fila, rifiuti detti senza contare l'azione,
  cestino, posizione eliminata, flusso controllato al salvataggio, frecce e modifica dei passi, «Imposta Campo» sui
  campi personalizzati, Audit con tutte le posizioni. Prova `ese-automazioni.cjs` (13 scenari), collaudo CF-F7, CF-E3.
- Lettore unico nelle 5 automazioni (COD, 23/11): link GS1, SKU in minuscolo, codice di uno scaffale, «Scrivi il
  codice». Prova `cod-lettore.cjs`.
- Capienza e blocco nello Spostamento rapido e nell'esecuzione (S3, 24/11, `s3-avvisi.cjs`): vedi [[Area 03 - Scaffali]].
- Conta col tasto Indietro che torna di un passo e chiede prima di uscire (IND, 23/11, `ind-indietro.cjs`).

**Solo test automatici**: `automationRun.test.ts` (`runStep`, prezzi, rifiuti, `flowErrors`).

## Che cosa manca

- **Esecuzione che spiega** (RUN1, ticket 40): prototipo da far vedere prima — *Non iniziato*; «che cosa devo fare
  adesso» — *Fatto in parte* (oggi «Passo N di M» e i prossimi tre); «che cosa ho appena fatto», contatore del giro,
  errori col rimedio, pausa e ripresa, riepilogo finale — *Non iniziato*.
- **Storia delle esecuzioni e ripresa di un'esecuzione interrotta** (RUN2) — *Non iniziato*: oggi un'esecuzione
  lasciata a metà si perde.
- **Flussi nuovi** (ticket 29) — *Non iniziato*: ricevimento dal fornitore, uscita a un cliente, trasferimento con
  quantità (oggi sposta tutta la giacenza) (FLU1); conta col lettore e «Posizioni da verificare» (CON); passi Carico,
  Scarico, Trasferimento, «Chiedi conferma» (FLU2); riordino sotto scorta (RIO); reso (RES).
- **Dieci passi in più** (PASSI+) e **sette automazioni pronte** (PRONTE: Prelievo, Imballo, Spedizione, Rientro da
  visione, Riassortimento della vetrina, Inventario a rotazione, Controllo qualità) — *Non iniziato*. Con PASSI+ va
  anche «scaffale pieno → l'automazione sceglie un altro scaffale» (richiesta del 30/11).
- **«I passi non funzionano più»** (detto dall'utente il 30/11) — *Stato da verificare*: dopo sono stati corretti
  solo i lettori.
- **La fotocamera nelle automazioni non segna «scansionato»** — *Non iniziato* (P26).
- **Voci «Prossimamente»** — *Non iniziato*, aspetta la risposta a D5 (VOCI).
- **Controllo dei vecchi difetti uno per uno** — *Fatto in parte*: corretti il 23/11, manca il controllo voce per voce.
- **Automazioni mandate a un collega** — *Fatto in parte*: l'elenco passa a tutto il team; manca l'invio a una
  persona con «Aggiungi alle mie» o «Avvia», e chi le può cambiare secondo il ruolo (RIC2, RIC3).
- **QR di un'automazione letto su un altro telefono** — *Stato da verificare* (CT16).
- **Schema a nodi con condizioni e rami** — *Non iniziato*, forma da decidere (NODI).
- In altre sezioni dell'elenco: «Imposta campo» salva il nome del campo e non gestisce scelte multiple e date
  (sezione 1, *Non iniziato*); Automazioni e Azione rapida riordinate (sezione 26, *Stato da verificare*).

## Difetti noti

- L'esito dell'Audit non si salva: uscendo non resta niente (CON, P23).
- Codice sconosciuto inquadrato: nelle automazioni l'avviso si ripete ogni mezzo secondo-2 secondi finché resta
  inquadrato (corretto solo nello Scanner della Home; richieste del 30/11).
- Il contatore d'uso delle automazioni perde scatti tra telefoni (NET1): vedi [[Area 15 - Rete e telefoni]].

## Decisioni prese

**Dell'utente**

- 23/11: mancano molte automazioni e molti passi, e va visto se funzionano; ordine «prima i difetti». Tra operatori:
  prima le automazioni che inviano e ricevono merce, poi quelle condivise.
- 27/11: passi tipici di un WMS, con l'NFC nei passi che leggono; da fare dopo campi e Layout Builder.
- 30/11: se lo scaffale è pieno, l'automazione assegna da sola un altro scaffale.
- 1/12: altri passi e altre automazioni pronte; lo schema a nodi piace all'inizio, ma l'automazione partita deve
  spiegare che cosa si sta facendo e a che punto si è. Prima vengono rete e chat. La sera: un'esecuzione interrotta
  la può riprendere anche un altro operatore (ticket 53).

**Scelte dell'agente, mai riviste dall'utente** (altre in [[Syncro Flow - Decisioni da rivedere]])

- Ordine delle fette del ticket 40 (RUN1, RUN2, FLU1, CON, FLU2, PASSI+, RIO e RES, PRONTE, VOCI, NODI): proposta.
- Ogni automazione nuova è una schermata come Vendita flash; nessun motore nuovo; l'NFC non è un passo a sé.
- Un passo rifiutato ferma la catena di quel prodotto; un prodotto «già lì» conta come passo riuscito (ESE).
- «Imposta Campo» vale per testo, numero, valuta e scelta singola (ESE).
- Uno scaffale letto dove serve una posizione vale la sua posizione, con l'avviso; un prodotto nel cestino si
  rifiuta già alla lettura (COD).

## Domande aperte per l'utente

- D5 — Voci «Prossimamente» (prodotti dormienti, Suggerimenti AI, Condivisione): tenerle, toglierle o farle?
- D6 — Automazioni nuove: in che ordine? Nel trasferimento si propone «tutto» o si chiede sempre la quantità?
- Nel ticket 40, senza numero nell'elenco: il prototipo della schermata d'esecuzione e quali altre automazioni
  pronte servono.

## Codice e grafo

- Contesto: `contexts/AutomationsContext.tsx` (tipi dei passi, `stepMeta`, uso contato).
- Schermate: `src/screens/tabs/AutomationsScreen.tsx` (Centro Automazioni);
  `src/screens/automations/` con `CustomRunnerScreen.tsx` (esecuzione), `AutomationFlowScreen.tsx` (mappa e QR),
  `BatchMoveScreen.tsx`, `ScanSellScreen.tsx`, `AuditScreen.tsx`, `CountScreen.tsx`, `QuickTagScreen.tsx`;
  `src/screens/settings/AutomationBuilderScreen.tsx` (costruttore).
- Logica: `utils/automationRun.ts`, `utils/countBack.ts`; lettore `components/BarcodeScanner.tsx`; finestra dei
  movimenti da riusare `components/MovementSheet.tsx`.
- Grafo: `graphify explain "automationRun.ts"`, `graphify path "CustomRunnerScreen.tsx" "runStep()"`.

## Ticket e fonti

- Ticket [29](../../piani%20di%20implementazione/funzionalita/issues/29-automazioni.md) (piano di FLU1, CON, FLU2,
  RIO, RES, VOCI), [40](../../piani%20di%20implementazione/funzionalita/issues/40-automazioni-passi-pronte-esecuzione.md)
  (ordine nuovo, RUN1, RUN2, PASSI+, PRONTE, NODI)
- [map-3](../../piani%20di%20implementazione/funzionalita/map-3.md),
  [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md) (righe 16-18 e 20 della tabella delle fette)
- Richieste dell'utente: [30/11](../../piani%20di%20implementazione/funzionalita/richieste-utente-30-novembre.md),
  [1/12](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md) (punto C); il punto C del
  [27/11](../../piani%20di%20implementazione/funzionalita/richieste-utente-27-novembre.md)
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voce ESE (23/11); anche COD (23/11) e S3 (24/11)
- [Prova delle funzioni](../../piani%20di%20implementazione/funzionalita/prova-funzioni.md), gruppo A3

Aree collegate: [[Area 02 - Inventario e magazzino]], [[Area 03 - Scaffali]],
[[Area 04 - Codici etichette NFC e scanner]], [[Area 08 - Ordini e documenti]], [[Area 14 - Compiti]],
[[Area 15 - Rete e telefoni]], [[Area 26 - Interfaccia]]
