---
title: "Syncro Flow - Mappa"
kind: "panoramica"
status: "active"
project: "syncro-flow"
type: "index"
updated: "2026-12-02T14:33:16.067545+01:00"
sources: {"AGENTS.md": "f4c19deb549eae82b6a05357eb5f87d189f4ad85b219ba04fedde5da89538e33", "CHANGELOG.md": "b09b9aa7a54066371be18b7d745316fff49462f9efd952ac11731248c14fdc78", "CLAUDE.md": "66f799e5b52e3407f58a053c2cacf9bd2cee37003b1378ceed584522677c476b", "PROJECT.md": "feb5ddad49544a9d8871470c423f99c9f944602e30f7fe86969d3c410ee43d74", "README.md": "139bcebcc346be372c35d8f202518ff749364cae8f4e185e13715bfdefdbdc76"}
---
# Syncro Flow - Mappa

Gestionale di magazzino in React Native 0.81 + React 19 (versione web con Expo), offline sul telefono, cloud Supabase e Google Drive facoltativi. `syncro_flow_flutter/` è un altro prodotto e non si tocca.

## Stato del progetto (2 dicembre 2026, `main` a `97d5260`)

- Inventario e magazzino completi per l'uso di base: pezzi unici e quantità, movimenti, conta, scaffali con capienza, CSV e report.
- Campi e moduli con Layout Builder; Suoni e notifiche con modulo nativo.
- Accesso facoltativo: «Accedi con Google» accende il cloud dello spazio, mai provato su due telefoni.
- Chat cifrata prima versione e Team (invito, ruoli e permessi del titolare, in linea / ultimo accesso), provati su S25 Ultra, Poco X3 Pro e computer. jest 916/916, tsc 0.
- **Manca**: l'inventario non passa ancora tra i telefoni del team (NET1).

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
