# Backup automatico e programmato, anche senza il proprietario

Tipo: proposta + task. Stato: **aperto, schema** (2 dicembre 2026): il piano di dettaglio si scrive quando tocca a
questo blocco. Mappa: [`../map-4.md`](../map-4.md). Richieste:
[`../richieste-utente-2-dicembre.md`](../richieste-utente-2-dicembre.md), quarto e quinto messaggio. Riprende la fase 4
di [`../PIANO_IMPLEMENTAZIONE.md`](../PIANO_IMPLEMENTAZIONE.md) («Backup configurabili», mai fatta). Si appoggia a
[`35`](35-operatore-profilo-e-identita.md) (OP2: operatori nello spazio del titolare),
[`36`](36-telefoni-collegati.md) (i dati che viaggiano), [`44`](44-notifiche-e-avvisi-programmati.md) (avvisi),
[`52`](52-import-ed-export-chiari.md) (export).

## Richiesta dell'utente

> «…il backup bisogna che essere fatto da qualcuno per forza. Che succede se il proprietario non c'è? Chi gestisce il
> backup? Ogni fine giornata qualcuno deve premere il bottone per il backup oppure bisogna configurare il backup
> automatico in base all'orario, giorno, settimanale, mensile, quello che è. Per cui appena fatta la chat, prova a fare
> queste configurazioni…»

## Che cosa c'è adesso (letto nel codice il 2/12; niente provato)

- **Un backup automatico c'è, ma è fragile.** Parte 30 secondi dopo l'apertura dell'app, una volta per apertura, se
  dall'ultimo sono passate 24 ore (`contexts/InventoryContext.tsx:262-278`, `utils/driveBackup.ts:12, 25-28`).
  Condizioni: l'app deve essere **aperta**, quel telefono deve aver fatto **«Accedi con Google»** (`cloudEnabled`) e
  ci deve essere almeno un prodotto. Se nessuno apre l'app su un telefono con l'accesso, non parte.
- **Dove finisce**: un CSV e un foglio Google nella cartella «Syncro Flow» del Drive **dell'account di quel telefono**
  (`utils/driveBackup.ts:43-59`). Un operaio senza Google non può farlo; uno col suo Google scriverebbe nel suo Drive.
- **Che cosa contiene**: solo le **righe dei prodotti** (`productCsvRows`). Niente foto, cronologia, posizioni,
  scaffali, campi, automazioni, chat.
- **Niente orario né cadenza a scelta**: fisso a un giorno. La data dell'ultimo backup è salvata **sul telefono**
  (`lastKey`, AsyncStorage): due telefoni non sanno l'uno dell'altro.
- **Niente elenco dei backup e niente ripristino** nell'app. Il pulsante «Backup Google Drive» in Impostazioni › Dati e
  backup rifà la stessa cosa a mano (`src/screens/tabs/SettingsScreen.tsx:178-193, 664-678`).
- **Lavoro ad app chiusa**: `expo-task-manager` è tra le librerie (`package.json:106`) ma nessun file dell'app lo usa
  (cercato `TaskManager`, `BackgroundFetch`: niente).

## Proposta

**Nessuno deve ricordarsi di premere un pulsante.** Il backup è dello **spazio di lavoro**, non di una persona:

1. **Programma scelto dal titolare**: mai · ogni giorno a un'ora · ogni settimana (giorno e ora) · ogni mese (giorno e
   ora) · in più «alla chiusura» (un pulsante «Fine giornata» che chiunque sia autorizzato può premere).
2. **Chi lo fa quando il titolare non c'è**: il primo telefono dello spazio che è acceso a quell'ora e ha il permesso
   lo fa da solo; gli altri vedono che è già fatto (lo stato dell'ultimo backup è dello spazio, non del telefono) e non
   lo rifanno. Se a quell'ora nessun telefono è acceso, lo fa il primo che si accende dopo.
3. **Due copie**: una **nello spazio sul cloud** (non chiede l'account Google a nessun operaio), una nel **Drive del
   titolare**. La seconda ha bisogno del permesso Google del titolare: o la carica il suo telefono appena torna in
   rete, o la fa un servizio che conserva quel permesso (**da studiare**: che cosa chiede Google, costi; serve una
   modifica al progetto Supabase, solo col sì dell'utente). In più una **copia sul telefono** quando internet manca.
4. **Che cosa contiene**: tutto lo spazio (prodotti, foto, cronologia, posizioni, scaffali, categorie, contatti, campi,
   moduli, automazioni, suoni); la chat cifrata solo se si decide come (ticket 37, punto 1).
5. **Si vede e si usa**: elenco dei backup con data, chi l'ha fatto e che cosa contiene; quanti tenerne; **ripristino**
   (tutto o un pezzo) con conferma e solo per il titolare; **avviso** se l'ultimo backup è più vecchio del previsto.
6. **Ruoli**: azione nuova «fare il backup» (ticket 35, OP2).

## Fette

- **BAK1 — programma e stato condiviso** (su un telefono, non dipende dalla rete). `utils/backupSchedule.ts` puro con
  test (prossima scadenza, saltato, cambio d'ora); schermata «Backup» con il programma, l'ultimo e il prossimo; il
  backup di oggi (Drive, dal telefono con Google) segue il programma invece delle 24 ore fisse.
- **BAK2 — backup completo e copia sul telefono**: un archivio con tutto lo spazio, non solo il CSV dei prodotti.
- **BAK3 — backup ad app chiusa** (ricerca prima: che cosa permette Android con `expo-task-manager` o altro, e i
  limiti di MIUI e One UI sul lavoro in background).
- **BAK4 — backup dello spazio senza il titolare** (dopo OP2 e NET2): copia nel cloud dello spazio da qualunque
  telefono autorizzato; stato condiviso; ricerca sulla copia nel Drive del titolare.
- **BAK5 — elenco e ripristino**; avviso del backup mancato (con NOT1).

## Verifica

- Jest `backupSchedule.test.ts`: giornaliero, settimanale, mensile (giorno 31), ora legale, telefono spento all'ora
  prevista, due telefoni che ci provano insieme (uno solo lo fa).
- Telefono: programma tra due minuti, app aperta e app chiusa; senza internet; ripristino su un telefono pulito.
- Due telefoni: il titolare spento, l'operaio autorizzato acceso all'ora del backup.

## Da confermare con l'utente

- Il backup lo può avviare anche un operaio autorizzato, o solo il proprietario (chiesto il 2/12, non risposto: la
  richiesta di un backup automatico «se il proprietario non c'è» fa pensare di sì; **lettura di Claude**).
- Quanti backup tenere, e per quanto.
- Il ripristino: solo il titolare (proposta).
