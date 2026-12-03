---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 26 - Interfaccia"
stato: "Fatto in parte: 5 stili, icone, tasto Indietro e finestra comune ci sono; riordino delle schermate quasi tutto da fare"
fonti_lette: "2026-12-03"
---
# Area 26 - Interfaccia

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 26 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

È l'aspetto dell'app e il modo di muoversi tra le schermate. L'utente sceglie uno di 5 stili in Impostazioni ›
Aspetto: Attuale rifinito (predefinito), Babilonia Vetro, Ishtar Lab, Ardesia e rame, Minimal. Qui stanno anche le
icone, la barra in basso, il tasto Indietro, i pezzi comuni (finestra dal basso, binario delle scelte) e il riordino
delle schermate e delle parole (piano UX1).

## Fatto e verificato

- **Avvisi moderni (ticket 34, 3/12 sera, ramo `claude/adoring-dijkstra-345d95`, non su `main`)**: Alert nativi sostituiti da toast (sonner-native), finestre dal basso (@gorhom/bottom-sheet 5) e pulsanti a molla (pressto), con `utils/feedback.ts`; errori dei moduli in linea (`InlineNotice`). Provati sul web e sul Poco (conferma e toast); non provati sul telefono: «Annulla» nei toast, scelte multiple, scanner con codice sconosciuto. Dettaglio in CRONOLOGIA (3/12 sera).

**Provato sui telefoni** (2/12, `invito-e-collegamento.md`, «Correzioni del 2 dicembre»)

- S25 Ultra e Poco X3 Pro: Home con l'intestazione su una riga, filtri in cima, barra in basso sospesa e
  semitrasparente, la lista le passa sotto.
- Poco: nello Scanner i pulsanti in fondo stanno sopra i tasti di navigazione. S25 e Poco: nella chat la casella
  sta sopra la tastiera.

**Provato solo sul computer (app web)**

- I 5 stili (UI/UX L0-L9, 22/11): 31 schermate × 5 stili senza errori, il carattere dello stile su ogni testo, cambio
  di stile dal selettore con riavvio (6 prove su 6). Corretti i difetti scelti nel ticket 09 dei piani ui-ux (L7).
- Tasto Indietro (C2 e IND, 23/11): freccia dopo una ricarica, X nello Scanner, Conta che torna di un passo e chiede
  prima di uscire, «Prodotto non trovato» con «Torna all'inventario». Prove `c2-indietro.cjs`, `ind-indietro.cjs`
  (10 scenari), collaudo CF-A2 e CF-A3.
- Pezzi comuni (UX1-0, 24/11): binario a tutta riga in Aggiungi, finestra dal basso unica (`Sheet`), binario comune
  (`ChoiceRail`), bordo di Minimal. Prova `ux10-scelte.cjs` (8 scenari), foglio `stili-ux10.jpg`.
- Home e barra in basso dopo le correzioni del 2/12, negli stili Babilonia e Attuale.

**Solo test automatici**: `choiceRail.test.ts`, `countBack.test.ts`, `linking.test.ts`.

## Che cosa manca

- **Riordino delle schermate** (UX1-1…8, ticket 34): Impostazioni in 6 gruppi — *Non iniziato*; Home con «Da
  controllare» — *Fatto in parte* (card tolte, Scanner in Home); Automazioni e Azione rapida — *Stato da
  verificare*; Posizioni con l'elenco prima e il modulo in una finestra, via «ID: …» — *Fatto in parte* (Categorie
  sì); Scanner con testi e pulsanti in basso — *Stato da verificare* (rifatto il 30/11); Cronologia con una riga di
  filtri e «Periodo» — *Non iniziato*; nella Scheda le finestre del codice, del carico e dell'NFC non usano la
  finestra comune — *Fatto in parte*; parole dell'app e messaggio breve con «Annulla» — *Non iniziato*.
- **Pezzi comuni mancanti** — *Non iniziato*: righe di elenco, «vuoto» spiegato, avvisi brevi (ticket 34); «Stampa le
  etichette» nella barra in basso.
- **Stili sul telefono** — *Fatto ma mai provato sui telefoni*: vetro, caratteri, ombre, barra di stato, cambio di
  stile. *Stato da verificare*: colori mancanti nel tema (testo sopra i rossi, pulsanti spenti, angoli delle
  finestre) e peso dei caratteri nell'app Android.
- **Tasto Indietro di sistema sul telefono**, link ad app chiusa, icone senza internet — *Fatto ma mai provato sui
  telefoni* (CF-T1, sezione 27 dell'elenco).
- **Animazioni piccole** — *Non iniziato*, da definire. **Icone nuove** da rivalutare con la prossima versione di
  Expo — *Non iniziato*.
- **Segnalazioni mai chiarite** — *Stato da verificare*: «icone sparite» del 23/11, mai riprodotte; pagina «Lavori
  Syncro Flow» che dice dove si vede ogni funzione fatta (24/11); messaggio d'errore del database al primo avvio
  sul web.

## Difetti noti

- Piccoli difetti della finestra dal basso: scatto all'apertura, Indietro dopo una ricarica, conferma prima di
  chiudere (UX1-0).
- Conta sul web: ricaricare la pagina perde le quantità senza chiedere (IND).

## Decisioni prese

**Dell'utente**

- 21/11: aggiornare l'aspetto senza cambiare l'app. Inventario a griglia di 2 colonne con la foto grande; nella
  Scheda i campi restano riquadri separati; si cambiano solo le icone datate.
- 22/11: tutti e 5 gli stili nell'app, scelti in Impostazioni; barra in basso ridisegnata; sì ai ritocchi comuni,
  con la regola «il modo più giusto e corretto e semplificato».
- 23/11: il tasto Indietro è sparito e le icone sono sparite (da qui il ticket 28).
- 24/11: Tipo di pelle, Posizione e Categoria in Aggiungi tornano un binario orizzontale. Stesso giorno: l'app
  «sembra uguale a prima», le interfacce di NFC e accesso sono datate; vuole una sola app accesa e il lavoro su `main`.

**Scelte dell'agente, mai riviste dall'utente** (altre in [[Syncro Flow - Decisioni da rivedere]])

- Stile predefinito Attuale rifinito (proposta; il ticket dice «l'utente può dire altro»).
- Quali difetti correggere insieme agli stili (divisione dell'agente, su delega).
- PDF ed etichetta restano bianchi e uguali in ogni stile; su iOS niente caratteri nuovi.
- Dopo una ricarica la freccia torna alla scheda madre, non alla Home (C2); nella Conta il tasto Indietro fa un passo
  e poi chiede (IND).
- Il piano UX1 (direzione R1-R15, 6 gruppi delle Impostazioni, ordine dei pezzi) è dell'orchestratore: nelle fonti
  non c'è un sì dell'utente; dell'utente è solo il binario del 24/11.
- Le finestre «Codice ed etichetta», «Non entra in…» e «Avvicina il tag» non passano alla finestra comune (Unione 2).

## Domande aperte per l'utente

Nessuna nell'elenco del 3/12. Nei piani resta scritto «resta all'utente»: provare i 5 stili su un telefono Android
(`PASSAGGIO_UI_UX.md`, settima parte).

## Codice e grafo

- Tema: `contexts/ThemeContext.tsx`, `constants/themes/` (`index.ts`, `types.ts`, un file per stile, `fonts.ts` e
  `fonts.web.ts`), `utils/color.ts`. I file degli stili nascono da `piani di implementazione/ui-ux/temi/`
  (`token-stili.json`, `genera_temi.py`).
- Pezzi comuni: `components/ui/` (`Sheet.tsx`, `ChoiceRail.tsx`, `AppIcon.tsx`, `Text.tsx`, `BottomBar.tsx`,
  `Segmented.tsx`, `Avatar.tsx`, `Glass.tsx`, `Backdrop.tsx`, `formStyles.ts`, `surfaces.ts`), `utils/choiceRail.ts`.
- Navigazione: `src/navigation/` (`RootNavigator.tsx`, `TabsNavigator.tsx`, `TabBar.tsx`, `linking.ts`, `compat.ts`),
  `utils/countBack.ts`, `src/components/ProductNotFound.tsx`.
- Schermate: `src/screens/settings/AppearanceScreen.tsx`, `src/screens/tabs/SettingsScreen.tsx`.
- Letto nel codice il 3/12: `BottomBar.tsx` c'è; in `components/` e `src/` non ho trovato `ListRow`, `EmptyState`
  né `Toast`.
- Grafo: `graphify explain "Sheet.tsx"`, `graphify explain "ThemeContext.tsx"`.

## Ticket e fonti

- Ticket [28](../../piani%20di%20implementazione/funzionalita/issues/28-indietro-e-icone.md),
  [34](../../piani%20di%20implementazione/funzionalita/issues/34-interfaccia-comune.md)
- Piani ui-ux: [mappa](../../piani%20di%20implementazione/ui-ux/map.md) (10 ticket in `ui-ux/issues/`, tutti
  risolti), [grafo dei lavori](../../piani%20di%20implementazione/ui-ux/grafo-lavori.md),
  [audit del tema](../../piani%20di%20implementazione/ui-ux/audit-tema.md),
  [difetti trovati](../../piani%20di%20implementazione/ui-ux/difetti-trovati.md),
  [note per L6](../../piani%20di%20implementazione/ui-ux/note-l2-per-l6.md)
- [PASSAGGIO_UI_UX](../../piani%20di%20implementazione/PASSAGGIO_UI_UX.md)
- Richieste dell'utente: [23/11](../../piani%20di%20implementazione/funzionalita/richieste-utente-23-novembre.md),
  [24/11](../../piani%20di%20implementazione/funzionalita/richieste-utente-24-novembre.md),
  [24/11 b](../../piani%20di%20implementazione/funzionalita/richieste-utente-24-b-novembre.md)
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voci «UI/UX L0…L9» (22/11), IND (23/11),
  «UX1-0» (24/11)
- [Resoconto del 2/12](../../piani%20di%20implementazione/funzionalita/invito-e-collegamento.md), «Correzioni del
  2 dicembre»

Aree collegate: [[Area 01 - Campi e moduli]], [[Area 04 - Codici etichette NFC e scanner]],
[[Area 07 - Automazioni]], [[Area 17 - Cronologia]], [[Area 21 - Blocchi futuri]],
[[Area 27 - Prove collaudo e pulizia]]
