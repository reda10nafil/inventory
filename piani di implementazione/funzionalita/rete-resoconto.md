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
| `bdf9a55`, `3194592`, `92fbe6f` | resoconto e decisioni; conferme della scheda anche nel browser |
| `13d8bc3` | Cronologia della scheda prodotto ordinata per data (la più recente in alto) |
| `c51a391` | con la rete del team il vecchio cloud dell'inventario non riscrive più gli elenchi interi |
| `6820439` | «si sente da internet» solo per chi arriva da internet direttamente (chat ferma verso chi passa da un ponte) |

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

## Sui telefoni (2 dicembre, 15:15-15:40)

APK `SyncroFlow-2dic-s-rete.apk` (commit `92fbe6f`) installato con `install -r` su S25 (Sara, titolare) e Poco (Mario,
responsabile); il computer è l'app web (operatore, «da remoto, sempre»). I tempi sono misurati leggendo lo schermo del
telefono con `uiautomator`: ogni lettura costa circa 3 s, quindi «circa 3 s» vuol dire «alla prima lettura».

| Prova | Risultato |
| --- | --- |
| Prima unione | S25 ha portato i suoi 26 prodotti da solo (copia delle 15:19); il computer ha scelto «Prendi» (i suoi 14 in copia); il Poco ha scelto «Prendi» (22 in copia delle 15:21). Dopo: tutti 26 prodotti, 54 movimenti. |
| Internet (computer → S25) | nota cambiata dal computer: sull'S25 alla prima lettura (circa 3 s) |
| Ponte (computer → S25 → Poco, Poco con internet spento nell'app) | stessa nota sul Poco alla prima lettura (circa 3 s); nella pagina Team del Poco «Computer · tramite Sara» |
| Wi-Fi diretto (Poco → S25) | nota cambiata sul Poco: sull'S25 in circa 3 s; arrivata anche al computer (tramite l'S25) |
| Chat tramite ponte (computer → Mario) | prima ferma (difetto, corretto in `6820439` e provato col computer aggiornato): poi circa 3 s |
| Chat durante un invio grosso | **non provata sui telefoni**, solo nei test (corsie: la chat aspetta al massimo la cornice che sta partendo) |
| Foto sul Wi-Fi | **non provata sui telefoni**: i prodotti avevano già le foto online |

### Tempi misurati (2 dicembre, 15:45-16:00, metodo preciso)

I «circa 3 s» sopra erano il tempo di lettura dello schermo, non quello dell'app. Misura precisa: ora del tocco
(comando adb, o il clic registrato nel browser) contro l'ora in cui l'altro dispositivo aggiorna lo schermo (eventi di
accessibilità del telefono, o il testo nella pagina del computer), con gli orologi dei telefoni allineati al computer
(margine ±0,1 s).

| Prova | Tempo |
| --- | --- |
| Chat S25 → computer, internet (7 messaggi) | 0,08-0,25 s |
| Chat Poco → S25, Wi-Fi (5 messaggi) | 0,1-0,3 s |
| Chat di gruppo computer → S25 e Poco (3 messaggi) | S25 0,15-0,27 s; Poco 0,22-0,50 s |
| Prodotto nuovo con 4 foto (circa 300 KB l'una) dal computer | scheda: S25 circa 0,2 s, Poco circa 0,35 s; foto: S25 circa 1,6 s, Poco circa 1,8 s |

La scheda arriva prima delle foto: i dati viaggiano subito, le foto (da internet) passano dall'archivio online.
Dopo l'APK `SyncroFlow-2dic-t-rete.apk` (commit `6820439`) su S25 e Poco: Cronologia uguale sui tre (58 eventi, 28
prodotti), voci nuove in alto anche nella scheda del prodotto.

Difetti trovati sui telefoni e corretti nel codice (`13d8bc3`, `c51a391`, `6820439`): dal 15:58 sono sui telefoni
(APK `SyncroFlow-2dic-t-rete.apk`).
- Sull'S25 le voci nuove della Cronologia finivano in fondo (sotto «Altro»): l'S25 ha anche «Accedi con Google» e il
  vecchio cloud dell'inventario riscriveva l'elenco intero col suo ordine. Oltre all'ordine era un rischio: una sua
  copia vecchia poteva partire verso il team come modifica nuova.
- Le prove hanno lasciato nella Cronologia vera di LOG-2026-004 tre voci «Note aggiornate» (15:22, 15:29, 15:32); la
  nota è tornata «C». Nella chat Computer-Mario ci sono due messaggi di prova. Internet nell'app del Poco è di nuovo
  acceso.

Ancora da fare (lavoro nuovo, chiesto dall'utente il 2/12): unione automatica senza scelte per chi non è tecnico,
schermata della rete (latenza, coda per corsia, carico, grafico), alleggerimento automatico quando la rete è carica,
prove di carico e un numero di capacità misurato (operatori e modifiche al secondo). Oggi nessuno di questi esiste e
nessuna capacità è stata misurata.

## Seconda parte (mappa 6, branch `claude/rete-fase2b`, 2 dicembre sera)

Commit: `9a20e9b` mappa 6 · `7ae2e3e` corsie nuove, coda e freno su internet, tempi per tappa, inoltro senza doppioni ·
`1c6b2ce` ingresso automatico, uscita che toglie i dati, schermata della rete · `6e3b416` prove di carico, recupero a
cascata oltre il ponte, differenza veloce con inventari grandi. APK `SyncroFlow-2dic-u-rete2.apk` (commit `6e3b416`),
installato con `install -r` su S25 e Poco.

### Cosa è cambiato

- **Corsie** (anche su internet): controllo → tempo reale (riservata alle chiamate) → schede e Cronologia → chat →
  recupero → foto. La chat passa davanti dopo 300 ms di attesa, il recupero dopo 2 s.
- **Internet**: una coda per corsia, più buste in una richiesta (fino a 20), freno a max(5, 40 ÷ telefoni su internet)
  buste al secondo, così il team resta sotto i 100 messaggi al secondo del piano Free (ogni busta conta 2: mandata e
  ricevuta).
- **Inoltro**: una modifica costa una busta per collega (prima, sullo stesso Wi-Fi, circa N²).
- **Tutto automatico**: niente «Prendi / Porta» né conteggi. Il titolare porta i dati, chi entra prende quelli del team,
  chi viene tolto li perde.
- **Schermata «Rete del team»** (solo titolare, da Team › Dati del team): libera/carica, grafico di 60 s, dispositivi
  con strada e andata e ritorno, tappe di una modifica (p50/p95), code per corsia, freno di internet. Quando la rete è
  carica le richieste di foto aspettano.
- **Velocità**: il salvataggio scrive solo gli elenchi cambiati; le buste dal Wi-Fi si aprono a gruppi (fino a 8 ms)
  invece di una per fotogramma; il confronto delle righe tolte e il controllo delle modifiche arrivate non scorrono più
  tutto l'inventario.
- **Anteprima delle foto**: non fatta. Serve rimpicciolire la foto nell'app e cambiare l'immagine a video quando arriva
  quella intera (oggi una foto arrivata si vede riaprendo la scheda): lavoro a parte.

### Prove di carico (jest, telefoni finti, questo computer)

Ogni telefono finto ha il motore, la copia e il punto d'incontro veri, cifratura compresa; la rete è in memoria. Le
modifiche sono una nota cambiata più una voce di Cronologia (due elenchi, quindi due buste per collega).

| Telefoni | Prodotti | Ingresso (tutti) | Buste ingresso | Modifiche | Buste per modifica | Calcolo per modifica, tutta la rete | Elenco e differenza per busta arrivata | Tutti uguali |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 5.000 | 1,0 s | 172 | 300 | 4 | 14,7 ms (prima 42) | 3,2 ms (prima 10) | sì |
| 10 | 300 | 1,5 s | 981 | 1.000 | 18 | 4,4 ms | 0,7 ms | sì |
| 25 | 200 | 8,2 s | 5.976 | 500 | 48 | 6,4 ms | 0,24 ms | sì |
| 50 | 100 | 28 s | 24.451 | 500 | 98 | 14,4 ms | 0,34 ms | sì |
| 100 | 50 | 113 s | 106.006 | 500 | 198 | 35,1 ms | 0,47 ms | sì |

Le righe 50 e 100 vengono da un giro da solo (`LOAD=1`), senza altri lavori sul computer. Le buste dell'ingresso con
100 telefoni cambiano un po' da un giro all'altro (106.006 e 114.541), perché dipendono da quando arrivano i vettori.
Anche il negozio con due Wi-Fi e un ponte (10 telefoni) finisce uguale. Prima della correzione dell'inoltro, 25
telefoni facevano 36.012 buste per l'ingresso (61 s). Sul telefono il calcolo costa di più: stima 5-10 volte, non
misurata oltre i due telefoni.

### Quanti operatori, quante modifiche al secondo

Limiti di Supabase Realtime (documentazione, pagina «Realtime Limits», letta il 2/12):

| | Free | Pro |
| --- | --- | --- |
| Collegamenti insieme | 200 | 500 |
| Messaggi al secondo (tutto il progetto) | 100 | 500 |
| Dimensione di un messaggio | 256 KB | 3.000 KB |
| Canali per collegamento | 100 | 100 |
| Messaggi al mese compresi | 2 milioni | 5 milioni (poi 2,50 $ al milione) |

Come si contano (pagina «Manage Realtime Messages usage»): una busta in broadcast vale 1 messaggio mandato più 1 per
ogni telefono che la riceve. Qui ogni telefono ascolta solo il suo indirizzo, quindi **ogni busta vale 2**.

- **Via internet** ogni modifica è una busta per collega (cifrata per ognuno), e ogni busta conta 2. Con il freno
  all'80%: modifiche al secondo di tutto il team ≈ 40 ÷ (operatori − 1). Piano Free: 10 operatori → circa 4,4 al
  secondo; 25 → circa 1,7; 50 → circa 0,8; 100 → circa 0,4. Piano Pro: cinque volte tanto (10 operatori → circa 22 al
  secondo).
- **Quota del mese**, il limite che arriva prima: sul Free 2 milioni di messaggi. Con 10 operatori via internet una
  modifica costa 18 messaggi: 2 milioni bastano per circa 110.000 modifiche al mese (circa 3.700 al giorno, senza
  contare i «ci sono» e i vettori di ogni minuto). Sullo stesso Wi-Fi la quota non si consuma. Oltre, le buste
  aspettano nella coda (la schermata dice «carica») e nessun collegamento viene chiuso.
- **Sullo stesso Wi-Fi** internet non si usa: il limite è il telefono. Ogni modifica che arriva costa da meno di 1 ms
  a circa 3 ms di calcolo sul computer (5.000 prodotti); su un telefono, stimato, 5-30 ms. Chi fa la modifica cifra una
  busta per collega. Un telefono tiene al massimo 60 collegamenti diretti (`MAX_CONNS`): oltre i 60 operatori sullo
  stesso Wi-Fi servono ponti (provato solo in jest).
- **Risposta pratica** (da confermare sui telefoni): sullo stesso Wi-Fi 25 operatori con una modifica ogni 2 s a
  testa (12 al secondo) restano nei limiti misurati. Via internet sul piano Free 25 operatori reggono circa 1,7 modifiche
  al secondo in tutto (una ogni 15 s a testa); un ritmo più alto resta in coda e arriva in ritardo. Con 50-100 operatori
  servono il Wi-Fi o il piano Pro, e una prova su telefoni veri.

### Prova vera sui telefoni (2 dicembre, 16:52-16:55, APK `SyncroFlow-2dic-u-rete2.apk`)

Sei modifiche della nota di PROVA-RETE-1 fatte sul Poco (Modifica › Salva), lette sull'S25 nella schermata «Rete del
team» (il titolare). Stesso Wi-Fi, andata e ritorno Poco-S25 41-72 ms. Ogni modifica è partita in **una** busta
(scheda e Cronologia insieme). La nota ora finisce con «ABCDEF».

| Tappa | Metà delle volte entro | 95 su 100 entro |
| --- | --- | --- |
| Dal tocco di «Salva» alla partenza (Poco) | 139 ms | 150 ms |
| Viaggio (metà andata e ritorno) | 26 ms | 34 ms |
| Attesa in coda sull'S25 | 0,1 ms | 0,3 ms |
| Apertura della busta | 9,3 ms | 10 ms |
| Scrittura nei dati | 3,0 ms | 8,9 ms |
| Fino allo schermo (S25) | 49 ms | 58 ms |
| **Totale, dal tocco allo schermo** | **228 ms** | **257 ms** |

Come leggere i numeri:
- sull'S25 era aperta la schermata della rete, non l'elenco dei prodotti;
- «Fino allo schermo» è il momento in cui l'elenco del contesto contiene la modifica, non il disegno vero: è un minimo.

L'obiettivo dei 100 ms **non è raggiunto**. Più di metà del tempo è sul telefono che manda (139 ms sul Poco, telefono
lento). La causa probabile è letta nel codice, non misurata a parte: il punto d'incontro prende la modifica in un
`useEffect` di `useShared`, quindi solo dopo che React ha ridisegnato le schermate che usano l'inventario. La rete
(26 ms) e il telefono che riceve (circa 60 ms) sono già sotto i 100.

Prossimo passo: far partire la modifica dal cambio di stato del contesto, prima del ridisegno. Fatto il 3 dicembre,
qui sotto.

### Seconda prova (3 dicembre, 05:10-05:12, APK `SyncroFlow-3dic-u-rete3.apk`, commit `1a3f710`)

Stessa prova: sei modifiche della nota di PROVA-RETE-1 sul Poco, lette sull'S25 nella schermata «Rete del team».

| Tappa | Metà delle volte entro | 95 su 100 entro |
| --- | --- | --- |
| Dal tocco di «Salva» alla partenza (Poco) | 15 ms | 26 ms |
| Viaggio (metà andata e ritorno) | 50 ms | 51 ms |
| Attesa in coda sull'S25 | 0,0 ms | 0,1 ms |
| Apertura della busta | 4,8 ms | 7 ms circa |
| Scrittura nei dati | 3,1 ms | 4,8 ms circa |
| Fino allo schermo (S25) | 26 ms | 36 ms |
| **Totale, dal tocco allo schermo** | **92 ms** | **114 ms** |

Le due cifre «circa» erano coperte in parte da un'icona sullo schermo dell'S25.

Il mittente è sceso da 139 a 15 ms. Con questi numeri l'obiettivo dei 100 ms è raggiunto a metà delle volte, ma non
nel caso peggiore (114 ms). Il Wi-Fi in quel momento era più lento di ieri (50 ms invece di 26 per il viaggio): con il
viaggio di ieri il totale sarebbe intorno ai 70 ms, ma questa è una stima, non una misura.

Come si è trovato il ritardo (registri dell'app sul Poco, versione provvisoria con i tempi nel log):
- il gestore di «Salva» e le modifiche al contesto durano 2-4 ms;
- React ridisegna in un microtask messo in coda al **primo** setState; il motore manda la busta in un microtask suo
  (`defer`, per mettere scheda e Cronologia in una busta sola). Con il setState prima, la busta aspettava il
  ridisegno: 130-150 ms sul Poco;
- correzione: `syncHub.now` porta la modifica al motore **prima** del setState (`contexts/InventoryContext.tsx`),
  e la Modifica non fa un setState inutile prima di salvare (`src/screens/product/EditScreen.tsx`);
- tentativo scartato: far partire la busta dal tocco (`onTouchEndCapture`). Con la nuova architettura il gestore del
  pulsante arriva prima del tocco, quindi non serviva (commit `f1ed239`, annullato con `f2b9a1b`).

Limite: la correzione vale per le modifiche dell'inventario (prodotti e Cronologia). Le altre schermate che fanno un
setState prima di chiamare il contesto aspettano ancora il ridisegno; le impostazioni condivise (posizioni, campi,
modelli) passano ancora dall'effetto di `useShared`.

Non provati sui telefoni:
- **la strada internet con questo APK**: la coda nuova, le buste raggruppate in una richiesta e il freno sono provati
  solo in jest, con un servizio finto. Il computer non era collegato e la chat passa dalla stessa coda: va provato un
  messaggio computer ↔ S25 prima di fidarsi;
- la raffica dal computer con la chat durante la raffica;
- il percorso S25 → Poco (la schermata c'è solo sul titolare);
- la prova con gli eventi di accessibilità.

Il freno a 40 ÷ telefoni (ogni busta conta 2) è in `6d7b1e5`, dopo l'APK: sui telefoni c'è ancora il freno a 80 ÷ telefoni,
che col team intero su internet può superare i 100 messaggi al secondo.

### Terza prova: registro dei cambi e tre dispositivi (3 dicembre, 21:42-22:04)

Commit `864cc88` (righe `[team]` nel registro attività) e `da8730f` (correzione). APK su Poco (`192.168.8.115`) e S25
(`100.115.151.30`), computer con l'app web (porta 8093). Ogni dispositivo scrive nel registro, per ogni cambio, «partiti»
e «arrivo» con lo stesso nome (`telefono:numero`), la strada e il ritardo rispetto all'ora del cambio. Orologi misurati
contro il PC (andata e ritorno più corta di 8): Poco +25 ms, S25 −69 ms, incertezza circa ±70 ms; i numeri qui sotto
sono già corretti. Il cambio è il peso di un prodotto di prova (PROVA-RETE-1 dal computer, PROVA-RETE-2 dai telefoni).
Registri grezzi in `registro-prove/` (fuori da git) e nella cartella delle note condivise.

Dispositivi: computer `qPu5Z3`, Poco `FUHjux`, S25 `P7aovO`. Il computer non sta sul Wi-Fi del team (il browser non
può aprire la porta 47821): con i telefoni parla solo da internet.

| Prova (prima della correzione) | Risultato |
| --- | --- |
| Computer → Poco e S25, Poco davanti | internet, dal vivo: Poco circa 240 ms, S25 circa 210 ms dall'ora del cambio |
| Poco → S25, Wi-Fi | circa 130 ms dal tocco «Salva» (40 ms di viaggio, il resto è il Poco che salva) |
| Poco → computer, internet | circa 290 ms dal tocco |
| S25 → Poco, Wi-Fi | circa 107 ms dal tocco (40 ms di viaggio) |
| S25 → computer, internet | circa 216 ms |
| Poco in secondo piano da 40 s, cambio dal computer | **20,5 s**: al Poco era caduto internet 40 s dopo l'uscita, MIUI ha fermato la parte JS per 65 s; arrivato col recupero tramite l'S25 sul Wi-Fi, prima della riapertura |
| Poco riaperto, cambio dal Poco | arriva al computer, ma la strada verso il computer è tornata solo 25 s dopo la riapertura |
| Schermo del Poco bloccato da 33 s, cambio dal computer | dal vivo, circa 340 ms (internet ancora su) |
| Schermo bloccato 75 s (internet caduto a 49 s), sbloccato, cambio dal computer dopo 7 s | dal vivo, circa 190 ms (internet ricollegato in 1 s) |
| Poco sbloccato, cambio dal Poco dopo 26 s | al computer in 271 ms tramite l'S25 (ponte), la strada diretta è arrivata 3 s dopo |

Cause trovate e corrette (`da8730f`):
1. **Strada verso chi sta su internet solo dopo 30 s.** All'avvio, a ogni riapertura e a ogni ricollegamento a internet
   nessuno mandava il proprio vettore finché non scattava il giro di 30 s; senza «l'ho sentito da poco» il motore non
   manda dal vivo. Ora «ci sono» (`SyncEngine.hello`) a tutto il team all'avvio, quando internet si ricollega e quando
   l'app torna davanti.
2. **Il ponte non girava.** L'S25 non girava al Poco i cambi del computer perché il computer diceva di arrivare al Poco
   da internet, ma il Poco in secondo piano aveva perso internet. Ora chi sta sul Wi-Fi gira lo stesso quando chi manda
   arriva a quel collega solo da internet (sul Wi-Fi il doppione costa niente e si scarta); tra telefoni tutti sul Wi-Fi
   resta una busta sola.

| Prova (dopo la correzione) | Risultato |
| --- | --- |
| Computer ricaricato | strada verso i due telefoni 0,26 s dopo «in ascolto» (prima 30 s) |
| Poco in secondo piano da 19 s, cambio dal computer | dal vivo, circa 550 ms; l'S25 lo gira anche sul Wi-Fi |
| Poco in secondo piano da 87 s, internet caduto da 37 s | **dal vivo tramite l'S25 sul Wi-Fi, circa 0,5 s** (prima 20,5 s) |
| Poco riaperto | strada verso il computer 0,44 s dopo la riapertura (prima 25 s) |

La radio, misurata a parte (ping): Poco ↔ modem 2-40 ms, media 5-8 ms (Poco sul 2,4 GHz, 192 Mbit/s); S25 ↔ modem
4-13 ms (5 GHz); computer ↔ S25 5-58 ms; computer ↔ Supabase circa 40-50 ms di andata e ritorno. Sotto il millisecondo
tra due dispositivi via radio non si va: il pavimento è di qualche millisecondo sul Wi-Fi e di 60-80 ms su internet.
Dove va il tempo oggi: sul Wi-Fi circa 40 ms di viaggio (due tratti radio attraverso il modem, con il risparmio
energetico dei telefoni) più 70-90 ms del telefono che salva la scheda prima di mandare; su internet 100-200 ms li prende
la richiesta HTTP a Supabase per ogni invio.

## Aperto

- Il backup su Google Drive è un CSV: per recuperarlo serve Impostazioni › Importa (non c'è ancora un «Ripristina dal
  Drive»). Le copie di riserva della rete invece si ripristinano dalla scheda Team.
- SKU `LOG-<anno>-N` fatti offline su due telefoni possono coincidere; `usageCount` delle automazioni può perdere uno
  scatto (vince l'ultimo).
- Una foto arrivata sul Wi-Fi si vede riaprendo la schermata del prodotto.
- Nella chat l'intestazione di Mario dice «da remoto, via internet» anche quando passa da Sara (la pagina Team dice giusto «tramite Sara»).
- Una riga cancellata entro 10 s da quando è arrivata dal team torna (protezione contro gli elenchi vecchi).

## Quarta prova (3/12 notte): Wi-Fi senza risparmio e carico con 15 telefoni (`claude/amazing-wright-f46e22`, `4fa9ef1`)

**Wi-Fi senza risparmio energetico.** Il servizio «Raggiungibile» teneva sveglio il processore ma non la radio Wi-Fi:
con il risparmio la radio si sveglia solo al segnale del modem e i pacchetti in arrivo aspettano. Ora il servizio
prende due blocchi Wi-Fi: «bassa latenza» (Android 10+, vale con l'app davanti e lo schermo acceso) e «alte
prestazioni» (vale anche dietro e a schermo spento, ignorato da Android 14 in su). Verificato con `dumpsys wifi`: il
Poco li tiene tutti e due, l'S25 (Android 17) solo «bassa latenza».

Ping dal computer al Poco (40 pacchetti per stato, stesso Wi-Fi 2,4 GHz):

| Stato del Poco | Mediana | 90% sotto | Massimo |
|---|---|---|---|
| schermo acceso, senza blocco | 63 ms | 116 ms | 158 ms |
| schermo acceso, con blocco | 5 ms | 23 ms | 72 ms |
| schermo spento, senza blocco | 109 ms | 329 ms | 660 ms |
| schermo spento, con blocco | 4 ms | 11 ms | 32 ms |

Ogni salto sul Wi-Fi verso il Poco costa ora pochi millesimi invece di un decimo di secondo; il ponte (due salti) ne
guadagna il doppio. Limite: sull'S25 dietro o a schermo spento il blocco non vale (Android 14+); consumo di batteria
non misurato.

**Carico con 15 telefoni** (`__tests__/syncLoad.test.ts`, motore, copia e cifratura veri, rete in memoria; tempi di
calcolo su questo computer):

- 15 telefoni, 500 prodotti, 1.500 modifiche fatte insieme: tutti uguali alla fine, 28 buste per modifica (una per
  collega, scheda e Cronologia), 8 ms di calcolo per modifica su tutta la rete.
- Un collega importa 3.000 prodotti (1,9 MB): 784 buste, 40 MB sulla rete in tutto (2,9 MB per collega), 2,5 s di
  calcolo per tutti e 15. Arrivano a tutti.
- Una galleria di 10 foto WebP da 300 KB (3 MB; in app le foto sono WebP al massimo 1920×1080): 180 buste e 5,4 MB per
  collega, 153 ms di calcolo per collega.

**Difetto trovato:** le foto viaggiano codificate due volte in base64 (la foto, poi la busta cifrata): 1,8 volte il
peso. Sul Wi-Fi a 2,4 GHz (20-50 Mbit/s veri, condivisi) la galleria per 14 colleghi è circa 75 MB: 12-30 s se parte
tutta da un telefono. Rimedio: pezzi di foto in binario sul Wi-Fi (da fare), e chi ha già la foto la passa agli altri.

**Librerie mesh già fatte** (ricerca del 3/12, da verificare sui siti prima di scegliere):

- Ditto: SDK commerciale per sincronizzare dati senza internet (Bluetooth, Wi-Fi diretto, rete locale, cloud), con
  React Native; non va con Expo Go (l'app usa già il build nativo). Sostituirebbe il motore e la copia: lavoro grande,
  licenza a pagamento.
- Bridgefy: mesh Bluetooth per messaggi brevi, non per dati e foto.
- Pacchetti Wi-Fi Direct o BLE per React Native: piccoli, solo Android, poco mantenuti.
- Nearby Connections di Google: solo Android, nessun wrapper React Native affidabile trovato.

Conclusione: la lentezza misurata non veniva dal protocollo (il Wi-Fi diretto tra telefoni fa 4 ms), ma dal risparmio
energetico e dalla strada che tornava tardi. Una libreria non toglie i limiti di MIUI. Conviene tenere il motore e, se
serve, provare Ditto a parte.

## Quinta prova (3/12 notte): foto in binario, internet sul websocket, prova di velocità (`claude/priceless-hertz-f98a58`, da `df345c7`)

Commit: `bf82d2f` (foto), `478f3f9` (internet sul websocket), `478beb0` e `3ccf8f2` (prova di velocità), `68773fc` e
`1b8fd19` (modem anche con la VPN). APK `1b8fd19` (`D:/tmp/SyncroFlow-3dic-u-rete5.apk`, compilato in `D:/tmp/sf-apk`
dallo stesso commit) su Poco e S25. Per scelta dell'utente (3/12 notte) le prove sui telefoni sono **solo sul Wi-Fi**:
internet non è stato misurato.

**Foto (jest, `__tests__/syncLoad.test.ts`, galleria di 10 WebP da 300 KB a 14 colleghi).**

| | Prima (`df345c7`) | Dopo (`bf82d2f`) |
|---|---|---|
| Buste per collega | 180 | 124 (70 di foto, il resto richieste e conferme) |
| MB sulla rete per collega | 5,4 | 4,0 |
| MB sulla rete in tutto | 75,6 | 56,7 |
| MB mandati dal telefono che ha la foto | 75,6 (tutto lui) | 12,1 |
| Il telefono più carico | 75,6 | 12-18 (varia da un giro all'altro) |

- Il pezzo di foto si chiude come byte (`sealBytes`) e la busta passa una base64 sola: pezzi da 45.000 byte invece di
  24.000 caratteri base64. La riga di testo del Wi-Fi (64.000 caratteri) non cambia: 4,0 MB è il minimo senza cornici
  binarie sulla presa (con quelle si scende a circa 3 MB: non fatto, serve cambiare `LineReader` e la scrittura).
- Si chiede la foto prima a chi ha mandato il prodotto, poi a un collega a caso. Chi la dà la manda al massimo a due
  colleghi insieme, finché non dicono «presa» (`fok`); chi aspetta va da un collega che l'ha già (`fgo`), fino a 3
  passaggi. Un telefono con l'app di prima riceve i pezzi in base64 come allora.
- Sullo stesso modem il totale in aria non cambia (ogni byte passa due volte dal modem chiunque lo mandi): il passaggio
  di mano toglie il carico al telefono che ha fatto la foto (cifratura, batteria) e lascia andare avanti la galleria se
  lui esce dal Wi-Fi.
- **Mai provato sui telefoni**, anche se l'APK installato su Poco e S25 usa già questa strada per ogni foto sul Wi-Fi:
  primo controllo da fare (un prodotto con una foto nuova su un telefono, che compaia sull'altro).
- La copia dei byte di una foto che si sta dando resta in memoria al massimo 60 s e per 8 foto alla volta.

**Internet sul websocket (`478f3f9`).** Supabase manda sul websocket solo in un canale in cui si è entrati, e tutti
quelli del canale ricevono tutto: entrare nella casella di un collega avrebbe moltiplicato le consegne per il numero di
telefoni (e il conto del piano). Si usa un canale per ogni **coppia** di telefoni (`utils/sync/pairs.ts`), con conferma
del servizio (`ack`); si manda lì solo se l'altro è stato sentito sul canale della coppia negli ultimi 90 s, se no
richiesta HTTP alla sua casella come prima. In jest è provato solo il registro delle coppie (`PairBook`): l'entrata nel
canale, l'invio con conferma e la scelta websocket/HTTP non hanno test e non hanno mai portato una busta. Sui telefoni
il registro dice solo che i canali di coppia si aprono (S25 e Poco, 23:21-23:30); la misura prima/dopo chiesta **manca**
(prove solo sul Wi-Fi, scelta dell'utente). Da misurare: «presi dal trasporto in …» prima
100-200 ms (HTTP), atteso circa un'andata e ritorno verso Supabase (40-50 ms dal computer).

**Prova di velocità** (Rete del team › Prova di velocità; scelta Wi-Fi / Internet / Tutte e due con
`@react-native-segmented-control`, pulsante `pressto`, esito in un toast). Misure sui telefoni, solo Wi-Fi, Poco e S25
tutti e due sul 5 GHz, app davanti con «Rete del team» aperta:

| Da | Verso | Andata e ritorno (mediana, peggiore) | Velocità | Prove |
|---|---|---|---|---|
| Poco | modem 192.168.8.1 | 3,5-4,4 ms (4,5-11 ms) | collegamento Wi-Fi 866 Mbit/s, segnale 99% | 3 |
| Poco | S25 | 22-31 ms (34-50 ms) | 2,4-2,6 Mbit/s | 3 |
| S25 | modem | 4,5-4,8 ms (5,9-7,8 ms) | collegamento 780 Mbit/s in partenza, 866 in arrivo | 2 |
| S25 | Poco | 29-35 ms (40-98 ms) | 2,0-2,5 Mbit/s | 6 |

Prima misura del modem sull'S25: «non disponibile», perché con Tailscale acceso la rete attiva è la VPN e Android
non mostra la rete Wi-Fi all'app; ora il modem si prende dal DHCP del Wi-Fi (`1b8fd19`).

**Cosa dicono i numeri.** La radio è veloce (4 ms e centinaia di Mbit/s verso il modem); tra due telefoni dentro l'app
un pacchetto minuscolo fa 22-35 ms andata e ritorno e i pacchetti grossi passano a circa 2,5 Mbit/s. Il tempo va
dentro l'app, non nell'aria. **Dove, non è misurato**: i sospetti sono la cifratura `tweetnacl` in JavaScript, la
base64 della busta, il testo JSON, la lettura delle righe e, verificato nel codice, `react-native-tcp-socket`, che
passa ogni scrittura e ogni arrivo da JS ad Android in base64 (`src/Socket.js`, righe 367 e 447): un'altra codifica
per verso che le cornici binarie non toglierebbero. Con questa velocità una galleria da 3 MB (4 MB sul filo) costa circa 13 s per
collega se parte tutta da un telefono; con il passaggio di mano più colleghi la danno insieme. Da fare dopo, nell'ordine:
misurare sul telefono dove va il tempo per pacchetto (chiusura, scrittura sulla presa, attesa, apertura) con righe
`[team]`; poi, secondo il risultato, presa senza base64 (modulo nativo o un'altra libreria), cifratura nativa
(libsodium), cornici binarie.

### Quinta prova, seconda parte (4/12, 0:00): foto vera, internet, dove va il tempo

L'utente ha poi permesso una foto vera tra i telefoni e una prova su internet. Commit `c959407` (righe `[team]` per foto
e prova; su internet confronto websocket e HTTP di prima, forzato con `http` nel messaggio) e `5f37160` (raffica di 50
pacchetti con p95, misura sul telefono di chiusura, apertura, base64 e JSON di una busta da 45 KB, `utils/sync/bench.ts`).
APK `5f37160` (`D:/tmp/SyncroFlow-3dic-u-rete6.apk`) su Poco e S25. jest 1046 passati e 2 saltati (1048), tsc 0 errori.

**Foto vera.** Due prove sul Wi-Fi, letto nel registro `[team]` dei due telefoni:

| Da | Foto | Dimensione sul filo | Pezzi | Tempo |
|---|---|---|---|---|
| Poco (fotocamera) | scatto vero, nero (telefono girato) | 7 KB in WebP | 1 in binario | chiesta e arrivata nello stesso istante, 12 ms dal primo pezzo |
| S25 (galleria) | JPEG di prova da 2,3 MB, ricompresso dall'app | 664 KB in WebP | 15 in binario | 2,4 s dalla richiesta, 1,8 s dal primo pezzo (circa 2,2 Mbit/s) |

L'altro telefono chiede la foto a chi gli ha mandato il prodotto, la riceve in binario e la mostra: la strada nuova
funziona sui telefoni veri. Una modifica partita mentre passava la foto da 664 KB è arrivata con 820 ms di ritardo
(le altre 60-220 ms): la foto occupa la presa e il telefono. Il Computer della squadra (app web, `qPu5Z3`) non ha questo
codice: non è stato provato.

**Dove va il tempo** (S25, la misura della prova, una busta da 45 KB, media di 5). `sealBytes` e `openBytes`
comprendono la base64 della busta, quindi i numeri si leggono così: cifratura `tweetnacl` pura circa 20 ms (chiusura
25-28 meno 6 di base64) e apertura circa 19 ms (34 meno 15); base64 della busta 6 + 15 ms; base64 andata e ritorno
della libreria del Wi-Fi (`react-native-tcp-socket`) 46 ms; JSON 0,3 ms. In tutto **circa 106 ms di calcolo in
JavaScript per busta da 45 KB: circa 68 ms di base64 (63 %) e 39 ms di cifratura (37 %)**. È coerente con il tetto
misurato (2,3-2,7 Mbit/s: 45 KB in 0,1 s fanno circa 3,5 Mbit/s), ma è un'ipotesi forte, non una prova: i 106 ms
sommano chi manda e chi riceve misurati tutti e due sull'S25, mentre in realtà lavorano due telefoni insieme, e il Poco
(più lento, chi riceve nella prova) non è misurato: da lui il pulsante «Rete del team» non c'è, lo vede solo il titolare.

**Raffica** (50 pacchetti minuscoli insieme, S25 → Poco sul Wi-Fi, Poco con l'app davanti): mediana 205 ms, p95 220 ms,
peggiore 221 ms (in fila: circa 4 ms per pacchetto). Con il Poco in secondo piano: mediana 282, p95 333 ms. Andata e
ritorno di un pacchetto da solo in questa prova 51-52 ms (prima 29-35 ms): i telefoni erano appena stati usati per la
foto, non è chiaro perché sia più alto.

**Internet** (S25 → Poco, tutti e due sul Wi-Fi di casa, strada forzata su internet; il Wi-Fi non è stato spento: il
Poco perderebbe adb e l'S25 è il telefono dell'utente):

| Strada | Andata e ritorno (5 prove) | Mediana | Velocità |
|---|---|---|---|
| websocket nel canale della coppia | 399/329/363/269/232 ms | 329 ms | 0,9 Mbit/s |
| richiesta HTTP come prima | 537/321/375/358/420 ms | 375 ms | 1,2 Mbit/s |

**Nessuna differenza misurabile per ora**: 5 prove per strada, intervalli che si sovrappongono (232-399 contro
321-537 ms) e velocità a rovescio (0,9 contro 1,2 Mbit/s). In più il registro non dice busta per busta quale strada
ha preso: che i pacchetti «websocket» siano passati davvero dal canale della coppia è probabile (canali aperti da
tutti e due), non dimostrato. Il prima/dopo su internet chiesto per questo lavoro resta **aperto**: serve una riga
`[team]` che conti gli invii websocket e HTTP in `postMany` e una prova con 15-20 pacchetti per strada (nuovo APK e
di nuovo l'S25). La prima prova su internet è fallita: il Poco a batteria spegne lo schermo, l'app va
in secondo piano e dopo un minuto il collegamento con Supabase cade (`CHANNEL_ERROR`); con l'app davanti ha risposto.

**Difetto trovato (fuori dalla rete).** Sul Poco (Android 12) «Galleria» nella modifica del prodotto dice «Permesso
negato» anche con il permesso dato: `pickPhotos` chiede il permesso della libreria a Expo, che su Android 12 vuole
anche la scrittura, mentre la pagina dei permessi dice giustamente che per la galleria non serve. Sull'S25 (Android 17)
funziona. Non corretto qui.

**Prossimo passo, dai numeri.** Prima la base64 (circa 68 ms per busta): presa del Wi-Fi senza base64 (modulo
nativo o un'altra libreria) e busta in byte; poi la cifratura nativa (libsodium via JSI, circa 39 ms). Misurare anche
il Poco e ripetere la stessa prova. A parte: il conto websocket/HTTP su internet (sopra).

**Rimasto sui telefoni.** Sul Poco resta il permesso «foto» dato con `pm grant` per la prova. Le foto di prova sono ora
nei prodotti del team PROVA-RETE-1 (scatto nero dal Poco) e PROVA-RETE-2 (JPEG di prova dall'S25); il file di prova è
stato cancellato dalle due gallerie. La causa del difetto della galleria (Expo chiede anche la scrittura) è dedotta
dal codice e dal permesso dato che non cambia nulla, non provata.

## Sesta prova (4/12 mattina): Wi-Fi senza base64, cifratura nativa (`claude/rete-senza-base64`, da `claude/priceless-hertz-f98a58`)

Commit `4c3b8e3` (modulo nativo `modules/sf-socket`, cornici binarie, libsodium, misura prima/adesso anche sul collega,
conteggio websocket/HTTP) e `d7b4d86` (react-native-libsodium compila su Windows: `scripts/fix-libsodium-cmake.js` in
`postinstall`). APK `SyncroFlow-4dic-rete7` su S25 e Poco (stessa chiave di firma, `install -r`). jest 1056 passati e 2 saltati
(1058, 10 nuovi in `__tests__/lanBinary.test.ts`), tsc 0 errori.

**Cosa è cambiato.**
- Presa del Wi-Fi nostra (`sf-socket`, Kotlin, Expo Modules): i byte passano tra JavaScript e Android come
  Uint8Array, senza base64. Se il modulo manca si torna a `react-native-tcp-socket`.
- Busta in byte (`BinEnvelope`) e cornice binaria sul socket `[0][lunghezza][1][corsia][chiave 32][nonce 24][box]`,
  scelta con `b:1` nel saluto: un telefono con l'app di prima non lo manda e riceve le righe JSON come prima. Su
  internet la busta torna in base64 (`wireEnvelope`).
- Cifratura con libsodium nativa (`crypto_secretbox_easy`, stessi byte di `nacl.secretbox`), accesa solo se passa
  la prova all'avvio (`checkSecretBox`): altrimenti resta tweetnacl.
- Prova di velocità: PRIMA e ADESSO misurati nello stesso APK, anche sul collega (`bq`/`br`).
- `postMany` conta gli invii websocket e HTTP e lo scrive nel registro ogni 5 s al massimo.

**Calcolo per busta da 45 KB** (media di 5, misurato su ogni telefono):

| Telefono | PRIMA (tweetnacl, base64, JSON, base64 della libreria) | ADESSO (libsodium, cornice, passaggio JS-Android) |
|---|---|---|
| S25 | 108 ms: chiusura 21, apertura 19, base64 6 + 15, JSON 0,4, libreria 46 | 1,7-1,8 ms: chiusura 0,8-0,9, apertura 0,8, cornice 0-0,1, passaggio 0 |
| Poco | 188 ms: chiusura 27, apertura 26, base64 12,5 + 29, JSON 0,6, libreria 92 | 1,4 ms: chiusura 0,6, apertura 0,6, cornice 0,1, passaggio 0,1 |

Una seconda misura del Poco (con l'S25 che lo chiedeva subito dopo una prova) ha dato 232 → 2 ms. In tutto il calcolo
per busta scende di circa **60 volte sull'S25 e 100-130 volte sul Poco**.

**Wi-Fi tra i telefoni** (S25 → Poco, tutti e due con l'app nuova, Poco con l'app davanti):

| Misura | Prima (quinta prova) | Adesso |
|---|---|---|
| Velocità a pacchetti da 30.000 caratteri | 2,0-2,7 Mbit/s | **9,7 Mbit/s** |
| Andata e ritorno di un pacchetto | mediana 29-52 ms | mediana 30 ms (13-43) |
| Raffica di 50 | mediana 205, p95 220 ms | mediana 220, p95 229 ms |
| Modem | — | 4,5 ms, collegamento 780 Mbit/s a 5,5 GHz |

La velocità quadruplica; la raffica e il pacchetto da solo non cambiano: non dipendevano da cifratura e base64. Il
limite rimasto per i pacchetti grossi della prova è probabilmente la codifica in UTF-8 in JavaScript del testo da
40 KB dei pacchetti `sp` e l'attesa pacchetto per pacchetto: è un'ipotesi, non misurata. I pezzi di foto veri non
passano da lì.

**Foto vera** (S25 → Poco sul Wi-Fi, JPEG di prova da 1,3 MB aggiunto da Galleria a PROVA-RETE-1, ricompresso
dall'app): 287 KB in WebP, 7 pezzi in binario, **arrivata 131 ms dopo il primo pezzo** (circa 17 Mbit/s, 22 ms a
pezzo). Prima: 664 KB in 15 pezzi in 1,8 s dal primo pezzo (circa 120 ms a pezzo). Foto diverse, quindi il confronto
giusto è il tempo per pezzo: circa 5 volte meno. Le modifiche partite insieme sono arrivate con 214-308 ms di ritardo.

**Compatibilità con l'app di prima** (S25 nuovo, Poco ancora con `rete6`): stretta di mano riuscita, andata e ritorno
mediana 21 ms, nessun pacchetto perso, raffica mediana 273 / p95 285 ms, prova del collega senza risposta (come
previsto). **Da verificare prima di unire su `main`: velocità solo 0,2 Mbit/s** sui pacchetti grossi, circa dieci
volte meno che tra due app di prima, in una prova sola e **non spiegata** (forse i pacchetti grossi sono andati in
tempo scaduto e il tempo li comprende, o il Poco con l'app di prima è lento a ricevere quello che la presa nuova
scrive tutto insieme). Non ripetuta: il Poco è stato aggiornato subito dopo. Conta solo finché nel team convivono
le due versioni dell'app.

**Internet** (S25 → Poco, tutti e due sul Wi-Fi di casa, strada forzata su internet, Poco sveglio con l'app davanti,
due giri: 20 pacchetti per strada contando i 2 di riscaldamento e i 3 grossi):

| Strada | Andata e ritorno (10 prove) | Mediana | Velocità | Invii contati |
|---|---|---|---|---|
| websocket nel canale della coppia | 214/194/204/182/255/189/199/229/234/225 ms | **circa 209 ms** | 1,6-1,8 Mbit/s | websocket 7 → 17 → 27: 10 a giro |
| richiesta HTTP come prima | 277/296/303/328/243/318/308/246/269/277 ms | **circa 287 ms** | 2,0 Mbit/s | HTTP 61 → 71 nel secondo giro (10); nel terzo 71 → 76 a metà giro, fine non letta |

Adesso la differenza si vede: il websocket è più veloce di circa 80 ms (27 %) sui pacchetti piccoli; 8 prove HTTP su
10 sono più lente di tutte quelle websocket (182-255 contro 243-328 ms: due prove HTTP, 243 e 246, cadono dentro). Sui pacchetti grossi l'HTTP resta un po' più veloce (2,0 contro
1,6-1,8 Mbit/s). Il contatore dice che i pacchetti «websocket» sono passati dal canale della coppia: 10 a giro (7 → 17 → 27),
quanti ne manda la prova (2 di riscaldamento, 5 piccoli, 3 grossi). Nel giro forzato su HTTP il conto HTTP sale di
6 + 4 = 10 nel secondo giro (61 → 67 → 71), di nuovo quanti ne manda la prova, e il websocket resta fermo: coerente
con 10 invii HTTP a giro. Il conto è per finestre di 5 s e comprende anche gli altri messaggi del telefono (il «ci
sono» al team, i cambi verso il Computer della squadra), quindi è una conferma forte, non busta per busta.

**Primo giro su internet fallito, ed è il difetto del secondo piano.** Il Poco a batteria aveva lo schermo spento
(`mWakefulness=Asleep`): 4 pacchetti su 5 persi per strada, e nel suo registro i timer JavaScript arrivano con
10-12 s di ritardo e una richiesta a Supabase ci ha messo 182 s. Il servizio in primo piano (`TeamLinkService`) era
attivo e l'app non è nella lista bianca del risparmio energetico (`dumpsys deviceidle whitelist`): con lo schermo
spento Android/MIUI rallenta l'app fino a non rispondere. È lo stesso che l'utente ha visto con i messaggi che
arrivano solo quando il telefono si accende. Da trattare a parte.

**Rimasto sui telefoni.** I due telefoni hanno `rete7`. La foto di prova è nel prodotto PROVA-RETE-1 (sesta foto);
il file è stato cancellato dalla galleria dell'S25. `svc power stayon` rimesso a false sui due telefoni
(`stay_on_while_plugged_in` = 0 su tutti e due, file assente dalla galleria: controllato).

## Settima prova (4/12 pomeriggio): versioni diverse nello stesso team, telefono a schermo spento (`claude/rete-versioni-schermo`, da `2dcd471`)

Commit `8c85c21` (lettore del Wi-Fi, livello del protocollo nel saluto, riga «versione precedente» per il
titolare), `e33f042` (timer a schermo spento, frasi della prova di velocità), `ab1e33c` (arrivo e conferma dei
messaggi di chat nel registro). APK `D:/tmp/SyncroFlow-4dic-rete8.apk` (commit `ab1e33c`, stessa chiave di firma,
`install -r`). Telefoni: S25 Ultra (titolare, «Sara») e Poco X3 Pro («Mario», a batteria), stesso Wi-Fi a 5,5 GHz
(modem a 5 ms, collegamento 780 Mbit/s).

### Punto 1: app nuova e app di prima nello stesso team

**Causa vera degli 0,2 Mbit/s (misurata, non era la versione).** Il lettore del Wi-Fi (`FrameReader.push` in
`utils/chat/lan.ts`) cercava l'a-capo con `indexOf` su tutto il buffer riusato, anche oltre i byte validi: quando una
riga JSON arrivava spezzata in due letture TCP trovava un a-capo vecchio, consegnava una riga fantasma, perdeva quella
vera e da lì ogni lettura dava errore (ingoiato): collegamento aperto ma sordo, mentre l'altro telefono continuava a
sentire i ping. Nella prova una risposta `sr` andava persa e il conto aspettava i 12 s di tempo scaduto:
7 × 40 KB × 8 / 12 s ≈ 0,19 Mbit/s. Riprodotto sui telefoni (ore 12:18: un giro a 0,2 Mbit/s, il successivo 10 su 10
senza risposta) e con una prova jest che fallisce sul codice di prima (`__tests__/lanReaderSplit.test.ts`). Il difetto
c'era anche tra due app uguali (chat, ping e stretta di mano sono righe JSON): con l'app di prima capitava di più
perché lì **tutto** passa in righe JSON lunghe.

**Correzione.** L'a-capo si cerca solo nei byte validi; se la lettura dà comunque errore il collegamento si chiude e
si richiama (riga `lettura rotta` nel registro) invece di restare sordo. Il saluto `hi` dichiara il livello
(`p`, oggi 2; `b:1` senza `p` = livello 1 di `rete7`; niente = livello 0, app fino al 3/12): i due telefoni usano il
livello più basso dei due, un `p` illeggibile vale come assente, `v` resta 1 (le app di prima rifiutano un `v`
diverso). Il livello viaggia anche nel «ci sono» della chat (`pv`), così vale pure per chi sta solo su internet.
Prove jest per ogni coppia di livelli 0, 1, 2, 3 e «rotto» (`__tests__/netProto.test.ts`).

| S25 → Poco sul Wi-Fi | Prima (S25 `rete7`, Poco `rete6`) | Adesso (S25 `rete8`, Poco `rete6`) | Adesso (tutti e due `rete8`) |
|---|---|---|---|
| Velocità, pacchetti da 30.000 caratteri | 2,6-3,4 Mbit/s in 4 giri riusciti; **0,2 Mbit/s** e poi 10 su 10 senza risposta quando scattava il difetto | **3,1-4,0 Mbit/s in 15 giri su 15** (3,5/3,8/3,7/3,7/3,7 e 3,1/3,5/3,9/3,8/3,6/3,8/4,0/3,8/3,5/3,4) | **10,4-14,8 Mbit/s in 12 giri su 12** (sesta prova: 9,7) |
| Pacchetti senza risposta | fino a 10 su 10 | 0 | 0 |
| Andata e ritorno, mediana | 37-44 ms | 21-44 ms | 15-27 ms |
| Raffica di 50 | mediana 262-308, p95 330-366 ms | mediana 191-273, p95 214-321 ms | mediana 124-233, p95 146-244 ms |
| Righe `lettura rotta` | — | nessuna | nessuna |

**Foto vera** (JPEG di prova da 830 KB aggiunto da Galleria sull'S25, ricompresso dall'app in WebP da 497 KB, 12 pezzi):

| Verso | Tempo dal primo pezzo |
|---|---|
| S25 `rete8` → Poco `rete6` (righe JSON e base64, la strada «di prima») | 1.202 ms (circa 3,3 Mbit/s) |
| S25 `rete8` → Poco `rete8` (cornici binarie) | **174 ms** (circa 23 Mbit/s) |
| Poco `rete6` → S25 `rete8` (foto della fotocamera, 33 KB, 1 pezzo) | 15 ms |

La foto dal Poco è piccola perché su questo ramo «Galleria» sull'Android 12 del Poco dà ancora «Permesso negato»
(corretto nel ramo della Galleria, non in questo): si è usata la fotocamera, che inquadrava il soffitto. Un messaggio
di chat da 2.305 caratteri tra due `rete8` è stato confermato in 188 ms.

**Che cosa vede il titolare.** In «Team e collegamento», scheda «Persone del team», sotto il collega: «Mario ha una
versione precedente dell'app: funziona, ma più lenta.» (livello 0; per il livello 1 «funziona, ma conviene
aggiornarla»). Visto sull'S25 con il Poco su `rete6`. Nel registro: «Wi-Fi con FUHjux: la sua app è al livello 0, la
mia al 2: ci parliamo al livello 0 (righe JSON, come prima)».

**Perché 3-4 Mbit/s con l'app di prima e 10-23 con la nuova, su un Wi-Fi da 780 Mbit/s.** Il limite non è il Wi-Fi
(il modem risponde in 5 ms): è il lavoro dell'app per ogni pezzo. Con l'app di prima ogni pezzo da 45 KB costa
circa 110 ms sull'S25 e 190-220 ms sul Poco (cifratura in JavaScript, base64 due volte); con la nuova circa 2 ms. Il
resto del tempo non è stato scomposto in questa prova (filo unico di JavaScript, attese tra un pezzo e l'altro: da
misurare). La prova di velocità manda solo 3 pacchetti grossi e conta anche un'andata e ritorno: sottostima; la foto
vera dà il numero più onesto (23 Mbit/s).

### Punto 2: telefono con lo schermo spento

**Causa (misurata sul Poco, app di prima, a batteria).** Con lo schermo spento il telefono resta sveglio: il servizio
in primo piano è attivo, il blocco di sveglia `SyncroFlow:TeamLink` e i blocchi del Wi-Fi sono tenuti (`dumpsys`),
l'app è nella lista bianca del risparmio energetico come `user`, bucket 5, MIUI non la congela. La strada Wi-Fi
risponde perché arriva da Android, senza aspettare JavaScript. **Si fermano i timer di JavaScript**: React Native li
fa partire con i fotogrammi dello schermo, che a schermo spento non ci sono. Senza timer: le richieste `fetch` restano
appese (finiscono quando si riaccende lo schermo), il battito di Supabase si ferma e il canale internet si chiude dopo
circa 65 s (`CHANNEL_ERROR`), ripetizioni e scadenze non partono.

**Correzione.** `utils/bgTimers.ts` + `utils/installBgTimers.ts` (caricato per primo in `index.js`): su Android
`setTimeout`/`setInterval` passano da un registro che li fa partire sia col timer normale sia con un «colpo» che
`TeamLinkService` (Kotlin, filo `sf-timer`) manda ogni 200 ms solo mentre lo schermo è spento o l'app è dietro. Un
timer parte una volta sola (quello che arriva prima). Riga `[battito]` nel registro con i timer fatti partire dal colpo.

**Prova** (Poco a batteria, schermo spento con il tasto, app in secondo piano; dall'S25: una modifica a
PROVA-RETE-1, la prova di velocità Wi-Fi + internet, un messaggio di chat):

| Schermo spento da | Prima (`rete7` sul Poco, 14:16-14:33) | Adesso (`rete8` sul Poco, 13:57-14:14) |
|---|---|---|
| — | internet chiuso dopo **65 s** (`CHANNEL_ERROR` 14:17:11); timer fermi **136 s**; un invio a Supabase finito dopo 136.816 ms, quando è arrivato il messaggio dal Wi-Fi | internet sempre aperto; un solo ritardo dei timer (1,1 s, coperto: 481 timer partiti dal colpo) |
| 1 min | modifica: tocco andato a vuoto (non misurata); Wi-Fi 38 ms, 13,4 Mbit/s; internet non letto; chat confermata in 143 ms | modifica arrivata con **239 ms** di ritardo; Wi-Fi 29 ms, 11,6 Mbit/s; internet 209 ms (websocket) / 277 ms (HTTP), 0 persi; chat **153 ms** |
| 5 min | modifica 242 ms; Wi-Fi 25 ms; internet 211/289 ms; chat 154 ms | modifica **245 ms**; Wi-Fi 26 ms, 10,2 Mbit/s; internet 214/277 ms, 0 persi; chat **163 ms** |
| 15 min | modifica 282 ms; Wi-Fi 27 ms; internet 233/335 ms; chat 234 ms | modifica **350 ms**; Wi-Fi 29 ms, 10,1 Mbit/s; internet 191/308 ms, 0 persi; chat **185 ms** |

Attenzione nella colonna «prima»: a 1 minuto il messaggio di chat arrivato dal Wi-Fi ha **risvegliato** JavaScript
(i timer sono ripartiti alle 14:18:23 con il messaggio) e da lì l'app di prima ha continuato a funzionare per il resto
della prova, perché ogni 1-4 minuti arrivava di nuovo qualcosa. In magazzino, con un telefono che non riceve niente per
qualche minuto, l'app di prima resta sorda su internet finché non arriva qualcosa dal Wi-Fi o si accende lo schermo;
con l'app nuova internet resta aperto senza aiuti per tutti i 16 minuti (nessun `CHANNEL_ERROR`, invii ogni 30 s
regolari).

**Obiettivo raggiunto con il Poco nella lista bianca della batteria**: a 15 minuti di schermo spento modifica e
messaggio arrivano sul Wi-Fi in meno di 0,4 s. Sul Poco l'app era già nella lista bianca del risparmio energetico
(`user`, voce «Batteria senza limiti» attiva): **senza quell'esenzione non è provato**. Non provati nemmeno: ore di
schermo spento, MIUI dopo il riavvio, l'S25 a schermo spento (lì «Batteria senza limiti» è «Non attivo»).

**Batteria** (contatore di carica del Poco, stesso carico di prove): 47,5 mAh in 16,5 min con `rete8`, 39,3 mAh in
17 min con `rete7` (tutto il telefono, non solo l'app).

**Un'ora a schermo spento senza prove** (Poco, `rete9`, a batteria, nella lista bianca, Wi-Fi acceso, 15:18:39-16:18:39;
`dumpsys batterystats --reset` all'inizio):

| Misura | Valore |
|---|---|
| Contatore di carica, tutto il telefono | 2.441.046 → 2.287.568 µAh: **circa 153 mAh in un'ora** (livello 60 → 56 %) |
| Scarica a schermo spento (batterystats) | 144 mAh in 58 min; schermo acceso 2 min all'inizio |
| Riposo del telefono (Doze) | solo leggero, 54 min in 2 volte; mai riposo profondo (con ADB collegato via Tailscale) |
| App (`u0a514`, stima di batterystats) | **38 mAh/h**: calcolo 13,9, Wi-Fi 18,3, wakelock 5,7 |

Lettura: l'app pesa circa un quarto della scarica del telefono a schermo spento, soprattutto per il Wi-Fi tenuto
sveglio (servizio «Raggiungibile» con il Wi-Fi senza risparmio energetico) e il «ci sono» ogni 30 s. **Il costo del
battito dei timer da solo non è isolato**: manca la stessa ora con `rete7` (da fare). Il telefono non entra mai nel
riposo profondo, ma durante la misura erano accesi anche ADB via Tailscale e il suo keepalive: non si può dare la
colpa all'app; la scarica di tutto il telefono (153 mAh) vale solo per questo banco di prova. Il numero dell'app è
la stima di batterystats (38 mAh/h). Per un turno di 8 ore a schermo spento la stima dell'app è circa 300 mAh, il 7 % della batteria del
Poco (4.198 mAh): da confermare con una misura lunga.

**Prova a 60 minuti non fatta**: alla fine dell'ora l'S25 era bloccato e chiedeva il segno di sblocco (lo Sblocco
avanzato non l'ha tenuto aperto); non lo inserisco, quindi modifica e messaggio dopo un'ora di schermo spento non sono
provati. Restano provati 1, 5 e 15 minuti.

### Punto 3: raffica in una scrittura sola

**Cosa è cambiato** (`src/services/chat/lanTransport.ts`, `pump`): verso un telefono al livello 2 le cornici in
attesa partono insieme in una scrittura sola, nell'ordine delle corsie, fino a 64 KB e 32 cornici; verso le app di
prima una cornice per scrittura come prima. Prove jest: ordine delle corsie, tetto di 64 KB, app di livello 0 e 1.

| Raffica di 50 (S25 → Poco, tutti e due all'app nuova, 10 giri) | Senza raggruppamento (`rete8`) | Con raggruppamento (`rete9`) |
|---|---|---|
| Mediana | 124-233 ms (mediana dei giri circa 165) | **114-180 ms** (circa 137) |
| p95 | 146-244 ms (mediana dei giri circa 176) | **123-206 ms** (circa 152) |
| Velocità a pacchetti grossi | 10,4-14,8 Mbit/s | 11,7-14,2 Mbit/s |

**Nessuna differenza misurabile**: le mediane dei giri scendono di circa il 15 %, ma gli intervalli si sovrappongono
(gli ultimi cinque giri senza raggruppamento, p95 146-159 ms, battono la maggior parte di quelli con). Il tempo della
raffica è soprattutto il lavoro di risposta del Poco a ogni pacchetto, non la scrittura. Il raggruppamento resta
(non peggiora, provato con jest), ma il numero dichiarato è: raffica di 50 p95 circa 150-175 ms, contro i 229 ms del
brief.

### Galleria sul Poco e pulsante dei permessi (richiesta dell'utente durante la prova)

Su questo ramo la galleria dava ancora «Permesso negato» sul Poco (Android 12): unito il commit della correzione già
fatta (`f981572` → `b385270`: la galleria passa dal selettore di Android, senza permessi). Nei Permessi la voce «Foto
della galleria» aveva un interruttore fermo che sembrava rotto: ora c'è un pulsante «Prova» che apre la galleria e
dice «La galleria funziona» (la foto scelta non si salva). Provato sul Poco: galleria aperta, foto aggiunta a
PROVA-RETE-1, arrivata sull'S25 (497 KB in 12 pezzi, **137 ms** dal primo pezzo).

**Grafici.** Nel ramo è unito anche `claude/grafici-rete-moderni` (grafici toccabili e picchi, `a1e7700`, senza
conflitti) per provarli insieme sui telefoni: l'APK `SyncroFlow-4dic-rete9` li contiene.

**Internet senza risposte dopo l'aggiornamento: misurate dalle 15:07 alle 15:11:49 (spiegato e corretto nell'ottava prova, più sotto: era la spiegazione (b)).** Dopo aver installato `rete9` sui due
telefoni (14:55) la rete del negozio ha avuto un momento storto: sul Poco invii a Supabase interrotti dopo 10 s
(14:56-14:57), sull'S25 due `CHANNEL_ERROR` (14:55:20 e 14:56:14), poi tutti e due «in ascolto». Dalle 15:07 alle
15:11:49 sette prove su internet dall'S25 non hanno avuto risposta (1 pacchetto senza risposta e la prova si ferma),
mentre il Poco era acceso, «in ascolto» e mandava il suo «ci sono» ogni 30 s; nel suo registro nessuna riga di
pacchetti arrivati. Alle 15:11:55 il Poco apre il canale della coppia con l'S25 e da lì 7 prove su 7 rispondono
(200-234 ms websocket, 245-306 ms HTTP, 0 persi). Il Wi-Fi non c'entra (stesse ore, 10 prove su 10). Prima delle
15:07 non ho fatto prove su internet, quindi la durata vera è tra 5 e 17 minuti.

Che cosa dice il registro del Poco (letto alle 16:30; quello dell'S25 era stato copiato alle 15:47 in
`s25-registro.txt` prima che uno script di prova lo cancellasse alle 16:19, e l'ottava prova l'ha letto): dalle 14:56:46 la sua casella è «in ascolto»; dalle 15:04 alle 15:11:49 nessuna busta arrivata da internet,
solo i suoi invii HTTP ogni 30 s (tutti 202, websocket 0 dall'avvio). Il Poco non manda mai niente all'S25 su
internet finché il Wi-Fi con lui è su, quindi il canale della coppia con l'S25 si apre solo quando risponde per la
prima volta: le 15:11:55 sono l'effetto, non la causa. Restano due spiegazioni, non distinte: (a) l'S25 dopo i suoi
`CHANNEL_ERROR` mandava ma Supabase non consegnava alla casella del Poco (abbonamento dato per aperto ma sordo);
(b) l'S25 non mandava davvero o mandava a un indirizzo vecchio. Per distinguerle serve il registro dell'S25 nello
stesso momento.
Va ripetuto (aggiornare l'app con internet instabile) prima di dire che internet è a posto dopo un aggiornamento.
La frase della prova in quel caso dice ancora «Nessun collega o modem ha risposto» anche in modalità Internet, dove il
modem non si prova: corretto in `SpeedTestCard.tsx` («Nessun collega ha risposto da internet»), non ancora in un APK.

**Test.** `npx tsc --noEmit` 0 errori. jest su tutto il ramo (con i grafici uniti): 77 file su 78, 1.104 passati, 2
saltati, **1 fallito**: «15 telefoni in magazzino: tutti modificano insieme» in `__tests__/syncLoad.test.ts` (55,7 buste
per modifica contro il tetto di 29) mentre girava con tutti gli altri file in parallelo (104 s); da solo passa (26 s).
La prova dipende dal carico del computer; il conto delle buste non passa dal codice cambiato qui (lettore, saluto,
scrittura raggruppata del Wi-Fi vero, timer di Android), ma non è dimostrato: da tenere d'occhio. Rifatto alle 15:50
con il computer libero: **78 file su 78, 1.105 passati, 2 saltati, 0 falliti**.

## Ottava prova (4/12 sera): internet dopo un guasto di rete, picchi per mesi e anni (`claude/rete-internet-grafici-00f966`, da `3036b42`)

APK `D:/tmp/SyncroFlow-4dic-rete10.apk` (commit `0ac06a7`, solo arm64-v8a: con 4 architetture il computer finiva la
memoria), installato su S25 e Poco alle 17:24-17:37. jest 79 file su 79, 1.116 passati, 2 saltati, 0 falliti; tsc 0
errori.

### Internet senza risposta dopo l'aggiornamento: la causa

Il registro dell'S25 delle 14:55-15:12 non era perso: era stato copiato alle 15:47 (`s25-registro.txt` nello
scratchpad della settima prova). Dice:

| Ora | S25 |
|---|---|
| 14:55:20 | guasto della rete del negozio: «Network request failed», `CHANNEL_ERROR` sulla casella e sui canali di coppia |
| 14:55:24 e 14:56:17 | websocket di nuovo «in ascolto», canali di coppia riaperti |
| **14:55:51 → 15:11:55** | **ogni invio HTTP a Supabase finisce «Aborted» dopo 10 s** (il tempo massimo del trasporto): circa 60 di fila |
| 15:07-15:11:49 | le 7 prove su internet senza risposta: il primo pacchetto va per HTTP (il Poco non era ancora nel canale della coppia) e non parte |
| 15:11:55 | due invii HTTP finiscono insieme (202 dopo 4,7 e 9,2 s) con un rinnovo dell'accesso (5,6 s): connessione nuova |

È la spiegazione **(b)**: l'S25 non mandava. Il websocket si era già ricollegato, ma la connessione **HTTP/2** già
aperta verso Supabase era morta senza che il telefono lo sapesse: React Native crea il client HTTP (OkHttp) senza tempi
massimi e senza ping, e annullare una richiesta da JavaScript non butta la connessione, quindi ogni invio veniva
rimesso sulla stessa connessione morta. È finita dopo circa 16 minuti, il tempo che Android impiega a dichiarare persa
una connessione TCP che non risponde. L'aggiornamento non c'entra: alle 17:00 lo stesso `rete9` installato di nuovo ha
risposto 2 su 2 dopo 4 minuti (websocket 211 ms, HTTP 434 ms). Il guasto vero era il momento storto della rete del
negozio alle 14:55, capitato subito dopo l'installazione.

### Correzione

- `android/.../net/HttpHealth.kt`: il client HTTP di React Native ha un **ping HTTP/2 ogni 30 s** (se il server non
  risponde entro il ping dopo, la connessione si chiude e la richiesta seguente ne apre una nuova) e una riga nel
  registro per ogni connessione nuova, col protocollo. Sui due telefoni: `connessione nuova h2 verso …supabase.co`.
- `broadcastTransport.ts`: dopo **2 invii HTTP di fila senza risposta** (annullati o falliti; una risposta d'errore del
  servizio non conta) il trasporto chiede al telefono di buttare le connessioni ferme (`SyncroTeamLink.resetHttp`),
  al massimo una volta ogni 15 s; lo stesso quando cambia la rete (`ChatContext`, NetInfo).
- Test: `__tests__/broadcastHttpReset.test.ts` (5 casi: uno non basta, al secondo sì, una risposta azzera il conto, non
  più di una volta ogni 15 s, cambio di rete).

### Misure prima e dopo

La morte silenziosa di una connessione verso Supabase non si ricrea a comando: per farlo servirebbe il modem o i
permessi di root. Sull'S25 (Android 17) c'è però un blocco di rete per una sola app (`cmd connectivity
set-package-networking-enabled`): i pacchetti dell'app si perdono senza errori, come nel guasto. Prova: app bloccata
90 s, poi sbloccata.

| | `rete9` (prima, 17:10:37-17:12:07) | `rete10` (dopo, 17:52:37-17:54:07) |
|---|---|---|
| Invii durante il blocco | tutti appesi 10 s sulla stessa connessione e poi «Aborted» (7) | i primi 2 «Aborted»; poi **connessione buttata** (`prima 1 (1 ferme), dopo 0`) e gli invii dopo falliscono subito (14-60 ms) |
| Al ritorno della rete | primo 202 dopo 2 s, **sulla connessione di prima** (era solo ferma) | **connessione nuova h2** e primo 202 dopo 4 s |
| Websocket | `CHANNEL_ERROR`, di nuovo «in ascolto» dopo 5 s | uguale |

Il blocco per app non ricrea la connessione morta per sempre (allo sblocco quella vecchia torna a funzionare), quindi
la colonna «prima» non mostra i 16 minuti; mostra però il meccanismo: senza correzione l'app resta sulla connessione
di prima, con la correzione dopo 2 invii la butta e ne apre una nuova. Nel guasto delle 14:55 questo vuol dire circa
20 s (2 invii da 10 s) invece di 16 minuti, e in ogni caso non più di un minuto con il ping.

Dopo l'aggiornamento a `rete10`: S25 2 risposte su 2 (websocket 219 ms, HTTP 259 ms, 0 persi), Poco «in ascolto» con
connessione h2 nuova. Non provato: un vero guasto del modem o della linea con l'app nuova.

### Grafici di «Rete del team»: registrano, ma non si vedevano

Sull'S25 lo storico c'era: «Oggi» mostrava i momenti delle 14:58 (7%), 15:53 (6%) e 17:03 (1%), salvati da `rete9` e
ancora lì dopo due aggiornamenti dell'app. Il problema era la scala: andava sempre fino al 150%, e con picchi
dell'1-7% (una giornata normale) le barre erano alte un paio di pixel. Adesso la scala si adatta al picco più alto (tra
10% e 150%), la linea rossa compare solo se il picco arriva all'80%, e una scritta dice fin dove arriva la scala. Con
`rete10` sull'S25 alle 17:55: barre delle 14, 15 e 17 ben visibili, «Lavoro passato dalla rete del team: 90 buste»,
95 un minuto dopo.

**Storico lungo**: le ore restano 31 giorni, poi diventano un secchio per giorno (picco col suo momento e perché, media,
minuti sopra la linea rossa, lavoro) tenuto 3 anni; il formato di prima si legge ancora. Vista **«Anno»** (12 mesi, una
barra per mese, momenti più carichi uno per mese) e, nel Mese e nell'Anno, «Giorno con più lavoro». Ogni secchio conta
il **lavoro** (buste di modifiche, chat e foto, non i controlli). Sull'S25: «Anno» con la barra di dicembre e «Giorno con
più lavoro: venerdì (in media 95 buste, su 1 giorno misurato)». Test in `__tests__/netLoad.test.ts` (7 nuovi). Non
provato sul telefono: il passaggio da ore a giorni (servono 31 giorni; provato in jest).
## Video (4/12 sera): video nei prodotti sul Wi-Fi (`claude/video-prodotti-c0fd08`, da `a1e7700`, commit `c03a8bb`)

Richiesta dell'utente del 4/12: «caricare e visualizzare anche i video, così li testiamo tramite i prodotti per vedere
quanto impiegano». APK `SyncroFlow-4dic-video1.apk` su S25 Ultra e Poco X3 Pro, stesso Wi-Fi, 16:27-16:41.

**Video di prova**: generati sul computer con ffmpeg (barre colorate con rumore, 1080p 30 fps, H.264 a 16 Mbit/s con
audio, come una fotocamera di telefono), copiati in Download sui due telefoni e scelti col selettore dell'app; non
sono video dell'utente. Dopo la prova cancellati da Download e dall'archivio dei media.

| Video | File scelto | Dopo la compressione dell'app (`auto`) |
|---|---|---|
| 10 s | 20,2 MB | **2,3 MB** (2.257-2.259 KB) |
| 30 s | 60,5 MB | **6,8 MB** (6.761 KB) |

Compressione sull'S25: dal tocco su «Fine» del selettore al video pronto **2,3 s** per quello da 30 s. Sul Poco non
misurata a parte (il video da 30 s era pronto meno di 20 s dopo il tocco).

**Passaggio sul Wi-Fi** (righe `[team]` dei due telefoni, pezzi da 45 KB in binario, letti e scritti a pezzi sul
disco):

| Verso | Prodotto | Video | Pezzi | Tempo dal primo pezzo | Velocità |
|---|---|---|---|---|---|
| Poco → S25 | PROVA-RETE-1 | 10 s, 2.257 KB | 51 | **308 ms** | circa 59 Mbit/s |
| Poco → S25 | PROVA-RETE-1 | 30 s, 6.761 KB | 151 | **698 ms** | circa 77 Mbit/s |
| S25 → Poco | PROVA-RETE-2 | 10 s, 2.259 KB | 51 | **271 ms** | circa 67 Mbit/s |
| S25 → Poco | PROVA-RETE-2 | 30 s, 6.761 KB | 151 | **747 ms** | circa 72 Mbit/s |

Dal salvataggio all'ultimo video arrivato: Poco → S25 **0,9 s** (scheda arrivata alle 16:28:58,803, secondo video
scritto alle 16:28:59,708, orologio dell'S25); S25 → Poco **0,86 s** (16:38:43,935 → 16:38:44,799, orologio del
Poco). Chi manda ha consegnato i 151 pezzi al trasporto in 711-814 ms, aspettando la coda della corsia delle foto
26 ms e 0 ms (al massimo 24 pezzi in coda). La velocità è più alta della foto vera della sesta prova (23 Mbit/s):
lì 12 pezzi, qui 51-151 di fila, ma è un confronto tra prove diverse.

**Effetto su modifiche e chat.** Le 3 modifiche del salvataggio (scheda e Cronologia) sono partite prima dei video e
arrivate con coda 0 ms. Un messaggio di chat mandato dal Poco all'S25 mezzo secondo dopo il salvataggio sull'S25,
mentre i video andavano dall'S25 al Poco, è stato confermato in **136 ms**; subito dopo, senza video, tre messaggi
uguali: **161, 139, 140 ms**. Nessun ritardo visibile. Non provata una modifica di un altro prodotto durante il
passaggio.

**Riproduzione.** Sull'S25 il video arrivato dal Poco si vede nella Scheda (fotogramma col play), si apre a tutto
schermo e si riproduce (00:04 di 00:10). Sul Poco il video da 30 s arrivato dall'S25 si riproduce nel visore
(00:06 di 00:30). Nel modulo di Modifica il lettore ha i comandi nativi di expo-video.

**Limiti della prova.** Due telefoni soli; video sintetici (un video vero della fotocamera si comprime in modo
diverso); i video non vanno online (archivio `product-photos` solo immagini), quindi su internet non passano. I due
video restano in PROVA-RETE-1 e PROVA-RETE-2 per guardarli.

## Video più veloci (4/12 sera, `claude/video-prodotti-c0fd08`, commit `a368c24`)

Richiesta dell'utente: abbassare i tempi dei video sul Wi-Fi. La misura di prima diceva che il ritmo lo dava chi
manda: 151 pezzi consegnati al trasporto in 711-814 ms con solo 0-26 ms di coda piena. Chi manda si fermava ogni 4
pezzi (`setTimeout(0)`, circa un fotogramma a ogni pausa). Ora lavora di fila 12 ms, tiene in coda fino a 48 pezzi
(prima 24) e a coda piena riprova ogni 4 ms (prima 20). Le righe `[team]` dividono il tempo per fase (coda piena,
pause, lettura dal disco, chiusura e consegna; dall'altra parte scrittura sul disco e chiusura del file) e la riga
`[video]` dice il tempo di compressione. APK `SyncroFlow-4dic-video2.apk` su S25 Ultra e Poco X3 Pro, stesso Wi-Fi,
18:43-19:08, stessi video di prova sintetici (copiati in Download e poi tolti), prodotto nuovo `PROVA-VIDEO-A`
(PROVA-RETE-1 aveva già 10 foto).

| Verso | Video | Prima (dal primo pezzo) | Dopo | Chi manda: consegna (di cui pause) |
|---|---|---|---|---|
| Poco → S25 | 10 s, 2.257 KB, 51 pezzi | 308 ms | **214 ms** | 117 ms (4 pause, 61 ms) |
| Poco → S25 | 30 s, 6.761 KB, 151 pezzi | 698 ms | **464 ms** | 314 ms (10 pause, 161 ms) |
| S25 → Poco | 30 s, 6.761 KB, 151 pezzi | 747 ms | **308-395 ms** (5 prove: 395, 342, 323, 358, 308; più la 6ª, 372 ms) | 69-112 ms (3-5 pause, 15-39 ms) |

S25 → Poco con il video da 10 s non rifatto. Scrittura sul disco di chi riceve 10-15 ms in tutto, lettura di chi
manda 8-29 ms: il disco non pesa. Dall'S25 il limite è ora chi riceve (il Poco impiega 300-400 ms a prendere ciò che
l'S25 consegna in 70-110 ms). Dal Poco metà del tempo di chi manda sono ancora le pause (circa 16 ms l'una).

**Compressione** (dal «Fine» del selettore al video pronto, riga `[video]`): Poco 10 s **2,4 s**, 30 s **6,0 s**;
S25 30 s **2,0-2,1 s** (5 volte).

**Chat durante il passaggio.** Tocchi programmati sull'orologio dei due telefoni: salvataggio sull'S25 alle
19:07:51,055 e invio sul Poco alle 19:07:51,477, mentre il video arrivava (19:07:51,308-786). Il Poco ha mandato il
messaggio circa 100 ms dopo il tocco (era occupato a ricevere) e lo ha visto confermato in **208 ms**: in tutto
circa 0,3 s. Senza video: **82 e 124 ms**. Con il messaggio partito appena finito il video: 184 e 231 ms. Il
ritardo si vede nei numeri ma resta sotto mezzo secondo. Le modifiche del salvataggio sono partite prima dei video,
con coda 0 ms (3 cambi in 53-64 ms).

**Non fatto, con le ragioni** (DECISIONI_DA_RIVEDERE):

- Pezzi più grandi: servirebbe un nuovo livello del protocollo (`BIN_ENVELOPE_MAX`, `MAX_BIN`), in file toccati
  anche dalle sessioni della rete. Il disco e la cifratura costano poco: si guadagnerebbe soprattutto sulle pause.
- Video che parte prima di essere arrivato tutto: il compressore scrive l'indice in fondo al file e da JS non si può
  cambiare; il passaggio dura comunque meno di mezzo secondo.
- Mandare mentre si comprime, o comprimere meno sul Wi-Fi del negozio: il file compresso è valido solo alla fine;
  senza compressione 30 s pesano 60 MB, oltre il limite di 40 MB, e ci metterebbero di più a passare.

**Da guardare**: sull'S25, in due casi su sette, dopo il «Fine» del selettore l'app è tornata alla Scheda invece
che al modulo, e il video non è stato aggiunto (stessa app, nessun riavvio). Forse un mio tocco nella striscia delle
miniature quando c'erano 5-6 video, non chiarito.

## Grafici della rete nell'app (4/12 notte, `claude/epic-thompson-3972ac`, da `claude/loving-greider-92dd76`)

Le scelte dell'utente fatte in Claude Design (tela `59a32024-…`, versione `1796419818-81bd`): grafici **1** (flusso
con le fasce), **4** (trasferimenti) e **5** (strati per tipo) dentro la Rete del team; prova di velocità **13**
(tachimetro) e schermata **16** («Come viaggia ogni dato») come schermate intere. Libreria: Victory Native XL (Skia +
Reanimated) per le linee, Skia per tachimetro, mappa, corsie e linea del tempo; le scritte sono testo dell'app sopra
la tela (Skia sul web non ha font). Sul web ogni schermata aspetta Skia (`*Host.web.tsx` con `WithSkiaWeb`).

Commit: `b48f179` (tratti di tempo 30 s-1 anno, byte nello storico con `completedSince`, traffico salvato, byte della
chat), `e16225c` (modulo nativo `modules/sf-wifi` senza permesso di posizione, `speedReport.ts`, `engine.flow()` e
`probe()`, campi `sp.w`, `sq.z`, `PeerStats.wl`), `d4fa46b` (grafici 1, 4, 5 in `TrafficCards.tsx` e
`NetTrafficCharts.tsx`; web riparato: `permissions.ts`, `installBgTimers.ts`), `e9890ce` (prova 13: motore puro
`utils/sync/speedRun.ts` col collegamento iniettato, vero in `src/services/sync/speedLink.ts`; schermata
`SpeedTestScreen.tsx`, rotta `/team/velocita`), `6edb0b4` (schermata 16: simulazione pura `utils/sync/travelSim.ts` con
corsie, pezzi da 45.000 byte e finestra di 48 presi dal motore; `TravelScreen.tsx`, rotta `/team/viaggio`), `10e7bb0`
(testi senza il nome del servizio cloud).

**Prova 13.** Nel negozio: 10 ping al modem (o al collega, se il modem non si può pingare), poi 3 s di pezzi da 45 KB
in arrivo e 3 s in partenza col collega sul Wi-Fi, 6 in viaggio insieme, e un pacchetto piccolo ogni 150 ms (risposta
sotto carico). Da fuori, solo dopo la conferma: 12 pacchetti piccoli e al massimo 3 pezzi da 14.000 caratteri per
verso, circa 122 KB per collega. Sei numeri (in arrivo, in partenza, risposta, sotto carico, variazione, persi) con le
soglie, il «nasce da» e la differenza dalla prova prima; grafico della velocità trascinabile; mappa con i puntini che
fanno la strada della fase; barre dei pacchetti; potenza del modem (il massimo è il collegamento più veloce visto dal
team) con la stima dei 5 GHz; dispositivi col segnale degli ultimi 10 minuti; colleghi con «Prova solo con lui»;
storico (ultime 8 per strada) e consigli. Con un collega che ha l'app di prima: «ha l'app di prima», niente numeri
inventati. Dove manca la misura si scrive «—».

**Schermata 16.** Dieci simboli (foto, foto grande, video, modifica, prodotto nuovo, spostamento, tag NFC, automazione,
chat, chiamate), più d'uno insieme o «Tutti insieme»; la scena con le sei corsie e i quadratini che viaggiano
(rallentati 500×, 100× o 20×), Wi-Fi buono, medio o scarso (parte dal più vicino all'ultima prova nel negozio) o da
fuori (arco attraverso il cloud, foto e video fermi); linea del tempo a salti di 10 da trascinare; scheda del dato con
le tappe, i numeri, i pesi dentro la busta o la griglia dei pezzi; «Come lavorano insieme» e le corsie toccabili.

**Sul computer** (anteprima `web-grafici`, porta 8096, `?demo=1`): grafici 1, 4, 5 e le due schermate provati con i
dati simulati: tachimetro e fasi animati, sei numeri, mappa, pacchetti, potenza del modem e interruttore dei 5 GHz,
consigli, conferma e prova «Da fuori»; scena 16 che gira, linea del tempo trascinata, strada «Da fuori». jest:
`speedRun` 4, `speedReport` 9, `travelSim` 5 passati; tsc pulito.

**Sui telefoni** (4/12, 23:20-23:55, APK `D:/tmp/SyncroFlow-4dic-grafici2.apk` con `install -r`; S25 Ultra titolare
«Sara» in tema chiaro, Poco X3 Pro collega in tema scuro, stesso Wi-Fi). Prova 13 vera nel negozio: S25 col Poco in
arrivo 6,7 Mbit/s, in partenza 11, modem 4,7 ms, sotto carico 96 ms, variazione 1,5, persi 0; Poco con l'S25 9,7 / 10
Mbit/s, modem 2,6 ms, sotto carico 111 ms. Wi-Fi vero da `sf-wifi`: Poco 866 Mbit/s (Wi-Fi 5, 5 GHz), «dispositivo di
Sara» 780 Mbit/s (90% del modem); storico e consiglio («il modem mette in coda mentre passano i file») presenti.
Schermata 16 sul Poco: nome vero «Sara», Wi-Fi «medio» scelto dall'ultima prova (9,7 Mbit/s), «Tutti insieme» gira.
Rete del team sul Poco (non titolare) con i dati veri: traffico leggero, 1 su 2 colleghi.

Difetti trovati e corretti sui telefoni: nel tema chiaro l'accento è nero e il testo dei pulsanti d'accento era
illeggibile (`t.colors.onAccent`, `d3b6763`); sul Poco «Tutti insieme» chiudeva l'app (Fabric «Unable to find viewState
for tag»: animazioni di layout di Reanimated in liste ridisegnate 4 volte al secondo; tolte in `TravelScreen.tsx`,
`40b5f1b`, provato senza chiusure). Richiesta dell'utente (4/12 notte): la Rete del team, e da lì 13 e 16, si apre da
ogni membro, non solo dal titolare (`33a1c17`; le Copie di riserva restano del titolare). jest 84 file, 1.159 passati,
2 saltati; tsc pulito. Da provare: tre telefoni, prova da fuori su rete mobile, web dopo l'unione.

**Parole chiare, prova dal cloud, archi del cloud (5/12 notte, `561fc25`).** Richiesta dell'utente: «in arrivo» e «in
partenza» non si capivano, «da fuori» nemmeno; usare Unslop su prova di velocità, «Come viaggia» e Rete del team.
Parole nuove in tutta l'app della rete: **Download** (verso di te) e **Upload** (da te), **Ping**, **Ping sotto
carico**, **Jitter**, **Pacchetti persi**; le due strade si chiamano **Rete locale** (Wi-Fi e modem del negozio) e
**Cloud** (da internet). La prova dal cloud non partiva perché cercava solo i colleghi fuori dal negozio: ora usa anche
chi è sulla rete locale con internet acceso (`NetPeerView.net`, dallo stesso controllo della strada internet). «Come
viaggia», strada Cloud: il cloud al centro, ogni corsia è una linea di campo da te al cloud e dal cloud al collega, con
linee deboli in mezzo e un'onda quando un dato attraversa il cloud; la corsia 5 (foto e video) resta ferma. Unslop:
spazi sulla griglia di 4, cifre tabellari, niente etichette in maiuscolo, pillole tolte, animazioni di layout tolte anche
dalla prova di velocità, dalla Rete del team e dal traffico (le stesse che chiudevano l'app sul Poco).
Sui telefoni (APK `D:/tmp/SyncroFlow-5dic-unslop2.apk`, `094b5f5`): «Come viaggia» dal cloud gira sul Poco senza
chiusure. Prova dal cloud vera dal Poco verso l'S25, tutti e due sul Wi-Fi del negozio: ping 225 ms, ping sotto
carico 202 ms, jitter 33 ms, download e upload 0,5 Mbit/s, 0 pacchetti persi. La prima volta la «prova dal cloud» non
trovava nessuno perché il controllo chiedeva una busta recente da internet, che chi è sullo stesso Wi-Fi non manda
(`094b5f5`). Con l'S25 bloccato e lo schermo spento la prova perde il 100% dei pacchetti: il collega deve avere l'app
aperta, come per la rete locale. Dopo: la fase sotto il quadrante non copre più «1» e «1.000» (`caba688`) e una prova
senza misure non diventa la «prova di prima» (`a691379`), controllate sul computer.

## Tavola 20 nell'app, con i dati veri (5 dicembre 2026, pomeriggio, `claude/rete-dati-reali-e4e7c9`)

### Commit

| Commit | Cosa |
| --- | --- |
| `92199b8` | le sette schede della tavola 20 nella Rete del team, tolti i doppioni (Picchi, In viaggio adesso, Colleghi, Numeri, dati simulati) |
| `fbb6e3c` | Chi è collegato: foto del profilo o simbolo del dispositivo nei cerchi, Tu nel suo gruppo con la luce azzurra, «Rete locale» al posto di «modem», linee colorate dallo stato; il saluto della chat dice il tipo di dispositivo (`dev`) |
| `fe7ce70` | decisioni della tavola 20 nell'app |
| `b385ae3` | luci di rete locale e cloud: accese se qualcuno ci passa, colore dal carico (verde, giallo, rosso a lampi corti); tolta la riga doppia del modem |
| `070a3eb` | la prova di velocità usa la stessa mappa di Chi è collegato (si accendono i nodi attraversati dalla prova); dettagli per ogni collega |
| `b26ef73` | ogni dispositivo nel gruppo dove sta davvero (rete locale o cloud), non in quello da cui lo raggiungo |
| `5282c8e` | Carico della rete come la variante 18 «linea e soglia»: percentuale, barra delle fasce, linea dell'ultimo minuto con soglie tratteggiate al 30 e al 100 %, pillola al tocco; niente frasi né riquadri sotto |

### Dispositivi della prova (team di Sara)

| Chi | Dispositivo | Come arriva all'S25 |
| --- | --- | --- |
| Sara (titolare) | S25 Ultra | — |
| Mario | Poco X3 Pro | rete locale |
| Prova telefono | emulatore telefono (Android 16, immagine 36.1) | rete locale (l'emulatore usa la rete del computer) |
| Prova tablet | emulatore tablet (immagine 36.1) | ponte |
| Computer | app web sul computer (porta 8097) | cloud, col permesso «Sì, per oggi» |

Un secondo «Computer» fermo dal 3/12 resta nell'elenco: lo può togliere solo il titolare dalla pagina Team.

### Schermo contro registro del motore (S25, 17:49-17:52)

Riga del registro: `[rete] schermo: collegati 4 su 5; qT8R1Y net ok 193-208 ms, FUHjux lan ok 55-84 ms, JkNUQN lan
ok 63-72 ms, iiEO4P bridge ok ponte; quota cloud 20/s su 100; carico 0% light`.

| Sullo schermo | Nel registro | Esito |
| --- | --- | --- |
| Collegati 4 su 5 | 4 su 5 | uguale |
| Mario 65 ms, Prova 67 ms (rete locale) | 55-84, 63-72 ms | dentro l'intervallo |
| Computer 205 ms (cloud) | 193-208 ms | dentro l'intervallo |
| Prova tablet «ponte» | bridge ok | uguale |
| Quota del cloud 20 al secondo | 20/s su 100 (100 × 0,8 / 2 / 2 dispositivi sul cloud) | uguale, formula verificata |
| Sulla rete locale 3 dispositivi | 3 righe lan + ponte | uguale |
| Ping al modem 5,6 ms (prova di velocità, 14 min fa) | ultima prova salvata | uguale |
| Carico 0 %, leggero | carico 0% light | uguale |

Una modifica (nota «M1» su PROVA-RETE-1) salvata dal computer è arrivata sull'S25 passando dal Poco: 136 ms in tutto,
tappe 0,0 + 27,5 + 0,1 + 20,1 + 19 ms. Dati di prova, nessun dato vero.

### Cose trovate

- **Aperta, «modifiche nell'ultimo minuto» conta le righe, non i salvataggi**: un salvataggio di un prodotto cambia la
  scheda e la Cronologia, quindi sullo schermo vale 2 («2 arrivate»). Resta aperta perché bisogna scegliere che cosa
  è «una modifica» per l'utente: il registro del motore oggi non dice quali righe vengono dallo stesso salvataggio.
- **Aperta, «Massimo sui 2,4 GHz 11 Mbit/s»** viene dal Wi-Fi finto degli emulatori, non da un telefono vero: sui
  telefoni il dato è corretto.
- **Aperta, errori «Aborted()» di CanvasKit sul web** dopo molti tocchi di fila, visti nei registri vecchi e non
  riprodotti; riguardano i grafici del Traffico (Skia), non le schede su SVG.
- **Corretta (`b26ef73`)**: dal computer, che passa dal cloud, i telefoni del negozio finivano sotto il cloud
  (l'utente: «segnala le cose al contrario»). Ora ogni dispositivo sta dove si trova: nella rete locale se lo sento da
  lì, se passa da un ponte o se il suo conto dice che sente qualcuno dalla rete locale. Provato sul computer: Sara,
  Mario e gli emulatori nella rete locale, il computer dal cloud.
- **Corretta**: le linee della rete locale sembravano spente (grigie) mentre il cloud era blu; ora prendono il colore
  dello stato della riga.
- **Corretta**: la mappa della prova di velocità era un disegno diverso da Chi è collegato; ora è la stessa mappa.
- **Corretta**: il Carico della rete non era quello della tavola (frasi e riquadro sotto, grafico diverso).
- **Limite delle prove**: con le animazioni infinite (luci) `uiautomator dump` non trova lo schermo fermo; letture
  fatte con screenshot.

### Ancora da decidere

- **Come viaggia ogni dato**: modifiche vere arrivate (com'è adesso) o simulazione dell'app. Domanda all'utente.

## Quattro segnalazioni sulla tavola 20 (5 dicembre 2026, sera, `claude/rete-dati-reali-e4e7c9`)

### Commit

| Commit | Cosa |
| --- | --- |
| `6c56827` | ping della coppia (`pairRtt`, `told` in NetMetrics), niente numero sotto «Tu», quarto numero nel conto `rt` (da quanti secondi chi manda ha sentito il collega), «fermo» deciso dal team (`teamHeard`, 70 s), «Collegati» conta i non fermi |
| `ab9fca2` | ping della coppia = il più basso delle due misure, non la media; nella riga `[rete] schermo:` ogni collega dice «coppia» o «qui» e chi lo sente |
| `e0fda87` | prova di velocità: tolte quattro schede che ripetevano riquadri e mappa; costo della busta e ping della coppia nel riquadro della mappa |

| `9e9927f` | il consiglio dei 5 GHz porta alla mappa senza mettere la stima al posto del collegamento misurato |

APK `D:/tmp/SyncroFlow-5dic-prova2.apk` (`9e9927f`) su S25, Poco, emulator-5554 ed emulator-5556 (le prove qui sotto
sono state fatte con `e0fda87`).

### Le quattro segnalazioni

1. **Ping diversi tra i telefoni** (S25→Mario 116, Poco→S25 68). Ogni dispositivo mostrava la mediana dei suoi ping.
   Ora per una coppia A–B vale il più basso fra il ping che A ha detto a B nel suo ultimo conto e quello che B ha
   detto ad A: i due guardano gli stessi due numeri. Prima prova con la media: il computer, con la scheda in secondo
   piano e la coda piena (1.300 ms), faceva sembrare «lento» il computer sui telefoni che lo misuravano a 216 ms; per
   questo il più basso.
2. **Sotto «Tu» 5,1 ms**: era il ping al modem dell'ultima prova di velocità. Ora sotto «Tu» non c'è numero; il ping
   della prova resta, datato, nel riquadro del tuo dispositivo.
3. **«Fermo» che va e viene**: un collega è fermo solo se nessuno del team lo sente, io da 15 s o un collega da 70 s
   (il collega lo sente almeno ogni 30 s e il suo conto arriva ogni 30 s). Il conto `rt` porta da quanti secondi chi
   lo manda ha sentito ognuno, direttamente; l'app di prima non lo manda e il suo conto non basta.
4. **Prova di velocità**: l'utente ha lasciato la scelta a me e al consigliere («verificare se servono»). Restano
   tachimetro con riquadri e pulsante, velocità secondo per secondo, «Dove passa la prova», ping pacchetto per
   pacchetto, prove di prima, consigli (ogni consiglio dice il numero da cui nasce). Tolte perché ripetevano i
   riquadri o la mappa: le due strade a confronto, la potenza del modem, i dispositivi sulla rete locale, i colleghi.
   Le schede rimaste non sono ancora ridisegnate come gli altri grafici: servono varianti numerate in Claude Design.

### Prove sui telefoni (APK `e0fda87`, 19:09-19:14)

| Prova | S25 (Sara) | Poco (Mario) | Esito |
| --- | --- | --- | --- |
| Ping della coppia, righe `[rete] schermo:` in fila | 86, 73, 79, 74, 71, 67, 60 ms «coppia» | 86, 73, 79, 74, 71, 67, 60 ms «coppia» | identici |
| Stato dei colleghi per 200 s (40 righe) | nessun cambio | nessun cambio | nessun «fermo» per sbaglio |
| App chiusa sull'emulatore (19:12:49) | fermo alle 19:13:08 | fermo alle 19:13:09 | uguale sui due, circa 20 s |
| Collegati | 4 su 5 | 4 su 5 | uguale (il quinto è il vecchio «Computer») |

Prova di velocità aperta sull'S25: ci sono esattamente le cinque schede tenute. Il percorso «sentito da un collega»
compare nelle righe del registro (9 righe su S25 e Poco, per esempio il computer «sentito da» Mario sull'S25), ma un
collega rimasto «collegato» solo grazie agli altri oltre i 15 s non è stato provato a parte: per quel caso ci sono
solo i test jest.

Il dispositivo chiuso è diventato «fermo» in 20 s e non in 70 perché, chiusa la rete locale, i conti nuovi dei
colleghi non lo nominano più: vale l'ultimo conto di ognuno.

### Non verificato

- **Computer (web)**: gira nel browser integrato dell'app, che con la sessione non aperta in una finestra è una scheda
  in secondo piano: i timer vanno una volta al minuto, la riga del registro arriva ogni 60 s e la coda del cloud si
  riempie (1.300-7.800 ms, «più vecchio» 119 s). I suoi numeri non valgono finché la scheda non è davanti. Da rifare
  con la scheda in vista.
- **Aperto (da seguire)**: con la scheda in secondo piano la coda dei ping verso il cloud cresce senza limite (56
  buste nella corsia di controllo). Non corretto qui.

## Quattro segnalazioni dopo la prova (5 dicembre 2026, notte, `claude/rete-dati-reali-e4e7c9`)

Commit: `f072053` permessi, `fc8c6d4` coda del cloud sul computer, `28fc15f` luci con le animazioni spente, `62032a1`
motivo del «lento» nel registro. APK `D:/tmp/SyncroFlow-5dic-prova3.apk` (`62032a1`) su S25, Poco, emulator-5554 ed
emulator-5556. jest 86 file verdi (1183 prove).

- **Computer a 12.000 ms sul Samsung**: nei registri dell'S25 (19:45-19:47) il computer era «net slow 12.654 / 19.225 /
  30.705 ms coppia» con la scheda web nascosta. Causa: la coda verso il cloud (`utils/sync/netQueue.ts`) partiva con
  `setTimeout(…, 0)`, che in una scheda nascosta il browser fa scattare una volta al secondo e poi una al minuto; le
  risposte ai ping aspettavano lì. Ora sul web, quando non c'è attesa, la coda parte con un `MessageChannel`, che il
  browser non rallenta. Provato: scheda web nascosta (riquadro del browser chiuso) dalle 20:13 alle 20:20, sull'S25 il
  computer è rimasto «net ok 175-191 ms coppia» in ogni riga. Con la scheda in vista (prova delle 19:5x) i numeri
  coincidevano già con quelli dei telefoni (Sara 228 e Mario 216 ms da tutte e due le parti).
- **Luce di «Tu» ferma sul Samsung**: l'S25 ha le animazioni spente (`animator_duration_scale` 0,0; sul Poco 1,0) e la
  luce, rispettando «meno movimento», restava accesa a metà. Ora lampeggia sempre, più lenta e più tenue se il sistema
  chiede meno movimento; lo stesso per le luci di rete locale e cloud e le palline delle corsie. Provato sull'S25:
  quattro fotogrammi a 0,4 s l'uno dall'altro, l'anello cambia intensità.
- **Mario 130-200 ms in giallo sul Samsung**: nei registri delle 19:44-19:47 Mario era «lan slow 126-265 ms qui», cioè
  senza il ping della coppia (il Poco non aveva mandato un conto fresco) e «lento» anche sotto i 150 ms, quindi per la
  regola della coda («il suo dispositivo ha la coda lunga»: attesa oltre 1 s o più di 200 buste urgenti). Il Poco in
  quei minuti non aveva la Rete del team aperta. Non riprodotto: con il Poco in secondo piano e lo schermo spento per
  4,5 minuti (20:05-20:10) Mario è rimasto verde, 65-87 ms coppia. Nessuna soglia cambiata; la riga del registro ora
  scrive il motivo del «lento», così la prossima volta si vede quale regola scatta.
- **Si apriva su «Permessi e autorizzazioni» a ogni aggiornamento**: la pagina tornava ogni volta che mancava un
  permesso non ancora chiesto. Ora compare solo alla prima apertura dopo l'installazione; i permessi restano nelle
  Impostazioni. Provato sull'S25: dopo `install -r` e dopo un avvio a freddo (`force-stop`) si apre su Home.
