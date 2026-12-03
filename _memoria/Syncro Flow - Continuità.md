---
title: "Syncro Flow - Continuità"
kind: "decisioni"
status: "active"
project: "syncro-flow"
type: "reference"
updated: "2026-12-03T10:38:39.799922+01:00"
sources: {"AGENTS.md": "f4c19deb549eae82b6a05357eb5f87d189f4ad85b219ba04fedde5da89538e33", "CHANGELOG.md": "8400b4789167b0ada7461368c1f36b795401afe9f8bae02c640448cfa67193a8", "CLAUDE.md": "66f799e5b52e3407f58a053c2cacf9bd2cee37003b1378ceed584522677c476b", "PROJECT.md": "3aee6c235cdef6696af67149035109a07fbaaea3c265c5f3236240f6f1e16974", "README.md": "139bcebcc346be372c35d8f202518ff749364cae8f4e185e13715bfdefdbdc76"}
---
# Syncro Flow - Continuità

Decisioni dell'utente e vincoli che valgono a ogni sessione. Il quadro dell'app è in [[Syncro Flow - Panoramica]]; le
decisioni di ogni argomento sono nella sezione «Decisioni prese» della sua nota in `04 - Aree/`.

## Regole di lavoro

- **Due prodotti separati** (20/10): React Native v1 e Flutter v2 hanno Google Cloud, Supabase, OAuth e backup distinti. `syncro_flow_flutter/` e `app/` non si toccano.
- **Ramo**: si lavora su `main`, sempre attraverso worktree `claude/*`; niente su `main` né su GitHub senza il sì dell'utente.
- **Vault e grafo a inizio sessione** (3/12): prima la Panoramica e la nota dell'area, poi il grafo con i nomi dei file ([Grafo del codice](03%20-%20Resources/Grafo%20del%20codice.md)), poi il codice. A fine lavoro si aggiorna la nota dell'area.
- **Codice**: logica in `utils/` con test; verde (tsc e jest) prima del commit; voce in `piani di implementazione/CRONOLOGIA.md` a ogni cambio di stato; `graphify update .` dopo modifiche al codice.
- **Telefoni**: S25 Ultra e Poco X3 Pro via ADB su Tailscale; non toccarli mentre l'utente li usa, nessun dato vero salvato nelle prove.
- **Tutti i telefoni Android** (3/12): l'app non è pensata per una marca. Permessi, testi e prove valgono per ogni Android; niente scritte «Xiaomi»; si prova su S25 e Poco, non su uno solo.
- **Supabase**: nessuna modifica (tabelle, regole, piani) senza il sì dell'utente.
- **Scelte prese senza l'utente**: sempre in `piani di implementazione/DECISIONI_DA_RIVEDERE.md`, con il modo per tornare indietro. Al 3/12 sono 322 e l'utente non ne ha rivista nessuna: [[Syncro Flow - Decisioni da rivedere]].

## Decisioni dell'utente sul prodotto

- **Per qualsiasi prodotto** (22/11): non solo pellicce; «il modo più giusto e corretto e semplificato»; «non puoi perdere pezzi in giro».
- **Accesso** (21 e 26/11): `LOGIN_ENABLED = false`, nessun obbligo di accesso; «Accedi con Google» nelle Impostazioni accende il cloud dello spazio.
- **Prima Android, poi iPhone** (1/12). Il Navigatore del magazzino si fa più avanti, dopo uno studio attento (1/12).
- **Offline first e a distanza** (1/12): ogni telefono lavora sempre; titolare e operatori si collegano anche da un'altra città.
- **Operai senza account** (2/12): entrano nello spazio del titolare con l'invito (QR, codice o link), senza password e senza Google; «sotto il cofano» passano dall'account del titolare per backup ed export.
- **Un account = un'azienda** (2/12): chi entra nel team prende i dati del team senza scelte; chi esce o viene tolto li perde. Prima di ogni unione una copia di riserva.
- **Chat cifrata** (1 e 2/12): tra chi manda e chi riceve; prima il Wi-Fi del negozio, poi internet solo se tutti e due i telefoni hanno il permesso (il titolare sempre).
- **Cloud vecchio e rete del team** (2/12): quando la rete del team è attiva il vecchio cloud dell'inventario riceve la copia ma non riscrive gli elenchi.
- **Backup automatico a programma** (2/12): non deve dipendere dal titolare né da un pulsante; si fa dopo la chat (ticket 54). Non ancora fatto.
- **Dati**: per spazio, campi nuovi facoltativi, nessuna perdita.

Fonti: [PROJECT.md](../PROJECT.md), [CLAUDE.md](../CLAUDE.md), [AGENTS.md](../AGENTS.md),
[map-4.md](../piani%20di%20implementazione/funzionalita/map-4.md) («Decisions so far»),
[richieste-utente-2-dicembre.md](../piani%20di%20implementazione/funzionalita/richieste-utente-2-dicembre.md),
[CRONOLOGIA.md](../piani%20di%20implementazione/CRONOLOGIA.md).
