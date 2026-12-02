# Syncro Flow (FurInventory Pro) — stato del progetto

Sintesi per riprendere il lavoro. **Non sostituisce** le fonti in `piani di implementazione/`: requisiti in
[PIANO_IMPLEMENTAZIONE.md](piani%20di%20implementazione/PIANO_IMPLEMENTAZIONE.md), registro dettagliato in
[CRONOLOGIA.md](piani%20di%20implementazione/CRONOLOGIA.md), ordine dei lavori in
[map-4.md](piani%20di%20implementazione/funzionalita/map-4.md), scelte prese senza l'utente in
[DECISIONI_DA_RIVEDERE.md](piani%20di%20implementazione/DECISIONI_DA_RIVEDERE.md). Cronologia breve in
[CHANGELOG.md](CHANGELOG.md), vault in [`_memoria/`](_memoria/VAULT-INDEX.md).

**Aggiornato:** 2 dicembre 2026, su `main` a `97d5260` (GitHub `reda10nafil/inventory`).

## Che cos'è

Gestionale di magazzino (nato per pellicce, ora per qualsiasi prodotto) in React Native 0.81 + React 19, con versione
web via Expo. Funziona offline sul telefono; cloud Supabase e Google Drive facoltativi. `syncro_flow_flutter/` è un
prodotto SaaS separato e non si tocca da qui.

## Stato attuale (2 dicembre 2026)

- **Inventario e magazzino**: prodotti a pezzo unico o a quantità, movimenti, conta, scorta minima, scaffali con
  capienza, categorie, fornitori e clienti, CSV e report (fase B e mappe 2-3, 22-25/11).
- **Campi e moduli**: Layout Builder a righe con grandezze, modelli modificabili, Modifica col modulo salvato
  (27-30/11).
- **Suoni e notifiche**: libreria di suoni per evento e modulo nativo `SyncroSound` (30/11, su `main` dal 1/12).
- **Accesso**: nessun obbligo di login (`LOGIN_ENABLED = false`); «Accedi con Google» nelle Impostazioni accende il
  cloud dello spazio (26/11).
- **Chat come WhatsApp, prima versione** (2/12): messaggi cifrati tra mittente e destinatario (tweetnacl), fila
  d'uscita, gruppi; strade Wi-Fi del negozio (`lanTransport.ts`) e internet (Supabase Realtime broadcast). Codice in
  `utils/chat/` e `src/services/chat/`.
- **Team e collegamento** (2/12): invito del titolare (QR, codice, link), ruoli e permessi decisi dal titolare,
  permesso «fuori dal negozio», foto del profilo ai colleghi, stati in linea / raggiungibile / ultimo accesso, servizio
  Android che tiene raggiungibile il telefono a schermo spento.

## Verificato

- Test automatici al 2/12: `npx tsc --noEmit` 0 errori, jest 916/916 (60 suite)
  ([invito-e-collegamento.md](piani%20di%20implementazione/funzionalita/invito-e-collegamento.md)).
- Prove su due telefoni veri (S25 Ultra titolare, Poco X3 Pro responsabile) e sul computer (app web): chat nei due
  versi con nomi e spunte; invito e ingresso nel team; permessi delegati dal titolare; Poco raggiungibile a schermo
  spento per 10 minuti; ultimo accesso corretto (versione r).
- Grafo del codice aggiornato a `97d5260` il 2/12 (7322 nodi): `graphify query` risponde su `utils/chat/engine.ts` e
  `src/services/chat/lanTransport.ts`.

**Non verificato o non provato**: «Togli dal team» e cambio di ruolo da un delegato; consumo di batteria del servizio
«Raggiungibile»; accesso Google e cloud su due telefoni (ticket 36); NFC e mesh dell'inventario su dispositivo reale.
`CRONOLOGIA.md` non ha ancora la voce del 2/12: le prove del 2/12 sono in `funzionalita/invito-e-collegamento.md` e
`funzionalita/chat-prima-versione.md`.

## Blocchi e rischi aperti

- **L'inventario non passa tra i telefoni del team** (NET1): oggi S25 e Poco hanno inventari diversi. Al primo
  collegamento non devono cancellarsi a vicenda: va chiesto all'utente se tenere l'S25, il Poco o unirli.
- Avvisi e suoni della chat assenti, anche ad app chiusa (ticket 44, CHAT5).
- Primo avvio di un telefono nuovo senza la scelta Google / invito (ACC3).
- Il computer non può usare la strada Wi-Fi dal browser (limite, non difetto).
- Molte scelte prese senza l'utente sono in `DECISIONI_DA_RIVEDERE.md`, da rivedere con lui.
- La cartella principale `D:\FurInventory Pro\inventory` è su `main` locale molto indietro rispetto a GitHub e ha file
  modificati non di queste sessioni: si lavora nei worktree `claude/*`.

## Prossimo passo

1. **NET1 — inventario uguale su tutti i telefoni del team**: prima la mappa del lavoro, poi la prima unione con la
   scelta dell'utente, poi i cambiamenti quotidiani sulle strade della chat (Wi-Fi prima, internet col permesso).
2. Poi avvisi e suoni della chat (CHAT5), poi il primo avvio (Google o invito). Ordine completo in `map-4.md`.

## Regole che valgono sempre

Niente su `main` senza il sì dell'utente; `syncro_flow_flutter/` e `app/` intoccabili; dati per spazio e campi nuovi
facoltativi, nessuna perdita; logica in `utils/` con test; voce in `CRONOLOGIA.md` a ogni cambio di stato; prove sul
telefono solo quando l'utente non lo usa.
