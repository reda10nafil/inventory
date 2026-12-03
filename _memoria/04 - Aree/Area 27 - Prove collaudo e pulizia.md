---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 27 - Prove collaudo e pulizia"
stato: "Fatto in parte: test automatici e prove sul web ci sono; collaudo sui telefoni a metà e tabella non aggiornata"
fonti_lette: "2026-12-03"
---
# Area 27 - Prove collaudo e pulizia

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezioni 27 e 28 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Quest'area dice come si prova l'app e che cosa resta da pulire. I modi di provare sono quattro:

1. **Test automatici** (logica in `utils/`): `npx jest@29.7.0 --config jest.config.js` (jest non è tra i
   devDependencies: `npm test` da solo non parte), `npx tsc --noEmit`, `npm run lint`.
2. **Controllo di chiusura** `prova/controllo.sh`: tsc, eslint, jest, bundle Android e console delle schermate web.
   Vuole l'app web accesa sulla porta 8082 e il campionario sulla 8765.
3. **Script di prova sul web** (Playwright, cartella `funzionalita/prova/`): aprono l'app nel browser come farebbe
   l'utente e controllano lo stato salvato. Sul web fotocamera e NFC non ci sono: la lettura è simulata o si usa
   «Scrivi il codice».
4. **Prove sui telefoni via ADB**: S25 Ultra e Poco X3 Pro, sempre con `adb -s <seriale>`. APK di debug installato
   sopra (`adb install -r`, mai disinstallare), prove solo quando l'utente non usa il telefono, nessun dato vero
   salvato, schermo letto con `uiautomator`.

Il **collaudo finale** (`collaudo-finale.md`) mette in fila i passi CF-A…CF-H sul web, la catena intera CF-Z e i
passi CF-T che si possono fare solo sul telefono.

**Che cosa c'è nella cartella `prova/`** (116 voci, 77 script `.cjs`): `lib.cjs` (aiuti comuni), `tutte.cjs` (gira
tutte le prove), `collaudo.cjs` (passi CF), `controllo.sh`; uno script per gruppo o per fetta (`a1…a4` prova del
22/11, `c…` e `m…` fase B, `s1…s3` scaffali, `cod`, `eti`, `n1`, `gal`, `ese`, `ind`, `val`, `edc`, `ux10`, `acc1`,
`cat1`, `rete0`…); `stili-fette.cjs` con i fogli `stili-<fetta>.jpg` nei 5 stili; `esito-a1…a4.md`; CSV di prova in
`c1-csv/` e `imp-csv/`; tre schermate dei telefoni in `correzioni-2dic/`.

## Fatto e verificato

**Provato sui telefoni** (scritto nei resoconti, non nella tabella del collaudo)

- 26/11, telefono Samsung: NFC, scrittura e lettura (solo nei messaggi dei commit).
- 30/11, telefono dell'utente, modello non scritto: Layout Builder, Galleria e Fotocamera, Scanner con QR, Code 128
  ed EAN (richieste del 30/11).
- 2/12, S25 Ultra, Poco X3 Pro e computer: chat, invito e team, permessi delegati, foto del profilo, Home, tastiera
  (`invito-e-collegamento.md`, `chat-prima-versione.md`); rete del team con inventario e chat (`rete-resoconto.md`).
- 3/12, Poco e S25: bolla della chat e «Permessi e autorizzazioni» (`CRONOLOGIA.md`, 3 dicembre mattina 4 e 5).

**Provato solo sul computer (app web)**

- Prova di tutte le funzioni, 22/11 (`prova-funzioni.md`), poi le correzioni C01-C15.
- Collaudo, passi verdi scritti in `CRONOLOGIA.md`: CF-A2, CF-A3, CF-B1, CF-C1 (parte GAL), CF-C3, CF-C4, tutto
  CF-D, CF-E1…E4, CF-E6, CF-F7, CF-H4. All'Unione 2 (25/11): 17 verdi, 0 rossi; 59 prove, 301 scenari.

**Solo test automatici**: jest 988 e tsc 0 il 3/12 (`CHANGELOG.md`); `PROJECT.md` è fermo a 916 del 2/12.

## Che cosa manca

**Attenzione: la tabella di `collaudo-finale.md` non è aggiornata.** Tutti e 10 i passi CF-T dicono ancora «non
provato», anche quelli provati in parte. Non usarla come prova: aggiornarla è una riga aperta (*Non iniziato*).

- **Sui telefoni, mai provati** — *Fatto ma mai provato sui telefoni*: tasto Indietro di sistema, link ad app
  chiusa, icone senza internet (CF-T1); stampa e condivisione (CF-T4); Excel e Fogli (CF-T7); accesso su due
  telefoni (CF-T8); consegne dei campi 1g e 1h (modello «Camicia», avviso oltre il limite, prodotto salvato col suo
  modulo, Modifica con un altro modello attivo).
- **Sui telefoni, a metà** — *Fatto in parte*: Scanner e NFC (mancano lettore a pistola, «Collega un tag», scaffale
  col tag; CF-T2, CF-T3); foto (manca «Svuota cache»; CF-T5); rete (mancano chat sotto carico, foto sul Wi-Fi, terzo
  telefono, richiesta accettata; CF-T6); campi col dito (provato il Layout Builder; CF-T9).
- **Prove automatiche sul web mai scritte** — *Non iniziato*: CF-A1, B2, B4, C2, E5, F1-F6, F8, H1-H3, Z, e il foglio
  dei 5 stili del collaudo.
- **Pulizia** (sezione 28): codice vecchio da togliere (vecchio centro di rete e schermata «Rete del negozio»,
  vecchia card dei prodotti della chat, segnaposto dei ruoli, `app/`, `template/`, altri file morti) — *Stato da
  verificare*; dati di prova rimasti nei dati veri (note su LOG-2026-004, nota «ABCDEF» su PROVA-RETE-1, messaggi
  di prova tra Sara, Mario e il computer) — *Non iniziato*.
- Detox (`e2e/`, un solo test): nessuna fonte dice che sia stato lanciato — da verificare.

## Difetti noti

Nessun «Difetto noto» nelle sezioni 27 e 28. Inciampi delle prove scritti nelle fonti:

- Sul web, al primo avvio in un browser vuoto, il database a volte scrive un errore innocuo («Deleting database
  failed…»): `controllo.sh` lo conta a parte.
- Due scenari danno sempre errore di script: `a1-cestino-ripristina` e `a4-cart-cestino`.
- Sul Poco ogni installazione si ferma alla finestra di Play Protect finché non si tocca «Non inviare» (2/12).
- Il server Playwright MCP si blocca su questa app: le schermate si fanno con `piani di implementazione/ui-ux/campionario/schermate.cjs`.

## Decisioni prese

**Dell'utente**

- 23/11: oltre al piano di ogni cosa serve un piano per controllare che funzioni e sia collegata al resto («non
  puoi perdere pezzi in giro»). Da qui il collaudo finale.
- 24/11: una sola app accesa (porta 8082) e lavoro pubblicato su `main` dopo ogni fetta verificata.
- 25/11: prima le funzionalità, senza aspettare il parere del revisore.
- Regola sempre valida (`PROJECT.md`): prove sul telefono solo quando l'utente non lo usa.

**Scelte dell'agente, mai riviste dall'utente** (altre in [[Syncro Flow - Decisioni da rivedere]])

- «Funziona» vuol dire che lo stato salvato cambia come deve, non che la schermata compare.
- Sul web gli avvisi dell'app diventano le finestre del browser (F00).
- L'errore del database al primo avvio web è un'eccezione ammessa alla regola «console senza errori».
- La base di una fetta è il giro finale della fetta prima, per fare più in fretta (24/11).

## Domande aperte per l'utente

Nessuna nell'elenco del 3/12. Nota: «D20» nella riga della pulizia è il difetto D20 (codice morto) di
`ui-ux/difetti-trovati.md`, non la domanda 20.

## Codice e grafo

- Test: `__tests__/` (66 file), `jest.config.js`; `e2e/` e `.detoxrc.js` (Detox).
- Prove sul web: `piani di implementazione/funzionalita/prova/` (`lib.cjs`, `tutte.cjs`, `collaudo.cjs`,
  `stili-fette.cjs`, `controllo.sh`); campionario e schermate in `piani di implementazione/ui-ux/campionario/`
  (`seed.json`, `serve-seed.mjs`, `schermate.cjs`, `cambio-stile.cjs`).
- Comandi: `CLAUDE.md` alla radice, sezione «Comandi».
- Residui da pulire: `app/`, `template/` (nel grafo ci sono anche loro).
- Grafo: `graphify explain "collaudo.cjs"`, `graphify explain "lib.cjs"`.

## Ticket e fonti

- [Collaudo finale](../../piani%20di%20implementazione/funzionalita/collaudo-finale.md) (tabella non aggiornata)
- [Prova delle funzioni](../../piani%20di%20implementazione/funzionalita/prova-funzioni.md)
- Cartella `piani di implementazione/funzionalita/prova/`
- [PROJECT](../../PROJECT.md), sezione «Verificato»; [CLAUDE](../../CLAUDE.md), sezione «Comandi»;
  [CHANGELOG](../../CHANGELOG.md)
- Resoconti con le prove vere:
  [invito e collegamento](../../piani%20di%20implementazione/funzionalita/invito-e-collegamento.md),
  [chat](../../piani%20di%20implementazione/funzionalita/chat-prima-versione.md),
  [rete](../../piani%20di%20implementazione/funzionalita/rete-resoconto.md),
  [richieste del 30/11](../../piani%20di%20implementazione/funzionalita/richieste-utente-30-novembre.md)
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voce «25 novembre 2026 — Unione 2»

Aree collegate: [[Area 04 - Codici etichette NFC e scanner]], [[Area 05 - Foto]],
[[Area 06 - Import export e backup]], [[Area 11 - Chat]], [[Area 15 - Rete e telefoni]],
[[Area 16 - Accesso cloud e primo avvio]], [[Area 26 - Interfaccia]]
