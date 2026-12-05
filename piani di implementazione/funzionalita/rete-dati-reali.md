# Rete del team: che cosa viaggia davvero e che cosa mostrano le schermate

Scritto il 5 dicembre 2026 leggendo il codice (`main` a `16452ce`), dopo che l'utente ha bocciato le schermate della
rete. È la fonte per «Rete del team», «Prova di velocità» e «Come viaggia ogni dato»: una schermata mostra un dato solo
se qui c'è scritto da dove lo prende. Le grandezze sono misurate, non stimate (`__tests__/netRealSizes.test.ts`, le
prove del 4/12 in `rete-resoconto.md`, la schermata dell'utente del 5/12).

## 1. Come viaggia un dato

- **Buste.** Ogni cosa parte chiusa per UN collega (`utils/sync/engine.ts`, `post` e `postBin`). Un cambio fatto con tre
  colleghi raggiungibili sono tre buste.
- **Strade.** Rete locale (Wi-Fi del negozio, `lanTransport.ts`), cloud (`broadcastTransport.ts`, solo col permesso e
  se il collega si è sentito da poco), ponte (un collega che raggiunge l'altro: gira le modifiche e la chat).
- **Corsie** (`utils/sync/lanes.ts`): 0 controllo, 1 chiamate (vuota), 2 schede e Cronologia, 3 chat, 4 recupero,
  5 foto e video. Passa prima la corsia col numero più basso; la chat passa davanti dopo 300 ms, il recupero dopo 2 s.
- **Dove si misura il tempo oggi.** Sempre sull'orologio di un solo dispositivo:
  - chi fa il cambio: dal tocco a quando la busta parte (`d` nella busta, `metrics.sends`);
  - il trasporto: attesa in coda e scrittura di ogni cornice, per corsia (`metrics.writes`; rete locale `onWrite`,
    cloud `onPosted`), ma senza sapere di quale busta;
  - chi riceve: arrivo dei byte, apertura, scrittura nella copia, schermo (`ArrivalInfo`, `hub.measured`,
    `metrics.arrivals`), solo per le modifiche dal vivo;
  - andata e ritorno con ogni collega (`pi`/`po`, ogni 30 s, ogni 3 s con «Rete del team» aperta);
  - foto e video: dal primo pezzo alla conferma `fok` (`NetTraffic.begin`/`finish`).
- **Che cosa manca.** Chi manda una modifica non sa quando il collega l'ha scritta: il motore non manda conferme per
  busta. Il «viaggio» delle modifiche arrivate è metà dell'andata e ritorno, cioè una stima. La chat conta byte e buste
  ma non tempi, anche se la conferma (`ack`) c'è.

## 2. Tutto ciò che l'app trasferisce tra i dispositivi

Grandezza: byte del contenuto di una busta, per collega. «Misura oggi»: che cosa l'app registra adesso.

### Modifiche dal vivo (pacchetto `ops` con `whole`, corsia 2, rete locale, cloud e ponte)

Ogni elenco condiviso è una raccolta (`utils/sync/collections.ts`); `useShared` in ogni contesto la collega al motore.
Parte solo il campo cambiato, tranne per una riga nuova, che parte intera. I cambi dello stesso giro (scheda più riga di
Cronologia) partono in una busta sola.

| Che cosa fa l'utente | Raccolte nella busta | Grandezza misurata | Misura oggi |
|---|---|---|---|
| Crea un prodotto | `products` (riga intera) + `timeline` (`created`) | 1.123 byte | partenza, coda, arrivo, schermo |
| Modifica una scheda (prezzo, note, campi) | `products` (campi cambiati) + `timeline` (`modified`) | 612 byte | come sopra |
| Sposta (posizione o quantità tra posti) | `products` (`location`, `stock`) + `timeline` (`moved` o `stock` trasferimento) | 647 byte | come sopra |
| Vende, carica, scarica, rettifica | `products` (`status`, `stock`) + `timeline` (`sold` o `stock`) | 658 byte | come sopra |
| Legge un codice o un tag | `products` (`lastScannedAt`) + `timeline` (`scanned`) | come una modifica | come sopra |
| Aggiunge una foto o un video | `products` (`images`) + `timeline` (`photo_added`); il file parte dopo, a parte | come una modifica | come sopra |
| Elimina o ripristina un prodotto | `products`, `deleted`, `timeline` (`deleted`, `restored`) | come una modifica | come sopra |
| Cambia un modello di scheda | `libraries` | dipende dai campi | come sopra |
| Cambia posizioni | `locations` | 288 byte (una posizione) | come sopra |
| Cambia scaffali | `shelves` | non misurata | come sopra |
| Cambia campi personalizzati | `fields` | non misurata | come sopra |
| Cambia la disposizione delle schede | `layout` (riga unica) | non misurata | come sopra |
| Cambia categorie | `furtypes` | non misurata | come sopra |
| Cambia contatti (clienti, fornitori) | `contacts` | non misurata | come sopra |
| Cambia la configurazione dei codici | `gs1` (riga unica) | non misurata | come sopra |
| Crea o cambia un'automazione | `automations` | non misurata | come sopra |
| Un'automazione scatta | gira sul dispositivo: partono i suoi risultati, cioè `products` e `timeline` | come una modifica | come sopra |

Il motore non distingue «spostamento», «tag» o «automazione»: vede raccolte e campi. Il nome giusto si ricava dalla riga
di Cronologia nella stessa busta (`type` e `details.movement`); senza riga di Cronologia vale il nome della raccolta.
Un tag NFC non ha un tipo suo: è una lettura (`scanned`) o un campo della scheda.

### Recupero e ingresso

| Che cosa | Pacchetti | Corsia | Strade | Grandezza | Misura oggi |
|---|---|---|---|---|---|
| Recupero per chi era via | `ops` con `pass`, a gruppi fino a 40.000 byte, poi `end` | 4 (`end` in 0 se vuoto) | tutte | secondo quanto manca | solo byte e numero di buste; nessun tempo |
| Ingresso nel team | chat `join` e `roster`, poi `have` e un recupero intero nell'ordine campi, modelli, posizioni, scaffali, categorie, contatti, layout, codici, automazioni, eliminati, prodotti, Cronologia | 3, poi 0 e 4 | tutte | tutto l'inventario | il 2/12: 26 prodotti e 54 movimenti; con 3 dispositivi 1,0 s in jest |
| Ponte delle modifiche | le `ops` dal vivo girate a chi non le ha avute | 2 | tutte | come l'originale | registro attività; nessun tempo a schermo |

### Controllo (corsia 0)

| Pacchetto | Quando | Grandezza | Misura oggi |
|---|---|---|---|
| `have`: fin dove ho i dati, chi raggiungo, come sto (code, attesa, collegamento Wi-Fi) | ogni 30 s, a ogni collegamento, al ritorno in primo piano | alcune centinaia di byte, cresce col numero dei dispositivi | byte nel tipo «Controllo» |
| `pi` / `po`: andata e ritorno | ogni 30 s; ogni 3 s con la schermata aperta | circa 130 byte | il ping di ogni collega per strada |
| `end`: fine di un recupero | dopo ogni recupero | circa 200 byte | — |

### Foto e video (solo rete locale)

| Che cosa | Pacchetti | Corsia | Grandezza | Misura oggi |
|---|---|---|---|---|
| Richiesta di un file che manca | `fget`, risposte `fno`, `fgo` (vai da chi ce l'ha già) | 2 | circa 250 byte | — |
| Foto | `fbin`, pezzi da 45.000 byte; al massimo 2 colleghi insieme per foto | 5 | 287-664 KB in 7-15 pezzi (prove del 4/12), fino a 6 MB | inizio, pezzi, fine (`fok`), byte al secondo |
| Video | `fbin` letti dal disco, al massimo 48 pezzi in coda | 5 | fino a 45 MB | come la foto, più i tempi di lettura e scrittura nel registro |
| Conferma | `fok` | 2 | circa 250 byte | chiude il trasferimento |

Dal cloud foto e video non passano dal motore: vedi la sezione 3.

### Chat (motore `utils/chat/engine.ts`, corsia 3)

| Che cosa | Pacchetto | Strade | Grandezza | Misura oggi |
|---|---|---|---|---|
| Messaggio | `msg` | rete locale, cloud, ponte (`fw` / `fwd`) | 321 byte (schermata dell'utente del 5/12, dal cloud) | byte e buste; nessun tempo |
| Conferma di consegna | `ack` | come sopra | piccola | non mostrata |
| Letto | `read` | come sopra | piccola | — |
| «Ci sono» / «esco» | `hello` (nome, indirizzi, livello dell'app) | come sopra | piccola | conta come chat |
| Gruppi | `group` | come sopra | secondo i membri | — |
| Invito e ingresso | `pair`, `join`, `ask`, `code` | come sopra | piccola | — |
| Elenco del team (ruoli, permessi, chi è uscito) | `roster` | come sopra | secondo il team | — |
| Richiesta al titolare | `req` | come sopra | piccola | — |
| Foto del profilo | `photo` | come sopra | fino a 44.000 caratteri | — |

### Prova di velocità

| Pacchetto | Che cosa misura | Corsia |
|---|---|---|
| `sp` / `sq` | un pacchetto piccolo (ping) o con riempitivo (download e upload) | 0, con riempitivo 4 |
| `bq` / `br` | il costo di una busta da 45 KB sul dispositivo del collega | 0 |
| ping di Android al modem | andata e ritorno col modem (`pingGateway`) | fuori dal motore |

## 3. Trasferimenti che non passano dalla rete del team (non misurati)

- Foto nell'archivio online (`utils/photoCloud.ts`, `contexts/InventoryContext.tsx`): solo con l'accesso al cloud.
- Copia dell'inventario nel cloud (`merge_inventory_snapshot` e il suo canale, `InventoryContext.tsx`): riceve la
  copia ma non riscrive gli elenchi quando la rete del team è attiva.
- Backup su Drive e fogli di calcolo (`backend-auth/google/`).
- Elenco degli operatori nel cloud (`backend-auth/services/operatorSync.ts`).

Nessuno di questi compare nelle schermate della rete: lì si vede solo ciò che passa tra i dispositivi.

## 4. Che cosa non esiste nel codice

- **Chiamate e videochiamate**: la corsia 1 è riservata e vuota.
- **Anteprime delle foto**: citate nel nome della corsia 4, mai fatte (nota dell'area 15, «Non iniziato»).
- **Documenti nella chat**: previsti nei commenti di `lanes.ts`, non fatti.

## 5. Che cosa mostra ogni schermata (stato al 5/12 mattina, prima delle correzioni)

### «Rete del team» (`TeamNetworkScreen.tsx`, `TrafficCards.tsx`)

| Scheda | Che cosa mostra | Da dove | Reale? | Difetti |
|---|---|---|---|---|
| Come va la rete adesso | carico in % del punto in cui le foto aspettano, ultimo minuto | code delle corsie e attesa del più vecchio (`syncHub.view`, `netLoad`) | reale | nessun tempo in ms; tre riquadri senza soglia |
| Traffico | byte al secondo, da 30 s a 7 giorni | `NetTraffic` (secondi e minuti), `PeakHistory` (ore e giorni) | reale | — |
| Cosa è passato | eventi con peso e strada | `NetTraffic.events` | reale, ma solo modifiche, chat, foto, video: senza nome del dato, senza tempi | doppione di «Come viaggia» |
| In viaggio adesso | foto o video in corso | `NetTraffic.heaviest` | reale | — |
| Che cosa occupa la rete | byte al secondo per tipo, 2 minuti | `NetTraffic.seconds` | reale | — |
| Corsie | carico per corsia, sei grafici piccoli | code per corsia | reale | nessun tempo di attesa in ms |
| Colleghi | Bene / Lento / Fermo, ping, ultima modifica | `peerHealth`, `metrics.rtt` | reale | ping senza soglia a vista |
| Picchi | carico più alto per ora, giorno, mese, anno | `PeakHistory` | reale | — |
| Numeri per chi vuole capire di più | conteggi dell'ultimo minuto, tappe di una modifica, limiti del cloud, «Prova tecnica» | `metrics.trafficSeries`, `metrics.stages`, `SpeedTestCard` | reale | la «Prova tecnica» è il doppione della prova di velocità; nomi di librerie e protocolli; «0.0 ms» |

Dati simulati: solo dal pulsante «Mostra un esempio con dati simulati», che esiste solo nella versione di sviluppo.

### «Prova di velocità» (`SpeedTestScreen.tsx`, `speedRun.ts`, `speedReport.ts`, `speedLink.ts`)

| Parte | Da dove | Reale? | Difetti |
|---|---|---|---|
| Ping, jitter, pacchetti persi | ping di Android al modem (rete locale) o pacchetti `sp` al collega (cloud) | reale | senza colleghi sulla rete locale il quadrante dice «nessun collega sulla rete locale» e basta |
| Download, upload, ping sotto carico | `engine.flow` con UN collega (`lanPeers[0]`) | reale | un solo collega: la vecchia prova li misurava tutti; senza collega le fasi risultano fatte |
| Cloud | pacchetti `sp` attraverso il cloud | reale | parte anche verso un collega con l'app chiusa (basta il permesso): 100% persi; il confronto «da prima» compare a prova in corso |
| Potenza del modem, dispositivi | collegamento Wi-Fi letto da ogni dispositivo (`sf-wifi`, `have`) | reale | — |
| Storico | le ultime prove salvate | reale | — |
| Costo di una busta sul dispositivo | — | manca | c'è solo nella vecchia prova |

### «Come viaggia ogni dato» (`TravelScreen.tsx`, `utils/sync/travelSim.ts`)

| Parte | Da dove | Reale? |
|---|---|---|
| Scena delle corsie, «Chi passa quando», tempi, «Dentro la busta» | `travelSim`: nove tipi fissi, grandezze e tempi scritti a mano, Wi-Fi «buono / medio / scarso» | **simulato**, anche sui dispositivi |
| Nome del collega, Wi-Fi di partenza | team e ultima prova di velocità | reale |

Tipi dell'elenco della sezione 2 che la schermata non conosce: Cronologia, vendite e movimenti, letture, eliminazioni,
impostazioni (nove raccolte), recupero, ingresso nel team, controllo, ponte, tutti i pacchetti della chat tranne il
messaggio, prova di velocità.

## 6. Doppioni

1. **«Prova tecnica»** (`SpeedTestCard.tsx`, dentro «Numeri per chi vuole capire di più») e **«Prova di velocità»**.
   Da unire: nella prova nuova entrano tutti i colleghi, il modem, il costo di una busta e le due strade a confronto.
   **Fatto il 5/12 (`b8f310b`)**: `SpeedTestCard.tsx` tolto; in più il cloud si misura anche senza colleghi. Non
   portati: confronto websocket / HTTP e tempi della busta tappa per tappa.
2. **«Cosa è passato»** in «Rete del team» e **«Come viaggia ogni dato»**: due elenchi di trasferimenti con fonti
   diverse. Devono leggere lo stesso registro dei trasferimenti.
3. **«Quanto ci mette una modifica ad arrivare qui»** (testo nei numeri) e i tempi di «Come viaggia»: stessa misura,
   da mostrare in un posto solo, con la soglia.
4. **Vecchia «Rete del negozio»** (`src/screens/settings/StoreNetworkScreen.tsx`): tolta dai menu il 2/12, si apre solo
   da un indirizzo. Codice vecchio da togliere (sezione 28 dell'elenco del 3/12), fuori da questo lavoro.

## 7. Che cosa serve per mostrare tutto dal vivo

- Un **registro dei trasferimenti** (`utils/sync/transfers.ts`): per ogni busta vera il nome del dato (dalla raccolta e
  dalla riga di Cronologia), corsia, strada, byte, collega e le tappe con i loro tempi.
- Le **tappe di chi manda** legate alla busta: in coda, scritta sulla rete (oggi il trasporto le misura senza sapere di
  quale busta sono).
- Una **conferma** da chi riceve con i suoi tempi (attesa, apertura, scrittura), chiesta solo mentre una schermata della
  rete è aperta: sul cloud ogni busta conta due messaggi sul limite di 100 al secondo. Le app di prima non rispondono:
  «—» e il motivo.
- La chat: tempo dalla partenza alla conferma di consegna (`ack`), che esiste già.
