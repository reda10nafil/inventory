# Chat come WhatsApp — prima versione (CHAT2 + minimo di OP1)

Sessione del 1-2 dicembre 2026, branch `claude/chat-whatsapp-121af2` (tagliato da `claude/suoni-notifiche`).
Ticket: [`issues/37-chat-come-whatsapp.md`](issues/37-chat-come-whatsapp.md), [`issues/36-telefoni-collegati.md`](issues/36-telefoni-collegati.md)
(NET0), [`issues/35-operatore-profilo-e-identita.md`](issues/35-operatore-profilo-e-identita.md) (OP1). Decisioni prese senza
l'utente: in fondo a [`../DECISIONI_DA_RIVEDERE.md`](../DECISIONI_DA_RIVEDERE.md), righe del 2/12.

## Che cosa c'è adesso

**Per l'utente.** In Home, accanto allo Scanner, l'icona della Chat col numero dei messaggi non letti. Dentro:

- **Come ti chiami?** alla prima apertura, se il profilo di Accesso non ha un nome (è il nome che i colleghi vedono).
- **Elenco delle conversazioni**: avatar con le iniziali, nome, ultima riga (con le spunte se è mia), ora, pallino dei non
  letti, la più recente in alto. Riga gialla in alto se manca il collegamento («ciò che scrivi parte appena torna»).
- **Collega un collega**: uno mostra il suo QR (o lo stesso codice in lettere, da copiare o mandare), l'altro lo legge con
  la fotocamera o lo incolla. Basta una lettura: i due telefoni restano collegati. Il codice vale 24 ore e una volta sola.
- **Conversazione**: bolle (mie a destra), ora e spunte dentro la bolla, giorni separati («Oggi», «Ieri»), nei gruppi il
  nome sopra il primo messaggio di fila. Tenere premuto un messaggio: «Rispondi» (citazione sopra lo scritto), «Copia il
  testo», e per i miei lo stato con ogni destinatario.
- **Spunte**: orologio = in attesa di partire; una spunta = preso dal servizio; due = arrivato sul telefono dell'altro;
  due colorate = letto (in un gruppo: letto da tutti).
- **Gruppi**: nome + colleghi già collegati. Chi crea il gruppo presenta i membri tra loro: non serve che si siano letti il
  codice a vicenda. Solo chi l'ha creato cambia nome e membri; chi viene tolto lo vede scritto e non riceve più.
- La vecchia demo (card finte, «eseguito», `vetrina`) non c'è più. In Rete del negozio «Apri la Chat» porta alla chat nuova.

**Come funziona dentro** (dettagli nei commenti dei file):

| Pezzo | File | Che cosa fa |
| --- | --- | --- |
| Motore | `utils/chat/engine.ts` | busta chiusa, fila d'uscita con conferme, niente doppi, stati, gruppi, inviti. Niente React, niente rete: si prova con Jest |
| Cifratura | `utils/chat/crypto.ts` | solo `tweetnacl` 1.0.3 (`nacl.box`); numeri casuali da `expo-crypto`; base64url con `buffer` |
| Controlli | `utils/chat/wire.ts` | ciò che arriva si controlla e si taglia; codice d'invito `SFCHAT1.<chiave>.<invito>.<nome>` |
| Vista | `utils/chat/view.ts` | righe dell'elenco, bolle, ore scritte a mano, avatar |
| Archivio | `utils/chat/storage.ts` | uno solo: `chat:v2:{spazio}:{id}:meta` + un pezzo per conversazione (max 1000 messaggi) |
| Identità | `src/services/chat/identity.ts` | chiave segreta nel portachiavi del telefono (`expo-secure-store`); lettura fallita = chat ferma, mai una chiave nuova |
| Trasporto | `src/services/chat/broadcastTransport.ts` | Supabase Realtime «broadcast», dietro l'interfaccia `ChatTransport` |
| Insieme | `contexts/ChatContext.tsx` | sopra la navigazione: messaggi anche a Chat chiusa; riprova, ritorno in primo piano, rete che torna |
| Schermate | `src/screens/chat/*` | elenco, conversazione, collega, gruppo |

**Busta chiusa.** Ogni cosa che parte (messaggio, «letto», conferma, invito, elenco del gruppo) è cifrata per un solo
destinatario con la sua chiave; in un gruppo parte una busta per membro. Sul servizio passano solo `{v, f, n, c}`: la
chiave pubblica di chi manda, un numero usato una volta e il cifrato. Dentro la busta c'è anche per chi è: una busta
girata a un altro o rimandata indietro si scarta. Le buste di chi non è tra i contatti si scartano, salvo l'invito del QR.

**Offline first.** Ciò che scrivi entra subito nella conversazione e nella fila d'uscita (salvata). La fila riparte da
sola: quando torna il collegamento, quando l'app torna in primo piano, quando l'altro telefono si fa vivo, e con i
tentativi (4 s, 12 s, 30 s, poi un «ci sei?» al minuto). Chi riceve conferma sempre e tiene ogni messaggio una volta sola.

## La strada scelta tra i telefoni (NET0)

| Prova | Esito | Come |
| --- | --- | --- |
| Rete locale (centro TCP del telefono) | **non provata**: con ogni probabilità non regge (stretta di mano con `require('crypto')` di Node, ticket 36) e non porta da lontano | lettura del codice |
| Supabase Realtime broadcast, due client dal computer | **regge**: iscrizione 0,9 s, consegna 0,4-1,6 s, invio HTTP risposta 202; un invio verso una casella senza nessuno in ascolto risponde 202 lo stesso (il servizio non sa se è arrivato) | 1/12 notte, script in scratchpad |
| Due motori della chat veri sul progetto Supabase | **regge**: collegati col codice in 0,65 s; messaggio 0,12 s; consegnato e letto 0,12 s; telefono B spento → «inviato», riacceso → riceve tutto in 0,9 s, una volta sola; gruppo; un terzo in ascolto sulle due caselle ha visto 24 buste e nessun testo, nome o id di gruppo in chiaro | `scripts/chat-prova-supabase.test.ts` |

Scelta: **Supabase broadcast** (la strada più corta che porti anche da lontano), senza toccare il progetto remoto: niente
tabelle, funzioni o impostazioni, solo la chiave pubblica già nell'app. **Limite**: il servizio non conserva niente, quindi
un messaggio arriva quando **tutti e due i telefoni hanno l'app aperta nello stesso momento** (anche in tempi diversi:
la fila riprova finché non arriva la conferma). Per consegnare a un telefono spento serve una tabella con le sole buste
cifrate: è il passo successivo e va chiesto all'utente (vedi sotto).

## Verifiche

- `npx tsc --noEmit`: zero errori. `npm run lint` sui file toccati: pulito.
- Jest: **58 suite, 869 test verdi** (prima 55 / 811). Nuovi: `__tests__/chatCrypto.test.ts` (cifra e decifra, busta
  toccata, terzo che non apre, codice d'invito, controlli), `__tests__/chatEngine.test.ts` (27: collegamento, stati
  in attesa → inviato → consegnato → letto, non letti, fila senza rete, altro telefono spento, conferma persa, stessa
  busta due volte, riapertura dell'app, ordine, niente in chiaro sul trasporto, sconosciuti, gruppi), `chatView`,
  `chatStorage`.
- Prova vera dal computer contro Supabase: `npx jest@29.7.0 --config jest.config.js --rootDir . --roots scripts
  --testPathPattern chat-prova-supabase --forceExit` (usa internet; non scrive niente sul progetto).

## Prova sui due telefoni

APK: `Desktop\APK\SyncroFlow-chat-2dic.apk` (commit `b36197f`, build in `D:/tmp/sf-apk`), firma uguale a quella del
30/11 (certificato SHA-256 `fac61745…3b9c`, `apksigner`).

- **S25 Ultra, 2/12 07:35**: `adb install -r` riuscito, dati tenuti (Home con i 26 prodotti di prima). Avvio senza errori
  nel log. Icona della Chat in Home; la Chat si apre, il profilo «Sara» viene usato come nome, la chiave è creata, il QR
  si vede.
- **POCO X3 Pro, 2/12 07:37**: tornato raggiungibile; `adb install -r` dell'APK della chat riuscito (MIUI non ha chiesto
  conferma). L'app non c'era quando l'ho controllato verso mezzanotte (non l'ho tolta io); prima vi avevo installato
  l'APK del 30/11.
- **Prova tra i due telefoni, 2/12 07:37-07:39 (fatta in parte dall'utente)**: sul Poco l'utente ha scritto il nome
  «Mario», ha letto il QR dell'S25 («Sara») e ha mandato «Ciao». Visto: sull'S25 la conversazione «Mario» col «Ciao»
  delle 07:38; sul Poco il «Ciao» con due spunte, poi blu (letto) quando l'S25 l'ha aperta. Dall'S25 ho scritto «Ciao
  Mario, ti leggo» (via ADB): arrivato sul Poco alle 07:39 col nome della conversazione «Sara». **Testo nei due versi,
  nomi, spunte consegnato e letto: verificati tra i due telefoni.**
- **Non ancora provati tra i telefoni**: messaggio scritto senza rete che parte dopo, telefono spento che riceve alla
  riaccensione (provati solo coi test e dal computer), gruppo, cifratura osservata sul trasporto durante la prova dei
  telefoni (osservata solo nella prova dal computer).
- Per ora la chat passa **solo da internet**: sul Wi-Fi di casa senza internet non funziona ancora.

## Che cosa NON è verificato

- Notifiche ad app chiusa (CHAT5): non ci sono. Con l'app chiusa o il telefono spento i messaggi aspettano.
- Web: non provato (la chiave sta nella memoria del browser, meno protetta).
- Collegamento con la fotocamera tra due telefoni veri (il QR): da provare a mano; nella prova automatica il codice
  passa da un link `syncroflow://chat/pair?code=…`.
- Molti messaggi (centinaia) e conversazioni lunghe: non misurato.

## Passi successivi (da proporre all'utente, uno alla volta)

1. **Consegna a telefono spento**: una tabella `chat_inbox` su Supabase con le sole buste cifrate e una scadenza (per
   esempio 30 giorni); chi si riaccende le scarica. Serve il sì dell'utente (tocca il progetto remoto).
2. CHAT3: foto, audio, video, piccolo video registrato (ticket 37).
3. CHAT4: prodotti e cose dell'app in chat.
4. CHAT5: notifiche ad app chiusa (ticket 44).
5. Chiamate e videochiamate (ticket 38).
