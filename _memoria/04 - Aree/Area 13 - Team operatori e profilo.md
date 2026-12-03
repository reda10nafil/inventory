---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 13 - Team operatori e profilo"
stato: "In uso sui telefoni, con difetti noti; profilo e operatori dello spazio fatti in parte"
fonti_lette: "2026-12-03"
---
# Area 13 - Team operatori e profilo

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 13 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Dice chi lavora nell'app. Ogni telefono ha un profilo: nome, foto, telefono, ruolo. Il titolare crea un team, invita
le persone con un QR, un codice o un link (senza account né password), dà ruoli e permessi e decide chi può collegarsi
da fuori. Tutti vedono chi è in linea. Sta in Impostazioni › Persone e telefoni: «Accesso» e «Team e collegamento».

## Aggiornamento del 3 dicembre, pomeriggio (`claude/admiring-murdock-622b10`)

- Avatar con la foto del profilo in Home (tocco → Accesso) e in ogni riga della Cronologia: *fatto*, provato sul web. Mancano Scheda e Rete.
- **Prova sul Poco (3/12, APK `23a34e1`)**: avatar «Profilo di Mario» in Home e titolo intero; foto nelle righe della Cronologia.

## Fatto e verificato

**Provato sui telefoni, 2/12** (S25 Ultra del titolare, «Sara»; Poco X3 Pro, «Mario», operatore la mattina e poi
responsabile; computer con l'app web, operatore). Fonte: `invito-e-collegamento.md`.
- Team creato sull'S25 e ingresso del Poco col QR, fatti dall'utente (08:22-08:25). Più tardi tre dispositivi nello
  stesso team: S25, Poco e computer entrato col codice; messaggio dal computer consegnato.
- Permesso «fuori dal negozio» (No / Per oggi / Sempre): dato prima, tolto e chiesto al momento; la risposta, anche
  il no, si legge su S25 e Poco (08:22-09:13).
- «Togli dal team» fatto dal titolare sull'S25 e rientro del Poco col link (09:05-09:13).
- Foto del profilo ai colleghi in Team e Chat, toccata si apre grande: foto di Sara vista sul Poco (09:26).
- In linea, raggiungibile, ultimo accesso: S25 e Poco (10:05-10:16); Poco a schermo spento per 10 minuti ancora
  «Raggiungibile», letto dal computer (versione p, dalle 13:21); ultimo accesso giusto (versione r, 14:18).
- Permessi decisi dal titolare (versione q): dal Poco «Invita un operatore», il codice arriva dall'S25 in meno di
  8 s; con «Gestire le persone» acceso il Poco dà «Per oggi» al computer. Sul Poco il ruolo è in sola lettura.

**Provato solo sul computer (app web).** ACC1, 24/11: voce «Accesso», profilo, quattro ruoli, tabella dei permessi,
azioni spente col motivo, autore in Cronologia (prova `acc1-accesso.cjs`, 6 scenari, su `:8083`; CRONOLOGIA, voce
ACC1). Il 2/12, nel browser: Team con una riga per persona, foto grande nitida, Accesso nel team.
**Solo test automatici.** `roles.test.ts`, `profile.test.ts` (24/11); regole del team, ingresso, elenco e permessi
(jest 916/916 al 2/12). Con Supabase vero, dal computer: ingresso 484 ms, richiesta 122 ms, permesso 187 ms.

## Che cosa manca

- **Profilo che si vede ovunque (OP1).** Avatar in Home, Cronologia, Scheda e Rete: *Fatto in parte*, c'è solo in
  Chat e Team. Nome chiesto al primo avvio: *Fatto in parte*, oggi «Come ti chiami?» compare solo aprendo la Chat.
  Schermata Profilo rifatta (foto grande, ruolo, «Le mie attività di oggi»): *Non iniziato*.
- **Operatori dello spazio (OP2).** Nome e foto di adesso in ogni evento, nome che resta dopo che la persona è stata
  tolta; team e chiave della chat legati all'account cloud e non al telefono (anche NET2); più operatori sullo stesso
  telefono col PIN (domanda aperta). Tutto *Non iniziato*.
- **Permessi nel resto dell'app** (ticket 32, OP2): automazioni, «Spostato», «Carico» e «Scarico» dell'Azione
  rapida, «Sposta in categoria», schermate aperte da un link. *Non iniziato*.
- **Delegati.** «Togli dal team» e cambio di ruolo fatti da un delegato, ingresso col codice di un Responsabile:
  *Fatto ma mai provato sui telefoni* (c'è solo il test jest).
- **Primo tocco su «Entra nel team»** aperto da un link, che non ha fatto niente: *Stato da verificare*.
- **Dalle scelte del 2/12**, tutto *Non iniziato*: recupero del team se si perde il telefono del titolare; codice
  d'invito corto (serve una tabella su Supabase e il sì); nascondere l'ultimo accesso; foto più grande, a pezzi.

## Difetti noti

1. **Foto del profilo che non compare** (tra i difetti urgenti scelti dall'utente; nell'elenco *Fatto in parte*).
   L'1/12 l'utente ha scritto che il profilo «non mostra le foto».
   - **Risolto, caso del Poco (2/12).** Accesso › «Scegli una foto» diceva solo «Serve il permesso per le foto…»:
     il permesso era negato e non si apriva nessuna finestra (riprodotto con la versione h). Ora si apre il
     selettore di foto del sistema, che non chiede permessi: provato sul Poco X3 Pro con le versioni i e m.
   - **Risolto insieme.** La foto va ai colleghi e compare in Team e Chat (`ff22dab`). Le foto nuove sono a 480 px
     (400 o 320 se non stanno nella busta), non più a 160: quella di Mario scelta con la m è nitida sull'S25.
   - **Resta.** I casi dell'elenco (foto grande, dalla fotocamera, dopo «Svuota cache» di Android) non sono mai
     stati riprodotti. Il ticket 35 dà due ipotesi lette nel codice l'1/12: una foto fuori forma o oltre il limite
     viene tolta in silenzio alla riapertura. La foto è ancora un testo lungo nel profilo e non un file (OP1, *Non
     iniziato*). Quella di Sara sull'S25 è ancora a 160 px, sgranata, finché non la sceglie di nuovo.
2. **Ruolo già scelto e «Togli» da un delegato.** Toccando il ruolo che la persona ha già compare lo stesso «Chiesto
   al telefono del Titolare»; dopo «Togli» chi non è titolare non vede conferma (visto il 2/12, versione q).

## Decisioni prese

**Dell'utente.**
- 24/11: «Accesso Multi-Utente» da rifare da zero. Vuole il profilo dell'operatore con foto, nome e dati, un
  amministratore che gestisce i permessi, e in Cronologia chi ha fatto che cosa.
- 1/12: profilo rifatto «più correttamente», che si veda anche fuori dalla sua schermata, con la foto.
- 2/12, durante le prove: il titolare deve poter dare qualsiasi permesso; niente parola «negozio»; vedere da quanto
  uno è in linea (il come lo ha scelto l'agente). Un account (team) è un'azienda: [[Area 15 - Rete e telefoni]].

**Scelte dell'agente, mai riviste dall'utente** (le più importanti; tutte in [[Syncro Flow - Decisioni da rivedere]]).
- Il team vive nel motore della chat ed è salvato nello spazio del telefono; l'identità è la chiave della chat.
- Il ruolo dato dal titolare vince su quello scelto in Accesso; nessuno diventa Titolare. Chi non è titolare chiede,
  e il telefono del Titolare esegue: se non è raggiungibile la richiesta aspetta.
- Invito `SFTEAM1`: vale 24 ore e una persona sola, niente codice corto. Permesso «fuori dal negozio» in due modi.
- Telefono del titolare perso: il team non si recupera. ACC1 (24/11): senza account i ruoli proteggono dagli
  errori, non da chi vuole aggirarli, e l'autore degli eventi è dichiarato, non verificato.

## Domande aperte per l'utente

- D15 — Telefono perso: serve una copia della chiave o un secondo titolare?
- D18 — Permesso «fuori dal negozio»: vanno bene i due modi (dato prima, o chiesto al momento)?
- D19 — Più operatori sullo stesso telefono col PIN?
- Senza numero (ticket 35 e 36): per entrare basta l'invito col QR o serve un account Google per ogni operatore?

## Codice e grafo

- Profilo e ruoli: `contexts/ProfileContext.tsx` (chiavi `device:v1:profile`, `device:v1:permissions`),
  `utils/profile.ts`, `utils/roles.ts`, `src/lib/profilePhoto.ts`, `components/PermissionNote.tsx`.
- Schermate: `src/screens/settings/AccessScreen.tsx`, `src/screens/team/TeamScreen.tsx`, `components/ui/Avatar.tsx`.
- Team: `utils/chat/team.ts`, `utils/chat/engine.ts`, `utils/chat/wire.ts` (codice `SFTEAM1`),
  `contexts/ChatContext.tsx`, `src/services/chat/identity.ts`, `src/services/chat/teamLink.ts`.
- Android, servizio «Raggiungibile»: `android/app/src/main/java/com/redako35/syncroflow/teamlink/`.
- Grafo: `graphify affected "useProfile()" --depth 1` e `graphify path "TeamScreen.tsx" "ProfileContext.tsx"`.

## Ticket e fonti

- [Ticket 32](../../piani%20di%20implementazione/funzionalita/issues/32-accesso-e-rete-del-negozio.md) (ACC1),
  [Ticket 35](../../piani%20di%20implementazione/funzionalita/issues/35-operatore-profilo-e-identita.md) (OP1, OP2)
- [invito-e-collegamento](../../piani%20di%20implementazione/funzionalita/invito-e-collegamento.md) (prove del 2/12)
- [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md) (OP1, OP2),
  [richieste del 1° dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md) (punto E)
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voce «24 novembre 2026 — Seconda mappa, ACC1»;
  [DECISIONI_DA_RIVEDERE](../../piani%20di%20implementazione/DECISIONI_DA_RIVEDERE.md), righe ACC1 del 24/11 e righe
  del 2/12 di `claude/invito-team-9ed65f` e `claude/correzioni-team-home-194c6e`

Aree collegate: [[Area 11 - Chat]], [[Area 14 - Compiti]], [[Area 15 - Rete e telefoni]],
[[Area 16 - Accesso cloud e primo avvio]], [[Area 17 - Cronologia]], [[Area 18 - Notifiche suoni e permessi]]
