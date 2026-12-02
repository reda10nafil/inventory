# Mappa 5 — Rete del team offline first (NET1 + ponte + corsie)

Sessione del 2 dicembre 2026, branch `claude/mesh-offline`, tagliato da `claude/correzioni-team-home-194c6e` (`97d5260`):
contiene tutto `claude/invito-team-9ed65f` più le correzioni della versione «r» già installata sui due telefoni, così
il nuovo APK non li riporta indietro. Ticket: [`issues/36-telefoni-collegati.md`](issues/36-telefoni-collegati.md)
(NET1, NET3), richiesta dell'utente del 2/12 («una rete mesh che gestisca carichi e corsie per tutta l'app»).

## Destinazione

Ogni telefono del team ha tutta l'app e lavora sempre, anche senza rete. Le modifiche passano da sole agli altri
telefoni: prima sul Wi-Fi del negozio (diretto, anche senza internet), da internet solo per chi ha il permesso del
titolare, e attraverso un telefono che fa da ponte. Niente doppioni, niente perdite, la chat resta veloce anche mentre
passano le foto. Provato su S25 Ultra e POCO X3 Pro.

## Che cosa c'è e che cosa si riusa (letto nel codice il 2/12)

| Pezzo | Dove | Si riusa? |
| --- | --- | --- |
| Busta cifrata `nacl.box`, chiave = identità | `utils/chat/crypto.ts` | sì, uguale |
| Fila con conferme, niente doppi | `utils/chat/engine.ts` | resta della chat; la sincronizzazione non ne ha bisogno (vedi D3) |
| Wi-Fi TCP 47821 con stretta di mano | `utils/chat/lan.ts`, `src/services/chat/lanTransport.ts` | sì, con due cornici nuove e la coda a corsie |
| Internet (Realtime broadcast) | `src/services/chat/broadcastTransport.ts` | sì, con un secondo evento `sync` |
| Strade e permessi | `contexts/ChatContext.tsx`, `utils/chat/team.ts` | sì; la strada «ponte» si aggiunge |
| Vecchio centro LAN | `src/services/meshServer.ts`, `meshSync.ts`, `src/db/sync.ts` | **no** (D1) |
| WatermelonDB | `src/db/` | **no**: l'inventario non è lì (D1) |

**L'inventario non è in WatermelonDB.** `database` lo importano solo `meshSync.ts` e una scheda della chat. I dati
veri stanno in AsyncStorage, un elenco intero per contesto e per spazio (`inventory:v1:<spazio>:products`,
`…:timeline`, `…:libraries`, `…:deleted_product_ids`, `furinventory_locations:<spazio>`, `furinventory_shelves`,
`furinventory_custom_fields`, `furinventory_layout_config`, `@furinventory_custom_automations`,
`furinventory_contacts`, `furinventory_categories` (tipi di pelle), `furinventory_gs1_config`).

## Decisioni (prese da me, da rivedere: righe del 2/12 `claude/mesh-offline` in `DECISIONI_DA_RIVEDERE.md`)

- **D1 — Non si riusano `meshServer`/`meshSync`/WatermelonDB.** La rete nuova lavora sugli elenchi che i contesti
  hanno già, e passa sulle strade della chat.
- **D2 — Modello dei dati: righe con versione per campo.** Ogni elenco condiviso è una «raccolta» di righe con id.
  Per ogni campo di ogni riga si tiene: valore, ora ibrida (HLC: millisecondi + contatore + telefono), chi l'ha
  cambiato e il numero della modifica (`autore:numero`). Vince l'ora più alta, campo per campo: due persone che
  cambiano campi diversi dello stesso prodotto non si cancellano. Una riga tolta è un campo `_del` (si può
  ricreare). Le impostazioni a oggetto unico (layout, GS1) sono una riga sola.
- **D3 — Sincronizzazione a «vettori»** invece di un registro infinito: ogni telefono sa, per ogni autore, fino a che
  numero ha già tutto. Al collegamento (e ogni minuto) i telefoni si scambiano il vettore; ognuno manda all'altro i
  campi più nuovi di quel vettore, a pacchetti. Ogni modifica parte anche subito ai collegati. Niente conferme per
  busta: un pacchetto perso lo ripara lo scambio successivo. Il registro delle modifiche (id `autore:numero`,
  raccolta, riga, campi, chi, quando) resta sul telefono per le ultime 500 modifiche, da leggere e controllare.
- **D4 — Giacenze dai movimenti.** Per un articolo a quantità la giacenza si ricalcola dagli eventi `stock` della
  Cronologia (`replayStock`, già nel codice) dopo ogni unione: due vendite fatte insieme su due telefoni danno −2, non
  −1. Una giacenza che andrebbe sotto zero resta a 0 e le due vendite restano in Cronologia.
- **D5 — Corsie.** 0: chat e controllo (vettori, «ci sono»); 1: modifiche piccole (prodotti, automazioni, campi,
  layout, impostazioni); 2: Cronologia; 3: foto e invii grossi, a pezzi da 24 KB. Sul Wi-Fi ogni collegamento ha la
  sua coda: si scrive una cornice per volta e si aspetta che sia partita; prima la corsia più alta. Una foto in corso
  fa aspettare un messaggio al massimo un pezzo. Su internet i pezzi grossi non passano: le foto vanno online da sole
  con `photoCloud` (dal 26/11) e viaggia il link.
- **D6 — Ponte.** Per i dati dell'app il ponte è automatico: B riceve le modifiche di A sul Wi-Fi e le passa a C da
  internet, perché ognuno sincronizza con tutti quelli che raggiunge. Regola: **ogni tratto** segue le regole di
  sempre (Wi-Fi sempre tra persone del team; internet solo se `netLink` vale per i due telefoni di quel tratto). Per
  la chat, che è tra due persone, la regola resta quella di prima **tra chi scrive e chi legge** (`netLink(A, C)` se
  un tratto passa da internet): il ponte gira la busta chiusa senza poterla leggere. Ogni telefono dice ogni 30 s chi
  raggiunge; se non c'è strada diretta la busta va a chi raggiunge il destinatario.
- **D7 — Chi può scrivere.** Si accettano modifiche solo da persone attive del team con un ruolo diverso da «Solo
  lettura». Tolto dal team = le sue modifiche nuove non entrano più.
- **D8 — Prima unione: niente parte senza una scelta.** Finché su un telefono non c'è una scelta registrata, la
  sincronizzazione dei dati non parte (la chat sì). Prima di unire, una copia di tutti gli elenchi condivisi va in
  AsyncStorage (`sync:backup:<ora>:…`). Le righe che c'erano prima partono con l'ora 0 + la scelta: «Porta i miei
  dati nel team» le pubblica; «Metti da parte i miei» le salva nella copia e prende quelli del team. Così vince la
  scelta, non chi ha aperto l'app per ultimo.
- **D9 — Spazio.** Il team usa lo spazio del telefono (`local` senza account). Il cloud dell'account (se acceso)
  continua come prima e riceve l'inventario unito.

## Domanda all'utente (HITL, prima di provare sui telefoni)

Prima unione tra S25 (26 prodotti veri) e Poco (22 diversi): tenere S25, tenere Poco, o unirli? Esito: vedi sotto.

## Task-graph

```
T1 hlc + replica (pura, Jest) ─┬─> T3 motore sync (puro, Jest, rete finta a 3 telefoni) ─┬─> T5 collegamento in ChatContext
T2 corsie + cornici (pura)  ───┘                                                        │        │
T4 registro dei contesti (useShared) ──────────────────────────────────────────────────┘        v
                                                    T6 prodotti, cronologia, categorie (prima unione col gate)
                                                                 │
                                       ┌─────────────────────────┼──────────────────────┐
                                       v                         v                      v
                       T7 altri elenchi (posizioni,   T8 ponte chat (relay)    T9 foto a pezzi sul Wi-Fi
                       scaffali, campi, layout,                                (corsia 3)
                       automazioni, contatti, GS1)
                                       └─────────────────────────┼──────────────────────┘
                                                                 v
                                     T10 APK + prova sui due telefoni (Wi-Fi, internet, ponte col computer, chat sotto carico)
                                                                 v
                                                      T11 resoconto e decisioni
```

Bloccanti: T6 non va sui telefoni senza la risposta alla domanda; T10 dopo T6-T9.

## Fuori da questa mappa

- Avvisi ad app chiusa, chat completa (ticket 44 / CHAT5).
- Tabelle o funzioni nuove su Supabase (`ymsnlixracwjgajldryb`): niente senza il sì dell'utente.
- Impostazioni del singolo telefono: hardware, tema, suoni, profilo, interruttori di rete.

## Non ancora chiaro (nebbia)

- Codici `LOG-<anno>-N` creati insieme su due telefoni scollegati: possono uscire uguali (gli id no).
- Pulizia del vettore quando un telefono esce per sempre dal team; tre telefoni o più sul Wi-Fi con nodi diversi.
- Contatori come `usageCount` delle automazioni: oggi vince l'ultimo, non si sommano.
