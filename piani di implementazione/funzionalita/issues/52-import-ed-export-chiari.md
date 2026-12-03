# Import ed export dei prodotti: farli funzionare e renderli chiari

> **Superato il 3/12 sera** dalla [mappa 8](../map-8-import-export.md) (ticket 60-68). L'utente non manda un CSV: i file di prova li costruiamo noi (ticket 60).

Tipo: task (riprodurre sul telefono) + prototipo. Stato: **aperto** (1° dicembre 2026, sera). Mappa:
[`../map-4.md`](../map-4.md). Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md), quinto
messaggio. Viene da [`26-csv-import-export.md`](26-csv-import-export.md): le fette EXP e IMP sono state fatte il 25/11 e
**mai provate sul telefono** (collaudo CF-T7).

## Richiesta dell'utente (riassunta)

- **Esportare funziona, importare no**: «bisogna farlo».
- In questa parte «ci sono tantissime funzionalità che non ho neanche capito a che cosa servono».
- Portare dei prodotti da un CSV dentro l'app vuol dire **mappare i prodotti e mappare i campi**:
  - se nel CSV ci sono **campi che non esistono** nell'app, bisogna poterli **creare sul momento**;
  - se esistono, bisogna poter **scegliere quali campi importare** e salvare nei prodotti.
- «Questa parte bisognerà configurarla al meglio.»

## Che cosa c'è adesso

- Schermata «Importa prodotti» (`src/screens/settings/ImportScreen.tsx`, fetta IMP del 25/11): separatore,
  abbinamento delle colonne, anteprima, righe rifiutate col motivo, «+ Crea campo», ZIP con le foto. Provata solo sul
  web con lo script `prova/dati-export-import.cjs`.
- Export leggibile e «Esporta con le foto» in ZIP (fetta EXP del 25/11).
- **Perché all'utente l'import non funziona non si sa ancora**: va riprodotto sul telefono con un suo file.

## Fette

### IMX1 — riprodurre sul telefono (prima di tutto)

Con un **CSV vero dell'utente** (salvato da Excel, o da un altro gestionale): dal selettore dei file e da «Apri con».
Annotare dove si ferma: il file non si apre, la schermata non si capisce, un errore. Leggere il log.

### IMX2 — import in tre passi (prototipo da far vedere, poi la schermata)

1. **Scegli il file.** L'app riconosce da sola separatore e caratteri e mostra le prime righe, per capire subito se
   ha letto bene.
2. **Abbina le colonne.** Una riga per ogni colonna del file, con tre scelte chiare:
   - **«Va nel campo…»**: proposto da solo quando il nome somiglia a un campo che c'è;
   - **«Crea un campo nuovo»**: nome preso dalla colonna, tipo proposto guardando i valori (numero, data, scelta,
     testo), creato lì senza uscire dall'import;
   - **«Non importare»**.
   Così si sceglie anche **quali campi salvare**. In alto: quante colonne abbinate, quante da decidere.
3. **Controlla e importa.** Tre prodotti mostrati come compariranno nell'app; quanti sono nuovi, quanti ci sono già,
   quanti hanno errori; per quelli che ci sono già la scelta tra aggiornare e saltare; avanzamento; riepilogo finale
   con l'elenco degli errori da esportare; **«Annulla questa importazione»** che toglie i prodotti appena entrati.

### IMX3 — abbinamenti che si ricordano

«Ricorda per i file fatti così»: la volta dopo, con un file dello stesso fornitore o gestionale, le colonne sono già
abbinate.

### IMX4 — export chiaro

Scegli **quali prodotti** (tutti, un filtro, una selezione) e **quali campi**; formati con una riga che dice a che cosa
servono (CSV per Excel, ZIP con le foto, PDF). Quello che serve di rado va in «Avanzate».

### IMX5 — pulizia delle funzioni

Elenco di tutte le voci di oggi in Dati, import ed export, ognuna con una riga che spiega a che cosa serve, da guardare
con l'utente: tenere, spiegare meglio, spostare in «Avanzate» o togliere.

## Verifica

Jest: colonna abbinata da sola, tipo proposto dai valori, campo creato durante l'import, prodotti già presenti,
annullo dell'importazione. Prova web. Sul telefono con i file veri dell'utente (CF-T7).

## Da confermare con l'utente

- Un **file CSV vero** da usare per le prove, e da dove viene (Excel, un gestionale, un fornitore).
- I prodotti che ci sono già: aggiornarli o saltarli (domanda aperta già nel ticket 26).
- Quali voci di oggi non capisce: le guardiamo insieme in IMX5.
