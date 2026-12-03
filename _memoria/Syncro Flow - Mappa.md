---
title: "Syncro Flow - Mappa"
kind: "panoramica"
status: "active"
project: "syncro-flow"
type: "index"
updated: "2026-12-03T10:38:39.923824+01:00"
sources: {"AGENTS.md": "f4c19deb549eae82b6a05357eb5f87d189f4ad85b219ba04fedde5da89538e33", "CHANGELOG.md": "8400b4789167b0ada7461368c1f36b795401afe9f8bae02c640448cfa67193a8", "CLAUDE.md": "66f799e5b52e3407f58a053c2cacf9bd2cee37003b1378ceed584522677c476b", "PROJECT.md": "3aee6c235cdef6696af67149035109a07fbaaea3c265c5f3236240f6f1e16974", "README.md": "139bcebcc346be372c35d8f202518ff749364cae8f4e185e13715bfdefdbdc76"}
---
# Syncro Flow - Mappa

Gestionale di magazzino in React Native 0.81 + React 19 (versione web con Expo), offline sul telefono, cloud Supabase e Google Drive facoltativi. `syncro_flow_flutter/` è un altro prodotto e non si tocca.

Il quadro completo, area per area, è in [[Syncro Flow - Panoramica]]. Questa nota dice solo dove stanno le cose.

## Stato (3 dicembre 2026)

- In uso: inventario e magazzino, campi e moduli, scaffali, codici e NFC, foto, export, automazioni, Cronologia, interfaccia in 5 stili.
- Fatte il 2-3/12 e provate su S25 Ultra, Poco X3 Pro e computer: team e invito, chat cifrata, rete del team (inventario, Cronologia e impostazioni tra i telefoni), bolla della chat, schermata dei permessi.
- Difetti urgenti scelti dall'utente: import rotto, editor dei campi, codici ed EAN, operatore assente in Cronologia, foto del profilo, messaggio perso sul Poco.
- Non iniziate: chiamate, compiti, ordini e documenti, arrivo merce, navigatore, clienti, cruscotto, blocchi futuri.

## Dove stanno le cose

- Vault: Panoramica, una nota per area in `04 - Aree/`, [[Ticket e mappe]], [[Syncro Flow - Decisioni da rivedere]].
- Grafo: `graphify-out/` ([Grafo del codice](03%20-%20Resources/Grafo%20del%20codice.md)).
- Piani e prove: `piani di implementazione/` (PIANO_IMPLEMENTAZIONE, CRONOLOGIA, DECISIONI_DA_RIVEDERE, `funzionalita/` con mappe, ticket e l'elenco `da-fare-3-dicembre.md`).
- `README.md` è ancora il modello generico iniziale: per stack e comandi vale `CLAUDE.md`.

Fonti: [PROJECT.md](../PROJECT.md), [CHANGELOG.md](../CHANGELOG.md), [CLAUDE.md](../CLAUDE.md), [AGENTS.md](../AGENTS.md), [README.md](../README.md).

Consulta [[Syncro Flow - Continuità]] e [[Syncro Flow - Prossimi passi]].

<!-- AI-MEMORY-VAULT:BEGIN -->
[Metodo AI Memory Vault](VAULT-INDEX.md): indice, diario e lettura obbligatoria a ogni sessione.
<!-- AI-MEMORY-VAULT:END -->
