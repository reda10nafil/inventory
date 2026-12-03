# Syncro Flow (FurInventory Pro) — React Native v1

Puntatore sottile: requisiti, stato verificato e cronologia stanno in `piani di implementazione/` (README, PIANO_IMPLEMENTAZIONE.md, CRONOLOGIA.md). Regole graphify in `AGENTS.md`.

Memoria del progetto (dal 2 dicembre 2026): `PROJECT.md` (stato, verificato, blocchi, prossimo passo), `CHANGELOG.md` (cronologia breve) e vault `_memoria/`. Il vault è registrato in `~/.claude/skills/checkpoint-sessione/progetti-esterni.json`: a fine lavoro eseguire la skill `checkpoint-sessione` con `--cwd "D:/FurInventory Pro/inventory"`.

## A inizio sessione: vault e grafo (regola dal 3 dicembre 2026)

Prima di leggere il codice a mano o di aprire i piani uno per uno:

1. Leggere `_memoria/Syncro Flow - Panoramica.md`: che cos'è l'app, com'è fatta, a che punto è ogni area, i difetti urgenti. Poi `Syncro Flow - Continuità.md` (regole che valgono sempre) e `Syncro Flow - Prossimi passi.md`.
2. Aprire la nota dell'area su cui si lavora in `_memoria/04 - Aree/` (`Area NN - ….md`, indice in `04 - Aree.md`): dice che cosa fa l'area, che cosa è fatto e provato e su quali telefoni, che cosa manca, i difetti noti, le decisioni, le domande aperte, i file del codice, i ticket e le fonti. I ticket si trovano da `Ticket e mappe.md`; le 322 scelte prese senza l'utente, per area, da `_memoria/Syncro Flow - Decisioni da rivedere.md`.
3. Con i nomi dei file presi dalla nota, interrogare il grafo dalla radice: `graphify explain "<file o simbolo>"`, `graphify path "<A>" "<B>"`, `graphify affected "<simbolo>"`, `graphify query "<nomi>" --budget 1500`. Usare nomi di file o simboli, non frasi. Comandi provati e limiti in `_memoria/03 - Resources/Grafo del codice.md`.
4. Le note sono sintesi: se una nota e una fonte in `piani di implementazione/` non coincidono, vale la fonte, e la nota va corretta.

A fine lavoro: aggiornare la nota dell'area toccata (stato, prove con il telefono usato, difetti), aggiungere la voce in `piani di implementazione/CRONOLOGIA.md`, eseguire `graphify update .` se il codice è cambiato, poi il checkpoint. Una decisione nuova presa senza l'utente va in `DECISIONI_DA_RIVEDERE.md` e nel conteggio della nota delle decisioni.

## Architettura e stack
- React Native 0.81.5 + React 19.1, TypeScript 5.9, entry `index.js` → `App.tsx` (navigazione React Navigation, ex expo-router "ejected"; la cartella `app/` è residuo).
- Pacchetti Expo ancora presenti (expo 54) e usati per la versione web (`expo start --web`, react-native-web, Metro).
- Backend: Supabase (`backend-auth/supabase/`, URL e chiave publishable in `app.json` → `extra`), Google Drive/Sheets (`backend-auth/google/`), vecchia sync LAN mesh (`src/services/mesh*`). Rete del team (2/12): `utils/sync/` e `src/services/sync/` (copia per campo, corsie, Wi-Fi / internet / ponte). Chat cifrata e team (2/12): `utils/chat/`, `src/services/chat/` (Wi-Fi del negozio e Supabase Realtime broadcast), `contexts/ChatContext.tsx`, `src/screens/team/`.
- Stato: React Context in `contexts/` (Inventory, Locations, Shelves, Contacts, CustomFields, FurTypes, Layout, Automations, GS1Config, HardwareConfig, Profile, Auth, Chat, StoreNetwork, Theme).
- `syncro_flow_flutter/`: app Flutter v2, prodotto SaaS distinto.
- Repo GitHub: `reda10nafil/inventory` (main). La copia `../onspace-9b4wtn-11197` punta a un altro repo con la stessa storia.

## Comandi
- Install: `npm ci --legacy-peer-deps` (vedi `.npmrc` del branch feature)
- Web: `npm run web`
- Android: `npm run android` · Metro: `npm start`
- Test: `npx jest@29.7.0 --config jest.config.js` (jest manca nei devDependencies, `npm test` da solo non parte) · E2E: detox
- Lint/typecheck: `npm run lint`, `npx tsc --noEmit`

## Decisioni architetturali
- 2026-10-20 — RN v1 e Flutter v2 sono SaaS separati (Google Cloud, Supabase, OAuth, backup distinti).
- 2026-11-21 — Si lavora su `main`; `feature/auth-and-sync` (diverge da main, base 741f2b1) contiene fix web/TS dell'altro computer da recuperare in modo selettivo.
- 2026-11-21 — Web: `index.js` usa `registerRootComponent` solo su web; WatermelonDB con `src/db/adapter.ts` (SQLite) / `adapter.web.ts` (LokiJS); il client Supabase ricade su `app.json` quando `expo-constants` è vuoto.

- 2026-11-21 — Login Google disattivato (`LOGIN_ENABLED = false` in `contexts/AuthContext.tsx`): app solo locale, spazio `local`, nessuna sync cloud.
- 2026-11-26 — Accesso facoltativo: «Accedi con Google» nelle Impostazioni del telefono accende il cloud dello spazio (unione dell'inventario intero, foto online, backup su Drive). `LOGIN_ENABLED` resta `false`: nessun obbligo di accesso. Mai provato su due telefoni (ticket 36 in `piani di implementazione/funzionalita/issues/`).
- 2026-12-02 — Un account (team) = i prodotti di una sola azienda su più dispositivi: chi entra prende i dati del team senza scelte, chi esce li perde (utente).
- 2026-12-03 — Vault per area (`_memoria/04 - Aree/`) e grafo senza `syncro_flow_flutter/`: ogni sessione parte da lì (utente).

## Roadmap e stato
- Quadro generale: `_memoria/Syncro Flow - Panoramica.md`. Stato attuale e prossimo passo: `PROJECT.md`. Requisiti: `piani di implementazione/PIANO_IMPLEMENTAZIONE.md`.
- Tutto il lavoro aperto, riga per riga (dal 3/12): `piani di implementazione/funzionalita/da-fare-3-dicembre.md` (29 aree, 36 domande aperte). L'ordine dei blocchi è in `funzionalita/map-4.md` (ticket 35-53).
- Provati su due telefoni veri e sul computer (2-3/12): chat, team, rete del team (inventario, Cronologia, impostazioni), bolla e permessi. Da verificare: accesso Google e cloud su due telefoni, rete con tre telefoni, NFC completo. Dettaglio nelle note per area.

## Strumenti e MCP del progetto
- graphify (`graphify-out/`, tracciato in git; aggiornato il 3/12; `syncro_flow_flutter/` escluso con `.graphifyignore`), Context7, MCP supabase (progetto `ymsnlixracwjgajldryb`).
- Telefoni via ADB su Tailscale (S25 Ultra e Poco X3 Pro): sempre `adb -s <seriale>`. Skill utili: `checkpoint-sessione`, `react-native-patterns`, `supabase`.
