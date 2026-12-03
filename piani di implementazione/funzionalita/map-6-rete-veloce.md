# Mappa 6 — Rete del team, seconda parte: velocità, corsie, tutto automatico, schermata, carico

Sessione del 2 dicembre 2026, branch `claude/rete-fase2b`, tagliato da `claude/mesh-offline` (`503e344`). Prima parte:
[`map-5-rete.md`](map-5-rete.md) e [`rete-resoconto.md`](rete-resoconto.md). Richiesta dell'utente del 2/12: «tutto
istantaneo, automatico e visibile in un grafico».

## Destinazione

Una modifica fatta su un telefono si vede sugli altri del Wi-Fi in meno di 100 ms (misurati, anche sotto carico); i
carichi leggeri e importanti passano prima della chat e la chat prima delle foto; chi entra nel team non sceglie niente;
il titolare vede la rete in una schermata con un grafico; c'è un numero misurato per «quanti operatori, quante modifiche
al secondo».

## Note

- Questa mappa porta anche l'esecuzione (Wayfinder di solito solo pianifica): ogni ticket finisce con codice e numeri.
- Vincoli: niente tabelle, migrazioni o impostazioni su Supabase senza il sì; adb sempre con `-s`, solo `install -r`;
  Poco con la batteria bassa (al massimo due installazioni); jest e `tsc` verdi; commit piccoli; niente push.
- Limiti di Supabase Realtime (documentazione, `guides/realtime/limits`, letta il 2/12) e piano del progetto
  `ymsnlixracwjgajldryb`: **Free**. Free: 200 collegamenti insieme, 100 messaggi al secondo, 100 ingressi nei canali al
  secondo, busta fino a 256 KB. Pro: 500 / 500 / 500 / 3.000 KB. Oltre i messaggi al secondo Supabase **chiude i
  collegamenti** (si ricollegano quando il traffico scende).

## Come si misura (vale per tutti i ticket)

- Ogni tappa è una durata misurata sull'orologio di un solo dispositivo (niente orologi di due telefoni sottratti).
- Il tratto di rete è metà di un andata-e-ritorno misurato sullo stesso collegamento (ping dentro la rete del team).
- «Schermo» = React ha messo il valore nuovo nell'elenco (commit), non i pixel; una volta si controlla col metodo degli
  eventi di accessibilità del 2/12.
- Si riportano mediana e 95° percentile con un carico dichiarato (quante modifiche al secondo, per quanto tempo).

## Ticket

| # | Domanda / lavoro | Tipo | Bloccato da |
| --- | --- | --- | --- |
| V1 | Tempi per tappa nell'app: tocco → differenza → busta → coda → rete → apertura → copia → elenco → schermo; ping per strada | task (AFK) | — |
| V2 | Colli di bottiglia trovati con V1 e accorciati (vedi «Sospetti») | task (AFK) | V1 |
| C1 | Nuovo ordine delle corsie | grilling (HITL) | — |
| C2 | Corsie applicate su Wi-Fi **e** internet (internet oggi non ha coda), attesa massima della chat, anteprima foto | task | C1 |
| A1 | Chi entra con dati suoi: prende quelli del team o si uniscono? | grilling (HITL) | — |
| A2 | Ingresso automatico senza «Prendi / Porta» né conteggi tecnici | task | A1 |
| S1 | Schermata della rete per il titolare (latenza per dispositivo e strada, code, modifiche al secondo, grafico, satura sì/no, ultima sincronizzazione) e alleggerimento automatico | task | V1, C2 |
| L1 | Prove di carico in jest: 10, 25, 50, 100 telefoni finti, motore **e** punto d'incontro, messaggi per modifica | task (AFK) | V2 |
| L2 | Prova reale contenuta (pochi cambi sui prodotti PROVA-RETE, raffica dal computer) e risposta «quanti operatori» | task | L1, S1 |

Ordine: V1 → V2 → (C1 risposta) C2 → (A1 risposta) A2 → S1 → L1 → APK unico → L2 → resoconto.

**Stato al 3/12 mattina** (branch `claude/rete-fase2b`): V1, C1, C2, A1, A2, S1 e L1 sono fatti. V2: il mittente
non aspetta più il ridisegno di React (139 → 15 ms); Poco → S25 dal tocco allo schermo p50 92 ms, p95 114 ms (il
2/12 erano 228 e 257).
L2 è in parte: Wi-Fi Poco → S25 misurato; internet con il nuovo APK, raffica dal computer e S25 → Poco non provati.
L'anteprima delle foto non è fatta. Numeri in `rete-resoconto.md`.

## Sospetti (letti nel codice, da confermare con V1)

1. **Inoltro a tutti:** chi riceve una modifica intera la rigira a tutti i colleghi che raggiunge, anche a quelli che
   l'hanno già avuta da chi l'ha fatta. Con tutti sullo stesso Wi-Fi una modifica costa circa N² buste (100 telefoni:
   circa 10.000). Da girare solo a chi chi l'ha fatta non raggiunge.
2. **Attesa di un fotogramma:** le buste dei dati arrivate dal Wi-Fi si aprono con `setTimeout(0)` una alla volta (su
   Android circa 16 ms l'una, due per la prima).
3. **Salvataggio intero:** a ogni cambio l'inventario riscrive tutti e cinque gli elenchi (prodotti, Cronologia, avvisi,
   librerie, eliminati) in AsyncStorage.
4. **Ridisegni:** il valore della chat cambia a ogni busta e ridisegna tutti quelli che la usano.
5. **Internet senza coda:** ogni busta è una richiesta a parte; niente ordine per corsia, niente freno sotto i 100
   messaggi al secondo del piano Free.
6. **Controllo delle modifiche arrivate:** per 10 s ogni differenza riapplica tutte le modifiche arrivate di recente.

## Non ancora chiaro (nebbia)

- Anteprima della foto: serve un modo di rimpicciolire nell'app e un modo di sostituire l'immagine a video quando
  arriva quella intera (oggi una foto arrivata si vede solo riaprendo la schermata).
- Oltre 60 prese aperte per telefono (`MAX_CONNS`) un Wi-Fi tutto collegato non regge: con 100 telefoni serve una rete
  parziale (alcuni fanno da ponte).

## Fuori da questa mappa

- Tabelle, funzioni o impostazioni nuove su Supabase; il passaggio a un piano a pagamento (si dice solo cosa cambia).
- Avvisi ad app chiusa e chat completa (ticket 44).
