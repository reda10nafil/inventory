---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 21 - Blocchi futuri"
stato: "Non iniziato (sei blocchi: lavoro veloce, hardware, IA, shop online, iPhone, idee mai decise)"
fonti_lette: "2026-12-03"
---
# Area 21 - Blocchi futuri

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezioni 21, 22, 23, 24, 25 e 29 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Raccoglie sei blocchi di lavoro che vengono dopo tutto il resto: gesti più veloci per chi lavora (lettura in serie,
annulla, guanti, stampa Bluetooth), apparecchi in più e tag per i capi di valore, l'IA sulle foto, il collegamento
allo shop online, la versione iPhone, e le idee scritte nei piani ma mai decise. Nessuno è iniziato.

**Che cosa ha chiesto l'utente** (1° dicembre). Lavoro veloce, IA e shop sono consigli di Claude approvati (5, 6, 7,
15; 9, 10; 12). Hardware e iPhone vengono da lui: l'app deve sostituire palmari e scanner costosi e deve bastare il
telefono, ma chi ha hardware in più deve poterlo configurare; «prima Android, poi iPhone».

## Fatto e verificato

Niente di fatto in nessuno dei sei blocchi. I pezzi di oggi da riusare sono scritti blocco per blocco qui sotto.

## Che cosa manca

Tutto *Non iniziato*.

### Lavoro veloce (sezione 21, ticket 47, riga 26 di `map-4`)
- **VEL1** lettura in serie con contatore e «Togli l'ultimo»; **VEL2** «Annulla» l'ultima azione; **VEL3** modalità
  guanti / una mano; **VEL4** stampa su etichettatrice Bluetooth.
- Dipendenze: nessuna. VEL4 parte da uno studio e dalla stampante dell'utente: oggi la stampa passa dal sistema di
  Android (`expo-print`) e una libreria Bluetooth non c'è.
- Si riusa: Scanner, suoni, etichette in PDF. Prima di VEL1 va riprodotto un difetto delle automazioni (l'avviso del
  codice sconosciuto che si ripete): [[Area 07 - Automazioni]].

### Hardware in più e capi di alta gamma (sezione 22, ticket 51, riga 31)
- **HW1** schermata Hardware a pezzi, ogni apparecchio spento di partenza, con un lettore di codici esterno provato
  davvero; **HW2** tag NFC sicuri, non copiabili; **HW3** tag Bluetooth sui capi. HW2 e HW3 partono da uno studio.
- Si riusa: la schermata di oggi, che è «Scanner e NFC», con la sua configurazione e l'NFC
  ([[Area 04 - Codici etichette NFC e scanner]]). Il lettore «a pistola» non è mai stato provato (sezione 27, CF-T2).

### IA (sezione 23, ticket 48, riga 28)
- **IA0** studio (servizio, costi, dove vanno le foto); **IA1** compilazione del prodotto dalla foto, come proposta
  da accettare; **IA2** ricerca per foto.
- Dipendenze: dopo NET2 ([[Area 15 - Rete e telefoni]]). La usa ANA3 ([[Area 10 - Arrivo merce e sistemazione]]).
- Si riusa: le foto online con un link (dal 26/11, [[Area 05 - Foto]]). Oggi non c'è IA: solo la voce «Suggerimenti
  AI» che dice «Prossimamente».

### Shop online (sezione 24, ticket 49, riga 29)
- **SHOP0** studio; **SHOP1** abbinamento dei codici; **SHOP2** dall'app allo shop; **SHOP3** ordini dallo shop all'app.
- Dipendenze: dopo NET2 e dopo gli ordini (DOC1, [[Area 08 - Ordini e documenti]]). La piattaforma non è decisa:
  il consiglio parlava di Shopify, il ticket chiede prima se uno shop c'è già.

### iPhone (sezione 25, fetta IOS1 del ticket 51, riga 32; dopo Android, per scelta dell'utente)
- **IOS1**: costruzione, parti scritte solo per Android da rifare (suoni, avvisi, bolla, servizio «Raggiungibile»),
  caratteri dell'app, prove su un iPhone vero. Servono un Mac o un servizio di build e un account sviluppatore Apple.
- Oggi: la cartella `ios/` esiste e ha due file soli, `Podfile` e `SyncroFlow/Info.plist` (nome dell'app, schema
  `syncroflow`, permesso NFC). Non c'è un progetto Xcode. Il `Podfile` dice di essere uno «stub» controllato su
  Windows, dove `pod install` non si può lanciare. L'app è costruita e provata solo su Android (ticket 51).
- Da spiegare all'utente (quinto messaggio): l'app è la stessa, cambiano i sensori e le radio di ogni telefono.

### Ancora da definire (sezione 29)
Idee scritte nei piani, mai decise: che cosa fare quando due persone cambiano la stessa cosa, oltre «vince l'ultimo
per campo»; più negozi o magazzini dello stesso titolare; operatore esterno con accesso limitato; lotti, numeri di
serie e scadenze; prezzi per unità e valore di magazzino (costo medio o ultimo); posizioni una dentro l'altra;
registrazione delle chiamate e condivisione dello schermo; che cosa deve funzionare anche dal computer.

## Difetti noti

Nessuno scritto nelle fonti per questi blocchi.

## Decisioni prese

**Dell'utente** (tutte del 1° dicembre)

- Approvati i consigli 5, 6, 7, 15 (lavoro veloce), 9, 10 (IA), 12 (shop online). **Prima Android, poi iPhone.**
- L'app sostituisce palmari e scanner laser; deve bastare il telefono; l'hardware in più è facoltativo. Ha nominato
  Bluetooth e i tag NTAG 424 DNA per l'alta gamma. Telefoni: iPhone 15 in su, Android 16 o 17.

**Scelte dell'agente, mai riviste dall'utente** (in [[Syncro Flow - Decisioni da rivedere]])

- iOS senza i caratteri nuovi: vale il carattere di sistema; servirebbe aggiungere i 14 file al progetto iOS (22/11).
- Stampante e misure delle etichette sono segnaposto, perché l'utente non ha detto con che cosa stampa (ETI, 24/11).
- Proposte dei ticket 47-51, non approvate: «Annulla» come operazione contraria che non cancella la storia; pagina
  «capo autentico» per il cliente; il magazzino come fonte vera per lo shop; chiavi dei servizi mai dentro l'app.

## Domande aperte per l'utente

- D4 e D32 — Quale stampante per le etichette? «Annulla»: per quanti secondi, e chi annulla le azioni degli altri?
- D5 e D33 — La voce «Suggerimenti AI»: tenerla, toglierla o farla? IA: quale servizio e quanta spesa; va bene che
  le foto escano dal telefono?
- D34 — Shop: c'è già, su quale piattaforma, chi decide il prezzo online?
- D36 — Tag sicuri: per la vendita o solo per uso interno? Nel ticket 51, senza numero: quali apparecchi ha già.

## Codice e grafo

Nessun file di questi blocchi. File di oggi da cui partire:
- Lavoro veloce: `src/screens/ScannerScreen.tsx`, `src/lib/print.ts`, `utils/labelHtml.ts`.
- Hardware: `src/screens/settings/HardwareScreen.tsx`, `contexts/HardwareConfigContext.tsx`, `utils/nfcService.ts`.
- iPhone: `ios/Podfile`, `ios/SyncroFlow/Info.plist`; parti solo Android in
  `android/app/src/main/java/com/redako35/syncroflow/` (`sound/`, `notify/`, `teamlink/`).
- Grafo: `graphify explain "HardwareScreen.tsx"`, `graphify explain "SyncroSoundModule.kt"`, `graphify explain "print.ts"`.

## Ticket e fonti

- [Ticket 47](../../piani%20di%20implementazione/funzionalita/issues/47-lavoro-veloce.md) (VEL1-VEL4)
- [Ticket 51](../../piani%20di%20implementazione/funzionalita/issues/51-hardware-facoltativo-e-capi-di-alta-gamma.md) (HW1-HW3, IOS1)
- [Ticket 48](../../piani%20di%20implementazione/funzionalita/issues/48-ia-sulle-foto.md) (IA0-IA2)
- [Ticket 49](../../piani%20di%20implementazione/funzionalita/issues/49-shop-online.md) (SHOP0-SHOP3)
- [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md), righe 26, 28, 29, 31, 32 e «Not yet specified»
- [Richieste del 1° dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md), messaggi 4 e 5, punto I
- [DECISIONI_DA_RIVEDERE](../../piani%20di%20implementazione/DECISIONI_DA_RIVEDERE.md), riga «iOS senza i caratteri nuovi»

Aree collegate: [[Area 04 - Codici etichette NFC e scanner]], [[Area 05 - Foto]], [[Area 07 - Automazioni]],
[[Area 08 - Ordini e documenti]], [[Area 09 - Navigatore del magazzino]], [[Area 20 - Cruscotto e registro uso]]
