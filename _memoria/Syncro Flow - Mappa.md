---
title: "Syncro Flow - Mappa"
kind: "panoramica"
status: "active"
project: "syncro-flow"
type: "index"
updated: "2026-12-05T20:21:45.283977+01:00"
sources: {"AGENTS.md": "dc87f8d63f522f218af19055a918cc27941914c0571bc0e1fc5e505b966af7b7", "CHANGELOG.md": "2477f7864b04a719e7ba9a7f7506770627c408c0c1c041481c00ff62af274878", "CLAUDE.md": "2235e48521dfa56ae761155190cad4f0a2277137dc95e26acdd052b055e859bc", "PROJECT.md": "d6d25ebbd12d7e0923244a0463debd0c55873d2a58a7b01295d4b905aeb88779", "README.md": "139bcebcc346be372c35d8f202518ff749364cae8f4e185e13715bfdefdbdc76"}
---
# Syncro Flow - Mappa

Gestionale di magazzino in React Native 0.81 + React 19 (versione web con Expo), offline sul telefono, cloud Supabase e Google Drive facoltativi. `syncro_flow_flutter/` è un altro prodotto e non si tocca.

Il quadro completo, area per area, è in [[Syncro Flow - Panoramica]]. Questa nota dice solo dove stanno le cose.

## Stato (5 dicembre 2026, notte)

- Su `main` e GitHub dal 5/12 notte: grafici della rete nell'app (1, 4, 5, prova di velocità a tachimetro, «Come viaggia ogni dato»), aperti da ogni membro del team; parole chiare (Download, Upload, Ping, «Rete locale» e «Cloud»); prova dal cloud provata vera Poco → S25 (ping 225 ms, 0,5 Mbit/s, 0 persi, serve l'app aperta sul collega).
- Su `main` dal 5/12 notte (non ancora su GitHub, dal ramo `claude/rete-dati-reali-e4e7c9`): tavola 20 nell'app con i dati veri (Rete del team, «Chi è collegato» con foto e luci), ping della coppia uguale sui due dispositivi, «fermo» deciso dal team, prova di velocità sfoltita, computer senza i 12 s con la scheda nascosta, permessi solo alla prima apertura. Provato su S25, Poco, due emulatori e computer (APK `62032a1`).
- Su `main` e GitHub dal 4/12 sera: rete del team più veloce (Wi-Fi senza base64, versioni diverse, schermo spento), internet che riparte dopo un guasto di rete, grafici di «Rete del team» con picchi per giorno, settimana, mese e anno, video nei prodotti, video più veloci sul Wi-Fi, Permessi con l'interruttore e galleria col permesso vero. Provati su S25 e Poco con l'APK finale.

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
