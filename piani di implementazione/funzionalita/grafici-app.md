# Grafici di Syncro Flow: ricerca, piano per tutta l'app, ordine dei lavori (4/12/2026)

Richiesta dell'utente del 4/12 sera: grafici nuovi, interattivi e fluidi, prima per la rete del team in tempo reale e
poi per tutta l'app. Le varianti si disegnano con Claude Design, numerate, e l'utente sceglie (sua indicazione del
4/12 sera). Ramo: `claude/loving-greider-92dd76`, da `main` `14ffd0d`.

Varianti della rete in tempo reale: canvas «Syncro Flow – Grafici della rete del team (varianti)»,
https://claude.ai/artifact/C4zPjAj663tCvRKRWxZQRJ (6 schermate numerate, dati simulati, toccabili).

## 1. Ricerca

### Librerie per React Native (RN 0.81, Reanimated, Skia, anche web)

| Libreria | Come disegna | Tipi | Dal vivo, zoom e trascinamento | Web | Giudizio |
| --- | --- | --- | --- | --- | --- |
| **Victory Native XL** 41.26 (già nell'app) | Skia (GPU) + Reanimated + Gesture Handler | linee, aree, barre, barre impilate e raggruppate, torte e ciambelle (`PolarChart`), assi, mirino | sì: `chartPressState` per il mirino; `transformState` con `transformConfig` per trascinare e pizzicare solo sull'asse x (documentazione attuale; da controllare sulla 41.26 installata prima di usarlo) | sì, con CanvasKit (già fatto in `NetLoadChartHost.web.tsx`) | **scelta**: un solo motore per telefono e web, 60 disegni al secondo, già provato sui due telefoni |
| react-native-gifted-charts | SVG (`react-native-svg`) | moltissimi tipi pronti, belli subito, anche 3D e gradienti | trascinamento sì; dati al secondo con centinaia di punti più lenti (SVG) | sì | secondo motore e stile diverso: no |
| @wuba/react-native-echarts (Apache ECharts) | Skia o SVG (le fonti si contraddicono: c'è chi scrive WebView; da controllare sulla documentazione) | tutti: mappa di calore, calendario, flussi (sankey), `dataZoom` per il tempo | sì, con `dataZoom` | sì | pesante (ECharts intero) e comandato a oggetti: **di riserva** per i flussi tra posti, se Skia non basta |
| react-native-wagmi-charts | Reanimated + SVG | linea e candele (finanza) | mirino sì | parziale | solo linee: no |
| react-native-graph (Margelo) | Skia | una linea veloce | mirino sì | no | solo una linea: no |

Fonti consultate: documentazione di Victory Native XL (Context7, `/formidablelabs/victory-native-xl`, pan e zoom),
[PkgPulse 2026](https://www.pkgpulse.com/guides/victory-native-vs-react-native-chart-kit-vs-echarts-rn-2026),
[LogRocket](https://blog.logrocket.com/top-react-native-chart-libraries),
[HackerNoon](https://hackernoon.com/react-native-echarts-vs-victory-native-vs-react-native-chart-kit-which-solution-is-better),
[repository Victory Native XL](https://github.com/FormidableLabs/victory-native-xl). Nessuna fonte misura il traffico
al secondo o lo zoom: le prove vere sono quelle sui telefoni.

### Ishtar Lab (solo lettura, `C:/Users/reda_/Desktop/redx`)

- La prima versione (`frontend/ishtar-lab`, già compilata) disegna i grafici in SVG dentro React per il web e li anima
  con GSAP (la linea si «disegna» da sinistra, le barre salgono una dopo l'altra).
- La versione 2 (`versione 2/piattaforma/apps/console/src/componenti/Grafici.tsx`) ha componenti propri, senza
  libreria: aree impilate, linea con il periodo prima tratteggiato, colonne, «scintille» nei numeri, anelli, barre.
  Curve morbide, salita di 1,1 s che rallenta alla fine, cambio di periodo in 0,6 s, pillola con il valore sotto il
  dito, rispetto del «movimento ridotto».
- **Non c'è una libreria da portare**: è web (DOM e SVG), non React Native. Si porta lo **stile**: curve morbide,
  salita animata, pillola sotto il dito, confronto con il periodo prima, scintille. Tutto si fa con Victory Native XL,
  Skia e Reanimated, che sono librerie (la regola dell'utente vieta i grafici disegnati a mano e datati).

## 2. Quali grafici servono, schermata per schermata

I dati ci sono già quasi tutti: prodotti con posto, giacenza per posto e scorta minima (`types/index.ts`, `utils/stock.ts`),
Cronologia con i movimenti (`carico`, `scarico`, `trasferimento`, `rettifica`, motivi `vendita`, `acquisto`, `reso`…),
autore di ogni azione, rete del team.

| Schermata | Grafico | A che cosa serve |
| --- | --- | --- |
| **Rete del team** (prima) | traffico al secondo colorato per volume; filtro del tempo da secondi ad anni con zoom e trascinamento; cronologia di ciò che è passato (modifica, foto, video, chat) con peso e durata; storico dei picchi | vedere un video passare secondo per secondo, capire quando e perché la rete era carica |
| **Home / Cruscotto** (Area 20) | numeri chiave con scintilla (pezzi, valore, venduti oggi e nella settimana, sotto scorta); ciambella della merce per posto; venduti per giorno con il periodo prima tratteggiato | il titolare capisce in 5 secondi come va |
| **Magazzino e posti** (Area 2) | barre impilate della giacenza per posto (negozio, magazzini, altri) e per categoria; età della merce | dove sta la merce, che cosa è ferma da mesi |
| **Sotto scorta** (Area 2) | per ogni prodotto una barretta giacenza contro scorta minima; giorni prima di finire (dalla media degli scarichi) | che cosa riordinare e quando |
| **Scheda prodotto** | linea della giacenza nel tempo con i movimenti come punti (carico, scarico, trasferimento, rettifica) e la scorta minima tratteggiata | la storia di un prodotto a colpo d'occhio |
| **Cronologia** (Area 17) | movimenti per giorno, impilati per tipo; calendario delle attività | quanto lavoro passa, giorno per giorno |
| **Spostamenti tra posti** | flussi da posto a posto nel periodo (larghezza = pezzi spostati) | dove va la merce tra negozio e magazzini |
| **Carichi e scarichi** | carichi contro scarichi per settimana (barre opposte sopra e sotto lo zero) | entrate e uscite in equilibrio o no |
| **Scaffali** (Area 3) | riempimento per scaffale rispetto alla capienza; più avanti la mappa del magazzino colorata (Area 9) | dove c'è posto |
| **Prova di velocità** (rete del team) | durante la prova i ping di ogni collegamento dal vivo (modem, ogni collega sul Wi-Fi e su internet); alla fine il giudizio per strada e per dispositivo, la velocità, lo storico delle prove | capire subito se il Wi-Fi del negozio o internet vanno bene, e se peggiorano (varianti 7, 8, 9 del canvas) |
| **Lavoro del team** (Area 13, 14) | azioni per persona e per tipo (creati, spostati, venduti, conte) al giorno; ore di attività in un calendario; tempo medio di una conta o di un arrivo merce; compiti aperti e chiusi | come si distribuisce il lavoro, nei giorni e nelle ore |
| **Vendite** (Area 19) | incasso e pezzi venduti per giorno, settimana, mese, anno, con il periodo prima tratteggiato; per categoria, per posto (negozio, online), per venditore; margine dove c'è il costo; tempo tra arrivo e vendita | che cosa rende e chi vende |
| **Automazioni** (Area 7) | esecuzioni al giorno riuscite e fallite; quali scattano di più; tempo di esecuzione; ultima esecuzione per automazione | se le automazioni lavorano o si sono fermate |
| **Errori e salute dell'app** (Area 20, registro uso) | errori per giorno e per tipo (rete, foto, import, sincronizzazione, permessi), per telefono e versione dell'app; arresti; avvisi della rete (freno delle foto, colleghi fermi) | trovare i guasti prima che li segnali qualcuno |
| **Chat** (Area 11) | messaggi al giorno per gruppo, tempi di consegna e di lettura, messaggi non arrivati | se la chat consegna bene |
| **Foto, video e spazio** (Area 5) | spazio occupato sul telefono e online, foto e video in attesa di passare, dimensione media | quando serve fare pulizia |
| **Backup, import e cloud** (Area 6, 16) | backup riusciti per giorno, dimensione, ultimo riuscito; righe importate e scartate; modifiche mandate al cloud | che i dati siano al sicuro |
| **Codici, NFC e scanner** (Area 4) | letture per giorno, codici non trovati, etichette stampate | se le etichette funzionano |
| **Futuri** | previsione di riordino, rotazione della merce, classi A-B-C, arrivi attesi (Area 10), ordini (Area 8) | decidere prima |

## 3. Una base comune per tutti i grafici

Da fare estraendola dalla rete del team, così ogni grafico nuovo è uguale agli altri:
- **Scheda del grafico** (titolo, numero grande, fascia in una parola, grafico, frase sotto);
- **Filtro del tempo** a pillole (30 s, 5 min, 1 ora, 24 ore, 7 giorni, 30 giorni, 1 anno), più pizzico e trascinamento;
- **Mirino con pillola**: un tocco o un trascinamento sceglie un momento e sotto si legge che cosa c'era;
- **Colori dal tema** (chiaro e scuro, i 5 stili) e i colori per volume;
- **Ingresso animato** alla Ishtar (salita di circa 1 s che rallenta, cambio di periodo in 0,6 s; niente animazioni con
  il movimento ridotto attivo);
- motore: Victory Native XL; per mappe di calore, corsie e calendari si disegna con i rettangoli e i tracciati di Skia
  dentro gli stessi grafici.

## 4. Ordine dei lavori

1. **Rete del team in tempo reale** (adesso): scelte dall'utente il 4/12 sera le varianti **1, 4 e 5 insieme** (mostrano
   cose diverse: volume nel tempo, la singola cosa in viaggio, la parte di ogni tipo); poi la **prova di velocità** con
   i grafici (varianti 7, 8, 9, da scegliere). Prova con traffico vero su S25 e Poco (foto e video), unione su `main`.
2. Base comune dei grafici (dalla rete).
3. Cruscotto della Home.
4. Scheda prodotto: giacenza nel tempo.
5. Magazzino per posto e sotto scorta.
6. Cronologia, carichi e scarichi.
7. Spostamenti tra posti (flussi).
8. Vendite (quando ci sarà la vendita col cliente, Area 19).
9. Lavoro del team, automazioni, errori e salute dell'app.
10. Chat, foto e spazio, backup e cloud, codici e scanner, scaffali, previsioni.

Dopo la rete, **prima di iniziare gli altri si chiede all'utente quali fare per primi**. Per ognuno: varianti numerate
in Claude Design, scelta dell'utente, poi codice.

## 5. Rete del team: come si misura (per il codice)

- Oggi si contano pacchetti e modifiche, non i byte, e il grafico mostra il carico delle code (fino al freno delle foto),
  non il volume. Si aggiungono i **byte** per secondo e per tipo (modifiche, foto, video, chat, controllo), mandati e
  arrivati: quelli in arrivo quando si apre la busta (`receive`), quelli in uscita quando la cornice è scritta davvero
  (dove si chiama `addWrite`), non quando il pezzo entra in coda, se no un video sembrerebbe passare tutto in un colpo.
- **Livelli del tempo**: secondi (ultima ora, in memoria), minuti (ultimi 2 giorni, salvati), ore (31 giorni) e giorni
  (3 anni) nello storico che c'è già (`@syncro/rete-picchi`, che va riletto anche nella forma vecchia).
- **Cronologia degli eventi**: un elenco di cose passate con tipo, chi, strada, peso, inizio e fine; un video in uscita
  finisce al `fok` di chi lo riceve, oppure scade (le app di prima non mandano `fok`). Si registra nel servizio della
  rete, non nella schermata, così si vede anche ciò che è passato a schermata chiusa.
- **Colori per volume** (da confermare con le misure): tranquillo sotto 10 KB/s, leggero fino a 500 KB/s, medio fino a
  3 MB/s, pesante oltre (un video sul Wi-Fi va a 2-5 MB/s). Scala a logaritmo, se no le modifiche (centinaia di byte)
  sparirebbero accanto ai video.
- Il codice nuovo va in un file nuovo di `utils/sync/` con i test; in `engine.ts` si allungano solo le righe che già
  chiamano le misure, per non litigare con il ramo dei video.
