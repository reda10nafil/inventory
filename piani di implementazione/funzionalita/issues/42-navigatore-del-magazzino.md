# Navigatore del magazzino

Tipo: research (NAV0) + prototipo + proposta. Stato: **aperto** (1° dicembre 2026). Mappa: [`../map-4.md`](../map-4.md).
Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md), punto H. Si appoggia ai ticket 36
(telefoni collegati, per vedere gli altri), 35 (avatar), 41 (picking list), 40 (passo «Portami lì»).

## Richiesta dell'utente (in breve; il testo intero è nelle richieste del giorno)

Un navigatore «in stile Google Maps, però fatto per il magazzino»: mappa 3D del magazzino creata nell'app; dove sono
gli operatori e che cosa fanno, in tempo reale o dalle scansioni; segnalazioni (carrelli, ingombri); da una packing
list parte la guida fino allo scaffale giusto; posizione stimata con Wi-Fi, contapassi, giroscopio; **se mi perdo
scansiono qualcosa e ricalcola**; senza sprecare batteria. L'utente dice che è uno spunto da configurare molto meglio.

## Che cosa c'è adesso (letto nel codice il 1/12)

- **Posizione** (`contexts/LocationsContext.tsx:8-15`): nome, colore, capienza, codice, tag NFC. **Scaffale**
  (`utils/shelves.ts:17-41`): nome, posizione, categoria, codice, tag NFC, tipo (ripiano o barra), **lunghezza,
  profondità, altezza in cm**, peso e pezzi massimi.
- **Nessuna coordinata**, corsia, piano o mappa, da nessuna parte.
- Dove sta un prodotto si sa già: `location`, `shelfId`, e per gli articoli a quantità `posizione/idScaffale`.
- Quanto è pieno uno scaffale si sa già (`fillLevel`, `fitCount`, `fitsShelf`).
- Nell'app ci sono già: `expo-sensors` (contapassi, bussola, giroscopio), Skia ed `expo-gl` (disegno), NFC, Scanner.
  **Mancano**: una libreria 3D e qualunque libreria per Wi-Fi o Bluetooth.

## L'idea, messa in ordine

**1. La posizione parte dalle cose certe.** Ogni lettura è un punto sicuro: se leggo lo scaffale Rex, sono davanti a
Rex. Vale per scaffali, posizioni, prodotti (stanno su uno scaffale noto), tag NFC e per i **punti di riferimento**:
adesivi QR o NFC messi apposta all'inizio delle corsie e alle porte. È quello che l'utente chiama «se mi perdo
scansiono qualcosa».

**2. Tra una lettura e l'altra, i passi.** Contapassi e bussola del telefono dicono di quanto mi sono mosso e verso
dove. L'errore cresce camminando, quindi il punto viene **tenuto sui corridoi** (non attraversa gli scaffali) e torna
esatto alla lettura successiva. Sono sensori che consumano poco.

**3. Il Wi-Fi è un aiuto in più, da verificare.** La triangolazione col Wi-Fi dipende dal telefono e dai nodi del
magazzino, e Android limita la frequenza delle letture del Wi-Fi: **non la prometto prima della ricerca NAV0**.
Alternativa economica da valutare: piccoli trasmettitori Bluetooth a batteria nei punti chiave.

**4. La mappa si disegna nell'app, una volta.** Pianta dall'alto in metri: i locali (ogni Posizione è una zona: negozio,
magazzino, vetrina), i muri, le porte, gli scaffali messi dove sono davvero (le misure ci sono già), corsie, punti di
riferimento. Si può partire da una foto della planimetria messa sotto come ricalco. Più piani e più edifici.

**5. Dalla pianta nasce il 3D.** Gli scaffali hanno già l'altezza: la stessa mappa si alza in tre dimensioni, coi
ripiani colorati secondo quanto sono pieni. La pianta 2D resta la vista leggera, che consuma meno.

**6. La guida.** Punto blu con la direzione, linea del percorso, «12 metri, seconda corsia a sinistra», arrivo
(«Scaffale Rex, ripiano 3»), suono e vibrazione alle svolte (Suoni e notifiche), così il telefono può stare in tasca.
Pulsante fisso **«Dove sono? Scansiona»**. Se una lettura dice che sono altrove, o esco dal percorso, **ricalcola**.

**7. Il giro di prelievo.** Da una picking list (ticket 41) il Navigatore mette le fermate nell'ordine che fa camminare
meno, raggruppa i capi dello stesso scaffale, guida alla prossima; la lettura del capo lo conferma e fa partire la
tappa dopo; «non trovato» segna l'anomalia e va avanti.

**8. Gli operatori sulla mappa.** Ogni telefono manda la sua posizione (a ogni lettura e ogni tanto mentre naviga) e
che cosa sta facendo (un'automazione, un prelievo, fermo). Sulla mappa si vedono gli avatar; toccandone uno: che cosa
sta facendo, scrivigli, chiamalo. Il titolare lo vede anche **da un'altra città**. Si vede solo durante il lavoro, con
un interruttore.

**9. Le segnalazioni.** Tenendo premuto un punto: carrello, bancale, corsia bloccata, pavimento bagnato, guasto, con
foto e scadenza. Gli altri le vedono subito e il percorso le evita.

**10. Altri usi della stessa mappa.** «Dov'è?» dalla Scheda di un prodotto; «Dove lo metto?» (lo scaffale adatto più
vicino con posto); giro dell'Audit e della Conta; scaffali pieni a colpo d'occhio; ricerca sulla mappa.

**11. Batteria.** Sensori accesi solo col Navigatore aperto; niente GPS; Wi-Fi letto di rado o mai; posizione mandata a
intervalli; vista 2D di base; schermo che si abbassa mentre si cammina.

## Fette

| Fetta | Che cosa | Dipende da |
| --- | --- | --- |
| **NAV0** ricerca | Limiti di Android sulle letture del Wi-Fi e misura della distanza dai nodi (telefoni e nodi dell'utente); precisione di contapassi e bussola con `expo-sensors` (prova camminando 20 m); scelta per il 3D (libreria 3D su `expo-gl` oppure Skia); trasmettitori Bluetooth; consumo. Esce con numeri e una proposta | modello dei telefoni e dei nodi |
| **NAV1** mappa | Dati: coordinate di zone, scaffali, muri, porte, punti di riferimento, per piano (campi nuovi facoltativi, niente cambia per chi non usa la mappa). Editor della pianta col dito: trascina, ruota, misura, ricalco della planimetria. Funzioni pure in `utils/warehouseMap.ts` | — |
| **NAV2** percorso | Rete dei corridoi ricavata dalla pianta, strada più corta (funzione pura con test), linea e indicazioni, «Dov'è?» dalla Scheda | NAV1 |
| **NAV3** dove sono | Punto sicuro a ogni lettura (Scanner, NFC, automazioni), punti di riferimento da stampare o scrivere, «Dove sono? Scansiona», ricalcolo | NAV2 |
| **NAV4** passi | Movimento tra le letture con contapassi e bussola, tenuto sui corridoi; taratura del passo | NAV3, NAV0 |
| **NAV5** giro di prelievo | Ordine delle fermate, conferma alla lettura, anomalie; passo «Portami lì» delle automazioni | NAV3, DOC2, RUN1 |
| **NAV6** operatori e segnalazioni | Posizione e attività degli altri in tempo reale, anche da lontano; segnalazioni con foto e scadenza; percorso che le evita | NAV3, NET2, OP2 |
| **NAV7** 3D | La pianta alzata in 3D, ripiani colorati per riempimento, visuale che segue | NAV1, NAV0 |
| **NAV8** Wi-Fi o Bluetooth | Solo se NAV0 dice che conviene | NAV4, NAV0 |
| **NAV9** impara dall'uso | Taratura del passo per operatore, mappa dei segnali costruita dalle letture, proposta di correzione della mappa, tempi veri di percorrenza | NAV4 |
| **NAV10** fotocamera | Posizione precisa e frecce sul pavimento con la fotocamera accesa; solo se NAV0 dice che conviene | NAV3, NAV0 |
| **NAV11** vista del titolare | Mappa dal vivo anche dal computer, giornata rivista, mappa di calore, consigli su dove mettere la merce | NAV6 |

**Ordine** (confermato dall'utente il 1/12: «2D e 3D vanno bene tutte e due»): prima la pianta 2D e la guida con le
letture (NAV1-NAV3), che danno già un navigatore che funziona e non dipende da nessun hardware; poi i passi, il giro di
prelievo, gli operatori; il 3D sopra la stessa mappa. **Il navigatore si fa più avanti, dopo uno studio più attento**
(utente, 1/12): la ricerca NAV0 viene prima di qualunque codice.

## Verifica

- Jest: strada più corta con ostacoli e segnalazioni, ordine delle fermate, punto tenuto sui corridoi, coordinate dei
  ripiani.
- Prova web: editor della pianta e percorso su una mappa di prova.
- **Nel magazzino vero**: errore dopo 20 m di cammino senza letture; ricalcolo dopo una lettura; giro di prelievo di 5
  capi; due telefoni che si vedono; 30 minuti di navigazione con la misura della batteria.

## Da confermare con l'utente

- Quanto è grande il magazzino, quanti locali e piani, quanti scaffali; se c'è una planimetria.
- Marca e modello dei telefoni degli operatori e dei nodi Wi-Fi.
- Adesivi QR o NFC come punti di riferimento nelle corsie: vanno bene? E i trasmettitori Bluetooth, se servono?
- Vedere dove sono gli operatori: sempre durante il lavoro, o solo quando navigano.
- ~~Prima la pianta 2D con la guida, poi il 3D, oppure il 3D subito.~~ **Risposto** il 1/12: tutti e due, 2D e 3D.
- ~~Si può comprare hardware per la precisione, o deve bastare quello che c'è.~~ **Risposto** il 1/12 sera: deve
  bastare quello che c'è; l'hardware in più è facoltativo e si configura nell'app (ticket 51).
- ~~Marca e modello dei telefoni.~~ **Risposto**: iPhone 15 in su, Android 16 o 17. Modem: uno solo, Wi-Fi 6 in poi;
  nodi forse più avanti.

## Aggiornamento del 1° dicembre: come renderlo preciso e che cos'altro aggiungere

Dopo il terzo messaggio dell'utente (testo nelle richieste del giorno). Tutto quello che segue è **progetto, non
ancora verificato**: numeri e disponibilità sui telefoni dell'utente sono il compito di NAV0.

### 1. Mappe, piani e ripiani

- **Una mappa per ogni luogo**: ogni Posizione che è un luogo vero (magazzino, negozio, un altro magazzino) ha la sua
  mappa. Le Posizioni piccole (vetrina, retro) sono zone dentro una mappa.
- **Tre livelli d'altezza**: i **piani dell'edificio** (con scale, ascensore, montacarichi come passaggi); gli
  **scaffali** sul pavimento; i **ripiani** di ogni scaffale, con l'altezza da terra. La guida finisce con «ripiano 4,
  a 1,80 m: serve la scala».
- **Griglia** in metri (maglia di 25 o 50 cm): muri, porte, scaffali, zone, corridoi a senso unico, passaggi stretti
  dove il carrello non entra.
- Tra due luoghi lontani (negozio e magazzino in strade diverse) la guida passa la mano a Google Maps e riprende
  all'ingresso.

### 2. La scala delle tecnologie per sapere dove sono

Dalla più sicura alla più costosa. Si sommano: ogni gradino migliora il precedente.

| Gradino | Che cosa dà | Precisione attesa (da misurare) | Che cosa serve | Batteria |
| --- | --- | --- | --- | --- |
| Letture: scaffale, prodotto, tag NFC, adesivo in corsia | Il punto esatto, ogni volta | Esatto nel punto letto | Niente di nuovo | Nulla |
| Passi e direzione del telefono, tenuti sui corridoi | Il movimento tra due letture | 1-3 m, peggiora camminando senza letture | Niente di nuovo (`expo-sensors`) | Poca |
| Barometro del telefono | Capisce il cambio di piano | Il piano giusto | Telefono col barometro | Poca |
| Trasmettitori Bluetooth a batteria | Corregge la deriva nei punti chiave | 2-4 m | Trasmettitori da pochi euro, una libreria Bluetooth | Poca |
| Wi-Fi con misura della distanza dai nodi | Posizione continua senza letture | 1-2 m | Telefoni e nodi che lo supportano: **da verificare** | Media |
| Wi-Fi con la potenza del segnale | Zona approssimata | 3-8 m | Niente, ma Android limita le letture | Media |
| Fotocamera che segue il movimento (realtà aumentata) | Movimento molto preciso, frecce sul pavimento | Decimetri su tratti brevi | Fotocamera accesa, telefono compatibile | Alta |
| UWB (radio a banda ultralarga) | La posizione più precisa | 10-30 cm | Ancore sui muri e telefoni con UWB | Media |

Da sapere: gli scaffali di metallo disturbano la bussola. Per la direzione si usa il giroscopio, corretto dalle letture
e dai corridoi, e non la bussola da sola. Tecnologie più nuove (misura della distanza via Bluetooth di ultima
generazione, Wi-Fi di nuova generazione) vanno guardate in NAV0: esistono solo sui telefoni più recenti.

**Due controlli in più per NAV0**: se `expo-sensors` su Android dà i passi uno alla volta o a gruppi in ritardo (nel
secondo caso servono l'accelerometro grezzo o un modulo nativo); se il nodo Wi-Fi a cui il telefono è collegato si può
leggere senza fare una scansione (sarebbe un indizio di zona gratuito, che i limiti di Android non toccano).

### 3. L'intelligenza che corregge

1. **Fusione dei segnali.** Un calcolo tiene insieme tante ipotesi di «dove sono» e le pesa con tutto quello che
   arriva: passi, direzione, segnali, muri e scaffali che non si attraversano. Una lettura le azzera tutte sul punto
   certo.
2. **Taratura della persona.** Tra due letture la distanza vera si sa dalla mappa: l'app impara la lunghezza del passo
   di ogni operatore e l'errore di direzione del suo telefono, e migliora da sola.
3. **La mappa si corregge.** È l'esempio dell'utente: la mappa dice che lo scaffale è più avanti, ma io lo leggo qui.
   Subito la guida si riallinea. Se succede più volte, da più persone, l'app propone: «Rex sembra 2 m più indietro
   rispetto alla mappa: correggo?». Stessa cosa per un prodotto trovato su uno scaffale diverso da quello registrato.
4. **I segnali si imparano dall'uso.** A ogni lettura l'app sa dov'è con certezza e annota che cosa «sente» lì (Wi-Fi,
   Bluetooth). Dopo qualche giorno di lavoro normale ha una mappa dei segnali fatta da sola, senza un rilievo apposta.
5. **Tempi veri.** L'app misura quanto ci si mette davvero in ogni corridoio e usa quei tempi per scegliere il
   percorso e dire tra quanto si arriva.
6. **Fiducia dichiarata.** Il punto blu ha un alone: stretto quando la posizione è sicura, largo quando non lo è.
   Quando è troppo largo l'app chiede una lettura, invece di fingere.

### 4. Percorsi

- Strada più corta sulla griglia, che evita scaffali, muri, **segnalazioni** (pavimento bagnato, corsia bloccata,
  carrello) e, se serve, i corridoi dove c'è già un collega.
- Profili: a piedi, col carrello (niente passaggi stretti né scale), con la scala.
- Più fermate: ordine che fa camminare meno; più ordini prelevati in un giro solo.
- Ricalcolo quando esco dal percorso, quando arriva una segnalazione sulla strada, quando una lettura mi sposta.
- Le segnalazioni scadono da sole o le chiude chi passa («È ancora bagnato?»).

### 5. Altre cose da aggiungere

- **Foto di ogni scaffale** sulla mappa, per riconoscerlo a colpo d'occhio.
- **Frecce in realtà aumentata** sul pavimento, e il ripiano giusto evidenziato sullo scaffale (NAV10).
- **Guida a voce** e con la vibrazione, col telefono in tasca.
- **Vista del titolare** dal computer: tutti i luoghi dal vivo, chi fa che cosa, la giornata rivista (NAV11).
- **Mappa di calore**: dove si cammina di più, dove ci si ferma; da lì i **consigli su dove mettere la merce** (quello
  che esce spesso vicino all'uscita).
- **«Dove lo metto?»** con la guida fino allo scaffale libero adatto.
- **Automazioni che partono dal posto**: entro nella zona Vetrina e l'app propone il controllo della vetrina.
- **Sicurezza**: pulsante di aiuto con la posizione; avviso se un operatore non si muove da troppo tempo.
- **Per chi è nuovo**: «Portami a…» qualunque cosa (bagno, uscita, cassa, estintore).
- **Mappa rilevata camminando**: fare il giro dei muri col telefono per disegnare la pianta (da studiare).

### 6. Con che cosa costruirlo (proposta, da confermare in NAV0)

- **Pianta 2D ed editor**: Skia, che è già nell'app.
- **3D**: un motore 3D sopra `expo-gl` (già nell'app) oppure uno nativo; NAV0 prova quale regge meglio su un telefono
  medio.
- **Sensori**: `expo-sensors` (già nell'app) per passi, giroscopio, barometro.
- **Calcoli** (percorso, fusione, taratura): funzioni pure in TypeScript con test; in codice nativo solo se il telefono
  fatica.
- **Bluetooth, misura della distanza Wi-Fi, UWB, fotocamera**: moduli nativi nuovi, uno per gradino, aggiunti solo
  quando il gradino è scelto.
- **Posizioni degli altri e segnalazioni**: le stesse strade dei telefoni collegati (ticket 36).

### 7. Quanto può essere preciso, detto onestamente

- **Sempre**: esatto a ogni lettura, e il lavoro di magazzino è fatto di letture.
- **Senza hardware nuovo**: tra una lettura e l'altra si sa in che corridoio si è, con un errore di qualche metro che
  la lettura dopo azzera. Più o meno come un navigatore all'aperto, a grandi linee.
- **Al decimetro in continuo**: solo con hardware apposta (UWB) o con la fotocamera accesa. Si decide dopo aver visto
  quanto basta il resto.

## Risposte dell'utente del 1° dicembre, sera, e che cosa cambiano

Testo nelle richieste del giorno (quarto messaggio). Decisioni:

- **Livello di base senza hardware**: letture, passi e direzione, barometro. Il navigatore deve essere utile così.
- **Ogni tecnologia in più è una «sorgente di posizione» che si accende** in Impostazioni › Hardware (ticket 51) quando
  c'è: trasmettitori Bluetooth, nodi Wi-Fi che misurano la distanza, ancore UWB. Il calcolo che fonde i segnali
  (punto 3 sopra) accetta le sorgenti che trova, senza cambiare il resto. Funziona oggi e con i nodi di domani.
- **Fotocamera con le frecce: a pulsante.** Si accende quando l'operatore la chiede («Guidami con la fotocamera») e si
  spegne all'arrivo. NAV10 entra nel piano come fetta voluta dall'utente, non più «solo se conviene».
- **L'altezza** è confermata: piano dell'edificio dal barometro, ripiano dalla mappa («terzo ripiano, in alto»).
- **Telefoni: iPhone 15 in su e Android 16 o 17.** Due conseguenze:
  1. il navigatore deve funzionare su tutte e due le famiglie, che danno cose diverse (tabella qui sotto, **da
     verificare in NAV0**);
  2. oggi l'app è costruita e provata solo su Android: la versione iPhone è una fetta a sé (IOS1, ticket 51).
- **Giro di sistemazione** all'arrivo della merce (fetta SIS1, ticket 50): il navigatore calcola dove va ogni capo, in
  base alla capienza e al volume degli scaffali, e l'ordine delle fermate. È «Dove lo metto?» fatto per tanti capi.

| Sorgente | Android recente | iPhone recente | Serve hardware in magazzino |
| --- | --- | --- | --- |
| Letture (QR, codici, NFC) | Sì | Sì | No |
| Passi, direzione, barometro | Sì | Sì | No |
| Fotocamera che segue il movimento | Sì | Sì | No |
| Rilievo della stanza col telefono | Da verificare | Solo alcuni modelli | No |
| Trasmettitori Bluetooth | Sì | Sì | Sì, economico |
| Wi-Fi con misura della distanza | Sì, se il modem la dichiara | Probabilmente no | Modem o nodi adatti |
| UWB | Solo alcuni modelli | Sì | Sì, ancore |

**In più per NAV0**: il **Wi-Fi 6 da solo non basta** per misurare la distanza: il modem o i nodi devono dichiarare
quella funzione. Va controllato sul modem dell'utente e, quando comprerà i nodi, scritto tra i requisiti d'acquisto.
Con un modem solo il Wi-Fi può dire al più «sei in magazzino» o «sei in negozio», non il punto.
