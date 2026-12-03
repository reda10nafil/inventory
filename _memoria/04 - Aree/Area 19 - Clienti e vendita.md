---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 19 - Clienti e vendita"
stato: "Non iniziato (esiste solo l'anagrafica dei contatti)"
fonti_lette: "2026-12-03"
---
# Area 19 - Clienti e vendita

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 19 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Dovrà seguire il rapporto col cliente: la sua scheda con gli acquisti, i capi prenotati o usciti in visione, la
storia dei prezzi e dei saldi, un catalogo da mandargli, la manutenzione dei capi (pulitura, riparazione, custodia).
Oggi di tutto questo **c'è solo l'anagrafica dei contatti**. Un prodotto è disponibile o venduto: niente «prenotato»
né «in visione». Il prezzo è un numero solo, senza storia (ticket 45, letto nel codice il 1/12).

**Che cosa ha chiesto l'utente**: non l'ha chiesto lui. Sono cinque consigli di Claude (2, 3, 11, 13 e 14) che il
1° dicembre ha approvato tutti: «Mi piacciono veramente, veramente molto».

## Fatto e verificato

Di quest'area niente. Sui **contatti** esiste già questo (ticket 07, fetta M10 del 22/11), spiegato in
[[Area 02 - Inventario e magazzino]]:

- anagrafica in Impostazioni › Fornitori e clienti: nome, tipo (cliente o fornitore), telefono, email, nota;
- scheda del contatto con i suoi movimenti; un contatto usato nei movimenti non si elimina;
- nella finestra «Movimenta», per carico e scarico, si sceglie il contatto; con la causale Vendita il prezzo per unità;
- il nome del contatto si legge in Cronologia e nel CSV dei movimenti.

Dove è stato provato: **solo sul computer** (prova web `m10-contatti.cjs`, 7 scenari) e **con i test automatici**
(`__tests__/contacts.test.ts`), il 22/11. Sui telefoni mai: nell'elenco è *Fatto ma mai provato sui telefoni*
(sezione 2). Dal 2/12 i contatti passano tra i telefoni con la rete del team (`rete-resoconto.md`, «Cosa passa»).

Altri pezzi che verrebbero riusati: le **foto con un link pubblico** (dal 26/11, per il catalogo), i **PDF**
dell'app, la **Cronologia** con l'autore.

## Che cosa manca

Tutto *Non iniziato* (ticket 45, riga 24 di `map-4`). Il ticket è uno schema.

- **CLI1 — scheda cliente**: acquisti, capi in visione e prenotati, misure e preferenze, note, «Scrivi» e «Chiama»;
  elenco clienti con ricerca.
- **CLI2 — prenotato e in visione**: capo riservato fino a una data, o uscito in prova con data di rientro; si vede
  sulla card e nella Scheda; venderlo a un altro chiede conferma; avviso alla scadenza; «Rientro da visione» e
  «Venduto al cliente» in un tocco; tutto in Cronologia.
- **CLI3 — prezzi**: ogni cambio con data e autore; saldo in percentuale con inizio e fine; prezzo minimo.
- **CLI4 — catalogo da condividere**: PDF o pagina con foto, descrizione e prezzo di vendita. Mai prezzi d'acquisto
  né note interne.
- **CLI5 — manutenzione dei capi**: pulitura, riparazione, custodia, con date, costo, chi l'ha fatta e promemoria.

Due cose vicine, aperte nella sezione 2 (stanno in [[Area 02 - Inventario e magazzino]]): la **vendita con il
cliente** da Vendita flash, Azione rapida e automazioni (oggi la vendita veloce non dice a chi) e **telefono ed
email toccabili**. Tutte e due *Non iniziato*.

**Da che cosa dipende**

- **FLU1** (Uscita a un cliente nelle automazioni): *Non iniziato*. Il ticket prende gli acquisti della scheda
  cliente dalle vendite col cliente di quella fetta ([[Area 07 - Automazioni]]).
- **CLI2** usa gli avvisi programmati del ticket 44 ([[Area 18 - Notifiche suoni e permessi]]) e si lega alla merce
  prenotata di un ordine (DOC1, [[Area 08 - Ordini e documenti]]) e all'automazione pronta «Rientro da visione».
- **CLI3** scrive ogni cambio di prezzo con l'autore: è lo stesso autore degli eventi di [[Area 17 - Cronologia]].

## Difetti noti

Nessuno scritto nelle fonti per quest'area.

## Decisioni prese

**Dell'utente**

- 1/12: approvati i consigli 2 (prenotato / in visione), 3 (scheda cliente), 11 (catalogo condivisibile, senza
  prezzi d'acquisto), 13 (storico dei prezzi e prezzo minimo), 14 (manutenzione dei capi).

**Scelte dell'agente, mai riviste dall'utente** (sui contatti, M10 del 22/11; tutte in
[[Syncro Flow - Decisioni da rivedere]])

- L'anagrafica minima stessa (nome, tipo, telefono, email, nota) l'ha decisa l'agente la notte del 22/11 (ticket 07).
- La vendita veloce (Vendita flash, «Venduto», automazioni) resta senza contatto; al cliente si vende con Scarico.
- Un contatto usato non si elimina e non si può nascondere.
- Telefono ed email sono testo libero e non si toccano per chiamare o scrivere.
- Il nome del contatto non esce dall'app nel PDF della Scheda né nei testi condivisi.
- La stessa ditta come fornitore e come cliente sono due voci.

## Domande aperte per l'utente

- D30 — Sotto il prezzo minimo: solo avviso, o blocco per chi non è titolare? Il catalogo: PDF, pagina, o tutti e due?
- Nel ticket 45, senza numero: la custodia estiva riguarda i capi dei clienti o solo la merce del negozio? Nel primo
  caso serve un tipo di articolo «del cliente».

## Codice e grafo

Nessun file di quest'area. File dei contatti, da cui partire:

- `utils/contacts.ts` (logica), `contexts/ContactsContext.tsx` (dati), `src/screens/settings/ContactsScreen.tsx`
  (schermata), `utils/inventoryOps.ts` (vendita), `utils/productPdf.ts` (PDF).
- Grafo: `graphify explain "contacts.ts"`, `graphify path "ContactsScreen.tsx" "contacts.ts"`,
  `graphify affected "contactEvents()" --depth 1`.

## Ticket e fonti

- [Ticket 45](../../piani%20di%20implementazione/funzionalita/issues/45-clienti-e-vendita.md) (CLI1-CLI5)
- [Ticket 07](../../piani%20di%20implementazione/funzionalita/issues/07-contatti.md) (contatti)
- [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md), riga 24 e tabella di copertura (2, 3, 11, 13, 14)
- [Richieste del 1° dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md), punto I
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voce «M10: fornitori e clienti» (22/11 sera)

Aree collegate: [[Area 02 - Inventario e magazzino]], [[Area 07 - Automazioni]],
[[Area 08 - Ordini e documenti]], [[Area 17 - Cronologia]], [[Area 18 - Notifiche suoni e permessi]],
[[Area 20 - Cruscotto e registro uso]]
