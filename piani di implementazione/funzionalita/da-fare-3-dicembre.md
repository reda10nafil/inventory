# Che cosa resta da fare — 3 dicembre 2026

Elenco scritto il 3 dicembre 2026 su `main` a `a388453`. Fonti lette: `PIANO_IMPLEMENTAZIONE.md`, `README.md`,
`DECISIONI_DA_RIVEDERE.md`, `NOTTE_22_23.md`, `PASSAGGIO_UI_UX.md`, `mandato-utente-23-notte.md`, la cartella `ui-ux/`,
tutte le mappe (`map.md` … `map-6-rete-veloce.md`), `grafo-lavori.md`, `collaudo-finale.md`, `prova-funzioni.md`,
`PASSAGGIO.md`, le richieste dell'utente dal 23/11 al 1/12, i resoconti di chat, invito, rete e suoni, i ticket 01-53,
le ricerche L0 e N0, `CRONOLOGIA.md`, `PROJECT.md`, `CHANGELOG.md`. Lo stato è stato controllato anche sui commit di
`main` e con ricerche mirate nel codice.

**Come si legge.** Ogni riga con `[ ]` è una cosa aperta. Lo stato può essere:

- *Non iniziato*: non c'è niente.
- *Fatto in parte*: dice che cosa c'è e che cosa manca.
- *Fatto ma mai provato sui telefoni*: il codice c'è, nessuna prova scritta su S25 o Poco.
- *Difetto noto*: qualcosa che non va, già visto.
- *Stato da verificare*: dalle fonti non si capisce.

Tra parentesi ci sono il ticket o la sigla della fetta, solo come riferimento.

**Due avvertenze.**

1. `PROJECT.md` ha già bolla e permessi del 3/12, ma la parte sulla rete è vecchia: dice che la rete del team è su un
   ramo a parte, invece è su `main`.
2. `CRONOLOGIA.md` non ha le voci del 26-29/11, né quelle di chat, invito e prima parte della rete del 2/12 (c'è solo la
   sera del 2/12). Quelle notizie stanno nelle richieste dell'utente e nei resoconti.

---

## 1. Campi e moduli

- [x] **Editor del campo in ordine fisso** (Nome → Che cos'è → Controllo → Funzioni → Anteprima): oggi i pezzi «si
  scambiano di posto». — *Non iniziato* — (consegna 2 del 30/11) — **3/12 fatto** (`8f13cc1`, provato sul web; Poco da provare con l'APK nuovo)
- [ ] **Controlli con un disegnino** nell'editor, per capire subito se è uno scorrimento, una tendina o una rotella.
  — *Non iniziato*: il disegnino c'è solo nel Layout Builder — (consegna 2)
- [ ] **«Codice» come tipo a sé** nell'elenco dei tipi. — *Fatto in parte*: c'è «Codice QR o a barre» dentro Testo
  breve; manca il tipo a sé — (consegna 2)
- [ ] **Tipo «Colore»** (colore con un nome, sfumatura con più colori). — *Non iniziato* — (consegne 2 e 3)
- [ ] **Tipo «Calcolo»** (margine, profitto, più e meno). — *Non iniziato* — (consegne 2 e 3)
- [ ] **Sì/No spiegato**, con due pulsanti, interruttore o spunta. — *Non iniziato* — (consegna 2)
- [ ] **Numero e prezzo con più controlli** (cursore; il prezzo oggi si può solo scrivere). — *Fatto in parte*: ci
  sono contatore e rotella; mancano il cursore e gli altri controlli del prezzo — (consegna 2)
- [ ] **Esempi e descrizioni giusti per ogni tipo**: nel campo Foto propone «Taglia pantalone, PDF manuale». —
  *Difetto noto* — (consegna 2)
- [ ] **Anteprima del campo Foto nell'editor**: non funziona. — *Difetto noto* — (consegna 3)
- [ ] **Foto e documenti nello stesso campo.** — *Non iniziato* — (consegna 3)
- [ ] **Documento salvato davvero nell'app** (oggi resta nella memoria temporanea) e **anteprima nella Scheda**
  (immagine o PDF, per esempio la fattura); oggi il tocco apre solo «Condividi». — *Non iniziato* — (consegna 3)
- [ ] **Campo Data con promemoria** che fa suonare il telefono. — *Non iniziato* — (consegna 3, NOT2)
- [ ] **Campo Codice**: un codice nuovo che non ripete quelli già usati, e il codice disegnato anche nella Scheda. —
  *Stato da verificare* — (consegna 3)
- [ ] **Prova di ogni tipo**: creo un campo, lo riapro e trovo lo stesso tipo con lo stesso controllo (test). —
  *Non iniziato* — (consegna 2)
- [ ] **Campi per categoria**: scegliendo la categoria in Aggiungi deve comparire il suo modulo («ogni categoria
  dovrebbe avere i suoi componenti»). — *Fatto in parte*: le regole esistono, ma nessuna schermata le usa; oggi il
  modulo è il «Modello» scelto a mano — (ticket 25, MCAT)
- [ ] **«Usare sempre questo modello per questa categoria?»** dopo la scelta del Modello in Aggiungi. — *Non
  iniziato* — (ticket 31)
- [ ] **Obbligatori diversi per categoria o per modello**, anche nell'import. — *Fatto in parte*: l'import guarda
  solo il modulo attivo — (ticket 25, 26)
- [ ] **Parti del Modulo date per fatte il 25/11 ma non presenti su `main`**: sezioni che si chiudono col
  riassunto, gruppo «Essenziale», barra fissa in Aggiungi con «Manca: …», ricerca e gruppi nei Campi. — *Stato da
  verificare*: forse superate dal Layout Builder del 30/11 — (ticket 24, MOD2)
- [ ] **Parti del Modulo rimandate**: rullo verticale, riquadri solo con l'icona, editor del campo in una finestra dal
  basso, contatore della quantità, sezioni chiuse all'apertura. — *Non iniziato* — (ticket 24)
- [ ] **Quantità e unità come voce del Layout Builder**: il blocco Magazzino è uscito dal modulo e non è ancora
  rientrato. — *Fatto in parte*: il blocco è uscito dal modulo (30/11); manca come voce del Builder — (consegna 1g)
- [ ] **Modelli del modulo per ogni spazio e passati agli altri telefoni del team**: oggi sono uguali per tutti gli
  spazi e non viaggiano nella rete. — *Stato da verificare* — (ticket 31, NET1)
- [ ] **Modelli esportati e importati come file.** — *Non iniziato*: proposta mai decisa — (ticket 31)
- [ ] **Modelli di settore**: la schermata si apre solo da un indirizzo, non più dalle Impostazioni; va tolta o
  rimessa. — *Stato da verificare* — (ticket 31)
- [ ] **La Scheda ordina i campi col modulo attivo, non con quello salvato col prodotto** (Modifica invece usa quello
  salvato). — *Stato da verificare* — (consegna 1h)
- [ ] **Campi personalizzati nel testo di «Condividi prodotto».** — *Non iniziato* — (ticket 23)
- [x] **Campi collegati al Tipo di pelle**: salvano il nome invece del codice interno. — *Difetto noto* — (ticket 21
  e 23) — **3/12: già corretto** dal 23/11 (VAL: i campi collegati salvano l'id); simile e aperto: Posizioni e Categorie collegate salvano il nome
- [ ] **Ruota a tutta larghezza**: cambia valore mentre si scorre la pagina (visto sul web). — *Difetto noto*, mai
  provato sui telefoni — (CF-T9)
- [ ] **«Imposta campo» nelle automazioni**: salva il nome del campo, quindi dopo un cambio di nome il passo va
  corretto a mano; non gestisce scelte multiple e date. — *Non iniziato* — (FLU2, decisioni)
- [x] **Due campi «Altezza»** per chi aveva già il modello Arredamento. — *Difetto noto* — (decisioni) — **3/12 fatto** (`hideBaseTwins`, test)
- [ ] **Colore dei valori del Tipo di pelle** non si sceglie nell'editor. — *Non iniziato* — (decisioni)

## 2. Inventario e magazzino

- [ ] **Vendita con il cliente** da Vendita flash, Azione rapida e automazioni (oggi la vendita veloce non dice a
  chi). — *Non iniziato* — (resto di M10, FLU1)
- [ ] **Telefono ed email dei contatti toccabili** per chiamare o scrivere; un contatto non si può nascondere. —
  *Non iniziato* — (M10, decisioni)
- [ ] **Contatti e scaffali nel cloud dell'account** (nella rete del team passano). — *Stato da verificare* — (L2)
- [ ] **«Da riordinare»** con i prodotti sotto la scorta minima e il tasto «Ricevi». — *Non iniziato* — (ticket 05,
  RIO)
- [ ] **Conta**: aggiungere articoli trovati dove non erano attesi; confronto con la giacenza vista all'apertura. —
  *Non iniziato* — (ticket 06, decisioni)
- [ ] **Inventario uguale su più telefoni anche col cloud dell'account**: con la rete del team funziona, col cloud
  Google non c'è una prova. — *Fatto in parte*: c'è la rete del team; manca la prova del cloud su due telefoni — (ticket 10, NET0)
- [ ] **Verifiche dei contatti sul telefono** (finestra Movimenta lunga, tastiera sopra il modulo, Indietro). —
  *Fatto ma mai provato sui telefoni* — (M10)
- [ ] **Decisioni del magazzino prese senza l'utente** (M01-M10, per esempio: un pezzo unico diventa articolo a
  quantità al primo movimento e non torna indietro). — *Stato da verificare*: da rivedere con lui — (ticket 01-09)

## 3. Scaffali

- [ ] **Capienza ricontrollata quando cambiano misure o peso** di un prodotto già sullo scaffale. — *Non iniziato* —
  (ticket 15)
- [ ] **Capienza controllata anche nella chat e nel trasferimento con quantità** delle automazioni. — *Non iniziato*
  — (ticket 15, FLU1)
- [ ] **Scaffale pieno → l'automazione sceglie da sola un altro scaffale.** — *Non iniziato* — (richiesta del 30/11,
  PASSI+)
- [ ] **Altezza nel PDF della Scheda e nel testo condiviso** (ci sono solo lunghezza, larghezza e peso). — *Difetto
  noto* — (ticket 14)
- [ ] **Prodotti di esempio senza altezza.** — *Non iniziato* — (ticket 14)
- [ ] **Prodotti nel cestino di uno scaffale**: che cosa succede non è deciso. — *Non iniziato* — (ticket 13)
- [ ] **Blocco della capienza** (scaffale pieno, proposta di un altro). — *Fatto ma mai provato sui telefoni* (l'avviso
  in Aggiungi sì) — (S3)
- [ ] **Piccoli rischi annotati**: scaffale sconosciuto mostrato in modo diverso nel report; un backup CSV su uno
  spazio senza quegli scaffali salta le righe. — *Difetto noto*, basso — (ticket 13)

## 4. Codici, etichette, NFC e scanner

- [ ] **«SKU» scritto sui prodotti in tutte le schermate.** — *Non iniziato* — (ticket 22, richieste 27/11 punto D)
- [ ] **Codice degli scaffali in forma BIN/LOC** (es. `A-01-03`): creato da solo, modificabile, letto dallo Scanner,
  stampato sull'etichetta. — *Non iniziato* — (ticket 22)
- [ ] **Campo EAN/GTIN del prodotto** con la cifra di controllo, stampato come EAN-13. — *Non iniziato* — (ticket 22)
- [ ] **Schermata «Codici ed etichette»** semplice, con anteprima e «Stampa una prova»; link GS1 solo da «Avanzate»
  (lotto, seriale, «crea il link per i prodotti che non l'hanno», Ripristina). — *Non iniziato* — (ticket 22, GS1)
- [ ] **Seriale GS1 che può ripetersi** dopo un'eliminazione definitiva; anteprima GS1 con un lotto che il link non
  avrà. — *Difetto noto* — (prova del 22/11)
- [ ] **«Leggi più tag» NFC in serie**, con pausa sullo stesso tag, fine dopo 60 s, Stop e contatore; pausa dopo la
  scrittura. — *Non iniziato* — (ticket 16-18, N2)
- [ ] **«Pulisci un tag» e tag mai formattati.** — *Non iniziato* — (N0, N1)
- [ ] **«Collega un tag» ai prodotti** (oggi solo ai posti). — *Non iniziato* — (decisioni N1)
- [ ] **Ripristina in Scanner e NFC.** — *Non iniziato* — (N0)
- [ ] **A fine lettura Android può riaprire il tag nel browser** (con il silenziatore spento). — *Difetto noto*,
  limite — (ticket 17)
- [ ] **Libreria NFC da aggiornare** (versione 4) e lettura migliore su Android 15 e oltre. — *Non iniziato* — (N0,
  NG20)
- [ ] **NFC sul telefono**: lettura dopo la correzione, «Collega un tag», silenziatore con Wallet, scaffale col tag
  come destinazione. — *Fatto in parte*: scrittura e lettura provate il 26 e il 30/11; il resto no — (CF-T2, CF-T3)
- [ ] **Scanner sul telefono**: raffica con un solo «scansionato», lettore a pistola, «Codice usato da più cose» con
  3 risultati. — *Fatto in parte*: QR, Code 128 ed EAN provati il 30/11 — (CF-T2)
- [ ] **«Importa da galleria» dello Scanner manda la foto a un servizio esterno** (api.qrserver.com); lo Scanner web
  scarica un pezzo da internet. — *Difetto noto* (riservatezza) — (ticket 22)
- [ ] **Misure delle etichette provvisorie** finché non si sa la stampante. — *Fatto in parte*: ci sono tre misure di prova (A4, rotolo, singola); mancano quelle della stampante vera — (ETI)
- [ ] **Stampa vera, PDF e condivisione sul telefono, anche senza internet.** — *Fatto ma mai provato sui telefoni*
  — (CF-T4)
- [ ] **Fotocamera che può restare accesa** sotto un'automazione aperta dal QR. — *Stato da verificare* — (prova del
  22/11)

## 5. Foto

- [ ] **Foto che restano anche dopo «Svuota cache»** o senza internet: oggi la copia durevole è quella online. —
  *Fatto in parte*: le foto vanno online da sole; manca la copia sul telefono — (ticket 27, FOTO)
- [ ] **Foto che restano dopo una ricarica sul web.** — *Stato da verificare* — (P20)
- [ ] **Zoom nel visore delle foto** (doppio tocco, pizzico). — *Non iniziato* — (ticket 27)
- [ ] **Foto in WebP con un nome stabile**, e test della conversione. — *Fatto in parte*: c'è la conversione in WebP; mancano il nome stabile e i test — (ticket 12)
- [ ] **Foto su Google Drive** invece che su Supabase, scelta nelle Impostazioni. — *Non iniziato* — (ticket 11, I3)
- [ ] **Link pubblici delle foto e WebP provati sul telefono.** — *Fatto ma mai provato sui telefoni* — (I1, I2)
- [ ] **Galleria sul telefono**: scorrimento col dito, frecce, riordino ed eliminazione. — *Fatto in parte*: Galleria,
  Fotocamera e «Metti come principale» provati il 30/11 — (ticket 27)
- [ ] **Riordino delle foto durante un caricamento.** — *Stato da verificare* — (ticket 27)

## 6. Import, export e backup

- [ ] **L'import dei prodotti non funziona**: riprodurlo sul telefono con un CSV vero dell'utente. — *Difetto noto*
  — (ticket 52, IMX1)
- [ ] **Import in tre passi**: separatore riconosciuto da solo; per ogni colonna «Va nel campo», «Crea campo» o «Non
  importare»; controllo di nuovi, esistenti ed errori; «Annulla questa importazione». — *Non iniziato* — (IMX2)
- [ ] **Abbinamenti delle colonne che si ricordano.** — *Non iniziato* — (IMX3)
- [ ] **Export chiaro**: quali prodotti, quali campi, formati spiegati. — *Non iniziato* — (IMX4)
- [ ] **Voci di «Dati, import ed export» rese chiare** (l'utente non capisce a che cosa servono). — *Non iniziato* —
  (IMX5)
- [ ] **Prodotti già presenti nell'import**: oggi si saltano, forse vanno aggiornati. — *Non iniziato*, domanda
  aperta — (ticket 26)
- [ ] **Immagini scaricate dai link del CSV** (oggi restano link). — *Non iniziato* — (ticket 26)
- [ ] **Import per categoria.** — *Non iniziato* — (ticket 25)
- [ ] **Import dal «Condividi» di altre app e da Download sul telefono.** — *Non iniziato* — (piano, fase 6)
- [ ] **Prezzo 0 e numeri come «1.250» nell'import; capo venduto che in Cronologia risulta solo «creato».** — *Stato
  da verificare* — (verifiche del 23/11)
- [ ] **CSV aperto in Excel o Fogli sul telefono, e reimportato.** — *Fatto ma mai provato sui telefoni* — (CF-T7)
- [ ] **Backup a scelta**: ogni giorno, settimana, mese o solo a mano, e che cosa salvare. — *Fatto in parte*: c'è il
  backup giornaliero su Drive e il pulsante — (piano, fase 4)
- [ ] **Elenco dei backup con «Scarica» e «Ripristina dal Drive».** — *Non iniziato* — (piano, fase 4)
- [ ] **Prova del Drive da un secondo telefono** (link privato, account non autorizzato). — *Non iniziato* — (piano,
  fase 5)
- [ ] **Il backup su Drive regge con il permesso di Google che dura un'ora?** — *Stato da verificare* — (L0)

## 7. Automazioni

**Esecuzione che spiega** (ticket 40):

- [ ] **Schermata d'esecuzione da far vedere prima** (prototipo). — *Non iniziato* — (RUN1)
- [ ] **«Che cosa devo fare adesso»** in una frase col disegno. — *Fatto in parte*: oggi ci sono «Passo N di M» e i
  prossimi tre — (RUN1)
- [ ] **«Che cosa ho appena fatto»**: il prodotto letto e l'esito. — *Non iniziato* — (RUN1)
- [ ] **Contatore del giro, errori spiegati con il rimedio, pausa e ripresa.** — *Non iniziato* — (RUN1)
- [ ] **Riepilogo finale** (quanti, quali, anomalie). — *Non iniziato* — (RUN1)
- [ ] **Storia delle esecuzioni** (chi, quando, quanti capi), anche in Cronologia. — *Non iniziato* — (RUN2)
- [ ] **Riprendere un'esecuzione interrotta**: oggi si perde. — *Non iniziato* — (RUN2, ticket 53)

**Flussi nuovi** (ticket 29):

- [ ] **Ricevimento merce dal fornitore**, con «Crea prodotto» per un codice sconosciuto. — *Non iniziato* — (FLU1)
- [ ] **Uscita a un cliente.** — *Non iniziato* — (FLU1)
- [ ] **Trasferimento con quantità** (oggi sposta tutta la giacenza). — *Non iniziato* — (FLU1, AU-V10)
- [ ] **Conta col lettore** (+1 a ogni lettura). — *Non iniziato* — (CON)
- [ ] **Esito dell'Audit salvato** (oggi non resta niente). — *Difetto noto* — (CON, P23)
- [ ] **«Posizioni da verificare»** e scaffali in Conta e Audit. — *Non iniziato* — (CON)
- [ ] **Passi Carico, Scarico, Trasferimento e «Chiedi conferma».** — *Non iniziato* — (FLU2)
- [ ] **Riordino sotto scorta.** — *Non iniziato* — (RIO)
- [ ] **Reso** di un articolo a quantità e di un pezzo unico venduto. — *Non iniziato* — (RES)

**Passi in più** (ticket 40), tutti *Non iniziato* (PASSI+):

- [ ] Chiedi quantità.
- [ ] Scegli cliente o fornitore.
- [ ] Scatta una foto.
- [ ] Stampa etichetta.
- [ ] Scrivi tag NFC.
- [ ] Controlla un campo (va avanti solo se…).
- [ ] Mostra un messaggio.
- [ ] Invia in chat.
- [ ] Apri un documento.
- [ ] Portami lì (Navigatore).

**Automazioni pronte** (ticket 40), tutte *Non iniziato* (PRONTE):

- [ ] Prelievo.
- [ ] Imballo, col suono che sale a ogni conferma.
- [ ] Spedizione.
- [ ] Rientro da visione.
- [ ] Riassortimento della vetrina.
- [ ] Inventario a rotazione.
- [ ] Controllo qualità all'arrivo.

**Altro sulle automazioni**:

- [ ] **«I passi non funzionano più»** (detto dall'utente il 30/11): dopo sono stati corretti solo i lettori. —
  *Stato da verificare* — (richieste 30/11)
- [ ] **Codice sconosciuto inquadrato**: nelle automazioni l'avviso si ripete ogni mezzo secondo-2 secondi
  (corretto solo nello Scanner della Home). — *Difetto noto* — (richieste 30/11)
- [ ] **La fotocamera nelle automazioni non segna «scansionato».** — *Non iniziato* — (ticket 29, P26)
- [ ] **Voci «Prossimamente»**: «Alert prodotti dormienti», «Suggerimenti AI», «Condivisione», «Manutenzione». —
  *Non iniziato*, aspetta una risposta — (VOCI, P30)
- [ ] **Controllo dei vecchi difetti delle automazioni, uno per uno** (prezzo, note, rifiuti contati come fatti,
  cestino, quantità intera…). — *Fatto in parte*: corretti il 23/11 (ESE), manca il controllo voce per voce —
  (ticket 29, V01-V16)
- [ ] **Automazioni mandate a un collega**, con «Aggiungi alle mie» o «Avvia»; chi le può cambiare secondo il ruolo.
  — *Fatto in parte*: l'elenco passa a tutto il team; manca l'invio a una persona — (RIC2, RIC3)
- [ ] **QR di un'automazione letto su un altro telefono.** — *Stato da verificare* — (CT16)
- [ ] **Schema a nodi con condizioni e rami.** — *Non iniziato*, forma da decidere — (NODI)

## 8. Ordini e documenti

Tutto *Non iniziato* (ticket 41):

- [ ] **Ordini**: elenco e nuovo ordine; righe dall'Inventario o dallo Scanner; stati. — (DOC1)
- [ ] **Merce di un ordine segnata come prenotata.** — (DOC1)
- [ ] **Lista di prelievo (picking list)** in PDF. — (DOC2)
- [ ] **Prelievo guidato**, con le righe in ordine di posizione e scaffale; «non trovato» come anomalia; più ordini
  insieme. — (DOC2)
- [ ] **Lista data a un operatore**, divisa tra due, passata a metà. — (DOC2, LAV4)
- [ ] **Lista di imballo (packing list)**: colli, controllo alla lettura, pesi e misure. — (DOC3)
- [ ] **Etichetta del collo e PDF.** — (DOC3)
- [ ] **Documento di spedizione in PDF** (numero, dati e logo del negozio, corriere, firma, condivisione). — (DOC4)
- [ ] **Archivio dei documenti** con filtri, stato, storia, ristampa ed export. — (DOC5)
- [ ] **Ordine al fornitore e documento di ricevimento.** — (DOC6)

## 9. Navigatore del magazzino

L'utente ha detto di farlo più avanti, dopo uno studio attento. Tutto *Non iniziato* (ticket 42).

**Studio prima di cominciare** (NAV0):

- [ ] Che cosa lascia fare Android con il Wi-Fi e con la misura della distanza dai nodi; se il modem la dichiara.
- [ ] Precisione di contapassi e bussola (prova camminando 20 m); se i passi arrivano subito o a gruppi.
- [ ] A quale nodo è collegato il telefono, senza fare una scansione.
- [ ] Come fare il 3D.
- [ ] Trasmettitori Bluetooth e consumo di batteria.
- [ ] Tabella delle differenze tra Android e iPhone.

**Pianta del magazzino** (NAV1):

- [ ] Pianta con zone, scaffali, muri, porte e punti di riferimento.
- [ ] Disegno della pianta col dito (trascina, ruota, misura).
- [ ] Ricalco della pianta da una foto.
- [ ] Una mappa per ogni luogo.
- [ ] Piani dell'edificio, scale e ascensore; ripiani con l'altezza da terra.
- [ ] Griglia fine, corridoi a senso unico, passaggi stretti.
- [ ] Più edifici.

**Percorso** (NAV2):

- [ ] Strada più corta nei corridoi.
- [ ] Linea del percorso e indicazioni a parole.
- [ ] «Dov'è?» dalla Scheda.
- [ ] Percorsi a piedi, col carrello, con la scala.
- [ ] Percorso che evita segnalazioni e colleghi.
- [ ] Tra due luoghi lontani passa a Google Maps.

**Dove sono** (NAV3):

- [ ] Posizione sicura a ogni lettura di un codice o di un tag.
- [ ] Punti di riferimento QR o NFC da stampare o scrivere.
- [ ] Tasto «Dove sono? Scansiona» e ricalcolo.
- [ ] Cerchio di fiducia intorno al punto blu.

**Movimento** (NAV4):

- [ ] Passi e direzione tenuti sui corridoi.
- [ ] Giroscopio oltre alla bussola.
- [ ] Barometro per capire il piano.
- [ ] Unione dei segnali.
- [ ] Taratura del passo.

**Lavoro e persone** (NAV5, NAV6):

- [ ] Giro di prelievo: ordine delle fermate, capi raggruppati, conferma alla lettura, «non trovato», più ordini.
  (NAV5)
- [ ] Posizione e attività dei colleghi, anche da lontano, con un interruttore. (NAV6)
- [ ] Avatar toccabile per scrivere o chiamare. (NAV6)
- [ ] Segnalazioni con foto e scadenza, chiuse da chi passa. (NAV6)

**Altre parti** (NAV7-NAV11):

- [ ] Vista 3D con i ripiani colorati secondo il riempimento. (NAV7)
- [ ] Wi-Fi o Bluetooth come sorgente, da accendere in Hardware. (NAV8)
- [ ] L'app impara dall'uso: taratura per operatore, mappa dei segnali, proposta di correzione della mappa. (NAV9)
- [ ] Fotocamera con le frecce, a pulsante, e ripiano evidenziato. (NAV10)
- [ ] Vista del titolare dal computer, giornata rivista, mappa di calore, consigli su dove mettere la merce. (NAV11)

**Extra del progetto**:

- [ ] Foto di ogni scaffale sulla mappa.
- [ ] Guida a voce e con la vibrazione.
- [ ] «Dove lo metto?».
- [ ] Automazioni che partono entrando in una zona.
- [ ] Sicurezza: pulsante d'aiuto, avviso se un operatore è fermo da troppo.
- [ ] «Portami a…» qualunque cosa.
- [ ] Mappa rilevata camminando.
- [ ] Giro di Audit e Conta sulla mappa; scaffali pieni a colpo d'occhio; ricerca sulla mappa.
- [ ] Batteria: sensori accesi solo col Navigatore aperto, niente GPS.

## 10. Arrivo merce e sistemazione

Tutto *Non iniziato* (ticket 50):

- [ ] **«Come questo»**: prodotto nuovo partendo da uno simile. (ANA1)
- [ ] **Tanti prodotti in serie.** (ANA2)
- [ ] **Prodotti dal documento del fornitore.** (ANA3)
- [ ] **Anagrafica dentro il Ricevimento.** (ANA4)
- [ ] **Giro di sistemazione guidato**: scaffale dove entra davvero, ordine delle fermate, ricalcolo. (SIS1)

## 11. Chat

- [ ] **Messaggio perso**: «SecondaProvaPoco» del 3/12 non è arrivato sul Poco. — *Difetto noto*, da riprodurre —
  (cronologia 3/12) — **3/12**: confermato che manca; causa possibile chiusa (conferma dopo il salvataggio), non riprodotto
- [ ] **Intestazione sbagliata**: dice «da remoto, via internet» anche quando il messaggio passa da un collega che fa
  da ponte. — *Difetto noto* — (rete-resoconto)
- [ ] **Messaggi a un telefono spento**, consegnati quando si riaccende (serve il sì per una tabella su Supabase con
  le sole buste chiuse). — *Non iniziato* — (chat-prima-versione)
- [ ] **Avviso con l'app chiusa del tutto** o tolta dalle recenti. — *Fatto in parte*: pop-up e bolla funzionano
  finché l'app è viva — (CHAT5, NOT4)
- [ ] **Numero dei non letti sull'icona dell'app** (in Home c'è). — *Stato da verificare* — (CHAT5)
- [ ] **Ricerca dentro le conversazioni.** — *Non iniziato* — (CHAT2)
- [ ] **Cancellare o modificare un messaggio.** — *Non iniziato* — (ticket 37)
- [ ] **Foto** dalla fotocamera e dalla galleria. — *Non iniziato* — (CHAT3)
- [ ] **Messaggi vocali** (tieni premuto, ascolto). — *Non iniziato*: c'è solo il permesso del microfono — (CHAT3)
- [ ] **Video**, e **piccolo video registrato** tenendo premuto. — *Non iniziato* — (CHAT3)
- [ ] **File.** — *Non iniziato* — (CHAT3)
- [ ] **Invio a pezzi con ripresa, compressione, miniatura subito.** — *Non iniziato* — (CHAT3)
- [ ] **Visore a tutto schermo e «Salva nel telefono».** — *Non iniziato* — (CHAT3)
- [ ] **«Condividi in chat» dalla Scheda** e più prodotti scelti nell'Inventario. — *Non iniziato* — (CHAT4)
- [ ] **Automazione, posizione, scaffale o documento in chat.** — *Non iniziato* — (CHAT4)
- [ ] **Card vive** che mostrano lo stato di adesso e aprono la Scheda. — *Non iniziato* — (CHAT4)
- [ ] **Richiesta «Trasferisci»** eseguita una volta sola, con chi l'ha chiesta e chi l'ha fatta in Cronologia. —
  *Non iniziato* — (CHAT4, RIC1)
- [ ] **Telefono perso o cambiato**: si perdono i messaggi (servirebbe una copia della chiave). — *Non iniziato* —
  (decisioni 2/12)
- [ ] **Storia del gruppo per chi entra dopo.** — *Non iniziato* — (decisioni 2/12)
- [ ] **Sicurezza in più**: chiavi che cambiano nel tempo, mittente nascosto, buste di misura fissa, canali privati
  per spazio. — *Non iniziato* — (decisioni 2/12, NET2)
- [ ] **Chat sul web**: la chiave sta nella memoria del browser. — *Fatto in parte*: un messaggio dal computer arriva; manca una chiave tenuta al sicuro — (chat-prima-versione)
- [ ] **Telefono che riceve alla riaccensione; centinaia di messaggi; chat durante un invio grosso.** — *Fatto ma mai
  provato sui telefoni* — (chat-prima-versione, rete-resoconto)
- [ ] **Suono dei messaggi ascoltato a orecchio.** — *Fatto ma mai provato sui telefoni* — (cronologia 3/12)
- [ ] **Interfaccia della chat fatta vedere all'utente prima** (era chiesto un prototipo). — *Stato da verificare*:
  la chat è stata costruita subito — (CHAT2)

## 12. Chiamate

Tutto *Non iniziato* (ticket 38). Esistono solo il suono «Chiamata» (si sceglie ma non suona), il permesso del
microfono e una corsia riservata nella rete.

- [ ] **Studio**: libreria, servizio d'appoggio e prezzi, squillo ad app chiusa, batteria, cifratura, finestrella del
  video sopra l'app. (CALL0)
- [ ] **Chiamata audio a due sul Wi-Fi**, dalla chat e dall'avatar. (CALL1)
- [ ] **Video e chiamate da lontano via internet.** (CALL2)
- [ ] **Chiamate di gruppo audio e video.** (CALL3)
- [ ] **Squillo ad app chiusa** a tutto schermo, registro delle chiamate nella conversazione, suoneria. (CALL4)

## 13. Team, operatori e profilo

- [ ] **Avatar dell'operatore in Home** (tocco = profilo), **in Cronologia, nella Scheda e nella Rete.** — *Fatto in
  parte*: c'è solo in Chat e Team — (OP1) — **3/12**: avatar in Home e in Cronologia fatti; mancano Scheda e Rete
- [ ] **Nome chiesto al primo avvio dell'app** (oggi solo aprendo la Chat). — *Fatto in parte*: c'è «Come ti chiami?» nella Chat; manca al primo avvio — (OP1)
- [ ] **Schermata Profilo rifatta** (foto grande, ruolo, telefono, «Le mie attività di oggi»). — *Non iniziato* —
  (OP1)
- [ ] **Foto del profilo salvata come file** e non come testo lungo. — *Non iniziato* — (OP1)
- [ ] **Foto del profilo che non compare** in altri casi (foto grande, dalla fotocamera, dopo «Svuota cache»). —
  *Fatto in parte*: risolto il caso del Poco — (OP1)
- [ ] **Nome e foto di adesso in ogni evento** a partire dall'operatore; nome che resta dopo che è stato tolto. —
  *Non iniziato* — (OP2)
- [ ] **Team e chiave della chat legati all'account cloud** (oggi allo spazio del telefono). — *Non iniziato* —
  (OP2, NET2)
- [ ] **Permessi nel resto dell'app**: automazioni, Azione rapida (Spostato, Carico, Scarico), «Sposta in categoria»,
  schermate aperte da un link. — *Non iniziato* — (ticket 32, OP2)
- [ ] **Più operatori sullo stesso telefono col PIN.** — *Non iniziato*, domanda aperta — (OP2)
- [ ] **«Togli dal team» e cambio di ruolo fatti da un delegato**; ingresso col codice di un Responsabile. — *Fatto ma
  mai provato sui telefoni* — (invito-e-collegamento)
- [ ] **Toccando il ruolo già scelto** compare «Chiesto al telefono del Titolare»; dopo «Togli» chi non è titolare
  non vede conferma. — *Difetto noto* — (invito-e-collegamento)
- [ ] **Primo tocco su «Entra nel team»** aperto da un link che non fa niente. — *Stato da verificare* —
  (invito-e-collegamento)
- [ ] **Telefono del titolare perso**: il team non si recupera (servirebbe un secondo titolare o una copia). — *Non
  iniziato* — (decisioni 2/12)
- [ ] **Codice d'invito corto** (serve una tabella su Supabase e il sì). — *Non iniziato* — (decisioni 2/12)
- [ ] **Opzione per nascondere l'ultimo accesso.** — *Non iniziato* — (decisioni 2/12)
- [ ] **Foto del profilo più grande**, mandata a pezzi. — *Non iniziato* — (decisioni 2/12)

## 14. Compiti

Tutto *Non iniziato* (ticket 53). La proposta (schermata «Compiti» a sé e card in chat) non è ancora approvata.

- [ ] **Schermata «Compiti»**: creare, prendere, finire, allegati, righe in Cronologia. (LAV1)
- [ ] **Compiti tra operatori**: dare a una persona o a un gruppo, «Passa a un collega» con accettazione, riassegnare.
  (LAV2)
- [ ] **Card del compito in chat** e conversazione del compito. (LAV3)
- [ ] **Lavoro lasciato a metà** che diventa un compito e lo riprende un altro. (LAV4)
- [ ] **Vista del titolare**: compiti fermi e scaduti. (LAV5)

## 15. Rete e telefoni

- [ ] **Una riga cancellata entro 10 secondi** da quando è arrivata dal team torna indietro. — *Difetto noto* —
  (NET1)
- [ ] **Codici `LOG-anno-N` uguali** se due telefoni scollegati creano un prodotto insieme. — *Difetto noto* —
  (NET1)
- [ ] **Contatore d'uso delle automazioni** che perde scatti tra telefoni. — *Difetto noto* — (NET1)
- [ ] **S25 e Poco non si ritrovano per 8 minuti** dopo un distacco dal Wi-Fi. — *Difetto noto*, causa non trovata
  — (decisioni 2/12)
- [ ] **Anteprima delle foto in rete**: una foto arrivata dal Wi-Fi si vede solo riaprendo la Scheda. — *Non
  iniziato* — (mappa 6, C2)
- [ ] **Foto sul Wi-Fi a pezzi.** — *Fatto ma mai provato sui telefoni* — (mappa 5)
- [ ] **Strada internet con l'APK nuovo**, raffica di modifiche dal computer, tempi da S25 a Poco. — *Fatto ma mai
  provato sui telefoni* — (mappa 6, L2)
- [ ] **Sotto i 100 ms anche nel caso peggiore** (oggi 92 ms di solito, 114 ms nel peggiore). — *Fatto in parte*: la metà delle volte ci siamo; manca il caso peggiore —
  (mappa 6, V2)
- [ ] **Invio veloce anche per le impostazioni condivise** (posizioni, campi, modelli). — *Fatto in parte*: c'è per
  prodotti e Cronologia — (mappa 6)
- [ ] **Prova con 3 o più telefoni veri** e risposta vera a «quanti operatori». — *Fatto in parte*: c'è il numero
  dei test, manca la prova — (mappa 6, L2)
- [ ] **Più di 60 telefoni collegati**: servono telefoni ponte. — *Fatto ma mai provato sui telefoni* — (mappa 6)
- [ ] **Modem con più nodi Wi-Fi, modem senza internet, rete ospiti che isola i telefoni.** — *Non iniziato* —
  (NET0, NET3)
- [ ] **Pulizia quando un telefono esce per sempre dal team.** — *Non iniziato* — (mappa 5)
- [ ] **Canali privati per ogni spazio su internet** (A non vede B). — *Non iniziato* — (NET2)
- [ ] **Schermata «Persone e telefoni» rifatta**: interruttore Automatico / Solo rete locale / Solo questo telefono,
  che cosa sta facendo ogni persona, prototipo da far vedere. — *Fatto in parte*: ci sono Team, «Rete del team» e
  «Collegarsi anche da fuori» — (NET4)
- [ ] **Prova sul campo**: uno lontano sposta un capo mentre in magazzino lo contano; modalità aereo e ritorno. —
  *Non iniziato* — (CF-T6)
- [ ] **Consumo di batteria del servizio «Raggiungibile».** — *Stato da verificare*: mai misurato — (invito)
- [ ] **Computer nel Wi-Fi del team** (dal browser non si può: servirebbe un'app per computer). — *Non iniziato*,
  limite — (decisioni 2/12)
- [ ] **Piano gratuito di Supabase** (2 milioni di messaggi al mese) o piano a pagamento. — *Non iniziato*: scelta
  da fare — (mappa 6)
- [ ] **Con la prossima versione di Android** il permesso «Rete locale» andrà dichiarato e chiesto. — *Non iniziato*
  — (cronologia 3/12)
- [ ] **Ultimo freno che tiene la rete nel piano gratuito**: non è chiaro se è già nell'app installata sui telefoni. —
  *Stato da verificare* — (rete-resoconto)

## 16. Accesso, cloud e primo avvio

- [ ] **Primo avvio di un telefono nuovo**: «Accedi con Google», «Registrati con Google» o «Entra con l'invito». —
  *Non iniziato* — (ACC3, ticket 35)
- [ ] **Accesso con Google e cloud dello spazio su due telefoni.** — *Fatto ma mai provato sui telefoni* (solo
  sull'S25) — (ticket 20, 36, CF-T8)
- [ ] **La schermata Accesso dice ancora «Spento per ora»**, anche se il cloud si accende. — *Difetto noto* — (ticket
  36)
- [ ] **Dati del telefono al primo accesso**: si uniscono o si chiede? Posizioni, categorie, campi, moduli e
  automazioni non vanno nel cloud. — *Stato da verificare* — (ticket 20, L2)
- [ ] **Errori di Google mostrati in chiaro e permessi di Google ridotti** (chiede ancora Fogli). — *Fatto in parte*: c'è l'accesso facoltativo; mancano gli errori spiegati e i permessi ridotti
  — (ACC2)
- [ ] **Prova che un'azienda non vede i dati di un'altra** (ricerche, export, foto, backup). — *Non iniziato* —
  (piano, fase 1)
- [ ] **Possibile rifiuto dei permessi nell'unione dell'inventario sul cloud.** — *Stato da verificare* — (ticket 20,
  36)
- [ ] **Configurazione di Google su Supabase** (passo dell'utente). — *Stato da verificare*: l'accesso sull'S25 fa
  pensare che sia fatta — (L1)
- [ ] **Riordino del cloud Supabase**: copia della sua struttura nel progetto, tre avvisi di sicurezza da sistemare,
  tabelle vecchie e mai usate da togliere. — *Non iniziato* — (L0)
- [ ] **App da pubblicare firmata con la «firma» di prova** invece che con una firma vera del negozio. — *Difetto
  noto* — (L0)
- [ ] **Il piano gratuito di Supabase va in pausa** dopo una settimana senza uso. — *Difetto noto*, limite — (L0)
- [ ] **Autore delle modifiche dichiarato, non verificato.** — *Non iniziato* — (ACC3)
- [ ] **Scritta «serve il cloud (in arrivo)»** nei link delle foto, anche se il cloud c'è. — *Stato da verificare* —
  (Impostazioni)
- [ ] **Svuotare i dati di uno spazio.** — *Fatto in parte*: uscendo dal team i dati escono — (PASSAGGIO)

## 17. Cronologia

- [x] **Il nome di chi ha fatto la cosa non si vede**: riprodurre sul telefono e correggere. — *Difetto noto*: il
  nome è nel codice, l'utente non lo vede — (CRO1, ticket 39) — **3/12 fatto**: mancava nella Cronologia della Scheda (la lista lo mostrava)
- [ ] **Avatar e nome in ogni riga**; nessun evento senza autore; eventi vecchi con «autore non registrato». — *Non
  iniziato* — (CRO1)
- [x] **Autore anche nella cronologia della Scheda e nel PDF.** — *Non iniziato* — (CRO1) — **3/12 fatto** (Scheda e PDF)
- [ ] **Nome della categoria e della posizione** invece del codice interno. — *Non iniziato* — (ticket 33)
- [ ] **Filtri** per operatore, prodotto, posizione e date; filtri per eliminati, ripristinati, scansionati. — *Non
  iniziato* — (CRO2)
- [ ] **Ricerca e riepilogo in testa** («Oggi: 12 spostamenti…»). — *Non iniziato* — (CRO2)
- [ ] **Tracce nuove**: automazioni, documenti, operatori aggiunti o tolti, import ed export, impostazioni,
  eliminazione definitiva. — *Non iniziato* — (CRO2)
- [ ] **Export in CSV e PDF**, anche per operatore; colonna dell'operatore nel CSV dei movimenti; chi può esportare
  secondo il ruolo. — *Non iniziato* — (CRO3)

## 18. Notifiche, suoni e permessi

- [ ] **Elenco «Avvisi» dentro l'app** e avvisi che restano dopo il riavvio del telefono. — *Fatto in parte*: ci sono
  pop-up dei messaggi e batteria bassa — (NOT1)
- [ ] **Promemoria della data di un campo.** — *Non iniziato* — (NOT2)
- [ ] **Riepilogo del mattino.** — *Non iniziato* — (NOT3)
- [ ] **Studio del servizio di notifiche esterno** (avvisi ad app chiusa). — *Non iniziato* — (NOT4)
- [ ] **Su MIUI ogni aggiornamento dell'app** rimette «Mostra sopra le altre app» su «ignora». — *Difetto noto*,
  limite di Xiaomi — (cronologia 3/12)
- [ ] **Sul Poco «Batteria» apre prima una scelta tra due pagine.** — *Difetto noto* — (cronologia 3/12)
- [ ] **Avvio automatico mai provato** su Huawei, Oppo, Vivo. — *Fatto ma mai provato sui telefoni* — (cronologia
  3/12)
- [ ] **Su MIUI, messaggi con l'app tolta dalle recenti.** — *Stato da verificare* — (cronologia 3/12)
- [ ] **Suoni**: uscita «Media», suoneria Samsung dal selettore, file audio. — *Fatto ma mai provato sui telefoni* —
  (suoni-e-notifiche)

## 19. Clienti e vendita

Tutto *Non iniziato* (ticket 45):

- [ ] **Scheda cliente**: acquisti, capi in visione e prenotati, misure, note, «Scrivi» e «Chiama». (CLI1)
- [ ] **Prenotato e in visione**, con scadenza e avviso. (CLI2)
- [ ] **Storia dei prezzi, saldi, prezzo minimo.** (CLI3)
- [ ] **Catalogo da condividere** (PDF o pagina). (CLI4)
- [ ] **Manutenzione dei capi** con promemoria. (CLI5)

## 20. Cruscotto del titolare e registro dell'uso

- [ ] **Valore del magazzino** (acquisto e vendita, per categoria e posizione). — *Non iniziato* — (CRU1)
- [ ] **Venduto, scontrino medio, margine** (e quanti capi non hanno il prezzo d'acquisto). — *Non iniziato* —
  (CRU1)
- [ ] **Merce ferma, sotto scorta, scaffali pieni.** — *Non iniziato* — (CRU1)
- [ ] **Confronto col periodo prima, più venduti, chi ha venduto; numeri toccabili, «Esporta PDF».** — *Non
  iniziato* — (CRU1)
- [ ] **Registro di errori, schermate e tocchi sul telefono**, con «Condividi il registro» in Impostazioni ›
  Diagnostica. — *Non iniziato* — (LOG1)
- [ ] **Registro mandato al cloud** col consenso. — *Non iniziato* — (LOG2)
- [ ] **Riepilogo leggibile e «Qui c'è un problema».** — *Non iniziato* — (LOG3)

## 21. Lavoro veloce

Tutto *Non iniziato* (ticket 47):

- [ ] **Lettura in serie** con contatore e «Togli l'ultimo». (VEL1)
- [ ] **«Annulla» l'ultima azione.** (VEL2)
- [ ] **Modalità guanti / una mano.** (VEL3)
- [ ] **Stampa su etichettatrice Bluetooth.** (VEL4)

## 22. Hardware in più e capi di alta gamma

Tutto *Non iniziato* (ticket 51):

- [ ] **Schermata Hardware a pezzi**, con lettore di codici esterno provato. (HW1)
- [ ] **Tag NFC sicuri** (non copiabili). (HW2)
- [ ] **Tag Bluetooth sui capi.** (HW3)

## 23. IA

Tutto *Non iniziato* (ticket 48):

- [ ] **Studio**: servizio e costi. (IA0)
- [ ] **Compilazione del prodotto dalla foto.** (IA1)
- [ ] **Ricerca per foto.** (IA2)

## 24. Shop online

Tutto *Non iniziato* (ticket 49):

- [ ] **Studio della piattaforma.** (SHOP0)
- [ ] **Abbinamento dei codici tra app e shop.** (SHOP1)
- [ ] **Prodotti dall'app allo shop.** (SHOP2)
- [ ] **Ordini dallo shop all'app.** (SHOP3)

## 25. iPhone

- [ ] **Versione iPhone**: costruzione, parti scritte solo per Android da rifare (suoni, avvisi, bolla, servizio
  «Raggiungibile»), caratteri dell'app, prove su un iPhone vero. — *Non iniziato*: dopo Android, scelta dell'utente —
  (IOS1)

## 26. Interfaccia

- [ ] **Impostazioni in 6 gruppi**, righe ordinate in card. — *Non iniziato* — (UX1-1)
- [ ] **Home con «Da controllare».** — *Fatto in parte*: card tolte e Scanner in Home — (UX1-2)
- [ ] **Automazioni e Azione rapida riordinate.** — *Stato da verificare* — (UX1-3)
- [ ] **Posizioni con l'elenco prima e il modulo in una finestra dal basso; via «ID: …»** da Categorie e Posizioni. —
  *Fatto in parte*: Categorie sì — (UX1-4)
- [ ] **Scanner con testi e pulsanti in basso.** — *Stato da verificare*: lo Scanner è stato rifatto il 30/11 —
  (UX1-5)
- [ ] **Cronologia con una riga di filtri e «Periodo».** — *Non iniziato* — (UX1-6)
- [ ] **Scheda**: le finestre del codice, del carico e dell'NFC non usano ancora la finestra comune. — *Fatto in
  parte* — (UX1-7)
- [ ] **Parole dell'app** (titoli in inglese, nomi tecnici) e **messaggio breve con «Annulla».** — *Non iniziato* —
  (UX1-8)
- [ ] **Pezzi comuni mancanti**: righe di elenco, «vuoto» spiegato, avvisi brevi. — *Non iniziato* — (ticket 34)
- [ ] **«Stampa le etichette» nella barra in basso.** — *Non iniziato* — (decisioni)
- [ ] **Piccoli difetti della finestra dal basso** (scatto all'apertura, Indietro dopo una ricarica, conferma prima di
  chiudere). — *Difetto noto* — (UX1-0)
- [ ] **Conta sul web**: ricaricare la pagina perde le quantità senza chiedere. — *Difetto noto* — (IND)
- [ ] **Messaggio d'errore del database al primo avvio sul web.** — *Stato da verificare* — (decisioni 22/11)
- [ ] **I 5 stili sul telefono** (vetro, caratteri, ombre, barra di stato, cambio di stile). — *Fatto ma mai provato
  sui telefoni* — (ui-ux, ticket 05)
- [ ] **Colori mancanti nel tema** (testo sopra i rossi, pulsanti spenti, angoli delle finestre). — *Stato da
  verificare* — (PASSAGGIO_UI_UX)
- [ ] **Animazioni piccole** (pressione dei riquadri, passaggio tra schede). — *Non iniziato*, da definire — (ui-ux)
- [ ] **Peso dei caratteri nell'app Android.** — *Stato da verificare* — (ui-ux)
- [ ] **Icone nuove da rivalutare** con la prossima versione di Expo. — *Non iniziato* — (ui-ux ticket 04)
- [ ] **«Icone sparite»** segnalate dall'utente il 23/11: mai riprodotte. — *Stato da verificare* — (richieste 23/11,
  punto 10)
- [ ] **Pagina «Lavori Syncro Flow»** che dice, per ogni funzione fatta, dove si vede nell'app (l'utente diceva di non
  vedere nulla). — *Stato da verificare* — (richieste 24/11 b)

## 27. Prove sui telefoni e collaudo

Nella tabella di `collaudo-finale.md` tutte le prove sul telefono risultano ancora «non provato». Alcune sono state
fatte in altre sessioni e scritte nei resoconti (foto del profilo, Scanner, Layout Builder, chat e team).

- [ ] **Tasto Indietro di sistema** (Categorie, Conta, finestre), link ad app chiusa, icone senza internet. — *Fatto
  ma mai provato sui telefoni* — (CF-T1)
- [ ] **Scanner e NFC completi.** — *Fatto in parte*: lettura di QR, EAN, Code 128 e tag provata; mancano lettore a pistola,
  «Collega un tag», scaffale col tag — (CF-T2, CF-T3)
- [ ] **Stampa e condivisione.** — *Fatto ma mai provato sui telefoni* — (CF-T4)
- [ ] **Foto dopo «Svuota cache».** — *Fatto in parte*: Galleria e Fotocamera provate; manca «Svuota cache» — (CF-T5)
- [ ] **Rete completa** (chat sotto carico, foto sul Wi-Fi, terzo telefono, richiesta accettata). — *Fatto in parte*: chat,
  team e inventario provati su due telefoni e computer; manca il resto — (CF-T6)
- [ ] **Excel e Fogli.** — *Fatto ma mai provato sui telefoni* — (CF-T7)
- [ ] **Accesso su due telefoni.** — *Fatto ma mai provato sui telefoni* — (CF-T8)
- [ ] **Campi col dito** (ruota, tendina, tastiera). — *Fatto in parte*: Layout Builder provato — (CF-T9)
- [ ] **Consegne dei campi 1g e 1h**: modello «Camicia», avviso oltre il limite, prodotto salvato col suo modulo,
  Modifica con un altro modello attivo. — *Fatto ma mai provato sui telefoni* — (richieste 30/11)
- [ ] **Prove automatiche sul web mai scritte**: CF-A1, B2, B4, C2, E5, F1-F6, F8, H1-H3, Z; foglio dei 5 stili del
  collaudo. — *Non iniziato* — (collaudo-finale)
- [ ] **Tabella del collaudo aggiornata** con gli esiti già noti. — *Non iniziato* — (collaudo-finale)

## 28. Pulizia e sicurezza

- [ ] **Codice vecchio da togliere**: vecchio centro di rete e schermata «Rete del negozio» (raggiungibile da un
  indirizzo), vecchia card dei prodotti della chat, segnaposto dei ruoli, `app/`, `template/` e altri file morti. —
  *Stato da verificare* — (ticket 32, 36, D20)
- [ ] **Dati di prova rimasti nei dati veri**: note su LOG-2026-004, nota «ABCDEF» su PROVA-RETE-1, messaggi di prova
  tra Sara, Mario e il computer. — *Non iniziato* — (rete-resoconto, invito)

## 29. Ancora da definire

Idee scritte nei piani, mai decise. Stato: *Non iniziato*.

- [ ] Che cosa fare quando due persone cambiano la stessa cosa, oltre la regola «vince l'ultimo per campo».
- [ ] Più negozi o magazzini dello stesso titolare: uno spazio solo o uno per ciascuno.
- [ ] Operatore esterno con accesso limitato (corriere, cliente che vede solo il catalogo).
- [ ] Lotti, numeri di serie e scadenze.
- [ ] Prezzi per unità e valore di magazzino (costo medio o ultimo).
- [ ] Posizioni una dentro l'altra (magazzino › corsia › scaffale).
- [ ] Registrazione delle chiamate e condivisione dello schermo.
- [ ] Che cosa deve funzionare anche dal computer (cruscotto, mappa, chat).

Fuori da questo elenco: `syncro_flow_flutter/`, che è un prodotto separato.

---

## Domande ancora aperte per l'utente

**Dati e funzioni**

1. I campi devono cambiare da soli secondo la **categoria**, o basta il «Modello» scelto a mano? (ticket 25)
2. **Import**: i prodotti già presenti si aggiornano o si saltano? Le immagini dei link si scaricano? Puoi mandare un
   tuo CSV vero per le prove? (ticket 26, 52)
3. **Codici EAN**: ufficiali GS1 o interni? (richieste 27/11)
4. **Stampante** delle etichette: quale, e con che misure? (ticket 22)
5. **Voci «Prossimamente»** (prodotti dormienti, Suggerimenti AI, Condivisione): tenerle, toglierle o farle? (VOCI)
6. **Automazioni nuove**: in che ordine? Nel trasferimento si propone «tutto» o si chiede sempre la quantità? (ticket
   29)
7. Uno spazio nuovo deve partire con la categoria **«Pellicce»** già creata? (ticket 33)
8. **Modelli** del modulo esportati come file: sì o no? (ticket 31)
9. **Scaffali**: la barra appendiabiti in grucce va bene? Conta, Audit e import devono solo avvisare quando lo
   scaffale è pieno? Che cosa succede ai prodotti nel cestino di uno scaffale? (ticket 13-15)
10. **NFC**: vanno bene le quattro scelte prese (silenziatore con Wallet, scrittura in un tocco, pausa, minuto contato
    sui tag accettati)? (N0)

**Chat, team e rete**

11. **Compiti**: va bene una schermata «Compiti» a sé con la card in chat? Chi può dare un compito? Un compito passato
    va accettato? (ticket 53)
12. Il **titolare** deve poter leggere tutte le chat di lavoro o solo quelle dove è dentro? (ticket 37)
13. Chi può **creare un gruppo**: tutti o solo titolare e responsabile? (ticket 37)
14. Messaggi a **telefono spento**: sì a una tabella su Supabase con le sole buste chiuse? (chat-prima-versione)
15. **Telefono perso**: serve una copia della chiave o un secondo titolare? (decisioni 2/12)
16. Messaggi **cancellabili o modificabili**? Per quanto tempo si tengono foto e video? (ticket 37)
17. **Chiamate**: servizio d'appoggio e costo, quante persone al massimo, subito o dopo? (ticket 38)
18. **Permesso «fuori dal negozio»**: vanno bene i due modi («No / Per oggi / Sempre» dato prima, o chiesto al
    momento)? (decisioni 2/12)
19. Più operatori sullo **stesso telefono** col PIN? (ticket 35)
20. **Supabase**: resta il piano gratuito o si passa a quello a pagamento? Il progetto di oggi è quello definitivo?
    (mappa 6, L0)
21. **Lettura dei QR dalle foto** tramite un servizio esterno: va bene o solo sul telefono? (decisioni 24/11)
22. Il servizio **«Raggiungibile»** (telefono sempre raggiungibile a schermo spento, consuma più batteria) deve partire
    acceso? (decisioni 2/12)

**Backup e suoni**

23. **Backup**: su Supabase, su Drive o tutti e due? La cartella sul telefono è solo una copia o il posto principale?
    Backup solo col Wi-Fi o anche con i dati mobili? Per quanto tempo si tengono? (piano, domande 2-3)
24. **Notifiche**: quali eventi vuoi, oltre a batteria bassa e chat? Il suono d'errore resta a 3000 Hz o più basso?
    (suoni-e-notifiche, decisioni aperte 2-3)

**Altri blocchi** (domande scritte in fondo ai ticket, da fare quando tocca a loro)

25. **Ordini**: da dove arrivano, che dati sui documenti, serve il DDT, quali corrieri? (ticket 41)
26. **Navigatore**: misure e piani del magazzino, planimetria, adesivi QR o NFC nelle corsie, colleghi sempre visibili?
    (ticket 42)
27. **Cronologia**: gli operatori vedono tutto o solo il proprio? (ticket 39)
28. **Registro dell'uso**: solo sul telefono o anche sul cloud, per quanti giorni? (ticket 43)
29. **Riepilogo del mattino**: a che ora e con che cosa? (ticket 44)
30. **Clienti**: sotto il prezzo minimo avviso o blocco? Catalogo in PDF o pagina? (ticket 45)
31. **Cruscotto**: quali numeri guardi ogni giorno, chi altro lo vede? (ticket 46)
32. **«Annulla»**: per quanti secondi, e chi annulla le azioni degli altri? (ticket 47)
33. **IA**: quale servizio e quanta spesa; va bene che le foto escano dal telefono? (ticket 48)
34. **Shop**: c'è già, su quale piattaforma, chi decide il prezzo online? (ticket 49)
35. **Arrivo merce**: quanti capi per volta, con quale documento? (ticket 50)
36. **Tag sicuri**: per la vendita o solo per uso interno? (ticket 51)

**Decisioni prese al posto dell'utente.** In `DECISIONI_DA_RIVEDERE.md` ci sono 322 scelte (dal 22/11 al 2/12),
nessuna ancora rivista. Mancano quelle del 26/11-1/12 e del 3/12 (accesso Google, Layout Builder, suoni, bolla,
permessi). Le domande 7, 9, 10, 12-15, 18, 20, 21 e 22 qui sopra sono le più importanti.

---

## Già fatto (in breve)

- **Magazzino**: pezzi unici e articoli a quantità, movimenti, conta, scorta minima, fornitori e clienti, report CSV
  (ticket 01, 02, 03, 05, 06, 07, 08 e 09, il 22/11).
- **Categorie e cartelle**: categorie semplici, «Tipo di pelle» solo come campo (ticket 04, 19, 21, 33).
- **Scaffali**: anagrafica, giacenza, capienza, avviso e blocco con proposta (ticket 13-15).
- **Codici ed etichette**: lettore unico, etichette locali in PDF, NFC «senza codici» (ticket 16-18, 22: parti COD,
  ETI, N1).
- **Campi**: editor in tre domande, Layout Builder con anteprima, grandezze e trascinamento, modelli modificabili,
  Modifica e Scheda col modulo salvato, campo codice QR (ticket 23-24, 30/11).
- **Foto**: galleria con più foto, WebP, foto online, «Link foto» nel CSV (ticket 11, 12, 27 in parte).
- **CSV**: export leggibile e con le foto in ZIP; schermata d'import (che però non funziona per l'utente).
- **Tasto Indietro** ovunque (ticket 28).
- **Interfaccia**: 5 stili in Impostazioni, icone nuove, finestra dal basso comune (ui-ux L0-L9, UX1-0).
- **Accesso**: profilo e ruoli, «Accedi con Google» facoltativo, backup giornaliero su Drive (ticket 20, 32 in parte).
- **Chat**: testo cifrato tra chi scrive e chi legge, gruppi, spunte, Chat in Home, pop-up con la foto, bolla tonda
  con più chat (ticket 30 e 37: CHAT2 e parte di CHAT5).
- **Team**: invito col QR, codice o link, ruoli e permessi del titolare, «fuori dal negozio», foto del profilo, in
  linea e ultimo accesso (ticket 35-36 in parte).
- **Rete del team**: inventario, Cronologia e impostazioni su tutti i telefoni via Wi-Fi, internet o un collega
  ponte; ingresso automatico; schermata «Rete del team» con grafico (ticket 10 e 36: NET1, mappe 5 e 6).
- **Suoni**: libreria per evento, beep forti, suoni della chat e batteria bassa.
- **Permessi**: schermata «Permessi e autorizzazioni» per tutti i telefoni Android.
