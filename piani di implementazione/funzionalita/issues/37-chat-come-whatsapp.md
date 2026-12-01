# Chat come WhatsApp: messaggi, audio, foto, video e condivisioni

Tipo: prototipo (da far vedere) + proposta. Stato: **aperto** (1° dicembre 2026). **Secondo blocco indicato
dall'utente.** Mappa: [`../map-4.md`](../map-4.md). Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md),
punto A. Viene da [`30-chat-e-team.md`](30-chat-e-team.md). **Assorbe le fette CHAT1, RIC1, RIC2, RIC3** di `map-3.md`.
Le chiamate sono nel ticket [`38-chiamate-audio-e-video.md`](38-chiamate-audio-e-video.md). **Aggiornato la sera del
1/12** (sesto messaggio): gruppi di lavoro, piccolo video, «end-to-end», compiti in chat
([`53`](53-compiti-assegnati-e-passati.md)).

## Richiesta dell'utente

> «La chat dovrebbe funzionare anche come WhatsApp. Oltre a fare l'inventario, condividere l'inventario, i prodotti,
> oppure automazioni, eccetera. Dovrebbe permettere anche mandare audio, messaggio, mandare foto, mandare video.»

Interfaccia «da rifare completamente»: «l'UI UX è pessimo, oltre ai bug che hanno».

Sera del 1/12 (sesto messaggio):

> «…poter mandare audio, poter mandare prodotto, poter mandare immagine, messaggio scritto, poter chiamare, poter fare
> videochiamata, poter registrare un piccolo video, pop-up, eccetera. In base agli operatori, cioè chiamare solo un
> operatore oppure creare una con più operatori, cioè una chat di gruppo oppure chat collettiva per i compiti e per
> lavoro, eccetera. Per cui bisognerà configurarlo abbastanza bene e dovrebbe essere end-to-end, che funziona offline
> first e anche su internet. […] E la chat dovrebbe poter permettere certe cose. Oppure permettere anche di passare i
> compiti mancanti di un operatore a un altro.»

**Risposte della notte del 1/12** (settimo messaggio):

> «end-to-end in modo che venga criptata tra chi mette il messaggio e chi lo riceve. Riguardo il pop-up, lascia stare.
> L'importante è che fai un'applicazione come WhatsApp. Proviamo a crearla adesso. Prova a testarla sul telefono.»

«End-to-end» è confermato; il «pop-up» non si progetta. **La chat si costruisce adesso**, in una sessione a parte,
e si prova su due telefoni (S25 Ultra e Poco).

## Che cosa c'è adesso (letto nel codice il 1/12)

- **È una demo su un telefono solo.** Si apre solo da Impostazioni › Rete del negozio › «Apri la Chat»
  (`StoreNetworkScreen.tsx:280`); in Home non c'è.
- Il testo si scrive e resta (ultimi 100 messaggi in `chat_messages`, **non divisi per spazio**, `ChatScreen.tsx:47,70`).
- Il pulsante della card manda una card **finta** coi primi 3 prodotti (`:85-104`); «Sposta» e «Vendi» mostrano solo
  un avviso «eseguito» (`:106-108`); «Approva» sposta sempre in `vetrina` (`:120`).
- **Il mittente non viene mai scritto.** Il messaggio della schermata ha un posto per chi lo manda (`senderId`,
  `ChatScreen.tsx:29`) ma nessuno lo riempie (`:77`). La tabella `chat_messages` del database ha `sender_id`
  (`src/db/schema.ts:135`), ma le righe le crea solo il telefono che fa da centro, che mette la parola fissa `mesh`
  quando il mittente manca (`meshServer.ts:478`). Corregge il «nessun mittente» scritto prima: il posto c'è, il dato no.
- **Due archivi che non si parlano**: la schermata legge e scrive in AsyncStorage (`ChatScreen.tsx:47, 70`); il centro
  della rete locale scrive nel database WatermelonDB (`meshServer.ts:466-482`), e la sincronizzazione della rete locale
  copierebbe quelle righe nel database degli altri telefoni (`src/db/sync.ts:21, 31, 102`). La schermata quel database
  non lo legge mai.
- **Una stanza sola**: un unico elenco di messaggi (`ChatScreen.tsx:37`). Niente conversazioni a due, niente gruppi.
- **Niente cifratura dei messaggi** (letto la sera del 1/12): il `crypto` che compare in `meshServer.ts:93-110, 770,
  883` serve solo alla stretta di mano del collegamento. I messaggi viaggiano in chiaro sulla rete locale e restano in
  chiaro sul telefono. **Sul cloud la chat non va**: in `backend-auth/` la parola «chat» non compare, e
  `src/db/sync.ts` parla solo col telefono che fa da centro sulla rete locale. Letto nel codice, non provato.
- Niente audio, foto, video, file.
- Messaggi doppi ancora presenti (CT02): `sendText` avvisa due volte (`ChatScreen.tsx:79-81`).
- Tra telefoni i messaggi passerebbero dal centro della rete locale, ma l'aggancio con ogni probabilità non regge
  (ticket 36). Nessuna strada via internet.
- **Librerie già nell'app**: `expo-audio`, `expo-video`, `expo-av`, `expo-camera`, `expo-image-picker`,
  `expo-document-picker`, `expo-file-system`, `expo-media-library`, `react-native-compressor`, `react-native-share`,
  `expo-notifications` (mai usata). Mancano quelle per le chiamate.

## Proposta

La chat è la stanza degli operatori dello spazio di lavoro. I messaggi viaggiano sulle stesse due strade dell'inventario
(ticket 36), quindi arrivano anche a chi è lontano e partono da soli quando torna la rete.

- **Conversazioni**: «Tutti» (lo spazio), a due, gruppi con nome. Dalla sera del 1/12 anche i **gruppi di lavoro**
  (un reparto, un turno, un luogo) e **la conversazione di un compito** (ticket 53): la «chat collettiva per i compiti
  e per lavoro».
- **Da una conversazione si chiama**: una persona sola da quella a due, tutti da quella di gruppo (ticket 38).
- **Messaggio**: id, conversazione, mittente (operatore del ticket 35), ora, tipo, contenuto, risposta a, stato
  (in attesa, inviato, consegnato, letto).
- **Tipi**: testo; foto; video; audio (tieni premuto per registrare); **piccolo video registrato sul momento** (tieni
  premuto, come per l'audio); file; **cose dell'app**: prodotto, più prodotti (una selezione dell'Inventario),
  posizione o scaffale, automazione, documento (ticket 41), richiesta «Trasferisci», **compito** (ticket 53).
- **Le cose dell'app sono vive**: la card di un prodotto mostra lo stato di adesso (posizione, venduto) e si apre sulla
  Scheda; un'automazione si prova o si aggiunge alle proprie; una richiesta si accetta **una volta sola** e scrive in
  Cronologia chi l'ha chiesta e chi l'ha eseguita; un compito si prende o si passa dalla chat.
- **Allegati**: copiati nella memoria dell'app, compressi (foto WebP, video ridotto), miniatura subito; il file grande
  parte dopo e si riprende se cade la rete.

### «End-to-end»: lo leggono solo le persone della conversazione (confermato dall'utente la notte del 1/12)

L'utente: «criptata tra chi mette il messaggio e chi lo riceve». Il messaggio è come una **lettera in busta chiusa**. Chi
la porta (il modem, il telefono che fa da centro, il servizio su internet) la consegna ma non la può aprire; la aprono
solo i telefoni delle persone di quella conversazione. Oggi non c'è niente di tutto questo (vedi sopra).

È un **requisito deciso**: i messaggi nascono già cifrati, perché aggiungerlo dopo vuol dire rifarli. Il modo non è
scelto e nessuna libreria è decisa: lo sceglie la sessione che costruisce CHAT2 (la ricerca era prevista in NET0,
ticket 36). Le cose che la busta chiusa rende più difficili **non sono state chieste all'utente**: la prima versione
prende la scelta più semplice per ciascuna e la scrive in `../../DECISIONI_DA_RIVEDERE.md`:

1. **Telefono perso o cambiato**: i messaggi vecchi tornano solo se c'è una copia di sicurezza protetta o un altro
   telefono della stessa persona.
2. **Operatore nuovo in un gruppo**: vede i messaggi di prima, o solo quelli da quando entra.
3. **Operatore tolto**: da quel momento non deve più leggere; il gruppo cambia serratura.
4. **Il titolare legge tutto?** Con la busta chiusa vera legge solo le conversazioni in cui è dentro. In un'app di
   lavoro può servire il contrario.
5. **Anteprima nell'avviso ad app chiusa**: il servizio che manda l'avviso non può leggere il testo (ricerca NOT4).
6. **Chiamate di gruppo** che passano da un servizio d'appoggio: restano chiuse solo con certi servizi (ricerca CALL0).
7. **Le card vive** (prodotto, compito) mostrano dati dell'inventario, che è di tutto lo spazio di lavoro: quello è
   protetto per spazio (NET2), non per conversazione.
8. **Ricerca nei messaggi**: solo sul telefono.

## Fette

### CHAT2 — chat nuova col testo vero (dopo OP1; tra telefoni dopo NET2 o NET3)

**In costruzione dalla notte del 1/12**, per scelta dell'utente, **prima** di OP1 e di NET1-3: la sessione che la
costruisce fa il minimo di OP1 (nome e identità del telefono) e sceglie una strada tra i due telefoni dopo averla
provata (vedi la nota in `../map-4.md`).

Prototipo dell'interfaccia da far vedere prima. Poi: icona in Home col numero dei non letti; elenco delle conversazioni;
bolle con avatar e nome; risposta a un messaggio; storia **per spazio**; mittente; niente doppi; via le parti finte
(card demo, «eseguito», `vetrina`); stati del messaggio; ricerca nella conversazione. Conversazioni a due e gruppi
(creare, dare un nome, aggiungere e togliere persone). **Prima di cominciare va decisa la «busta chiusa»** (sopra):
i messaggi nascono già nella forma scelta. Un archivio solo al posto dei due di oggi.

### CHAT3 — foto, video, audio, file (dopo CHAT2)

Fotocamera e galleria, registrazione vocale con l'onda e l'ascolto, video con anteprima, **piccolo video registrato
tenendo premuto**, file. Compressione, invio a pezzi con ripresa, visore a tutto schermo, «Salva nel telefono».

### CHAT4 — cose dell'app e richieste (dopo CHAT2; i documenti dopo il ticket 41)

«Condividi in chat» dalla Scheda, dalla selezione dell'Inventario, da un'automazione, da una posizione, da un
documento. Richiesta «Trasferisci» eseguita una volta sola; automazioni «Invia a collega» e «Ricevi» col confronto;
automazioni condivise tra operatori. La card del compito e la conversazione del compito sono la fetta **LAV3** del
ticket 53.

### CHAT5 — notifiche dei messaggi (dopo NOT1 del ticket 44)

Avviso con suono scelto in Suoni e notifiche; il tocco apre la conversazione; non letti sull'icona. Con l'app chiusa
serve un servizio di notifiche esterno: vedi il ticket 44. Il «pop-up» l'utente ha detto di lasciarlo stare (notte
del 1/12): qui resta l'avviso normale del messaggio.

## Verifica

- Jest: stati del messaggio, niente doppi con la stessa operazione ricevuta due volte, richiesta accettata una volta.
- Prova web con due finestre e il centro finto.
- Due telefoni: testo nei due versi, con la chat chiusa, senza internet, da lontano; foto, video di 30 s, vocale;
  richiesta accettata; rete che cade a metà di un video.

## Da confermare con l'utente

- Il prototipo dell'interfaccia (si fa vedere prima di costruire).
- Per quanto tempo si tengono foto e video (spazio sul telefono e sul cloud).
- Messaggi che si possono cancellare o modificare dopo l'invio: sì o no.
- ~~«End-to-end»: che cosa vuol dire.~~ **Risposto** la notte del 1/12: cifrata tra chi manda e chi riceve. Restano
  **da chiedere le otto scelte** elencate sopra, a partire dalla quarta (il titolare legge tutto o no): la prima
  versione prende la più semplice e la segna tra le decisioni da rivedere.
- ~~«Pop-up».~~ **Risposto** la notte del 1/12: «lascia stare».
- Chi può **creare un gruppo**: tutti, o solo titolare e responsabile.
