---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 16 - Accesso cloud e primo avvio"
stato: "Fatto in parte: accesso Google facoltativo nel codice, mai provato su due telefoni; primo avvio non iniziato"
fonti_lette: "2026-12-03"
---
# Area 16 - Accesso cloud e primo avvio

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 16 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

L'app si usa senza account: i dati stanno sul telefono, nello spazio `local`. Chi vuole tocca «Accedi con Google»
in Impostazioni › Dati e backup: si accende il cloud dello spazio, cioè la copia dell'inventario su Supabase, le
foto online e il backup di ogni giorno su Google Drive. Nessuno è obbligato ad accedere. Il primo avvio di un
telefono nuovo oggi non chiede come entrare: la scelta tra Google e invito del titolare non c'è ancora.

## Fatto e verificato

**Sui telefoni.** Una prova scritta, con data e passi, dell'accesso con Google non c'è nelle fonti lette:
`CRONOLOGIA.md` non ha le voci del 26-29/11. Si sa solo questo:
- l'elenco del 3/12 dice che accesso e cloud sono stati provati «solo sull'S25» (S25 Ultra del titolare);
- `rete-resoconto.md` (2/12) dice che l'S25 «ha anche "Accedi con Google"» e che il vecchio cloud dell'inventario
  riscriveva la Cronologia intera; corretto in `c51a391`, sui telefoni dalle 15:58 del 2/12;
- mai provato su due telefoni (CHANGELOG del 26/11, `CLAUDE.md`, ticket 36). Data e passi sull'S25: da verificare.

**Che cosa c'è nel codice dal 26/11** (messaggi dei commit `a8e48c4`, `bc3bd41`, `60be6b2`; non sono prove).
- Accesso con l'account Google del telefono, senza browser e senza password; i dati restano nello spazio `local` e
  al caricamento si uniscono a quelli del cloud invece di essere sostituiti.
- «Accedi con Google», account ed «Esci» in Impostazioni › Dati e backup.
- Backup su Drive con l'account del telefono: CSV e foglio Google nella cartella «Syncro Flow», una volta al giorno.
- Su Supabase, applicati il 26/11: archivio `product-photos` e correzione dell'unione dell'inventario.

**Provato solo sul computer (app web).** ACC1, 24/11, col login spento: schermata Accesso, «Spazio locale», backup
spento col motivo, nessuna richiesta a `supabase.co` (prova `acc1-accesso.cjs` su `:8083`, CRONOLOGIA voce ACC1).
**Solo test automatici.** `__tests__/linking.test.ts`: il ritorno dell'accesso resta fuori dalla navigazione (23/11).

**Ricerca L0 (22/11, sola lettura).** Il login era spento dal 21/11 senza un errore scritto. Il progetto Supabase
era in pausa: riattivato la sera del 22/11 col sì dell'utente (13 tabelle con le regole di accesso attive, zero
righe, 19 migrazioni). Quel giorno il provider Google su Supabase era spento.

## Che cosa manca

- **Primo avvio di un telefono nuovo** (ACC3, ticket 35): «Accedi con Google», «Registrati con Google» o «Entra con
  l'invito». *Non iniziato*. Oggi l'invito si apre solo da Impostazioni o da un link.
- **Accesso e cloud su due telefoni** (ticket 20, 36, CF-T8): *Fatto ma mai provato sui telefoni* (solo sull'S25).
- **Errori di Google mostrati in chiaro e permessi di Google ridotti** (ACC2): *Fatto in parte*. C'è l'accesso
  facoltativo; mancano gli errori spiegati e i permessi ridotti (chiede ancora Fogli).
- **Un'azienda non vede i dati di un'altra** (piano, fase 1): prova su ricerche, export, foto e backup. *Non
  iniziato*. Il piano dice di non fidarsi del solo fatto che le regole di accesso sono accese.
- **Riordino del cloud Supabase** (L0): copia della sua struttura nel progetto, tre avvisi di sicurezza, tabelle
  vecchie mai usate da togliere. *Non iniziato*. **Autore delle modifiche verificato** e non solo dichiarato
  (ACC3): *Non iniziato*. **Svuotare i dati di uno spazio**: *Fatto in parte*, uscendo dal team i dati escono.
- ***Stato da verificare***:
  - dati del telefono al primo accesso: si uniscono o si chiede? Posizioni, categorie, campi, moduli e automazioni
    non vanno nel cloud (ticket 20, L2);
  - possibile rifiuto dei permessi nell'unione dell'inventario sul cloud (ticket 20, 36). Il commit `bc3bd41` parla
    di una correzione applicata il 26/11: manca la prova;
  - configurazione di Google su Supabase, passo dell'utente (L1): l'accesso sull'S25 fa pensare che sia fatta;
  - scritta «serve il cloud (in arrivo)» nei link delle foto: il 3/12 è ancora in `SettingsScreen.tsx`, riga 606.

## Difetti noti

- **La schermata Accesso dice ancora «Spento per ora»** anche se il cloud si accende (ticket 36; il 3/12 il testo
  è in `src/screens/settings/AccessScreen.tsx`, riga 152).
- **App da pubblicare firmata con la «firma» di prova**, non con una vera (L0; `android/app/build.gradle`).
- **Il piano gratuito di Supabase va in pausa** dopo circa una settimana senza uso; in pausa si riattiva solo entro
  90 giorni (L0). È un limite.

## Decisioni prese

**Dell'utente.**
- 20/10: React Native v1 e Flutter v2 sono due prodotti separati, con Google Cloud, Supabase, accessi e backup
  distinti. Dentro ogni prodotto le aziende devono restare isolate. Backup ogni giorno, settimana, mese o a mano.
- 21/11: login Google spento, perché «non funziona».
- 22/11: sì al login «a patto che funzioni»; ogni account ha il suo spazio e il suo backup.
- 2/12: al primo avvio si sceglie tra «Accedi con Google», «Registrati con Google» ed «Entra con l'invito» (detto
  durante le prove, `invito-e-collegamento.md`). Un account è un'azienda: vedi [[Area 15 - Rete e telefoni]].

**Scelte dell'agente, mai riviste dall'utente** (rimando: [[Syncro Flow - Decisioni da rivedere]]).
- **Accesso facoltativo (26/11).** `CLAUDE.md` lo scrive tra le decisioni del 26/11; il ticket 20 lo dà come
  proposta dell'orchestratore «da confermare». In `DECISIONI_DA_RIVEDERE.md` le righe del 26/11-1/12 mancano.
- Accesso con l'account del telefono e non dal browser (commit `a8e48c4`): diverso dal percorso descritto in L0.
- 2/12: il team usa lo spazio del telefono; il cloud dell'account, se acceso, continua come prima. 24/11 (ACC1):
  l'autore negli eventi è dichiarato, non verificato; diventa affidabile con gli account.

## Domande aperte per l'utente

- D20 — Supabase: resta il piano gratuito o si passa a quello a pagamento? Il progetto di oggi è quello definitivo?
- D23 — Backup: su Supabase, su Drive o tutti e due? Solo col Wi-Fi o anche coi dati mobili? Per quanto si tengono?
- Senza numero: al primo accesso i dati del telefono diventano quelli dell'account, o si chiede? (ticket 20) Agli
  operatori basta l'invito col QR, o serve un account Google per ciascuno? (ticket 35 e 36)

## Codice e grafo

- `contexts/AuthContext.tsx`: `LOGIN_ENABLED = false`; con l'accesso facoltativo usa `signInWithIdToken`. Il
  vecchio percorso dal browser, quello che chiede anche Fogli, parte solo con `LOGIN_ENABLED` acceso.
- `utils/googleAccount.ts` (account del telefono, permesso `drive.file`), `utils/driveBackup.ts` (CSV e foglio).
- `src/screens/tabs/SettingsScreen.tsx` («Accedi con Google», backup), `src/screens/settings/AccessScreen.tsx`,
  `src/screens/AuthScreen.tsx` (schermata d'accesso obbligatoria: compare solo con `LOGIN_ENABLED` acceso).
- `backend-auth/supabase/`: `client.ts` (legge indirizzo e chiave da `app.json`), `realtime.ts` (codice morto,
  secondo L0), `schema.sql` e `types.ts` (quelli vecchi, secondo L0), due file SQL del 20/10 e del 26/11.
- `backend-auth/google/`: vivo solo `driveApi.ts`; `auth.ts`, `drive.ts`, `sheets.ts` sono codice morto (L0).
- Grafo: `graphify explain "AuthContext.tsx"` e `graphify path "AccessScreen.tsx" "googleAccount.ts"`.

## Ticket e fonti

- [Ticket 20](../../piani%20di%20implementazione/funzionalita/issues/20-login-google.md) (L0, L1, L2),
  [Ticket 32](../../piani%20di%20implementazione/funzionalita/issues/32-accesso-e-rete-del-negozio.md) (ACC1, ACC2),
  [Ticket 35](../../piani%20di%20implementazione/funzionalita/issues/35-operatore-profilo-e-identita.md) (ACC3),
  [Ticket 36](../../piani%20di%20implementazione/funzionalita/issues/36-telefoni-collegati.md)
- [Ricerca L0](../../piani%20di%20implementazione/funzionalita/ricerche/L0-login.md);
  [PIANO_IMPLEMENTAZIONE](../../piani%20di%20implementazione/PIANO_IMPLEMENTAZIONE.md), fasi 1 e 2, domande aperte
- [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md) (ACC3; correzione «il cloud non è spento»);
  [CHANGELOG](../../CHANGELOG.md), voce del 26/11; [CLAUDE](../../CLAUDE.md), decisioni del 21/11 e del 26/11

Aree collegate: [[Area 13 - Team operatori e profilo]], [[Area 15 - Rete e telefoni]], [[Area 05 - Foto]],
[[Area 06 - Import export e backup]], [[Area 27 - Prove collaudo e pulizia]]
