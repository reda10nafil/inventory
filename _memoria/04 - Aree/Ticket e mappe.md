---
status: "active"
project: "syncro-flow"
type: "index"
kind: "indice"
title: "Ticket e mappe"
fonti_lette: "2026-12-03"
---
# Ticket e mappe

Indice dei 54 ticket e delle 6 mappe di `piani di implementazione/funzionalita/`, con l'area del vault dove ogni
ticket è riassunto. Panoramica: [[Syncro Flow - Panoramica]]. Elenco di tutto il lavoro aperto:
[da-fare-3-dicembre.md](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).

## Come leggere la colonna «Stato nel ticket»

È la parola scritta in testa al ticket, copiata così com'è. **Non dice se la funzione è finita.**

- Nei ticket 01-20 «chiuso» vuol dire che la *decisione* è stata presa (spesso dall'agente, di notte, senza
  l'utente), non che il lavoro è fatto e provato.
- «verificato» (ticket 22-30) vuol dire che il 23/11 qualcuno ha letto il codice e scritto che cosa c'era.
- Molti ticket «aperto» della mappa 4 hanno parti già fatte il 2 e il 3 dicembre (chat, team, rete): la testa del
  ticket non è stata aggiornata.

Lo stato vero di ogni cosa è nella nota dell'area e, riga per riga, nell'elenco del 3/12.

## Le mappe

| Mappa | Ticket | Che cosa copre | Quando |
| --- | --- | --- | --- |
| [map.md](../../piani%20di%20implementazione/funzionalita/map.md) | 01-10 | Da inventario di pellicce a gestionale di magazzino per qualsiasi prodotto (fase B). Ticket decisi dall'agente di notte | 22/11 |
| [map-2.md](../../piani%20di%20implementazione/funzionalita/map-2.md) | 11-20 | Categorie = cartelle, scaffali, NFC su richiesta, foto nel CSV, login | 22/11 sera |
| [map-3.md](../../piani%20di%20implementazione/funzionalita/map-3.md) | 21-34 | Richieste dell'utente del 23 e 24 novembre: campi, modulo, codici, foto, Indietro, automazioni, chat, interfaccia comune | 23-24/11 |
| [map-4.md](../../piani%20di%20implementazione/funzionalita/map-4.md) | 35-54 | Richieste del 1° dicembre: operatori, telefoni collegati, chat, chiamate, cronologia, documenti, navigatore e i blocchi futuri. **È l'ordine dei lavori in vigore** | 1/12 |
| [map-5-rete.md](../../piani%20di%20implementazione/funzionalita/map-5-rete.md) | 36 | Rete del team, prima parte: copia per campo, corsie, Wi-Fi / internet / ponte | 2/12 |
| [map-6-rete-veloce.md](../../piani%20di%20implementazione/funzionalita/map-6-rete-veloce.md) | 36 | Rete del team, seconda parte: velocità, tutto automatico, schermata della rete, carico | 2/12 |

Altri documenti di piano: [grafo-lavori.md](../../piani%20di%20implementazione/funzionalita/grafo-lavori.md) (fette
della fase B), [collaudo-finale.md](../../piani%20di%20implementazione/funzionalita/collaudo-finale.md) (tabella non
aggiornata), [prova-funzioni.md](../../piani%20di%20implementazione/funzionalita/prova-funzioni.md), le richieste
dell'utente giorno per giorno (`richieste-utente-*.md`), le ricerche
[L0 sul login](../../piani%20di%20implementazione/funzionalita/ricerche/L0-login.md) e
[N0 sull'NFC](../../piani%20di%20implementazione/funzionalita/ricerche/N0-nfc.md), e la mappa dell'interfaccia in
`piani di implementazione/ui-ux/` ([map.md](../../piani%20di%20implementazione/ui-ux/map.md)).

## I ticket

| N. | Titolo | Stato nel ticket | Mappa | Area nel vault |
| --- | --- | --- | --- | --- |
| [01](../../piani%20di%20implementazione/funzionalita/issues/01-modello-quantita.md) | Modello delle quantità | chiuso il 22 novembre 2026 | map | [[Area 02 - Inventario e magazzino]] |
| [02](../../piani%20di%20implementazione/funzionalita/issues/02-movimenti.md) | Movimenti | chiuso il 22 novembre 2026 | map | [[Area 02 - Inventario e magazzino]] |
| [03](../../piani%20di%20implementazione/funzionalita/issues/03-venduto-esaurito.md) | Venduto ed esaurito | chiuso il 22 novembre 2026 | map | [[Area 02 - Inventario e magazzino]] |
| [04](../../piani%20di%20implementazione/funzionalita/issues/04-categorie.md) | Categorie | chiuso il 22 novembre 2026 | map | [[Area 02 - Inventario e magazzino]] |
| [05](../../piani%20di%20implementazione/funzionalita/issues/05-scorta-minima.md) | Scorta minima e riordino | chiuso il 22 novembre 2026 | map | [[Area 02 - Inventario e magazzino]] |
| [06](../../piani%20di%20implementazione/funzionalita/issues/06-conta-fisica.md) | Conta fisica | chiuso il 22 novembre 2026 | map | [[Area 02 - Inventario e magazzino]] |
| [07](../../piani%20di%20implementazione/funzionalita/issues/07-contatti.md) | Fornitori e clienti | chiuso il 22 novembre 2026 | map | [[Area 02 - Inventario e magazzino]] · [[Area 19 - Clienti e vendita]] |
| [08](../../piani%20di%20implementazione/funzionalita/issues/08-codice-a-barre.md) | Codice a barre | chiuso il 22 novembre 2026 | map | [[Area 04 - Codici etichette NFC e scanner]] |
| [09](../../piani%20di%20implementazione/funzionalita/issues/09-report-csv.md) | Report ed export | chiuso il 22 novembre 2026 | map | [[Area 06 - Import export e backup]] · [[Area 02 - Inventario e magazzino]] |
| [10](../../piani%20di%20implementazione/funzionalita/issues/10-sincronizzazione.md) | Sincronizzazione | chiuso il 22 novembre 2026 | map | [[Area 15 - Rete e telefoni]] |
| [11](../../piani%20di%20implementazione/funzionalita/issues/11-immagini-nel-csv.md) | Foto nel CSV: dove stanno e chi le vede | chiuso il 22 novembre 2026 sera | map-2 | [[Area 05 - Foto]] · [[Area 06 - Import export e backup]] |
| [12](../../piani%20di%20implementazione/funzionalita/issues/12-immagini-webp.md) | Foto: formato WebP | aperto | map-2 | [[Area 05 - Foto]] |
| [13](../../piani%20di%20implementazione/funzionalita/issues/13-scaffale.md) | Scaffale: cos'è e dove sta | chiuso il 22 novembre 2026 sera | map-2 | [[Area 03 - Scaffali]] |
| [14](../../piani%20di%20implementazione/funzionalita/issues/14-scaffale-capacita.md) | Scaffale: capacità | chiuso il 22 novembre 2026 sera | map-2 | [[Area 03 - Scaffali]] |
| [15](../../piani%20di%20implementazione/funzionalita/issues/15-scaffale-riempimento.md) | Scaffale: riempimento e avvisi | chiuso il 22 novembre 2026 sera | map-2 | [[Area 03 - Scaffali]] |
| [16](../../piani%20di%20implementazione/funzionalita/issues/16-nfc-quando-si-ascolta.md) | NFC: quando si ascolta | chiuso il 22 novembre 2026 sera | map-2 | [[Area 04 - Codici etichette NFC e scanner]] |
| [17](../../piani%20di%20implementazione/funzionalita/issues/17-nfc-pause-e-ritardi.md) | NFC: pause e ritardi | proposta dell'orchestratore | map-2 | [[Area 04 - Codici etichette NFC e scanner]] |
| [18](../../piani%20di%20implementazione/funzionalita/issues/18-nfc-alla-lettura.md) | NFC: cosa succede alla lettura | fetta N1 fatta il 24 novembre 2026 | map-2 | [[Area 04 - Codici etichette NFC e scanner]] |
| [19](../../piani%20di%20implementazione/funzionalita/issues/19-cartelle-categorie.md) | Cartelle e categorie | chiuso il 22 novembre 2026 sera | map-2 | [[Area 02 - Inventario e magazzino]] |
| [20](../../piani%20di%20implementazione/funzionalita/issues/20-login-google.md) | Login Google funzionante | aperto | map-2 | [[Area 16 - Accesso cloud e primo avvio]] |
| [21](../../piani%20di%20implementazione/funzionalita/issues/21-tipo-di-pelle-nei-campi.md) | «Tipo di pelle» solo nei campi, freccia Indietro dopo un ricaricamento | fatto il 23 novembre 2026 | map-3 | [[Area 01 - Campi e moduli]] |
| [22](../../piani%20di%20implementazione/funzionalita/issues/22-codici-qr-etichette-nfc.md) | Codici, QR, etichette e NFC: funzionano? interfacce semplici | verificato il 23 novembre 2026 mattina | map-3 | [[Area 04 - Codici etichette NFC e scanner]] |
| [23](../../piani%20di%20implementazione/funzionalita/issues/23-campi-personalizzati.md) | Campi personalizzati: tipi, modi di inserimento, lettura veloce | verificato il 23 novembre 2026 mattina | map-3 | [[Area 01 - Campi e moduli]] |
| [24](../../piani%20di%20implementazione/funzionalita/issues/24-modulo.md) | Modulo (ex «Configura Layout Aggiungi») | verificato il 23 novembre 2026 mattina | map-3 | [[Area 01 - Campi e moduli]] |
| [25](../../piani%20di%20implementazione/funzionalita/issues/25-campi-per-categoria.md) | Campi per categoria con i Modelli di settore («selettori») | deciso dall'utente il 23 novembre 2026 mattina | map-3 | [[Area 01 - Campi e moduli]] · [[Area 06 - Import export e backup]] |
| [26](../../piani%20di%20implementazione/funzionalita/issues/26-csv-import-export.md) | CSV dei prodotti: import con corrispondenza delle colonne, export leggibile, link delle immagini | verificato il 23 novembre 2026 mattina | map-3 | [[Area 06 - Import export e backup]] |
| [27](../../piani%20di%20implementazione/funzionalita/issues/27-foto.md) | Foto del prodotto: galleria da scorrere e foto che non si perdono | verificato il 23 novembre 2026 mattina | map-3 | [[Area 05 - Foto]] |
| [28](../../piani%20di%20implementazione/funzionalita/issues/28-indietro-e-icone.md) | Tasto Indietro in tutte le schermate, icone sparite | verificato il 23 novembre 2026 mattina | map-3 | [[Area 26 - Interfaccia]] |
| [29](../../piani%20di%20implementazione/funzionalita/issues/29-automazioni.md) | Automazioni: funzionano? passi e automazioni che mancano | verificato il 23 novembre 2026 mattina | map-3 | [[Area 07 - Automazioni]] |
| [30](../../piani%20di%20implementazione/funzionalita/issues/30-chat-e-team.md) | Chat e Team: prodotti e automazioni tra operatori, rete del negozio | verificato il 23 novembre 2026 mattina | map-3 | [[Area 11 - Chat]] · [[Area 13 - Team operatori e profilo]] |
| [31](../../piani%20di%20implementazione/funzionalita/issues/31-modelli-di-settore.md) | Modelli di settore modificabili, creabili e pulsante «Modello» in Aggiungi | fatto il 25 novembre 2026 | map-3 | [[Area 01 - Campi e moduli]] |
| [32](../../piani%20di%20implementazione/funzionalita/issues/32-accesso-e-rete-del-negozio.md) | «Accesso» e «Rete del negozio»: due funzioni separate, rifatte da zero | piano pronto | map-3 | [[Area 16 - Accesso cloud e primo avvio]] · [[Area 13 - Team operatori e profilo]] · [[Area 15 - Rete e telefoni]] |
| [33](../../piani%20di%20implementazione/funzionalita/issues/33-categorie-semplici.md) | Categorie semplici: albero, sottocategorie sulla riga, Elimina che sposta i prodotti | fatto il 24 novembre 2026 | map-3 | [[Area 02 - Inventario e magazzino]] · [[Area 17 - Cronologia]] |
| [34](../../piani%20di%20implementazione/funzionalita/issues/34-interfaccia-comune.md) | Interfaccia comune (UX1): binario a tutta riga, finestra dal basso unica, pezzi comuni | UX1-0 fatta il 24 novembre 2026 | map-3 | [[Area 26 - Interfaccia]] |
| [35](../../piani%20di%20implementazione/funzionalita/issues/35-operatore-profilo-e-identita.md) | Operatore: profilo e identità | aperto | map-4 | [[Area 13 - Team operatori e profilo]] · [[Area 16 - Accesso cloud e primo avvio]] |
| [36](../../piani%20di%20implementazione/funzionalita/issues/36-telefoni-collegati.md) | Telefoni collegati: rete del magazzino, internet e a distanza (offline first) | aperto | map-4 | [[Area 15 - Rete e telefoni]] · [[Area 16 - Accesso cloud e primo avvio]] |
| [37](../../piani%20di%20implementazione/funzionalita/issues/37-chat-come-whatsapp.md) | Chat come WhatsApp: messaggi, audio, foto, video e condivisioni | aperto | map-4 | [[Area 11 - Chat]] |
| [38](../../piani%20di%20implementazione/funzionalita/issues/38-chiamate-audio-e-video.md) | Chiamate audio e video, anche di gruppo | aperto | map-4 | [[Area 12 - Chiamate]] |
| [39](../../piani%20di%20implementazione/funzionalita/issues/39-cronologia-autore-ed-export.md) | Cronologia: chi ha fatto che cosa, filtri ed export | aperto | map-4 | [[Area 17 - Cronologia]] |
| [40](../../piani%20di%20implementazione/funzionalita/issues/40-automazioni-passi-pronte-esecuzione.md) | Automazioni: passi nuovi, automazioni pronte, esecuzione che spiega | aperto | map-4 | [[Area 07 - Automazioni]] |
| [41](../../piani%20di%20implementazione/funzionalita/issues/41-ordini-e-documenti.md) | Ordini e documenti: picking list, packing list, documenti di spedizione | aperto | map-4 | [[Area 08 - Ordini e documenti]] |
| [42](../../piani%20di%20implementazione/funzionalita/issues/42-navigatore-del-magazzino.md) | Navigatore del magazzino | aperto | map-4 | [[Area 09 - Navigatore del magazzino]] |
| [43](../../piani%20di%20implementazione/funzionalita/issues/43-registro-errori-e-uso.md) | Registro degli errori e dell'uso dell'app | aperto | map-4 | [[Area 20 - Cruscotto e registro uso]] |
| [44](../../piani%20di%20implementazione/funzionalita/issues/44-notifiche-e-avvisi-programmati.md) | Notifiche e avvisi programmati | aperto | map-4 | [[Area 18 - Notifiche suoni e permessi]] |
| [45](../../piani%20di%20implementazione/funzionalita/issues/45-clienti-e-vendita.md) | Clienti e vendita: scheda cliente, prenotato e in visione, prezzi, catalogo, manutenzione | aperto | map-4 | [[Area 19 - Clienti e vendita]] |
| [46](../../piani%20di%20implementazione/funzionalita/issues/46-cruscotto-del-titolare.md) | Cruscotto del titolare | aperto | map-4 | [[Area 20 - Cruscotto e registro uso]] |
| [47](../../piani%20di%20implementazione/funzionalita/issues/47-lavoro-veloce.md) | Lavoro veloce: lettura in serie, annulla, modalità guanti, stampa Bluetooth | aperto | map-4 | [[Area 21 - Blocchi futuri]] |
| [48](../../piani%20di%20implementazione/funzionalita/issues/48-ia-sulle-foto.md) | IA sulle foto: compilazione dalla foto e ricerca per foto | aperto | map-4 | [[Area 21 - Blocchi futuri]] |
| [49](../../piani%20di%20implementazione/funzionalita/issues/49-shop-online.md) | Collegamento allo shop online | aperto | map-4 | [[Area 21 - Blocchi futuri]] |
| [50](../../piani%20di%20implementazione/funzionalita/issues/50-arrivo-merce-anagrafica-e-sistemazione.md) | Arrivo merce: anagrafica veloce e sistemazione guidata | aperto | map-4 | [[Area 10 - Arrivo merce e sistemazione]] |
| [51](../../piani%20di%20implementazione/funzionalita/issues/51-hardware-facoltativo-e-capi-di-alta-gamma.md) | Hardware facoltativo, telefoni di ultima generazione e capi di alta gamma | aperto | map-4 | [[Area 21 - Blocchi futuri]] |
| [52](../../piani%20di%20implementazione/funzionalita/issues/52-import-ed-export-chiari.md) | Import ed export dei prodotti: farli funzionare e renderli chiari | aperto | map-4 | [[Area 06 - Import export e backup]] |
| [53](../../piani%20di%20implementazione/funzionalita/issues/53-compiti-assegnati-e-passati.md) | Compiti: lavori assegnati, lasciati a metà e passati a un collega | aperto | map-4 | [[Area 14 - Compiti]] |
| [54](../../piani%20di%20implementazione/funzionalita/issues/54-backup-automatico-e-programmato.md) | Backup automatico e programmato, anche senza il proprietario | aperto | map-4 | [[Area 06 - Import export e backup]] |

Fonti: i file dei ticket in `piani di implementazione/funzionalita/issues/` (titolo e stato letti il 3/12 con uno
script), le mappe, l'elenco del 3/12.

[Indice delle aree](04%20-%20Aree.md) · [Indice del vault](../VAULT-INDEX.md)
