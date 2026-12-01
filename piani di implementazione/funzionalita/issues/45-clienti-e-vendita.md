# Clienti e vendita: scheda cliente, prenotato e in visione, prezzi, catalogo, manutenzione

Tipo: proposta (consigli di Claude approvati dall'utente). Stato: **aperto, schema** (1° dicembre 2026). Mappa:
[`../map-4.md`](../map-4.md). Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md),
consigli 2, 3, 11, 13, 14.

## Che cosa c'è adesso (letto nel codice il 1/12)

Contatti con nome, tipo (cliente o fornitore), telefono, email, nota (`utils/contacts.ts`), legati solo ai movimenti
di giacenza. Un prodotto è disponibile o venduto: niente «prenotato» né «in visione». Il prezzo è un numero solo, senza
storia. Le foto hanno già un link pubblico (26/11), utile per il catalogo.

## Fette

- **CLI1 — scheda cliente**: acquisti (dalle vendite col cliente, fetta FLU1), capi in visione e prenotati, misure e
  preferenze, note, «Scrivi» e «Chiama» dal telefono. Elenco clienti con ricerca.
- **CLI2 — prenotato e in visione**: un capo si riserva a un cliente fino a una data, oppure esce in prova con una data
  di rientro. Si vede sulla card e nella Scheda; venderlo a un altro chiede conferma; alla scadenza arriva l'avviso
  (ticket 44); «Rientro da visione» e «Venduto al cliente» in un tocco. Tutto in Cronologia.
- **CLI3 — storia dei prezzi**: ogni cambio di prezzo con data e autore; saldo in percentuale con inizio e fine;
  **prezzo minimo** sotto cui la vendita avvisa (o si blocca, secondo il ruolo).
- **CLI4 — catalogo da condividere**: si scelgono i capi, esce un PDF o una pagina con foto, descrizione e prezzo di
  vendita. Mai prezzi d'acquisto né note interne. Da mandare su WhatsApp o per email.
- **CLI5 — manutenzione dei capi**: pulitura, riparazione, custodia, con date, costo, chi l'ha fatta e promemoria.

## Verifica

Jest per stati del capo (prenotato, in visione, scaduto, venduto), prezzo minimo, contenuto del catalogo (niente campi
riservati); prova web e sul telefono del giro prenota → scade → rientra.

## Da confermare con l'utente

- La **custodia estiva** riguarda i capi dei clienti (pellicce loro, tenute in negozio) o solo la merce del negozio? Se
  sono capi dei clienti serve un tipo di articolo «del cliente», che non è merce in vendita.
- Sotto il prezzo minimo: solo avviso, o blocco per chi non è titolare.
- Il catalogo: PDF, pagina web con link, o tutti e due.
