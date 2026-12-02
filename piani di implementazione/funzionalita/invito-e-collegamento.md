# Invito nel team e collegamento dei telefoni (OP2 + NET3 minimo)

Sessione del 2 dicembre 2026, branch `claude/invito-team-9ed65f` (tagliato da `9ce1c40`, chat prima versione).
Ticket: [`issues/35-operatore-profilo-e-identita.md`](issues/35-operatore-profilo-e-identita.md) (OP2),
[`issues/36-telefoni-collegati.md`](issues/36-telefoni-collegati.md) (NET3). Decisioni prese senza l'utente: in fondo a
[`../DECISIONI_DA_RIVEDERE.md`](../DECISIONI_DA_RIVEDERE.md), righe del 2/12 di questo branch. Nessuna modifica al
progetto Supabase.

## Che cosa c'è adesso

**Per l'utente.** Impostazioni › Persone e telefoni › **Team e collegamento** (anche dall'icona in alto nella Chat).

- **Titolare**: «Crea il team» (nome del team) → «Invita un operatore»: QR, codice da copiare, link
  `syncroflow://team/join?code=…`, «Manda». L'invito vale 24 ore e una persona sola, poi se ne crea uno nuovo da solo.
- **Operaio**: «Hai un invito?» → legge il QR o incolla codice o link, scrive il suo nome, «Entra nel team». Niente
  account e niente password. Il ruolo lo dà il titolare (diventa il ruolo del profilo in Accesso).
- **Persone del team**: nome, ruolo, «Fuori dal negozio: sì/no», e come è collegato adesso: «Sul Wi-Fi», «Da internet»,
  «Non collegato» (con la spiegazione sotto l'elenco). Il titolare tocca una persona: ruolo, permesso fuori dal negozio
  (No / Per oggi / Sempre), «Togli dal team».
- **Permesso fuori dal negozio** in due modi: il titolare lo dà prima, oppure l'operaio tocca «Chiedi il permesso al
  titolare» e il titolare risponde «Sì, per oggi», «Sempre» o «No». La risposta (anche il no) compare nella chat tra i
  due, su tutti e due i telefoni, e nella scheda «Fuori dal negozio» dell'operaio.
- **Collegamento**: stato del Wi-Fi del negozio (indirizzo del telefono, quanti colleghi collegati), «Cerca i colleghi
  sul Wi-Fi» (dice sempre com'è andata), interruttore «Internet» per telefono.
- In chat compaiono da soli i colleghi del team. Il vecchio QR della chat non c'è più.
- **Foto del profilo**: quella messa in Accesso (320 px) compare ai colleghi del team (Team e Chat) al posto della
  lettera; toccata si apre grande. Chi l'aveva scelta prima (160 px, sfocata) la deve scegliere di nuovo.
- **In linea / ultimo accesso**: pallino verde o grigio sull'avatar (Team, elenco chat, intestazione della chat) e la
  scritta «In linea» o «Ultimo accesso oggi alle 09:12».
- **Riapertura**: dall'icona o dalle app recenti l'app riparte dalla Home; un invito toccato in un messaggio apre il Team
  anche se il sistema aveva chiuso l'app.

**Come funziona dentro.**

| Pezzo | File | Che cosa fa |
| --- | --- | --- |
| Regole del team | `utils/chat/team.ts` | chi è nel team, chi può usare internet, scritte dei permessi |
| Motore | `utils/chat/engine.ts` | `join` (ingresso col codice), `roster` (elenco del titolare, versione crescente), `ask` (richiesta), risposta nel `roster` (`answeredAt`) |
| Codice e controlli | `utils/chat/wire.ts` | codice `SFTEAM1`, link, lettura sicura di ogni busta |
| Wi-Fi: regole | `utils/chat/lan.ts` | stretta di mano con la prova della chiave, righe JSON, indirizzi da provare |
| Wi-Fi: prese | `src/services/chat/lanTransport.ts` | ascolto sulla porta 47821, collegamenti, ricerca sulla rete /24 |
| Internet | `src/services/chat/broadcastTransport.ts` | Supabase Realtime broadcast, come la chat; si ricollega quando il telefono cambia rete |
| Foto | `utils/chat/engine.ts` (`photo`), `components/ui/Avatar.tsx` | foto ai colleghi, foto toccabile |
| Strade | `contexts/ChatContext.tsx` | prima il Wi-Fi, poi internet se il permesso c'è e l'interruttore è acceso |
| Schermata | `src/screens/team/TeamScreen.tsx` | tutto quello sopra |

Regola di internet: passa solo se **tutti e due** i telefoni hanno il permesso (il titolare sempre). Passano sempre:
ingresso col codice, richiesta del permesso, elenco del team mandato dal titolare, conferme. Chi riceve scarta le buste
arrivate da internet che non dovevano passare.

## Provato

**Con Jest** (60 file, 907 prove verdi al 2/12, tsc senza errori): codice d'invito, stretta di mano (impostore, prova riflessa, numeri
vecchi), regole del team, ingresso, elenco, permessi, richiesta e risposta (anche il no), telefoni della prima versione.

**Con Supabase vero** (`scripts/chat-prova-supabase.test.ts`, dal computer): ingresso 484 ms, richiesta 122 ms,
permesso 187 ms, messaggio in attesa consegnato 358 ms; chi spia il canale vede 32 buste e nessun testo.

**Sui due telefoni** (S25 Ultra = Sara, titolare; POCO X3 Pro = Mario, operatore), build `7592c9a`, 2/12 mattina:

| Prova | Esito |
| --- | --- |
| Team creato sull'S25, Mario entra col QR | fatto dall'utente, 08:22-08:25; Mario vede «Operatore» anche in Accesso |
| Ricollegamento sul Wi-Fi dopo l'aggiornamento | Poco → S25 in 0,2 s, da solo |
| Messaggio solo Wi-Fi, «Internet» spento su tutti e due | Poco → S25 «Consegnato» poi «Letto»; S25 → Poco «Letto». Sottotitolo «Sul Wi-Fi del negozio · cifrata» |
| Poco senza Wi-Fi (sui dati), col permesso «per oggi» | S25 → Poco arriva da internet («Da internet · cifrata»), «Letto» |
| Poco senza Wi-Fi, permesso tolto («No») | il messaggio dell'S25 resta «In attesa di partire»: non passa da internet |
| Richiesta al momento | Mario tocca «Chiedi…», sull'S25 compare la scheda; «Sì, per oggi»; il messaggio fermo parte da internet e risulta «Letto» |
| Wi-Fi che torna | il Poco prende un indirizzo nuovo (.121) e si ricollega all'S25 in 0,2 s |

Messaggi di prova rimasti nella chat Sara-Mario: «Prova solo Wi-Fi dal Poco», «Risposta solo Wi-Fi da Sara», «Da
internet con permesso», «Senza permesso».

**Problemi visti nella prova, corretti in `a193042`** (riprovati sui telefoni, tabella sotto):

- la risposta del titolare ci ha messo **45 s** ad arrivare al Poco: passato da Wi-Fi a dati, il suo collegamento a
  internet era morto e nessuno lo rifaceva. Ora si rifà appena il telefono cambia rete;
- l'S25 ha creduto per **~65 s** che il Poco fosse ancora sul Wi-Fi: ora ~30 s;
- un «no» uguale al permesso di prima non arrivava all'operaio; la risposta non si vedeva da nessuna parte;
- «Cerca i colleghi sul Wi-Fi» non diceva niente se erano già tutti collegati;
- l'app riaperta dal sistema tornava sempre nella chat: ricordava il link con cui era stata aperta la prima volta
  (`syncroflow://chat`). Ora riparte dalla Home. Non era un crash: il Poco non ne ha registrati (solo gli arresti delle
  installazioni).

**Seconda prova sui telefoni** (versione `a193042`, 2/12 09:05-09:13):

| Prova | Esito |
| --- | --- |
| «Cerca i colleghi sul Wi-Fi» | sotto il pulsante: «Collegati sul Wi-Fi: Mario.» |
| Sara mette «No» dalla scheda di Mario | sul Poco in meno di 3 s: «Fuori dal negozio: no» e «Ultima risposta di Sara: no… (alle 09:05)» |
| Mario chiede, Sara risponde «No» dalla richiesta | Poco: «Richiesta mandata: aspetto la risposta di Sara.»; S25: «Risposta mandata a Mario: no…»; Poco: «Ultima risposta…» e in chat «Sara ha risposto no: ti colleghi solo sul Wi-Fi del negozio» |
| App chiusa dal sistema e riaperta dall'icona | si apre sulla Home (prima: nella chat) |
| Poco esce dal Wi-Fi | l'S25 se ne accorge in 25 s (prima 65 s) |
| Poco sui dati, Sara dà «Per oggi» | arriva al Poco in ~6 s (prima 45 s) |
| Poco sui dati scrive a Sara | «Consegnato», sottotitolo «Da internet · cifrata» |
| Sara toglie Mario | Poco subito: «Sei stato tolto dal team «team»» |
| Mario rientra col link `syncroflow://team/join?code=…` | la schermata chiede «Entrare nel team «team» di Sara?»; dopo «Entra nel team» dentro in meno di 3 s. Il primo tocco non ha fatto niente (forse ha solo chiuso la tastiera): da verificare |

Poi `ff22dab`: la **foto del profilo** (Accesso) va ai colleghi del team e compare al posto della lettera in Team e
Chat; toccata si apre grande. Chi rientra dopo essere stato tolto riparte con «Fuori dal negozio: no» (nella prova
sopra Mario aveva ritrovato «per oggi»). Provato alle 09:26 (APK `SyncroFlow-team-2dic-d.apk`): la foto di Sara
compare sul Poco e toccata si apre grande. È sfocata perché Accesso la salva a 160 px; Mario non ha foto, resta la «M».

**Terza prova (2/12, 10:05-10:16, APK `SyncroFlow-team-2dic-f.apk`, `996b24a`):**

| Prova | Com'è andata |
| --- | --- |
| Link `syncroflow://team` con l'app chiusa del tutto (Poco) | prima: l'app si chiudeva (hook dopo il `return` di TeamScreen, corretto in `996b24a`); ora apre il Team |
| Icona dopo che il sistema ha chiuso l'app | apre la Home |
| Link con l'app chiusa dal sistema ma tra le recenti | apre il Team (prima apriva la Home) |
| Tutti e due aperti sul Wi-Fi | «In linea» su tutti e due, pallino verde |
| Poco alla schermata Home | sull'S25 Mario «Fuori linea, Ultimo accesso oggi alle 10:10» in meno di 6 s |
| Poco riaperto | «In linea» in meno di 5 s |
| Poco senza Wi-Fi (dati mobili), app aperta | resta «In linea» per 2 minuti, strada «Da fuori» (internet) |
| Poco alla Home sui dati | «Fuori linea, Ultimo accesso oggi alle 10:16» in 8 s |

Foto a 320 px: non provata sui telefoni. Sul Poco la scelta della foto ha chiesto il permesso di Android per le foto e
non l'ho dato io; la foto di Sara sull'S25 è ancora quella da 160 px finché non si sceglie di nuovo in Accesso.
Le scritte «Wi-Fi negozio» / «Da fuori» e l'interruttore «Collegarsi anche da fuori» (`ed030fd`, APK
`SyncroFlow-team-2dic-h.apk`) sono installate su tutti e due i telefoni alle 10:50 e si vedono sul Poco.

**Non provato:**

- un modem **senza internet** vero: la prova «solo Wi-Fi» è stata fatta spegnendo l'interruttore Internet dell'app;
- messaggi **con lo schermo spento** o l'app in secondo piano: da internet il messaggio è arrivato solo quando il Poco è
  stato riacceso (serve l'avviso ad app chiusa, vedi sotto);
- tre telefoni o più; un modem con l'isolamento dei dispositivi;
- il primo tocco su «Entra nel team» aperto da un link (vedi sopra).

**Limite noto, da correggere**: «Da internet» vuol dire «la strada è aperta», non «l'altro telefono c'è adesso». Alle
09:00 l'S25 mostrava Mario «Da internet» mentre sul Poco l'app era chiusa. Per saperlo servirebbe un «ci sono» ogni tanto
anche da internet.

## Osservazioni dell'utente (2/12, durante la prova) e che cosa manca

1. *«Cerca i colleghi sul Wi-Fi» non dà segno* → corretto (esito sempre scritto sotto il pulsante).
2. *La risposta al permesso (sì per oggi, sempre, no) non dà conferma e l'altro non la legge* → corretto: riga di
   conferma per il titolare, frase nella chat per tutti e due, «Ultima risposta» nella scheda dell'operaio. In più il
   ritardo di 45 s.
3. *Sul Poco l'app si riapre sempre nella chat* → corretto (vedi sopra).
4. *Team e collegamento poco chiaro* («Sara titolare non raggiungibile», «Mario operatore da lontano no», non si capisce
   come collegarli) → scritte nuove e spiegazione sotto l'elenco. Molti stati strani di quel momento li ho causati io con
   la prova (Internet spento, Wi-Fi del Poco tolto, permesso messo a «No»).
5. **Avvisi e suoni della chat**: oggi nessun avviso a comparsa né suono, e la chat non è in Impostazioni › Suoni e
   notifiche. Lavoro a parte (ticket 44, CHAT5): servono gli avvisi ad app chiusa, quindi un servizio di notifiche.
6. **Primo avvio di un telefono nuovo**: scegliere tra «Accedi con Google», «Registrati con Google» ed «Entra con
   l'invito» (codice o QR del titolare). Oggi l'invito si apre solo da Impostazioni o dal link. Lavoro a parte, legato
   agli account (ACC3) e al team.
7. **Telefoni sincronizzati**: prodotti, automazioni, movimenti non passano ancora tra i telefoni del team. Servono
   «corsie» che portino i cambiamenti senza doppioni e senza errori, e il coordinamento del lavoro tra operatori. È
   NET1: grande, da mappare prima (le strade Wi-Fi e internet di questo branch si possono riusare); se tocca Supabase
   serve il sì dell'utente. Oggi i due telefoni hanno inventari diversi (sull'S25 i 26 prodotti veri, sul Poco altri):
   **al primo collegamento non devono cancellarsi a vicenda**. Prima di provarlo si chiede all'utente quale tenere o se
   unirli.
8. *Nel team si vede solo la lettera, non la foto del profilo, che dovrebbe aprirsi* → fatto in `ff22dab`.
9. **Chi c'è adesso**: fatto in `6972ba2` (in linea, ultimo accesso). Foto sfocata: corretta nello stesso commit (320 px).

## In che ordine arriva il resto (proposta)

1. **Questo branch**: team, invito, Wi-Fi del negozio e internet col permesso, foto del profilo (fatto e provato sui telefoni).
2. **Inventario uguale su tutti i telefoni del team** (NET1): prima la mappa del lavoro, poi la prima unione (con la
   scelta dell'utente: tenere l'S25, tenere il Poco o unirli), poi i cambiamenti di tutti i giorni sulle stesse strade
   della chat (Wi-Fi prima, internet col permesso), senza doppioni. Poi automazioni e coordinamento del lavoro.
3. **Avvisi e suoni della chat** (ticket 44 / CHAT5): avviso a comparsa, suono, chat in Suoni e notifiche, avviso con
   l'app chiusa.
4. **Primo avvio**: Accedi con Google, Registrati con Google, Entra con l'invito.

## Correzioni del 2 dicembre (branch `claude/correzioni-team-home-194c6e`)

Cinque punti chiesti dopo la prova sui telefoni della versione h: foto sfocate, profilo del Poco, Team illeggibile,
stato «spento» con lo schermo bloccato, Home schiacciata. Scelte in `DECISIONI_DA_RIVEDERE.md` (righe del 2/12 di
questo branch). Schermate in `funzionalita/prova/correzioni-2dic/`.

### Prova nel browser (Expo web, telefono 375×812)

- Home, stile Babilonia e Attuale, 14 prodotti finti: intestazione su una riga, categorie e filtri scorrono via con la
  lista, la lista passa sotto la barra trasparente, l'ultima riga si porta sopra la barra. «Attenzione» col triangolo
  quando ci sono avvisi. Barra della selezione (pressione lunga) sopra la barra delle schede. **OK**
- Cronologia, Automazioni, Aggiungi, Impostazioni: ultimo elemento sopra la barra. **OK**
- Team: creato un team di prova, una riga per persona, niente «negozio»; «Cerca i colleghi sul Wi-Fi» risponde sempre
  (sul web: «c'è solo nell'app del telefono»). **OK**. Il foglio dei permessi e lo stato «Raggiungibile» servono un
  secondo telefono: solo sui telefoni.
- Foto grande: foto da 320 px toccata nel Team, si apre a misura limitata e nitida. **OK**
- Accesso nel team: ruolo in sola lettura con la frase giusta. **OK**
- jest 911/911, `tsc` 0, regola degli hook di React senza errori sui file toccati.

### Prima, sui telefoni (versione h)

- S25 e Poco: Home con i tre riquadri, filtri e lista schiacciata (`s25-home-prima.png`, `poco-home-prima.png`).
- Poco, Scanner NFC: «Inserisci Manualmente» sotto i tasti di navigazione (`poco-scanner-prima.png`).
- Poco, Accesso › «Scegli una foto»: «Serve il permesso per le foto…», nessuna finestra (permesso foto negato,
  `poco-foto-prima.png`). Riprodotto.

### Dopo, sui telefoni e sul computer (versioni i, k, l, m)

APK in `Desktop\APK\` (firma verificata con `apksigner`, stessa chiave di sempre): `SyncroFlow-2dic-k-foto.apk`
(`f56ec454…`), `-l-presenza.apk` (`2457e85c…`), `-m-tastiera.apk` (`7241c4b3…`). Alla fine sui due telefoni c'è la
**m** (impronta controllata sul telefono).

Attenzione, due cose successe durante le prove:
- la k sul Poco non era entrata: l'installazione aspettava la finestra di Play Protect («Vuoi inviare l'app…?»).
  Dalle 11:30 alle 12:02 il Poco aveva la **i**; alle 12:02:59 un'installazione rimasta appesa da un'altra sessione ha
  messo la **h** (vecchia). Ogni installazione sul Poco ora si sblocca con «Non inviare».
- un'altra installazione appesa dalle 08:13 (`install -r SyncroFlow-team-2dic-b.apk` verso l'S25) aspettava solo la
  stessa finestra: fermato quel processo `adb` (non il server).

Risultati:
- Poco, Accesso › «Cambia la foto»: selettore di foto del sistema, nessun permesso chiesto (versioni i e m). **OK**
- Foto grande sull'S25: tutte nello stesso quadrato. Sara (160 px) sgranata con «Foto vecchia a bassa risoluzione…»;
  Mario scelta con la m: nitida, senza avviso (`s25-zoom-mario-m.png`). **OK**. Sara deve scegliere di nuovo la foto.
- Accesso del Poco nel team: ruolo in sola lettura. **OK**
- Team sull'S25: una riga per persona, niente «negozio», foglio dei permessi a fondo pieno. **OK**
- Tre dispositivi nello stesso team: S25 (titolare), Poco (responsabile, stessa rete Wi-Fi), computer (app web,
  operatore, entrato col codice). Senza permesso il computer vedeva gli altri «Mai collegato»; con «Sempre» si vedono
  «In linea · da remoto, via internet». Messaggio dal computer a Sara consegnato (doppia spunta). **OK**
- Sul computer la propria riga dice «Questo dispositivo». **OK**
- Home su S25 e Poco: intestazione su una riga, filtri in cima, barra sospesa e semitrasparente, la lista passa sotto
  (`s25-home-dopo.png`, `poco-home-dopo.png`). **OK**
- Poco, Scanner: pulsanti in fondo sopra i tasti di navigazione (`poco-scanner-dopo.png`). **OK**
- Chat con la tastiera aperta: sulla l la casella finiva sotto la tastiera (S25); con la m sta sopra, su S25 e Poco
  (`s25-chat-tastiera.png`, `poco-chat-tastiera.png`). **OK**
- Presenza, Poco con l'app dietro (versione i, senza wake lock):
  - schermo acceso, 100 s: il computer vede Mario «Raggiungibile · da remoto». **OK**
  - schermo spento: il computer lo vede «Ultimo accesso» subito dopo, mentre l'S25 sul Wi-Fi lo vede ancora
    collegato. **Difetto** (i timer JS fermi a schermo spento; corretto nella l col wake lock).
  - sul computer Sara risultava «In linea» con l'S25 bloccato: le risposte ai «ci sei?» non dicevano «dietro».
    **Difetto**, corretto nella l (test `chi è dietro resta «Raggiungibile»…`).
- Presenza con la l/m (wake lock): sul Poco il log dice «processore tenuto sveglio» e `dumpsys power` mostra
  `PARTIAL_WAKE_LOCK 'SyncroFlow:TeamLink'`; l'S25 resta sveglio dopo 4 minuti a schermo spento. La prova lunga
  (Poco a schermo spento, scollegato, 8 minuti, letta sul computer) è stata interrotta: il Poco è stato riacceso
  dopo 4 min 45 s, senza una lettura del computer in quel tempo. **Da rifare** con il Poco fermo: schermo spento
  10 minuti, poi leggere la scheda Team sul computer (senza ricaricare la pagina) e sull'S25.
- Presenza con la n/o/p (il battito parte dal servizio Android ogni 30 s): Poco con la p, scollegato dalla
  corrente, batteria 30%, schermo spento alle 13:21:15 e mai riacceso (`dumpsys power`: `Asleep`, ultimo spegnimento
  610 s prima della lettura). Il computer, senza ricaricare la pagina, vede Mario «Raggiungibile · da remoto, via
  internet» a 3 min 31 s, 6 min 55 s e 10 min 10 s. Con la m dopo 2 minuti lo vedeva «Ultimo accesso». **OK**
  (consumo di batteria non misurato; l'S25 non letto in questa prova).
- Permessi decisi dal Titolare (versione q, commit 626789c, su entrambi i telefoni): sul Poco Mario (Responsabile)
  vede «Invita un operatore»; toccato, il codice arriva dal telefono di Sara (app aperta, stessa rete Wi-Fi) in meno
  di 8 secondi, con QR, Codice, Link e Manda. In Accesso la tabella mostra le tre voci nuove (Invitare persone,
  Gestire le persone, Gestire ruoli e permessi) e, senza «Gestire ruoli e permessi», Mario la vede senza poterla
  cambiare. **OK**. Non provati sui telefoni: l'ingresso di una persona nuova col codice di Mario (coperto dal test
  `permessi del team decisi dal titolare`), il cambio di ruolo o di permessi chiesto da chi non è titolare.
  Sul computer (Operatore, senza quei permessi), letto nel browser senza ricaricare: niente «Invita un operatore» e
  righe delle persone non toccabili. **OK** (la pagina potrebbe avere ancora il codice di prima, che si comportava
  allo stesso modo). Nota: se si tocca il ruolo già scelto compare lo stesso «Chiesto al telefono del Titolare», e
  dopo «Togli» chi non è titolare non vede conferma.
- Lato del Titolare (S25, col permesso dell'utente): in Accesso le tre caselle nuove si vedono e si cambiano; per il
  Responsabile «Invitare persone» è acceso, gli altri due spenti. Acceso «Gestire le persone» per il Responsabile:
  sul Poco la riga del computer diventa toccabile (quella di Sara no) e il foglio mostra solo «Può collegarsi da
  remoto» e «Togli dal team», senza il ruolo. Mario sceglie «Per oggi»: compare «Chiesto al telefono del Titolare»,
  entro 8 secondi la scelta è applicata e il computer legge «fino alle 23:59». **OK**. Poi rimesso tutto com'era
  («Sempre» per il computer, «Gestire le persone» spento). Non provati: «Togli dal team» e il cambio di ruolo da
  un delegato.
- Ultimo accesso (versione r, commit c4f7ef1): chi si staccava risultava «Mai collegato» perché ogni elenco nuovo del
  Titolare (e l'ingresso nel team) ricreava la scheda dei colleghi senza l'ora dell'ultimo contatto. Dopo la
  correzione: app dell'S25 chiusa dall'installazione alle 13:57; alle 14:18 il computer scrive per Sara «Ultimo
  accesso 20 min fa» e il Poco «Ultimo accesso 21 min fa»; chi è collegato ha «In linea da poco» o «Raggiungibile
  da 22 min». **OK**. Nota: sul Poco l'installazione è rimasta ferma 20 minuti sulla domanda di Play Protect a
  schermo spento («Non inviare»).
- Computer sul Wi-Fi: non si può dal browser (niente connessioni TCP sulla rete locale). Vedi
  `DECISIONI_DA_RIVEDERE.md`. **Limite**, non difetto.

Test automatici: `npx tsc --noEmit` 0 errori; jest 916/916 (60 suite).
Schermate nella cartella `prova/correzioni-2dic/`; nel repository solo quelle senza la foto personale di Sara.
