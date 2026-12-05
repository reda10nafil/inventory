# Grafici della rete: la scelta dell'utente (5 dicembre 2026)

Risposta dell'utente alle varianti 17, 18 e 19 della tela «Rete del team: grafici nuovi»
(https://claude.ai/artifact/CocDVRzYUsuQFrBkbp1cEP, slug `5f9670df-6d1e-41de-90f3-468b2c5662e4`).
I file delle tre varianti sono salvati in [`grafici-rete-template/`](grafici-rete-template/): `Main.dc.html` è la 17,
`V18.dc.html` la 18, `V19.dc.html` la 19, `canvas.json` la disposizione.

## Giudizio

Lo stile è quello giusto («era proprio quello a cui miravo»): vetro scuro, aree morbide, come nel video. Mancano
**i filtri, le informazioni e tutte le altre schermate**: le varianti ridisegnavano solo quattro pezzi, mentre sui
dispositivi i grafici sono molti di più. Prima del codice serve una tavola completa (variante 20), da far approvare.

## Che cosa prendere da ogni variante

| Pezzo | Da dove | Note dell'utente |
|---|---|---|
| Stile di tutto | 17 (vetro) | base di ogni scheda |
| Traffico per tipo di dato | 17 | aree impilate, periodi, etichette col valore |
| Carico di rete | 18, seconda scheda («Carico di rete»), portata nello stile della 17 | nelle altre non c'è e lo vuole |
| Corsie di adesso | 19 | con le modifiche qui sotto |
| «Come viaggia ogni dato» | 19, ultima scheda | perché mostra locale, remoto e tanti dati |
| «Proprio ora» (dispositivi collegati, attesa di ogni corsia, quota in locale) | 17, seconda scheda | tenuta col commento sulla tela, vedi sotto |
| Prova di velocità | 17 (commento sulla tela: «la prova di velocità è quella del 17»; prima aveva detto un misto delle tre) | resta la prova che c'è già |
| Prova di carico (nuova) | nello stesso stile della prova di velocità della 17 | l'utente (5/12): lo «stress test» è una prova nuova, vedi sotto |

### Commento dell'utente sulla tela (5/12, sulle tre varianti insieme)

Parole dell'utente: «Utilizza solo questi qui. Non crearne di nuove. La prima e la seconda sono del '17, la seconda del
'18, e l'ultima è la seconda del '19; la prova di velocità è quella del '17.»

Le schede a cui si riferisce, nell'ordine in cui stanno nei template:
- **17** (`Main.dc.html`): prima «Traffico», seconda «Proprio ora» (dispositivi collegati, attesa di ogni corsia, quota
  del traffico in locale), terza «Prova di velocità»;
- **18** (`V18.dc.html`): seconda «Carico della rete»;
- **19** (`V19.dc.html`): seconda «Corsie, adesso»; ultima «Come viaggia ogni dato» (già scelta a voce: il commento,
  dettato, si legge sia «l'ultima è la seconda» sia «l'ultima e la seconda»).

Lettura (mia, da far confermare se serve): **queste schede sono gli unici modelli**. La variante 20 non inventa stili o
tipi di grafico nuovi: ogni schermata della rete, la prova di carico e «Dove passa la prova» si compongono con queste
schede e con le aggiunte chieste a voce (filtri, quanti e verso chi, corsie in attesa, rivedere il passato,
spiegazioni). La prova di velocità segue quella della 17, non più un misto delle tre.

### «Carico della rete» (precisazione dell'utente, 5/12)

La scheda della 18 **resta com'è**: numero grande in percento con la parola (leggero, medio, collo di bottiglia) e
l'attesa del più vecchio in ms, barra a tre zone col segno, grafico degli ultimi 60 s con le due soglie tratteggiate e
l'etichetta che segue il dito. Piace perché è semplice e dice subito in che fascia siamo e se va bene o male.
Da aggiungere:
- **due carichi**: quello della rete locale e quello da remoto (quando si lavora a distanza), con un selettore o due
  schede uguali;
- **tocco sulla scheda**: si allunga e mostra qualche dato in più (che cosa sta caricando la rete: corsie, tipi di
  dato, colleghi) e i **consigli per alleggerire il carico**, scritti in parole semplici.

## Che cosa manca e va aggiunto

**Corsie**
- quanti pacchetti ci sono in ogni corsia e **verso chi** vanno;
- le corsie **in attesa** (la coda), che in nessuna delle tre si vedono;
- toccare un pacchetto in viaggio per vedere **che cos'è** e i suoi dati (tipo, grandezza, collega, strada, tempi);
- **dal vivo oppure rivisto**: come una videocamera che ha ripreso le corsie, si sceglie una data e un'ora (oggi, una
  settimana fa, due, tre… fino a un anno) e si rivede che cosa è passato.

**«Come viaggia ogni dato»**
- partire da come funziona l'app: dove si vede la creazione di un prodotto fatta dalla schermata «Aggiungi», con le
  foto e tutto; dove passa ogni suo pezzo (riga del prodotto, riga di Cronologia, foto, video);
- tutti i tipi di dato dell'elenco in [`rete-dati-reali.md`](rete-dati-reali.md), non un campione.

**Filtri e orari** su tutti i grafici: periodo, data e ora, tipo di dato, collega, strada.

**Tutte le schermate, non quattro pezzi.** Da ridisegnare nello stile scelto ogni scheda che oggi c'è:
- «Rete del team» (`TeamNetworkScreen.tsx`, `TrafficCards.tsx`, `NetLoadChart.tsx`, `NetTrafficCharts.tsx`,
  `PeakChart.tsx`, `TeamDataCard.tsx`): stato, colleghi, corsie, carico, traffico (grafici 1, 4 e 5), picchi, «Cosa è
  passato», numeri per chi vuole capire di più;
- «Prova di velocità» (`SpeedTestScreen.tsx`): tachimetro e riquadri, le due strade a confronto, velocità secondo per
  secondo, **«Dove passa la prova»**, ping pacchetto per pacchetto, potenza del modem, dispositivi sulla rete locale,
  colleghi, prove di prima, consigli;
- «Come viaggia ogni dato» (`TravelScreen.tsx`).

**«Dove passa la prova»** (schermata mandata dall'utente: Tu, Modem, Mario, Cloud, Computer): rifarla meglio, in modo che
regga altri dispositivi quando si aggiungono, e che dica chi è collegato, chi è online e da dove (locale o remoto).

**Spiegazioni**: per chi non sa leggere un grafico, ogni scheda ha due righe che dicono che cos'è, come si legge e a che
cosa serve.

**Tema**: l'utente usa il tema chiaro (la schermata che ha mandato è chiara); le varianti sono scure. La tavola
completa va disegnata nei due temi.

## Domande ancora aperte

1. ~~Rivedere fino a un anno~~: chiusa, vedi «Rivedere le corsie» qui sotto.
2. ~~«Stress test»~~: chiusa, l'utente ha risposto «prova di carico nuova» (5/12). Vedi «Prova di carico» qui sotto.
4. ~~Prova di carico dal cloud~~: chiusa, l'utente ha detto solo sulla rete locale (5/12).
3. ~~Nomi delle due strade~~: chiusa, vedi «Nomi e architettura» qui sotto.

## Prova di carico (nuova, risposta dell'utente del 5/12)

Lo «stress test» **non** è la prova di velocità: è una prova nuova, che oggi nell'app non esiste. Manda tanti pacchetti
insieme, a gradini che crescono, per vedere **quando la rete cede**: le attese salgono, i pacchetti si perdono, le
corsie si riempiono. Non è nel piano approvato: è un passo in più, da disegnare nella variante 20 e poi da scrivere.

Da mostrare nella tavola:
- il carico che sale a gradini e il **punto in cui cede**, sulla stessa scala della scheda «Carico della rete»
  (leggero, medio, collo di bottiglia);
- a ogni gradino: ping, jitter, pacchetti persi in ms e in percento, e quante buste restano in attesa per corsia;
- **chi cede prima**: quale collega e quale strada;
- alla fine una frase semplice («la rete regge fino a N pacchetti al secondo») e i consigli per alleggerire.

**Deciso dall'utente (5/12): solo sulla rete locale, mai dal cloud** (dal cloud manderebbe moltissimi messaggi, e il
cloud è di riserva). Nella tavola la prova di carico non ha la scelta della strada: se non c'è nessun collega sulla
rete locale dice perché non può partire.

Proposte da far decidere, non ancora scelte:
- pacchetti di prova finti, che non toccano i dati veri e non restano sui dispositivi;
- si ferma da sola al primo cedimento e ha una durata massima; si può fermare a mano;
- risponde solo chi ha l'app aggiornata; per gli altri «—» col motivo.

## Rivedere le corsie (deciso dall'utente, 5/12)

L'utente ha approvato la proposta («esattamente come me l'hai descritto»):
- **ultimi 7 giorni**: ogni pacchetto con i suoi dati (tipo, grandezza, collega, strada, tempi); si rivede come una
  ripresa e ogni pacchetto si può toccare;
- **da 7 giorni a un anno**: un riassunto per minuto (quanti, di che tipo, verso chi, quanto hanno aspettato); si
  rivede l'andamento, non il singolo pacchetto, e la scheda lo dice in una riga;
- quello che è passato prima di questa modifica non si può rivedere: oggi l'app tiene solo i picchi per ora, giorno e
  mese (`NetHistoryRecorder`). Dove il dato non c'è, «—» col motivo.

## Nomi e architettura (dalla sessione offline-first, 5/12)

Nota intera in [`grafici-rete-template/architettura-rete-per-grafici.md`](grafici-rete-template/architettura-rete-per-grafici.md)
(è una nota di lavoro di un'altra sessione, ramo `claude/rete-offline-first-234f94`, non unito). Per le tavole conta:

- **Modalità** di un dispositivo (parole dell'utente): «Locale (stessa rete Wi-Fi)» e «Remoto (via internet)».
- **Strade** di una busta: «Rete locale», «tramite <collega>» (ponte), «Cloud» (di riserva: «riserva» va nella
  descrizione, non nel nome) e, in arrivo, «Collegamento diretto» tra due dispositivi lontani. I grafici devono reggere
  una strada in più senza rompersi.
- **Cloud chiuso non è un guasto**: con tutto il team in rete locale il collegamento al cloud resta chiuso apposta.
  Chiuso e «in ascolto» sono stati normali (grigio, «Non serve adesso»), mai rossi. Serve uno stato vuoto che lo dica
  («Oggi niente è passato dal cloud») al posto di un grafico piatto.
- **Misure vere da mostrare**: quota del traffico in locale, buste e byte passati dal cloud oggi e nel mese da questo
  dispositivo, «senza passare dal cloud», stato del collegamento al cloud col motivo, permesso da remoto di ogni
  persona, stato dell'invito (codice che scade in un minuto, «Collegato dalle HH:MM», «Revocato alle HH:MM»). Niente
  «messaggi risparmiati»: sarebbe un numero inventato. Niente confronto col limite del piano.
- **Parole da non usare**: «sincronizzazione continua», «sempre collegato al cloud», e tutto ciò che fa pensare che il
  lavoro di ogni giorno passi da server esterni.

## Dove salvare i template

Richiesta dell'utente: a lavoro finito i template vanno salvati. Stanno in `grafici-rete-template/` in questo
documento (sorgenti della tela) e sulla tela in Claude Design; la variante 20 va aggiunta nello stesso posto.

Variante 20 (5/12, approvata nella forma dall'utente: «questa è la tavola che volevo»): `grafici-rete-template/V20.dc.html`
(tema chiaro) e `V20-scuro.dc.html` (scuro), sulla tela a destra della 19. Si generano da un sorgente solo:
`grafici-rete-template/v20/src/0-rete.tpl.html` con `node build.mjs` (cartella `v20/`, colori dei due temi in
`build.mjs`, funzioni comuni in `base.js`); `node canvas.mjs <altezza>` scrive `canvas.json`; `node preview.mjs anteprima
"V20"` apre un'anteprima locale (anche accanto a `Main|V18|V19`).

## Variante 20: da dove viene ogni dato (5/12, rifatta dopo la correzione dell'utente)

La prima aggiunta di informazioni è stata bocciata: pulsanti inutili e non in buon italiano («Dal vivo», «Tutti i
tipi», «Prodotto da «Aggiungi»»), filtri, schede aperte al tocco e dati che l'app non ha. La tavola è ripartita da
quella approvata (`afbdf7c`) e ogni numero ora ha una fonte nel codice. Nessun pulsante nuovo: solo testi e valori
dentro gli elementi che le schede avevano già. I valori sono simulati; nomi, grandezze e soglie sono quelli veri.

Schermate vere dell'app lette prima di correggere (`src/screens/team/`):
- **Rete del team** (`TeamNetworkScreen.tsx`, `TrafficCards.tsx`): Come va la rete adesso (carico 0-150 %, tre
  fasce, colleghi collegati, modifiche dell'ultimo minuto, tempo di una modifica fino a qui), Traffico (30 s - 1 anno,
  modifiche, chat, foto, video), Cosa è passato, In viaggio adesso, Che cosa occupa la rete, Corsie (buste in coda per
  corsia), Colleghi (stato, ping, ultima modifica), Picchi, Numeri per chi vuole capire di più (tappe di una modifica
  arrivata, limite del cloud, il più vecchio in coda).
- **Prova di velocità** (`SpeedTestScreen.tsx`): modem, cloud, colleghi, download e upload con un collega alla volta,
  potenza del modem, dispositivi, prove di prima, consigli.
- **Come viaggia ogni dato** (`TravelScreen.tsx`): una simulazione (`travelSim.ts`): si scelgono dei simboli che
  partono insieme e si guarda chi passa prima; pesi indicativi, Wi-Fi «buono / medio / scarso».

| Scheda | Che cosa mostra adesso | Fonte nel codice |
|---|---|---|
| Chi è collegato (nuova, in cima, 5/12 sera) | mappa di tutti i dispositivi: tu e il modem, i colleghi sulla rete locale, chi passa dal cloud, chi fa da ponte, chi non è collegato; una linea principale per riga e un ramo per dispositivo, quattro per riga, regge dieci e più; spessore = Mbit/s del Wi-Fi, sotto il nome il ping; stati Bene / Lento / Fermo; tocco su un punto → riquadro come «Dove passa la prova» (modem, tu, cloud, ogni collega) | `view.peers` (route, bridge, rttLan, rttNet, lastHeard, lastData, stats), `peerHealth` (`PEER_SLOW_MS` 150 / 800 / 1.200 ms, `PEER_SILENT_MS` 15 s), Wi-Fi da `sf-wifi` nel `have`, testi del modem da `SpeedTestScreen.tsx` |
| Traffico | sette periodi come l'app (30 s, 5 min, 1 ora, 24 ore, 7 giorni, 30 giorni, 1 anno); quattro tipi; parola del volume; riga «si misura su questo dispositivo mentre l'app è aperta» | `NET_RANGES`, `LAYERS` in `TrafficCards.tsx`, `VOLUME_LIMITS` e `VOLUME_NAMES`, testo dei Picchi |
| Proprio ora | modifiche nell'ultimo minuto con la linea dei secondi; quota di pacchetti al secondo di questo dispositivo sul cloud (100 × 0,8 / 2 / dispositivi sul cloud) e limite di 100 messaggi al secondo del team. Colleghi collegati e corsie tolti: erano doppioni di «Chi è collegato» e «Le corsie, adesso» | `perMin` in `TeamNetworkScreen.tsx`, `api.netRate()` e `PLAN_MSGS_PER_SEC` in `teamSync.ts` |
| Carico della rete | fasce vere: leggero sotto 30 %, medio fino a 100 %, collo di bottiglia da 100 % (le foto aspettano); grafico fino a 150 %; frase dell'app per ogni fascia; il più vecchio in coda | `bandOf`, `NET_MEDIUM`, `NET_TOP`, `NET_BAND_NAMES`, `BAND_SENTENCE`, `view.oldest` |
| Prova di velocità | come approvata; «veloce sotto 20 ms» (modem) e «sotto 300 ms» (cloud); download e upload con un collega alla volta | `speedReport.ts`, `speedRun.ts` (`lanPeers[0]`) |
| Le corsie, adesso | cinque corsie con le parole dell'app («libera», «N in coda», «aspettano»), anche Controllo; attesa in coda (metà degli ultimi 10 minuti); sotto il nome che cosa porta e la sua regola (passa per primo, leggero sotto 300 ms, passa davanti dopo 300 ms o 2 s, aspettano tutto il resto); trattini = buste in coda | `view.queues`, `metrics.writeStages()`, `LANES_SHOWN`, `LANE_NAMES`, `LANE_HELP`, `LANE_MAX_WAIT`, `NET_MEDIUM` |
| Come viaggia ogni dato | le ultime modifiche arrivate qui, con sei tappe: partenza (misurata da chi l'ha fatta), viaggio (metà del ping, stima, «—» se non misurato), attesa, apertura, scrittura, schermo; quante modifiche nella busta; strada | `metrics.arrivals` (`Arrival`) |

Tolti dalla tavola approvata perché senza fonte: «98 % in locale» e «oggi N messaggi dal cloud» (l'app non conta il
traffico per strada e per giorno), «normale sotto 50 ms» e le fasce al 40 e 75 %, le tappe «Scritto dal collega» e
«A schermo da lui» per le modifiche mandate da qui (chi riceve non rimanda i tempi), i nomi «Vendita», «Ingresso nel
team» e simili (il motore vede raccolte, non azioni).

Domanda aperta per l'utente: «Come viaggia ogni dato» deve mostrare le modifiche vere arrivate (come ora sulla
tavola) oppure la simulazione dell'app, dove si scelgono i simboli e partono insieme? Restano da decidere anche le
tre proposte della prova di carico, che non è sulla tavola.
