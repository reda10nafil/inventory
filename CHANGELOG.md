# Changelog — Syncro Flow (FurInventory Pro)

Cronologia breve, una voce per giornata. Il registro completo, con branch, SHA e prove, è
[piani di implementazione/CRONOLOGIA.md](piani%20di%20implementazione/CRONOLOGIA.md); lo stato attuale è in
[PROJECT.md](PROJECT.md). Voci nuove in cima, senza riscrivere le precedenti.

## 2026-12-02 — Memoria del progetto

- Creati `PROJECT.md`, `CHANGELOG.md` e il vault `_memoria/` (VAULT-INDEX, Mappa, Continuità, Prossimi passi,
  cartelle 00-03), con la stessa struttura dei progetti della raccolta. Progetto registrato in
  `~/.claude/skills/checkpoint-sessione/progetti-esterni.json` come progetto esterno.
- Grafo graphify aggiornato a `97d5260` (7322 nodi, 353 comunità, solo AST).
- Fonti lasciate dove sono: `piani di implementazione/` non è stato toccato.

## 2026-12-02 — Chat, team e collegamento dei telefoni

- Chat come WhatsApp, prima versione: motore cifrato (tweetnacl), fila d'uscita, gruppi, trasporto Supabase
  broadcast e Wi-Fi del negozio; Chat in Home con i non letti.
- Team: invito del titolare (QR, codice, link), ruoli e permessi decisi dal titolare, permesso «fuori dal negozio»,
  foto del profilo, in linea / raggiungibile / ultimo accesso, servizio Android per lo schermo spento.
- Correzioni di Home, barra delle schede, tastiera, foto del profilo. Provato su S25 Ultra, Poco X3 Pro e computer;
  jest 916/916, tsc 0. Dettagli: `funzionalita/invito-e-collegamento.md`, `funzionalita/chat-prima-versione.md`.

## 2026-12-01 — Mappa 4 e richieste del 1° dicembre

- Richieste dell'utente (chat, chiamate, telefoni collegati, automazioni, documenti, navigatore, registro dell'uso) e
  mappa 4 con i ticket 35-53. Solo documenti; Suoni e notifiche portati su `main`.

## 2026-11-30 — Suoni, campi e Scheda

- Suoni e notifiche: libreria per evento, toni generati, modulo nativo `SyncroSound`, beep forti a 48 kHz.
- Campi: Layout Builder come anteprima con grandezze e trascinamento, modelli modificabili, Scaffale accanto a
  Posizione e Categoria; Scheda e Modifica col modulo salvato; Scanner con Fotocamera e NFC separati.

## 2026-11-27 — Campi e moduli

- Layout Builder a righe, moduli per categoria, campo codice QR/a barre; CSV con «Link foto» e colonne dei campi.

## 2026-11-26 — Accesso facoltativo e cloud

- «Accedi con Google» nelle Impostazioni accende il cloud dello spazio (inventario, foto online, backup su Drive);
  nessun obbligo di accesso. Mai provato su due telefoni.

## 2026-11-22 / 2026-11-25 — Fase B, mappe 2 e 3, stili

- Cinque stili grafici scelti in Impostazioni; correzioni C01-C15 dalla prova delle funzioni sul web.
- Magazzino: pezzi unici e articoli a quantità, movimenti, conta, scorta minima, fornitori e clienti, report CSV.
- Scaffali con capienza, categorie semplici, etichette, NFC reso ovvio, accesso con profilo e autore in Cronologia.

## 2026-11-21 — Ripartenza su `main`

- Allineamento locale, versione web avviata, login Google spento (app solo locale).

## 2026-10-20 — Piano e decisioni SaaS

- Piano di implementazione, React Native v1 e Flutter v2 come SaaS separati, backup configurabili da progettare.
