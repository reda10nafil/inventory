# Telefoni collegati: rete del magazzino, internet e a distanza (offline first)

Tipo: task (prova su due telefoni) + research + proposta. Stato: **aperto** (1° dicembre 2026). **Primo blocco indicato
dall'utente.** Mappa: [`../map-4.md`](../map-4.md). Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md),
punto B. Viene da [`32-accesso-e-rete-del-negozio.md`](32-accesso-e-rete-del-negozio.md) (RETE0 fatta il 24-25/11),
[`30-chat-e-team.md`](30-chat-e-team.md), [`10-sincronizzazione.md`](10-sincronizzazione.md), [`20-login-google.md`](20-login-google.md).
**Assorbe le fette RETE1, RETE2a, RETE2b** di `map-3.md`.

## Richiesta dell'utente

> «L'accesso offline first […] dovrebbe avere anche la funzionalità di poter collegare il software del magazzino anche a
> distanza e di collegarsi al magazzino oppure collegarsi con gli altri operatori. Esempio, se io sono in un'altra
> posizione, in un'altra città, devo poter agire mentre loro stanno lavorando in magazzino direttamente
> sull'applicazione. E bisogna verificare l'accesso tramite il wifi del magazzino, tramite i nodi.»

L'interfaccia di oggi è «da rifare completamente».

Ribadito la sera del 1/12 (sesto messaggio), con due esempi nuovi:

> «Ovviamente l'intera applicazione deve poter funzionare offline first e anche a distanza. magari, non so, qualche
> modo che potrebbe permettere all'app di collegarsi al magazzino anche a distanza. Esempio, il proprietario vuole
> collegarsi a distanza, oppure un operatore che deve collegarsi a distanza per fare dei lavori sull'app.»

È la fetta NET2 qui sotto: niente di nuovo da costruire, due casi in più per la prova (il titolare da lontano, un
operatore da lontano). Nello stesso messaggio chiede la chat «end-to-end»: vedi il punto 5 di NET0.

## Che cosa c'è adesso (letto nel codice il 1/12, **niente provato su due telefoni**)

**Internet (Supabase).**
- L'inventario va sul cloud **tutto intero**, non a operazioni: `rpc('merge_inventory_snapshot')` a 900 ms dall'ultima
  modifica (`contexts/InventoryContext.tsx:186-207`), un canale realtime su `organization_inventory_snapshots`
  (`:213-231`) e le foto in `organization-media` (`:284-359`).
- Parte solo con una sessione: `cloudEnabled = !!session && !!cloudOrganizationId` (`:132`).
- **Correzione di una cosa detta prima**: il cloud **non è spento**. Con `LOGIN_ENABLED = false` nessuno è obbligato ad
  accedere, ma sul telefono «Accedi con Google» in Impostazioni (commit del 26/11) apre la sessione e crea lo spazio
  personale (`AuthContext.tsx:72-77, 171-177`). Sul web no. La schermata Accesso dice ancora «Spento per ora»
  (`AccessScreen.tsx:138`): testo falso.
- Secondo il ticket 20 sul cloud va **solo l'inventario** (prodotti, cronologia, avvisi, cartelle, eliminati).
  Posizioni, categorie, contatti, campi, moduli, automazioni e scaffali **no**: un secondo telefono non li riceverebbe
  (non riletto nel codice il 1/12; da confermare in NET0).
- Mai provato da capo a fondo. Il ticket 20 sospetta un rifiuto dei permessi nella funzione di unione.

**Rete locale.**
- Un telefono fa da **centro** (server TCP con WebSocket fatto a mano, `src/services/meshServer.ts`); gli altri si
  agganciano leggendo un QR o scrivendo `ws://IP:PORTA?token=…` (`meshSync.ts:349`). **Nessuna scoperta automatica**:
  se il centro cambia indirizzo, il QR non vale più.
- Passano **solo** i messaggi della chat e la presenza. **L'inventario non passa**; la schermata lo dice
  (`StoreNetworkScreen.tsx:277`).
- La stretta di mano usa `require('crypto')` di Node, che su React Native non c'è (`meshServer.ts:95-110`): con ogni
  probabilità un telefono rifiuta l'aggancio (CT12). Niente cifratura. Il web non può fare da centro.

## Dove si vuole arrivare (proposta)

Uno **spazio di lavoro** (il negozio col suo magazzino) con i suoi operatori (ticket 35). Ogni telefono ha tutto in
memoria e lavora sempre, anche senza rete. Ogni cosa fatta è un'**operazione** con id, autore, telefono e ora, messa in
una fila d'uscita. Due strade portano le stesse operazioni agli altri:

- **internet**, per chi è lontano (un'altra città) e per chi è in magazzino con la rete accesa;
- **rete locale del magazzino**, quando internet non c'è.

Chi riceve un'operazione la applica una volta sola (riconosciuta dall'id). Le giacenze si ricalcolano dai movimenti; un
campo cambiato da due persone tiene l'ultimo, e il cambio perso resta in Cronologia; le eliminazioni viaggiano come
operazioni. Un telefono del magazzino che ha tutte e due le strade fa da ponte. Decisione dell'utente del 23/11 che
resta: rete locale come canale principale anche senza internet, internet quando c'è, **con un interruttore**.

Lo stesso canale porta poi chat (ticket 37), chiamate (38), presenza e posizione degli operatori (42).

## Fette

### NET0 — prova di quello che c'è (task + research; prima di scrivere codice nuovo)

Due telefoni veri. Si annota ogni esito, anche con i log.
1. **Cloud**: «Accedi con Google» su A; un prodotto con foto creato su A; che cosa serve a B per vedere lo stesso
   spazio (oggi lo spazio è personale: probabilmente B non lo vede); modifica su B che torna su A; due modifiche offline
   allo stesso prodotto; tempi.
2. **Rete locale**: A centro, B si aggancia col QR sul Wi-Fi del magazzino. Con il modem solo, poi **su due nodi
   diversi**; con internet staccato; dopo che A ha cambiato nodo; con «isolamento dei dispositivi» se il modem ce l'ha.
3. **Ricerca**: scoperta automatica del centro su Android (mDNS o altro; nessuna libreria è installata), costo e limiti
   del realtime di Supabase per questo uso, accesso senza Google (invito col QR).
4. **Decisione che ne esce**: tenere l'unione dell'inventario intero o passare al registro delle operazioni (proposta);
   quale accesso serve agli operatori.
5. **Ricerca aggiunta la sera del 1/12 — messaggi «end-to-end»** (ticket 37): come fare in modo che un messaggio lo
   leggano solo i telefoni delle persone della conversazione, su tutte e due le strade; dove nascono e come si
   scambiano le chiavi (l'invito col QR può portarle); che cosa succede col telefono perso, con l'operatore nuovo e
   con quello tolto. Esce con una proposta e le scelte da far fare all'utente. Vale per la chat; l'inventario resta
   protetto per spazio di lavoro. È una ricerca a tavolino: **non serve il secondo telefono** e non ferma il prototipo
   della chat.

### NET1 — registro delle operazioni e unione (dopo NET0)

`utils/merge.ts` puro con test: operazioni idempotenti, giacenze dai movimenti, ultimo cambio per campo, eliminazioni,
ordine con orologi non allineati. Fila d'uscita che sopravvive alla chiusura dell'app. Nessun dato di oggi si perde: i
prodotti di prima entrano come stato di partenza. **Viaggia tutto lo spazio**, non solo i prodotti: posizioni,
scaffali, categorie, contatti, campi, moduli, modelli, automazioni, suoni.

### NET2 — internet e lavoro a distanza (dopo NET1 e OP2)

Operazioni sul cloud dello spazio, in tempo reale; regole di accesso per spazio provate con due spazi (A non vede B);
foto e allegati nello spazio; ripresa dopo un'interruzione; stato «in attesa di invio» visibile.

### NET3 — rete locale del magazzino (dopo NET1)

Aggancio che regge sul telefono (stretta di mano corretta, cifrata), scoperta automatica o riaggancio dopo il cambio
d'indirizzo, più nodi Wi-Fi, scelta del centro quando quello di prima se ne va, inventario che passa davvero.

### NET4 — schermata «Persone e telefoni» rifatta (insieme a NET2 e NET3)

Una schermata sola, onesta: chi c'è adesso (avatar, che cosa sta facendo, da quale strada: magazzino o internet),
ultima sincronizzazione, operazioni in attesa, interruttore Automatico / Solo rete locale / Solo questo telefono,
«Invita un operatore». Prima un prototipo da far vedere all'utente, perché quella di oggi non gli va.

## Verifica

- Jest: `merge.test.ts` (casi sopra), fila d'uscita.
- Prova col centro finto in Node (`prova/centro-finto.mjs` c'è già) per i casi di rete.
- **Due e tre telefoni** (collaudo CF-T6): senza internet in magazzino; uno lontano su rete mobile che sposta un capo
  mentre in magazzino lo stanno contando; modalità aereo e ritorno; stesso inventario e stesse giacenze alla fine.

## Da confermare con l'utente

- **Accesso degli operatori**: invito col QR del titolare senza password (proposta), oppure un account Google per
  ciascuno. Il 22/11 l'utente aveva detto sì al login «a patto che funzioni».
- Il magazzino ha **internet sempre**, o capita che manchi? Cambia quanto conta la rete locale.
- Marca e modello del modem e dei nodi Wi-Fi (serve anche al Navigatore).
- Quanti telefoni e quante persone, e chi lavora da lontano.
