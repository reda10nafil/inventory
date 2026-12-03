---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 06 - Import export e backup"
stato: "Fatto in parte: backup completo e ripristino fatti (3/12 sera, provati sul web); import ancora da rifare (difetto urgente)"
fonti_lette: "2026-12-03"
---
# Area 06 - Import export e backup

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 6 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Porta i dati fuori e dentro l'app. Fuori: CSV dei prodotti (anche in uno ZIP con le foto), report di giacenze e di
movimenti, backup su Google Drive. Dentro: import dei prodotti da un CSV, anche di un altro gestionale, abbinando le
colonne ai campi. Le voci stanno in Impostazioni › «Dati e backup».

## Aggiornamento del 3 dicembre, sera — backup completo (ticket 59, `claude/wizardly-haibt-5febf6`, unito su `main` il 3/12 sera, `c98a1c8`)

- **Fatto**: Impostazioni › Dati e backup › **Backup e ripristino** (`src/screens/settings/BackupScreen.tsx`). Un file
  JSON con versione (`syncro-flow-backup`, versione 1) con **tutte** le chiavi della memoria dell'app tranne segreti,
  rete del team, conti dei backup e altri spazi (`utils/fullBackup.ts`): prodotti, Cronologia, avvisi, chat, campi,
  modelli, layout, posizioni, scaffali, categorie, contatti, automazioni, GS1, hardware, suoni, stile, profilo.
- Copie **sul telefono** (ultime 5 file; sul web 3) e su **Google Drive** se il telefono ha fatto «Accedi con Google»
  (cartella «Syncro Flow»); «Scarica un backup in un file»; elenco con «Scarica» e «Ripristina»; «Ripristina da un
  file». Intervallo **Ogni giorno / settimana / mese / Solo a mano**, controllato all'apertura e al ritorno in primo
  piano (`src/services/autoBackup.tsx`). Sostituisce il CSV su Drive una volta al giorno del 26/11.
- Ripristino: copia «Prima del ripristino», file messo da parte, applicato alla ripartenza prima di caricare i dati
  (`applyPendingRestore` in `utils/backupService.ts`, `RestoreGate` in `App.tsx`). Nel team è un'unione e i prodotti
  ripristinati escono dagli «eliminati per sempre» (`Hub`, segno `sync:v1:{spazio}:restored`).
- **Provato sul web** (3/12, 13:49-13:57): backup automatico all'apertura (21 chiavi, 28 prodotti, 88 eventi, 22
  messaggi, 48 campi, nessun segreto); ripristino di una copia dopo aver cambiato stile, tolto una conversazione e
  aggiunto una chiave nuova: tutto come nel backup, chiave nuova tolta, rete del team e chiave segreta intatte;
  «telefono nuovo» (origine 127.0.0.1, memoria vuota) con «Ripristina da un file»: 28 prodotti e stile, chiavi uguali
  al file. Intervallo: backup al ritorno in primo piano con «Ogni giorno» (ultimo ieri) e «Ogni settimana» (8 giorni),
  niente con «Solo a mano» e a 3 giorni. Unica differenza dopo il ripristino: gli avvisi, che l'app ricalcola.
- **Provato sul Poco** (3/12, 15:02-15:04, APK `de3ef88`, `adb push` + `pm install -r`): «Backup e ripristino» si apre; backup automatico 15 s dopo l'apertura (log «Backup automatico fatto», 15:02:41); «Fai un backup adesso»: 28 prodotti, 88 eventi, 53 messaggi, 48 campi, 1 automazione, copia di 251 KB nell'elenco «Sul telefono» con la copia automatica; «Scarica» apre la condivisione di Android col file `.json`. Ripristino non provato sul telefono (scelta dell'utente). Visto: se la schermata è già aperta quando parte il backup automatico, l'elenco resta «Nessuna copia» finché non si riapre; all'apertura dopo l'aggiornamento è ricomparsa la schermata «Prima di iniziare» (3 di 6 attive).
- Dopo l'APK: tolti dal file i codici d'invito al team (`invites` della chat); valori del file controllati, nessun altro segreto.
- **Solo test automatici**: `fullBackup` (12), `syncCollections` (2 nuovi: prodotti ripristinati nel team).
- **Mai provato**: Google Drive (sul web non c'è l'accesso Google, sul Poco non è fatto); ripristino sul telefono
  (scelta dell'utente: solo web); file grandi su Android.
- **Limiti**: la chat torna solo sullo stesso telefono (la chiave segreta non viaggia); le foto rimaste solo sul
  telefono (non online) non tornano su un altro; il file non è cifrato; il suono personalizzato scelto da un file
  del telefono resta un percorso locale; sul web le 3 copie occupano la stessa memoria del browser dei dati; fuori da
  un team un file vecchio rimette la tabella dei permessi di allora.

## Aggiornamento del 3 dicembre, pomeriggio (`claude/admiring-murdock-622b10`)

- Risposta all'utente letta dal codice: un telefono nuovo con «Accedi con Google» riprende dal cloud prodotti, Cronologia, avvisi e categorie (mai provato su due telefoni); Drive ha solo il CSV dei prodotti, una volta al giorno all'apertura, senza ripristino.
- **Sera del 3/12**: l'utente dice che anche l'export non basta e che non tocca a lui mandare un CSV. Piano completo di import, export, arrivi dai fornitori e automazioni nella [mappa 8](../../piani%20di%20implementazione/funzionalita/map-8-import-export.md) (ticket 60-68, sostituisce il 58 e le fette IMX del 52). D2 superata: i file di prova li costruiamo noi.
- Decisioni dell'utente: backup di **tutto il setup** (anche le funzioni future), import che **chiede ogni volta** per i prodotti già presenti, ripristino provato **solo sul web**. Piano nei ticket 58 e 59 di `funzionalita/map-7-urgenti.md`.

## Fatto e verificato

**Provato sui telefoni**: nessuna prova scritta. Il passo CF-T7 del collaudo (CSV aperto in Excel o Fogli e
reimportato) è «non provato». L'1/12 l'utente dice che esportare funziona e importare no: è il suo racconto, senza
log. Per il backup su Drive (26/11) le fonti lette non hanno una prova.

**Provato solo sul computer** (app web, script in `funzionalita/prova/`):
- C06 (22/11): export con la categoria e senza il cestino; import col pulsante anche sul web.
- M08 (22/11): unità, giacenza e scorta minima nel CSV; report giacenze e movimenti; giro esporta e reimporta con i
  prodotti identici; 4 scenari.
- EXP e IMP (25/11, `e38388c`, `237e2d8`, `762b6b7`): export con una colonna per campo ed «Esporta con le foto» in
  ZIP; schermata «Importa prodotti» con separatore, abbinamento delle colonne, anteprima, righe rifiutate col
  motivo, «+ Crea campo». Script `dati-export-import.cjs` (lo dice il ticket 52).

**Solo test automatici** (`__tests__/`): `csv`, `csvImport`, `productCsv`, `productExport`, `zip`.

**Senza una prova scritta**: colonna «Link foto» nel CSV e backup su Drive con l'account del telefono, da solo ogni
giorno (commit `82fa17f`, `60be6b2`, `62a8ec7` del 26/11). `CRONOLOGIA.md` non ha voci su EXP, IMP e su questo backup.

## Che cosa manca

- **Import rifatto (ticket 52).** *Non iniziato*: import in tre passi (IMX2: per ogni colonna «Va nel campo», «Crea
  campo» o «Non importare»; controllo; «Annulla questa importazione»); abbinamenti che si ricordano (IMX3).
- **Regole dell'import.** *Non iniziato*: prodotti già presenti (oggi si saltano; domanda aperta, ticket 26);
  immagini scaricate dai link del CSV; import per categoria (ticket 25); import dal «Condividi» di altre app e da
  Download (piano, fase 6).
- **Export e voci (ticket 52).** *Non iniziato*: export chiaro (quali prodotti, quali campi, formati spiegati, IMX4);
  voci di «Dati, import ed export» spiegate una per una (IMX5).
- **Da controllare.** *Stato da verificare*: prezzo 0 e numeri come «1.250» nell'import; capo venduto che in Cronologia
  risulta solo «creato». *Fatto ma mai provato sui telefoni*: CSV aperto in Excel o Fogli e reimportato (CF-T7).
- **Backup (piano, fasi 4 e 5).** *Fatto in parte*: backup a scelta (giorno, settimana, mese, a mano) e scelta di che
  cosa salvare; oggi ci sono il backup giornaliero su Drive e il pulsante. *Non iniziato*: elenco dei backup con
  «Scarica» e «Ripristina dal Drive»; prova del Drive da un secondo telefono (link privato, account non autorizzato).
  *Stato da verificare*: se il backup regge con il permesso di Google che dura un'ora (ricerca L0).

## Difetti noti

1. **L'import dei prodotti non funziona** (urgente, scelto dall'utente; *Difetto noto*, ticket 52, IMX1).
   - *Che cosa si sa*: la schermata «Importa prodotti» è del 25/11 ed è stata provata solo sul computer. L'1/12
     l'utente dice: «esportare funziona, importare no». Per il ticket 52 il perché «non si sa ancora». I difetti
     CSV-I1…I10 del ticket 26 descrivono l'import di prima del 25/11: non sono la causa di oggi finché non si provano.
   - *Che cosa va riprodotto*: sul telefono, con un CSV vero dell'utente (da Excel o da un altro gestionale), dal
     selettore dei file e da «Apri con». Annotare dove si ferma e leggere il log. Serve il file dall'utente (D2).
   - *Conseguenza*: il backup su Drive è un CSV e si recupera solo passando da Importa; un «Ripristina dal Drive» non
     c'è (rete-resoconto, «Aperto»).
2. **Righe saltate con gli scaffali** (*Difetto noto*, basso; ticket 13): un backup CSV con la giacenza su scaffali,
   reimportato in uno spazio che non ha quegli scaffali, salta quelle righe. Vedi [[Area 03 - Scaffali]].

## Decisioni prese

**Dell'utente**
- 20/10 (piano, requisiti): backup giornaliero, settimanale, mensile o solo manuale, da consultare, scaricare e
  ripristinare; import ed export comodi anche dal telefono (Files, Download, condivisione da altre app).
- 22/11 sera (ticket 11): foto nel CSV sul cloud, Supabase Storage o Drive a scelta, con link pubblici e permanenti.
- 23/11 (ticket 26): import con le colonne da abbinare; per un campo che manca, un tasto che porta a crearlo e poi
  torna all'import. 24/11: «Esporta con le foto» in uno ZIP.
- 1/12 (ticket 52): l'import va fatto funzionare; campi che non esistono creati sul momento; scelta di quali campi
  importare; molte voci di questa parte non si capisce a che cosa servono.

**Scelte dell'agente, mai riviste dall'utente** (vedi [[Syncro Flow - Decisioni da rivedere]])
- Ticket 09: due report CSV (giacenze e movimenti) invece di report a schermo. C06: l'export salta il cestino.
- M08: una riga con la Giacenza è sempre «disponibile»; una giacenza scritta male fa saltare la riga.
- C1: la sottocategoria va nella colonna «Categoria» col nome completo; i CSV vecchi si riconoscono dall'intestazione.
- S3: l'import non blocca per la capienza degli scaffali, dà solo l'informazione.
- Ticket 26: la forma della schermata d'import (passi, «+ Crea campo») è una proposta dell'orchestratore.
- Nel file mancano le righe di EXP e IMP (25/11) e del backup su Drive (26/11).

## Domande aperte per l'utente

- D2 — Import: i prodotti già presenti si aggiornano o si saltano? Le immagini dei link si scaricano? Puoi mandare un
  tuo CSV vero per le prove? (ticket 26, 52)
- Backup (3/12 sera): il file va cifrato con una parola scelta da te? La chat deve tornare anche su un telefono
  nuovo (servirebbe portare la sua chiave segreta, cifrata)? Su Drive i backup vecchi si cancellano dopo un po'?
- D23 — Backup: su Supabase, su Drive o tutti e due? La cartella sul telefono è una copia o il posto principale? Solo
  col Wi-Fi o anche con i dati mobili? Per quanto tempo si tengono? (piano, domande 2-3)

## Codice e grafo

- Schermate: `src/screens/settings/ImportScreen.tsx`; `src/screens/tabs/SettingsScreen.tsx`, sezione «Dati e backup»
  (Esporta Inventario, con le foto, giacenze, movimenti; Importa prodotti CSV; Backup Google Drive).
- Logica: `utils/csv.ts`, `utils/csvImport.ts`, `utils/productCsv.ts`, `utils/productExport.ts`, `utils/zip.ts`,
  `utils/driveBackup.ts`; `backend-auth/google/driveApi.ts`; `src/lib/fileSystem.ts` (lettura dei file sul web).
- Non usati dalle schermate: `backend-auth/services/exportImport.ts`, `backend-auth/google/drive.ts`, `sheets.ts`,
  `auth.ts` (lo dice la ricerca L0 del 22/11; nel grafo nessuno importa `exportImport.ts`).
- `src/screens/settings/ShareScreen.tsx` è «Configurazione Condivisione»: non è import né export.
- Grafo: `graphify explain "csvImport.ts"`; `graphify explain "driveBackup.ts"`;
  `graphify path "ImportScreen.tsx" "productCsv.ts"`.

## Ticket e fonti

- [Ticket 54](../../piani%20di%20implementazione/funzionalita/issues/54-backup-automatico-e-programmato.md): backup automatico a programma, anche senza il titolare (richiesta dell'utente del 2/12, [richieste-utente-2-dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-2-dicembre.md); si fa dopo la chat). Portato su `main` il 3/12 dal ramo `claude/suoni-notifiche`.

- [Ticket 09](../../piani%20di%20implementazione/funzionalita/issues/09-report-csv.md) ·
  [11](../../piani%20di%20implementazione/funzionalita/issues/11-immagini-nel-csv.md) ·
  [26](../../piani%20di%20implementazione/funzionalita/issues/26-csv-import-export.md) ·
  [52](../../piani%20di%20implementazione/funzionalita/issues/52-import-ed-export-chiari.md)
- [PIANO_IMPLEMENTAZIONE](../../piani%20di%20implementazione/PIANO_IMPLEMENTAZIONE.md), fasi 4-6 e domande aperte 2-3
- [Richieste del 1° dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md) (import)
- [Ricerca L0](../../piani%20di%20implementazione/funzionalita/ricerche/L0-login.md), «Durata del permesso Drive»
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voci «Fase B, C06» e «Fase B, M08» (22/11)
- [rete-resoconto](../../piani%20di%20implementazione/funzionalita/rete-resoconto.md), «Aperto»

Aree collegate: [[Area 01 - Campi e moduli]], [[Area 02 - Inventario e magazzino]], [[Area 03 - Scaffali]],
[[Area 05 - Foto]], [[Area 16 - Accesso cloud e primo avvio]]
