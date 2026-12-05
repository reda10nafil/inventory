---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 15 - Rete e telefoni"
stato: "In uso su due telefoni e un computer, con difetti noti; molte prove ancora da fare"
fonti_lette: "2026-12-03"
---
# Area 15 - Rete e telefoni

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 15 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Tiene uguali su tutti i telefoni del team prodotti, Cronologia e impostazioni (posizioni, scaffali, campi, layout,
automazioni, contatti, categorie, GS1). Ogni telefono lavora anche senza rete. Le modifiche passano da sole: prima sul
Wi-Fi, da internet solo col permesso del titolare, o tramite un collega ponte. Il titolare vede «Rete del team».

## Fatto e verificato

**Provato solo sul computer** (4/12, `claude/grafici-rete-moderni`, unito su `main` il 4/12 sera, inviato a GitHub): «Rete del team» con il grafico del
carico dal vivo e tre fasce scritte (traffico leggero sotto 30%, medio, collo di bottiglia da 100% = linea rossa
del freno delle foto), un grafico per corsia, colleghi Bene / Lento / Fermo. Dati simulati, stile chiaro e scuro,
60 disegni al secondo. Pomeriggio: scheda «Picchi» (oggi per ora, settimana e mese per giorno, i 3 più alti con
l'ora, storico di 31 giorni sul telefono) e grafici toccabili: un tocco o un trascinamento sceglie un momento o una
barra e sotto si apre il perché (freno, code per corsia, attesa, foto ferme, cosa passava). Mai visto sui telefoni
con dati veri. Fonte: CRONOLOGIA «4 dicembre 2026, mezzogiorno» e «pomeriggio».

**Provato sui telefoni** (S25 Ultra del titolare; Poco X3 Pro del responsabile; computer con l'app web, operatore
«da remoto»). Fonte: `rete-resoconto.md`, dove non è scritto altro.
- 4/12, mattina (APK `rete7`, `claude/rete-senza-base64`, S25 e Poco sul Wi-Fi): presa del Wi-Fi senza base64
  (`sf-socket`), cornici binarie e cifratura libsodium nativa. Calcolo per busta da 45 KB: S25 da 108 a 1,7 ms, Poco
  da 188 a 1,4 ms. Wi-Fi S25 → Poco 9,7 Mbit/s (prima 2,0-2,7); foto vera 287 KB in 7 pezzi, 131 ms dal primo pezzo.
  Raffica di 50 (p95 229 ms) e pacchetto singolo (mediana 30 ms) invariati. Internet con 20 pacchetti per strada:
  websocket circa 209 ms, HTTP circa 287 ms, con il conto degli invii nel registro. S25 nuovo con Poco su `rete6`:
  si parlano; velocità 0,2 Mbit/s non spiegata. Fonte: `rete-resoconto.md`, «Sesta prova».
- 4/12, 0:00 (APK `5f37160`, S25 e Poco sul Wi-Fi): foto vera in binario da S25 a Poco, 664 KB in 15 pezzi in 2,4 s
  (circa 2,2 Mbit/s), e da Poco a S25 (7 KB); una modifica durante la foto ha avuto 820 ms di ritardo. Dove va il
  tempo, misurato sull'S25: circa 106 ms di calcolo in JS per busta da 45 KB (base64 68 ms, di cui 46 della libreria
  del Wi-Fi; cifratura `tweetnacl` 39 ms): coerente con il tetto dei 2,5 Mbit/s, Poco non misurato. Raffica di 50
  pacchetti: p95 220 ms. Internet S25 → Poco: websocket mediana 329 ms, HTTP 375 ms, 5 prove per strada che si
  sovrappongono: nessuna differenza misurabile, strada non provata busta per busta.
- 2/12, 15:15-15:40: prima unione (dopo, tutti con 26 prodotti e 54 movimenti); internet computer → S25; ponte
  computer → S25 → Poco; Wi-Fi diretto Poco → S25; chat tramite ponte (prima ferma, corretta in `6820439`).
- 2/12, 15:45-16:00, tempi precisi: chat S25 → computer via internet 0,08-0,25 s; chat Poco → S25 sul Wi-Fi
  0,1-0,3 s; prodotto nuovo con 4 foto dal computer: scheda in circa 0,2 s sull'S25 e 0,35 s sul Poco, foto in
  circa 1,6 s e 1,8 s. Poi Cronologia uguale sui tre (58 eventi, 28 prodotti).
- 2/12, 16:52-16:55: sei modifiche Poco → S25 sul Wi-Fi, dal tocco allo schermo **228 ms** la metà delle volte e
  **257 ms** nel caso peggiore (95 su 100). Il Poco ci metteva 139 ms a far partire la modifica.
- 3/12, 05:10-05:12 (`1a3f710`): stessa prova, **92 ms** la metà delle volte e **114 ms** nel caso peggiore; partenza
  dal Poco in 15 ms, viaggio 50 ms (anche CRONOLOGIA «3 dicembre 2026, mattina»). Limiti: sei modifiche, solo
  Poco → S25, solo Wi-Fi; «schermo» vuol dire elenco aggiornato, non pixel; due cifre coperte in parte da un'icona.

- 3/12, 21:42-22:04 (`claude/amazing-wright-f46e22`, non su `main`): Poco, S25 e computer con il registro dei cambi
  (`[team]`, `864cc88`). Wi-Fi tra telefoni 107-130 ms dal tocco (40 ms di viaggio); internet 210-290 ms. Prima della
  correzione `da8730f`: Poco in secondo piano, cambio del computer dopo 20,5 s; strada verso il computer 25-30 s dopo
  ogni riapertura. Dopo: 0,5 s tramite l'S25 sul Wi-Fi con internet del Poco caduto; strada alla riapertura 0,44 s.
  Radio: Poco ↔ modem 2-40 ms (2,4 GHz), S25 4-13 ms (5 GHz), computer ↔ Supabase 40-50 ms. Fonte: `rete-resoconto.md`,
  «Terza prova».
- 3/12 notte (`claude/priceless-hertz-f98a58`, APK `1b8fd19`, non su `main`), **solo Wi-Fi** per scelta dell'utente:
  prova di velocità nella schermata «Rete del team». Modem 3,5-4,8 ms (Poco e S25 sul 5 GHz, 780-866 Mbit/s);
  Poco ↔ S25 22-35 ms andata e ritorno e 2,0-2,6 Mbit/s dentro l'app. Fonte: `rete-resoconto.md`, «Quinta prova».

**Solo test automatici, 3/12 notte**: foto in binario con passaggio di mano (galleria di 10 WebP a 14 colleghi:
4,0 MB e 124 buste per collega invece di 5,4 e 180; dal telefono della foto 12,1 MB invece di 75,6); internet sul
websocket in un canale per coppia (in jest solo il registro delle coppie; sui telefoni i canali si aprono, nessuna
busta vera misurata).

**Solo test automatici** (jest sul computer, telefoni finti con motore e cifratura veri; 982 test il 3/12 mattina).
Carico con 3, 10, 25, 50 e 100 telefoni: alla fine tutti uguali; ingresso di tutti in 1,0 s con 3 telefoni, 8,2 s
con 25, 113 s con 100; con 5.000 prodotti 14,7 ms di calcolo per modifica (prima 42). Solo in jest anche: coda, buste
raggruppate e freno su internet; ponti oltre i 60 collegamenti per telefono; chat durante un invio grosso.

**Limiti di Supabase Realtime** (documentazione letta il 2/12; `rete-resoconto.md`, mappa 6). Piano gratuito, quello
del progetto: 200 collegamenti insieme, 100 messaggi al secondo, busta fino a 256 KB, 2 milioni di messaggi al mese
(Pro: 500, 500, 3.000 KB, 5 milioni). Ogni busta conta 2. Stima: via internet 10 operatori reggono circa 4,4
modifiche al secondo, 25 circa 1,7; con 10 operatori 2 milioni bastano per circa 110.000 modifiche al mese.

## Settima prova (4/12 pomeriggio, `claude/rete-versioni-schermo`, unito su `main` il 4/12 sera, inviato a GitHub)

APK `SyncroFlow-4dic-rete9` su S25 e Poco (contiene anche i grafici di `claude/grafici-rete-moderni`). Provato su S25 e
Poco: app nuova con app di prima 15 giri su 15 a 3,1-4,0 Mbit/s (prima 0,2 e poi collegamento sordo); tra app nuove
10-15 Mbit/s, foto da 497 KB in 137-174 ms; Poco a schermo spento 1, 5, 15 min: modifica e chat sotto 0,4 s, internet
sempre aperto (prima chiuso dopo 65 s), **con il Poco nella lista bianca della batteria** (senza, e sull'S25, non
provato); raffica di 50 p95 circa 150-175 ms, nessuna differenza misurabile col raggruppamento. **Aperto**: dopo
l'aggiornamento internet non ha risposto dalle 15:07 alle 15:11:49 mentre il Poco era «in ascolto», poi 7 prove su 7;
spiegato e corretto nell'ottava prova (sotto). Batteria del Poco, un'ora a schermo spento senza prove: telefono circa 153 mAh, app
38 mAh/h (stima di batterystats, Wi-Fi 18,3), mai riposo profondo; costo del battito da solo non isolato; prova a
60 min non fatta (S25 bloccato col segno). Dettaglio e tabelle in
`piani di implementazione/funzionalita/rete-resoconto.md`, «Settima prova».

## Ottava prova (4/12 sera, `claude/rete-internet-grafici-00f966`)

APK `SyncroFlow-4dic-rete10` (solo arm64) su S25 e Poco. **Internet dopo l'aggiornamento**: il registro dell'S25 delle
14:55 (copiato prima della cancellazione) mostra ogni invio HTTP a Supabase «Aborted» dopo 10 s dalle 14:55:51 alle
15:11:55, col websocket a posto: dopo un guasto della rete del negozio la connessione HTTP/2 verso Supabase era morta e
il telefono ci rimetteva sopra ogni invio, per circa 16 minuti (il tempo di Android per dichiararla persa). L'S25 non
mandava; l'aggiornamento non c'entra. Corretto: ping HTTP/2 ogni 30 s (`HttpHealth.kt`) e connessioni buttate dopo 2
invii senza risposta o al cambio di rete (`broadcastTransport.ts`, jest `broadcastHttpReset.test.ts`). Provato sull'S25
col blocco di rete per app (90 s): con `rete10` dopo 2 invii la connessione si butta e al ritorno se ne apre una nuova
(primo 202 dopo 4 s); con `rete9` restava sulla stessa. Il guasto vero del modem non si è potuto ricreare.
**Grafici**: lo storico registrava (sull'S25 i momenti delle 14:58, 15:53, 17:03, salvati e rimasti dopo due
aggiornamenti), ma la scala fino al 150% rendeva invisibili picchi dell'1-7%: ora si adatta. Storico di 31 giorni per
ora e poi 3 anni per giorno, vista «Anno», lavoro (buste di modifiche, chat, foto) e «Giorno con più lavoro»; provato
sull'S25 (Oggi, Anno). Passaggio da ore a giorni provato solo in jest. Dettaglio in `rete-resoconto.md`, «Ottava prova».

## Grafici, prova di velocità 13 e «Come viaggia» (4/12 notte, `claude/epic-thompson-3972ac`)

Le scelte dell'utente in Claude Design portate nell'app: grafici 1 (flusso con le fasce), 4 (trasferimenti) e 5
(strati per tipo) nella Rete del team; prova di velocità 13 (tachimetro, `/team/velocita`, `SpeedTestScreen.tsx`,
motore `utils/sync/speedRun.ts`) e schermata 16 «Come viaggia ogni dato» (`/team/viaggio`, `TravelScreen.tsx`,
simulazione `utils/sync/travelSim.ts`). Modulo nativo `modules/sf-wifi` per il Wi-Fi di ogni dispositivo, senza
permesso di posizione (il massimo del modem è il migliore visto dal team). Provati sul computer con i dati simulati;
sui telefoni (4/12 notte, APK `SyncroFlow-4dic-grafici2.apk`, S25 titolare «Sara» in tema chiaro, Poco collega in
tema scuro) con dati veri: prova 13 nel negozio S25 6,7 / 11 Mbit/s, modem 4,7 ms, sotto carico 96 ms; Poco 9,7 / 10
Mbit/s, modem 2,6 ms, sotto carico 111 ms; Wi-Fi vero del Poco 866 Mbit/s (Wi-Fi 5, 5 GHz) e dell'S25 780 Mbit/s;
schermata 16 sul Poco con il nome vero e il Wi-Fi «medio» preso dall'ultima prova. Corretti sui telefoni: testo
illeggibile sui pulsanti d'accento nel tema chiaro (`onAccent`, d3b6763) e chiusura dell'app sul Poco con «Tutti
insieme» (animazioni di layout di Reanimated in liste ridisegnate, Fabric «Unable to find viewState»; tolte, 40b5f1b).
Su richiesta dell'utente la «Rete del team» (e da lì 13 e 16) si apre da ogni membro, non solo dal titolare
(33a1c17, provato sul Poco). Da provare: tre telefoni, prova da fuori su rete mobile. Dettaglio in `rete-resoconto.md`, «Grafici della rete nell'app».

**Parole e Unslop (5/12 notte, `561fc25`, `d7b6a90`).** Su richiesta dell'utente le parole della rete sono: Download
(verso di te), Upload (da te), Ping, Ping sotto carico, Jitter, Pacchetti persi; strade «Rete locale» e «Cloud» (mai
più «in arrivo», «in partenza», «da fuori», «nel negozio» come nome di strada). La prova dal cloud ora parte anche con
i colleghi sulla rete locale che hanno internet acceso. «Come viaggia» dal cloud: archi come linee di campo con il cloud
al centro. Unslop su prova di velocità, «Come viaggia», Rete del team e traffico; tolte tutte le animazioni di layout
della rete. Sui telefoni (5/12, APK `unslop2`): «Come viaggia» dal cloud senza chiusure sul Poco; prova dal cloud vera
Poco → S25, tutti e due sul Wi-Fi del negozio: ping 225 ms, ping sotto carico 202 ms, jitter 33 ms, download e upload
0,5 Mbit/s, 0 pacchetti persi. Con l'S25 bloccato e lo schermo spento la stessa prova perde il 100%: il collega deve
avere l'app aperta. Una prova senza misure non diventa più la «prova di prima» (`a691379`); la fase sotto il
quadrante non copre più la scala (`caba688`).

**Una sola prova di velocità (5/12, `claude/rete-dati-reali-e4e7c9`, `debc2ef`, `b8f310b`, non unito su `main`).** La «prova tecnica»
di prima è tolta: giro di tutti i colleghi sulle due strade, costo di una busta da 45 KB e tabella «Le due strade a
confronto» sono nella Prova di velocità. Il cloud si misura anche senza colleghi (il dispositivo scrive a sé stesso su
un canale di prova, solo su richiesta: 15 messaggi e circa 89 KB senza colleghi, fino a 24 messaggi in più dei pacchetti col collega, circa 132 KB in tutto); senza colleghi sulla rete locale i riquadri Download e Upload
mostrano il collegamento col modem. Ogni numero vuoto dice perché; chi non risponde a 3 pacchetti si salta. Provato
solo sul computer (jest 85 suite; eco col cloud vero: ping 50-75 ms; anteprima web: prova dal cloud senza colleghi con
ping 60,6 ms e 0 % persi). **Mai provato sui due dispositivi.** Ancora da fare in questo ramo: registro dei trasferimenti
veri, «Come viaggia» sui dati veri, grafici nuovi (varianti 17-19 in attesa della scelta dell'utente), ms ovunque.
Elenco vero dei trasferimenti: `piani di implementazione/funzionalita/rete-dati-reali.md`.

## Che cosa manca

- ***Fatto ma mai provato sui telefoni***: passaggio di mano delle foto tra più di due telefoni (3/12 notte; la foto
  in binario tra due telefoni è provata il 4/12; la strada internet con l'APK nuovo è provata il 4/12 mattina),
  raffica di modifiche dal computer, tempi da S25 a Poco (mappa 6, L2); più di 60 telefoni con i telefoni ponte.
- ***Fatto in parte***: sotto i 100 ms anche nel caso peggiore (V2); invio veloce anche per posizioni, campi e
  modelli (oggi solo prodotti e Cronologia); prova con 3 o più telefoni veri e risposta a «quanti operatori» (L2);
  schermata «Persone e telefoni» rifatta, con l'interruttore Automatico / Solo rete locale / Solo questo telefono (NET4).
- ***Non iniziato***: anteprima delle foto arrivate (C2); modem con più nodi Wi-Fi, modem senza internet, rete
  ospiti che isola i telefoni (NET0, NET3); prova sul campo con uno lontano e uno in magazzino (CF-T6); canali
  privati per ogni spazio su internet (NET2); scelta del piano Supabase; pulizia quando un telefono esce per sempre
  dal team; computer nel Wi-Fi del team (limite del browser); permesso «Rete locale» da dichiarare con targetSdk 37.
- ***Stato da verificare***: consumo di batteria del servizio «Raggiungibile» (mai misurato); se l'ultimo freno
  (40 ÷ telefoni, `6d7b1e5`) è nell'app installata (per il resoconto sui telefoni c'era ancora quello a 80, che
  può superare i 100 messaggi al secondo); il vecchio codice di rete da togliere (sezione 28).

## Difetti noti

- **Corretto il 4/12 su `claude/rete-versioni-schermo` (settima prova)**: con lo schermo spento si fermavano i timer
  JavaScript (React Native li lega ai fotogrammi), quindi internet si chiudeva dopo 65 s e le richieste restavano
  appese. Ora un colpo nativo ogni 200 ms (`TeamLinkService`, solo a schermo spento o app dietro) li fa partire:
  sul Poco a 1, 5 e 15 min di schermo spento modifica 239-350 ms, chat 153-185 ms, internet sempre aperto.
  Non provato: telefono fuori dalla lista bianca della batteria, ore di schermo spento.
- Il costo per busta (106 ms di base64 e tweetnacl) è stato tolto il 4/12 su `claude/rete-senza-base64` (non unito
  su `main`): ora 1,4-1,8 ms. Restano uguali la raffica (p95 circa 230 ms) e l'andata e ritorno (circa 30 ms); il
  tetto dei pacchetti grossi della prova (9,7 Mbit/s) è forse la codifica UTF-8 in JavaScript: non misurato.
- Sul Poco (Android 12) «Galleria» diceva «Permesso negato»: corretto (`b385270`, galleria senza permessi) e provato
  sul Poco il 4/12 su `claude/rete-versioni-schermo`; nei Permessi «Foto della galleria» ha un pulsante «Prova».

- Sul telefono che salva passano 70-90 ms prima che il cambio parta (salvataggio della scheda). Su internet si manda
  ora sul websocket della coppia (3/12 notte); il 4/12 mattina S25 → Poco, 10 prove per strada: websocket circa 209 ms
  contro 287 ms con HTTP, con il conto degli invii nel registro (prima/dopo chiuso).
- Tra due telefoni l'app fa 22-35 ms andata e ritorno e circa 2,5 Mbit/s, contro 4 ms e centinaia di Mbit/s della
  radio (3/12 notte). Il tempo andava in base64 e cifratura in JavaScript (misurato il 4/12 e tolto su
  `claude/rete-senza-base64`: 9,7 Mbit/s); l'andata e ritorno resta circa 30 ms, non spiegata.
- **Spiegato e corretto il 4/12 (settima prova)**: gli 0,2 Mbit/s tra app nuova e app di prima erano un difetto del
  lettore del Wi-Fi (`FrameReader.push` leggeva un a-capo oltre i byte validi quando una riga arrivava spezzata):
  collegamento aperto ma sordo. Ora 3,1-4,0 Mbit/s in 15 giri su 15 con l'app di prima, 10-15 Mbit/s tra app nuove;
  il saluto dichiara il livello (`p`), il titolare vede «ha una versione precedente dell'app». Le app `rete7` già
  installate hanno ancora il difetto finché non si aggiornano.
- Il blocco Wi-Fi senza risparmio (`4fa9ef1`, ping al Poco da 63-109 ms a 4-5 ms) sull'S25 vale solo con l'app davanti
  (Android 14+ ignora «alte prestazioni»); consumo di batteria non misurato.
- MIUI chiude internet al Poco 40-50 s dopo l'uscita dall'app e ferma la parte JS fino a 65-75 s: con un collega sul
  Wi-Fi i cambi arrivano lo stesso (ponte, `da8730f`); senza, al ritorno.

- Una riga cancellata entro 10 secondi dall'arrivo dal team torna indietro (NET1): costo della protezione scelta.
- Codici `LOG-anno-N` uguali se due telefoni scollegati creano un prodotto insieme (NET1); gli id restano diversi.
- Il contatore d'uso delle automazioni perde scatti tra telefoni: vince l'ultimo (NET1).
- Il 2/12 S25 e Poco non si sono ritrovati per 8 minuti dopo un distacco dal Wi-Fi: causa non trovata (`1b0c933`
  corregge solo i punti che dipendevano dai timer fermi).

## Decisioni prese

**Dell'utente.**
- 23/11: rete locale come canale principale anche senza internet, internet quando c'è, con un interruttore.
- 1/12: tutta l'app offline first; lavorare anche da un'altra città mentre in magazzino lavorano; provare il Wi-Fi
  del magazzino coi suoi nodi; interfaccia da rifare. Per ora c'è un solo modem, i nodi forse più avanti.
- 2/12: «una rete mesh che gestisca carichi e corsie per tutta l'app», «tutto istantaneo, automatico e visibile in
  un grafico». **Un account è un'azienda**: chi entra prende i dati del team, chi esce o viene tolto li perde se non
  ha un backup. Ordine delle corsie lasciato all'agente (CRONOLOGIA «2 dicembre 2026, sera»; `account-una-azienda.md`).

**Scelte dell'agente, mai riviste dall'utente** (tutte in [[Syncro Flow - Decisioni da rivedere]]).
- Non si riusano il vecchio centro né WatermelonDB. Vince il cambio più recente, campo per campo.
- Giacenze ricalcolate dai movimenti (due vendite insieme = −2). Scrive solo chi è attivo e non «Solo lettura».
- Sei corsie: controllo, tempo reale (chiamate), schede, chat, recupero, foto; la chat passa davanti dopo 300 ms.
- Freno su internet a max(5, 40 ÷ telefoni su internet) buste al secondo, per restare nel piano gratuito. Servizio
  Android «Raggiungibile» acceso in partenza: tiene sveglio il processore e consuma di più.

## Domande aperte per l'utente

- D20 — Supabase: resta il piano gratuito o si passa a quello a pagamento? Il progetto di oggi è quello definitivo?
- D22 — Il servizio «Raggiungibile» deve partire acceso? Senza numero (ticket 36): il magazzino ha internet sempre?
  Che modem c'è? Quanti telefoni, e chi lavora da lontano?

## Codice e grafo

- **Rete nuova, tutta su `main`**: `utils/sync/*.ts` (replica, hlc, engine, lanes, netQueue, metrics, stockMerge,
  collections, wire) e `src/services/sync/` (`hub.ts`, `teamSync.ts`, `useShared.ts`: una riga in ogni contesto
  condiviso). Strade: `src/services/chat/lanTransport.ts` (porta 47821), `broadcastTransport.ts`.
  Internet sul websocket: `utils/sync/pairs.ts`. Prova di velocità: `src/screens/team/SpeedTestScreen.tsx` (l'unica dal 5/12; `SpeedTestCard.tsx` tolto), `utils/sync/speedRun.ts`,
  `TeamLinkModule.kt` (`gateway`, `pingHost`).
  Schermate: `src/screens/team/TeamNetworkScreen.tsx` e `TeamDataCard.tsx`. Grafici rifatti il 4/12 su
  `claude/grafici-rete-moderni` (unito su `main` il 4/12 sera, inviato a GitHub): `NetLoadChart.tsx` (Victory Native XL 41.26 su Skia),
  `PeakChart.tsx`, `skiaGuard.tsx`, `NetLoadChartHost(.web).tsx`, `netDemo.ts`; carico, picchi, cause e stato dei
  colleghi in `utils/sync/metrics.ts` (`netLoad`, `LoadHistory`, `PeakHistory`, `causeLines`, `peerHealth`); storico
  dei picchi `src/services/sync/netHistory.tsx` (montato in `App.tsx`).
- **Vecchio centro, non riusato** (mappa 5, decisione D1): `src/services/meshServer.ts`, `meshSync.ts`,
  `src/db/sync.ts`. La vecchia «Rete del negozio» (RETE0, 24/11) è `src/screens/settings/StoreNetworkScreen.tsx`,
  `contexts/StoreNetworkContext.tsx`, `utils/storeNetwork.ts`: tolta dalle Impostazioni il 2/12, si apre ancora da
  un indirizzo. Per l'elenco (sezione 28) è codice vecchio da togliere, *Stato da verificare*. `meshAuth.ts` lo
  usa solo `meshServer.ts`; le fonti non dicono se si toglie: da verificare.
- Grafo: `graphify explain "useShared.ts"` (contesti condivisi) e `graphify path "teamSync.ts" "lanTransport.ts"`.

## Ticket e fonti

- [Ticket 10](../../piani%20di%20implementazione/funzionalita/issues/10-sincronizzazione.md),
  [Ticket 36](../../piani%20di%20implementazione/funzionalita/issues/36-telefoni-collegati.md) (NET0-NET4)
- [rete-resoconto](../../piani%20di%20implementazione/funzionalita/rete-resoconto.md) (prove e numeri),
  [map-5](../../piani%20di%20implementazione/funzionalita/map-5-rete.md),
  [map-6](../../piani%20di%20implementazione/funzionalita/map-6-rete-veloce.md)
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voci «2 dicembre 2026, sera», «3 dicembre 2026,
  mattina» e «mattina (2)»; [PIANO_IMPLEMENTAZIONE](../../piani%20di%20implementazione/PIANO_IMPLEMENTAZIONE.md),
  fase 3 (del 20/10, scritta sul vecchio centro); [PROJECT](../../PROJECT.md), «Blocchi e rischi aperti»
- [DECISIONI_DA_RIVEDERE](../../piani%20di%20implementazione/DECISIONI_DA_RIVEDERE.md), righe del 2/12 di
  `claude/mesh-offline` e `claude/rete-fase2b`

Aree collegate: [[Area 11 - Chat]], [[Area 12 - Chiamate]], [[Area 13 - Team operatori e profilo]],
[[Area 16 - Accesso cloud e primo avvio]], [[Area 27 - Prove collaudo e pulizia]]

## Variante 20 dei grafici (5/12, ramo `claude/rete-dati-reali-e4e7c9`, solo tela, nessun codice)

Tavola 20 sulla tela «Rete del team: grafici nuovi»: le sei schede scelte dall'utente (Traffico, Proprio ora, Prova di
velocità della 17; Carico della rete della 18; Corsie e Come viaggia della 19). La prima aggiunta di filtri, pulsanti
e dati dei piani è stata bocciata; la tavola corretta (e94a4f0) mette solo dati con una fonte nel codice. Tabella delle
fonti in `funzionalita/grafici-rete-scelta-5-dicembre.md`. Aperti: «Come viaggia» con le modifiche vere arrivate o con
la simulazione dell'app; tre proposte della prova di carico. Guardata solo in anteprima locale, non sulla tela vera.

## Tavola 20 nell'app (5/12 sera, ramo `claude/rete-dati-reali-e4e7c9`)

Le sette schede della tavola 20 sono nella Rete del team con i dati veri, senza doppioni (`92199b8`). Chi è collegato:
foto o simbolo del dispositivo nei cerchi, Tu nel suo gruppo con la luce azzurra, «Rete locale», linee colorate dallo
stato, luci di rete locale e cloud col colore del carico (`fbb6e3c`, `b385ae3`). La prova di velocità usa la stessa
mappa (`070a3eb`). Carico della rete come la variante 18 «linea e soglia» (`5282c8e`, `LoadCard` in `BoardCards.tsx`).

- **Provato** su S25 (titolare), Poco, emulatore telefono e tablet e computer (web, dal cloud): numeri dello schermo
  uguali alle righe `[rete] schermo:` del motore; quota del cloud 20/s con due dispositivi sul cloud; una modifica
  computer → Poco → S25 in 136 ms. Il Carico nuovo è provato solo sul computer finché l'APK `5282c8e` non è sui telefoni.
- **Difetti aperti**: «modifiche nell'ultimo minuto» conta le righe (2 per salvataggio); un vecchio «Computer» fermo
  nell'elenco del team; «Aborted()» di CanvasKit sul web dopo molti tocchi, non riprodotto.
- **Domanda aperta**: Come viaggia ogni dato, modifiche vere o simulazione.
- Dettaglio: `piani di implementazione/funzionalita/rete-resoconto.md`, sezione del 5/12 pomeriggio.

## Quattro segnalazioni sulla tavola 20 (5/12 sera tardi, `6c56827`, `ab9fca2`, `e0fda87`)

- **Ping della coppia**: per A–B il più basso fra il ping che A ha detto a B e quello che B ha detto ad A nei conti
  (`pairRtt` in `utils/sync/netBoard.ts`, `told` in `NetMetrics`). Provato su S25 e Poco: identico riga per riga.
- **«Tu»** senza numero sotto (il ping della prova di velocità resta nel riquadro, datato).
- **«Fermo» dal team**: conto `rt` col quarto numero (secondi da quando chi manda l'ha sentito); fermo solo se nessuno
  lo sente, io 15 s o un collega 70 s (`teamHeard`, `TEAM_HEARD_MS`). Provato: nessun cambio in 200 s; app chiusa su
  un emulatore, «fermo» su S25 e Poco dopo circa 20 s.
- **Prova di velocità**: restano tachimetro con riquadri e pulsante, velocità al secondo, mappa, ping per pacchetto,
  prove di prima, consigli; tolte le altre quattro (scelta lasciata dall'utente). Da ridisegnare con varianti numerate.
- **Non verificato**: computer (scheda web in secondo piano: timer una volta al minuto, coda dei ping che cresce); un
  collega tenuto «collegato» solo dai conti degli altri oltre i 15 s (solo jest). APK finale `9e9927f`.
- Dettaglio: `piani di implementazione/funzionalita/rete-resoconto.md`, «Quattro segnalazioni sulla tavola 20».

## Computer, luce, Mario e permessi (5/12 notte, `f072053`, `fc8c6d4`, `28fc15f`, `62032a1`)

- **Computer a 12 s**: la coda del cloud sul web partiva con `setTimeout(0)`, rallentato nelle schede nascoste; ora
  `MessageChannel` (`utils/sync/netQueue.ts`). Provato: scheda nascosta 7 minuti, sull'S25 il computer resta 175-191 ms.
  Il confronto con la scheda in vista coincideva già con i telefoni.
- **Luce di «Tu» ferma sull'S25**: il telefono ha le animazioni spente; luci e corsie ora si muovono comunque, più
  lente e tenui (`ReduceMotion.Never` in `BoardCards.tsx`). Provato sull'S25.
- **Mario giallo 126-265 ms** (19:44-19:47, «qui», regola della coda): non riprodotto (Poco in secondo piano e schermo
  spento 4,5 minuti: 65-87 ms coppia, verde). Il registro ora scrive il motivo del «lento».
- **Permessi a ogni aggiornamento**: ora solo alla prima apertura dopo l'installazione. Provato sull'S25: Home dopo
  l'aggiornamento e dopo l'avvio a freddo.
- APK `D:/tmp/SyncroFlow-5dic-prova3.apk` su S25, Poco e due emulatori.
