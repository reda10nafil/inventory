---
title: "Syncro Flow - Panoramica"
kind: "panoramica"
status: "active"
project: "syncro-flow"
type: "index"
---
# Syncro Flow - Panoramica

Il quadro generale dell'app: che cos'è, com'è fatta, che cosa è fatto e che cosa manca, area per area.
Scritta il 3 dicembre 2026 sul `main` del 3/12. Ogni riga rimanda alla nota dell'area, che rimanda alle fonti.
**Se una nota e una fonte dicono cose diverse, vale la fonte** (`piani di implementazione/`).

## Che cos'è l'app

Syncro Flow (nata come FurInventory Pro) è un gestionale di magazzino per il telefono. È nata per un negozio di
pellicce, dove ogni capo è un pezzo unico; dal 22 novembre 2026 serve a qualsiasi prodotto, anche a quantità.

- **Funziona senza rete.** Ogni telefono ha tutto l'inventario e lavora sempre, anche offline.
- **Un team, un'azienda.** Il titolare invita i colleghi; ognuno ha un ruolo e dei permessi. Chi entra prende i dati
  del team, chi esce li perde (decisione dell'utente del 2/12).
- **I telefoni si parlano da soli**: sul Wi-Fi del negozio, da internet per chi ha il permesso, o attraverso un
  collega che fa da ponte. Sulla stessa rete viaggia la chat cifrata.
- **Il cloud è facoltativo.** Nessuno è obbligato ad accedere: «Accedi con Google» nelle Impostazioni accende il cloud
  dello spazio (Supabase) e il backup su Google Drive.
- **Si usa su Android** (provata su Samsung S25 Ultra e Poco X3 Pro) e dal computer come app web. L'iPhone viene dopo.

`syncro_flow_flutter/` è un altro prodotto (Flutter v2): non fa parte di questa app e non si tocca da qui.

## Com'è fatta

| Strato | Dove | Che cosa contiene |
| --- | --- | --- |
| Avvio e navigazione | `index.js`, `App.tsx`, `src/navigation/` | React Native 0.81 + React 19, React Navigation; sul web parte con Expo |
| Schermate | `src/screens/` | `tabs/` (Home, Aggiungi, Automazioni, Cronologia, Impostazioni), `product/`, `automations/`, `settings/`, `chat/`, `team/`, Scanner |
| Stato | `contexts/` | Un contesto per argomento: Inventory, Locations, Shelves, Contacts, CustomFields, FurTypes, Layout, Automations, GS1Config, HardwareConfig, Profile, Auth, Chat, StoreNetwork, Theme |
| Logica con i test | `utils/` | Funzioni pure provate con jest: giacenza, scaffali, codici, CSV, campi, automazioni; `utils/chat/` (cifratura e motore dei messaggi); `utils/sync/` (copia per campo, corsie, unione) |
| Rete e servizi | `src/services/` | `chat/` (strada Wi-Fi e strada internet), `sync/` (rete del team), permessi di Android |
| Pezzi comuni | `components/`, `components/ui/`, `constants/themes/` | Campi del modulo, lettore, foto, scaffali, finestre; 5 stili grafici |
| Parte Android | `android/app/src/main/java/com/redako35/syncroflow/` | `notify/` (pop-up e bolla della chat), `sound/` (suoni), `teamlink/` (servizio che tiene raggiungibile il telefono) |
| Cloud | `backend-auth/` | Supabase (accesso, copia dell'inventario, foto, canali in tempo reale) e Google (accesso, Drive, Fogli) |
| Dati sul telefono | `contexts/` | I contesti salvano in AsyncStorage, con chiavi per spazio (`inventory:v1:{spazio}:…`). `src/db/` (WatermelonDB) è usato solo dal vecchio `src/services/meshSync.ts` (controllato con una ricerca il 3/12) |
| Librerie del telefono | `src/lib/` | Involucri per fotocamera, file, stampa, condivisione, suono, batteria |

Cartelle residue, da non usare come riferimento: `app/` (vecchio expo-router) e `template/`.
Stack e comandi: [CLAUDE.md](../CLAUDE.md). Per chiedere al codice «chi usa che cosa»:
[Grafo del codice](03%20-%20Resources/Grafo%20del%20codice.md).

## Le aree

Il numero è quello della sezione nell'[elenco del 3/12](../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Indice completo, con i ticket: [04 - Aree](04%20-%20Aree/04%20-%20Aree.md) e [[Ticket e mappe]].

### In uso oggi

| Area | A che punto è |
| --- | --- |
| [[Area 02 - Inventario e magazzino]] | Base fatta il 22/11: pezzi unici e quantità, movimenti, conta, scorta minima, categorie, contatti. Mancano vendita col cliente e «Da riordinare» |
| [[Area 01 - Campi e moduli]] | Editor dei campi, Layout Builder e modelli ci sono. **Difetti nell'editor** e molti tipi di campo ancora da fare |
| [[Area 03 - Scaffali]] | Anagrafica, capienza, avviso e blocco fatti. Il blocco non è mai stato provato sui telefoni |
| [[Area 04 - Codici etichette NFC e scanner]] | Lettore unico, etichette in PDF e NFC ci sono. Mancano «SKU» ovunque, codici degli scaffali, campo EAN |
| [[Area 05 - Foto]] | Galleria, WebP e foto online ci sono. Manca la copia che resta sul telefono |
| [[Area 06 - Import export e backup]] | Export fatto. **L'import non funziona per l'utente.** Backup giornaliero su Drive |
| [[Area 07 - Automazioni]] | Ci sono quelle di prima, corrette il 23/11. Esecuzione che spiega, flussi e passi nuovi non iniziati |
| [[Area 17 - Cronologia]] | C'è. **Il nome di chi ha fatto la cosa non si vede.** Filtri ed export non iniziati |
| [[Area 26 - Interfaccia]] | 5 stili, icone nuove e finestra comune fatti. Il riordino delle schermate (UX1) è in gran parte da fare |

### Team, chat e rete (fatte il 2 e il 3 dicembre, provate su S25, Poco e computer)

| Area | A che punto è |
| --- | --- |
| [[Area 13 - Team operatori e profilo]] | Invito, ruoli, permessi e stati in linea provati. Profilo da rifare; **foto del profilo** con casi ancora rotti |
| [[Area 11 - Chat]] | Testo cifrato, gruppi, spunte, pop-up e bolla ci sono. **Un messaggio perso sul Poco** il 3/12. Foto, vocali e file non iniziati |
| [[Area 15 - Rete e telefoni]] | Inventario, Cronologia e impostazioni passano tra i telefoni. Quattro difetti noti; mai provata con tre telefoni veri |
| [[Area 18 - Notifiche suoni e permessi]] | Suoni, pop-up, bolla e schermata dei permessi fatti. Elenco degli avvisi e promemoria da fare |
| [[Area 16 - Accesso cloud e primo avvio]] | Accesso con Google facoltativo, provato solo sull'S25. Primo avvio di un telefono nuovo non iniziato |

### Non ancora iniziate

| Area | Che cosa sarà |
| --- | --- |
| [[Area 12 - Chiamate]] | Chiamate audio e video, a due e di gruppo |
| [[Area 14 - Compiti]] | Lavori dati, presi e passati tra colleghi (proposta non ancora approvata) |
| [[Area 08 - Ordini e documenti]] | Ordini, lista di prelievo, lista di imballo, documento di spedizione |
| [[Area 10 - Arrivo merce e sistemazione]] | Anagrafica veloce all'arrivo e giro di sistemazione guidato |
| [[Area 09 - Navigatore del magazzino]] | Mappa del magazzino e percorso fino allo scaffale (più avanti, dopo uno studio) |
| [[Area 19 - Clienti e vendita]] | Scheda cliente, prenotato e in visione, prezzi, catalogo |
| [[Area 20 - Cruscotto e registro uso]] | Numeri per il titolare; registro di errori e tocchi |
| [[Area 21 - Blocchi futuri]] | Lavoro veloce, hardware in più, IA sulle foto, shop online, iPhone, idee mai decise |

### Di traverso a tutte

[[Area 27 - Prove collaudo e pulizia]]: come si prova l'app, quali prove sui telefoni mancano, codice vecchio e dati
di prova da togliere.

## I difetti urgenti scelti dall'utente (3/12)

Sono il prossimo lavoro dopo questo riordino. Ognuno è descritto, con quello che si sa, nella nota dell'area.
**Aggiornamento 3/12 pomeriggio** (mappa 7, ramo `claude/admiring-murdock-622b10`): fatti editor, campo Foto, Cronologia (autore nella Scheda), foto del profilo in Home e Cronologia, due «Altezza», conferma della chat dopo il salvataggio; restano import (58), codici (57, «codici standard WMS» per l'utente) e backup completo (59).

| Difetto | Dove leggerlo |
| --- | --- |
| L'import dei prodotti non funziona | [[Area 06 - Import export e backup]] (ticket 52, IMX1) |
| Nell'editor del campo i pezzi si scambiano di posto; l'anteprima del campo Foto non funziona | [[Area 01 - Campi e moduli]] (consegne 2 e 3 del 30/11) |
| Codici sbagliati ed EAN | [[Area 04 - Codici etichette NFC e scanner]]: più voci candidate, da chiarire con l'utente; i codici `LOG-anno-N` doppi sono in [[Area 15 - Rete e telefoni]] |
| L'operatore non compare nella Cronologia | [[Area 17 - Cronologia]] (ticket 39, CRO1) |
| Foto del profilo | [[Area 13 - Team operatori e profilo]] (ticket 35, OP1) |
| Messaggio perso sul Poco | [[Area 11 - Chat]] (CRONOLOGIA, 3 dicembre) |

## Decisioni

- **Prese dall'utente**: stanno in [[Syncro Flow - Continuità]] (regole che valgono sempre) e, per argomento, nella
  sezione «Decisioni prese» di ogni area.
- **Prese dagli agenti senza l'utente**: 405 scelte (al 4/12 sera) in
  [DECISIONI_DA_RIVEDERE.md](../piani%20di%20implementazione/DECISIONI_DA_RIVEDERE.md), **nessuna mai rivista
  dall'utente**. Raggruppate per area in [[Syncro Flow - Decisioni da rivedere]].
- **Domande aperte per l'utente**: 36, numerate nell'elenco del 3/12. La tabella che dice in quale area sta ogni
  domanda è in [[Syncro Flow - Decisioni da rivedere]].

## L'ordine dei lavori

1. I sei difetti urgenti qui sopra (scelta dell'utente del 3/12).
2. Poi l'ordine di [map-4.md](../piani%20di%20implementazione/funzionalita/map-4.md) (34 blocchi, ticket 35-53), che
   l'utente può cambiare. Il passo scelto di volta in volta è in [[Syncro Flow - Prossimi passi]].

## Come usare vault e grafo in una sessione

1. Leggere questa nota, poi [[Syncro Flow - Continuità]] e [[Syncro Flow - Prossimi passi]].
2. Aprire la nota dell'area su cui si lavora: dice che cosa c'è, che cosa manca, i file del codice e le fonti.
3. Con i nomi dei file, chiedere al grafo (`graphify explain`, `path`, `affected`) prima di leggere il codice a mano.
4. Finito un lavoro: aggiornare la nota dell'area, `piani di implementazione/CRONOLOGIA.md`, il grafo
   (`graphify update .`) e fare il checkpoint.

Fonti: [PROJECT.md](../PROJECT.md), [CHANGELOG.md](../CHANGELOG.md), [CLAUDE.md](../CLAUDE.md),
[AGENTS.md](../AGENTS.md), [da-fare-3-dicembre.md](../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md),
[map-4.md](../piani%20di%20implementazione/funzionalita/map-4.md),
[PIANO_IMPLEMENTAZIONE.md](../piani%20di%20implementazione/PIANO_IMPLEMENTAZIONE.md).

Consulta [[Syncro Flow - Mappa]], [[Syncro Flow - Continuità]] e [[Syncro Flow - Prossimi passi]].
