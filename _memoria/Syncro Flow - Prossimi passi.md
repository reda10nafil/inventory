---
title: "Syncro Flow - Prossimi passi"
kind: "piano"
status: "active"
project: "syncro-flow"
type: "reference"
updated: "2026-12-03T15:52:01.874818+01:00"
sources: {"AGENTS.md": "dc87f8d63f522f218af19055a918cc27941914c0571bc0e1fc5e505b966af7b7", "CHANGELOG.md": "3f44dd5d76524bcfa295796614fb901c359c3ec40bb59bf33eb7f8c80cba81a6", "CLAUDE.md": "2235e48521dfa56ae761155190cad4f0a2277137dc95e26acdd052b055e859bc", "PROJECT.md": "4dcfaa9d7aa73e5c1822b6255c3a1b447f7ad9d12fc8ebf77c6ce5412072c62e", "README.md": "139bcebcc346be372c35d8f202518ff749364cae8f4e185e13715bfdefdbdc76"}
---
# Syncro Flow - Prossimi passi

Ordine al 4 dicembre 2026, pomeriggio.

1. **Difetti urgenti, mappa 7** (`piani di implementazione/funzionalita/map-7-urgenti.md`): unito su `main` il 3/12 sera (`756c277`), provato sul web e sul Poco: editor dei campi, campo Foto, autore nella Scheda, avatar, due «Altezza», conferma della chat dopo il salvataggio (ticket 55); Tipo di pelle già a posto (56). Backup completo con ripristino e intervalli (59) unito su `main` il 3/12 sera (`c98a1c8`): ripristino provato sul web, backup sul Poco, Drive mai provato. **Prossimo: codici WMS standard (57), poi import rifatto (mappa 8).** Da chiedere: titolo della scheda (SKU?). Import ed export: piano nella mappa 8 (`piani di implementazione/funzionalita/map-8-import-export.md`, ticket 60-68, al posto del 58), senza CSV dell'utente: i file di prova li facciamo noi.
2. **Rete del team: unire su `main`** ([[Area 15 - Rete e telefoni]]): il 4/12 pomeriggio su `claude/rete-versioni-schermo` (contiene `claude/rete-senza-base64` e `claude/grafici-rete-moderni`) corretti gli 0,2 Mbit/s tra versioni diverse (lettore del Wi-Fi), lo schermo spento (timer JavaScript fermi) e la raffica; galleria del Poco a posto. Tutto provato su S25 e Poco con l'APK `rete9`: manca solo il sì dell'utente per unire su `main`. Poi: tre telefoni veri, telefono fuori dalla lista bianca della batteria.
2b. **Video nei prodotti** (richiesta dell'utente del 4/12): sessione `video-prodotti`, ramo da `claude/rete-versioni-schermo`; misurare i tempi tra i telefoni passando dai prodotti.
3. **Primo avvio** di un telefono nuovo (ACC3). Il backup automatico (ticket 54) è fatto col ticket 59 (all'apertura e al ritorno in primo piano).
4. Poi l'ordine di `piani di implementazione/funzionalita/map-4.md`.
5. Rivedere con l'utente [[Syncro Flow - Decisioni da rivedere]] (337 scelte, mai riviste) e le 36 domande aperte.

Fonti: [PROJECT.md](../PROJECT.md), [CHANGELOG.md](../CHANGELOG.md).
