# Chat come WhatsApp: messaggi, audio, foto, video e condivisioni

Tipo: prototipo (da far vedere) + proposta. Stato: **aperto** (1° dicembre 2026). **Secondo blocco indicato
dall'utente.** Mappa: [`../map-4.md`](../map-4.md). Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md),
punto A. Viene da [`30-chat-e-team.md`](30-chat-e-team.md). **Assorbe le fette CHAT1, RIC1, RIC2, RIC3** di `map-3.md`.
Le chiamate sono nel ticket [`38-chiamate-audio-e-video.md`](38-chiamate-audio-e-video.md).

## Richiesta dell'utente

> «La chat dovrebbe funzionare anche come WhatsApp. Oltre a fare l'inventario, condividere l'inventario, i prodotti,
> oppure automazioni, eccetera. Dovrebbe permettere anche mandare audio, messaggio, mandare foto, mandare video.»

Interfaccia «da rifare completamente»: «l'UI UX è pessimo, oltre ai bug che hanno».

## Che cosa c'è adesso (letto nel codice il 1/12)

- **È una demo su un telefono solo.** Si apre solo da Impostazioni › Rete del negozio › «Apri la Chat»
  (`StoreNetworkScreen.tsx:280`); in Home non c'è.
- Il testo si scrive e resta (ultimi 100 messaggi in `chat_messages`, **non divisi per spazio**, `ChatScreen.tsx:47,70`).
- Il pulsante della card manda una card **finta** coi primi 3 prodotti (`:85-104`); «Sposta» e «Vendi» mostrano solo
  un avviso «eseguito» (`:106-108`); «Approva» sposta sempre in `vetrina` (`:120`).
- **Nessun mittente** nei messaggi. Niente audio, foto, video, file.
- Messaggi doppi ancora presenti (CT02): `sendText` avvisa due volte (`ChatScreen.tsx:79-81`).
- Tra telefoni i messaggi passerebbero dal centro della rete locale, ma l'aggancio con ogni probabilità non regge
  (ticket 36). Nessuna strada via internet.
- **Librerie già nell'app**: `expo-audio`, `expo-video`, `expo-av`, `expo-camera`, `expo-image-picker`,
  `expo-document-picker`, `expo-file-system`, `expo-media-library`, `react-native-compressor`, `react-native-share`,
  `expo-notifications` (mai usata). Mancano quelle per le chiamate.

## Proposta

La chat è la stanza degli operatori dello spazio di lavoro. I messaggi viaggiano sulle stesse due strade dell'inventario
(ticket 36), quindi arrivano anche a chi è lontano e partono da soli quando torna la rete.

- **Conversazioni**: «Tutti» (lo spazio), a due, gruppi con nome.
- **Messaggio**: id, conversazione, mittente (operatore del ticket 35), ora, tipo, contenuto, risposta a, stato
  (in attesa, inviato, consegnato, letto).
- **Tipi**: testo; foto; video; audio (tieni premuto per registrare); file; **cose dell'app**: prodotto, più prodotti
  (una selezione dell'Inventario), posizione o scaffale, automazione, documento (ticket 41), richiesta «Trasferisci».
- **Le cose dell'app sono vive**: la card di un prodotto mostra lo stato di adesso (posizione, venduto) e si apre sulla
  Scheda; un'automazione si prova o si aggiunge alle proprie; una richiesta si accetta **una volta sola** e scrive in
  Cronologia chi l'ha chiesta e chi l'ha eseguita.
- **Allegati**: copiati nella memoria dell'app, compressi (foto WebP, video ridotto), miniatura subito; il file grande
  parte dopo e si riprende se cade la rete.

## Fette

### CHAT2 — chat nuova col testo vero (dopo OP1; tra telefoni dopo NET2 o NET3)

Prototipo dell'interfaccia da far vedere prima. Poi: icona in Home col numero dei non letti; elenco delle conversazioni;
bolle con avatar e nome; risposta a un messaggio; storia **per spazio**; mittente; niente doppi; via le parti finte
(card demo, «eseguito», `vetrina`); stati del messaggio; ricerca nella conversazione.

### CHAT3 — foto, video, audio, file (dopo CHAT2)

Fotocamera e galleria, registrazione vocale con l'onda e l'ascolto, video con anteprima, file. Compressione, invio a
pezzi con ripresa, visore a tutto schermo, «Salva nel telefono».

### CHAT4 — cose dell'app e richieste (dopo CHAT2; i documenti dopo il ticket 41)

«Condividi in chat» dalla Scheda, dalla selezione dell'Inventario, da un'automazione, da una posizione, da un
documento. Richiesta «Trasferisci» eseguita una volta sola; automazioni «Invia a collega» e «Ricevi» col confronto;
automazioni condivise tra operatori.

### CHAT5 — notifiche dei messaggi (dopo NOT1 del ticket 44)

Avviso con suono scelto in Suoni e notifiche; il tocco apre la conversazione; non letti sull'icona. Con l'app chiusa
serve un servizio di notifiche esterno: vedi il ticket 44.

## Verifica

- Jest: stati del messaggio, niente doppi con la stessa operazione ricevuta due volte, richiesta accettata una volta.
- Prova web con due finestre e il centro finto.
- Due telefoni: testo nei due versi, con la chat chiusa, senza internet, da lontano; foto, video di 30 s, vocale;
  richiesta accettata; rete che cade a metà di un video.

## Da confermare con l'utente

- Il prototipo dell'interfaccia (si fa vedere prima di costruire).
- Per quanto tempo si tengono foto e video (spazio sul telefono e sul cloud).
- Messaggi che si possono cancellare o modificare dopo l'invio: sì o no.
