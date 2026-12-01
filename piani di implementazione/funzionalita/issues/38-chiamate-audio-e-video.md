# Chiamate audio e video, anche di gruppo

Tipo: research + proposta. Stato: **aperto, schema** (1° dicembre 2026): il piano di dettaglio si scrive dopo la ricerca
CALL0. Mappa: [`../map-4.md`](../map-4.md). Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md),
punto A. Dipende dai ticket 36 (telefoni collegati) e 37 (chat).

## Richiesta dell'utente

> «…oppure fare una chiamata audio-video o anche una chiamata gruppo audio e video.»

Sera del 1/12 (sesto messaggio):

> «…poter chiamare, poter fare videochiamata, poter registrare un piccolo video, pop-up, eccetera. In base agli
> operatori, cioè chiamare solo un operatore oppure creare una con più operatori […] dovrebbe essere end-to-end, che
> funziona offline first e anche su internet.»

Che cosa aggiunge: si chiama **una persona sola** dalla conversazione a due e **tutti** da quella di gruppo o del
compito (ticket 37 e 53); anche le chiamate dovrebbero essere «end-to-end» (confermato la notte del 1/12: cifrate tra chi chiama e chi riceve,
vedi il ticket 37). Il «pop-up» l'utente ha detto di lasciarlo stare.
Il piccolo video registrato è un messaggio, non una chiamata: sta nel ticket 37 (CHAT3).

## Che cosa c'è adesso

Niente. Nell'app non c'è nessuna libreria per le chiamate (né WebRTC né altro), e `expo-notifications` non è usata.

## Che cosa serve, in parole semplici

1. **Il motore della chiamata** nell'app (audio, video, eco, altoparlante, Bluetooth).
2. **Chi fa squillare l'altro**: il segnale «ti sto chiamando» viaggia sulle strade del ticket 36.
3. **Sulla rete del magazzino** due telefoni si parlano direttamente. **Da lontano** quasi sempre serve un servizio di
   appoggio su internet che fa passare audio e video: ha un costo o va tenuto acceso da qualcuno.
4. **In gruppo**: fino a 3-4 persone può bastare il collegamento diretto tra tutti; oltre serve un servizio che
   distribuisce i flussi.
5. **Squillo con l'app chiusa**: serve un servizio di notifiche esterno e una schermata di chiamata a tutto schermo.

## Fette (ordine proposto)

- **CALL0 — ricerca** (da fare prima di tutto): libreria adatta a React Native 0.81; servizio d'appoggio per le
  chiamate da lontano e di gruppo, con i prezzi; come far squillare Android ad app chiusa; consumo di batteria e dati.
  **Aggiunto la sera del 1/12**: se la chiamata resta chiusa da capo a capo («end-to-end») anche quando passa dal
  servizio d'appoggio, a due e in gruppo; se la videochiamata può restare in una **finestrella sopra l'app** mentre si
  lavora (era una delle letture di «pop-up», che l'utente ha poi detto di lasciar stare: resta un'idea, non una
  richiesta). Esce con una proposta e i costi, da far scegliere all'utente.
- **CALL1 — chiamata audio a due sulla rete del magazzino.** Dalla chat e dall'avatar di un operatore.
- **CALL2 — video, e chiamate da lontano** via internet.
- **CALL3 — gruppo** audio e video.
- **CALL4 — squillo ad app chiusa**, registro delle chiamate nella conversazione, suoneria da Suoni e notifiche.

## Verifica

Solo su telefoni veri: due sullo stesso Wi-Fi, uno su rete mobile da lontano, tre in gruppo; cuffie Bluetooth; chiamata
che arriva durante una scansione; 10 minuti di video con la misura della batteria.

## Da confermare con l'utente

- Il servizio d'appoggio per le chiamate da lontano e di gruppo, dopo CALL0 (ha un costo).
- Quante persone al massimo in una chiamata di gruppo.
- Se le chiamate servono subito o dopo che chat e rete funzionano bene (proposta: dopo).
- «Pop-up»: se è la videochiamata in una finestrella mentre si continua a lavorare (domanda nel ticket 37).
