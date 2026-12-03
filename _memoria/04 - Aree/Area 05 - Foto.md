---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 05 - Foto"
stato: "Fatto in parte: galleria e foto online ci sono; mancano la copia sul telefono, lo zoom e le prove"
fonti_lette: "2026-12-03"
---
# Area 05 - Foto

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 5 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Ogni prodotto può avere fino a 10 foto, scattate o prese dalla galleria. Si scorrono, si riordinano, si sceglie la
principale, si eliminano. Dal 26/11 le foto diventano WebP e vanno online da sole, con un link pubblico che finisce
nel CSV (per un sito o un gestionale) e che un altro telefono può vedere.

## Fatto e verificato

**Provato sui telefoni**

- 30/11 (APK `174d7e2`), telefono dell'utente, modello non scritto nella fonte, senza salvare dati: in Modifica
  «Galleria» apre il selettore e la foto arriva, «Fotocamera» scatta e la foto arriva; in Aggiungi lo stesso, 2 foto
  aggiunte, «Metti come principale» porta la foto in testa, poi foto eliminate. Fonte: richieste del 30/11,
  consegna 1h.

**Provato solo sul computer (app web)**

- Galleria unica (GAL, 23/11) per Scheda, visore, Aggiungi e Modifica: miniature, frecce, puntini, tastiera, «‹ Sposta
  / Sposta ›», «Metti come principale», «Elimina» con conferma sulla foto scelta, «Foto non disponibile» per un link
  rotto. Prova `gal-galleria.cjs` (11 scenari), collaudo CF-C1 (parte GAL), CF-C3, CF-C4.
- Prodotto senza foto (C12, 22/11): niente immagine d'esempio, riquadro «Nessuna foto». Prova `c12-senza-foto.cjs`.
- Visore a tutto schermo sulla foto giusta (C13, 22/11, `a1-scheda-visore`).

**Solo test automatici**: `photos.test.ts` (spostare, principale, eliminare, percorsi cloud allineati).

**Fatto il 26/11, senza una prova scritta** (fonte: messaggi dei commit e `CHANGELOG.md`; in `CRONOLOGIA.md` manca la
voce):

- Foto online da sole nell'archivio pubblico `product-photos` di Supabase, anche senza account; il link prende il
  posto del file del telefono. Il commit `82fa17f` dice «Non ancora provato sul telefono».
- Foto in WebP, lato lungo al massimo 1600 px, qualità 0,8, subito quando si scattano o si scelgono (`ebb11ca`,
  `fe408f0`). Se la conversione non riesce resta l'originale.
- Colonna «Link foto» nel CSV (su `main` dal 27/11): vedi [[Area 06 - Import export e backup]].

## Che cosa manca

- **Foto che restano** dopo «Svuota cache» o senza internet — *Fatto in parte* (ticket 27, FOTO): oggi la copia
  durevole è quella online; manca la copia sul telefono. La mappa 4 dice di riprovare sul telefono prima di lavorarci.
- **Foto dopo una ricarica sul web** — *Stato da verificare* (P20): il 23/11 le foto nuove diventavano `blob:` e
  dopo una ricarica erano vuote; dopo il 26/11 nessuno l'ha ricontrollato.
- **Zoom nel visore** (doppio tocco, pizzico) — *Non iniziato* (ticket 27, secondo passo di GAL).
- **WebP con un nome stabile e test della conversione** — *Fatto in parte* (ticket 12): la conversione c'è.
- **Foto su Google Drive** invece che su Supabase, scelta nelle Impostazioni — *Non iniziato* (ticket 11, I3).
- **Link pubblici e WebP sul telefono** — *Fatto ma mai provato sui telefoni* (I1, I2).
- **Galleria sul telefono** — *Fatto in parte*: provati Galleria, Fotocamera e «Metti come principale»; mancano
  scorrimento col dito, frecce, riordino ed eliminazione (CF-T5).
- **Riordino durante un caricamento** — *Stato da verificare* (ticket 27): il percorso online si scrive all'indice
  che la foto aveva alla partenza del caricamento.

## Difetti noti

Nessun «Difetto noto» nella sezione 5 dell'elenco. Scritti nelle fonti, con un altro stato:

- 30/11: con l'APK vecchio «Galleria» non apriva niente e non diceva errori. Causa non isolata; con `PhotoField`
  il selettore parte e ogni errore si dice con un avviso.
- Dedotto il 23/11, mai provato: su Android la foto locale sta nella cache e sparisce svuotandola (CSV-G5).

## Decisioni prese

**Dell'utente**

- 21/11: nell'Inventario la foto resta grande, in alto nella card (vincolo dei 5 stili).
- 22/11 sera (ticket 11): foto sul cloud, con la scelta tra Supabase e Google Drive; link pubblici e permanenti,
  perché un sito le mostra da lì; le foto dentro l'app restano private dello spazio.
- 23/11: con più foto si deve poter scegliere e scorrere (da qui GAL).
- 26/11: «Pubblico, per sempre» per i link (scritto nel file SQL e in `utils/photoCloud.ts`, non in un resoconto).
- 30/11 sera (nella fonte «31/11»): la parte foto di Aggiungi uguale a quella di Modifica (Galleria, Fotocamera,
  «Foto principale»).

**Scelte dell'agente, mai riviste dall'utente** (altre in [[Syncro Flow - Decisioni da rivedere]])

- Niente trascinamento per riordinare: «Sposta» e «Metti come principale»; frecce nascoste alla prima e all'ultima foto.
- Fila di miniature nella Scheda; il visore segue la galleria; «Foto riordinate» scritto in Cronologia (GAL).
- Foto facoltativa anche in Modifica, con «Salva senza foto» (C12).
- Misure del WebP (1600 px, 0,8): proposta del ticket 12, applicata il 26/11 senza una riga nel registro delle
  decisioni (lì mancano le scelte del 26/11-1/12).
- Caricamento online anche senza account (26/11): il ticket 11 diceva che serviva il login.

## Domande aperte per l'utente

Nessuna nell'elenco del 3/12 con i ticket 11, 12 e 27. Vicine: D2 (le immagini dei link del CSV si scaricano?), in
[[Area 06 - Import export e backup]]. Nel ticket 11 resta «da confermare»: con Drive le foto vanno nel Drive
dell'amministratore e gli operatori ricevono la condivisione.

## Codice e grafo

- Componenti: `components/PhotoGallery.tsx` (Scheda, visore, Aggiungi, Modifica), `components/PhotoField.tsx`
  (Galleria, Fotocamera, Foto principale), `components/ui/PhotoPlaceholder.tsx`.
- Logica: `utils/photos.ts` (ordine, principale, eliminazione), `utils/photoCloud.ts` (WebP, caricamento, link).
  `utils/webp.ts`, previsto dal ticket 12, non esiste: la conversione è in `photoCloud.ts`.
- Cloud: `backend-auth/supabase/20261126_product_photos_and_merge_fix.sql` (archivio `product-photos`); il
  caricamento parte da `contexts/InventoryContext.tsx`.
- Da verificare se usati: `src/services/mediaCompressor.ts` e `backend-auth/services/imageConverter.ts` esistono, ma
  il 3/12 nessun file del codice vivo li importa.
- Letto nel codice il 3/12: `__tests__/photoCloud.test.ts` esiste e ha un caso sulle misure del WebP; il nome del
  file online contiene l'ora del caricamento (`photoPath`), quindi non è stabile.
- Grafo: `graphify explain "PhotoGallery.tsx"`, `graphify explain "photoCloud.ts"`.

## Ticket e fonti

- Ticket [11](../../piani%20di%20implementazione/funzionalita/issues/11-immagini-nel-csv.md),
  [12](../../piani%20di%20implementazione/funzionalita/issues/12-immagini-webp.md),
  [27](../../piani%20di%20implementazione/funzionalita/issues/27-foto.md)
- [map-3](../../piani%20di%20implementazione/funzionalita/map-3.md) (GAL, FOTO),
  [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md) («Fette di prima… ancora aperte»)
- [Richieste del 30/11](../../piani%20di%20implementazione/funzionalita/richieste-utente-30-novembre.md), consegna 1h
- [CRONOLOGIA](../../piani%20di%20implementazione/CRONOLOGIA.md), voci GAL (23/11), C12 e C13 (22/11)
- [CHANGELOG](../../CHANGELOG.md), voci del 26/11 e del 27/11; commit `82fa17f`, `ebb11ca`, `fe408f0` del 26/11
- [Collaudo](../../piani%20di%20implementazione/funzionalita/collaudo-finale.md), passi CF-C1, C2, C3 e CF-T5

Aree collegate: [[Area 01 - Campi e moduli]], [[Area 02 - Inventario e magazzino]],
[[Area 06 - Import export e backup]], [[Area 16 - Accesso cloud e primo avvio]], [[Area 21 - Blocchi futuri]]
