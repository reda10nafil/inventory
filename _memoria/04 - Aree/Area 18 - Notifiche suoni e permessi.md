---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 18 - Notifiche suoni e permessi"
stato: "Fatto in parte: suoni, pop-up della chat e permessi in uso; avvisi programmati e ad app chiusa non iniziati"
fonti_lette: "2026-12-03"
---
# Area 18 - Notifiche suoni e permessi

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 18 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Tre cose vicine. **Suoni**: in Impostazioni › Suoni e notifiche l'utente ha una sua libreria di suoni (toni generati,
suonerie del telefono, file) e li assegna a ogni evento: letture dello scanner, tag, automazioni, chat, batteria.
**Avvisi**: pop-up dei messaggi con la foto di chi scrive e avviso «Batteria bassa». **Permessi**: la schermata
«Permessi e autorizzazioni» dice per ogni telefono Android che cosa è acceso e porta alla pagina giusta.

## Fatto e verificato

**Provato sui telefoni** (S25 Ultra, Android 17, One UI; Poco X3 Pro, Android 12, MIUI 13):
- Beep forti — 30/11, 12:53, APK `246366e` — l'utente: «Si sente forte», con l'uscita «Allarme». La fonte dice solo
  «il telefono»; che fosse l'S25 lo dice la CRONOLOGIA del 1° dicembre (build delle 12:52 sull'S25) —
  `suoni-e-notifiche.md`.
- Pop-up del messaggio con la foto e tocco che apre la chat — S25 — 3/12 — CRONOLOGIA «mattina (2)».
- Pop-up e bolla anche su Android 12 dopo la correzione `0fc7b09` (la notifica «muta» veniva scartata) — Poco —
  3/12, 07:36 — CRONOLOGIA «mattina (3)».
- A schermo spento i messaggi arrivano «con suono e notifica» — Poco — 3/12, 07:15-07:16 — CRONOLOGIA «mattina (3)».
- Schermata «Permessi e autorizzazioni» — Poco — 3/12, 08:47-08:58 (APK `8babffb`): si apre all'avvio, stati giusti,
  Rete locale «Sempre disponibile», Indietro sul riquadro del microfono lascia nell'app, «Apri» porta all'Avvio
  automatico di MIUI, NFC alle impostazioni, «Più tardi» non la fa riapparire — CRONOLOGIA «mattina (5)».
- Stessa schermata — S25 — 3/12 (APK `9b42ba6`) e 09:53-09:57 (APK `06f41ac`): «5 di 7 attive», Rete locale
  «Attivo», niente riga Avvio automatico, riquadro Samsung della batteria (premuto Annulla) — CRONOLOGIA «mattina (5)».
- «Rete locale» non va dichiarata nel manifest — S25 (Android 17) — 3/12: dichiarata la toglie, non dichiarata
  Android la dà da sé (`06f41ac`).
- Bolla tonda con il permesso «Mostra sopra le altre app» — Poco e S25 — 3/12: vedi [[Area 11 - Chat]].

Nelle prove dei permessi non è stato concesso nessun permesso. **Sul computer:** niente di scritto nelle fonti.

**Solo test automatici:** toni (`__tests__/tone.test.ts`), libreria e assegnazioni (`soundSettings.test.ts`), regole
degli avvisi della chat (`chatNotify.test.ts`); jest 988 superati il 3/12. Senza prova scritta sul telefono
(`fe17d0f`, 3/12): la batteria bassa che suona al 15%, al 10% e al 5% e compare tra le notifiche; il suono
«Messaggio» ascoltato a orecchio («mattina (3)» scrive «con suono» ma non dice come è stato sentito). Il suono
«Chiamata» non suona mai: le chiamate non esistono ([[Area 12 - Chiamate]]).

- **Permessi con l'interruttore** (4/12 sera tardi, su `main`): niente pulsante «Prova»; «Foto e video della galleria» chiede il permesso vero (READ_MEDIA_IMAGES e READ_MEDIA_VIDEO da Android 13, archivio fino ad Android 12). Provato con l'APK `finale2`: S25 «Consenti tutto» e interruttore che resta acceso, Poco già attivo; su tutti e due la galleria si apre per foto e video. Corretto il permesso delle foto che spariva da Android 14 (expo-screencapture lo limitava con `maxSdkVersion` 33). Non rivisto il riquadro sul Poco.

## Che cosa manca

- **Elenco «Avvisi» dentro l'app** e avvisi che restano dopo il riavvio del telefono (NOT1). *Fatto in parte*: ci
  sono pop-up dei messaggi e batteria bassa.
- **Promemoria della data di un campo** (NOT2) e **riepilogo del mattino** (NOT3). *Non iniziato.*
- **Studio del servizio di notifiche esterno**, per avvisi e squillo ad app chiusa (NOT4). *Non iniziato.* Oggi
  senza app viva non arriva niente; `expo-notifications` è installata ma nessun file la usa.
- **Su MIUI, messaggi con l'app tolta dalle recenti.** *Stato da verificare* (avvio automatico e batteria non toccati
  nelle prove).
- *Fatto ma mai provato sui telefoni*: avvio automatico su Huawei, Oppo, Vivo (provata solo la pagina di MIUI);
  suoni con l'uscita «Media», suoneria Samsung dal selettore, file audio.
- Da ricordare: quando l'app passerà a targetSdk 37 la «Rete locale» andrà dichiarata e chiesta (CRONOLOGIA
  «mattina (5)»). La salita del tono a ogni conferma della packing list non è fatta (il modello non esiste).

## Difetti noti

1. **Su MIUI ogni aggiornamento dell'app rimette «Mostra sopra le altre app» su «ignora».** L'app ricade sulla bolla
   del telefono e richiede il permesso. *Difetto noto*, limite di Xiaomi — Poco, 3/12 (CRONOLOGIA «mattina (4)»).
2. **Sul Poco «Batteria» apre prima una scelta di MIUI tra due pagine.** *Difetto noto* — Poco, 3/12 («mattina (5)»).

Non sono difetti ma limiti scritti: da un'app «Mostra sopra le altre app» apre sempre la lista di tutte le app (un
avviso dice di cercare Syncro Flow); l'avvio automatico non si può leggere; a telefono bloccato il pop-up non compare.

## Decisioni prese

**Dall'utente:**
- 30/11: scegliere il suono di ogni evento come sui palmari; «dovrei poterlo configurare io», con tanti suoni suoi.
- 1/12: sì a Suoni e notifiche su `main`; approvato il consiglio 8 (avvisi programmati, riepilogo del mattino).
- 3/12: **tutti i telefoni Android**. L'app non è pensata per una marca: permessi, testi e prove valgono per ogni
  Android, niente scritte «Xiaomi», si prova su S25 e Poco e non su uno solo ([[Syncro Flow - Continuità]]).
- 3/12: la bolla disegnata dall'app su tutti i telefoni è una scelta sua (CRONOLOGIA «mattina (4)»); le voci dei
  permessi per tutti gli Android, non solo Xiaomi, sono una sua richiesta («mattina (5)»).

**Scelte dell'agente, mai riviste dall'utente:**
- `DECISIONI_DA_RIVEDERE.md` **non ha righe del 30/11 né del 3/12**: le scelte fatte per suoni, pop-up, bolla e
  permessi non sono registrate. Nel resoconto si leggono, senza dire chi le ha prese: passi d'azione delle automazioni
  muti di base, suoni salvati per telefono e non per spazio, errore a 3000 Hz in attesa di risposta.
- 2/12, `claude/chat-whatsapp-121af2`: nessun avviso ad app chiusa in questa versione (scelta 5 del ticket 37).
- 2/12, `claude/correzioni-team-home-194c6e`: il servizio «Raggiungibile con l'app chiusa» parte acceso (D22, in
  [[Area 15 - Rete e telefoni]]).

Elenco completo: [[Syncro Flow - Decisioni da rivedere]].

## Domande aperte per l'utente

- D24 — Notifiche: quali eventi vuoi, oltre a batteria bassa e chat? Il suono d'errore resta a 3000 Hz o più basso?
- D29 — Riepilogo del mattino: a che ora e con che cosa?

## Codice e grafo

Parte Android in `android/app/src/main/java/com/redako35/syncroflow/` (qui sotto `…/`).

- Suoni: `services/SoundService.ts`, `utils/soundSettings.ts`, `utils/tone.ts`,
  `src/screens/settings/SoundsScreen.tsx`, `…/sound/SyncroSoundModule.kt`.
- Avvisi: `utils/chat/notify.ts` (regole), `src/services/chat/notify.ts` (ponte verso Android),
  `…/notify/NotifyModule.kt` (modulo `SyncroNotify`), `App.tsx` (`BatteryMonitor`).
- Permessi: `src/screens/settings/PermissionsScreen.tsx`, `src/services/permissions.ts`, lo stesso `NotifyModule.kt`.
- Non è di quest'area: `components/PermissionNote.tsx` riguarda i permessi dei ruoli
  ([[Area 13 - Team operatori e profilo]]).
- Grafo: `graphify explain "permissions.ts"` e `graphify explain "soundSettings.ts"`.

## Ticket e fonti

- [Ticket 44](../../piani%20di%20implementazione/funzionalita/issues/44-notifiche-e-avvisi-programmati.md) (NOT1-NOT4;
  la parte «Che cosa c'è adesso» è del 1/12)
- [suoni-e-notifiche](../../piani%20di%20implementazione/funzionalita/suoni-e-notifiche.md)
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voci «30 novembre 2026 — Suoni e notifiche»,
  «1° dicembre 2026», «3 dicembre 2026, mattina (2)», «(3)», «(4)», «(5)»; [CHANGELOG](../../CHANGELOG.md), 30/11 e 3/12
- [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md) (righe 13 e 23)

Aree collegate: [[Area 11 - Chat]], [[Area 12 - Chiamate]], [[Area 13 - Team operatori e profilo]],
[[Area 15 - Rete e telefoni]]
