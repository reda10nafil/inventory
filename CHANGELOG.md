# Changelog — Syncro Flow (FurInventory Pro)

Cronologia breve, una voce per giornata. Il registro completo, con branch, SHA e prove, è
[piani di implementazione/CRONOLOGIA.md](piani%20di%20implementazione/CRONOLOGIA.md); lo stato attuale è in
[PROJECT.md](PROJECT.md). Voci nuove in cima, senza riscrivere le precedenti.

## 2026-12-05 — Rete del team: computer senza i 12 s, luce di «Tu», permessi solo al primo avvio (unito su `main`)

- Quattro segnalazioni dell'utente. Computer a 12.000 ms con la scheda nascosta: la coda del cloud non usa più il timer
  rallentato dal browser (provato 7 minuti: 175-191 ms). Luce di «Tu» ferma sull'S25 (animazioni spente): ora lampeggia
  più lenta e tenue. Permessi a ogni aggiornamento: ora solo alla prima apertura (S25 su Home). Mario giallo 126-265 ms:
  non riprodotto (65-87 ms), il registro ora scrive il motivo. jest verdi; APK `62032a1` su quattro dispositivi.

## 2026-12-05 — Rete del team: ping uguale per la coppia, «fermo» dal team, prova di velocità sfoltita (ramo `claude/rete-dati-reali-e4e7c9`, non su `main`)

- Quattro segnalazioni dell'utente: ping diversi tra i telefoni, 5,1 ms sotto «Tu», «fermo» che va e viene, schede
  vecchie nella prova di velocità. Ping della coppia, niente numero sotto «Tu», stato dal team intero, tolte quattro
  schede (scelta lasciata dall'utente). Verifiche: jest verdi; S25 e Poco con l'APK `e0fda87`, ping identico e stato
  stabile. Computer non verificato (scheda in secondo piano).

## 2026-12-05 — Grafici della rete: la scelta dell'utente e la tavola completa in disegno (ramo `claude/rete-dati-reali-e4e7c9`, non su `main`)

- Viste le varianti 17, 18 e 19, l'utente ha scelto un misto: stile della 17, «Carico della rete» della 18 (locale e remoto, con i consigli al tocco), corsie e «Come viaggia» della 19. Mancavano filtri, informazioni e tutte le altre schermate.
- Decisioni dell'utente: lo «stress test» è una prova di carico nuova, solo sulla rete locale; il passato delle corsie si rivede con ogni pacchetto per 7 giorni e un riassunto per minuto fino a un anno.
- Scritto in `funzionalita/grafici-rete-scelta-5-dicembre.md`; template delle varianti in `funzionalita/grafici-rete-template/`. Solo documenti: nessun codice, nessuna prova. La variante 20 è in disegno in un'altra sessione e va approvata prima del codice.

## 2026-12-05 — Una sola prova di velocità, cloud e modem misurati da soli (ramo `claude/rete-dati-reali-e4e7c9`, non su `main`)

- L'utente ha chiesto dati reali, niente doppioni e grafici moderni che seguono il dito. Elenco vero di ciò che viaggia in `funzionalita/rete-dati-reali.md`; tre varianti dei grafici in Claude Design (17, 18, 19), scelta in attesa.
- Tolta la «prova tecnica» di prima: giro di tutti i colleghi, costo di una busta e confronto delle due strade sono nella Prova di velocità. Ogni «—» ha il motivo; chi non risponde a 3 pacchetti si salta.
- Il cloud si misura anche senza colleghi (pacchetti che il dispositivo manda a sé stesso, solo su richiesta, 15 messaggi); senza colleghi sulla rete locale Download e Upload mostrano il collegamento col modem.
- Prove: `tsc` 0 errori, jest 85 suite verdi, eco col cloud vero dal computer, anteprima web (prova dal cloud: ping 60,6 ms, 0 % persi). Niente sui due dispositivi. Scelte da rivedere: 435.

## 2026-12-05 (notte) — Parole chiare e prova dal cloud nella rete (su `main`)

- Grafici della rete uniti su `main`. Parole nuove: Download, Upload, Ping, «Rete locale» e «Cloud» (richiesta dell'utente: «in arrivo», «in partenza», «da fuori» non si capivano).
- Prova dal cloud anche con i colleghi sul Wi-Fi del negozio: provata vera Poco → S25, ping 225 ms, download e upload 0,5 Mbit/s, 0 persi. Con il collega bloccato e lo schermo spento perde tutto.
- «Come viaggia» dal cloud: archi da te al cloud e dal cloud al collega. Unslop su prova di velocità, «Come viaggia», Rete del team e traffico. Scelte da rivedere: 429.

## 2026-12-04 (notte tardi) — Grafici della rete nell'app (ramo `claude/epic-thompson-3972ac`, non ancora su `main`)

- Nell'app: grafici 1, 4, 5, prova di velocità 13 (tachimetro) e schermata 16 «Come viaggia ogni dato», animati e toccabili; Wi-Fi di ogni dispositivo senza permesso di posizione; testi senza il nome del servizio cloud.
- Su richiesta dell'utente la Rete del team (e da lì 13 e 16) si apre da ogni membro, non solo dal titolare.
- Provati con dati veri su S25 e Poco: prova 13 (6,7 / 11 e 9,7 / 10 Mbit/s), Wi-Fi 866 e 780 Mbit/s, 16 col nome vero. Corretti sui telefoni il testo illeggibile nel tema chiaro e una chiusura dell'app sul Poco. jest 1.159 passati, tsc pulito. Scelte da rivedere: 426.

## 2026-12-04 (notte) — Grafici della rete: scelte fatte, storico con i byte (ramo `claude/loving-greider-92dd76`, non su `main`)

- Claude Design: nuove prove di velocità 13, 14, 15 e la 16 (la 11 allargata ad automazioni, chat, tag, prodotti nuovi e spostamenti; chiamate e videochiamate dichiarate assenti). L'utente ha scelto la 13 (tachimetro) e la 16 nell'app; «da fuori» = la strada del collega remoto verso il negozio via cloud, niente server pubblico. 13 e 16 rifatte dopo il suo parere: animate, ogni numero e punto toccabile, simboli al posto delle parole nella 16, più dati insieme; approvate («vanno benissimo»).
- Regola nuova dell'utente: nei testi dell'app mai Supabase, piani, abbonamenti o modelli dei telefoni; «il cloud», «dispositivo di X», «PC di X».
- Codice: lo storico dei picchi tiene byte, secondo più carico e byte per tipo (`a3668e6`); jest 35 passati su `netLoad` e `netTraffic`, tsc pulito. Grafici nell'app non ancora fatti, niente APK nuovo.

## 2026-12-04 (sera tardi) — Ottava prova della rete: internet dopo un guasto, picchi per mesi e anni (ramo `claude/rete-internet-grafici-00f966`, unito su `main` il 4/12 sera, inviato a GitHub con i video)

- Internet: spiegato il buco delle 15:07: dopo un guasto della rete l'S25 restava su una connessione HTTP/2 morta (16 minuti senza invii). Ora ping ogni 30 s e connessioni rifatte dopo 2 invii senza risposta o al cambio di rete; misurato col blocco di rete per app sull'S25 (connessione nuova e risposta 4 s dopo il ritorno).
- Grafici: i picchi si registrano (provato sull'S25), la scala si adatta; storico 31 giorni ora per ora e 3 anni giorno per giorno, vista «Anno», lavoro e giorno della settimana più carico.
- Unione su `main`: jest 1.120 passati, tsc 0 errori; APK finale su S25 e Poco: internet 2 su 2 subito dopo l'aggiornamento, Wi-Fi 35 ms, video del prodotto di prova aperto. Permessi con l'interruttore e galleria col permesso vero, provati su S25 e Poco (corretto il permesso delle foto sparito da Android 14). Scelte da rivedere: 404 in tutto. Dettagli in `rete-resoconto.md`, «Ottava prova».

## 2026-12-04 (sera) — Settima prova della rete: versioni diverse, schermo spento, raffica (ramo `claude/rete-versioni-schermo`, unito su `main` il 4/12 sera, inviato a GitHub)

- Versioni diverse nello stesso team: il saluto porta il livello del protocollo (0 app vecchia, 1 rete7, 2 questa); trovato e corretto il guasto che lasciava il collegamento aperto ma sordo (riga spezzata tra due letture). App nuova con app di prima 3,1-4,0 Mbit/s in 15 giri su 15 (prima 0,2); nuova con nuova 10,4-14,8 Mbit/s; foto 137-174 ms tra app nuove. Il titolare vede «X ha una versione precedente…».
- Schermo spento: i timer di JavaScript si fermavano; ora un battito nativo dal servizio li tiene vivi. Poco a schermo spento 15 minuti, nella lista bianca della batteria: modifica in 239-350 ms, messaggio in 153-185 ms. Senza lista bianca non provato.
- Raffica: più pacchetti in una scrittura sola tra app nuove; nessuna differenza misurabile sulla raffica di 50 (p95 circa 150-175 ms).
- Galleria senza permessi anche su Android 12 e pulsante «Prova» in Permessi; grafici della rete uniti in questo ramo.
- Batteria del Poco, un'ora a schermo spento senza prove: app 38 mAh/h (stima), telefono circa 153 mAh.
- Aperto: dopo l'aggiornamento le prove su internet non hanno avuto risposta dalle 15:07 alle 15:11:49 (misurato; prima non provato), non spiegato. Dettagli in `rete-resoconto.md`, «Settima prova».

## 2026-12-04 (pomeriggio) — Picchi della rete e grafici toccabili (ramo `claude/grafici-rete-moderni`, unito su `main` il 4/12 sera, inviato a GitHub)

- Scheda «Picchi»: oggi per ora, settimana e mese per giorno, i 3 momenti più carichi con l'ora; storico di 31 giorni sul telefono.
- Grafici toccabili: un tocco o un trascinamento sceglie un momento o una barra, sotto si apre il perché (freno, code, attesa, foto ferme, cosa passava). Richiesta dell'utente: grafici vivi e selezionabili.
- Verifiche: solo sul computer con dati simulati, scuro e chiaro; jest 1074 passati (2 saltati), tsc 0 errori. Non visto sui telefoni.

## 2026-12-04 (mezzogiorno) — Grafici di «Rete del team» con le fasce (ramo `claude/grafici-rete-moderni`, unito su `main` il 4/12 sera, inviato a GitHub)

- Grafico del carico dal vivo (Victory Native XL 41.26 su Skia): traffico leggero, medio e collo di bottiglia con la linea rossa del freno delle foto; un grafico per corsia; colleghi Bene / Lento / Fermo. Richiesta dell'utente: i grafici di prima erano incomprensibili e datati.
- Verifiche: solo sul computer con dati simulati (chiaro e scuro, telefono e computer, 60 fps); jest 1067 passati (2 saltati), tsc 0 errori. Non visto sui telefoni.

## 2026-12-04 (mattina) — Wi-Fi senza base64 e cifratura nativa (ramo `claude/rete-senza-base64`, unito su `main` il 4/12 sera, inviato a GitHub)

- Presa del Wi-Fi nostra senza base64 (`sf-socket`), cornici binarie, libsodium nativa; l'app di prima continua a parlare con quella nuova.
- Sui telefoni: calcolo per busta da 45 KB 108 → 1,7 ms (S25) e 188 → 1,4 ms (Poco); Wi-Fi 2,0-2,7 → 9,7 Mbit/s; foto vera 287 KB in 131 ms. Internet, 20 pacchetti per strada: websocket 209 ms, HTTP 287 ms.
- Verifiche: jest 1056 passati (2 saltati), tsc 0 errori, APK `rete7` su Poco e S25. Trovato e non corretto: il Poco a schermo spento non risponde (batteria/MIUI).

## 2026-12-04 (00:00) — Foto vera tra i telefoni, internet misurato, dove va il tempo (ramo `claude/priceless-hertz-f98a58`, unito su `main` il 4/12 col sì dell'utente)

- Foto vera sul Wi-Fi provata (S25 → Poco 664 KB in 2,4 s, in binario). Internet S25 → Poco: websocket 329 ms, HTTP 375 ms (5 prove, nessuna differenza misurabile).
- Prova di velocità con raffica di 50 pacchetti e misura del calcolo: 106 ms di JS per busta da 45 KB (base64 68, cifratura 39), coerente con il limite dei 2-3 Mbit/s.
- Verifiche: jest 1046 passati (2 saltati), tsc 0 errori, APK `5f37160` su Poco e S25. Trovato: «Galleria» negata sul Poco (Android 12), non corretto.

## 2026-12-03 (notte, tardi) — Foto più leggere, internet sul websocket, prova di velocità (ramo `claude/priceless-hertz-f98a58`, unito su `main` il 4/12 col sì dell'utente)

- Foto sul Wi-Fi in binario (una base64 sola) e chi ha già la foto la passa agli altri: 4,0 MB per collega invece di 5,4; il telefono che ha fatto la foto manda 12 MB invece di 75 (jest, galleria di 10 foto a 14 colleghi).
- Su internet si manda sul websocket aperto, in un canale per ogni coppia di telefoni; provato in jest solo il registro delle coppie, mai una busta vera, tempi non misurati (prove solo sulla rete locale, scelta dell'utente).
- Prova di velocità in «Rete del team». Sui telefoni: modem 4 ms, tra Poco e S25 22-35 ms e circa 2,5 Mbit/s: il limite è dentro l'app (dove, da misurare), non il Wi-Fi.
- jest rete e chat 228 superati; APK `1b8fd19` su Poco e S25. Foto in binario mai provate sui telefoni.

## 2026-12-03 (notte) — Wi-Fi senza risparmio e prove di carico (ramo `claude/amazing-wright-f46e22`, unito su `main` il 4/12 col sì dell'utente)

- Il servizio «Raggiungibile» toglie il risparmio energetico del Wi-Fi: ping al Poco da 63-109 ms a 4-5 ms di mediana.
- Prove di carico con 15 telefoni (modifiche insieme, 3.000 prodotti importati, galleria di 10 foto): tutti uguali alla fine. Le foto pesano 1,8 volte sulla rete (doppio base64), da correggere.
- Librerie mesh valutate (Ditto, Bridgefy, Wi-Fi Direct, Nearby): si tiene il motore attuale.

## 2026-12-03 (sera, tardi) — Rete del team misurata su tre dispositivi (ramo `claude/amazing-wright-f46e22`, unito su `main` il 4/12 col sì dell'utente)

- Il registro attività scrive ogni cambio del team in partenza e in arrivo: dispositivo, strada, ritardo.
- Misurato su Poco, S25 e computer: Wi-Fi tra telefoni circa 0,1 s dal tocco, internet 0,2-0,3 s.
- Corretto: con il Poco in secondo piano il cambio del computer arrivava dopo 20,5 s, ora in 0,5 s tramite l'S25; dopo la riapertura la strada tornava in 25 s, ora 0,44 s.
- jest 32 test della rete superati, tsc 0; APK su Poco e S25.

## 2026-12-03 (sera) — Avvisi moderni, ticket 34 (ramo `claude/adoring-dijkstra-345d95`, unito su `main` il 4/12 col sì dell'utente)

- Gli avvisi di sistema di Android sono sostituiti da toast in alto (con «Annulla» dove si può), conferme in una finestra dal basso (rossa per eliminare) ed errori scritti sopra il pulsante che salva; librerie sonner-native, @gorhom/bottom-sheet 5, pressto.
- Home: «Elimina» sui prodotti scelti li sposta subito nel cestino, il toast offre «Annulla».
- Corretto sul Poco: la finestra con un testo restava chiusa in fondo.
- tsc 0, jest 1027 superati; provati sul web e sul Poco (conferma e toast). Restano 20 avvisi nei campi personalizzati (altra sessione).

## 2026-12-03 (sera, 2) — Registro attività e tag NFC ad app chiusa (ramo `claude/registro-e-tag-nfc-c13a6e`, unito su `main` il 4/12 col sì dell'utente)

- Registro attività: ogni fatto dell'app in una riga col millisecondo, nel logcat (`SyncroLog`) e in un file sul telefono; script per il PC che lo segue e lo salva per sessione di prova.
- Tag NFC ad app chiusa: ponte invisibile `NfcTagActivity` e sblocco automatico dei frame (`FrameKick`) per la schermata bianca dopo la chiusura dalle recenti (causa trovata col registro: MIUI non manda frame alla MainActivity ricreata).
- Provato col tag vero sul Poco: chiusa, dalle recenti, secondo piano, davanti. Sblocco automatico non ancora visto su un blocco vero. Tag riscritto altrove: dati del team in ritardo di pochi secondi.

## 2026-12-03 (sera) — Backup completo, ticket 59 (ramo `claude/wizardly-haibt-5febf6`, unito su `main` col sì dell'utente, `c98a1c8`)

- Impostazioni › Dati e backup › «Backup e ripristino»: un file JSON con tutto il setup (prodotti, Cronologia, chat, campi, modelli, impostazioni, anche le funzioni future), senza segreti; copie sul telefono, su Google Drive con l'accesso Google, file da scaricare; intervallo giorno, settimana, mese o solo a mano.
- Ripristino da una copia o da un file: copia di sicurezza prima, app che riparte, dati come nel backup; nel team i prodotti ripristinati non vengono cancellati dalla rete.
- Dal file restano fuori password, chiave della chat e codici d'invito al team.
- tsc 0, jest 1006 superati; ripristino provato sul web (anche su un «telefono nuovo»), backup e file sul Poco; Drive mai provato.

## 2026-12-03 (pomeriggio) — Difetti urgenti, mappa 7 (ramo `claude/admiring-murdock-622b10`, unito su `main` col sì dell'utente)

- Editor del campo in ordine fisso; campo Foto con Galleria e Fotocamera; chi ha fatto la cosa nella Scheda e nel PDF; avatar con la foto in Home e Cronologia; un solo campo «Altezza» per chi aveva Arredamento; la chat conferma un messaggio solo dopo averlo salvato.
- Tipo di pelle: già a posto nel codice dal 23/11. Mappa 7 con le decisioni dell'utente su backup, import e codici; da fare: backup completo, codici WMS, import.
- tsc 0, jest 992 superati; provato sul web e sul Poco (APK `23a34e1`, chat nei due sensi); dettagli in CRONOLOGIA.

## 2026-12-03 — Vault per area e grafo del codice

- Vault: [Panoramica](_memoria/Syncro%20Flow%20-%20Panoramica.md) dell'app, 23 note in `_memoria/04 - Aree/` (cosa fa, fatto e provato con il telefono, manca, difetti, decisioni, domande, codice, fonti), indice dei 54 ticket, le 322 decisioni da rivedere raggruppate per area (mai riviste dall'utente), nota su come interrogare il grafo.
- Grafo rifatto senza `syncro_flow_flutter/` (`.graphifyignore`): 6878 nodi. `CLAUDE.md` e `AGENTS.md` dicono di partire da vault e grafo.
- Portati su `main` dal ramo `claude/suoni-notifiche` il ticket 54 (backup automatico) e `richieste-utente-2-dicembre.md`; il resto di quel ramo (aggiornamenti di map-4 e ticket 35-36, voce di CRONOLOGIA del 2/12) resta lì.
- Solo documenti: nessun codice cambiato.

## 2026-12-03 — Bolla tonda dell'app e Permessi e autorizzazioni

- Su `main` e GitHub (`9fed2e6`, dal branch `claude/upbeat-fermi-0b7836`): la bolla della chat la disegna l'app su tutti
  i telefoni (più chat, «+», X per chiuderle), con il permesso «Mostra sopra le altre app».
- Nuova schermata «Permessi e autorizzazioni» per ogni telefono Android: si apre alla prima apertura dopo
  installazione o aggiornamento e resta in Impostazioni. Per ogni voce mostra lo stato e ha un tasto verso la pagina
  giusta. Voci: notifiche, bolla, microfono, rete locale (Android 17), batteria, avvio automatico (dove il telefono lo
  ha), fotocamera, foto della galleria (non serve permesso), NFC.
- Provata sul Poco (`8babffb`) e sull'S25 (`06f41ac`); jest 988, tsc 0. «Rete locale» non va dichiarata: con
  targetSdk 36 Android 17 la dà da sé e dichiararla la toglie.

## 2026-12-02 — Rete del team (inventario su tutti i telefoni)

- Branch `claude/mesh-offline` (non su `main`): copia con versione per campo, corsie con priorità (chat prima, foto
  ultime), strade Wi-Fi / internet col permesso / ponte, prima unione con copia di riserva e Ripristina, scheda «Dati
  del team», foto sul Wi-Fi a pezzi.
- Provato su S25, Poco e computer: modifiche e chat arrivano in circa 3 s su Wi-Fi, internet e ponte. Corretti sui
  telefoni l'ordine della Cronologia, il vecchio cloud che riscriveva gli elenchi e la chat ferma verso chi passa da
  un ponte (ancora da mettere in un APK). jest 965/965, tsc 0. Non provati sui telefoni: chat durante un invio grosso,
  foto sul Wi-Fi.

## 2026-12-02 — Memoria del progetto

- Creati `PROJECT.md`, `CHANGELOG.md` e il vault `_memoria/` (VAULT-INDEX, Mappa, Continuità, Prossimi passi,
  cartelle 00-03), con la stessa struttura dei progetti della raccolta. Progetto registrato in
  `~/.claude/skills/checkpoint-sessione/progetti-esterni.json` come progetto esterno.
- Grafo graphify aggiornato a `97d5260` (7322 nodi, 353 comunità, solo AST).
- Fonti lasciate dove sono: `piani di implementazione/` non è stato toccato.

## 2026-12-02 — Chat, team e collegamento dei telefoni

- Chat come WhatsApp, prima versione: motore cifrato (tweetnacl), fila d'uscita, gruppi, trasporto Supabase
  broadcast e Wi-Fi del negozio; Chat in Home con i non letti.
- Team: invito del titolare (QR, codice, link), ruoli e permessi decisi dal titolare, permesso «fuori dal negozio»,
  foto del profilo, in linea / raggiungibile / ultimo accesso, servizio Android per lo schermo spento.
- Correzioni di Home, barra delle schede, tastiera, foto del profilo. Provato su S25 Ultra, Poco X3 Pro e computer;
  jest 916/916, tsc 0. Dettagli: `funzionalita/invito-e-collegamento.md`, `funzionalita/chat-prima-versione.md`.

## 2026-12-01 — Mappa 4 e richieste del 1° dicembre

- Richieste dell'utente (chat, chiamate, telefoni collegati, automazioni, documenti, navigatore, registro dell'uso) e
  mappa 4 con i ticket 35-53. Solo documenti; Suoni e notifiche portati su `main`.

## 2026-11-30 — Suoni, campi e Scheda

- Suoni e notifiche: libreria per evento, toni generati, modulo nativo `SyncroSound`, beep forti a 48 kHz.
- Campi: Layout Builder come anteprima con grandezze e trascinamento, modelli modificabili, Scaffale accanto a
  Posizione e Categoria; Scheda e Modifica col modulo salvato; Scanner con Fotocamera e NFC separati.

## 2026-11-27 — Campi e moduli

- Layout Builder a righe, moduli per categoria, campo codice QR/a barre; CSV con «Link foto» e colonne dei campi.

## 2026-11-26 — Accesso facoltativo e cloud

- «Accedi con Google» nelle Impostazioni accende il cloud dello spazio (inventario, foto online, backup su Drive);
  nessun obbligo di accesso. Mai provato su due telefoni.

## 2026-11-22 / 2026-11-25 — Fase B, mappe 2 e 3, stili

- Cinque stili grafici scelti in Impostazioni; correzioni C01-C15 dalla prova delle funzioni sul web.
- Magazzino: pezzi unici e articoli a quantità, movimenti, conta, scorta minima, fornitori e clienti, report CSV.
- Scaffali con capienza, categorie semplici, etichette, NFC reso ovvio, accesso con profilo e autore in Cronologia.

## 2026-11-21 — Ripartenza su `main`

- Allineamento locale, versione web avviata, login Google spento (app solo locale).

## 2026-10-20 — Piano e decisioni SaaS

- Piano di implementazione, React Native v1 e Flutter v2 come SaaS separati, backup configurabili da progettare.
