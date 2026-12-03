---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 03 - Scaffali"
stato: "Fatto; blocco della capienza mai provato sui telefoni; restano controlli e automazioni"
fonti_lette: "2026-12-03"
---
# Area 03 - Scaffali

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 3 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Uno scaffale è un posto dentro una posizione (negozio, magazzino). Può essere generico o di una categoria, ha un
codice e un tag. Si configura come **ripiano** (misure, peso massimo, pezzi massimi) o come **barra appendiabiti**
(grucce massime, altezza libera). L'app mostra quanto è pieno con colore e percentuale, dice quanti prodotti ci
entrano ancora, avvisa dall'80% e ferma il carico quando il prodotto non entra, proponendo un altro scaffale.

## Fatto e verificato

**Provato sul telefono** (30/11; la fonte dice solo «sul telefono», il modello non è scritto):
- Aggiungi: lo Scaffale si vede sempre; con Magazzino + Pellicce mostra «Nessuno · Rex · Pellicce» a scorrimento
  (consegna 1f, `e7a2e59`).
- Aggiungi: pillole col riempimento, «Rex · Pellicce · 20%» (consegna 1g, `0ab7b12`). L'avviso oltre il limite («Non
  entra in Rex: …») **non** è stato provato sul telefono: è coperto solo dai test.
- Scaffale come voce del modulo, a 1/2 accanto a Categoria (consegne 1d e 1e); vedi [[Area 01 - Campi e moduli]].
- Scheda: riquadro Scaffale «Rex» al 30% con la barra del riempimento (consegna 1h, `174d7e2`).

**Provato solo sul computer** (app web, uno script per fetta in `funzionalita/prova/`):
- S1a (23/11): anagrafica in Impostazioni › Scaffali, scaffale nei pezzi unici, codice letto dallo Scanner; 7 scenari.
- S1b (24/11): giacenza degli articoli a quantità sugli scaffali, Movimenta con lo scaffale di partenza e di
  destinazione, Scheda per scaffale; 8 scenari.
- S2 (24/11): tipo e misure, riempimento a colori (verde, blu, rosso), «quanti ne entrano», Altezza del prodotto;
  8 scenari.
- S3 (24/11): avviso e blocco con la proposta in Aggiungi, Modifica, Movimenta, Azione rapida, Spostamento rapido ed
  esecuzione delle automazioni; solo l'informazione «oltre il limite» in Conta, Audit e import; scaffale come
  destinazione; capienza delle posizioni in pezzi; 12 scenari.

**Solo test automatici**: `shelves.test.ts`, `loadCheck.test.ts`, `stockKeyForm.test.ts`.

**Rete del team** (2/12): gli scaffali sono tra le cose che passano tra i telefoni, secondo il resoconto. Una prova
fatta apposta sugli scaffali non è scritta. Vedi [[Area 15 - Rete e telefoni]].

## Che cosa manca

- **Controlli della capienza.** *Non iniziato*: ricontrollo quando cambiano misure o peso di un prodotto già sullo
  scaffale (ticket 15); capienza nella chat e nel trasferimento con quantità delle automazioni (ticket 15, FLU1).
- **Automazioni.** *Non iniziato*: scaffale pieno → l'automazione sceglie da sola un altro scaffale (richiesta del
  30/11, PASSI+). Scaffali in Conta e Audit: [[Area 07 - Automazioni]] (CON).
- **Prova sui telefoni.** *Fatto ma mai provato sui telefoni*: il blocco della capienza (scaffale pieno, proposta di un
  altro). L'elenco dice che l'avviso in Aggiungi è stato provato; la fonte del 30/11 dice di no (vedi sopra).
- **Dati.** *Non iniziato*: prodotti di esempio senza altezza (ticket 14), quindi per loro il volume non conta; che
  cosa succede ai prodotti nel cestino di uno scaffale non è deciso dall'utente (ticket 13; oggi vale la scelta
  dell'agente qui sotto).
- **Cloud.** *Stato da verificare*: scaffali nel cloud dell'account (sezione 2 dell'elenco, L2).
- Il codice degli scaffali in forma BIN/LOC (richiesta del 27/11) è in [[Area 04 - Codici etichette NFC e scanner]].

## Difetti noti

- **Altezza nel PDF della Scheda e nel testo condiviso**: manca (ci sono lunghezza, larghezza e peso). *Difetto noto*
  (ticket 14; in S2 scritta come «non fatta»).
- **Piccoli rischi annotati** (*Difetto noto*, basso; ticket 13): uno scaffale sconosciuto a questo telefono si vede
  in modo diverso nel report («scaffale sconosciuto») e nella Scheda; un backup CSV reimportato in uno spazio senza
  quegli scaffali salta le righe.

## Decisioni prese

**Dell'utente**
- 22/11 sera (ticket 13-15): la posizione resta il luogo; gli scaffali sono un'entità a sé con la loro schermata;
  alla creazione si scelgono posizione, generico o categoria, codice e tag; nel prodotto lo scaffale è facoltativo.
  Capienza in pezzi, peso e volume, ognuna facoltativa; il riempimento è la più alta delle tre; colore e percentuale.
- 23/11: soglie confermate (verde fino al 50%, blu fino all'80%, rosso oltre); **blocco** quando il prodotto non
  entra, con la proposta di uno scaffale adatto, senza «Metti comunque» («Sì, così»). Controllo del singolo prodotto,
  carrello delle grucce, peso massimo configurabile.
- 24/11: misure, peso massimo o pezzi massimi per capire «che scatole ci stanno e quante».
- 30/11 e «31/11» (data scritta così nella fonte): Scaffale accanto a Posizione e Categoria in Aggiungi; riquadro
  nella Scheda; scaffale pieno → un altro scaffale scelto dall'automazione (ancora da fare).

**Scelte dell'agente, mai riviste dall'utente** (vedi [[Syncro Flow - Decisioni da rivedere]])
- S1b: la giacenza su uno scaffale si salva con la chiave `posizione/idScaffale`.
- S2: la barra appendiabiti si misura in grucce, non in centimetri.
- S3: Conta, Audit «Sposta qui» e import non bloccano, danno solo l'informazione «oltre il limite».
- S1a: la posizione di uno scaffale non cambia dopo la creazione; uno scaffale con prodotti non si elimina, contando
  anche i venduti e quelli nel cestino.
- S3: un articolo in kg o metri conta un pezzo; in Modifica il controllo scatta solo cambiando scaffale o posizione.
- S1a: gli scaffali stanno solo sul dispositivo, fuori dalla copia cloud dell'inventario.

## Domande aperte per l'utente

- D9 — La barra appendiabiti in grucce va bene? Conta, Audit e import devono solo avvisare quando lo scaffale è
  pieno? Che cosa succede ai prodotti nel cestino di uno scaffale? (ticket 13-15)

## Codice e grafo

- Contesto: `contexts/ShelvesContext.tsx`. Schermata: `src/screens/settings/ShelvesScreen.tsx`.
- Logica: `utils/shelves.ts` (`fitsShelf`, `shelfLoad`, `fillLevel`, `fitCount`, `checkShelfLoad`, `checkLoadAt`);
  chiavi della giacenza in `utils/stock.ts`; `hooks/useLoadCheck.ts`, `hooks/usePlaceLabel.ts`.
- Componenti: `components/ShelfPicker.tsx`, `ShelfFill.tsx`, `ShelfSpace.tsx`, `LoadNotice.tsx` (avviso),
  `LoadBlockSheet.tsx` (blocco), `CategorySelect.tsx`, `MovementSheet.tsx`.
- Grafo: `graphify explain "shelves.ts"`; `graphify affected "checkShelfLoad()" --depth 1`;
  `graphify affected "useShelves()" --depth 1` (chi legge gli scaffali).

## Ticket e fonti

- [Ticket 13](../../piani%20di%20implementazione/funzionalita/issues/13-scaffale.md) ·
  [14](../../piani%20di%20implementazione/funzionalita/issues/14-scaffale-capacita.md) ·
  [15](../../piani%20di%20implementazione/funzionalita/issues/15-scaffale-riempimento.md)
- [map-2](../../piani%20di%20implementazione/funzionalita/map-2.md), fette S1a, S1b, S2, S3
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voci «S1a» (23/11), «S1b», «S2», «S3» (24/11)
- [Richieste del 30/11](../../piani%20di%20implementazione/funzionalita/richieste-utente-30-novembre.md), consegne
  1d-1h
- [rete-resoconto](../../piani%20di%20implementazione/funzionalita/rete-resoconto.md), «Cosa passa»

Aree collegate: [[Area 01 - Campi e moduli]], [[Area 02 - Inventario e magazzino]],
[[Area 04 - Codici etichette NFC e scanner]], [[Area 07 - Automazioni]], [[Area 09 - Navigatore del magazzino]],
[[Area 15 - Rete e telefoni]]
