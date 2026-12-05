---
title: "Syncro Flow - Decisioni da rivedere"
kind: "decisioni"
status: "active"
project: "syncro-flow"
type: "reference"
---
# Syncro Flow - Decisioni da rivedere

**Nessuna di queste scelte è mai stata rivista dall'utente.** Sono le 322 righe di
[DECISIONI_DA_RIVEDERE.md](../piani%20di%20implementazione/DECISIONI_DA_RIVEDERE.md): scelte prese dagli agenti senza
di lui, dal 22 novembre al 2 dicembre 2026, ognuna con il motivo e il modo per tornare indietro. Qui sono solo
**raggruppate per area**, per poterle rivedere un argomento alla volta. Questa nota non dice quali tenere e quali
cambiare: lo decide l'utente. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa manca nel file delle decisioni

- Le scelte del **26 novembre - 1° dicembre** e del **3 dicembre** non sono nel file: accesso con Google, Layout
  Builder, suoni, bolla della chat, permessi (lo dice l'elenco del 3/12). Vanno ricostruite dalle voci di
  `CRONOLOGIA.md` e dai resoconti prima della revisione.
- Ogni titolo qui sotto è un riassunto di poche parole. Il testo vero, con il motivo e il ritorno indietro, è nella
  riga indicata del file («r. N» = numero di riga).

## Quante sono, per area

Raggruppamento fatto il 3/12 leggendo ogni riga; il totale torna con il file (322).

| Area | Scelte | Di che giorni |
| --- | --- | --- |
| [[Area 01 - Campi e moduli]] | 49 | 22/11, 23/11, 24/11 |
| [[Area 02 - Inventario e magazzino]] | 49 | 22/11, 23/11, 24/11 |
| [[Area 03 - Scaffali]] | 39 | 23/11, 24/11 |
| [[Area 04 - Codici etichette NFC e scanner]] | 24 | 22/11, 23/11, 24/11, 25/11 |
| [[Area 05 - Foto]] | 5 | 22/11, 23/11 |
| [[Area 06 - Import export e backup]] | 18 | 22/11, 23/11, 24/11 |
| [[Area 07 - Automazioni]] | 16 | 22/11, 23/11 |
| [[Area 11 - Chat]] | 18 | 23/11, 2/12 |
| [[Area 13 - Team operatori e profilo]] | 22 | 24/11, 2/12 |
| [[Area 15 - Rete e telefoni]] | 34 | 2/12 |
| [[Area 16 - Accesso cloud e primo avvio]] | 1 | 22/11 |
| [[Area 17 - Cronologia]] | 5 | 22/11, 23/11, 24/11 |
| [[Area 18 - Notifiche suoni e permessi]] | 1 | 2/12 |
| [[Area 26 - Interfaccia]] | 32 | 22/11, 23/11, 24/11, 2/12 |
| Metodo di lavoro, prove e documenti | 9 | 22/11, 23/11, 24/11, 2/12 |
| **Totale** | **322** | 22/11 - 2/12 |
| Aggiunte il 3/12 (difetti urgenti, mappa 7): campi e moduli 3, Cronologia e team 2, chat 1, interfaccia 1 | 7 | 3/12 |
| **Totale al 3/12 pomeriggio** | **329** | |
| Aggiunte il 3/12 sera (backup completo, ticket 59): import, export e backup 8 | 8 | 3/12 |
| **Totale al 3/12 sera** | **337** | |
| Aggiunte il 3/12 sera (registro attività e tag NFC, `claude/registro-e-tag-nfc-c13a6e`): metodo di lavoro 3, codici NFC 3 | 6 | 3/12 |
| **Totale con questo branch** | **343** | |
| Aggiunte il 3/12 sera (rete misurata e corretta, `claude/amazing-wright-f46e22`): rete e telefoni 3 | 3 | 3/12 |
| **Totale con questo branch** | **346** | |
| Aggiunta il 3/12 notte (Wi-Fi senza risparmio, `claude/amazing-wright-f46e22`): rete e telefoni 1 | 1 | 3/12 |
| **Totale con questo branch** | **347** | |
| Aggiunte il 3/12 notte (foto e internet sul websocket, `claude/priceless-hertz-f98a58`): rete e telefoni 2 | 2 | 3/12 |
| **Totale con questo branch** | **351** | |
| Aggiunte il 4/12 (Wi-Fi senza base64 e cifratura nativa, `claude/rete-senza-base64`): rete e telefoni 7 | 7 | 4/12 |
| **Totale con questo branch** | **358** (il file ha 367 righe contate il 4/12: 9 in più di questa tabella, aggiunte da altri rami e non riportate qui, non controllate) | |
| Aggiunte il 4/12 (grafici della rete con le fasce, `claude/grafici-rete-moderni`, da `claude/rete-senza-base64`): rete e telefoni 6, interfaccia 2 | 8 | 4/12 |
| **Totale con questo branch** | **366** | |
| Aggiunte il 4/12 pomeriggio (picchi e grafici toccabili, `claude/grafici-rete-moderni`): rete e telefoni 3, interfaccia 2 | 5 | 4/12 |
| **Totale con questo branch** | **371** | |
| Aggiunte il 4/12 pomeriggio e sera (versioni diverse, schermo spento, raffica, galleria, permessi, `claude/rete-versioni-schermo`): rete e telefoni 6, interfaccia 5 | 11 | 4/12 |
| **Totale con questo branch** | **382** | |
| Aggiunte il 4/12 sera (internet dopo un guasto di rete, picchi per mesi e anni, `claude/rete-internet-grafici`): rete e telefoni 4, interfaccia 4, metodo di lavoro 1 | 9 | 4/12 |
| **Totale con questo branch** | **391** | |
| Aggiunte il 4/12 sera (video nei prodotti, `claude/video-prodotti-c0fd08`, da `claude/rete-versioni-schermo`): foto 6, rete e telefoni 3 | 9 | 4/12 |
| Aggiunta il 4/12 sera tardi (prova dei Permessi sull'S25, `claude/rete-internet-grafici`): interfaccia 1 | 1 | 4/12 |
| Aggiunte il 4/12 sera (video più veloci sul Wi-Fi, `claude/video-prodotti-c0fd08`, `a368c24`): rete e telefoni 3 | 3 | 4/12 |
| **Totale dopo l'unione su `main` (rete, grafici, internet, video, permessi, video più veloci)** | **404** | |
| Aggiunta il 4/12 sera (libreria dei grafici di tutta l'app, `claude/loving-greider-92dd76`): interfaccia 1 | 1 | 4/12 |
| **Totale con questo branch** | **405** | |
| Aggiunte il 4/12 notte (grafici 1, 4, 5, prova di velocità 13, schermata 16, `claude/epic-thompson-3972ac`): rete e telefoni 9, interfaccia 3 | 12 | 4/12 |
| **Totale con questo branch** | **429** (righe contate nel file il 5/12 notte: 9 di altri rami non ripartite per area) | |
| Aggiunte il 5/12 (una sola prova di velocità, cloud e modem da soli, `claude/rete-dati-reali-e4e7c9`): rete e telefoni 5, interfaccia 1 | 6 | 5/12 |
| **Totale con questo branch** | **435** (più le 3 righe del 5/12 notte di `claude/epic-thompson-3972ac`, se non erano già nel conto: non ricontate) | |
| Aggiunte il 5/12 sera (tavola 20 nell'app, «Chi è collegato» con Tu nel suo gruppo, tipo di dispositivo nel saluto, `claude/rete-dati-reali-e4e7c9`): rete e telefoni 6 | 6 | 5/12 |
| **Totale con questo branch** | **448** (righe contate nel file il 5/12 sera, comprese quelle della tavola 20 aggiunte dalla sessione che l'ha disegnata) | |
| Aggiunte il 5/12 sera (luci di rete locale e cloud, mappa nella prova di velocità, Carico della rete come la variante 18, posto vero dei dispositivi, `claude/rete-dati-reali-e4e7c9`): rete e telefoni 4 | 4 | 5/12 |
| **Totale con questo branch** | **452** | |
| Aggiunte il 5/12 sera (ping della coppia, niente numero sotto «Tu», «fermo» deciso dal team, schede della prova di velocità, `claude/rete-dati-reali-e4e7c9`): rete e telefoni 6 | 6 | 5/12 |
| **Totale con questo branch** | **458** | |
| Aggiunte il 5/12 notte (luci e corsie anche con le animazioni spente, `claude/rete-dati-reali-e4e7c9`): rete e telefoni 1 | 1 | 5/12 |
| **Totale con questo branch** | **459** | |

## Le domande aperte per l'utente (36)

Sono le domande numerate in fondo all'[elenco del 3/12](../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md),
qui con l'area dove sono spiegate. L'elenco del 3/12 indica come più importanti le domande 7, 9, 10, 12-15, 18, 20, 21
e 22.

| N. | Domanda in breve | Area |
| --- | --- | --- |
| D1 | Campi che cambiano secondo la categoria, o Modello scelto a mano | [[Area 01 - Campi e moduli]] |
| D2 | Import: prodotti già presenti, immagini dei link, un CSV vero per le prove | [[Area 06 - Import export e backup]] |
| D3 | Codici EAN: ufficiali GS1 o interni | [[Area 04 - Codici etichette NFC e scanner]] |
| D4 | Stampante delle etichette: quale e con che misure | [[Area 04 - Codici etichette NFC e scanner]] |
| D5 | Voci «Prossimamente»: tenerle, toglierle o farle | [[Area 07 - Automazioni]] |
| D6 | Automazioni nuove: ordine; trasferimento «tutto» o quantità | [[Area 07 - Automazioni]] |
| D7 | Spazio nuovo con la categoria «Pellicce» già creata | [[Area 02 - Inventario e magazzino]] |
| D8 | Modelli del modulo esportati come file | [[Area 01 - Campi e moduli]] |
| D9 | Scaffali: barra in grucce, solo avviso se pieno, prodotti nel cestino | [[Area 03 - Scaffali]] |
| D10 | NFC: le quattro scelte prese vanno bene | [[Area 04 - Codici etichette NFC e scanner]] |
| D11 | Compiti: schermata a sé con card in chat, chi li dà, accettazione | [[Area 14 - Compiti]] |
| D12 | Il titolare legge tutte le chat di lavoro o solo le sue | [[Area 11 - Chat]] |
| D13 | Chi può creare un gruppo | [[Area 11 - Chat]] |
| D14 | Messaggi a telefono spento: sì a una tabella su Supabase | [[Area 11 - Chat]] |
| D15 | Telefono perso: copia della chiave o secondo titolare | [[Area 13 - Team operatori e profilo]] |
| D16 | Messaggi cancellabili o modificabili; durata di foto e video | [[Area 11 - Chat]] |
| D17 | Chiamate: servizio, costo, quante persone, quando | [[Area 12 - Chiamate]] |
| D18 | Permesso «fuori dal negozio»: i due modi vanno bene | [[Area 13 - Team operatori e profilo]] |
| D19 | Più operatori sullo stesso telefono col PIN | [[Area 13 - Team operatori e profilo]] |
| D20 | Supabase: piano gratuito o a pagamento; progetto definitivo | [[Area 16 - Accesso cloud e primo avvio]] |
| D21 | Lettura dei QR dalle foto con un servizio esterno | [[Area 04 - Codici etichette NFC e scanner]] |
| D22 | Servizio «Raggiungibile» acceso in partenza | [[Area 15 - Rete e telefoni]] |
| D23 | Backup: dove, cartella sul telefono, Wi-Fi o dati, per quanto | [[Area 06 - Import export e backup]] |
| D24 | Notifiche: quali eventi; suono d'errore a 3000 Hz o più basso | [[Area 18 - Notifiche suoni e permessi]] |
| D25 | Ordini: da dove arrivano, dati dei documenti, DDT, corrieri | [[Area 08 - Ordini e documenti]] |
| D26 | Navigatore: misure, planimetria, adesivi nelle corsie, colleghi visibili | [[Area 09 - Navigatore del magazzino]] |
| D27 | Cronologia: gli operatori vedono tutto o solo il proprio | [[Area 17 - Cronologia]] |
| D28 | Registro dell'uso: solo telefono o anche cloud, per quanti giorni | [[Area 20 - Cruscotto e registro uso]] |
| D29 | Riepilogo del mattino: a che ora e con che cosa | [[Area 18 - Notifiche suoni e permessi]] |
| D30 | Clienti: sotto il prezzo minimo avviso o blocco; catalogo PDF o pagina | [[Area 19 - Clienti e vendita]] |
| D31 | Cruscotto: quali numeri ogni giorno, chi altro lo vede | [[Area 20 - Cruscotto e registro uso]] |
| D32 | «Annulla»: per quanti secondi, e le azioni degli altri | [[Area 21 - Blocchi futuri]] |
| D33 | IA: servizio, spesa, foto che escono dal telefono | [[Area 21 - Blocchi futuri]] |
| D34 | Shop: c'è già, quale piattaforma, chi decide il prezzo | [[Area 21 - Blocchi futuri]] |
| D35 | Arrivo merce: quanti capi per volta, con quale documento | [[Area 10 - Arrivo merce e sistemazione]] |
| D36 | Tag sicuri: per la vendita o solo uso interno | [[Area 21 - Blocchi futuri]] |

## Le scelte, area per area

### Area 01 - Campi e moduli (49)

Nota dell'area: [[Area 01 - Campi e moduli]].

- 22/11 · r. 14 · D23 — SKU vuoto accettato e generato al salvataggio; obbligatori solo Tipo di pelle e Posizione
- 22/11 · r. 15 · D24 — Si controllano solo i campi obbligatori che il modulo mostra
- 22/11 · r. 25 · Ticket 04 — «Tipo di pelle» diventa «Categoria», lista modificabile per spazio
- 22/11 · r. 31 · C07 — I modelli del Layout builder aggiungono campi in fondo invece di sostituire il layout
- 22/11 · r. 32 · C07 — Un campo nuovo va subito in fondo al modulo Aggiungi
- 22/11 · r. 34 — Nei moduli il punto è separatore delle migliaia; nei CSV è il decimale
- 22/11 · r. 38 · M01 — Categoria usata da un prodotto non si elimina, si rinomina; ne resta almeno una
- 22/11 · r. 84 · C1 — «Tipo di pelle» è facoltativo sempre, per ogni prodotto
- 22/11 · r. 92 · C1 — I vecchi nomi dei campi di sistema si leggono coi nomi nuovi senza riscriverli
- 23/11 · r. 108 · C2 — L'indirizzo dei Tipi di pelle apre Campi Personalizzati sui valori di «Tipo di pelle»
- 23/11 · r. 112 · C2 — I campi collegati ai Tipi di pelle salvano il nome, anche dopo un rinomina
- 23/11 · r. 113 · C2 — Sotto «Tipo di pelle» la riga dei valori; editor a tutto schermo, salva subito
- 23/11 · r. 140 · VAL — Confine di VAL: punti 1-7 del ticket 23; fuori editor nuovo e aspetti
- 23/11 · r. 141 · VAL — Valori salvati prima abbinati per id, etichetta o copia del campo; nomi contesi rifiutati
- 23/11 · r. 142 · VAL — Opzioni a id stabili; un valore usato da un prodotto non si elimina
- 23/11 · r. 143 · VAL — Una scelta salva l'id dell'opzione; posizioni e categorie il nome; numeri come numero
- 23/11 · r. 144 · VAL — Contatore: in Aggiungi il minimo si salva; in Modifica vuoto finché non si tocca
- 23/11 · r. 145 · VAL — Modifica non riscrive i campi non toccati
- 23/11 · r. 146 · VAL — Gli obbligatori in Modifica come in Aggiungi, anche per i prodotti salvati prima
- 23/11 · r. 147 · VAL — Un componente unico disegna i campi in Aggiungi e Modifica; riga rossa sugli errori
- 23/11 · r. 148 · VAL — Campi collegati ai Tipi di pelle: salvano l'id; un tipo usato non si elimina
- 23/11 · r. 150 · VAL — Funzioni dei campi corrette ma non provate dall'interfaccia; nel CSV id e numeri
- 24/11 · r. 168 · EDC — Confine di EDC: punti 1-6 del ticket 23; PDF con i campi a ETI
- 24/11 · r. 169 · EDC — Icone e colori sempre nella Scheda; nella card massimo 2 campi, spenti di partenza
- 24/11 · r. 170 · EDC — Forma dei dati dei campi nuovi tutta facoltativa, senza migrazione; nuovo tipo Sì/No
- 24/11 · r. 171 · EDC — Prima domanda dell'editor con dieci voci, una per tipo; testi più semplici
- 24/11 · r. 172 · EDC — «Scelgo o scrivo»: un testo nuovo si salva com'è, diventa opzione solo con conferma
- 24/11 · r. 173 · EDC — Valore predefinito solo per alcuni tipi e solo in Aggiungi, mai in Modifica
- 24/11 · r. 174 · EDC — Cambio di tipo del campo solo dove i valori si leggono uguali; niente conversioni
- 24/11 · r. 175 · EDC — Nella Scheda il campo si legge dal registro; la copia solo se manca
- 24/11 · r. 176 · EDC — La ricerca dell'Inventario guarda anche il testo di alcuni campi, mai gli id
- 24/11 · r. 177 · EDC — Misure Base scritte o con la ruota; la matita apre solo «Come si compila?»
- 24/11 · r. 178 · EDC — Ruota come fila orizzontale di valori (superata dalla ruota a scatti)
- 24/11 · r. 179 · EDC — Colori e icone dei valori da tavolozza fissa; colore come pallino col bordo
- 24/11 · r. 180 · EDC — «Max 100 caratteri» per testi brevi, predefinito e nome del campo; valori vecchi intatti
- 24/11 · r. 181 · EDC — Binario orizzontale predefinito per Tipo di pelle, Posizione, Categoria e campi a scelta nuovi
- 24/11 · r. 182 · EDC — Aspetto delle scelte deciso nell'editor; Categoria ha solo il binario
- 24/11 · r. 183 · EDC — Ruota vera a scatti, verticale; la voce «–» vuol dire nessun valore
- 24/11 · r. 184 · EDC — Campi Personalizzati raggruppati per tipo, col numero dei campi
- 24/11 · r. 185 · EDC — Il binario solo a larghezza intera; in mezza colonna le scelte diventano tendina
- 24/11 · r. 186 · EDC — Ruota «stile orologio» di 5 righe; in colonna si apre in finestra dal basso
- 24/11 · r. 187 · EDC — Testi dell'elenco dei Campi cambiati; «Salva campo» fisso in basso rimandato a MOD
- 24/11 · r. 189 · EDC — Correzioni del revisore su data nella card, campo ripristinato e ruota
- 24/11 · r. 190 · EDC — L'editor avverte che in mezza colonna le scelte sono tendine; rischio noto della ruota
- 24/11 · r. 193 · S2 — «Altezza» aggiunta ai layout salvati solo in memoria; tolta con la X non torna
- 24/11 · r. 194 · S2 — «Altezza» nel registro dei campi con ordine 9,5, senza rinumerare
- 24/11 · r. 199 · S2 — Il modello Arredamento riusa l'Altezza Base invece di creare un campo personalizzato
- 24/11 · r. 209 · Unione 1 — L'Altezza è una misura Base come le altre; in Modifica va a capo
- 24/11 · r. 211 · UX1-0 — Solo il binario prende la riga intera in Aggiungi; gli altri aspetti restano tendina

### Area 02 - Inventario e magazzino (49)

Nota dell'area: [[Area 02 - Inventario e magazzino]].

- 22/11 · r. 22 · Ticket 01 — Due tipi di prodotto: pezzo unico o articolo a quantità, senza riscrivere i dati
- 22/11 · r. 23 · Ticket 02 — I movimenti di magazzino sono eventi di Cronologia di tipo stock
- 22/11 · r. 24 · Ticket 03 — «Venduto» solo per i pezzi unici; per le quantità è uno scarico; «esaurito» calcolato
- 22/11 · r. 26 · Ticket 05-09 — Scorta minima come avviso, Conta nuova, contatti minimi, carico e scarico rapidi, due CSV
- 22/11 · r. 29 · C05 — Posizione con prodotti non si elimina; cartella sì se ha solo prodotti nel cestino
- 22/11 · r. 35 — Spostare un capo dove è già non fa nulla e non scrive eventi
- 22/11 · r. 36 — Una posizione non si elimina se la usa un prodotto, anche venduto o cestinato
- 22/11 · r. 40 · M01 — Dai testi condivisi tolte la nota «Pelliccia di alta qualità» e «PELLICCIA» dal titolo
- 22/11 · r. 42 · M02 — Causale in più «Giacenza iniziale» per il primo carico
- 22/11 · r. 43 · M02 — Un pezzo unico diventa articolo a quantità al primo movimento e non torna indietro
- 22/11 · r. 44 · M02 — Un prodotto nel cestino ha giacenza 0 nei conteggi; torna col ripristino
- 22/11 · r. 45 · M03 — Il contesto calcola spostamenti e vendite su una copia dei prodotti aggiornata subito
- 22/11 · r. 46 · M03 — Sezione Magazzino di Aggiungi come blocco fisso, non campo del Layout builder
- 22/11 · r. 47 · M03 — Quantità 0 in Aggiungi crea un articolo esaurito; quantità non valida blocca il salvataggio
- 22/11 · r. 48 · M03 — Vendita di articolo a quantità dalle schermate rapide: 1 unità al prezzo di listino
- 22/11 · r. 53 · M04 — «Movimenta» anche nella Scheda dei pezzi unici; il primo movimento li rende a quantità
- 22/11 · r. 54 · M04 — Causale facoltativa e proposta per tipo; lo scarico dalla Scheda non chiede prezzo
- 22/11 · r. 62 · M06 — In Aggiungi «Scorta minima» compare solo dopo la quantità; assente per i pezzi unici
- 22/11 · r. 63 · M06 — Scorta minima vuota o 0 vuol dire nessun avviso; non valida blocca il salvataggio
- 22/11 · r. 64 · M06 — Un avviso di scorta scartato riappare quando il prodotto torna sopra la scorta
- 22/11 · r. 65 · M06 — Riga «Scorta minima» nella Scheda; nessun filtro «Da riordinare» in più
- 22/11 · r. 66 · M07 — La Conta elenca solo gli articoli a quantità; i pezzi unici restano all'Audit
- 22/11 · r. 67 · M07 — Nella Conta la quantità vuota vuol dire non contato; lo 0 va scritto
- 22/11 · r. 68 · M07 — Articoli trovati dove non attesi non entrano nella Conta: si usa Movimenta, Rettifica
- 22/11 · r. 69 · M07 — Un articolo contato uguale alla giacenza non lascia traccia
- 22/11 · r. 70 · M07 — La quantità contata è assoluta e si applica alla conferma; tutte le posizioni sceglibili
- 22/11 · r. 71 · M09 — Carico e Scarico dell'Azione rapida aprono la stessa finestra «Movimenta» della Scheda
- 22/11 · r. 72 · M09 — Carico e Scarico per ogni prodotto disponibile, anche per i pezzi unici
- 22/11 · r. 73 · M09 — Nell'Azione rapida la posizione col nome e la giacenza; «Venduto» scarica 1 pezzo
- 22/11 · r. 75 · M10 — Scarico con causale Vendita: prezzo per unità facoltativo; vuoto vale il listino
- 22/11 · r. 76 · M10 — La vendita rapida resta senza contatto; al cliente si vende con Scarico, causale Vendita
- 22/11 · r. 77 · M10 — Un contatto usato in un movimento non si elimina, si può solo modificare
- 22/11 · r. 78 · M10 — I movimenti di un prodotto eliminato per sempre contano ancora come uso del contatto
- 22/11 · r. 79 · M10 — Doppione di contatto controllato per tipo; telefono ed email testo libero, non toccabili
- 22/11 · r. 80 · M10 — Pillole del contatto solo per carico e scarico, prime 6, senza filtro per tipo
- 22/11 · r. 81 · M10 — Nome del contatto a schermo e nel report, non in testi condivisi e PDF
- 22/11 · r. 82 · M10 — Fornitori e clienti: modulo dietro «Nuovo contatto», scheda del contatto in finestra sull'elenco
- 22/11 · r. 83 · M10 — I contatti stanno solo sul dispositivo, per spazio, fuori dalla copia cloud
- 22/11 · r. 85 · C1 — Le schermate creano un solo livello di sottocategorie
- 22/11 · r. 86 · C1 — Categoria con sottocategorie o prodotti non si elimina; doppione rifiutato solo allo stesso livello
- 22/11 · r. 89 · C1 — Indirizzi e chiavi di categorie e tipi di pelle invariati; rinominato solo il codice
- 22/11 · r. 90 · C1 — Righe corte con «categoria · tipo di pelle»; nome completo in Scheda, PDF, etichetta
- 22/11 · r. 91 · C1 — Inventario con pillole delle categorie principali e seconda fila per le sottocategorie
- 23/11 · r. 118 · GAL — Nella Scheda prezzo 0 mostrato «0 €»; foto non caricata mostra «Foto non disponibile»
- 24/11 · r. 203 · S2 — Altezza non nel testo condiviso né nel PDF della Scheda, solo a schermo
- 24/11 · r. 204 · CAT1 — «Sposta ed elimina»: eliminando una categoria con prodotti si chiede dove spostarli
- 24/11 · r. 205 · CAT1 — «Sottocategoria di» diventa «Dove sta»; sottocategoria nuova da «+ Sottocategoria» sulla principale
- 24/11 · r. 206 · CAT1 — «Pellicce» predefinita in ogni spazio nuovo non toccata: domanda aperta per l'utente
- 24/11 · r. 207 · CAT1 — Scelte minori di CAT1: scaffale controllato prima dei prodotti, albero, conferma, «Dove sta»

### Area 03 - Scaffali (39)

Nota dell'area: [[Area 03 - Scaffali]].

- 23/11 · r. 95 · S1a — La posizione di uno scaffale si sceglie alla creazione e poi non cambia
- 23/11 · r. 96 · S1a — Uno scaffale con prodotti non si elimina, contando anche venduti e nel cestino
- 23/11 · r. 98 · S1a — Lo scaffale si vede in Scheda, card e Scanner, non nei testi condivisi
- 23/11 · r. 99 · S1a — Scaffali proposti per un pezzo unico: prima quelli della sua categoria, poi i generici
- 23/11 · r. 100 · S1a — Cambiare la categoria di un prodotto non toglie lo scaffale; cambiare posizione sì
- 23/11 · r. 101 · S1a — Nome dello scaffale unico nella posizione; codice unico contro prodotti, posizioni, categorie, scaffali
- 23/11 · r. 102 · S1a — Il tag NFC dello scaffale è testo libero, solo memorizzato
- 23/11 · r. 103 · S1a — Gli scaffali stanno solo sul dispositivo, per spazio, fuori dalla copia cloud
- 23/11 · r. 105 · S1a — Un codice di scaffale letto in Spostamento rapido o Audit non è una destinazione
- 23/11 · r. 106 · S1a — Uno scaffale sconosciuto al dispositivo resta sul prodotto finché non si tocca la posizione
- 24/11 · r. 158 · S1b — Chiavi della giacenza nella forma posizione/idScaffale
- 24/11 · r. 159 · S1b — Confine di S1b: giacenza a quantità sugli scaffali; fuori capacità, blocchi, scaffale come destinazione
- 24/11 · r. 160 · S1b — Lo scaffale sul prodotto resta dei soli pezzi unici; la giacenza resta sullo scaffale
- 24/11 · r. 161 · S1b — Senza scelta dello scaffale: si sposta tutta la posizione; si vende prima senza scaffale
- 24/11 · r. 162 · S1b — Conta sul totale della posizione, scaffali compresi; rettifiche prima sulla parte senza scaffale
- 24/11 · r. 163 · S1b — In Movimenta una fila «Scaffale» dopo la posizione, solo se ha scaffali
- 24/11 · r. 165 · S1b — Letture con gli scaffali: Scheda, nomi «Magazzino › A1», scaffale con giacenza non eliminabile
- 24/11 · r. 166 · S1b — Pezzo unico con scaffale di un'altra posizione letto senza scaffale; quello sconosciuto resta
- 24/11 · r. 167 · S1b — Correzioni del revisore su chiavi con «/», rettifica della Conta e partenza in Movimenta
- 24/11 · r. 191 · S2 — La barra appendiabiti si misura in grucce, con peso massimo e altezza libera
- 24/11 · r. 192 · S2 — Le misure dello scaffale si chiamano Lunghezza, Profondità, Altezza invece di larghezza
- 24/11 · r. 196 · S2 — Percentuale di riempimento per difetto; fasce di colore; «Pieno» solo da 100
- 24/11 · r. 197 · S2 — «Quanti ne entrano» è il minimo tra pezzi, peso e volume calcolabili
- 24/11 · r. 198 · S2 — Nella Scheda «Spazio sullo scaffale» mostra solo gli scaffali dove sta il prodotto
- 24/11 · r. 200 · S2 — Alla creazione dello scaffale il codice vuoto si crea da solo; in Modifica no
- 24/11 · r. 201 · S2 — Categoria dello scaffale a tendina al posto delle pillole
- 24/11 · r. 202 · S2 — Misure del ripiano scritte per esteso; accanto alla barra solo la percentuale
- 24/11 · r. 217 · S3 — Un articolo in kg o metri conta 1 pezzo sullo scaffale
- 24/11 · r. 218 · S3 — Avviso dall'80% con percentuale per difetto; il blocco guarda la quantità vera
- 24/11 · r. 220 · S3 — Confine di S3: avviso, blocco, proposta e scaffale come destinazione; fuori Chat e quantità
- 24/11 · r. 221 · S3 — In Conta, Audit «Sposta qui», import e rettifica niente blocco, solo «oltre il limite»
- 24/11 · r. 222 · S3 — Le posizioni con capienza bloccano come gli scaffali, senza «Usa comunque»
- 24/11 · r. 223 · S3 — Scaffale proposto: stessa posizione, prima la categoria, poi i generici, il più libero
- 24/11 · r. 224 · S3 — In Spostamento rapido ed esecuzione la proposta sposta solo l'articolo bloccato
- 24/11 · r. 225 · S3 — Scaffale come destinazione: evento «spostato» o cambio di scaffale; a quantità tutta la giacenza
- 24/11 · r. 226 · S3 — In Modifica il controllo scatta solo cambiando scaffale o posizione
- 24/11 · r. 227 · S3 — Testi di avviso e blocco: «A1 sarà pieno all'85%», «Non entra in A1»
- 24/11 · r. 228 · S3 — Se bloccano scaffale e posizione vince la posizione; ogni proposta si ricontrolla
- 24/11 · r. 229 · S3 — La proposta si cerca con la merce che arriverebbe davvero in ogni posto

### Area 04 - Codici etichette NFC e scanner (24)

Nota dell'area: [[Area 04 - Codici etichette NFC e scanner]].

- 22/11 · r. 28 · C02 — In Modifica il link GS1 resta uguale anche se cambia il dominio
- 23/11 · r. 119 · COD — La Modifica non crea e non riscrive mai il link GS1, nemmeno cambiando SKU
- 23/11 · r. 120 · COD — Ordine e regole del lettore unico; con più cose sullo stesso codice chiede quale
- 23/11 · r. 121 · COD — Uno scaffale letto dove serve una posizione vale la sua posizione
- 23/11 · r. 123 · COD — «Scrivi il codice» in ogni lettore, con campo che resta aperto dopo ogni codice
- 23/11 · r. 124 · COD — Codice nuovo già usato rifiutato; doppione già salvato solo segnalato, senza bloccare
- 23/11 · r. 125 · COD — Ricerca per SKU del contesto solo per import CSV e Chat; «Scansionato» dallo Scanner
- 23/11 · r. 126 · COD — Nei lettori in fila un timer solo per il messaggio; prove rimaste sul telefono
- 24/11 · r. 236 · ETI — Formati di etichetta segnaposto: foglio A4, rotolo, etichetta singola; formato ricordato per spazio
- 24/11 · r. 237 · ETI — Confine di ETI: etichette locali, finestra del codice, PDF; fuori NFC e GS1 conforme
- 24/11 · r. 238 · ETI — Nella Scheda il blocco GS1 diventa «Codice ed etichetta»; il QR porta lo SKU
- 24/11 · r. 239 · ETI — Dopo la creazione di posizione, categoria o scaffale si apre «Codice ed etichetta»
- 24/11 · r. 240 · ETI — Codice creato da solo per posizioni e categorie, deterministico, mai uno già usato
- 24/11 · r. 241 · ETI — Il codice si cambia nella finestra del codice; quello della categoria non si toglie
- 24/11 · r. 242 · ETI — «Stampa le etichette» della selezione in alto, accanto a «Seleziona Tutto»
- 24/11 · r. 243 · ETI — Sul web stampa di etichetta e PDF in una finestra propria; «Condividi» dà l'HTML
- 24/11 · r. 244 · N1 — Confine di N1: collega e scrivi tag, lettura dei tag; fuori «Leggi più tag»
- 24/11 · r. 245 · N1 — Lettura di un tag: prima l'UID collegato, poi il testo; mai due cose
- 24/11 · r. 246 · N1 — «Scrivi tag NFC» scrive lo SKU come testo; ai prodotti non si collegano tag
- 24/11 · r. 247 · N1 — «Programma tag» tolto dal prodotto; al suo posto «Scrivi tag NFC» in un tocco
- 24/11 · r. 248 · N1 — Silenziatore «Zittisci Android con l'app aperta» come interruttore, spento in partenza
- 24/11 · r. 249 · N1 — Scanner e NFC: scelta Fotocamera, NFC o tutti e due; sul web una riga
- 24/11 · r. 250 · N1 — «Collega un tag» accanto a «Scrivi tag NFC», non sotto «Avanzate»
- 25/11 · r. 253 · Unione 2 — Sul web le righe NFC di «Codice ed etichetta» si vedono attenuate, senza effetto

### Area 05 - Foto (5)

Nota dell'area: [[Area 05 - Foto]].

- 22/11 · r. 33 · C12 — Foto facoltativa anche in Modifica, con conferma «Salva senza foto»
- 23/11 · r. 114 · GAL — Galleria in componente unico; frecce nascoste a inizio e fine; tastiera solo in Scheda
- 23/11 · r. 115 · GAL — In Aggiungi e Modifica comandi sotto la foto: sposta, metti come principale, elimina
- 23/11 · r. 116 · GAL — Fila di miniature nella Scheda sotto la foto; il visore segue la galleria
- 23/11 · r. 117 · GAL — Il riordino scrive «Foto riordinate» in Cronologia; percorsi cloud lunghi quanto le foto

### Area 06 - Import export e backup (18)

Nota dell'area: [[Area 06 - Import export e backup]].

- 22/11 · r. 30 · C06 — L'export CSV esclude il cestino e scrive la cartella per nome
- 22/11 · r. 39 · M01 — Nel CSV la colonna si chiama «Categoria»; l'import legge anche «Tipo Pelle»
- 22/11 · r. 52 · M03 — Fino a M08 l'export CSV non porta unità e giacenza
- 22/11 · r. 55 · M08 — Nel CSV la Giacenza usa gli id delle posizioni, con la principale per prima
- 22/11 · r. 56 · M08 — All'import Giacenza vuota vuol dire pezzo unico; Giacenza non valida salta la riga
- 22/11 · r. 57 · M08 — All'import una riga con Giacenza è sempre «disponibile», qualunque sia lo Status
- 22/11 · r. 58 · M08 — I report usano i nomi; il report movimenti ha in più Unità, Prezzo, Contatto
- 22/11 · r. 59 · M08 — Report giacenze: riga per prodotto e posizione; «Sotto scorta» solo se strettamente sotto
- 22/11 · r. 60 · M08 — Report movimenti: solo eventi di giacenza, senza vendite e spostamenti dei pezzi unici
- 22/11 · r. 61 · M08 — Il backup su Google Drive tiene le colonne vecchie, senza Cartella né giacenza
- 22/11 · r. 87 · C1 — Nel CSV la sottocategoria sta nella colonna «Categoria» col nome completo «Pellicce › Visone»
- 22/11 · r. 88 · C1 — Il report giacenze ha una colonna nuova «Tipo di pelle» dopo «Categoria»
- 22/11 · r. 94 · C1 — Nel backup Drive cambia solo il nome della colonna «Tipo di pelle»
- 23/11 · r. 97 · S1a — Nel CSV la colonna «Scaffale» è l'ultima; l'import lo cerca per nome nella posizione
- 23/11 · r. 111 · C2 — Nel CSV dei prodotti la colonna «Tipo di pelle» resta l'id
- 24/11 · r. 164 · S1b — Nel CSV la Giacenza porta le chiavi con lo scaffale; scaffale sconosciuto: riga saltata
- 24/11 · r. 195 · S2 — Nel CSV dei prodotti la colonna «Altezza» è l'ultima, dopo «Scaffale»
- 24/11 · r. 252 · Unione 2 — Il PDF della Scheda legge nome e opzioni dei campi dal registro

### Area 07 - Automazioni (16)

Nota dell'area: [[Area 07 - Automazioni]].

- 22/11 · r. 16 — Corretti anche gli hook di esecuzione automazioni e Azione rapida, fuori dal ticket 09
- 22/11 · r. 50 · M03 — Audit e capienza dello Spostamento rapido contano solo ciò che ha giacenza lì
- 23/11 · r. 122 · COD — Un prodotto nel cestino si rifiuta alla lettura in tutte e 5 le automazioni
- 23/11 · r. 127 · ESE — Confine di ESE: punti 1-5 del ticket 29; fuori passi nuovi, conta, capienza
- 23/11 · r. 128 · ESE — Un passo rifiutato ferma la catena di quel prodotto; i passi già fatti restano
- 23/11 · r. 129 · ESE — Per le note in fila il contesto dà la copia più recente del prodotto
- 23/11 · r. 130 · ESE — «Imposta Campo» sceglie tra i campi personalizzati e salva nel prodotto, non nelle note
- 23/11 · r. 131 · ESE — Un'automazione salvata si blocca all'avvio solo se non inizia con una lettura
- 23/11 · r. 132 · ESE — «Usa l'ultima posizione scansionata» resta spenta senza un «Scansiona Posizione» prima
- 23/11 · r. 133 · ESE — Finestra del prezzo dell'esecuzione: prezzi con la virgola, errore se non valido, «Annulla»
- 23/11 · r. 134 · ESE — Audit con tutte le posizioni; ricerca da 7 posizioni in su; titolo nuovo
- 23/11 · r. 135 · ESE — Dall'Azione rapida di una posizione Audit e Spostamento rapido partono da quella posizione
- 23/11 · r. 136 · ESE — Eliminando una posizione usata da un'automazione si avvisa, senza bloccare
- 23/11 · r. 137 · ESE — L'uso di un'automazione si conta a ogni apertura; passo sconosciuto mostrato come tale
- 23/11 · r. 139 · ESE — Prodotto già nella posizione di «Sposta in» non è rifiuto; valuta salvata come numero
- 23/11 · r. 149 · VAL — «Imposta Campo» salva id e numeri come Modifica; nel passo resta il testo scritto

### Area 11 - Chat (18)

Nota dell'area: [[Area 11 - Chat]].

- 23/11 · r. 157 · IND — Il database della Chat nasce alla prima card di prodotti; filtro per auth/callback
- 2/12 · r. 254 · CHAT2 — Strada tra i telefoni: Supabase Realtime broadcast su canali pubblici, senza tabelle
- 2/12 · r. 255 · CHAT2 — Il servizio non conserva niente: il messaggio arriva solo con l'app aperta
- 2/12 · r. 256 · CHAT2 — Cifratura con tweetnacl, chiavi fisse per telefono, senza segretezza in avanti
- 2/12 · r. 257 · CHAT2 — Chi trasporta vede solo casella, chiave pubblica del mittente, lunghezza e ora
- 2/12 · r. 258 · CHAT2 — Chiunque abbia la chiave pubblica dell'app può riempire una casella di buste finte
- 2/12 · r. 259 · Ticket 37 — Telefono perso o cambiato: i messaggi non tornano, colleghi da ricollegare col QR
- 2/12 · r. 260 — Un operatore nuovo in un gruppo vede solo i messaggi da quando entra
- 2/12 · r. 261 — Un operatore tolto non riceve più niente; i messaggi di prima gli restano
- 2/12 · r. 262 — Il titolare legge solo le conversazioni in cui è dentro
- 2/12 · r. 263 — Nessun avviso di nuovo messaggio ad app chiusa in questa versione
- 2/12 · r. 264 — Chiamate di gruppo non toccate
- 2/12 · r. 265 — Card vive (prodotti, compiti) assenti in questa versione
- 2/12 · r. 266 — Ricerca nei messaggi solo sul telefono; la casella non c'è ancora
- 2/12 · r. 267 · CHAT2 — I gruppi li crea chiunque; solo chi l'ha creato cambia nome e membri
- 2/12 · r. 268 · CHAT2 — L'identità in chat è la chiave pubblica del telefono; il nome viene da Accesso
- 2/12 · r. 269 · CHAT2 — Vecchia chat demo tolta; i suoi dati restano dove sono, non letti
- 2/12 · r. 300 — In chat la conversazione si accorcia quando sale la tastiera, anche su Android

### Area 13 - Team operatori e profilo (22)

Nota dell'area: [[Area 13 - Team operatori e profilo]].

- 24/11 · r. 230 · ACC1 — Il ruolo del telefono si cambia sempre da Accesso; la tabella solo il Titolare
- 24/11 · r. 231 · ACC1 — Permessi applicati solo in 6 punti; automazioni, Chat e altre azioni restano libere
- 24/11 · r. 232 · ACC1 — Un'azione non permessa resta visibile, attenuata e senza effetto, con il motivo
- 24/11 · r. 235 · ACC1 — Inviti e cambio di spazio tolti da Impostazioni perché codice morto
- 2/12 · r. 273 — Il team vive nel motore della chat, salvato per spazio
- 2/12 · r. 274 — Il ruolo dato dal titolare vince su quello scelto in Accesso
- 2/12 · r. 275 — Invito con codice SFTEAM1 (QR, testo, link), valido 24 ore e una persona
- 2/12 · r. 278 — Telefono del titolare perso: il team non si recupera, si ricrea e si rinvita
- 2/12 · r. 280 — Colleghi del vecchio QR della chat: non si scrive finché non entrano nel team
- 2/12 · r. 283 — Foto del profilo a 320 px, mandata cifrata a tutti i colleghi del team
- 2/12 · r. 286 — Parole della schermata Team: «Fuori dal negozio», «Non collegato»
- 2/12 · r. 287 — «In linea» e «Ultimo accesso»: un «ci sono» ogni 30 s; pallino sull'avatar
- 2/12 · r. 291 — Parole senza «negozio»: «stessa rete Wi-Fi», «da remoto, via internet», «Rete locale»
- 2/12 · r. 292 — Team: una riga per persona, senza pillole; dettagli nella scheda a fondo pieno
- 2/12 · r. 294 — Tre stati: «In linea», «Raggiungibile», fuori linea con «Ultimo accesso»
- 2/12 · r. 296 — Foto del profilo dal selettore di sistema, senza chiedere il permesso delle foto
- 2/12 · r. 297 — Foto del profilo nuove a 480 px; quelle vecchie segnalate come a bassa risoluzione
- 2/12 · r. 299 — Ogni «ci sono» dice se l'app è aperta o in secondo piano
- 2/12 · r. 302 — In un team il ruolo si vede in Accesso ma non si cambia
- 2/12 · r. 307 — Tre permessi nuovi decisi dal Titolare; vale la tabella del suo telefono
- 2/12 · r. 308 — Chi non è titolare manda una richiesta; il telefono del Titolare la esegue
- 2/12 · r. 309 — Testi «In linea da…», «Ultimo accesso…»; «Mai collegato» diventa «Non ancora collegato»

### Area 15 - Rete e telefoni (34)

Nota dell'area: [[Area 15 - Rete e telefoni]].

- 2/12 · r. 270 — Consenso da lontano in due forme: dato prima dal titolare o chiesto dall'operaio
- 2/12 · r. 271 — Internet tra due telefoni solo se tutti e due hanno il permesso
- 2/12 · r. 272 — Interruttore «Internet» per telefono, acceso in partenza
- 2/12 · r. 276 — Wi-Fi del negozio: porta fissa 47821, colleghi cercati agli indirizzi noti o sulla rete
- 2/12 · r. 277 — Niente ponte tra Wi-Fi e internet: un telefono non gira i messaggi altrui
- 2/12 · r. 279 — Tra i telefoni del team passano solo chat e team, non prodotti né backup
- 2/12 · r. 282 — Chi rientra dopo essere stato tolto riparte senza permesso «Fuori dal negozio»
- 2/12 · r. 285 — Sul Wi-Fi un «ci sei?» ogni 10 s; «Non collegato» dopo 30 s
- 2/12 · r. 293 — «Cerca i colleghi sul Wi-Fi» sempre toccabile e sempre con una risposta
- 2/12 · r. 295 — Servizio Android «Raggiungibile con l'app chiusa», acceso in partenza, tiene sveglio il processore
- 2/12 · r. 298 — L'app web entra nel team col codice e parla solo via internet
- 2/12 · r. 301 — Il computer non usa il Wi-Fi: parla solo via internet, col permesso da remoto
- 2/12 · r. 303 — Il servizio Android manda un battito ogni 30 s per «ci sono» e Wi-Fi
- 2/12 · r. 304 — Wi-Fi senza dipendere dai timer: chiamate, ricerche appese e prese si liberano
- 2/12 · r. 305 — Tolta da Impostazioni la voce «Rete locale»; icona nuova per Team e collegamento
- 2/12 · r. 306 — «Riprova adesso» compare solo se un collega sul Wi-Fi non è collegato
- 2/12 · r. 311 — La rete del team non usa WatermelonDB né il vecchio centro: dati in AsyncStorage
- 2/12 · r. 312 — Versione per campo: vince l'ora ibrida più alta, campo per campo
- 2/12 · r. 313 — Vettori per autore invece di un registro infinito; registro con le ultime 500 modifiche
- 2/12 · r. 314 — Dopo ogni unione la giacenza si ricalcola dai movimenti; sotto zero resta 0
- 2/12 · r. 315 — Corsie: chat e controllo, modifiche piccole, Cronologia, foto a pezzi
- 2/12 · r. 316 — Ponte: i dati seguono le regole del tratto; la chat quelle tra le persone
- 2/12 · r. 317 — Si accettano modifiche solo da persone attive con ruolo diverso da «Solo lettura»
- 2/12 · r. 318 — La prima unione parte solo dopo una scelta sul telefono, con copia di riserva
- 2/12 · r. 319 — Il team usa lo spazio locale del telefono; il cloud dell'account continua come prima
- 2/12 · r. 320 — Prima unione automatica: sceglie solo chi ha già dati suoi
- 2/12 · r. 321 — Protezione dagli elenchi vecchi: per 10 s una modifica arrivata non si cancella
- 2/12 · r. 322 — «Ripristina» aggiunge le righe della copia e non toglie quelle di adesso
- 2/12 · r. 323 — Foto sul Wi-Fi scritte nello stesso percorso dell'altro telefono, a pezzi
- 2/12 · r. 324 — Nuovo ordine delle corsie: controllo, tempo reale, schede, chat, recupero, foto
- 2/12 · r. 325 — Chi entra prende i dati del team, chi viene tolto li perde
- 2/12 · r. 326 — Freno su internet: massimo di buste al secondo per telefono, per il piano Free
- 2/12 · r. 327 — Inoltro senza doppioni: una modifica va solo ai colleghi che l'autore non raggiunge
- 2/12 · r. 328 — Schermata «Rete del team» solo per il titolare, con stato, grafico e code

### Area 16 - Accesso cloud e primo avvio (1)

Nota dell'area: [[Area 16 - Accesso cloud e primo avvio]].

- 22/11 · r. 27 · Ticket 10 — Nessun cambio a cloud, Drive e mesh; campi nuovi solo facoltativi

### Area 17 - Cronologia (5)

Nota dell'area: [[Area 17 - Cronologia]].

- 22/11 · r. 51 · M03 — Il testo degli eventi di giacenza in Cronologia e Scheda arriva già con M03
- 22/11 · r. 93 · C1 — Le righe «modificato» già in Cronologia restano col testo di allora
- 23/11 · r. 104 · S1a — In Cronologia il cambio di scaffale col nome; uno spostamento lo toglie senza riga
- 24/11 · r. 233 · ACC1 — L'autore di un evento è un'istantanea: rinominare il profilo non cambia gli eventi
- 24/11 · r. 234 · ACC1 — L'autore in Cronologia è dichiarato, non verificato; i permessi locali non fermano chi aggira

### Area 18 - Notifiche suoni e permessi (1)

Nota dell'area: [[Area 18 - Notifiche suoni e permessi]].

- 2/12 · r. 281 — Alzando il target ad Android 17 servirà il permesso della rete locale

### Area 26 - Interfaccia (32)

Nota dell'area: [[Area 26 - Interfaccia]].

- 22/11 · r. 7 — Ordine degli stili nel selettore Aspetto, con «Attuale rifinito» predefinito per primo
- 22/11 · r. 8 — Le icone nuove valgono ovunque per nome, anche per la Larghezza in Aggiungi
- 22/11 · r. 9 — Il contenuto delle schede non passa sotto la barra in basso
- 22/11 · r. 10 — Titoli delle sezioni predefinite del layout con iniziale maiuscola solo a schermo
- 22/11 · r. 11 — Barra di navigazione di Android: cambia solo il colore dei pulsanti, non il fondo
- 22/11 · r. 12 — iOS resta senza i caratteri nuovi e usa quello di sistema
- 22/11 · r. 13 — Pillole dei valori nella Scheda col colore tenue dell'accento, non coi ruoli delle pillole
- 22/11 · r. 17 — Riquadro del Cestino in Impostazioni con rosso fisso, non quello d'errore del tema
- 22/11 · r. 19 · F00 — Sul web gli avvisi dell'app diventano finestre del browser (alert, confirm, prompt)
- 22/11 · r. 41 · M01 — Pillole delle categorie in Aggiungi e Modifica a capo invece che a scorrimento
- 22/11 · r. 49 · M03 — «Esaurito» usa i colori dell'etichetta «Venduto»
- 22/11 · r. 74 · P31 — La pagina web ha un modello proprio in italiano, con traduzione automatica disattivata
- 23/11 · r. 107 · C2 — Dopo un indirizzo aperto o ricaricato la freccia Indietro torna alla scheda madre
- 23/11 · r. 109 · C2 — Team sul web avvia l'host anche aprendo o ricaricando l'indirizzo settings/team
- 23/11 · r. 110 · C2 — «Vedi prodotti» e «Return Home» tornano alla barra delle schede già aperta
- 23/11 · r. 151 · IND — Confine di IND: punti 2-7 del ticket 28; fuori icone e tasto sulle finestre
- 23/11 · r. 152 · IND — Conta col tasto Indietro di sistema: un passo indietro; chiede se ci sono quantità
- 23/11 · r. 153 · IND — Sul web, se Indietro è bloccato nella Conta, l'indirizzo si rimette avanti
- 23/11 · r. 154 · IND — Nella Conta il passo indietro vale solo con la Conta in primo piano
- 23/11 · r. 155 · IND — «Torna all'inventario» in «Prodotto non trovato» apre la Home sulla barra delle schede
- 23/11 · r. 156 · IND — Etichetta della freccia nativa «Indietro»; non provato sul telefono
- 24/11 · r. 208 · Unione 1 — Restano due tendine distinte (categoria dello scaffale e campi a scelta) fino a UX1-0
- 24/11 · r. 210 · UX1-0 — Confine di UX1-0: binario a tutta riga, finestra dal basso comune, bordo di Minimal
- 24/11 · r. 212 · UX1-0 — Finestra dal basso unica; sul web Indietro del browser la chiude
- 24/11 · r. 213 · UX1-0 — Binario comune fino al bordo dello schermo, con l'ultima pillola tagliata
- 24/11 · r. 214 · UX1-0 — Bordo di campi e pillole di Minimal più scuro (#E7E6E3)
- 24/11 · r. 216 · UX1-0 — Correzioni del revisore su binario e Sheet; tre difetti rari non corretti
- 24/11 · r. 251 · Unione 2 — Le finestre di S3, ETI, N1 e ACC1 restano fuori dalla finestra comune
- 2/12 · r. 284 — Riaprendo l'app si riparte dalla Home, non dal vecchio link
- 2/12 · r. 288 — La barra delle schede galleggia semitrasparente sopra il contenuto in tutti gli stili
- 2/12 · r. 289 — Home senza i tre riquadri delle statistiche; i numeri restano nei filtri
- 2/12 · r. 290 — Schermate senza barra con bordo sicuro anche in basso

### Metodo di lavoro, prove e documenti (9)

- 22/11 · r. 18 — Eccezione alla regola «console senza errori» per un messaggio del database sul web
- 22/11 · r. 20 — Prova delle funzioni divisa in 4 aree affidate a 4 subagenti in parallelo
- 22/11 · r. 21 — Mappa del gestionale (ticket 01-10) decisa dall'agente invece che con l'utente
- 22/11 · r. 37 — Lavoro continuato nella stessa sessione; la sessione nuova è solo proposta come scheda
- 23/11 · r. 138 · ESE — Nel collaudo CF-F7 «tre note presenti» vuol dire nota esistente più due tag
- 24/11 · r. 188 · EDC — Nelle prove il clic apre da solo le tendine chiuse
- 24/11 · r. 215 · UX1-0 — Prove aggiornate: in colonna Posizione e Categoria sono binari, non tendine
- 24/11 · r. 219 · S3 — Difetto «-10% dello spazio» non riprodotto; aggiunto solo un test
- 2/12 · r. 310 — Branch della rete tagliato da correzioni-team-home, non da invito-team

Fonti: [DECISIONI_DA_RIVEDERE.md](../piani%20di%20implementazione/DECISIONI_DA_RIVEDERE.md) (322 righe contate con uno
script il 3/12), [da-fare-3-dicembre.md](../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md),
[NOTTE_22_23.md](../piani%20di%20implementazione/NOTTE_22_23.md) (regola 4: l'opzione più semplice e reversibile).

Consulta [[Syncro Flow - Continuità]] per le decisioni prese dall'utente.
