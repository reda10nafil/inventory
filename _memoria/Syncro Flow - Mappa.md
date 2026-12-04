---
title: "Syncro Flow - Mappa"
kind: "panoramica"
status: "active"
project: "syncro-flow"
type: "index"
updated: "2026-12-04T18:39:52.215898+01:00"
sources: {"AGENTS.md": "dc87f8d63f522f218af19055a918cc27941914c0571bc0e1fc5e505b966af7b7", "CHANGELOG.md": "9e02d0ba6326dbdb7b065046941e54dbd7df35617c41bfee56e6f2d485b99e3d", "CLAUDE.md": "2235e48521dfa56ae761155190cad4f0a2277137dc95e26acdd052b055e859bc", "PROJECT.md": "615b5ef5f3a51582bc3473e719a8475b48d739bde818f86708e48dc8a42dae9a", "README.md": "139bcebcc346be372c35d8f202518ff749364cae8f4e185e13715bfdefdbdc76"}
---
# Syncro Flow - Mappa

Gestionale di magazzino in React Native 0.81 + React 19 (versione web con Expo), offline sul telefono, cloud Supabase e Google Drive facoltativi. `syncro_flow_flutter/` è un altro prodotto e non si tocca.

Il quadro completo, area per area, è in [[Syncro Flow - Panoramica]]. Questa nota dice solo dove stanno le cose.

## Stato (4 dicembre 2026, sera)

- Su `main` e GitHub dal 4/12 sera: rete del team più veloce (Wi-Fi senza base64, versioni diverse, schermo spento), internet che riparte dopo un guasto di rete, grafici di «Rete del team» con picchi per giorno, settimana, mese e anno, video nei prodotti, Permessi con l'interruttore e galleria col permesso vero. Provati su S25 e Poco con l'APK finale.

- In uso: inventario e magazzino, campi e moduli, scaffali, codici e NFC, foto, export, automazioni, Cronologia, interfaccia in 5 stili.
- Fatte il 2-3/12 e provate su S25 Ultra, Poco X3 Pro e computer: team e invito, chat cifrata, rete del team (inventario, Cronologia e impostazioni tra i telefoni), bolla della chat, schermata dei permessi.
- Difetti urgenti scelti dall'utente: import rotto, editor dei campi, codici ed EAN, operatore assente in Cronologia, foto del profilo, messaggio perso sul Poco. Editor, Foto, Cronologia, avatar e chat corretti e uniti su `main` il 3/12 (ticket 55); backup completo unito su `main` il 3/12 sera (ticket 59); codici e import ancora da fare (mappa 7 e mappa 8).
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
