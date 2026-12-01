# Mappa Wayfinder 4 — richieste dell'utente del 1° dicembre

Quarta mappa, dopo [`map.md`](map.md) (ticket 01-10), [`map-2.md`](map-2.md) (11-20) e [`map-3.md`](map-3.md) (21-34).
Tracker locale: questa mappa e un file per ticket in `issues/` (**35-53**; 50, 51 e 52 aggiunti la sera, 53 nella
sessione dopo). Scritta il 1° dicembre 2026 dopo tre
letture del codice in sola lettura (rete e accesso, chat, automazioni e scaffali) e le richieste dell'utente
([`richieste-utente-1-dicembre.md`](richieste-utente-1-dicembre.md)). **Niente è stato costruito né provato sul
telefono in questa sessione: sono piani.**

## Destination

Tutte le richieste del 1° dicembre e tutto quello che restava nei piani di prima, in un ordine solo, ognuno con il suo
ticket: operatori e telefoni collegati (anche da lontano), chat come WhatsApp con le chiamate, cronologia con autore ed
export, automazioni che spiegano, documenti di magazzino, navigatore del magazzino, registro dell'uso, e i sedici
consigli approvati. In fondo c'è la tabella di copertura delle richieste del 1° dicembre. Per i piani di prima vale
l'elenco «Fette di prima assorbite o ancora aperte», che dice anche **che cosa non è stato ricontrollato**.

## Notes

- Regole dell'utente che restano: «il modo più giusto e corretto e semplificato»; «non puoi perdere pezzi in giro».
- **Differenza da Wayfinder puro**, come nelle mappe 2 e 3: i ticket portano anche il piano e la verifica, e la mappa ha
  la tabella delle fette. Le domande all'utente si fanno **una alla volta, quando la loro fetta è la prossima**.
- **Quanto è dettagliato ogni ticket.** Piano completo: 35 (operatore), 36 (telefoni collegati), 37 (chat), 39
  (cronologia), 42 (navigatore). **Schema** (che cosa c'è, fette, dipendenze, domande; il dettaglio si scrive quando
  tocca a loro): 38, 40, 41, 43-49, 53. Il 40 rimanda al piano del ticket 29 per le fette già scritte.
- **Ricerche non ancora fatte** (si fanno all'inizio del loro blocco, non prima): NET0, CALL0, NAV0, NOT4, IA0, SHOP0, e
  la stampa Bluetooth (VEL4). Fino ad allora librerie, servizi e limiti di Android **non sono decisi**. Dalla sera del
  1/12 NET0 e CALL0 studiano anche i messaggi e le chiamate «end-to-end».
- **Correzioni a cose dette o scritte prima** (dalle letture del 1/12):
  1. **Il cloud non è spento.** `LOGIN_ENABLED = false` vuol dire solo che nessuno è obbligato ad accedere: dal 26/11
     «Accedi con Google» nelle Impostazioni del telefono accende il cloud dello spazio. Mai provato su due telefoni. La
     schermata Accesso dice ancora «Spento per ora».
  2. **L'autore in Cronologia c'è già nel codice** (ACC1, 24/11). Se l'utente non lo vede, la causa va riprodotta sul
     telefono (cinque ipotesi nel ticket 39), non riscritta da zero.
  3. **L'esecuzione di un'automazione mostra già il passo di adesso** («Step N di M» e i prossimi tre). Manca la
     spiegazione, che cosa si è appena fatto, l'esito e la storia.
  4. **Sulla rete locale passa solo la chat**, non l'inventario, e l'aggancio con ogni probabilità non regge su un
     telefono vero.
  5. **La Chat è una demo su un telefono solo**: card finte, «eseguito» finto, nessun mittente.
- Restano i vincoli di sempre (`grafo-lavori.md`, mappe 2 e 3): dati per spazio, campi nuovi facoltativi, nessuna
  perdita, logica in `utils/` con test, ruoli del tema, verde prima del commit, voce in `../CRONOLOGIA.md`, **niente su
  `main` senza il sì dell'utente**, `syncro_flow_flutter/` e `app/` intoccabili.
- Prove sul telefono: non toccarlo mentre l'utente lo usa; `uiautomator`, nessun dato vero salvato. I blocchi di rete,
  chat, chiamate e navigatore **non si possono dire fatti senza due telefoni veri**.
- **Nomi delle fette nuove** (nessuna collisione): OP1-2, NET0-4, CHAT2-5, CALL0-4, CRO1-3, RUN1-2, PASSI+, PRONTE,
  NODI, DOC1-6, NAV0-11, LOG1-3, NOT1-4, CLI1-5, CRU1, VEL1-4, IA0-2, SHOP0-3; NAV9-11 aggiunte nel pomeriggio; ANA1-4, SIS1, HW1-3, IOS1, IMX1-5 la sera; LAV1-5 (compiti) nella sessione dopo.
- **Correzione della sera del 1/12 (ticket 37)**: nei messaggi il posto per il mittente c'è (`sender_id`), ma nessuno
  lo riempie; la schermata e il centro della rete locale scrivono in due archivi diversi; niente è cifrato.
- **Un'automazione lasciata a metà oggi si perde** (ticket 53): nessuna schermata salva l'esecuzione in corso.

## Decisions so far

Decisioni dell'utente del 1° dicembre (i ticket sono aperti: queste sono le scelte già date, non le risposte finali).

- [Telefoni collegati](issues/36-telefoni-collegati.md): offline first; si lavora anche **da un'altra città** mentre in
  magazzino lavorano; si verifica il Wi-Fi del magazzino coi suoi nodi; interfaccia rifatta da zero.
- [Chat come WhatsApp](issues/37-chat-come-whatsapp.md): messaggi, audio, foto, video, condivisione di inventario,
  prodotti e automazioni; interfaccia rifatta da zero.
- [Chiamate audio e video](issues/38-chiamate-audio-e-video.md): a due e di gruppo.
- [Operatore: profilo e identità](issues/35-operatore-profilo-e-identita.md): profilo rifatto, visibile fuori dalla sua
  schermata, con la foto.
- [Cronologia](issues/39-cronologia-autore-ed-export.md): il nome di chi ha fatto che cosa; export, anche per operatore.
- [Automazioni](issues/40-automazioni-passi-pronte-esecuzione.md): altri passi e altre pronte; lo schema a nodi resta
  all'inizio; durante l'esecuzione l'app spiega che cosa si fa e a che punto si è.
- [Ordini e documenti](issues/41-ordini-e-documenti.md): picking list, packing list, documenti di spedizione, con la
  loro cronologia.
- [Navigatore del magazzino](issues/42-navigatore-del-magazzino.md): mappa 3D, operatori in tempo reale, segnalazioni,
  guida allo scaffale dal documento, ricalcolo con una lettura, poca batteria. Nel pomeriggio: **2D e 3D tutti e due**, una
  mappa per luogo, piani e ripiani, algoritmi che correggono; **si fa più avanti, dopo uno studio più attento**.
- [Registro degli errori e dell'uso](issues/43-registro-errori-e-uso.md): anche dove si preme e dove si inciampa.
- [Arrivo merce](issues/50-arrivo-merce-anagrafica-e-sistemazione.md) (sera): anagrafica veloce partendo dai prodotti
  simili, poi sistemazione guidata dal navigatore secondo il volume degli scaffali.
- [Hardware facoltativo](issues/51-hardware-facoltativo-e-capi-di-alta-gamma.md) (sera): l'app sostituisce palmari e
  scanner e deve bastare il telefono; l'hardware in più si configura se c'è; telefoni iPhone 15 in su e Android 16-17;
  fotocamera con le frecce a pulsante; tag NFC sicuri e Bluetooth per l'alta gamma.
- [Import ed export](issues/52-import-ed-export-chiari.md) (sera): l'import non funziona e va rifatto chiaro, con i
  campi del CSV abbinati, creati sul momento o lasciati fuori.
- **Prima Android, poi iPhone** (sera).
- **Chat, sesto messaggio** (sera, sessione nuova): anche un piccolo video registrato; chiamare un operatore solo o
  più operatori; chat di gruppo e «chat collettiva per i compiti e per lavoro»; deve essere «end-to-end» (confermato
  la notte: cifrata tra chi manda e chi riceve); «pop-up» lasciato stare dall'utente.
- [Compiti](issues/53-compiti-assegnati-e-passati.md) (sera, sessione nuova): passare i compiti mancanti di un
  operatore a un altro. L'utente chiede se metterli nella chat o altrove; **proposta di Claude, non ancora approvata**:
  una schermata «Compiti» a sé, e in chat la card del compito.
- **Tutta l'app offline first e a distanza**, ribadito: il proprietario e un operatore che si collegano da lontano
  (ticket 36, NET2).
- **I sedici consigli di Claude: tutti approvati** (ticket 41, 43-49).
- **«End-to-end» confermato** (notte del 1/12, settimo messaggio): «criptata tra chi mette il messaggio e chi lo
  riceve». **«Pop-up»: «lascia stare»**, non si progetta.
- **Ordine, deciso dall'utente la notte del 1/12**: «Proviamo a crearla adesso». Si costruisce subito la **chat come
  WhatsApp** in una sessione a parte e si prova su due telefoni (S25 Ultra e Poco). La chat passa davanti a NET0-NET3:
  vedi la nota sotto la tabella.

## Fette da eseguire

Ordine proposto. I blocchi 1 e 2 sono quelli indicati dall'utente.

| # | Fetta | Ticket | Che cosa | Dipende da |
| --- | --- | --- | --- | --- |
| 1 | **NET0** | 36 | Prova su due telefoni di quello che c'è (cloud e rete locale) e ricerca; decide la forma della sincronizzazione e dell'accesso | due telefoni |
| 2 | **OP1** | 35 | Profilo che funziona: foto come file, nome al primo avvio, avatar in Home, Cronologia, Scheda, Rete | — |
| 3 | **CRO1** | 39 | Il nome dell'operatore sempre visibile in Cronologia (riprodurre, correggere) | OP1 |
| 4 | **NET1** | 36 | Registro delle operazioni e unione, con test | NET0 |
| 5 | **OP2** | 35 | Operatori dello spazio: elenco condiviso, invito, ruoli | NET1 |
| 6 | **NET2** | 36 | Internet: lavoro a distanza in tempo reale | NET1, OP2 |
| 7 | **NET3** | 36 | Rete locale del magazzino che regge, coi nodi Wi-Fi, senza internet | NET1 |
| 8 | **NET4** | 36 | Schermata «Persone e telefoni» rifatta (prototipo prima) | NET2, NET3 |
| 9 | **LOG1** | 43 | Diario di errori, schermate e tocchi sul telefono (presto: aiuta le prove) | — |
| 10 | **CHAT2** | 37 | Chat nuova col testo vero, in Home (prototipo prima) | OP1; tra telefoni NET2 o NET3 |
| 11 | **CHAT3** | 37 | Foto, video, audio, file | CHAT2 |
| 12 | **CHAT4** | 37 | Prodotti, automazioni, documenti e richieste in chat | CHAT2 |
| 13 | **NOT1**, **CHAT5** | 44, 37 | Notifiche di base e avvisi dei messaggi | CHAT2 |
| 14 | **CALL0-4** | 38 | Chiamate: ricerca, audio a due, video e da lontano, gruppo, squillo | NET2, CHAT2 |
| 15 | **CRO2**, **CRO3** | 39 | Filtri (operatore, prodotto), cronologia più completa, export CSV e PDF | CRO1 |
| 16 | **RUN1**, **RUN2** | 40 | Esecuzione che spiega (prototipo prima) e storia delle esecuzioni | — |
| 17 | **FLU1, CON, FLU2** | 29, 40 | Ricevimento, uscita, trasferimento, conta, passi di carico e scarico | RUN1 |
| 18 | **PASSI+**, **RIO, RES, VOCI** | 40, 29 | Altri passi, scaffale pieno, riordino, reso, voci «Prossimamente» | FLU2 |
| 19 | **DOC1-6** | 41 | Ordini, picking list, packing list, spedizione, archivio, arrivi | FLU1; risposte dell'utente |
| 20 | **PRONTE** | 40 | Prelievo, Imballo, Spedizione e le altre automazioni pronte | DOC2, PASSI+ |
| 21 | **NAV0-3** | 42 | Ricerca, pianta del magazzino, percorso, «dove sono» con le letture | — |
| 22 | **NAV4-11** | 42 | Passi e direzione, giro di prelievo, operatori e segnalazioni, 3D, Wi-Fi o Bluetooth, apprendimento dall'uso, fotocamera, vista del titolare | NAV3; NAV5 dopo DOC2; NAV6 dopo NET2 |
| 23 | **NOT2-4** | 44 | Promemoria della data, riepilogo del mattino, notifiche ad app chiusa | NOT1 |
| 24 | **CLI1-5** | 45 | Scheda cliente, prenotato e in visione, storia dei prezzi, catalogo, manutenzione | FLU1 |
| 25 | **CRU1** | 46 | Cruscotto del titolare | — |
| 26 | **VEL1-4** | 47 | Lettura in serie, annulla, modalità guanti, stampa Bluetooth | — |
| 27 | **LOG2-3** | 43 | Registro sul cloud e sua lettura | NET2 |
| 28 | **IA0-2** | 48 | Compilazione dalla foto, ricerca per foto | NET2 |
| 29 | **SHOP0-3** | 49 | Shop online | NET2, DOC1 |
| 30 | **ANA1-4**, **SIS1** | 50 | Anagrafica veloce all'arrivo; giro di sistemazione guidato | FLU1; SIS1 dopo NAV3 |
| 31 | **HW1-3** | 51 | Schermata Hardware a pezzi, tag sicuri, tag Bluetooth sui capi | — |
| 32 | **IOS1** | 51 | Versione iPhone | dopo Android (utente, 1/12) |
| 33 | **IMX1-5** | 52 | Import che funziona, in tre passi, con i campi creati sul momento; export e funzioni chiare. **È un difetto per l'utente: IMX1 conviene farla presto** | un CSV vero dell'utente |
| 34 | **LAV1-5** | 53 | Compiti: a mano su un telefono, tra operatori (assegnare, passare, accettare), in chat, lavoro lasciato a metà ripreso da un altro, vista del titolare. **Va col blocco della chat**: LAV1 con CHAT2 (stesso prototipo), LAV3 dopo CHAT4 | LAV1 dopo OP1; LAV2 dopo OP2 e NET2 o NET3; LAV3 dopo CHAT4; LAV4 dopo RUN2 e DOC2; LAV5 con CRU1 e NAV6 |

Le fette senza dipendenze (LOG1, RUN1, NAV1, CRU1, VEL1-3) possono andare in una corsia a parte mentre il blocco 1
aspetta le prove su due telefoni. LAV1 chiede solo OP1.

**Cambiato la sera del 1/12 nelle righe già scritte**: NET0 (riga 1) studia anche i messaggi «end-to-end», e la scelta
va fatta **prima di CHAT2** (riga 10); CHAT2 comprende le conversazioni a due e i gruppi; CHAT3 (riga 11) il piccolo
video registrato; CALL0 (riga 14) le chiamate «end-to-end» e la finestrella del video.

**Cambiato la notte del 1/12 (scelta dell'utente: la chat si fa adesso)**: CHAT2 parte prima di NET0, NET1, OP1 e
OP2, che nella tabella le stanno davanti. Che cosa comporta, da tenere presente nella sessione che la costruisce:

- la chat ha bisogno di **una sua strada tra i due telefoni** prima che esista il registro delle operazioni (NET1):
  la sceglie la sessione che costruisce, dopo aver provato che cosa regge davvero (l'aggancio della rete locale con
  ogni probabilità no, ticket 36; il cloud oggi non porta la chat, ticket 37). Quando arriverà NET1, la chat dovrà
  passare sulle strade comuni;
- serve **il minimo di OP1** (un nome e un'identità per telefono), perché oggi il mittente resta vuoto;
- i messaggi nascono **già cifrati** tra mittente e destinatario. Le otto scelte del ticket 37 non hanno risposta: la
  sessione prende la più semplice per ciascuna e la scrive in `../DECISIONI_DA_RIVEDERE.md`;
- una parte di NET0 (la prova di quello che c'è su due telefoni) si fa di fatto in quella sessione: gli esiti vanno
  scritti nel ticket 36.

## Fette di prima assorbite o ancora aperte

**Assorbite da questa mappa** (non si eseguono più col vecchio nome): CHAT1, RIC1, RIC2, RIC3 → ticket 37; RETE1,
RETE2a, RETE2b → ticket 36; ACC3 → ticket 35 (OP2).

**Restano col loro ticket e il loro piano**, ancora da fare:

- **Campi, consegne 2 e 3** del 30/11 ([`richieste-utente-30-novembre.md`](richieste-utente-30-novembre.md)): editor in
  ordine fisso, controlli col disegno, tipi Codice, Colore e Calcolo, Sì/No spiegato, documento con anteprima, data con
  promemoria (questa con NOT2).
- **Codici** (27/11, punto D; ticket 22): «SKU» scritto ovunque, codice BIN/LOC degli scaffali, campo EAN/GTIN; fetta
  **GS1** (Impostazioni «Codici ed etichette»); fetta **N2** («Leggi più tag», ticket 17).
- **FOTO** (ticket 27): foto che restano dopo «Svuota cache». Il ticket la dà ancora da fare; da riprovare sul telefono
  (collaudo CF-T5) prima di lavorarci, perché dal 26/11 le foto diventano WebP e vanno online.
- **Zoom nel visore** delle foto (secondo passo di GAL).
- **Backup configurabili** (`../PIANO_IMPLEMENTAZIONE.md`, fase 4): dal 26/11 c'è il backup giornaliero su Drive;
  mancano la scelta della cadenza, l'elenco e il ripristino.
- **Immagini scaricate dai link** nell'import CSV.
- **Riordino dell'interfaccia UX1-1…7** (`map-3.md`, ticket 34): Impostazioni in 6 gruppi, Home, Automazioni e Azione
  rapida, Posizioni e Categorie, Scanner, Cronologia, Scheda, lessico. Nella storia dei commit c'è solo UX1-0; alcune
  parti sono forse superate dai lavori del 26-30/11 (Home in ordine, Scanner in Home, Scheda): da ricontrollare.
- **Scaffali** (ticket 15): controllo della capienza quando cambiano misure o peso di un prodotto già sullo scaffale.
- **Modulo** (ticket 24), rimandati: rullo verticale, riquadri solo con icona, editor del campo in una finestra dal
  basso, contatore della quantità, sezioni chiuse di partenza.
- **Modelli** (ticket 31): import ed export dei modelli come file (proposta mai decisa).
- **Prove sul telefono** del gruppo T di [`collaudo-finale.md`](collaudo-finale.md).

**Non ricontrollato in questa sessione** (da guardare prima di dire «non manca niente»):

- [`../DECISIONI_DA_RIVEDERE.md`](../DECISIONI_DA_RIVEDERE.md): le decisioni prese al posto dell'utente, ancora da
  rivedere con lui.
- **L2** (dati del telefono al primo accesso) e **I3** (Drive) del ticket 20, dopo i commit del 26/11 su accesso,
  cloud e backup: il ticket è ancora «aperto», lo stato vero non è stato letto. Da sapere per NET0: secondo il ticket
  20 sul cloud va **solo l'inventario** (prodotti, cronologia, avvisi, cartelle, eliminati); posizioni, categorie,
  contatti, campi, moduli e automazioni no.
- I difetti aperti elencati nei ticket 22, 23, 26 e 27 fuori dalle fette già fatte.
- I piani di `../ui-ux/`: i ticket 07, 09 e 10 risultano risolti; gli altri non sono stati riletti.

## Da confermare con l'utente (una domanda quando la fetta è la prossima)

Le domande stanno in fondo a ogni ticket. Quelle che servono per cominciare il primo blocco:

- **Accesso degli operatori**: invito col QR del titolare, senza password (proposta), o un account Google a testa.
- Il magazzino ha internet sempre? Marca e modello di modem e nodi Wi-Fi. Quanti telefoni, e chi lavora da lontano.
- Più operatori sullo stesso telefono, col PIN: sì o no.
- ~~Versione iPhone: subito o dopo Android.~~ **Risposto** il 1/12 sera: **prima Android, poi iPhone**.
- ~~Che cosa intende con «end-to-end» e con «pop-up».~~ **Risposto** la notte del 1/12: cifrata tra chi manda e chi
  riceve; il «pop-up» si lascia stare.
- **Ancora senza risposta**: se va bene la schermata «Compiti» a sé con la card in chat (ticket 53).
- Con la busta chiusa: il titolare deve poter leggere tutte le chat di lavoro, o solo quelle in cui è dentro (ticket
  37, punto 4), e le altre sette scelte. Non chieste: la prima versione prende la più semplice e la segna tra le
  decisioni da rivedere.
- Chi può dare un compito a un altro, e se un compito passato va accettato (ticket 53).

## Not yet specified

- **Che cosa fare quando due persone cambiano la stessa cosa** oltre la regola di base (ultimo cambio per campo): si
  capisce con NET0 e con l'uso vero.
- **Più negozi o più magazzini** dello stesso titolare in uno spazio solo, o uno spazio per ciascuno.
- **Operatore esterno** con accesso limitato (un corriere, un cliente che vede solo il catalogo).
- **Lotti e scadenze** (resta da `map.md`): serve solo se entrano articoli che scadono.
- **Navigatore**: più edifici collegati da un tragitto esterno; la pianta rilevata camminando invece che disegnata.
- **Automazioni con condizioni e rami** (NODI): forma da decidere quando PASSI+ è fatta.
- **Chiamate**: registrazione delle chiamate e condivisione dello schermo.
- **Versione web**: che cosa di tutto questo deve funzionare anche dal computer (cruscotto, mappa, chat).

## Out of scope

- Fatturazione, contabilità, IVA, pagamenti (da `map-2.md`).
- Porting su Flutter: `syncro_flow_flutter/` resta un prodotto a parte.
- Resolver GS1 e App Links (risposta dell'utente del 23/11).

## Copertura: ogni richiesta ha il suo ticket

| Richiesta del 1° dicembre | Ticket | Fette |
| --- | --- | --- |
| A. Chat come WhatsApp: messaggi, audio, foto, video, condivisioni | 37 | CHAT2-5 |
| A. Chiamate audio e video, anche di gruppo | 38 | CALL0-4 |
| B. Offline first, a distanza, Wi-Fi e nodi del magazzino, interfaccia rifatta | 36 | NET0-4 |
| C. Altri passi e automazioni pronte; esecuzione che spiega | 40 (e 29) | RUN1-2, FLU1, CON, FLU2, PASSI+, RIO, RES, PRONTE, VOCI, NODI |
| D. Picking list, packing list, documenti di spedizione, con cronologia | 41 | DOC1-6 |
| E. Profilo dell'operatore rifatto, visibile, con la foto | 35 | OP1-2 |
| F. Cronologia col nome, esportabile anche per operatore | 39 | CRO1-3 |
| G. Registro degli errori, dei tocchi e degli inciampi | 43 | LOG1-3 |
| H. Navigatore del magazzino (con le aggiunte del pomeriggio) | 42 | NAV0-11 |
| 1. Cruscotto del titolare (e valore di magazzino) | 46 | CRU1 |
| 2. Prenotato / in visione | 45 | CLI2 |
| 3. Scheda cliente | 45 | CLI1 |
| 4. Lista di prelievo | 41, 42 | DOC2, NAV5 |
| 5. Stampa su etichettatrice Bluetooth | 47 | VEL4 |
| 6. Lettura in serie veloce | 47 | VEL1 |
| 7. Annulla l'ultima azione | 47 | VEL2 |
| 8. Avvisi programmati | 44 | NOT1, NOT3 |
| 9. Ricerca per foto | 48 | IA2 |
| 10. Compilazione dalla foto | 48 | IA1 |
| 11. Catalogo condivisibile | 45 | CLI4 |
| 12. Shop online | 49 | SHOP0-3 |
| 13. Storia dei prezzi e prezzo minimo | 45 | CLI3 |
| 14. Manutenzione dei capi | 45 | CLI5 |
| 15. Modalità guanti / una mano | 47 | VEL3 |
| 16. Registro degli errori dell'app | 43 | LOG1-3 |
| Arrivo merce: anagrafica veloce e distribuzione col navigatore (sera) | 50 | ANA1-4, SIS1 |
| Hardware facoltativo configurabile; l'app al posto di palmari e scanner (sera) | 51, 42 | HW1 |
| iPhone 15 in su e Android 16-17 (sera) | 51, 42 | IOS1, NAV0 |
| Fotocamera con le frecce, a pulsante (sera) | 42 | NAV10 |
| Tag NFC sicuri e Bluetooth per l'alta gamma (sera) | 51 | HW2, HW3 |
| Import che non funziona; mappare i campi, crearli sul momento, scegliere quali importare (sera) | 52 | IMX1-5 |
| Chat: piccolo video registrato (sesto messaggio) | 37 | CHAT3 |
| Chat di gruppo e «chat collettiva per i compiti e per lavoro» (sesto messaggio) | 37, 53 | CHAT2, LAV3 |
| Chiamare un operatore solo o più operatori (sesto messaggio) | 38 | CALL1, CALL3 |
| Chat e chiamate «end-to-end» (sesto messaggio; confermato nel settimo: cifrata tra chi manda e chi riceve) | 37, 36, 38 | NET0, CHAT2, CALL0 |
| «Pop-up» (sesto messaggio; **da chiarire**, due letture) | 37, 38 | CHAT5 o CALL0 |
| Tutta l'app offline first e a distanza: proprietario e operatore da lontano (sesto messaggio) | 36 | NET1, NET2 |
| Passare i compiti mancanti di un operatore a un altro (sesto messaggio) | 53 | LAV2, LAV4 |
| Compiti: nella chat o in un posto loro (sesto messaggio, domanda dell'utente) | 53 | LAV1, LAV3 |
| Scaffale pieno → un altro scaffale da solo (30/11) | 40 | PASSI+ |
| Packing list col suono che sale (Suoni e notifiche) | 40, 41 | PRONTE, DOC3 |

## Per chi apre la prossima sessione

1. Leggere questa mappa, poi il ticket del blocco scelto dall'utente. I piani sono sul branch `claude/suoni-notifiche`
   finché l'utente non dice di portarli su `main`.
2. Se il blocco è il primo: **NET0 vuole due telefoni veri**. Senza il secondo telefono si possono fare OP1, CRO1 e LOG1.
3. Chat, «Persone e telefoni» ed esecuzione delle automazioni partono da un **prototipo da far vedere**: l'utente ha
   bocciato le interfacce di oggi.
4. Telefono e build dell'APK: fondo di [`richieste-utente-30-novembre.md`](richieste-utente-30-novembre.md) (indirizzo
   adb, cartella di build, regole per non disturbare l'utente).
