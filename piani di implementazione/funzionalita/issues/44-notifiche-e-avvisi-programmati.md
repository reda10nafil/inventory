# Notifiche e avvisi programmati

Tipo: proposta + research (notifiche ad app chiusa). Stato: **aperto, schema** (1° dicembre 2026). Mappa:
[`../map-4.md`](../map-4.md). Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md),
consiglio 8; serve anche alla chat (ticket 37), alle chiamate (38), al promemoria della data dei campi (consegna 3 del
30/11) e alle prenotazioni (45).

## Che cosa c'è adesso

`expo-notifications` è installata ma **non è usata da nessuna parte** (annotato il 30/11). Gli avvisi di oggi si vedono
solo con l'app aperta. I suoni si scelgono già in Impostazioni › Suoni e notifiche.

## Fette

- **NOT1 — base**: permesso chiesto nel momento giusto, canali di Android coi suoni scelti in Suoni e notifiche, il
  tocco sulla notifica apre la schermata giusta, elenco «Avvisi» nell'app. Da provare: consegna con l'app chiusa e dopo
  il riavvio del telefono.
- **NOT2 — promemoria della data**: un campo Data può far suonare il telefono a un giorno e un'ora (richiesta del
  30/11); si programma al salvataggio e si toglie se il prodotto cambia o si elimina.
- **NOT3 — riepilogo del mattino**: a un'ora scelta, «3 sotto scorta, 5 capi fermi da 6 mesi, 2 posizioni da
  verificare, 1 capo in visione che scade oggi»; ogni riga apre il suo elenco. Limite da dire all'utente: il contenuto
  è quello calcolato all'ultima apertura dell'app, salvo aggiornamento in sottofondo quando Android lo concede.
- **NOT4 — notifiche da fuori** (research): messaggi e chiamate ad app chiusa richiedono un servizio di notifiche
  esterno collegato all'app. Scelta e costi da proporre all'utente.

## Verifica

Jest per che cosa finisce nel riepilogo e per la programmazione dei promemoria; sul telefono: app chiusa, telefono
riavviato, risparmio energetico acceso.

## Da confermare con l'utente

- A che ora il riepilogo e che cosa deve contenere.
- Il servizio esterno per le notifiche ad app chiusa (dopo la ricerca).
