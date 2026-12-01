# Lavoro veloce: lettura in serie, annulla, modalità guanti, stampa Bluetooth

Tipo: proposta (consigli di Claude approvati dall'utente) + research (stampa). Stato: **aperto, schema** (1° dicembre
2026). Mappa: [`../map-4.md`](../map-4.md). Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md),
consigli 5, 6, 7, 15.

## Fette (indipendenti tra loro)

- **VEL1 — lettura in serie**: fotocamera sempre accesa, ogni codice letto una volta sola, contatore grande, elenco di
  quello che è stato letto, «Togli l'ultimo», suono diverso per nuovo, già letto e sconosciuto. Alla fine si sceglie che
  cosa fare del gruppo (sposta, conta, etichette, condividi in chat). Da riprodurre prima: oggi nelle automazioni un
  codice sconosciuto ripete l'avviso finché resta inquadrato (annotato il 30/11).
- **VEL2 — annulla l'ultima azione**: dopo uno spostamento, una vendita o un movimento compare «Annulla» per qualche
  secondo; in più «Annulla» sull'ultima riga della Cronologia. Annullare **non cancella la storia**: scrive
  un'operazione contraria con l'autore. Con più telefoni vale solo se nessuno ha toccato il capo nel frattempo.
- **VEL3 — modalità guanti / una mano**: interruttore in Impostazioni; pulsanti grandi e in basso, niente gesti fini,
  conferma con suono e vibrazione al posto di leggere lo schermo, tasti del volume per far partire la lettura.
- **VEL4 — stampa diretta su etichettatrice Bluetooth** (research prima): oggi la stampa passa dal sistema di Android
  (`expo-print`). Serve una libreria Bluetooth (non c'è) e il linguaggio della stampante scelta. Si parte dal modello
  che l'utente ha o vuole comprare.

## Verifica

Jest per lettura in serie (doppi, sconosciuti) e per l'operazione contraria di ogni azione; sul telefono coi guanti
veri e con la stampante dell'utente.

## Da confermare con l'utente

- Quale etichettatrice ha o vuole comprare (marca e modello).
- Quanti secondi resta «Annulla», e chi può annullare le azioni degli altri.
