# Hardware facoltativo, telefoni di ultima generazione e capi di alta gamma

Tipo: decisione dell'utente + research. Stato: **aperto, schema** (1° dicembre 2026, sera). Mappa:
[`../map-4.md`](../map-4.md). Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md),
quarto messaggio. Tocca i ticket 42 (navigatore), 47 (stampa Bluetooth), 22 (NFC).

## Che cosa ha deciso l'utente

- **L'app sostituisce palmari, scanner laser e gli altri apparecchi costosi** con un telefono che fa le stesse cose e
  di più. È il principio del prodotto.
- **Deve bastare quello che c'è.** Però chi usa l'app nel suo magazzino deve poter **installare e configurare
  hardware in più** (nodi, trasmettitori, lettori), se può permetterselo. Deve funzionare adesso e in futuro.
- **Telefoni**: di ultima generazione, «almeno degli ultimi 4 anni»: **iPhone 15 o più recenti, Android 16 o 17**, da
  sfruttare al massimo.
- **Wi-Fi**: per ora un solo modem in magazzino; deve saper usare i modem **da Wi-Fi 6 in poi**. Nodi: oggi non ci
  sono, forse più avanti.
- **Fotocamera con le frecce** (realtà aumentata) per farsi guidare: sì, **con un pulsante**, così non scarica.
- **UWB**: non lo conosce; per ora no, «magari più avanti».
- Ha nominato anche **Bluetooth** e i **tag NFC NTAG 424 DNA** per alcuni prodotti di alta gamma.

## Che cosa ne segue (proposta)

1. **Ogni apparecchio è un pezzo che si aggiunge, mai un obbligo.** L'app parte sempre e solo col telefono. In
   Impostazioni › Hardware ogni cosa collegabile ha la sua scheda: a che cosa serve, come si collega, prova, stato.
   Vale per: lettore di codici Bluetooth o USB, etichettatrice (ticket 47), trasmettitori Bluetooth, nodi Wi-Fi che
   misurano la distanza, ancore UWB (ticket 42), tag.
2. **iPhone.** Oggi l'app è costruita e provata **solo su Android**. Per l'iPhone servono: un Mac o un servizio di
   build, un account sviluppatore Apple, le parti native rifatte (per esempio i suoni di `SyncroSound`, oggi solo
   Android), le prove su un iPhone vero. È una fetta a sé, da decidere quando.
3. **Le due famiglie di telefoni danno cose diverse** (da verificare nella ricerca NAV0 del ticket 42): la misura della
   distanza dal Wi-Fi è una cosa di Android; l'UWB c'è su tutti gli iPhone recenti e solo su alcuni Android; la
   fotocamera che segue il movimento c'è su tutti e due; alcuni iPhone possono anche rilevare la stanza. Il navigatore
   prende da ogni telefono quello che ha.
4. **Tag sicuri per l'alta gamma.** L'NTAG 424 DNA è un tag **NFC** (non Bluetooth) che a ogni tocco produce un codice
   diverso e firmato: non si può copiare. Serve a provare che il capo è autentico. Proposta: l'app lo scrive e lo
   verifica; il cliente che avvicina il suo telefono vede una pagina «capo autentico» con la scheda.
5. **Tag Bluetooth sui capi di valore.** Un piccolo trasmettitore sul capo lo fa comparire sulla mappa e avvisa se esce
   dal negozio. È un'idea da valutare: costo per capo, batteria, falsi allarmi.

## Fette

- **HW1 — schermata Hardware a pezzi**: elenco di quello che si può collegare, ognuno spento di partenza; lettore di
  codici esterno provato davvero (collaudo CF-T2).
- **HW2 — tag sicuri (research prima)**: come si scrivono e si verificano dall'app, dove stanno le chiavi, pagina di
  autenticità per il cliente.
- **HW3 — tag Bluetooth sui capi (research prima)**: quali tag, come li sente il telefono, allarme d'uscita.
- **IOS1 — versione iPhone**: build, parti native, prove.

## Da confermare con l'utente

- ~~La versione iPhone: subito o dopo che Android è a posto.~~ **Risposto** il 1/12 sera: **dopo Android**.
- I tag sicuri servono per la **vendita** (certificato di autenticità al cliente) o solo per l'uso interno.
- Quali apparecchi ha già o pensa di comprare per primi.
