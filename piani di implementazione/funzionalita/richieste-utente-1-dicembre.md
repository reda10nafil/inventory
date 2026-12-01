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
