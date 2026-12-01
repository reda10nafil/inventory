# Richieste dell'utente del 1° dicembre 2026 (dopo Suoni e notifiche su main)

Riassunto fedele di due messaggi. Nel primo l'utente ha chiesto l'elenco di ciò che resta nei piani e i consigli di
Claude; nel secondo ha aggiunto le richieste qui sotto e ha approvato **tutti** i consigli. Mappa e piani:
[`map-4.md`](map-4.md), ticket 35-49 in `issues/`.

Consegna chiesta: «bisogna fare dei piani di implementazione di tutto e prepararli così li facciamo»; «registra tutto e
poi passiamo magari a un'altra sessione»; poi dirà lui con che cosa cominciare.

## A. Chat come WhatsApp

- Oltre a condividere inventario, prodotti e automazioni, la chat deve mandare **messaggi, audio, foto, video**.
- **Chiamata audio e video**, anche **di gruppo**.
- L'interfaccia di oggi è «da rifare completamente»: non è funzionale, «l'UI UX è pessimo, oltre ai bug che hanno».

## B. Accesso offline first e collegamento a distanza

- L'accesso deve essere **offline first**.
- Il software del magazzino si deve poter collegare **anche a distanza**: al magazzino e agli altri operatori.
  Esempio dell'utente: «se io sono in un'altra posizione, in un'altra città, devo poter agire mentre loro stanno
  lavorando in magazzino direttamente sull'applicazione».
- Da verificare l'accesso **tramite il Wi-Fi del magazzino e i suoi nodi**.
- Anche questa interfaccia è «da rifare completamente» (stesse parole della chat).

## C. Automazioni

- Altri **passi** e altre **automazioni già preconfigurate**.
- Lo **schema a nodi** piace all'inizio, perché fa capire che tipo di automazione è. Ma una volta partita,
  l'automazione deve **spiegare e mostrare che cosa si sta facendo e a che punto si è arrivati**: «bisogna configurare
  questa parte bene».

## D. Documenti

- «La possibilità anche di fare le documentazioni»: **picking list, packing list**, il documento del picking, i
  **documenti di spedizione per il cliente**, eccetera.
- Devono avere una **cronologia delle cose fatte**.

## E. Profilo dell'operatore

- «Profilo operatore o profili generali bisogna rifarlo più correttamente».
- **Fuori non mostra nulla**: il profilo si vede solo dentro la sua schermata, e l'utente non è sicuro che funzioni.
- **Non mostra le foto.**

## F. Cronologia

- Nella cronologia **non viene menzionato l'operatore**: deve riportare **il nome di chi ha fatto che cosa**.
- Deve essere **esportabile**, anche **per operatore**.
- «La cronologia è da fare più correttamente».

## G. Registro degli errori dell'app

- Sì, da configurare bene: deve registrare anche **dove si schiaccia, dove si preme, dove si incontrano problemi**, per
  analizzare l'app e farla evolvere nel tempo.

## H. Navigatore del magazzino

Parole dell'utente, riassunte; lui stesso dice che è «solamente uno spunto» da configurare «molto, molto meglio».

- Un navigatore **in stile Google Maps, ma per il magazzino**, con una **mappa 3D** del magazzino che si crea nell'app.
- Mostra **in tempo reale, o in base alle scansioni**, **dove sono gli operatori e che cosa stanno facendo**.
- Si possono **segnalare** carrelli e altre cose presenti (ostacoli, ingombri).
- Mostra le posizioni, gli scaffali, «praticamente il magazzino e le funzionalità».
- Collegato ai documenti: arriva una packing list, la scansiono, mi mostra che cosa devo prelevare; **faccio partire il
  navigatore, che mi porta allo scaffale giusto e alla posizione giusta del prodotto**.
- Posizione in tempo reale: «magari riesce a triangolare tramite il Wi-Fi del magazzino, tramite il contapassi, il
  giroscopio, eccetera».
- **Se mi perdo**, scansiono uno scaffale, un prodotto o qualsiasi cosa intorno a me e l'app **ricalcola subito** dove
  sono e come raggiungere l'obiettivo.
- Da fare «in modo che non sprechi neanche tanta energia».

### Navigatore, terzo messaggio (stesso giorno, dopo aver letto il piano)

- **2D e 3D vanno bene tutti e due**: «è quello che avevo pensato anch'io».
- La cartina si **disegna su una griglia**: magazzino, negozio, «quello che è». **Più di una mappa**: ogni Posizione
  (magazzino, negozio, un altro magazzino) ha la sua.
- Deve capire **gli scaffali, i ripiani degli scaffali e i piani dell'edificio**.
- «Dovrebbe essere studiata molto più attentamente, per cui **la faremo più avanti**».
- Forse ci sono **altri modi o altre tecnologie già nei telefoni, tramite i nodi**, per farla più accurata.
- Servono «qualche tipo di intelligenza o degli **algoritmi che correggono** il tutto» mentre si usa. Esempio: devo
  arrivare in una posizione ma sulla mappa risulta più avanti; quando verifico il prodotto o lo scaffale, il navigatore
  **ricalcola e si corregge**.
- **Segnalazioni** degli operatori (pavimento bagnato) e **percorsi calcolati sulla mappa** che evitano blocchi e
  pavimenti bagnati.
- Obiettivo: «super intelligente e super preciso come Google Maps, però per i magazzini e per gli operatori».
- Domanda a Claude: che cos'altro aggiungere, quali tecnologie e quali stack, per renderlo «perfetto e super preciso».

Sui piani: l'utente dice «salva solamente Suoni e notifiche», pensando che non fosse ancora su `main`; lo era già da
prima (`debf229`). Se portare su `main` anche i piani resta **da chiedere**.

### Navigatore, hardware e arrivo merce: quarto messaggio (sera)

- **L'altezza** capita dal navigatore è una buona cosa: sapere che è al piano di sopra, o che il capo è sul terzo
  ripiano in alto.
- **Arrivo merce** («solamente una piccola idea»): arriva la merce e va fatta l'anagrafica. Deve essere veloce, o
  basarsi su quello che c'è già (prodotti simili da caricare direttamente). Poi con le automazioni si va a
  **distribuire**, e il navigatore calcola **qual è il primo da mettere e dove**, in base al **volume** che ogni
  scaffale può contenere.
- **Hardware**: l'app deve **usare quello che c'è**, con la possibilità per lui o per chi la usa nel suo magazzino di
  **installare nodi e altro**. «L'applicazione è pensata di sostituire palmari oppure scanner laser […] tutti gli
  hardware che si utilizzano, che sono super costosi», ma se qualcuno può permettersi hardware costoso deve poterlo
  configurare nell'app.
- **Telefoni**: di ultima generazione, «almeno degli ultimi 4 anni»: **iPhone 15 in su, Android 16 o 17**, da sfruttare
  al massimo.
- **Fotocamera** (dice «VR») per la guida: sì, **con un pulsante**, così non si scarica.
- **Wi-Fi**: per ora un solo modem in magazzino; l'app deve saper usare i modem **da Wi-Fi 6 in poi**. **Nodi**: per ora
  non li ha, forse più avanti; deve funzionare adesso e in futuro.
- Ha pensato anche al collegamento **Bluetooth** e ai **tag NFC NTAG 424 DNA** per alcuni prodotti di alta gamma.
- **UWB**: non sa che cosa sia; per ora deve bastare quello che c'è, «più avanti perché no».

Ticket nuovi: [`50`](issues/50-arrivo-merce-anagrafica-e-sistemazione.md) (arrivo merce) e
[`51`](issues/51-hardware-facoltativo-e-capi-di-alta-gamma.md) (hardware facoltativo, iPhone, alta gamma).

### iPhone, import ed export: quinto messaggio (sera)

- **iPhone dopo Android**: «per il momento pensiamo solamente a fare l'applicazione su Android e poi penseremo a farla
  anche sull'iPhone».
- Non ha capito perché l'iPhone dovrebbe essere diverso da Android per usare l'app: «non ha senso». Da spiegare meglio:
  l'app è la stessa; cambiano solo i sensori e le radio che ogni telefono mette a disposizione.
- **Import ed export**: esportare funziona, **importare no**, «bisogna farlo». Tante funzioni di questa parte non si
  capisce a che cosa servono. Importare da un CSV vuol dire **mappare i prodotti e i campi**: i campi del CSV che non
  esistono si devono poter **creare sul momento**; di quelli che esistono si scelgono **quali importare**. «Bisognerà
  configurarla al meglio.» Ticket nuovo: [`52`](issues/52-import-ed-export-chiari.md).
- **Sessione nuova**: questa è troppo piena; delle funzionalità si continua a parlare nella prossima.

## I. Consigli di Claude, tutti approvati

«Mi piacciono veramente, veramente molto. Tutti quelli che hai menzionato.»

1. Cruscotto del titolare: valore del magazzino, venduto del mese, margine, merce ferma.
2. Prenotato / in visione: capo riservato a un cliente o uscito in prova, con scadenza e avviso.
3. Scheda cliente: acquisti, capi in visione, misure e preferenze.
4. Lista di prelievo: l'app dice dove andare a prendere i capi, nell'ordine più corto.
5. Stampa diretta su etichettatrice Bluetooth.
6. Lettura in serie veloce: fotocamera sempre accesa con contatore.
7. Annulla l'ultima azione.
8. Avvisi programmati: riepilogo del mattino (sotto scorta, dormienti, posizioni da verificare).
9. Ricerca per foto: fotografi un capo e l'app propone quelli simili.
10. Compilazione dalla foto: l'IA propone categoria, colore e descrizione in Aggiungi.
11. Catalogo condivisibile: pagina o PDF con i capi scelti, senza prezzi d'acquisto.
12. Collegamento allo shop online: giacenze e foto allineate con Shopify.
13. Storico dei prezzi: ribassi e saldi con data, e prezzo minimo.
14. Manutenzione dei capi: pulitura, custodia estiva, riparazioni, con promemoria.
15. Modalità guanti / una mano: pulsanti grandi, conferme con suono e vibrazione.
16. Registro degli errori dell'app (allargato dall'utente al punto G).

## Ordine indicato dall'utente

«Penso che è meglio cominciare dal **collegamento tra più telefoni tramite internet e offline first** e la **chat**
per il momento, e poi passeremo a tutte le altre funzionalità sopra elencate.» La scelta finale la dà lui all'inizio
della prossima sessione.

## Sesto messaggio (sera, sessione nuova): chat, chiamate, compiti, lavoro a distanza

Parole dell'utente, intere:

> «La chat. Come ti avevo detto, io avevo in mente di fare l'applicazione anche in stile WhatsApp, oltre alle
> automazioni e le altre cose, cioè poter mandare audio, poter mandare prodotto, poter mandare immagine, messaggio
> scritto, poter chiamare, poter fare videochiamata, poter registrare un piccolo video, pop-up, eccetera. In base agli
> operatori, cioè chiamare solo un operatore oppure creare una con più operatori, cioè una chat di gruppo oppure chat
> collettiva per i compiti e per lavoro, eccetera. Per cui bisognerà configurarlo abbastanza bene e dovrebbe essere
> end-to-end, che funziona offline first e anche su internet. Ovviamente l'intera applicazione deve poter funzionare
> offline first e anche a distanza. magari, non so, qualche modo che potrebbe permettere all'app di collegarsi al
> magazzino anche a distanza. Esempio, il proprietario vuole collegarsi a distanza, oppure un operatore che deve
> collegarsi a distanza per fare dei lavori sull'app, eccetera. E la chat dovrebbe poter permettere certe cose. Oppure
> permettere anche di passare i compiti mancanti di un operatore a un altro, eccetera. Non so se metterla sull'app,
> cioè sulla chat, oppure sono delle funzionalità da mettere da qualche altra parte con i compiti. da fare durante le
> operazioni in magazzino.»

(Il punto dopo «con i compiti» è dell'utente: non è chiaro se «da fare durante le operazioni in magazzino» si lega ai
compiti o è un pensiero a parte.)

Che cosa c'è di nuovo rispetto ai messaggi di prima:

- **Chat**: oltre a testo, audio, immagini e prodotti, «**registrare un piccolo video**». Ticket 37.
- «**pop-up**»: parola non spiegata. Può essere l'avviso che compare quando arriva un messaggio o una chiamata, oppure
  la finestrella del video che resta sopra mentre si lavora. **Da chiedere**, non interpretata.
- **Con chi**: «chiamare solo un operatore» oppure con più operatori; «una **chat di gruppo** oppure **chat collettiva
  per i compiti e per lavoro**». Ticket 37 e 38.
- «dovrebbe essere **end-to-end**»: nel contesto di WhatsApp vuol dire probabilmente messaggi che legge solo chi è
  nella conversazione (lettura di Claude, **da confermare**). Ticket 37, ricerca in NET0 e CALL0.
- **Offline first e a distanza per tutta l'app**, ribadito, con due esempi nuovi: il **proprietario** che si collega da
  lontano e un **operatore** che lavora sull'app da lontano. Già nel ticket 36 (NET2).
- «La chat dovrebbe poter permettere certe cose»: non dice quali. Lettura di Claude: le azioni fatte dalla chat, come
  quella della frase dopo.
- **Compiti**: «passare i **compiti mancanti** di un operatore a un altro». Domanda dell'utente a Claude: metterli nella
  chat o «da qualche altra parte con i compiti. da fare durante le operazioni in magazzino». Ticket nuovo
  [`53`](issues/53-compiti-assegnati-e-passati.md).

## Settimo messaggio (notte): risposte su «end-to-end» e «pop-up», e «proviamo a crearla adesso»

Parole dell'utente, intere:

> «end-to-end in modo che venga criptata tra chi mette il messaggio e chi lo riceve. Riguardo il pop-up, lascia stare.
> L'importante è che fai un'applicazione come WhatsApp. Proviamo a crearla adesso. Prova a testarla sul telefono. In
> più ho collegato un altro telefono, quindi adesso c'è il S25 Ultra e il Poco. Per cui apri una nuova sessione e
> creiamo questa versione, aggiornala sull'S25 Ultra, poi installa l'applicazione anche sul Poco, così possiamo
> testarli.»

Che cosa dice:

- **«End-to-end» confermato**: il messaggio è cifrato «tra chi mette il messaggio e chi lo riceve». È la busta chiusa
  del ticket 37. Le otto scelte che ne vengono (telefono perso, operatore nuovo, il titolare legge tutto…) **non sono
  state chieste né risposte**.
- **«Pop-up»: lasciato stare** dall'utente. Non si progetta niente con quel nome.
- **Si costruisce adesso la chat «come WhatsApp»**, in una sessione nuova, e si prova su due telefoni: l'app si
  aggiorna sull'S25 Ultra e si installa sul Poco. È il blocco scelto dall'utente: la chat passa davanti all'ordine
  proposto nella mappa.
- **Non risposto**: se va bene la schermata «Compiti» a sé con la card in chat (ticket 53). Resta una proposta.
