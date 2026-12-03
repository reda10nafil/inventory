---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 09 - Navigatore del magazzino"
stato: "Non iniziato: l'utente ha detto di farlo più avanti, dopo uno studio attento"
fonti_lette: "2026-12-03"
---
# Area 09 - Navigatore del magazzino

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 9 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

> **Si fa più avanti.** Parole dell'utente del 1° dicembre: «Dovrebbe essere studiata molto più attentamente, per cui
> la faremo più avanti». Prima di qualunque codice viene lo studio NAV0. Tutto quello che segue è un piano.

## Che cosa fa

Dovrà essere un navigatore «in stile Google Maps, ma per il magazzino»: una mappa del magazzino creata nell'app, il
punto dove sono io, la strada fino allo scaffale e al ripiano giusto, i colleghi e le segnalazioni sulla mappa.
Oggi **non esiste niente**: nell'app non c'è nessuna coordinata, corsia, piano o mappa (ticket 42).

**Che cosa ha chiesto l'utente** (1° dicembre, punto H e tre messaggi dopo; lui lo chiama «solamente uno spunto»):

- mappa del magazzino in 3D, poi «2D e 3D tutti e due»; disegnata su una griglia; una mappa per ogni luogo
  (magazzino, negozio, un altro magazzino); deve capire scaffali, ripiani e piani dell'edificio, anche l'altezza;
- dove sono gli operatori e che cosa fanno, in tempo reale o dalle letture; segnalazioni (carrelli, pavimento
  bagnato) e percorsi che le evitano;
- da una packing list parte la guida fino allo scaffale e alla posizione giusta del prodotto;
- posizione stimata con quello che il telefono ha già (Wi-Fi, contapassi, giroscopio); **«se mi perdo» leggo uno
  scaffale o un prodotto e l'app ricalcola**; algoritmi che correggono mentre si usa; poca batteria;
- fotocamera con le frecce, ma a pulsante, così non scarica.

## Fatto e verificato

Niente di fatto. Pezzi dell'app di oggi che verrebbero riusati (ticket 42, letto nel codice il 1/12):

- **Posizioni** (nome, colore, capienza, codice, tag NFC) e **scaffali** (posizione, categoria, codice, tag NFC,
  ripiano o barra, lunghezza, profondità e altezza in cm, peso e pezzi massimi): [[Area 03 - Scaffali]].
- **Dove sta un prodotto** (posizione e scaffale) e **quanto è pieno uno scaffale** si sanno già.
- **Scanner e NFC**: ogni lettura sarà un punto sicuro ([[Area 04 - Codici etichette NFC e scanner]]).
- In `package.json` ci sono già `expo-sensors` (passi, bussola, giroscopio), Skia ed `expo-gl` (disegno): controllato
  il 3/12. Secondo il ticket 42 mancano una libreria 3D e qualunque libreria per misurare Wi-Fi o Bluetooth.

## Che cosa manca

Tutto *Non iniziato* (ticket 42, righe 21 e 22 di `map-4`).

- **NAV0 — studio, prima di tutto**: che cosa lascia fare Android col Wi-Fi e con la misura della distanza dai nodi;
  precisione di contapassi e bussola (prova camminando 20 m); a quale nodo è collegato il telefono; come fare il 3D;
  trasmettitori Bluetooth e batteria; differenze tra Android e iPhone. Esce con numeri e una proposta.
- **La base, senza hardware nuovo** — NAV1 pianta (zone, scaffali, muri, porte, piani, editor col dito, ricalco da
  una foto), NAV2 percorso (strada più corta, indicazioni, «Dov'è?» dalla Scheda), NAV3 «dove sono» (punto sicuro a
  ogni lettura, adesivi QR o NFC di riferimento, «Dove sono? Scansiona», ricalcolo).
- **Movimento** — NAV4: passi e direzione tenuti sui corridoi, giroscopio, barometro per il piano, taratura del passo.
- **Lavoro e persone** — NAV5 giro di prelievo; NAV6 colleghi sulla mappa, avatar toccabile, segnalazioni.
- **Il resto** — NAV7 vista 3D coi ripiani colorati; NAV8 Wi-Fi o Bluetooth come sorgente; NAV9 l'app impara dall'uso;
  NAV10 fotocamera con le frecce; NAV11 vista del titolare dal computer, mappa di calore, consigli.
- **Extra del progetto**: foto degli scaffali, guida a voce, «Dove lo metto?», automazioni che partono da una zona,
  pulsante d'aiuto, «Portami a…», mappa rilevata camminando, giro di Audit e Conta sulla mappa.

**Da che cosa dipende**

- NAV1 non dipende da niente; NAV2 da NAV1; NAV3 da NAV2. NAV4, NAV7, NAV8 e NAV10 aspettano i numeri di NAV0.
- NAV5 viene dopo la lista di prelievo (DOC2, [[Area 08 - Ordini e documenti]]) e l'esecuzione che spiega (RUN1).
- NAV6 viene dopo la rete a distanza e gli operatori dello spazio (NET2, OP2: [[Area 15 - Rete e telefoni]],
  [[Area 13 - Team operatori e profilo]]). NAV11 dopo NAV6.
- Chi aspetta quest'area: il giro di sistemazione (SIS1, dopo NAV3, [[Area 10 - Arrivo merce e sistemazione]]), il
  passo «Portami lì» delle automazioni, la vista del titolare dei compiti (LAV5).

## Difetti noti

Nessuno scritto nelle fonti (non c'è ancora codice).

## Decisioni prese

**Dell'utente** (tutte del 1° dicembre)

- **Si fa più avanti, dopo uno studio più attento.**
- 2D e 3D tutti e due; una mappa per luogo; piani, scaffali e ripiani.
- Deve bastare quello che c'è nel telefono. L'hardware in più (nodi, trasmettitori) è facoltativo e si configura.
- Telefoni: iPhone 15 in su, Android 16 o 17. Un solo modem per ora, da Wi-Fi 6 in poi; nodi forse più avanti.
- Fotocamera con le frecce: sì, a pulsante. UWB: per ora no, «più avanti perché no».

**Scelte dell'agente, mai riviste dall'utente**

- Nessuna riga sul navigatore in [[Syncro Flow - Decisioni da rivedere]].
- Proposte del ticket 42, non approvate: prima la pianta 2D e la guida con le letture (NAV1-NAV3), poi il resto; ogni
  tecnologia in più è una «sorgente di posizione» da accendere in Hardware; pianta in Skia, calcoli in funzioni pure.
- La scala delle tecnologie e le precisioni scritte nel ticket sono «progetto, non ancora verificato»: le misura NAV0.

## Domande aperte per l'utente

- D26 — Misure e piani del magazzino, quanti scaffali, c'è una planimetria? Adesivi QR o NFC nelle corsie vanno
  bene? I colleghi si vedono sempre durante il lavoro o solo quando navigano?
- Già risposto il 1/12: 2D e 3D; niente hardware obbligatorio; modelli dei telefoni e modem.

## Codice e grafo

Nessun file di quest'area (`utils/warehouseMap.ts` è solo un nome proposto nel ticket). File di oggi da cui partire:

- `contexts/LocationsContext.tsx` (posizioni), `utils/shelves.ts` (scaffali, `fitsShelf`, `fitCount`, `fillLevel`),
  `components/ShelfSpace.tsx`, `src/screens/ScannerScreen.tsx`, `utils/nfcService.ts`.
- Grafo: `graphify explain "shelves.ts"`, `graphify affected "fitsShelf()" --depth 1`,
  `graphify explain "LocationsContext.tsx"`.

## Ticket e fonti

- [Ticket 42](../../piani%20di%20implementazione/funzionalita/issues/42-navigatore-del-magazzino.md) (NAV0-NAV11)
- [Ticket 51](../../piani%20di%20implementazione/funzionalita/issues/51-hardware-facoltativo-e-capi-di-alta-gamma.md) (hardware e telefoni)
- [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md), righe 21 e 22
- [Richieste del 1° dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md), punto H e messaggi 3 e 4

Aree collegate: [[Area 03 - Scaffali]], [[Area 04 - Codici etichette NFC e scanner]],
[[Area 08 - Ordini e documenti]], [[Area 10 - Arrivo merce e sistemazione]], [[Area 15 - Rete e telefoni]],
[[Area 21 - Blocchi futuri]]
