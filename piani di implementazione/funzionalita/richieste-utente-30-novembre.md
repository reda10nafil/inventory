# Richieste dell'utente del 30 novembre 2026 (campi e Layout Builder, dopo la prova dell'APK 0eec5b1)

Riassunto fedele del messaggio. Seguito dei punti A e B di `richieste-utente-27-novembre.md`.

## Editor del campo

- Ordine voluto: **nome**, **tipo di componente** (scroll, picker, menu a tendina, bottone…), poi **Aggiungi**.
  Oggi «i componenti alcune volte si scambiano di posto»: ciò che è in basso va in alto e viceversa, ed è confusionario.
  → Ordine fisso per ogni tipo: Nome → Che cos'è → Controllo → Funzioni → Anteprima.
- I controlli (scroll, picker, tendina…) devono avere un **riferimento visivo chiaro**: si capisce subito che è uno
  scroll, una tendina, ecc.
- **Più componenti**, portati su quasi tutti i tipi di campo; altri tipi devono avere **funzioni**.
- Segnaposto sbagliati: nel campo Foto il nome propone «Taglia pantalone, PDF manuale». Verificare quello che si scrive.
- **Sì/No**: non si capisce a che cosa serve (spiegarlo).
- **QR code**: non si capisce dove si crea → tipo a sé nell'elenco.
- **Colori**: un campo dove scegliere il colore come riferimento visivo e dargli un nome; anche **sfumatura** con uno o
  più colori.

## Funzioni («intelligenza») dei campi

- **Foto**: l'anteprima non funziona; poter scegliere anche se è un **documento**.
- **Documento**: caricarlo e, nella **Scheda prodotto**, toccando il documento vederne l'anteprima (es. la fattura).
- **Data**: trigger, per esempio far **suonare il telefono** a una data e un orario.
- **Prezzi e numeri/misure**: calcoli per il lavoro, es. **margine, profitto**, più e meno.

## Layout Builder (oggi «Modulo»)

- Troppo complicato: per cambiare qualcosa bisogna scendere in fondo alla pagina e poi risalire per vedere il risultato.
- Vuole: **toccare il campo** nell'anteprima e decidere subito la **grandezza**; **tenere premuto e trascinare** sopra o
  sotto; **aggiungere subito una sezione**, decidere dove metterla, nominarla; campi piccoli **uno accanto all'altro**
  nella stessa sezione; vedere intanto il risultato.

## Consegne decise (30/11)

1. Layout Builder: anteprima con tocco (barra in basso) e trascinamento, sezioni subito.
2. Editor: ordine fisso, controlli con disegno, Codice, Colore e Calcolo nell'elenco dei tipi, segnaposto per tipo.
3. Funzioni: foto e documenti con anteprima nella Scheda, promemoria della data, calcoli, colori a sfumatura.

## Stato al 30/11 (sessione campi-layout)

- **Consegna 1 fatta** (branch `claude/campi-layout-04259a`, e3a0982; APK in `Desktop\APK\SyncroFlow-layout-builder-30nov.apk`):
  scheda «Layout Builder» come anteprima (`components/LayoutCanvas.tsx`); tocco = barra fissa sopra Salva (1/3, 1/2,
  Intera, Sezione sopra, Icona, Nascondi); tenere premuto e trascinare con react-native-gesture-handler (Pan dopo
  280 ms; la pagina è lo ScrollView di gesture-handler dentro `GestureHandlerRootView`); la sezione si porta dietro i
  campi (`moveItem`, test `layoutDrag.test.ts`). Provato sul telefono: SKU trascinato sotto Posizione, poi Annulla.
- **Consegna 1b fatta** (b754d10, stesso APK sul Desktop): Foto e Note tecniche con 1/3, 1/2, Intera; **modelli del
  modulo nel Layout Builder** (`utils/formModelStore.ts`, `hooks/useFormModels.ts`, `components/ModelPickerSheet.tsx`):
  un modello è un modulo intero; si sceglie (diventa il modulo di Aggiungi), si crea (vuoto o copia), si rinomina, si
  elimina; i modelli di settore (Pellicce, Borse, Abbigliamento, Elettronica) creano i campi che mancano e diventano
  un modello invece di aggiungere campi in fondo; stessa lista nel pulsante Modello di Aggiungi; tolto «Modelli di
  settore» da Impostazioni; «Salva» scrive nel modello attivo. Provato sul telefono: Borse e ritorno a Pellicce.
  «Sezione» era già scritto giusto (la richiesta diceva «sessione» per la dettatura).
- **Consegna 1c fatta** (ada688e, stesso APK sul Desktop), richieste del 31/11: «Nuovo modello › Vuoto» con solo
  Posizione; tutti i modelli (anche quello in uso e i modelli di settore pronti) si rinominano e si eliminano; Layout
  Builder con «Togli dal modulo» (al posto di «Nascondi»), «Seleziona» per toglierne più insieme, «+ Campo › Crea un
  campo nuovo» (apre l'editor, chiuso torna al Layout Builder); il blocco Magazzino di Aggiungi (quantità, unità di
  misura, scorta minima, scaffale) è la voce «stock» del modulo (nei moduli salvati prima entra dopo l'ultima voce
  Base, una volta). Provato sul telefono: Crea un campo nuovo e ritorno; Magazzino dentro il modulo «Camicia».
- **Consegna 1d fatta** (141915e, APK sul Desktop): ogni voce ha la grandezza scelta, anche Tipo di pelle, Posizione e
  Categoria (in colonna una casella che apre il controllo in una scheda dal basso); misura **2/3** in più (FieldSize
  `large`); **Scaffale** voce a sé del modulo (`shelf`, nei moduli di prima subito dopo il Magazzino). Provato sul
  telefono: Posizione a 1/3 accanto a Categoria a 1/2 nell'Anteprima, poi Annulla.
- **Consegna 1e fatta** (d8e9bd0, APK sul Desktop): in colonna Tipo di pelle, Posizione, Categoria e Scaffale restano
  a scorrimento (dentro la colonna, `bleed` 0), il controllo non cambia; Scaffale campo Base in Campi (matita =
  Impostazioni › Scaffali) e nel modulo accanto a Posizione e Categoria (chiave `shelf@2`: una versione di prima lo
  segnava proposto senza metterlo); «Obbligatorio» nella barra del Layout Builder (`required` della voce, controllato
  in Aggiungi anche per le voci Base). Provato sul telefono: Scaffale 1/2 accanto a Categoria, barra con Obbligatorio.
- **Consegna 1f fatta** (e7a2e59, APK sul Desktop): lo Scaffale si vede sempre in Aggiungi; senza posizione «Scegli prima
  la posizione», con scaffali riservati ad altre categorie lo dice (es. «Rex» di Magazzino è per Pellicce), senza
  scaffali porta a crearli. Provato sul telefono: Campi › Scelta ha Scaffale; Aggiungi › Magazzino + Pellicce mostra
  «Nessuno · Rex · Pellicce» a scorrimento.
- **Consegna 1g fatta** (0ab7b12, APK sul Desktop), richieste del 31/11 sera: Posizione, Categoria, Scaffale e Tipo di
  pelle sempre insieme (un modello che non li ha tutti, es. «Camicia», riceve i mancanti accanto, della grandezza che
  completa la riga: `group@3`); avviso di capienza sotto lo Scaffale anche oltre il limite («Non entra in Rex: …» con
  «Usa …» se c'è un altro scaffale), pillole col riempimento («Rex · Pellicce · 20%», «pieno»); blocco Magazzino
  (quantità, unità) tolto dai moduli (`stock-off@4`), si rimette con «+ Campo». Provato sul telefono: Aggiungi
  (Pellicce) con i 4 campi e senza Magazzino; Rex al 20%; «Magazzino (quantità e unità)» in «+ Campo». Non provati sul
  telefono (l'utente lo stava usando): modello «Camicia» e l'avviso oltre il limite (coperti dai test).
- **Da fare (automazioni, punto C)**: se lo scaffale è pieno, l'automazione assegna da sola un altro scaffale.
- **Da fare, consegna 2 (editor, `FieldsScreen`)**: ordine fisso Nome → Che cos'è → Controllo → Funzioni → Anteprima,
  niente che si sposta; elenco dei tipi con Codice (text_short + input 'code', già fatto il controllo), Colore e Calcolo
  come voci a sé, senza allargare `CustomField['type']`; catalogo puro con test (crea → riapri = stesso tipo e
  controllo); carte dei controlli con disegnino; segnaposto e descrizione per tipo (Foto, Sì/No); più controlli: numero
  e prezzo (scrivo, contatore, rotella, cursore: `inputMode` oggi dà 'write' ai prezzi, cambiare anche `defaultOf`),
  Sì/No (due pulsanti, interruttore, spunta).
- **Da fare, consegna 3 (funzioni)**: Foto (riprodurre prima: l'anteprima dell'editor apre il selettore dentro un
  Modal), Foto e documenti insieme; Documento copiato nella memoria dell'app (oggi resta l'URI della cache) e anteprima
  nella Scheda (immagine; PDF da provare sul telefono); Colore con `colors: string[]` (controllare `fieldOptions`,
  `normalizeField`, `appendOption`, `onStyle` che oggi perdono le chiavi in più); Calcolo con `calcValue` puro e test,
  calcolato nel contesto del modulo; Data con promemoria (expo-notifications non è usato da nessuna parte: provare
  permesso, canale e consegna ad app chiusa; programmare al salvataggio con id prodotto + campo); Codice: `newCode` con
  i codici già usati e disegno anche nella Scheda.

## Richieste del 31/11, dopo la prova di un prodotto creato (da fare, nella prossima sessione)

Parole dell'utente riassunte. Il prodotto di prova è l'ultimo creato (Home › prodotti recenti).

1. **Scheda prodotto**: Categoria, Tipo di pelle e Scaffale sono solo scritte piccole, difficili da vedere. Li vuole
   **come il campo «Posizione attuale: Magazzino»** (riquadro con la cornice colorata), per leggerli a colpo d'occhio.
   Lo Scaffale oggi è troppo grosso.
2. **«Giacenza media / pezzo unico»** compare nella Scheda tra quei campi senza che l'abbia scelto; toccandolo apre una
   scheda piena di campi che non capisce. **Da togliere** dalla Scheda (pezzo unico).
3. **Modifica = il modulo con cui il prodotto è stato salvato**: in Modifica deve comparire il modulo (modello e
   Layout Builder) del momento del salvataggio, anche i campi lasciati vuoti, qualunque modello sia scelto ora in
   Aggiungi. Oggi con un altro modello scelto in Aggiungi non lo mostra e «dà errore». Idea: salvare col prodotto il
   modulo (o l'id del modello e una copia dei suoi campi) e usarlo in Modifica (`editLayout`), senza perdere i
   prodotti di prima (che non l'hanno: modello Borse riconosciuto da `modelLayout`, altrimenti modulo attuale).
4. **Foto**: in Aggiungi e in Modifica non si riescono ad aggiungere immagini (Galleria e Fotocamera non rispondono).
   In Aggiungi compare una **schermata vecchia** non configurata: la vuole **uguale a quella di Modifica** (campo
   Galleria, campo Fotocamera, «Foto principale» per scegliere quale foto è la principale). Riprodurre sul telefono
   prima di correggere (forse il selettore aperto da dentro la galleria o il `renderImages(size)` di Aggiungi).

**Consegna 1h** (branch `claude/scheda-modifica-foto`, da 9aedfab; commit 174d7e2):
1. Scheda: sotto la Posizione, riquadri con la cornice colorata per Categoria (blu), Tipo di pelle (colore del tipo, se
   no arancio) e Scaffale (colore della posizione) con la barra del riempimento; due per riga, l'ultimo da solo a riga
   intera. Tolte le scritte piccole sotto lo SKU e la riga «Scaffale …» nel riquadro Posizione. Il grande «Spazio sullo
   scaffale» resta solo per gli articoli a quantità.
2. Scheda: la sezione Giacenza («Pezzo unico · 1 pz» + Movimenta, che apriva la scheda dei movimenti) c'è solo per gli
   articoli a quantità. Un pezzo unico si movimenta ancora dallo Scanner.
3. Aggiungi salva col prodotto `form` (id e nome del modello, voci visibili in forma leggera); Modifica disegna quello
   (`utils/productForm.ts`, test in `__tests__/productForm.test.ts`) e controlla gli obbligatori su quello, non sul
   modello attivo (prima un obbligatorio del modello attivo bloccava il salvataggio: probabile «errore»). Prodotti di
   prima: il modello (dell'utente o Borse del 27/11) con più campi personalizzati del prodotto, poi «Pellicce», poi il
   modulo attuale; le voci Base con un valore e la Posizione ci sono sempre. Lo Scaffale va al suo posto se il modulo
   ha la voce, altrimenti sotto.
4. Foto: `components/PhotoField.tsx` è la parte foto di Aggiungi e Modifica (Galleria, Fotocamera, Foto principale);
   in Aggiungi via «Importa» con l'avviso a 4 pulsanti (Android ne mostra 3). Ogni errore del selettore ora si dice con
   un avviso.

Prove sul telefono (APK 174d7e2, in `Desktop\APK\SyncroFlow-scheda-modifica-foto-30nov.apk`), nessun dato salvato:
- Prima dell'installazione, con l'APK vecchio, in Modifica il tocco su Galleria chiamava il selettore (nel log
  l'avviso di `MediaTypeOptions`), ma non partiva nessuna Activity e non compariva nessun errore. Causa esatta non
  isolata: probabilmente l'opzione vecchia `mediaTypes: 'Images'`, con l'errore perso (promessa rifiutata senza
  avviso). Ora `PhotoField` passa `['images']` e dice gli errori.
- Con l'APK nuovo, in Modifica: Galleria apre il selettore di sistema e la foto arriva (2/10); Fotocamera apre la
  fotocamera e lo scatto arriva (3/10); poi Annulla.
- In Aggiungi: Galleria e Fotocamera come in Modifica; 2 foto aggiunte, «Metti come principale» porta la foto in
  testa («Foto principale»); poi foto eliminate.
- Scheda di LOG-2026-004: riquadri Categoria Pellicce, Tipo di pelle Visone, Scaffale Rex al 30%; niente Giacenza.
- Modello Camicia attivo in Aggiungi, poi Modifica di LOG-2026-004 (prodotto di prima, senza `form`): modulo Pellicce
  completo (anche Prezzo Acquisto vuoto, Scaffale al suo posto), nessun errore nel log; poi Annulla e Pellicce di
  nuovo attivo.
- Non provato sul telefono: un prodotto nuovo salvato con `form` e il salvataggio da Modifica con un altro modello
  attivo (servirebbe salvare dati); coperti dai test di `productForm`.

Stato di partenza: branch `claude/campi-layout-04259a` (ultimo commit della sessione campi-layout), APK installato e in
`Desktop\APK\SyncroFlow-layout-builder-30nov.apk`. Telefono: adb `192.168.8.100:5555` (mDNS
`adb-R5CY13ZW30M-zWHtGy`), build in `D:\tmp\sf-apk` (detached HEAD sul commit), comando in memoria
`syncro-flow-apk-telefono`. L'utente usa il telefono mentre si lavora: non toccarlo mentre lo usa; prove con
uiautomator (`MSYS_NO_PATHCONV=1 adb shell uiautomator dump`) e nessun salvataggio di dati veri.

## Scanner, 30/11 (dopo la consegna 1h)

Richiesta: lo Scanner della Home e delle automazioni leggeva solo l'NFC (in Impostazioni era salvato «NFC», che toglieva
la fotocamera); nei passi delle automazioni fotocamera e «Leggi un tag» stavano insieme e non funzionava né l'uno né
l'altro.

- `scannerTabs` (`utils/nfcTag.ts`, test): con l'NFC i due pulsanti Fotocamera | NFC ci sono sempre, separati; la
  preferenza dice solo da quale si parte. Impostazioni › Scanner e NFC: «Lo Scanner si apre su» Fotocamera | NFC.
- `BarcodeScanner` (Spostamento rapido, Vendita flash, Audit, Tagging, passi Scansiona posizione/prodotto, campo
  Codice, Posizioni, Scaffali, Rete): Fotocamera | NFC in alto; in NFC il tag si legge da solo (`useNfcListen`).
- Fotocamera: QR, EAN-13/8, UPC-A/E, Code 128/39/93, ITF-14, Codabar, DataMatrix, PDF417, Aztec. Lo Scanner chiede il
  permesso della fotocamera se manca.
- Scanner: un codice sconosciuto tenuto nell'inquadratura faceva ripartire a ogni lettura l'attesa dell'avviso, che
  arrivava solo togliendolo (fdf6367).

Provato sul telefono (APK fdf6367, `Desktop\APK\SyncroFlow-scanner-30nov.apk`): Scanner della Home con i due pulsanti;
Spostamento rapido › Scansiona Posizione con i due pulsanti, NFC in ascolto; l'utente ha inquadrato dal PC un QR
(LOG-2026-004) e un Code 128 (LOG-2026-003), aperti subito, e un EAN-13 non in inventario, avviso subito.
Da sapere: negli automatismi con un codice sconosciuto l'avviso si ripete a ogni lettura (ogni 0,5-2 s) finché resta
inquadrato.

Prossimo: automazioni (i passi non funzionano più) e automazioni mancanti.

## Suoni e notifiche, 30/11

Richiesta: scegliere il suono di ogni evento come sui palmari. Realizzata sul branch `claude/suoni-notifiche`
(non su `main`): vedi [`suoni-e-notifiche.md`](suoni-e-notifiche.md). Non ancora provata sul telefono.
