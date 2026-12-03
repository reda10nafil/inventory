---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 04 - Codici etichette NFC e scanner"
stato: "In uso, con difetti noti; codici SKU, BIN/LOC ed EAN non iniziati"
fonti_lette: "2026-12-03"
---
# Area 04 - Codici etichette NFC e scanner

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 4 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Ogni cosa del magazzino (prodotto, posizione, scaffale, categoria) ha un codice. L'app lo mostra come QR o codice a
barre, lo stampa su un'etichetta e lo può scrivere su un tag NFC. Lo Scanner legge il codice con la fotocamera, con
l'NFC o scritto a mano, e apre la cosa giusta. Gli stessi lettori servono dentro le automazioni e nei campi «Codice».

## Fatto e verificato

**Provato sui telefoni**

- Tag ad app chiusa, 3/12 sera, Poco X3 Pro, tag vero (APK `92ac82f`, branch `claude/registro-e-tag-nfc-c13a6e`):
  app chiusa, chiusa dalle recenti, in secondo piano → si apre la cosa del tag; app davanti → ignorato. Il tag passa
  da `NfcTagActivity` (ponte invisibile). Contro la schermata bianca dopo la chiusura dalle recenti c'è `FrameKick`,
  non ancora visto in azione su un blocco vero. Il registro attività (`SyncroLog`) scrive ogni passo. Fonte:
  `CRONOLOGIA.md`, 3/12 sera (2).

- NFC, 26/11, telefono Samsung: scrivere e sostituire un tag funzionava; la lettura dallo Scanner no, ed è stata
  corretta lo stesso giorno. Con la fotocamera accesa il Samsung spegne l'NFC: per questo lo Scanner ha due modi
  separati, Fotocamera e NFC. Fonte: solo i messaggi dei commit `03a8f35`, `e87a5a6`, `8dddc34` (in `CRONOLOGIA.md`
  mancano le voci del 26-29/11).
- Scanner, 30/11 (APK `fdf6367`), telefono dell'utente, modello non scritto nella fonte: due pulsanti Fotocamera | NFC
  in Home e in Spostamento rapido › Scansiona Posizione, con l'NFC in ascolto; un QR e un Code 128 di prodotti aperti
  subito; un EAN-13 non in inventario dà subito l'avviso. Fonte: richieste del 30/11, «Scanner, 30/11».
- NFC sul Poco X3 Pro, 3/12 sera (APK delle 17:25, logcat): con «Zittisci Android» spento MIUI prendeva i tag su
  ogni pagina («Completa l'azione con») e subito dopo ogni lettura dello Scanner, mandando l'app in secondo piano.
  Acceso: Home, Aggiungi, Scanner NFC e Scanner Fotocamera giusti, ogni tag all'app e mai a MIUI. Il codice NFC è lo
  stesso del Samsung, dove l'interruttore è acceso. Da `19f3f90` parte acceso di serie. Fonte: `CRONOLOGIA.md`, 3/12 sera.
- Scanner sul Poco X3 Pro, 2/12: i pulsanti in fondo stanno sopra i tasti di navigazione (solo l'aspetto). Fonte:
  `invito-e-collegamento.md`, «Correzioni del 2 dicembre».

**Provato solo sul computer (app web)**

- Lettore unico dei codici (COD, 23/11): link GS1 vecchi, SKU in minuscolo, codici di posizioni, scaffali e categorie,
  «Scrivi il codice» in ogni lettore, prodotto nel cestino rifiutato, codici doppi rifiutati. Prova
  `cod-lettore.cjs` (11 scenari), collaudo CF-E1, CF-E2, CF-E3.
- Etichette fatte in locale e finestra «Codice ed etichetta» (ETI, 24/11): QR e Code 128 senza servizi esterni, tre
  formati, etichette in serie, PDF «Syncro Flow». Prova `eti-etichette.cjs` (10 scenari), CF-E4, CF-D1-ETI.
- NFC «reso ovvio» (N1, 24/11): sul web si prova solo che le righe NFC sono spente e che le preferenze restano.
  Prova `n1-nfc.cjs` (6 scenari), CF-E6.
- Pulsante QR dei campi che apre il lettore vero (C11, 22/11, lettura simulata); dominio GS1 che resta dopo una
  ricarica (C13, 22/11); Carico e Scarico dall'Azione rapida dopo una lettura (M09, ticket 08, 22/11, `m09-azione.cjs`).

**Solo test automatici**: jest su `codes`, `gs1Keep`, `code128`, `labelHtml`, `suggestCode`, `nfcTag`, `nfcCore`
(driver finto che imita la libreria NFC).

## Che cosa manca

- **Codici chiesti il 27/11** — *Non iniziato* (ticket 22): «SKU» scritto sui prodotti ovunque; codice degli scaffali
  in forma BIN/LOC (es. `A-01-03`); campo EAN/GTIN con cifra di controllo, stampato come EAN-13.
- **Schermata «Codici ed etichette»** (fetta GS1) — *Non iniziato*: anteprima, «Stampa una prova», link GS1 solo da
  «Avanzate».
- **NFC in più** — *Non iniziato*: «Leggi più tag» in serie (N2, ticket 16-18); «Pulisci un tag» e tag mai formattati;
  «Collega un tag» ai prodotti (oggi solo ai posti); Ripristina in Scanner e NFC; libreria NFC versione 4 (NG20).
- **NFC sul telefono** — *Fatto in parte* (CF-T2, CF-T3): scrittura e lettura provate; non provati «Collega un tag»,
  il silenziatore con Wallet, lo scaffale col tag come destinazione.
- **Scanner sul telefono** — *Fatto in parte* (CF-T2): provati QR, Code 128 ed EAN; mancano la raffica con un solo
  «scansionato», il lettore a pistola, «Codice usato da più cose» con 3 risultati.
- **Etichette**: misure provvisorie finché non si sa la stampante — *Fatto in parte* (ETI); stampa vera, PDF e
  condivisione sul telefono, anche senza internet — *Fatto ma mai provato sui telefoni* (CF-T4).
- **Fotocamera che può restare accesa** sotto un'automazione aperta dal QR — *Stato da verificare*.

## Difetti noti

- Tag ad app chiusa dopo la chiusura dalle recenti (Poco, MIUI): a volte Android non manda frame e la schermata resta
  bianca finché l'app non va in pausa. `FrameKick` (3/12) dovrebbe sbloccarla da solo: non ancora provato su un blocco vero.
- Un tag riscritto su un altro telefono può aprire la cosa di prima se il cambio del team non è ancora arrivato
  (il collegamento per UID vince sul testo). Visto sul Poco il 3/12 alle 21:05.

- Il seriale GS1 può ripetersi dopo un'eliminazione definitiva; l'anteprima GS1 mostra un lotto che il link non avrà
  (prova del 22/11).
- A fine lettura, col silenziatore spento, Android riapre il tag: sul Poco MIUI apre «Completa l'azione con» e
  l'app va in secondo piano (limite, ticket 17 e 18). Dal 3/12 (`19f3f90`) il silenziatore parte acceso; resta
  solo per chi lo spegne apposta. Provato sul Poco il 3/12: app di prima con lo spento salvato → finestra MIUI; app
  corretta, senza toccare niente → silenziatore acceso da solo, nessuna finestra. Interruttore anche in Permessi (`89dbee4`).
- «Importa da galleria» dello Scanner manda la foto a un servizio esterno (`api.qrserver.com`); lo Scanner web scarica
  un pezzo da internet (riservatezza, ticket 22).
- Nelle automazioni l'avviso di un codice sconosciuto si ripete finché resta inquadrato: vedi [[Area 07 - Automazioni]].

**«Codici sbagliati ed EAN» (urgente per l'utente).** Nelle fonti non c'è una voce con questo nome. Il 27/11
(punto D, riassunto dell'orchestratore) l'utente ha detto: sui prodotti deve esserci scritto SKU; agli scaffali manca
il codice BIN/LOC e «i codici di adesso sono sbagliati»; l'EAN non c'è. I candidati, ognuno col suo stato:

1. Codice degli scaffali non in forma BIN/LOC — *Non iniziato*. È la frase più vicina a «codici sbagliati».
2. Campo EAN/GTIN con cifra di controllo — *Non iniziato*. Lo Scanner però legge già gli EAN-13 (30/11).
3. «SKU» scritto sui prodotti in tutte le schermate — *Non iniziato*.
4. Seriale GS1 che può ripetersi (NG03) — *Difetto noto*. Nel ticket 22 c'è anche il GTIN uguale allo SKU e non
   controllato (NG05): si corregge nella fetta GS1, *Non iniziato*.
5. Codici `LOG-anno-N` uguali se due telefoni scollegati creano un prodotto insieme — *Difetto noto* (NET1), in
   [[Area 15 - Rete e telefoni]].
6. Campo Codice: «un codice nuovo che non ripete quelli già usati» — *Stato da verificare*, in
   [[Area 01 - Campi e moduli]].
7. Domanda D3 mai risposta: codici EAN ufficiali o interni.

Quale di questi intende l'utente va chiesto a lui: questa nota non sceglie.

**Risposta dell'utente del 3/12**: «usa quelli standard» dei WMS. Piano nel ticket 57 di `funzionalita/map-7-urgenti.md`: SKU `ART-00001`, ubicazione BIN `A-01-03-02` (zona-corsia-scaffale-livello), magazzino `MAG-01`, categoria `CAT-001`, EAN-13 con cifra di controllo; formati modificabili; un codice già stampato si registra a mano o con lo Scanner («Registra questo codice»); i codici già dati non cambiano.


## Decisioni prese

**Dell'utente**

- 22/11: l'NFC legge solo su richiesta, mai un ascolto continuo; «Scanner & NFC» deve scegliere davvero (ticket 16).
- 23/11: QR e tag servono «solo all'app» e portano il codice, non il link; il link GS1 resta una scelta sotto
  «Avanzate»; ogni scaffale si registra con QR o NFC (ticket 22).
- 24/11: l'NFC deve essere ovvio, senza codici da scrivere. 25/11: sul web le righe NFC si vedono spente.
- 27/11: SKU, BIN/LOC ed EAN, dopo campi e Layout Builder. 30/11: Fotocamera e NFC separati nello Scanner.

Da notare: dal 26/11, dopo la prova dell'utente, lo Scanner aperto ascolta l'NFC da solo (commit `e87a5a6`). Con la
risposta del 22/11 non coincide del tutto: da chiarire con lui.

**Scelte dell'agente, mai riviste dall'utente** (altre in [[Syncro Flow - Decisioni da rivedere]])

- Le scelte NFC: scrittura in un tocco, pausa e minuto della serie (D10). Il silenziatore spento in partenza è
  superato il 3/12: acceso di serie per la regola dell'utente, e lo spento salvato prima torna acceso (riga del 3/12).
- Il link GS1 salvato non si riscrive mai, nemmeno se cambia lo SKU (COD).
- Ordine del lettore unico: prima i prodotti, poi i posti; con più cose uguali chiede quale (COD).
- Misure delle etichette segnaposto: A4 3 × 8 da 70 × 37 mm, rotolo 62 × 29 mm, singola 100 × 60 mm (ETI).
- Niente «Collega un tag» per i prodotti; il codice di posizioni e categorie nasce da solo (`LOC-…`, `LIB-…`).
- Carico e Scarico stanno nell'Azione rapida, non in una schermata nuova (ticket 08).

## Domande aperte per l'utente

- D3 — Codici EAN: ufficiali GS1 o interni?
- D4 — Stampante delle etichette: quale, e con che misure?
- D10 — NFC: vanno bene le quattro scelte prese?
- D21 — Lettura dei QR dalle foto con un servizio esterno: va bene o solo sul telefono?

## Codice e grafo

- Schermate: `src/screens/ScannerScreen.tsx`, `src/screens/ScannerActionScreen.tsx` (Azione rapida),
  `src/screens/settings/HardwareScreen.tsx` (Scanner e NFC), `src/screens/settings/Gs1ConfigScreen.tsx`.
- Componenti: `components/BarcodeScanner.tsx`, `components/CodeSheet.tsx`, `components/NfcSheet.tsx`,
  `components/Barcode.tsx`.
- Contesti e hook: `contexts/GS1ConfigContext.tsx`, `contexts/HardwareConfigContext.tsx`, `hooks/useCodeReader.ts`,
  `hooks/useNfcListen.ts`, `hooks/useTagLinks.ts`, `hooks/useTagOffer.tsx`, `hooks/useLabelFormat.ts`.
- Logica: `utils/codes.ts`, `utils/code128.ts`, `utils/gs1.ts`, `utils/labelHtml.ts`, `utils/productPdf.ts`,
  `utils/barcodeDecoder.ts`, `utils/nfcTag.ts`, `utils/nfcCore.ts`, `utils/nfcService.ts` (e `.web.ts`),
  `src/lib/print.ts`.
- Grafo: `graphify explain "codes.ts"`, `graphify path "ScannerScreen.tsx" "resolveCode()"`,
  `graphify affected "resolveCode()" --depth 1`.

## Ticket e fonti

- Ticket [08](../../piani%20di%20implementazione/funzionalita/issues/08-codice-a-barre.md),
  [16](../../piani%20di%20implementazione/funzionalita/issues/16-nfc-quando-si-ascolta.md),
  [17](../../piani%20di%20implementazione/funzionalita/issues/17-nfc-pause-e-ritardi.md),
  [18](../../piani%20di%20implementazione/funzionalita/issues/18-nfc-alla-lettura.md),
  [22](../../piani%20di%20implementazione/funzionalita/issues/22-codici-qr-etichette-nfc.md)
- [map-2](../../piani%20di%20implementazione/funzionalita/map-2.md),
  [map-3](../../piani%20di%20implementazione/funzionalita/map-3.md),
  [ricerca N0](../../piani%20di%20implementazione/funzionalita/ricerche/N0-nfc.md)
- Richieste dell'utente: [27/11](../../piani%20di%20implementazione/funzionalita/richieste-utente-27-novembre.md),
  [30/11](../../piani%20di%20implementazione/funzionalita/richieste-utente-30-novembre.md)
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voci COD (23/11), ETI e N1 (24/11), Unione 2
  (25/11), C11, C13 e M09 (22/11)
- [Collaudo](../../piani%20di%20implementazione/funzionalita/collaudo-finale.md), passi CF-E e CF-T2, T3, T4

Aree collegate: [[Area 01 - Campi e moduli]], [[Area 03 - Scaffali]], [[Area 07 - Automazioni]],
[[Area 15 - Rete e telefoni]], [[Area 21 - Blocchi futuri]], [[Area 27 - Prove collaudo e pulizia]]
