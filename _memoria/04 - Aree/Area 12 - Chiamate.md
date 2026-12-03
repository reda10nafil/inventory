---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 12 - Chiamate"
stato: "Non iniziato"
fonti_lette: "2026-12-03"
---
# Area 12 - Chiamate

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 12 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Dovrà far chiamare i colleghi dall'app, in audio e in video: una persona sola dalla conversazione a due, tutti da
quella di gruppo. Sul Wi-Fi del magazzino e da lontano via internet, cifrata tra chi chiama e chi riceve.
Oggi **le chiamate non esistono**: nell'app non si può chiamare nessuno.

## Fatto e verificato

Niente di fatto sulle chiamate, e niente di provato. Esistono solo tre pezzi preparati per quando arriveranno:

- **Il suono «Chiamata»**: si sceglie in Impostazioni › Suoni e notifiche › Chat, ma **non suona mai**, perché
  nessuna chiamata lo fa partire. È il suono base `call` e l'evento `chat.call` («Chiamata in arrivo (quando ci
  saranno le chiamate)») in `utils/soundSettings.ts`. Fatto il 3/12 (`fe17d0f`, CRONOLOGIA «mattina (2)»).
  Solo test automatici (`__tests__/soundSettings.test.ts`).
- **Il permesso del microfono**: è una voce della schermata «Permessi e autorizzazioni» («Per le chiamate audio e
  video e i messaggi vocali in chat»), in `src/screens/settings/PermissionsScreen.tsx` e
  `src/services/permissions.ts`; `RECORD_AUDIO` è nel manifest Android. Il riquadro di Android si apre: visto sul
  Poco X3 Pro (Android 12, MIUI 13) e sull'S25 Ultra (Android 17, One UI) il 3/12 (CRONOLOGIA «mattina (5)»).
  Nelle prove il permesso non è stato concesso.
- **Una corsia riservata nella rete**: la corsia 1 «tempo reale» passa subito dopo il controllo e butta i pezzi più
  vecchi di 400 ms. In `utils/sync/lanes.ts` (`LANE.live`, nome a video «Chiamate», `LIVE_STALE_MS`). Nel codice
  non ho trovato nessun uso di `LANE.live` (cercato il 3/12). La coda ha test automatici
  (`__tests__/syncCollections.test.ts`); niente è provato sui telefoni.

Nell'app non c'è nessuna libreria per le chiamate: in `package.json` non compare WebRTC né altro (controllato il
3/12; lo dice anche il ticket 38). `expo-notifications` è installata ma nessun file la usa.

## Che cosa manca

Tutto, *Non iniziato* (ticket 38). Le fette, nell'ordine proposto:

- **CALL0 — studio**, prima di tutto: libreria adatta, servizio d'appoggio per le chiamate da lontano e di gruppo con
  i prezzi, squillo ad app chiusa, batteria e dati, cifratura da capo a capo, finestrella del video sopra l'app.
  Esce con una proposta e i costi, da far scegliere all'utente.
- **CALL1** — chiamata audio a due sul Wi-Fi, dalla chat e dall'avatar.
- **CALL2** — video e chiamate da lontano via internet.
- **CALL3** — chiamate di gruppo audio e video.
- **CALL4** — squillo ad app chiusa a tutto schermo, registro delle chiamate nella conversazione, suoneria.

Nella mappa 4 le chiamate vengono dopo la rete (NET2) e la chat (CHAT2). Lo squillo ad app chiusa dipende dal
servizio di notifiche esterno (NOT4, [[Area 18 - Notifiche suoni e permessi]]). La prova si può fare solo su telefoni
veri (ticket 38).

## Difetti noti

Nessuno scritto nelle fonti. Da sapere: il suono «Chiamata» si può scegliere ma non suona (non è un difetto, le
chiamate non ci sono).

## Decisioni prese

**Dall'utente (1/12):** vuole chiamate audio e video, anche di gruppo; a un operatore solo o a più operatori;
«end-to-end» (confermato la notte del 1/12: cifrate tra chi chiama e chi riceve). Sul «pop-up» ha detto «lascia
stare»: la finestrella del video resta un'idea, non una richiesta.

**Scelte dell'agente, mai riviste dall'utente:**

- 2/12, `claude/rete-fase2b`: la corsia 1 della rete è riservata a chiamate e video. L'utente aveva chiesto «prima le
  cose leggere e importanti, poi i messaggi, poi le immagini» e lasciato la scelta fine all'agente.
- 2/12, `claude/chat-whatsapp-121af2`: le chiamate di gruppo non sono state toccate (scelta 6 del ticket 37).
- Il suono «Chiamata» e la voce del microfono (3/12) non sono in `DECISIONI_DA_RIVEDERE.md`.

Elenco completo: [[Syncro Flow - Decisioni da rivedere]].

## Domande aperte per l'utente

- D17 — Chiamate: quale servizio d'appoggio e a che costo, quante persone al massimo, subito o dopo chat e rete?

## Codice e grafo

- `utils/soundSettings.ts` (suono `call`, evento `chat.call`), `src/screens/settings/SoundsScreen.tsx`.
- `src/screens/settings/PermissionsScreen.tsx`, `src/services/permissions.ts`,
  `android/app/src/main/AndroidManifest.xml` (`RECORD_AUDIO`).
- `utils/sync/lanes.ts` (`LANE.live`, `LANE_NAMES`, `LIVE_STALE_MS`).
- Grafo: `graphify explain "lanes.ts"` (chi usa le corsie) e `graphify explain "soundSettings.ts"`.

## Ticket e fonti

- [Ticket 38](../../piani%20di%20implementazione/funzionalita/issues/38-chiamate-audio-e-video.md)
- [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md) (CALL0-CALL4, riga 14)
- [richieste del 1° dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md)
  (punto A, sesto e settimo messaggio)
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voci «3 dicembre 2026, mattina (2)» e «(5)»
- [DECISIONI_DA_RIVEDERE](../../piani%20di%20implementazione/DECISIONI_DA_RIVEDERE.md), righe del 2/12

Aree collegate: [[Area 11 - Chat]], [[Area 15 - Rete e telefoni]], [[Area 18 - Notifiche suoni e permessi]]
