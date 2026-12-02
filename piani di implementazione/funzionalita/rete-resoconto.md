# Rete del team: resoconto (2 dicembre 2026)

Branch `claude/mesh-offline` (base `97d5260`, la versione «r» dei telefoni; `main` ha in più solo documenti). Mappa e
decisioni: [`map-5-rete.md`](map-5-rete.md), righe del 2/12 in `../DECISIONI_DA_RIVEDERE.md`.

## Commit

| Commit | Cosa |
| --- | --- |
| `e90e9ee` | mappa, decisioni D1-D9, task-graph |
| `4ad464a`, `3e51c07` | copia con versione per campo (HLC), vettori, giacenze dai movimenti, motore con ponte |
| `9a02ac4` | corsie sul Wi-Fi, punto d'incontro (`syncHub`), i 12 elenchi dell'app condivisi |
| `c2c115e` | motore avviato con la chat; internet per i dati col permesso; ponte per la chat |
| `5774737` | scheda «Dati del team» (prima unione, stato, copie di riserva, Ripristina) e «tramite …» |
| `0e91b24` | una riga del team non parte mai come cancellazione da un elenco vecchio; copia obbligatoria; Ripristina senza togliere |
| `5381847` | foto sul Wi-Fi a pezzi nella corsia 3 |

## Come funziona, in breve

- **Cosa passa:** prodotti, Cronologia, librerie, eliminati, posizioni, scaffali, campi, layout, automazioni, contatti,
  categorie, GS1. Ogni contesto ha una riga `useShared(...)`; il resto sta in `src/services/sync/` e `utils/sync/`.
- **Strade:** prima il Wi-Fi (cornici `sync` sulla porta 47821, anche senza internet); internet solo tra due persone
  col permesso del titolare e se l'altro si è sentito da poco; il passaggio è automatico a ogni giro (30 s) e quando
  si apre il Wi-Fi.
- **Ponte:** ogni telefono dice chi raggiunge. I dati girano da soli (chi riceve una modifica nuova la passa agli
  altri). La chat senza strada diretta va a un collega che la consegna, chiusa; se un tratto passa da internet vale il
  permesso del titolare per tutti e due.
- **Corsie:** 0 chat e controllo, 1 modifiche piccole, 2 Cronologia, 3 foto. Una cornice per volta, sempre la corsia
  più alta: la chat aspetta al massimo la cornice che sta già partendo.
- **Niente doppioni né perdite:** versione per campo, numero per modifica e vettori; un giro di recupero ogni 30 s
  rimanda solo quello che manca. Le giacenze si ricalcolano dai movimenti della Cronologia.
- **Prima unione:** il titolare porta i suoi dati da solo; chi entra con l'inventario vuoto prende quello del team da
  solo; gli altri scelgono nella scheda Team. Prima, sempre, una copia di riserva (se non si salva, niente unione).
- **Ripristino:** Team › Dati del team › Copie di riserva › Ripristina: rimette prodotti e Cronologia della copia
  senza togliere quelli di adesso.
- **Foto:** su internet passano dall'archivio online (come prima). Sul Wi-Fi, chi non ha il file lo chiede a un collega
  e arriva a pezzi nella corsia 3 nello stesso percorso dell'app.

## Prove

- jest: 965 test verdi (35 nuovi della rete: copia, motore su tre telefoni finti, raccolte, corsie, punto d'incontro,
  foto). `npx tsc --noEmit` pulito.
- Sui telefoni: vedi sotto.

## Sui telefoni

(da completare)

## Aperto

- Il backup su Google Drive è un CSV: per recuperarlo serve Impostazioni › Importa (non c'è ancora un «Ripristina dal
  Drive»). Le copie di riserva della rete invece si ripristinano dalla scheda Team.
- SKU `LOG-<anno>-N` fatti offline su due telefoni possono coincidere; `usageCount` delle automazioni può perdere uno
  scatto (vince l'ultimo).
- Una foto arrivata sul Wi-Fi si vede riaprendo la schermata del prodotto.
- Una riga cancellata entro 10 s da quando è arrivata dal team torna (protezione contro gli elenchi vecchi).
