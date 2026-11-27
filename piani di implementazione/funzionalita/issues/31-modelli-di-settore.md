# Modelli di settore modificabili, creabili e pulsante «Modello» in Aggiungi

Tipo: richiesta dell'utente (24 novembre 2026 mattina). Stato: **fatto** il 25 novembre 2026 (fetta CAMPI, blocco MSET, corsia A, `funzioni/magazzino`; SHA nel `git log` e nella voce di `../../CRONOLOGIA.md`). Collegato a [`25-campi-per-categoria.md`](25-campi-per-categoria.md) (MCAT) e [`24-modulo.md`](24-modulo.md) (MOD). Mappa: [`../map-3.md`](../map-3.md). Richieste del giorno: [`../richieste-utente-24-novembre.md`](../richieste-utente-24-novembre.md).

## Richiesta dell'utente

> «modelli di settore praticamente sono definiti e non sono configurabili e non si possono neanche aggiungere, né creare dei nuovi. In più devono essere con un bottone specifico nella pagina aggiungi, in modo che posso subito selezionare quale che voglio. Nel momento opportuno.»

## Che cosa c'è adesso (MSET)

1. **Impostazioni › Modelli di settore** (resta lì, non diventa una terza scheda di Campi: la cosa più semplice). Un elenco solo: i 15 pronti (`constants/sectorTemplates.ts`, nomi senza «&», icone Material) più i modelli dello spazio. Un tocco apre l'editor del modello in una finestra dal basso: nome, campi (aggiungere dal registro o un campo nuovo, togliere, rinominare, spostare su e giù, «Obbligatorio»), «Importa…» in un modulo (tutte le categorie o una categoria), «Duplica», «Elimina» (un pronto: «Nascondi», con «Mostra» nell'elenco dei nascosti), «Ripristina il modello originale» per un pronto cambiato, con conferma. «+ Nuovo modello» fisso in basso; «Salva come modello i campi del modulo» (MCAT) in fondo all'elenco.
2. **Pulsante «Modello» in Aggiungi**, sotto la Categoria in testa: dice il modello del modulo della categoria (`templateOf`) o «Nessuno». Scelto un modello, i campi che mancano si creano, il modulo mostra i suoi campi, i valori scritti restano (se uno sparirebbe, prima la domanda). Poi «Usare sempre «…» per <categoria>?»: «Sì» dà il modello al modulo della categoria e lo salva; «Solo per questo prodotto» vale per questo inserimento (in Modifica il prodotto usa il modulo della categoria più i campi che ha già, regola di MOD). Senza categoria vale solo per il prodotto.
3. **Dati**: nessuna migrazione, `version` 4. I modelli dell'utente in `furinventory_user_templates:{org}` (`{ custom, edited, hidden }`, `utils/userTemplates.ts`); la chiave vecchia senza spazio si legge se quella nuova manca e non si cancella. Cambiare un modello non cambia i moduli che l'hanno già usato (scritto nella schermata).

Fuori: modelli condivisi tra operatori (RETE2); import ed export dei modelli come file (**proposta**, da decidere con l'utente).

## Verifica

Jest `templates.test.ts` (crea, modifica, rinomina, duplica, elimina, ripristino, nascosto, stesso nome con tipo diverso). Prova `prova/campi-modulo.cjs` (scenari `mset-*`). Collaudo **CF-B6** (nuovo). Non provato sul telefono: finestre dal basso col dito, tastiera nell'editor del modello.

## Come si torna indietro

I modelli dell'utente stanno nella loro chiave: togliendola tornano i 15 pronti; i moduli delle categorie non dipendono dal modello dopo l'applicazione (resta solo il nome in `templateOf`, facoltativo).
