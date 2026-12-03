---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 20 - Cruscotto e registro uso"
stato: "Non iniziato"
fonti_lette: "2026-12-03"
---
# Area 20 - Cruscotto e registro uso

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 20 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Sono due cose diverse, messe insieme nell'elenco.

- Il **cruscotto del titolare**: una schermata coi numeri del negozio (valore del magazzino, venduto, margine, merce
  ferma, sotto scorta), per un periodo a scelta.
- Il **registro dell'uso**: un diario che l'app tiene sul telefono, con gli errori, le schermate aperte, i tocchi e
  gli inciampi, per capire dove l'app non funziona o non si capisce.

Oggi **non esiste nessuna delle due** (ticket 43 e 46).

**Che cosa ha chiesto l'utente** (1° dicembre). Sul registro, punto G:

> «…in modo che registra anche dove si schiaccia, dove si preme, dove si incontrano problemi, per analizzare
> abbastanza bene l'app e dare la possibilità di farla evolvere ulteriormente nel tempo.»

Il cruscotto è il consiglio 1 di Claude, approvato: valore del magazzino, venduto del mese, margine, merce ferma.
Il registro degli errori era il consiglio 16, che l'utente ha allargato ai tocchi e agli inciampi.

## Fatto e verificato

Niente di fatto. Pezzi dell'app di oggi che verrebbero riusati:

- **Prezzi d'acquisto e di vendita** salvati come numeri veri; **vendite e movimenti** come eventi con la data
  (ticket 46). Sono la materia dei calcoli del cruscotto.
- **Report CSV** delle giacenze e dei movimenti (M08, 22/11): il ticket 46 li usa per il confronto a mano.
- **Ruoli e permessi** (`can(ruolo, azione)`, ACC1 del 24/11): servono per «chi può vedere il cruscotto».
- **Pezzi comuni dell'interfaccia** in `components/ui/`: il ticket 43 prende i tocchi da lì.

Due punti che le fonti lasciano aperti, **da verificare** all'inizio delle fette: che cosa mostra oggi la Home in
fatto di numeri (ticket 46); dove finiscono oggi gli errori dell'app (ticket 43: «da quanto visto finora» solo nel
log di sistema del telefono).

## Che cosa manca

Tutto *Non iniziato*.

**Cruscotto** (ticket 46, riga 25 di `map-4`)

- **CRU1**, una fetta sola: valore del magazzino al prezzo d'acquisto e di vendita, per categoria e posizione;
  venduto, numero di capi, scontrino medio, margine (dicendo quanti capi non hanno il prezzo d'acquisto); merce ferma
  da N mesi; sotto scorta e scaffali pieni; confronto col periodo prima, più venduti, chi ha venduto; ogni numero si
  tocca e apre l'elenco; «Esporta PDF».

**Registro dell'uso** (ticket 43, righe 9 e 27 di `map-4`)

- **LOG1 — diario sul telefono**: errori, schermate e tocchi; Impostazioni › Diagnostica con gli ultimi eventi e
  «Condividi il registro». Non scrive i dati del negozio (nomi, prezzi, testi dei campi).
- **LOG2 — invio al cloud**, col consenso, per leggere anche i telefoni degli operatori.
- **LOG3 — lettura**: riepilogo leggibile (errori più frequenti, schermate dove ci si ferma, pulsanti mai usati) e
  il tasto «Qui c'è un problema» con una nota e la schermata.

**Da che cosa dipende**

- CRU1 e LOG1 non dipendono da niente: `map-4` le mette tra le fette che possono andare in una corsia a parte.
  LOG1 è proposta presto, perché aiuta a provare tutto il resto sul telefono.
- LOG2 e LOG3 vengono dopo la rete a distanza (NET2, [[Area 15 - Rete e telefoni]]).
- «Chi ha venduto che cosa» nel cruscotto viene dopo la Cronologia con l'autore ([[Area 17 - Cronologia]]).
- La vista del titolare dei compiti (LAV5, [[Area 14 - Compiti]]) va insieme a CRU1.

## Difetti noti

Nessuno scritto nelle fonti (non c'è ancora codice).

## Decisioni prese

**Dell'utente**

- 1/12: registro degli errori sì, «da configurare bene», anche con tocchi e inciampi.
- 1/12: approvato il consiglio 1 (cruscotto del titolare).

**Scelte dell'agente, mai riviste dall'utente**

- Nessuna riga su cruscotto o registro in [[Syncro Flow - Decisioni da rivedere]].
- Proposte dei ticket, non approvate: il registro resta sul telefono e si manda a mano, per cominciare; non registra
  dati del negozio; il margine dice quanti capi sono senza prezzo d'acquisto invece di dare un numero falso.
- Scelta vicina, da rileggere prima di CRU1: il report dei movimenti contiene solo gli eventi di giacenza, non le
  vendite né gli spostamenti dei pezzi unici (M08, 22/11).

## Domande aperte per l'utente

- D28 — Il registro dell'uso: solo sul telefono o anche sul cloud? Per quanti giorni si tiene?
- D31 — Quali numeri guardi davvero ogni giorno? Chi altro vede il cruscotto oltre al titolare?
- Ancora da definire (sezione 29): come si calcola il valore di magazzino (costo medio o ultimo costo) e se il
  cruscotto deve funzionare anche dal computer. Vedi [[Area 21 - Blocchi futuri]].

## Codice e grafo

Nessun file di quest'area (`utils/dashboard.ts` e la funzione `log()` sono solo nomi proposti nei ticket). File di
oggi da cui partire:

- `utils/productCsv.ts` (report CSV), `utils/stock.ts` e `utils/inventoryOps.ts` (giacenze e vendite),
  `utils/roles.ts` e `contexts/ProfileContext.tsx` (ruoli), `src/screens/tabs/HomeScreen.tsx`, `components/ui/`.
- Grafo: `graphify affected "movementCsvRows()" --depth 1`, `graphify explain "roles.ts"`,
  `graphify explain "inventoryOps.ts"`.

## Ticket e fonti

- [Ticket 46](../../piani%20di%20implementazione/funzionalita/issues/46-cruscotto-del-titolare.md) (CRU1)
- [Ticket 43](../../piani%20di%20implementazione/funzionalita/issues/43-registro-errori-e-uso.md) (LOG1-LOG3)
- [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md), righe 9, 25 e 27
- [Richieste del 1° dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md), punti G e I (1 e 16)

Aree collegate: [[Area 02 - Inventario e magazzino]], [[Area 14 - Compiti]], [[Area 15 - Rete e telefoni]],
[[Area 17 - Cronologia]], [[Area 19 - Clienti e vendita]], [[Area 27 - Prove collaudo e pulizia]]
