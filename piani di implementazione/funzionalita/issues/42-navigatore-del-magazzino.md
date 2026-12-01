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

**Proposta di ordine**: prima la pianta 2D e la guida con le letture (NAV1-NAV3), che danno già un navigatore che
funziona e non dipende da nessun hardware; poi i passi, il giro di prelievo, gli operatori; il 3D sopra la stessa
mappa. L'utente ha chiesto il 3D: è nel piano, cambia solo quando arriva. **Da confermare.**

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
- Prima la pianta 2D con la guida, poi il 3D (proposta), oppure il 3D subito.
