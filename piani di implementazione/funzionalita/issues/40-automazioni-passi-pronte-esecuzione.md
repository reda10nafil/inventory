# Automazioni: passi nuovi, automazioni pronte, esecuzione che spiega

Tipo: proposta + prototipo (schermata d'esecuzione). Stato: **aperto, schema** (1° dicembre 2026). Mappa:
[`../map-4.md`](../map-4.md). Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md), punto C;
punto C del 27/11; «scaffale pieno» del 30/11. Il piano delle fette **FLU1, CON, FLU2, RIO, RES, VOCI** resta in
[`29-automazioni.md`](29-automazioni.md): qui c'è l'ordine nuovo e quello che si aggiunge.

## Richiesta dell'utente

> «Bisogna aggiungere altri step e altre automazioni già preconfigurate. […] lo schema a nodi mi piace all'inizio perché
> lo fa capire esattamente che tipo di automazione è. Però una volta che faccio partire l'automazione dovrebbe potermi
> spiegare e mostrare cosa sto facendo o a che punto sono arrivato.»

## Che cosa c'è adesso (letto nel codice il 1/12)

- **6 passi**: Scansiona Prodotto, Scansiona Posizione, Sposta Prodotto, Segna Venduto, Aggiungi Tag, Imposta Campo
  (`contexts/AutomationsContext.tsx:8-14, 48-55`; elenco ripetuto in `utils/automationRun.ts:41` e nel costruttore).
- **5 automazioni pronte**, ognuna con una schermata sua e non fatta di passi: Spostamento Rapido, Vendita Flash, Audit
  Posizione, Conta Magazzino, Tagging di Massa (`AutomationsScreen.tsx:15-56`).
- **Lo «schema a nodi»** di cui parla l'utente è probabilmente la «Mappa del flusso» (`AutomationFlowScreen.tsx:115-157`): una colonna di passi da INIZIO a
  FINE. Il costruttore è la stessa colonna con frecce su e giù.
- **Durante l'esecuzione** (`CustomRunnerScreen.tsx`) si vedono già: un pallino per passo, il passo di adesso con
  «Step N di M», i prossimi 3 passi, «X azioni completate». **Mancano**: che cosa fare in parole («Inquadra lo
  scaffale di destinazione»), che cosa è stato appena letto, l'esito di ogni azione, il riepilogo finale.
- **Nessuna storia delle esecuzioni**: restano solo quante volte e l'ultima volta (`AutomationsContext.tsx:148-156`).

## Fette, nell'ordine proposto

1. **RUN1 — esecuzione che spiega** (prima di tutto: vale per le automazioni di oggi e per quelle nuove). Prototipo da
   far vedere. In alto dove sono nel flusso (la colonna dei passi, quello di adesso acceso); al centro **che cosa devo
   fare adesso**, in una frase, con il disegno; sotto **che cosa ho appena fatto** (la card del prodotto letto con la
   foto, «Spostato in Vetrina»); contatore del giro («capo 4»); errori detti con il rimedio; pausa e ripresa; alla fine
   un **riepilogo** (quanti, quali, anomalie). Suoni da Suoni e notifiche. Le 5 automazioni pronte prendono la stessa
   forma.
2. **RUN2 — storia delle esecuzioni**: chi, quando, quale automazione, quanti capi, anomalie; si apre dalla scheda
   dell'automazione e compare in Cronologia (ticket 39). Un'esecuzione interrotta si può riprendere. Dalla sera del
   1/12: la può riprendere **anche un altro operatore**, con quello che manca (fetta LAV4 del ticket
   [`53`](53-compiti-assegnati-e-passati.md)). Oggi un'esecuzione lasciata a metà si perde.
3. **FLU1** — Ricevimento merce, Uscita a cliente, Trasferimento con quantità (ticket 29).
4. **CON** — Conta col lettore, Audit salvato, «Posizioni da verificare» (ticket 29).
5. **FLU2** — passi Carico, Scarico, Trasferimento, Chiedi conferma (ticket 29).
6. **PASSI+ — altri passi** (nuovi): Chiedi quantità, Scegli cliente o fornitore, Scatta una foto, Stampa etichetta,
   Scrivi tag NFC, Controlla un campo (va avanti solo se…), Mostra un messaggio, Invia in chat (ticket 37), Apri un
   documento (ticket 41), Portami lì (Navigatore, ticket 42). **Scaffale pieno**: il passo «Sposta» propone e assegna da
   solo un altro scaffale con posto (richiesta del 30/11), dicendo quale.
7. **RIO, RES** — Riordino sotto scorta, Reso (ticket 29).
8. **PRONTE — altre automazioni pronte**, fatte di passi così si possono copiare e cambiare: Prelievo (picking),
   Imballo (packing), Spedizione, Rientro da visione, Riassortimento della vetrina, Inventario a rotazione, Controllo
   qualità all'arrivo. Dipendono dai ticket 41 e 45.
9. **VOCI** — le voci «Prossimamente» (ticket 29).
10. **NODI — schema a nodi vero** (quando arrivano i passi con condizione): rami e ritorni disegnati; fino ad allora
    resta la colonna.

## Verifica

Come nel ticket 29 (`automationRun.test.ts`, `prova/ese-automazioni.cjs`), più: test del riepilogo e della ripresa;
sul telefono un giro intero di ogni automazione nuova con la fotocamera e con l'NFC.

## Da confermare con l'utente

- Il prototipo della schermata d'esecuzione.
- L'ordine delle automazioni nuove (domanda già aperta nel ticket 29).
- Quali altre automazioni pronte servono per il suo lavoro, oltre a quelle elencate.
