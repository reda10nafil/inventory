# Cronologia: chi ha fatto che cosa, filtri ed export

Tipo: task (riprodurre sul telefono) + proposta. Stato: **aperto** (1° dicembre 2026). Mappa: [`../map-4.md`](../map-4.md).
Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md), punto F. Dipende dal ticket 35 (OP1).

## Richiesta dell'utente

> «Nella cronologia non viene menzionato l'operatore che ha fatto le cose. […] dovrebbe riportare il nome di chi ha
> fatto cosa. E la cronologia dovrebbe essere anche esportabile, anche per operatore. La cronologia è da fare più
> correttamente.»

## Che cosa c'è adesso (letto nel codice il 1/12)

- Una lista sola di eventi per spazio (`inventory:v1:{org}:timeline`); la Scheda mostra quelli del suo prodotto.
- **L'autore c'è già nel codice**, da ACC1 (24/11): `event.author` `{id, name?, device?}` (`types/index.ts:78-93`),
  scritto in `addTimelineEvent` (`InventoryContext.tsx:665-670`) e mostrato in `TimelineScreen.tsx:235`.
- **Perché l'utente non vede il nome** (ipotesi, **da riprodurre sul telefono** guardando un evento di oggi):
  1. eventi di prima del 24/11: non hanno autore, mostrano «—»;
  2. profilo senza nome: l'evento mostra «Questo telefono» (anche per l'evento di un altro telefono);
  3. profilo non ancora caricato quando nasce l'evento: nessun autore;
  4. il nome è poco visibile nella riga;
  5. eventi arrivati dal cloud tengono l'autore che avevano, anche vuoto.
- **Filtri**: tipo di evento e periodo. Nessun filtro per operatore né per prodotto.
- **Export**: solo il CSV dei movimenti di giacenza, **senza la colonna dell'operatore** (`utils/productCsv.ts:298-345`).
  Il PDF della scheda ha gli ultimi 10 eventi, senza autore. Nessun export della cronologia intera.

## Fette

### CRO1 — il nome c'è sempre (dopo OP1 del ticket 35)

Riprodurre e correggere la causa vera. Poi: avatar e nome in ogni riga, in evidenza; nessun evento nuovo senza autore
(l'evento aspetta il profilo); gli eventi di prima dicono «Prima del 24 novembre: autore non registrato»; il telefono
resta come seconda informazione. Autore anche negli eventi della Scheda e nel PDF.

### CRO2 — cronologia più completa

Filtri per **operatore**, prodotto, posizione, periodo a date libere; ricerca; riepilogo in testa («Oggi: 12
spostamenti, 3 vendite»). Entrano in Cronologia anche le cose che oggi non lasciano traccia: esecuzioni delle
automazioni (ticket 40), documenti (41), accessi e operatori aggiunti o tolti (35), import ed export, impostazioni
importanti cambiate.

### CRO3 — export

Da Cronologia › Esporta: **CSV** (una riga per evento: data, ora, operatore, telefono, che cosa, prodotto, da, a,
quantità, nota) e **PDF** leggibile. Si esporta quello che i filtri mostrano, quindi anche **un operatore solo** o un
periodo. In più «Attività per operatore» (conteggi per tipo e per giorno). Colonna dell'operatore anche nel CSV dei
movimenti. Chi può esportare lo decide il ruolo.

## Verifica

- Jest: testo dell'autore in tutti i casi sopra, righe del CSV, filtri combinati.
- Telefono: evento nuovo col nome; export aperto in Excel o Fogli (collaudo CF-T7).
- Due telefoni (dopo NET2): l'evento di B si vede su A col nome e la foto di B.

## Da confermare con l'utente

- Gli operatori vedono la cronologia di tutti o solo la propria (proposta: tutti la vedono, esporta solo il titolare).
