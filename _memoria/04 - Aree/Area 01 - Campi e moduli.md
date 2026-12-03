---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 01 - Campi e moduli"
stato: "In uso, con difetti noti; editor del campo e funzioni dei campi ancora da fare (consegne 2 e 3)"
fonti_lette: "2026-12-03"
---
# Area 01 - Campi e moduli

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 1 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Chi usa l'app crea i suoi campi (testo, numero, prezzo, data, scelta, Sì/No, foto, documento, codice) e decide come
si compilano e come si vedono. Con il Layout Builder compone il modulo di Aggiungi: quali campi, in che ordine, quanto
grandi, in quali sezioni. Un «modello» è un modulo intero già pronto. Modifica e Scheda seguono il modulo.

## Aggiornamento del 3 dicembre, pomeriggio (`claude/admiring-murdock-622b10`)

- Editor del campo in ordine fisso (Nome sempre in cima → Che cosa contiene → Come si compila → Tipo di controllo → Funzioni → Anteprima), esempio del nome secondo il tipo: *fatto*, provato sul web e sul Poco (APK `23a34e1`, 3/12 13:25).
- Anteprima del campo Foto: sul Poco con l'APK `06f41ac` la foto scelta compariva (difetto **non riprodotto**). Aggiunti Fotocamera, permesso ed errori detti (`pickPhotos`); sul Poco con `23a34e1` l'anteprima mostra Galleria e Fotocamera.
- Due «Altezza»: *fatto* (`hideBaseTwins`, l'Altezza Base si legge nascosta finché il costruttore non salva una scelta).
- Tipo di pelle (ticket 21): i campi collegati salvano già l'id dal 23/11; il nome del prodotto resta un campo dell'utente. Aperto: Posizioni e Categorie collegate salvano il nome.

## Fatto e verificato

**Provato sul telefono** (30/11; la fonte dice solo «sul telefono», il modello non è scritto; nessun dato salvato):
- Layout Builder come anteprima: tocco → barra delle grandezze, tenere premuto e trascinare — consegna 1 (`e3a0982`).
- Modelli nel Layout Builder (Borse e ritorno a Pellicce); «+ Campo › Crea un campo nuovo» — 1b, 1c (`b754d10`,
  `ada688e`). Grandezza per ogni voce, 2/3, Scaffale voce del modulo, «Obbligatorio» — 1d, 1e (`141915e`, `d8e9bd0`).
- Posizione, Categoria, Scaffale e Tipo di pelle sempre insieme; Magazzino fuori dal modulo — 1g (`0ab7b12`).
- Modifica col modulo del salvataggio: con «Camicia» attivo, un prodotto di prima mostra il modulo Pellicce — 1h
  (`174d7e2`).
- Non provati sul telefono (solo test): «Camicia» della 1g, prodotto nuovo con `form`, Modifica con altro modello attivo.

**Provato solo sul computer** (app web, script in `funzionalita/prova/`):
- C07 e C08 (22/11): un campo nuovo entra nel modulo; Modifica mostra anche i campi vuoti. C2 (23/11): «Tipo di
  pelle» si gestisce solo da Campi, con valori a id stabili.
- VAL (23/11): valori corretti (id stabili, numeri con la virgola, contatore, obbligatori) e `FieldInput` unico; 8 scenari.
- EDC (24/11): editor in tre domande, aspetti delle scelte (binario, tendina, ruota), Sì/No, valore predefinito, colore
  e icona dei valori, «Mostra nella card»; 16 scenari. Non provati sul telefono: ruota, tendina, tastiera (CF-T9).

**Solo test automatici** (`__tests__/`): `layoutDrag`, `productForm`, `fieldValues`, `fieldEditor`, `forms`, `templates`.

**Senza una prova scritta**: il lavoro del 25-27/11 (scheda «Modulo», moduli per categoria, modelli modificabili, su
`main` dal 27/11 con `da8512d`; Layout Builder a righe e campo codice QR o a barre, `71f84de`). `CRONOLOGIA.md` non ha
una voce per questo lavoro. L'utente ha provato l'APK `0eec5b1` e il 30/11 ha chiesto le tre consegne.

## Che cosa manca

- **Editor del campo (consegna 2).** *Non iniziato*: ordine fisso, controlli con un disegnino, tipi «Colore» e
  «Calcolo», Sì/No spiegato, prova di ogni tipo. *Fatto in parte*: «Codice» come tipo a sé (oggi è dentro Testo
  breve); numero e prezzo con più controlli (ci sono contatore e rotella).
- **Funzioni dei campi (consegna 3).** *Non iniziato*: foto e documenti nello stesso campo; documento salvato davvero
  con anteprima nella Scheda; Data con promemoria (NOT2). *Stato da verificare*: campo Codice (nuovo, mai ripetuto).
- **Campi per categoria (ticket 25, MCAT).** *Fatto in parte*: le regole esistono, nessuna schermata le usa; anche gli
  obbligatori per categoria o modello. *Non iniziato*: «Usare sempre questo modello per questa categoria?» (ticket 31).
- **Modulo (ticket 24).** *Stato da verificare*: parti date per fatte il 25/11 ma non presenti su `main` («Essenziale»,
  barra «Manca: …»). *Non iniziato*: parti rimandate. *Fatto in parte*: quantità e unità nel Layout Builder (1g).
- **Modelli.** *Stato da verificare*: modelli per ogni spazio e passati agli altri telefoni (NET1); schermata «Modelli
  di settore» che si apre solo da un indirizzo. *Non iniziato*: modelli esportati come file.
- **Scheda.** *Stato da verificare*: ordina i campi col modulo attivo, non con quello salvato col prodotto (1h).
- **Altro**, *Non iniziato*: campi nel testo di «Condividi prodotto»; «Imposta campo» delle automazioni (FLU2);
  colore dei valori del Tipo di pelle nell'editor.

## Difetti noti

1. **Editor: «i pezzi si scambiano di posto»** (urgente, scelto dall'utente). *Che cosa si sa*: è il racconto
   dell'utente del 30/11 dopo l'APK `0eec5b1`: ciò che è in basso va in alto e viceversa. Rimedio deciso: ordine fisso
   Nome → Che cos'è → Controllo → Funzioni → Anteprima (consegna 2, *Non iniziato*). *Da riprodurre*: con quali tipi
   di campo e in quali passaggi succede; la causa non è scritta in nessuna fonte.
2. **Anteprima del campo Foto nell'editor: non funziona** (urgente; consegna 3). *Che cosa si sa*: una sola pista,
   «apre il selettore dentro un Modal», ed è un'ipotesi. Non è il difetto di Galleria e Fotocamera in Aggiungi e
   Modifica, chiuso con la 1h. *Da riprodurre*: sul telefono, dall'editor del campo, leggendo il log.
3. **Esempi sbagliati per tipo**: nel campo Foto il nome propone «Taglia pantalone, PDF manuale» (consegna 2).
4. **Campi collegati al Tipo di pelle**: salvano il nome, non il codice interno (per il ticket 23 corretto da VAL).
5. **Altri**: la ruota a tutta larghezza cambia valore mentre si scorre la pagina (visto sul web, mai provato sui
   telefoni); due campi «Altezza» per chi aveva già il modello Arredamento (dalle decisioni di S2).

## Decisioni prese

**Dell'utente**
- 23/11: «Tipo di pelle» solo nei campi; un posto solo, Impostazioni › Campi con «Campi» e «Modulo»; i «selettori»
  sono i Modelli di settore; ogni categoria ha i suoi campi.
- 24/11: modelli modificabili e creabili, pulsante «Modello» in Aggiungi. 27/11: campi e Layout Builder «non sono
  come li ha chiesti»; si fanno per primi.
- 30/11: le tre consegne. «31/11» (data scritta così nella fonte): Modifica mostra il modulo del salvataggio.

**Scelte dell'agente, mai riviste dall'utente** (vedi [[Syncro Flow - Decisioni da rivedere]])
- EDC: icone e colori sempre nella Scheda; nella card solo con «Mostra nella card», al massimo 2 campi.
- VAL: nel contatore il minimo è il valore iniziale e si salva; i campi collegati a Posizioni e Categorie salvano
  ancora il nome.
- Nel file mancano le righe di MOD, MCAT, MSET (25/11) e del Layout Builder (27-30/11).

## Domande aperte per l'utente

- D1 — I campi cambiano da soli secondo la categoria, o basta il «Modello» scelto a mano? (ticket 25)
- D8 — Modelli del modulo esportati come file: sì o no? (ticket 31)

## Codice e grafo

- Schermate: `src/screens/settings/FieldsTabsScreen.tsx`, `FieldsScreen.tsx` (editor del campo), `ModuleTab.tsx`
  (Layout Builder), `SectorTemplatesScreen.tsx`; `src/screens/tabs/AddScreen.tsx`, `src/screens/product/EditScreen.tsx`.
- Contesti e componenti: `contexts/CustomFieldsContext.tsx`, `contexts/LayoutContext.tsx`;
  `components/LayoutCanvas.tsx`, `FieldInput.tsx`, `ProductFormField.tsx`, `ModelPickerSheet.tsx`.
- Logica: `utils/fieldValues.ts`, `layoutOrder.ts`, `forms.ts`, `productForm.ts`, `formModelStore.ts`, `userTemplates.ts`.
- Osservato il 3/12: `formFor` e `byCategory` compaiono solo in `utils/` e nei test, in nessuna schermata.
- Grafo: `graphify explain "fieldValues.ts"`; `graphify path "ModuleTab.tsx" "LayoutCanvas.tsx"`.

## Ticket e fonti

- [Ticket 21](../../piani%20di%20implementazione/funzionalita/issues/21-tipo-di-pelle-nei-campi.md)
- [Ticket 23](../../piani%20di%20implementazione/funzionalita/issues/23-campi-personalizzati.md)
- [Ticket 24](../../piani%20di%20implementazione/funzionalita/issues/24-modulo.md)
- [Ticket 25](../../piani%20di%20implementazione/funzionalita/issues/25-campi-per-categoria.md)
- [Ticket 31](../../piani%20di%20implementazione/funzionalita/issues/31-modelli-di-settore.md)
- [Richieste del 27/11](../../piani%20di%20implementazione/funzionalita/richieste-utente-27-novembre.md)
- [Richieste del 30/11](../../piani%20di%20implementazione/funzionalita/richieste-utente-30-novembre.md) (consegne, prove)
- [map-3](../../piani%20di%20implementazione/funzionalita/map-3.md), fette C2, VAL, EDC, MOD, MCAT, MSET
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voci «EDC», «VAL», «C2», «C07», «C08» ·
  [CHANGELOG](../../CHANGELOG.md), 27/11 e 30/11

Aree collegate: [[Area 02 - Inventario e magazzino]], [[Area 03 - Scaffali]], [[Area 05 - Foto]],
[[Area 06 - Import export e backup]], [[Area 07 - Automazioni]], [[Area 18 - Notifiche suoni e permessi]]
