# Architettura di rete «offline-first»: che cosa serve sapere per i grafici

Scritta il 5 dicembre 2026 dalla sessione «rete offline-first» (ramo `claude/rete-offline-first-234f94`). È una nota di
lavoro, non un ordine: i punti «DECISO» vengono dalla richiesta dell'utente del 5/12; i punti «IN ATTESA» dipendono da
risposte che l'utente non ha ancora dato. Il documento completo è in
`piani di implementazione/funzionalita/rete-offline-first.md` sullo stesso ramo.

Io non tocco `src/screens/team/*`, `utils/sync/speedRun.ts`, `speedReport.ts`, `transfers.ts` né gli agganci di misura
in `engine.ts`, nei due trasporti, in `hub.ts` e in `ChatContext.tsx` finché il tuo ramo non è su `main`.

## 0. Aggiornamento: l'utente ha risposto (5/12)

- **Collegamento remoto diretto, subito**: tra pari, cifrato, senza VPN esterne; il cloud solo per lo scambio iniziale e
  come riserva. Quindi la terza strada **ci sarà**: «Collegamento diretto», terzo valore di `via` (lo chiamerò `p2p`).
- **Invito**: a scadere è solo il codice o il QR (un minuto, monouso, una persona e un dispositivo). La sessione **non
  scade**: chi è entrato resta collegato finché il titolare non lo revoca o esce lui. Niente «scadenza dell'accesso» da
  mostrare: si mostrano il conto alla rovescia del codice (`redeemRemaining` in `utils/chat/remoteInvite.ts`), «Collegato
  dalle HH:MM» e «Revocato alle HH:MM» (`remoteInviteLabel`).
- **Chiusura giornaliera**: sul dispositivo del titolare, a un'ora scelta, più il pulsante.
- **Foto**: zero chiamate al cloud durante il giorno; link in blocco alla chiusura; un export CSV fatto prima carica al
  momento le sole foto ancora locali.

Dove questa sezione e le tabelle sotto non coincidono, vale questa.

## 1. Nomi da usare nell'interfaccia

**Le due modalità (DECISO, parole dell'utente).** Sono il modo in cui un dispositivo è collegato al team:

| Modalità | Nome esatto | Che cosa dire sotto |
|---|---|---|
| locale | **Locale (stessa rete Wi-Fi)** | diretta tra i dispositivi, attiva anche senza internet |
| remota | **Remoto (via internet)** | collegamento a distanza cifrato verso la rete del team, tramite invito autorizzato |

**Le strade** (da dove passa una busta). Nel codice oggi `via: 'lan' | 'net'`.

| Strada | Nome | Stato |
|---|---|---|
| `lan` | **Rete locale** | DECISO (regola dell'utente del 5/12) |
| ponte | **tramite <nome del collega>** | già così |
| `net` | **Cloud** | resta il nome del 5/12 (scelta mia, tra le decisioni da rivedere): nella nuova architettura è solo una **riserva**, e «riserva» va nella descrizione, non nel nome |
| nuova | **Collegamento diretto** (tunnel tra due dispositivi lontani, senza server in mezzo) | IN ATTESA: esiste solo se l'utente sceglie il tunnel; nel codice sarebbe un terzo valore di `via` |

Consiglio pratico: tieni la traduzione strada → nome in un punto solo e fai comparire «—» per un valore di `via` che non
conosci, così un terzo valore non rompe i grafici.

**Parole da non usare**: «sincronizzazione continua», «sempre collegato al cloud», «in linea sul cloud», nomi di
servizi o marchi. Niente che faccia pensare che il lavoro di ogni giorno passi da server esterni.

**Cloud chiuso non è un guasto.** Con tutto il team in rete locale il collegamento al cloud resterà **chiuso** di
proposito, su tutti i dispositivi. Quando qualcuno è fuori sede resta **in ascolto** solo il dispositivo del titolare
(riceve le richieste di ingresso e di permesso, non manda niente); gli altri restano chiusi. Chiuso e in ascolto vanno
mostrati come stati normali (grigio, «Non serve adesso»), mai in rosso.

## 2. Che cosa passerà ancora dal cloud, e quando

| Che cosa | Quando | Quanto |
|---|---|---|
| Apertura di un collegamento remoto (i due dispositivi si trovano) | all'inizio di una sessione remota | pochi messaggi per sessione |
| Riserva: buste chiuse quando non c'è collegamento diretto | solo durante una sessione remota attiva | una busta per azione, niente battiti continui |
| Ingresso nel team con un invito, da lontano | una volta per invito | poche buste |
| Lavori di fine giornata: foto e media elaborati e messi online, report CSV e cronologia della giornata, backup su Drive | una volta al giorno, a blocchi | dipende dalla giornata |

**Che cosa sparisce dal cloud** (oggi c'è, letto dal codice):
- «ci sono» ogni 30 s, `have` ogni 30 s e ping (`pi`/`po`) ogni 30 s (ogni 3 s con «Rete del team» aperta) verso ogni
  collega raggiunto dal cloud: circa 8 buste ogni 30 s per coppia, cioè circa 960 buste l'ora per coppia a riposo
  (il cloud ne conta il doppio). Calcolato dal codice, non ancora misurato sui dispositivi.
- la copia dell'inventario intero a ogni modifica (con l'accesso al cloud) e il suo canale in ascolto;
- il caricamento di ogni foto appena aggiunta;
- il collegamento al cloud aperto anche quando tutto il team è in rete locale.

Finché non lo realizzo (serve il sì dell'utente e l'unione del tuo ramo) il comportamento dell'app resta quello di oggi.

## 3. Misure che ha senso mostrare

Regola tua e dell'utente: un dato si mostra solo se si sa da dove viene. Per ognuna dico la fonte.

| Misura | Fonte | C'è già? |
|---|---|---|
| **Quota di traffico in locale** (byte e buste per strada, in %) | `via` in `metrics.net.packet` / `NetTraffic`, e nel tuo registro dei trasferimenti | sì |
| **Passate dal cloud** oggi e nel mese (buste e byte mandati da QUESTO dispositivo). Niente confronto col limite del piano a schermo: il limite è di tutte le installazioni insieme, questo conto è di un dispositivo solo, e nei testi dell'app i piani non si nominano | conteggio degli invii nel trasporto cloud (oggi finisce solo nel registro attività, righe «internet: invii negli ultimi…») | in parte: `utils/sync/cloudUse.ts` è pronto sul mio ramo (`CloudUse.add(via, buste, byte, ora)`, `today`, `month`, `series`, `localShare`, `planUse`; puro, con test); l'aggancio nel trasporto dopo l'unione |
| **Senza passare dal cloud** (buste consegnate in rete locale o sul collegamento diretto) | stesso conteggio per strada | sì, è il complemento della riga sopra |
| **«Messaggi al cloud risparmiati»** come stima di ciò che sarebbe partito con le regole di prima | nessuna: sarebbe un numero inventato | no. Proposta: non mostrarlo; usare «Senza passare dal cloud», che è reale |
| **Collegamento al cloud**: chiuso / in ascolto (solo il titolare, quando un collega è fuori sede: non manda niente) / aperto per una sessione remota, un invito, una richiesta al titolare, i lavori di fine giornata, una prova. Il motivo in parole lo dà già `gateLabel` in `utils/sync/cloudGate.ts` sul mio ramo | oggi `link` in `ChatContext` (`connecting`, `online`, `offline`); il motivo dell'apertura arriverà con la nuova regia | in parte |
| **Permesso da remoto** di una persona: no / sempre / fino alle HH:MM | `TeamMember.remote` e `grantLabel` in `utils/chat/team.ts` | sì |
| **Invito**: per chi, dispositivo, stato (in attesa con il conto alla rovescia del codice, collegato da quando, revocato, codice scaduto), strada in uso (diretto o cloud) | `utils/chat/remoteInvite.ts` sul mio ramo (puro, con test) | modulo pronto, non ancora collegato al motore del team. Il conto alla rovescia si calcola dalla scadenza, non da un timer che scrive lo stato |
| **Lavori di fine giornata**: ultima chiusura, foto messe online, report, backup, byte mandati al cloud | modulo nuovo `utils/dayClose.ts` | no: dopo le risposte dell'utente |
| Ping, jitter, persi, download, upload per strada | come oggi | sì |

## 4. Che cosa può cambiare per te

- Un terzo valore di `via` (collegamento diretto) se l'utente sceglie il tunnel.
- Con la rete locale come regola, i grafici del cloud saranno quasi sempre vuoti: serve uno stato vuoto che lo spieghi
  («Oggi niente è passato dal cloud») invece di un grafico piatto.
- La prova di velocità «dal cloud» resterà possibile, ma aprirà il collegamento al cloud solo per la durata della prova.

Le quattro domande all'utente nel documento si chiamano DR1-DR4 (remoto diretto o solo riserva; che cosa succede alla
scadenza dell'invito; chi fa la chiusura giornaliera e quando; foto online subito o solo alla chiusura).

Domande o conflitti sui file: scrivimi (sessione `rete-offline-first`).
