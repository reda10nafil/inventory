# Mappa 7 — difetti urgenti, import, backup e codici (3 dicembre 2026)

Tracker locale, come le mappe di prima: questa mappa tiene anche i ticket (55-59), in breve. Scritta il 3/12 dopo la
lettura di vault, grafo e codice, e dopo le risposte dell'utente dello stesso giorno.

## Destination

Le cinque richieste dell'utente del 3/12 fatte e provate sul web o sul Poco X3 Pro: import che funziona e fa di più,
backup completo che si ripristina anche su un altro telefono e parte da solo a intervalli scelti, campi del Tipo di pelle
che salvano il codice, codici di magazzino standard e configurabili (anche un codice già stampato registrato con lo
Scanner), e i difetti urgenti dell'elenco. Documenti aggiornati; merge su `main` solo col sì dell'utente.

## Notes

- Prove: solo web (browser integrato) o **Poco X3 Pro** (`install -r`, mai `pm clear`). **Mai l'S25**: questo vincolo
  vale sopra la regola «si prova su S25 e Poco». Il ripristino del backup si prova **solo sul web** (scelta dell'utente).
- Risparmio di token: niente subagenti in parallelo, un commit per fetta, nota di passaggio nella cartella condivisa.
- Ordine: i ticket 56 (Tipo di pelle) e 57 (codici) prima dell'import (58), perché l'import scrive in quei campi.

## Decisions so far (risposte dell'utente del 3/12)

- **Backup**: «l'intero setup dell'applicazione»: prodotti, chat, automazioni, campi, modelli, posizioni, scaffali,
  impostazioni e anche le funzioni future (navigatore e simili). Quindi il backup prende **tutte** le chiavi dello
  spazio, non un elenco fisso: una funzione nuova entra da sola.
- **Import**: per un prodotto già presente si **chiede ogni volta** (aggiorna o salta).
- **Codici**: «usa quelli standard» dei WMS: SKU del prodotto, EAN/GTIN-13, ubicazione BIN zona-corsia-scaffale-livello
  (`A-01-03-02`), codice di magazzino e di categoria; lotto e seriale restano quelli GS1 di oggi.
- **Prova del ripristino**: solo sul web, nessun accesso Google sul Poco.

## Stato (3/12 sera)

- **55 fatto** (`8f13cc1`, `23a34e1`): provato sul web e sul Poco (APK `23a34e1`, chat nei due sensi compresa; vedi CRONOLOGIA). Foto e messaggio perso: non riprodotti, cause possibili chiuse.
- **56 chiuso senza codice**: i campi collegati salvano già l'id (VAL, 23/11). Simile aperto: Posizioni e Categorie collegate salvano il nome.
- **59 fatto** (`c59abbe`, `de3ef88`, ramo `claude/wizardly-haibt-5febf6`, unito su `main` col sì dell'utente, `c98a1c8`): provato sul web (ripristino compreso) e sul Poco (backup e file, senza ripristino); Drive mai provato. Poi **57**; il 58 è passato nella mappa 8.

## Ticket

### 55 — Difetti urgenti piccoli (task, AFK)
Editor del campo in ordine fisso e anteprima del campo Foto; operatore in Cronologia; foto del profilo fuori da Chat e
Team; due campi «Altezza» col modello Arredamento; messaggio perso sul Poco (riprodurre; se non si riproduce, un log
in più e la nota). Ogni difetto si riproduce prima di correggerlo.

### 56 — Tipo di pelle: codice, non nome (task, AFK)
I campi collegati al Tipo di pelle salvano il codice interno. I valori vecchi col nome si leggono ancora (nessuna
migrazione distruttiva). Il Tipo di pelle non fa da nome del prodotto: il nome è un campo dell'utente. Prima
`graphify affected` sui lettori (liste, PDF, testo condiviso, scheda in chat).

### 57 — Codici di magazzino standard (task, AFK)
Formati per tipo di cosa in Impostazioni (prefisso, cifre, parti), con i valori standard: SKU `ART-00001`, ubicazione
BIN `A-01-03-02` composta da zona, corsia, scaffale e livello, magazzino `MAG-01`, categoria `CAT-001`; campo EAN/GTIN-13
con la cifra di controllo (interno, prefisso 2, se l'utente non ne ha uno ufficiale). Un codice già esistente si
registra a mano o con lo Scanner: lo Scanner, davanti a un codice sconosciuto, propone «Registra questo codice» (nuovo
scaffale, posizione, categoria o prodotto, oppure collegalo a uno che c'è). I codici già dati non cambiano mai da soli.
Un solo generatore dello SKU (oggi è doppio, in `InventoryContext` e `AddScreen`).

### 58 — Import rifatto (task, AFK)
**Superato il 3/12 sera** dalla [mappa 8](map-8-import-export.md) (ticket 60-68), che copre anche l'export, gli arrivi e le automazioni; nessun CSV chiesto all'utente.
Prima si riproduce sul Poco il difetto (file vero, log). Poi: abbinamento colonne → campi (anche personalizzati, «Crea
campo», «Non importare») che si ricorda; filtro delle righe; categoria e posizione di arrivo; per i prodotti già
presenti la scelta «aggiorna o salta»; riepilogo e «Annulla questa importazione».

### 59 — Backup completo, ripristino e intervalli (task, AFK)
Un file JSON con versione che contiene tutte le chiavi dello spazio e del telefono utili (non i segreti di accesso),
su Drive e scaricabile; elenco dei backup con «Ripristina»; ripristino da file anche su un telefono nuovo; intervallo a
scelta (giorno, settimana, mese, solo a mano). Senza codice nativo il programma si controlla all'apertura dell'app e al
ritorno in primo piano: scelta da scrivere tra le decisioni da rivedere.

## Not yet specified

- LPN (codice del collo o del pallet): l'app non ha ancora colli né pallet.
- Ricodificare i prodotti vecchi col formato nuovo (rischia le etichette già stampate): solo se l'utente lo chiede.

## Out of scope

- `syncro_flow_flutter/`; modifiche a Supabase (nessuna senza il sì dell'utente).
