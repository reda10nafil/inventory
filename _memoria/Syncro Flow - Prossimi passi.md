---
title: "Syncro Flow - Prossimi passi"
kind: "piano"
status: "active"
project: "syncro-flow"
type: "reference"
updated: "2026-12-05T01:16:47.550637+01:00"
sources: {"AGENTS.md": "dc87f8d63f522f218af19055a918cc27941914c0571bc0e1fc5e505b966af7b7", "CHANGELOG.md": "7c1888274f6bdfd6d30c8a1669f45d8ab9508a5a84ee482e5b20a2f01dd24ae6", "CLAUDE.md": "2235e48521dfa56ae761155190cad4f0a2277137dc95e26acdd052b055e859bc", "PROJECT.md": "4ee1b8a1df60930401bc8ea573467c7edf1caf6d924c8459abf4074ca77cd859", "README.md": "139bcebcc346be372c35d8f202518ff749364cae8f4e185e13715bfdefdbdc76"}
---
# Syncro Flow - Prossimi passi

Ordine al 5 dicembre 2026, notte.

1. **Difetti urgenti, mappa 7** (`piani di implementazione/funzionalita/map-7-urgenti.md`): unito su `main` il 3/12 sera (`756c277`), provato sul web e sul Poco: editor dei campi, campo Foto, autore nella Scheda, avatar, due «Altezza», conferma della chat dopo il salvataggio (ticket 55); Tipo di pelle già a posto (56). Backup completo con ripristino e intervalli (59) unito su `main` il 3/12 sera (`c98a1c8`): ripristino provato sul web, backup sul Poco, Drive mai provato. **Prossimo: codici WMS standard (57), poi import rifatto (mappa 8).** Da chiedere: titolo della scheda (SKU?). Import ed export: piano nella mappa 8 (`piani di implementazione/funzionalita/map-8-import-export.md`, ticket 60-68, al posto del 58), senza CSV dell'utente: i file di prova li facciamo noi.
2. **Rete del team** ([[Area 15 - Rete e telefoni]]): tutto su `main` e GitHub dal 4/12 sera (rete senza base64, versioni diverse, schermo spento, internet dopo un guasto, picchi per mesi e anni); dal 5/12 notte anche i grafici nell'app, le parole chiare e la prova dal cloud (provata Poco → S25 sul Wi-Fi del negozio; manca su rete mobile). Restano: tre telefoni veri, un guasto vero del modem con l'app nuova, telefono fuori dalla lista bianca della batteria. **In corso dal 5/12 sul ramo `claude/rete-dati-reali-e4e7c9` (non su `main`)**: dati reali e grafici nuovi; fatta sul computer la prova di velocità unica col cloud e il modem misurati da soli, mai provata sui due dispositivi; l'utente deve scegliere la variante dei grafici (17, 18 o 19); poi prova del gesto, registro dei trasferimenti veri, «Come viaggia» sui dati veri, ms ovunque, APK e unione.
2b. **Video nei prodotti**: su `main` dal 4/12 sera, anche il passaggio più veloce (`a368c24`, misurato: 30 s in 308-464 ms). Non provati «Gira video», il web e la compressione sul Poco; domanda aperta: video nell'archivio online.
3. **Primo avvio** di un telefono nuovo (ACC3). Il backup automatico (ticket 54) è fatto col ticket 59 (all'apertura e al ritorno in primo piano).
4. Poi l'ordine di `piani di implementazione/funzionalita/map-4.md`.
5. Rivedere con l'utente [[Syncro Flow - Decisioni da rivedere]] (429 scelte, mai riviste) e le 36 domande aperte.

Fonti: [PROJECT.md](../PROJECT.md), [CHANGELOG.md](../CHANGELOG.md).
