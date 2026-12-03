# Mappa 8 — Import ed export dei prodotti, arrivi dai fornitori e automazioni (3 dicembre 2026, sera)

Tracker locale come le mappe di prima: questa mappa tiene anche i ticket (60-68), in breve. **Solo piano**: nessun
codice scritto. Sostituisce il ticket 58 della [mappa 7](map-7-urgenti.md) e le fette IMX1-IMX5 del
[ticket 52](issues/52-import-ed-export-chiari.md), che da oggi rimandano qui. Si comincia dopo il backup (ticket 59,
sessione a parte) e i codici WMS (ticket 57).

## Richiesta dell'utente (3/12 sera, riassunta)

- Import **ed export** oggi non vanno bene per quello che serve.
- **Export**: esportare i prodotti che ho, con la **mappatura** delle colonne e un **filtro** per categoria «o quello che è».
- **Import**: caricare **qualsiasi CSV** di prodotti, con i **link delle immagini** e il resto. «Non sono io che dovrei
  darti un CSV»: l'app deve reggere qualunque file.
- **Campo che non c'è** (esempio: il file ha il nome, l'app no): dalla colonna si va in Campi personalizzati, si crea il
  campo, si torna e la colonna è abbinata. Si può abbinare a qualsiasi campo o crearne uno proprio.
- **Dati che il file non ha** (posizione, scaffale, categoria…): darli io all'import, oppure farli mettere dalle
  **automazioni** (registrarli su uno scaffale, metterli in una posizione, in una categoria…).
- **Arrivi**: il fornitore manda un lotto, un container, con il CSV dei prodotti e delle quantità; lo carico in fretta
  con l'import e poi con le automazioni. Import e automazioni «devono interagire tra di loro».

## Destination

Da Impostazioni › Dati si importa qualsiasi CSV (da Excel, da un altro gestionale, da un fornitore). Si abbinano le
colonne ai campi, se serve se ne creano di nuovi senza perdere il lavoro, e si danno i dati che mancano a tutte le righe.
Un arrivo carica le quantità come movimento, con la Cronologia. Dopo l'import si lancia un'automazione sui prodotti
arrivati, oppure si mettono a posto con lo Scanner. Ogni import si può annullare. L'export sceglie prodotti, colonne e
ordine, e salva lo schema per riusarlo. Tutto provato sul web e sul Poco, con file di prova costruiti da noi.

## Che cosa c'è già (codice letto il 3/12)

- `src/screens/settings/ImportScreen.tsx` (609 righe) e `utils/csvImport.ts`:
  - separatore riconosciuto da solo (`detectDelimiter`);
  - abbinamento proposto (`guessMapping`, sinonimi in `SYNONYMS`);
  - anteprima con le righe rifiutate e il motivo;
  - **«+ Crea campo»**: apre Campi personalizzati con l'editor già compilato e torna con la colonna abbinata;
  - bozza ritrovata dopo una ricarica.
- **Non c'è un campo «Nome» del prodotto**: nessun campo di sistema e nessun sinonimo. Una colonna «Nome» oggi va in un
  campo personalizzato o si ignora. È la stessa richiesta 3 del 3/12 (il nome è un campo dell'utente).
- `utils/productExport.ts`: esporta tutti i prodotti, una colonna per campo, con le foto in uno ZIP. Non c'è un filtro
  né una scelta delle colonne.
- `utils/automationRun.ts`: `runStep(product, step, ctx)` lavora su un prodotto alla volta. Imposta campo, Aggiungi tag,
  Sposta (posizione fissa) e Segna venduto **non chiedono di scansionare**, quindi si possono applicare a una lista di
  prodotti. Scansiona prodotto e Scansiona posizione restano passi da fare a mano con lo Scanner.
- Movimenti: `MovementKind` `carico` e `MovementReason` `acquisto` esistono già.
- Perché l'import «non va» sul telefono non è mai stato riprodotto. Il web passava il 25/11, quindi i sospetti sono le
  parti solo del telefono: il selettore dei file, «Apri con», la codifica dei caratteri.

## Decisions so far

- **Nessun CSV richiesto all'utente** (sua scelta del 3/12): i file di prova li costruiamo noi (ticket 60).
- **Prodotti già presenti**: si chiede ogni volta (risposta del 3/12, mappa 7).
- **Un import è un «Arrivo» con un numero**: file, data, fornitore (se scelto tra i Contatti), quanti nuovi,
  aggiornati e saltati. Il numero resta sui prodotti creati. Serve per tre cose: annullare l'import, filtrare «i
  prodotti di questo arrivo», lanciare un'automazione proprio su quelli. Si chiama «Arrivo» e non «lotto», perché
  «lotto» nell'app è già il lotto GS1 (AI 10).
- **Niente motore nuovo di regole automatiche**: si riusano le automazioni che ci sono (vedi ticket 64).

## Ticket

### 60 — Riprodurre il difetto sul telefono con file di prova (task, AFK)

Costruire una serie di CSV di prova:
- separatore `;` e `,`;
- BOM e codifica Windows-1252, come li salva Excel in italiano;
- virgola decimale e numeri come «1.250,00»;
- link di immagini;
- colonna Quantità;
- righe senza SKU;
- colonne che non esistono nell'app («Nome», «Colore», «Fornitore»);
- un file di un altro gestionale.

Provarli sul web e sul Poco: dal selettore dei file, da Download, da «Apri con». Sul Poco ci si ferma all'anteprima
(confermare manderebbe prodotti di prova ai telefoni del team). Annotare dove si ferma e leggere il log. Prima si
corregge quello che si rompe, poi si rifà il resto.

### 61 — Abbinamento delle colonne rifatto (task, AFK)

- Una riga per colonna con tre scelte: «Va nel campo…», «Crea un campo nuovo», «Non importare».
- «Crea un campo nuovo» apre l'**editor vero** dei campi con nome e tipo proposti dalla colonna, e torna all'import
  con tutto com'era. In parte esiste già: va provato sul telefono e reso chiaro.
- **Campo «Nome» del prodotto** come campo base, con i sinonimi («nome», «descrizione breve», «articolo», «name»),
  coerente con la richiesta 3. Va deciso insieme al titolo della scheda (domanda aperta: SKU o nome).
- Conteggio in alto: colonne abbinate e colonne da decidere.

### 62 — Dati per tutte le righe (task, AFK)

Prima dell'anteprima, «Per tutti i prodotti di questo file»:
- categoria, posizione, scaffale;
- fornitore (dai Contatti);
- stato, tag;
- qualsiasi campo con un valore fisso.

Il valore del file vince su quello fisso, oppure il contrario: si sceglie con un interruttore. Una posizione o
categoria che non esiste si crea lì, come oggi.

### 63 — Arrivo dal fornitore: quantità come carico (task, AFK)

- Con un file che ha la colonna Quantità, un prodotto che c'è già **riceve la quantità come movimento** (`carico`,
  motivo `acquisto`), con la Cronologia, invece di sovrascrivere la giacenza.
- Un prodotto nuovo nasce con la giacenza iniziale.
- Lotto GS1 e scadenza, se ci sono nel file, vanno nei campi GS1 di oggi.
- Riepilogo dell'arrivo: quanti pezzi entrati, su quali prodotti.
- Dipende dalla domanda D1.

### 64 — Automazioni sui prodotti arrivati (task, AFK)

- Alla fine dell'import, «Dopo l'import» propone di lanciare un'automazione sui prodotti di questo arrivo. Si
  applicano solo i passi senza scansione (Imposta campo, Aggiungi tag, Sposta in una posizione fissa).
  `runStep` già lavora su un prodotto: si chiama per ognuno e si mostra il riepilogo.
- I prodotti che hanno bisogno di un gesto fisico (metterli su uno scaffale con lo Scanner) finiscono in una lista
  **«Da sistemare»**, filtrabile per arrivo. Da lì l'automazione con Scansiona posizione li mette a posto uno alla volta.
- Un'automazione si può legare a un fornitore: «per gli arrivi di questo fornitore proponi sempre questa».

### 65 — Abbinamenti che si ricordano (task, AFK)

«Ricorda per i file fatti così»: lo schema (abbinamenti, valori per tutte le righe, automazione) si salva con un nome e
si riconosce dalle intestazioni. La volta dopo, con lo stesso fornitore o gestionale, è già tutto pronto. È lo stesso
schema dell'export (ticket 67).

### 66 — Controllo, import e «Annulla questo arrivo» (task, AFK)

- Anteprima: tre prodotti come appariranno nell'app; quanti nuovi, quanti già presenti, quanti con errori.
- Per i già presenti si sceglie ogni volta: aggiorna o salta (quantità: vedi 63).
- Avanzamento e riepilogo, con le righe rifiutate da scaricare.
- Elenco degli arrivi con «Annulla»: toglie i prodotti creati e i movimenti di quell'arrivo, anche sugli altri
  telefoni del team.

### 67 — Export rifatto (task, AFK)

- **Quali prodotti**: tutti, un filtro (categoria, posizione, stato, arrivo, fornitore, date) o una selezione dalla
  lista.
- **Quali colonne**, in che ordine e con che intestazione: la mappatura dell'export.
- Formato: CSV per Excel, ZIP con le foto, link delle foto.
- Lo schema si salva e si riusa, anche come abbinamento dell'import (ticket 65).
- Le voci di «Dati, import ed export» si spiegano una per una; quello che serve di rado va in «Avanzate».

### 68 — Effetti sul team (task, AFK)

- **Cronologia**: un solo evento per import («Arrivo n. 12: 340 prodotti»), non uno per riga.
- **Rete**: centinaia di prodotti sui telefoni del team senza bloccare la rete.
- **Campi creati durante l'import**: passano al team come gli altri campi.
- **Chi può importare ed esportare**: i ruoli in `utils/roles.ts`.
- **Annulla**: arriva anche agli altri telefoni.

## Ordine e dipendenze

1. 60, prima di tutto.
2. 61 e 62.
3. 63 e 66.
4. 64 e 65.
5. 67.
6. 68, controllato a ogni passo.

Il ticket 57 (un solo generatore dello SKU) va fatto prima delle righe senza SKU.

## Domande aperte per l'utente

- **D1 — Arrivo**: a un prodotto che hai già, la quantità del file **si aggiunge** a quella che c'è (carico) o la
  **sostituisce**?
- **D2 — Immagini dai link**: si tengono come link o si **scaricano** nell'app (funzionano anche senza internet, ma
  occupano spazio)?
- **D3 — Formati**: basta il CSV o servono anche i file Excel (.xlsx)?

## Not yet specified

- Import dal «Condividi» di altre app (piano, fase 6).
- Arrivi con colli o pallet (LPN): l'app non ha ancora colli né pallet (mappa 7).

## Out of scope

- `syncro_flow_flutter/`; modifiche a Supabase senza il sì dell'utente; codice prima del sì al piano.
