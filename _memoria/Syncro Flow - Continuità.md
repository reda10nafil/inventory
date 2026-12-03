---
title: "Syncro Flow - Continuità"
kind: "decisioni"
status: "active"
project: "syncro-flow"
type: "reference"
updated: "2026-12-02T14:33:16.101685+01:00"
sources: {"AGENTS.md": "f4c19deb549eae82b6a05357eb5f87d189f4ad85b219ba04fedde5da89538e33", "CHANGELOG.md": "b09b9aa7a54066371be18b7d745316fff49462f9efd952ac11731248c14fdc78", "CLAUDE.md": "66f799e5b52e3407f58a053c2cacf9bd2cee37003b1378ceed584522677c476b", "PROJECT.md": "feb5ddad49544a9d8871470c423f99c9f944602e30f7fe86969d3c410ee43d74", "README.md": "139bcebcc346be372c35d8f202518ff749364cae8f4e185e13715bfdefdbdc76"}
---
# Syncro Flow - Continuità

Decisioni e vincoli che valgono a ogni sessione (dettagli in CLAUDE.md e in `piani di implementazione/`).

- **Due prodotti separati** (20/10): React Native v1 e Flutter v2 hanno Google Cloud, Supabase, OAuth e backup distinti. `syncro_flow_flutter/` e `app/` non si toccano.
- **Ramo**: si lavora su `main`, sempre attraverso worktree `claude/*`; niente su `main` né su GitHub senza il sì dell'utente.
- **Accesso**: `LOGIN_ENABLED = false`, nessun obbligo di accesso; dal 26/11 «Accedi con Google» nelle Impostazioni accende il cloud dello spazio.
- **Chat e rete** (2/12): messaggi cifrati tra chi manda e chi riceve; prima il Wi-Fi del negozio, poi internet solo se tutti e due i telefoni hanno il permesso (il titolare sempre).
- **Dati**: per spazio, campi nuovi facoltativi, nessuna perdita; al primo collegamento dei telefoni gli inventari non devono cancellarsi a vicenda.
- **Codice**: logica in `utils/` con test; verde (tsc e jest) prima del commit; voce in `piani di implementazione/CRONOLOGIA.md` a ogni cambio di stato; `graphify update .` dopo modifiche al codice.
- **Telefoni**: S25 Ultra e Poco X3 Pro via ADB su Tailscale; non toccarli mentre l'utente li usa, nessun dato vero salvato nelle prove.
- **Scelte prese senza l'utente**: sempre in `piani di implementazione/DECISIONI_DA_RIVEDERE.md`, con il modo per tornare indietro.

Fonti: [PROJECT.md](../PROJECT.md), [CLAUDE.md](../CLAUDE.md), [AGENTS.md](../AGENTS.md).
