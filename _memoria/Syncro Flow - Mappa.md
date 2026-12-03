---
title: "Syncro Flow - Mappa"
kind: "panoramica"
status: "active"
project: "syncro-flow"
type: "index"
updated: "2026-12-03T09:58:55.999425+01:00"
sources: {"AGENTS.md": "f4c19deb549eae82b6a05357eb5f87d189f4ad85b219ba04fedde5da89538e33", "CHANGELOG.md": "8400b4789167b0ada7461368c1f36b795401afe9f8bae02c640448cfa67193a8", "CLAUDE.md": "66f799e5b52e3407f58a053c2cacf9bd2cee37003b1378ceed584522677c476b", "PROJECT.md": "ebd6f6537976b90af212fc5d2fdabaf89ebf78984b672af9fc8f2dbce319ed1d", "README.md": "139bcebcc346be372c35d8f202518ff749364cae8f4e185e13715bfdefdbdc76"}
---
# Syncro Flow - Mappa

Gestionale di magazzino in React Native 0.81 + React 19 (versione web con Expo), offline sul telefono, cloud Supabase e Google Drive facoltativi. `syncro_flow_flutter/` è un altro prodotto e non si tocca.

## Stato del progetto (2 dicembre 2026, `main` a `97d5260`)

- Inventario e magazzino completi per l'uso di base: pezzi unici e quantità, movimenti, conta, scaffali con capienza, CSV e report.
- Campi e moduli con Layout Builder; Suoni e notifiche con modulo nativo.
- Accesso facoltativo: «Accedi con Google» accende il cloud dello spazio, mai provato su due telefoni.
- Chat cifrata prima versione e Team (invito, ruoli e permessi del titolare, in linea / ultimo accesso), provati su S25 Ultra, Poco X3 Pro e computer. jest 916/916, tsc 0.
- **Rete del team** (2/12 pomeriggio, branch `claude/mesh-offline`, non su `main`): inventario, impostazioni e chat passano tra S25, Poco e computer in circa 3 s (Wi-Fi, internet, ponte). Codice in `src/services/sync/` e `utils/sync/`, resoconto in `funzionalita/rete-resoconto.md` del branch.
- **Bolla della chat e permessi** (3/12, su `main` e GitHub a `9fed2e6`): bolla tonda disegnata dall'app con più chat e «+»; schermata «Permessi e autorizzazioni» per tutti i telefoni Android (stato e tasto per ogni voce, compresi microfono, rete locale di Android 17, avvio automatico delle varie marche). Provata su Poco e S25.
- **Manca**: unione automatica, schermata della rete (latenza, carico), alleggerimento automatico, prove di carico e capacità misurata.

## Dove stanno le cose

- Codice della chat e del team: `utils/chat/`, `src/services/chat/`, `contexts/ChatContext.tsx`, `src/screens/team/TeamScreen.tsx`.
- Piani e prove: `piani di implementazione/` (README, PIANO_IMPLEMENTAZIONE, CRONOLOGIA, DECISIONI_DA_RIVEDERE, `funzionalita/map-4.md` e ticket in `funzionalita/issues/`).
- Grafo: `graphify-out/` (`graphify query "<domanda>"`).
- `README.md` è ancora il modello generico iniziale (parla di React Native 0.79): per stack e comandi vale `CLAUDE.md`.

Fonti: [PROJECT.md](../PROJECT.md), [CHANGELOG.md](../CHANGELOG.md), [CLAUDE.md](../CLAUDE.md), [AGENTS.md](../AGENTS.md), [README.md](../README.md).

Consulta [[Syncro Flow - Continuità]] e [[Syncro Flow - Prossimi passi]].

<!-- AI-MEMORY-VAULT:BEGIN -->
[Metodo AI Memory Vault](VAULT-INDEX.md): indice, diario e lettura obbligatoria a ogni sessione.
<!-- AI-MEMORY-VAULT:END -->
