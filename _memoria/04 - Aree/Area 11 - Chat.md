---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 11 - Chat"
stato: "In uso (solo testo), con difetti noti; allegati, cose dell'app e consegna a telefono spento non iniziati"
fonti_lette: "2026-12-03"
---
# Area 11 - Chat

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 11 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

È la chat tra i colleghi del team ([[Area 13 - Team operatori e profilo]]), pensata «come WhatsApp». Oggi manda solo
testo: conversazioni a due e gruppi, spunte, risposta a un messaggio, numero dei non letti in Home. Ogni messaggio è
cifrato tra chi scrive e chi legge («busta chiusa»). Viaggia prima sul Wi-Fi, poi su internet se il titolare lo
permette, oppure tramite un collega che fa da ponte. All'arrivo: suono, pop-up con la foto e, a scelta, bolla tonda
sopra le altre app.

## Aggiornamento del 3 dicembre, pomeriggio (`claude/admiring-murdock-622b10`)

- Messaggio perso: confermato sul Poco che «SecondaProvaPoco» manca (tra 06:29 e 07:00). Causa possibile chiusa, non riprodotta: la conferma ora parte dopo il salvataggio in memoria (`EngineDeps.persist`, test in `chatEngine`).
- **Prova sul Poco (3/12, 13:27-13:28, APK `23a34e1`)**: web «Computer» → Poco e Poco → web, messaggi arrivati, doppia spunta e «Letto». La correzione `1671421` (nessuna conferma se la scrittura fallisce) non è nell'APK.

## Fatto e verificato

**Provato sui telefoni** (S25 Ultra, Android 17, One UI; Poco X3 Pro, Android 12, MIUI 13):
- **2/12, S25 e Poco**: testo nei due versi con nomi e spunte «consegnato» e «letto», via internet (07:37-07:39, in
  parte fatta dall'utente; `chat-prima-versione.md`). Messaggio solo sul Wi-Fi, da internet col permesso «per oggi»,
  fermo «in attesa» senza permesso; casella sopra la tastiera (`invito-e-collegamento.md`). Chat tramite un collega
  ponte (computer → S25 → Poco): prima ferma, corretta in `6820439`, poi arrivata; messaggi a due e di gruppo misurati
  sotto il mezzo secondo (`rete-resoconto.md`; i tempi sono in [[Area 15 - Rete e telefoni]]).
- **3/12, S25**: pop-up con la foto, tocco che apre la chat, bolla aperta dal tasto, messaggio mandato dalla bolla e
  risposta sulla bolla chiusa (CRONOLOGIA «mattina (2)»); «Apri nell'app» senza chiusura dell'app e senza doppia chat,
  lista dei colleghi nella bolla («mattina (3)»); senza permesso dialogo e bolla del telefono, poi col permesso bolla
  dell'app e «+», ora non scritta («mattina (4)»).
- **3/12, Poco**: pop-up e bolla dopo la correzione `0fc7b09`, S25 ↔ Poco nei due versi (07:36-07:37). A schermo
  spento i messaggi arrivano con suono e notifica; lo schermo non si accende e a telefono bloccato il pop-up non c'è:
  la fonte lo chiama comportamento di Android (07:15-07:16; «mattina (3)»). Bolla tonda disegnata dall'app, più chat,
  «+», X, risposta dalla bolla consegnata all'S25 (08:11-08:23; «mattina (4)»).

**Provato solo sul computer** (sessione dell'1-2/12): due motori veri contro Supabase: telefono «spento» che riceve
tutto alla riaccensione in 0,9 s, una volta sola; chi spia il canale vede buste e nessun testo
(`chat-prima-versione.md`). Un messaggio dal computer (app web) all'S25 è arrivato il 2/12
(`invito-e-collegamento.md`). **Solo test automatici:** jest (`__tests__/chat*.test.ts`), 988 superati il 3/12; la
chat durante un invio grosso è provata solo così.

## Che cosa manca

- **Consegna a un telefono spento** (tabella su Supabase con le sole buste chiuse, serve il sì: D14). *Non iniziato.*
  Oggi il servizio non conserva niente: la fila riprova finché l'altro telefono non ha l'app viva.
- *Fatto in parte*: avviso con l'app chiusa del tutto o tolta dalle recenti (pop-up e bolla funzionano finché l'app è
  viva: CHAT5, NOT4, [[Area 18 - Notifiche suoni e permessi]]); chat sul web (un messaggio dal computer arriva; manca
  una chiave tenuta al sicuro, oggi sta nella memoria del browser).
- *Non iniziato*: ricerca, cancellare o modificare un messaggio (CHAT2, ticket 37); foto, vocali, video, file (CHAT3;
  per i vocali c'è solo il permesso del microfono); prodotti, card vive e richiesta «Trasferisci» in chat (CHAT4);
  telefono perso, storia del gruppo per chi entra dopo, sicurezza in più (decisioni 2/12, NET2).
- *Fatto ma mai provato sui telefoni*: telefono che riceve alla riaccensione, centinaia di messaggi, chat durante un
  invio grosso, suono dei messaggi ascoltato a orecchio.
- *Stato da verificare*: numero dei non letti sull'icona dell'app (CHAT5); prototipo dell'interfaccia fatto vedere
  prima all'utente (la chat è stata costruita subito).

## Difetti noti

1. **Messaggio perso sul Poco: «SecondaProvaPoco» (3/12).** *Difetto noto*, mai riprodotto (nessun tentativo scritto
   nelle fonti). È uno dei difetti urgenti scelti dall'utente il 3/12 ([[Syncro Flow - Panoramica]]).
   - **Che cosa è scritto.** Una riga sola, tra gli «Aperti» della CRONOLOGIA «3 dicembre 2026, mattina (3)»: il
     messaggio «SecondaProvaPoco» (06:32) «non risulta arrivato sul Poco». La prima stesura della voce (commit
     `4587cfe`, poi riscritta) diceva: «Lo stesso APK (`a27ea1c`) è installato su S25 e Poco. Il messaggio
     «SecondaProvaPoco» (06:32, S25) non risulta sul Poco: da controllare»; e tra gli aperti: il pop-up di un
     messaggio in arrivo sul Poco non era ancora stato provato.
   - **Fatti vicini, causa non accertata.** Le 06:32 cadono tra `1d8848a` (06:25) e `0fc7b09` (06:44), la correzione
     per cui sul Poco (Android 12) pop-up e bolla non comparivano: riguarda l'avviso, non la consegna. Il servizio non
     conserva i messaggi: senza app viva sul Poco non arriva niente. La strada internet con la coda nuova non era mai
     stata provata sui telefoni (`rete-resoconto.md`). Le prove dopo (07:36, 08:11) sono riuscite, con altri messaggi.
   - **Che cosa non è scritto.** Chi l'ha mandato: «(06:32, S25)» si può leggere «dall'S25» o «visto sull'S25», e il
     nome non aiuta («ProvaTestaPoco» è partito dal Poco). Quale APK c'era alle 06:32 (`a27ea1c` è delle 06:51). Per
     quale strada (Wi-Fi, internet, ponte), se l'app sul Poco era aperta, che spunte vedeva chi l'ha mandato, se manca
     dalla conversazione o è mancato solo l'avviso, se è arrivato più tardi.
2. **Intestazione sbagliata**: dice «da remoto, via internet» anche quando il messaggio passa da un collega ponte (la
   pagina Team dice giusto «tramite Sara»). *Difetto noto* (`rete-resoconto.md`, «Aperto»).

## Decisioni prese

**Dall'utente:**
- 23/11: la Chat resta, con l'icona in Home (ticket 30). 1/12: chat «come WhatsApp» (messaggi, audio, foto, video,
  prodotti, gruppi); interfaccia «da rifare completamente».
- 1/12 notte: «end-to-end», cioè cifrata tra chi manda e chi riceve; «pop-up, lascia stare»; la chat si costruisce
  subito e si prova su S25 e Poco.
- 3/12: la bolla la disegna l'app su tutti i telefoni, S25 compreso («mattina (4)»). Il pop-up fatto il 3/12 è detto
  «richiesta dell'utente» solo in un commento del codice: da verificare con l'utente.

**Scelte dell'agente, mai riviste dall'utente** (righe del 2/12, ramo `claude/chat-whatsapp-121af2`; quelle del 3/12
su pop-up e bolla non sono registrate). Elenco: [[Syncro Flow - Decisioni da rivedere]].
- strada su internet: Supabase «broadcast» su canali pubblici, senza tabelle; il servizio non conserva niente;
- cifratura `tweetnacl` con chiavi fisse per telefono; telefono perso: i messaggi non tornano;
- chi entra in un gruppo vede solo i messaggi da quel momento; il titolare legge solo le conversazioni in cui è
  dentro; i gruppi li crea chiunque.

## Domande aperte per l'utente

- D12 — Il titolare deve leggere tutte le chat di lavoro o solo quelle dove è dentro?
- D13 — Chi può creare un gruppo: tutti o solo titolare e responsabile?
- D14 — Messaggi a telefono spento: sì a una tabella su Supabase con le sole buste chiuse?
- D15 — Telefono perso: serve una copia della chiave o un secondo titolare?
- D16 — Messaggi cancellabili o modificabili? Per quanto tempo si tengono foto e video?

## Codice e grafo

- Schermate: `src/screens/chat/` (lista, conversazione, gruppo, bolla); contesto `contexts/ChatContext.tsx`.
- Logica senza React in `utils/chat/` (motore `engine.ts`, `crypto.ts`, `wire.ts`, `storage.ts`, `notify.ts`); servizi in
  `src/services/chat/` (`broadcastTransport`, `lanTransport`, `identity`, `notify`, `teamLink`).
- Android: `android/app/src/main/java/com/redako35/syncroflow/` → `notify/ChatHeads.kt`, `notify/NotifyModule.kt`,
  `BubbleActivity.kt`, `HeadChatActivity.kt`, `SharedHostDelegate.kt`.
- Grafo: `graphify path "ChatThreadScreen.tsx" "ChatEngine"` e `graphify explain "ChatHeads.kt"`.

## Ticket e fonti

- [Ticket 30](../../piani%20di%20implementazione/funzionalita/issues/30-chat-e-team.md) (difetti della vecchia chat),
  [Ticket 37](../../piani%20di%20implementazione/funzionalita/issues/37-chat-come-whatsapp.md)
- [chat-prima-versione](../../piani%20di%20implementazione/funzionalita/chat-prima-versione.md),
  [rete-resoconto](../../piani%20di%20implementazione/funzionalita/rete-resoconto.md),
  [invito-e-collegamento](../../piani%20di%20implementazione/funzionalita/invito-e-collegamento.md),
  [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md) (CHAT2-CHAT5),
  [richieste del 1° dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md)
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voci «3 dicembre 2026, mattina (2)», «(3)», «(4)»;
  [DECISIONI_DA_RIVEDERE](../../piani%20di%20implementazione/DECISIONI_DA_RIVEDERE.md), righe del 2/12

Aree collegate: [[Area 12 - Chiamate]], [[Area 13 - Team operatori e profilo]], [[Area 14 - Compiti]],
[[Area 15 - Rete e telefoni]], [[Area 18 - Notifiche suoni e permessi]]
