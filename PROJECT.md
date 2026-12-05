# Syncro Flow (FurInventory Pro) — stato del progetto

Sintesi per riprendere il lavoro. **Non sostituisce** le fonti in `piani di implementazione/`: requisiti in
[PIANO_IMPLEMENTAZIONE.md](piani%20di%20implementazione/PIANO_IMPLEMENTAZIONE.md), registro dettagliato in
[CRONOLOGIA.md](piani%20di%20implementazione/CRONOLOGIA.md), ordine dei lavori in
[map-4.md](piani%20di%20implementazione/funzionalita/map-4.md), scelte prese senza l'utente in
[DECISIONI_DA_RIVEDERE.md](piani%20di%20implementazione/DECISIONI_DA_RIVEDERE.md). Cronologia breve in
[CHANGELOG.md](CHANGELOG.md), vault in [`_memoria/`](_memoria/VAULT-INDEX.md). **Quadro dell'app, area per area: [Panoramica](_memoria/Syncro%20Flow%20-%20Panoramica.md)** e le note in `_memoria/04 - Aree/`.

**In corso (5 dicembre 2026), ramo `claude/rete-dati-reali-e4e7c9`, non su `main`:** rete con dati reali e grafici
nuovi. Fatto e provato solo sul computer: elenco vero di ciò che viaggia (`funzionalita/rete-dati-reali.md`), **una sola
prova di velocità** (tolta la «prova tecnica» di prima; giro di tutti i colleghi, costo di una busta, le due strade a
confronto, motivo scritto per ogni numero che manca), **cloud misurato anche senza colleghi** (il dispositivo scrive a
sé stesso, solo su richiesta: ping 60,6 ms e 0 % persi dall'anteprima web) e collegamento col modem nei riquadri.
**Mai provato sui due dispositivi.** L'utente ha scelto (5/12): stile della variante 17, carico della rete della 18,
corsie e «Come viaggia» della 19, una **prova di carico nuova** (solo sulla rete locale) e il passato delle corsie da
rivedere (ogni pacchetto per 7 giorni, poi un riassunto per minuto fino a un anno): tutto in
`piani di implementazione/funzionalita/grafici-rete-scelta-5-dicembre.md`. Blocco: la tavola completa (variante 20, tutte
le schermate della rete nei due temi) è in disegno in un'altra sessione sullo stesso ramo e va approvata dall'utente
prima del codice. Prossimo passo dopo l'approvazione: prova del gesto su un dispositivo, registro dei trasferimenti veri, «Come viaggia» sui dati
veri, grafici nuovi, ms ovunque, APK su S25 e Poco, poi unione. In parallelo un'altra sessione disegna la rete
offline-first (cloud solo di riserva): i testi delle due modalità vanno allineati alla sua nota. Scelte da rivedere: 435.

**Aggiornato:** 5 dicembre 2026, notte, su `main` (dal ramo `claude/epic-thompson-3972ac`): **parole chiare nella rete** (Download, Upload, Ping; strade «Rete locale» e «Cloud» al posto di «nel negozio» e «da fuori»), **prova dal cloud** anche con i colleghi sul Wi-Fi del negozio, provata vera Poco → S25 (ping 225 ms, 0,5 Mbit/s, 0 persi; serve l'app aperta sul collega), «Come viaggia» dal cloud con gli archi, Unslop su prova di velocità, «Come viaggia», Rete del team e traffico. Prossimo passo: prova dal cloud su rete mobile, tre telefoni. Prima: 4 dicembre 2026, notte tardi, sul ramo `claude/epic-thompson-3972ac`: **grafici della rete nell'app**: grafici 1, 4, 5, prova di velocità 13 (`/team/velocita`) e «Come viaggia» 16 (`/team/viaggio`), Wi-Fi di ogni dispositivo senza permesso di posizione; la Rete del team si apre da ogni membro (richiesta dell'utente). Provati con dati veri su S25 e Poco (APK `D:/tmp/SyncroFlow-4dic-grafici2.apk`): corretti testo illeggibile nel tema chiaro e chiusura sul Poco. Prossimo passo: tre telefoni, prova da fuori su rete mobile. Prima: 4 dicembre 2026, notte, sul ramo `claude/loving-greider-92dd76`: grafici della rete, scelte dell'utente fatte in Claude Design: prova di velocità **13 · Tachimetro** e schermata **16 «Come viaggia»** (la 11 allargata), tavole rifatte animate e toccabili e **approvate dall'utente** («vanno benissimo», tela `1796415025-bb7a`); storico dei picchi con i byte per tipo (`a3668e6`). Regola nuova: nei testi visibili niente Supabase, piani, abbonamenti o modelli dei telefoni. Prossimo passo: grafici 1, 4, 5 nell'app, poi 13 e 16, prova su S25 e Poco (consegna `grafici-consegna-3.md` nelle note della sessione). Prima: 4 dicembre 2026, sera tardi, su `main` e GitHub: unite le prove della rete (dalla rete senza base64 all'ottava prova: internet dopo un guasto di rete, picchi per mesi e anni), i grafici e i video nei prodotti, anche più veloci sul Wi-Fi (`a368c24`: video da 30 s 698 → 464 ms e 747 → 308-395 ms). Poi i Permessi con l'interruttore (galleria col permesso vero), provati con l'APK `D:/tmp/SyncroFlow-4dic-finale2.apk` su S25 e Poco. Prima: sera, sul ramo `claude/rete-versioni-schermo` (settima prova della rete: versioni diverse, schermo spento, raffica; contiene anche i grafici di `claude/grafici-rete-moderni`; non unito su `main`, serve il sì dell'utente). Prima: pomeriggio, ramo dei grafici. Prima: 3 dicembre 2026, su `main` (GitHub `reda10nafil/inventory`): vault per area e grafo rifatto; difetti urgenti (55) e backup completo (59) uniti. Le sezioni sotto sullo stato delle funzioni sono del 2-3/12.

## Che cos'è

Gestionale di magazzino (nato per pellicce, ora per qualsiasi prodotto) in React Native 0.81 + React 19, con versione
web via Expo. Funziona offline sul telefono; cloud Supabase e Google Drive facoltativi. `syncro_flow_flutter/` è un
prodotto SaaS separato e non si tocca da qui.

## Stato attuale (2 dicembre 2026)

- **Inventario e magazzino**: prodotti a pezzo unico o a quantità, movimenti, conta, scorta minima, scaffali con
  capienza, categorie, fornitori e clienti, CSV e report (fase B e mappe 2-3, 22-25/11).
- **Campi e moduli**: Layout Builder a righe con grandezze, modelli modificabili, Modifica col modulo salvato
  (27-30/11).
- **Suoni e notifiche**: libreria di suoni per evento e modulo nativo `SyncroSound` (30/11, su `main` dal 1/12).
- **Accesso**: nessun obbligo di login (`LOGIN_ENABLED = false`); «Accedi con Google» nelle Impostazioni accende il
  cloud dello spazio (26/11).
- **Chat come WhatsApp, prima versione** (2/12): messaggi cifrati tra mittente e destinatario (tweetnacl), fila
  d'uscita, gruppi; strade Wi-Fi del negozio (`lanTransport.ts`) e internet (Supabase Realtime broadcast). Codice in
  `utils/chat/` e `src/services/chat/`.
- **Team e collegamento** (2/12): invito del titolare (QR, codice, link), ruoli e permessi decisi dal titolare,
  permesso «fuori dal negozio», foto del profilo ai colleghi, stati in linea / raggiungibile / ultimo accesso, servizio
  Android che tiene raggiungibile il telefono a schermo spento.

- **Bolla della chat e permessi** (3/12, su `main` e GitHub a `9fed2e6`): bolla tonda disegnata
  dall'app con più chat; schermata «Permessi e autorizzazioni» per tutti i telefoni Android, con stato e tasto per
  ogni voce (notifiche, bolla, microfono, rete locale, batteria, avvio automatico, fotocamera, foto, NFC). Provata
  su Poco e S25 (dettagli in `CRONOLOGIA.md`, 3 dicembre mattina 4 e 5).

## Verificato

- Test automatici al 2/12: `npx tsc --noEmit` 0 errori, jest 916/916 (60 suite)
  ([invito-e-collegamento.md](piani%20di%20implementazione/funzionalita/invito-e-collegamento.md)).
- Prove su due telefoni veri (S25 Ultra titolare, Poco X3 Pro responsabile) e sul computer (app web): chat nei due
  versi con nomi e spunte; invito e ingresso nel team; permessi delegati dal titolare; Poco raggiungibile a schermo
  spento per 10 minuti; ultimo accesso corretto (versione r).
- Grafo del codice aggiornato il 3/12 senza `syncro_flow_flutter/` (6878 nodi, 18579 archi, 359 comunità, solo AST): copre `contexts/`, `src/screens`, `src/services` (sync, chat), `utils/`, la parte Android (`notify/`, `sound/`, `teamlink/`). Comandi provati e limiti in `_memoria/03 - Resources/Grafo del codice.md`.

**Non verificato o non provato**: «Togli dal team» e cambio di ruolo da un delegato; consumo di batteria del servizio
«Raggiungibile»; accesso Google e cloud su due telefoni (ticket 36); NFC e mesh dell'inventario su dispositivo reale.
`CRONOLOGIA.md` non ha ancora la voce del 2/12: le prove del 2/12 sono in `funzionalita/invito-e-collegamento.md` e
`funzionalita/chat-prima-versione.md`.

## Blocchi e rischi aperti

- **Tag NFC ad app chiusa e registro attività, 3/12 sera** (branch `claude/registro-e-tag-nfc-c13a6e`, `35c5054`, **unito su `main` il 4/12**): registro `SyncroLog` (logcat e file sul telefono, `scripts/registro-poco.ps1`); tag ricevuto da un ponte invisibile (`NfcTagActivity`) e `FrameKick` contro la schermata bianca dopo la chiusura dalle recenti. Col tag vero sul Poco: app chiusa, dalle recenti, in secondo piano e davanti si comportano come richiesto, ma `FrameKick` non è mai partito (nessun blocco nell'ultimo giro). Un tag riscritto su un altro telefono può aprire la cosa di prima finché il cambio del team non arriva. Dettagli in `CRONOLOGIA.md`, 3/12 sera (2).

- **Rete del team (NET1), 2/12 pomeriggio**: fatta sul branch `claude/mesh-offline`, ora tutta su `main` e GitHub (verificato il 3/12).
  Su S25, Poco e computer passano prodotti, Cronologia, impostazioni e chat: Wi-Fi diretto, internet e
  ponte arrivano in circa 3 s (misurato leggendo lo schermo). Resoconto:
  `piani di implementazione/funzionalita/rete-resoconto.md` (nel branch). Tre correzioni trovate sui telefoni
  (`13d8bc3`, `c51a391`, `6820439`) non sono ancora in un APK.
- **Chiesto dall'utente il 2/12 e non fatto**: unione automatica senza scelte, schermata della rete (latenza, coda,
  carico, grafico), alleggerimento quando la rete è carica, prove di carico e capacità misurata. Nessun numero di
  capacità esiste oggi.
- Avvisi e suoni della chat: pop-up, suoni, bolla e permessi fatti il 3/12, su `main` e GitHub (`9fed2e6`).
- Primo avvio di un telefono nuovo senza la scelta Google / invito (ACC3).
- Il computer non può usare la strada Wi-Fi dal browser (limite, non difetto).
- Molte scelte prese senza l'utente sono in `DECISIONI_DA_RIVEDERE.md`, da rivedere con lui.
- La cartella principale `D:\FurInventory Pro\inventory` è su `main` locale molto indietro rispetto a GitHub e ha file
  modificati non di queste sessioni: si lavora nei worktree `claude/*`.

## Prossimo passo

0000000. **Ottava prova della rete (4/12 sera tardi)** — ramo `claude/rete-internet-grafici-00f966` (da `3036b42`), **unito su `main` il 4/12 sera, inviato a GitHub** insieme ai video. APK finale: internet 2 risposte su 2 subito dopo l'aggiornamento (websocket 226 ms, HTTP 250 ms), Wi-Fi 35 ms e 15,4 Mbit/s, video del prodotto di prova aperto sull'S25. Internet: la connessione HTTP/2 morta dopo un guasto di rete teneva fermi gli invii per 16 minuti; ora ping ogni 30 s e connessioni rifatte dopo 2 invii senza risposta o al cambio di rete (`HttpHealth.kt`), misurato sull'S25 col blocco di rete per app. Grafici: registrano (provato sull'S25), scala che si adatta, storico 31 giorni per ora e 3 anni per giorno, vista «Anno», lavoro e giorno più carico. Manca: un guasto vero del modem e il passaggio ore → giorni dopo 31 giorni. Dettagli in `rete-resoconto.md`, «Ottava prova».
000000. **Settima prova della rete (4/12 sera)** — ramo `claude/rete-versioni-schermo` (da `claude/rete-senza-base64`, con dentro i grafici di `claude/grafici-rete-moderni`), **unito su `main` il 4/12 sera, inviato a GitHub**. Livello del protocollo nel saluto (0/1/2) e guasto della riga spezzata corretto: app nuova con app di prima 3,1-4,0 Mbit/s (prima 0,2), nuova con nuova 10,4-14,8, foto 137-174 ms. Schermo spento: battito nativo che tiene vivi i timer; Poco a 15 minuti (nella lista bianca della batteria) modifica 239-350 ms, messaggio 153-185 ms. Raffica in una scrittura sola: nessuna differenza misurabile. Galleria senza permessi su Android 12 e «Prova» in Permessi. APK `rete9` su S25 e Poco. **Aperto**: dopo l'aggiornamento prove su internet senza risposta dalle 15:07 alle 15:11:49, non spiegato (il Wi-Fi andava); batteria del Poco a schermo spento: app 38 mAh/h (stima); prova a 60 min non fatta; schermo spento senza lista bianca e S25 non provati; video in una sessione a parte. Dettaglio: `rete-resoconto.md`, «Settima prova».
00000. **Grafici di «Rete del team» con le fasce (4/12 mezzogiorno)** — ramo `claude/grafici-rete-moderni` (`600635e`, da `2dcd471` di `claude/rete-senza-base64`), **unito su `main` il 4/12 sera, inviato a GitHub**. Victory Native XL 41.26 (su Skia e Reanimated già nell'app, niente APK nuovo): grafico del carico dal vivo con traffico leggero (sotto 30%), medio e collo di bottiglia (linea rossa = freno delle foto di `busy()`), un grafico per corsia, colleghi Bene / Lento / Fermo con strada e andata e ritorno. **Provato solo sul computer** con dati simulati (chiaro e scuro, telefono e computer, 60 disegni al secondo); jest 1067 passati, tsc 0. Pomeriggio: scheda «Picchi» (giorno, settimana, mese, i 3 più alti con l'ora, 31 giorni sul telefono) e grafici toccabili con il perché di ogni momento o barra; jest 1074 passati (2 saltati), tsc 0 errori. **Aperto**: guardarlo su un telefono con dati veri (anche il trascinamento col dito); 13 scelte in `DECISIONI_DA_RIVEDERE.md` (371 con questo ramo).
0000. **Wi-Fi senza base64 e cifratura nativa (4/12 mattina)** — ramo `claude/rete-senza-base64` (ultimo `f1f6445` più il checkpoint, da `claude/priceless-hertz-f98a58`), **unito su `main` il 4/12 sera, inviato a GitHub**. Presa del Wi-Fi nostra (`modules/sf-socket`), cornici binarie, libsodium nativa, compatibile con l'app di prima. **Misurato sui telefoni**: calcolo per busta da 45 KB da 108 a 1,7 ms (S25) e da 188 a 1,4 ms (Poco); Wi-Fi S25 → Poco da 2,0-2,7 a 9,7 Mbit/s; foto vera 287 KB in 131 ms dal primo pezzo; raffica e pacchetto singolo invariati (p95 229 ms, 30 ms). Internet con 20 pacchetti per strada e conto degli invii: websocket circa 209 ms, HTTP circa 287 ms. **Aperto**: con lo schermo spento il Poco non risponde o risponde dopo 10-12 s (batteria/MIUI, non corretto); velocità 0,2 Mbit/s verso un Poco con l'app di prima, non spiegata; grafici di «Rete del team» da rifare (richiesta dell'utente del 4/12: moderni, animati, con soglie leggero/medio/collo di bottiglia); corsie con priorità e freno automatico delle foto ci sono già (`lanes.ts`, `busy` in `teamSync.ts`), ma con tanti telefoni veri sono provati solo in jest. Dettaglio: `rete-resoconto.md`, «Sesta prova».
000. **Rete del team più leggera e prova di velocità (3-4/12 notte)** — ramo `claude/priceless-hertz-f98a58` (ultimo `290a9d3`, da `df345c7` di `claude/amazing-wright-f46e22`), **unito su `main` il 4/12** col sì dell'utente (avanti veloce, insieme ai rami della rete misurata, del registro e tag NFC e degli avvisi moderni; non ancora inviato a GitHub). Foto in binario sul Wi-Fi con passaggio di mano (jest: 5,4 → 4,0 MB e 180 → 124 buste per collega; dal telefono della foto 75,6 → 12,1 MB) e **provata sui telefoni il 4/12**: foto vera S25 → Poco, 664 KB in 15 pezzi in 2,4 s. Internet sul websocket in un canale per coppia: S25 → Poco mediana 329 ms contro 375 ms con HTTP, 5 prove per strada: nessuna differenza misurabile e strada non provata busta per busta (prima/dopo ancora aperto). Prova di velocità in «Rete del team» con raffica di 50 pacchetti (p95 220 ms) e misura del calcolo: **circa 106 ms di JS per busta da 45 KB sull'S25** (base64 68 ms, di cui 46 di `react-native-tcp-socket`; cifratura `tweetnacl` 39 ms), coerente con il tetto dei 2-3 Mbit/s tra telefoni (modem 4-5 ms, Wi-Fi 780-866 Mbit/s; Poco non misurato). Prossimo: presa del Wi-Fi senza base64, poi cifratura nativa, poi stessa prova; e il conto websocket/HTTP su internet. Trovato e non corretto: «Galleria» sul Poco (Android 12) dice «Permesso negato». Dettaglio: `rete-resoconto.md`, «Quinta prova» e «seconda parte».
00. **Rete del team misurata e corretta (3/12 sera, tardi)** — ramo `claude/amazing-wright-f46e22` (`da8730f`, base `35c5054` del registro e tag NFC), **unito su `main` il 4/12** con il ramo della rete più leggera. Registro dei cambi del team (`[team]`), «ci sono» all'avvio e alla riapertura, ponte sul Wi-Fi quando l'altro arriva solo da internet. Misurato su Poco, S25 e computer: Wi-Fi tra telefoni 107-130 ms dal tocco, internet 210-290 ms; Poco in secondo piano da 20,5 s a 0,5 s; strada alla riapertura da 25 s a 0,44 s (`rete-resoconto.md`, «Terza prova»). Notte (`4fa9ef1`): Wi-Fi senza risparmio energetico nel servizio «Raggiungibile», ping al Poco da 63-109 ms a 4-5 ms di mediana; prove di carico con 15 telefoni, 3.000 prodotti importati e una galleria di foto, tutte verdi; trovato il doppio base64 delle foto (1,8 volte il peso); librerie mesh valutate, consigliato tenere il motore («Quarta prova»). Da fare: pezzi di foto in binario sul Wi-Fi, internet sul collegamento aperto invece di una richiesta HTTP per invio, prova di velocità del Wi-Fi e del modem in «Rete del team», prova con più telefoni veri. Tag ad app chiusa: si apre con i dati salvati prima che arrivi il team (1 s prima, 22:16): proposta (aspettare la rete o chiedere) non ancora decisa.

0. **Avvisi moderni (ticket 34, 3/12 sera)** — ramo `claude/adoring-dijkstra-345d95` (`c326124`), **unito su `main` il 4/12** con il ramo della rete più leggera. Toast (sonner-native), finestre dal basso (@gorhom/bottom-sheet 5), pulsanti a molla (pressto), errori in linea; provati sul web e sul Poco. Restano 20 `Alert.alert` in `FieldInput`, `OptionsEditor`, `FieldsScreen` (sessione dei campi personalizzati, ramo `claude/xenodochial-bhaskara-50a13f`). Per l'utente le schermate restano «datate»: serve un restyling delle schede, dei campi e dei chip, da fare a parte.

1. **Difetti urgenti del 3/12** — mappa 7 (`piani di implementazione/funzionalita/map-7-urgenti.md`). Unito su `main` il 3/12 sera (`756c277`, sì dell'utente; inviato a GitHub): editor dei campi in ordine fisso, campo Foto con fotocamera, autore nella Scheda e nel PDF, avatar in Home e Cronologia, due «Altezza», conferma della chat dopo il salvataggio (ticket 55), provati sul web e sul Poco; Tipo di pelle già a posto (56). **Backup completo con ripristino e intervalli (59) fatto** unito su `main` il 3/12 sera (`c98a1c8`, sì dell'utente; inviato a GitHub): file JSON con tutto il setup, copie sul telefono, Drive, file da scaricare, intervallo; ripristino provato sul web, backup provato sul Poco, Drive mai provato. **Da fare: codici WMS standard e registrazione con lo Scanner (57), poi import rifatto (mappa 8).** Domanda aperta: il titolo della scheda resta lo SKU? Import ed export rifatti: solo piano, mappa 8 (`piani di implementazione/funzionalita/map-8-import-export.md`, ticket 60-68, sostituisce il 58), dopo backup e codici. Difetti simili: Posizioni e Categorie collegate salvano il nome; la schermata dei permessi è ricomparsa dopo un aggiornamento sul Poco.
2. Poi: resto della rete del team, backup automatico a programma (ticket 54, portato su `main` il 3/12), primo avvio (ACC3), e l'ordine di `map-4.md`.
3. Tutto il lavoro aperto, riga per riga: `piani di implementazione/funzionalita/da-fare-3-dicembre.md`. Le 337 scelte da rivedere con l'utente, per area: `_memoria/Syncro Flow - Decisioni da rivedere.md`.

## Regole che valgono sempre

Niente su `main` senza il sì dell'utente; `syncro_flow_flutter/` e `app/` intoccabili; dati per spazio e campi nuovi
facoltativi, nessuna perdita; logica in `utils/` con test; voce in `CRONOLOGIA.md` a ogni cambio di stato; prove sul
telefono solo quando l'utente non lo usa.
