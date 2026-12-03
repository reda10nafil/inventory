# Richieste dell'utente — 2 dicembre 2026

Seguono quelle del [1° dicembre](richieste-utente-1-dicembre.md). Mappa: [`map-4.md`](map-4.md).

## Primo messaggio (notte): l'app non c'è sul Poco

> «No, il poco non ha l'applicazione installata. per cui bisogna installarla e aggiornare le funzionalità.»

Fatto in parte: installato sul Poco l'APK del 30/11 (stessa versione e stessa firma dell'S25 Ultra). Le funzioni nuove
(la chat) arrivano dalla sessione che la sta costruendo. Vedi `../CRONOLOGIA.md`.

## Secondo messaggio (notte): come accedono gli operai

> «Ma c'è un problema. Se quello che accede con l'account sull'applicazione è il proprietario, gli operai come fanno ad
> accedere?»

È la domanda rimasta aperta nei ticket [`35`](issues/35-operatore-profilo-e-identita.md) (OP2) e
[`36`](issues/36-telefoni-collegati.md) («Accesso degli operatori»).

- **Oggi nel codice** (letto il 1/12, non provato su due telefoni): «Accedi con Google» apre la sessione e crea uno
  spazio **personale** (`contexts/AuthContext.tsx:72-77, 171-177`). Non c'è nessun modo per entrare nello spazio di un
  altro: un operaio che accede col suo Google si trova un magazzino suo, vuoto.
- **Risposta data all'utente (proposta dei piani, non ancora approvata)**: l'account resta del proprietario e gli operai
  non lo usano. Il proprietario apre «Invita un operatore» e mostra un **QR**; l'operaio lo inquadra col suo telefono,
  scrive il suo nome ed è dentro, col ruolo deciso dal proprietario. Niente password e niente account Google per gli
  operai. Il proprietario può togliere un operaio quando vuole. Paragone usato: il proprietario ha le chiavi del
  magazzino, agli operai dà un tesserino che può ritirare.
- **Chiesto all'utente**: va bene l'invito col QR, o preferisce un account Google per ogni operaio.

## Terzo messaggio (notte): la scelta

> «Sì, col QR»

**Deciso**: gli operai entrano nello spazio del proprietario con l'**invito col QR**, senza password e senza account
Google. Vale per OP2 (ticket 35), per l'accesso del ticket 36 e per la chat che si sta costruendo (ticket 37).
Non chiesto, resta aperto: che cosa succede se l'operaio cambia o perde il telefono (proposta: un nuovo invito del
proprietario), e più operatori sullo stesso telefono col PIN.

## Quarto messaggio (notte): invito con QR, codice o link, e «lo stesso account» sotto il cofano

Parole dell'utente, intere:

> «Devono accedere tramite invito QR code o qualcos'altro e devono connettersi allo stesso account, poiché, o almeno
> sotto il cofano, dovranno passare da lì. Per esempio, visto che magari dovranno fare il backup oppure devono esportare
> il CSV, eccetera, avranno bisogno dei collegamenti. Per cui devono avere un invito tramite QR code oppure, non so,
> tramite codice o tramite link. Per cui bisogna configurare la funzione nell'app in modo che possano collegarsi
> all'account amministrativo.»

Che cosa dice:

- L'invito può avere **tre forme**: QR, **codice** da scrivere, **link**.
- Gli operai, «almeno sotto il cofano», passano dall'**account amministrativo** (quello del proprietario): servono «i
  collegamenti» per il **backup**, l'**export CSV**, «eccetera».
- Va fatta una funzione nell'app per collegarsi all'account amministrativo.

Lettura di Claude (da confermare coi fatti, non con altre domande): «lo stesso account» è lo **spazio di lavoro del
proprietario**, con i suoi collegamenti (cloud, Drive). L'operaio non riceve la password né le chiavi Google del
proprietario: entra nello spazio come membro e usa i collegamenti attraverso lo spazio. Dettagli e che cosa c'è oggi
nel codice: ticket [`35`](issues/35-operatore-profilo-e-identita.md), fetta OP2.

## Quinto messaggio (notte): dati sincronizzati, backup automatico, e che cosa fare dopo la chat

Parole dell'utente, intere:

> «Era chiaro il fatto che i dati e i prodotti sono sincronizzati tra gli operai, giusto? Se uno di loro crea il
> prodotto, automaticamente viene inviato anche agli altri, giusto? Ed era anche chiaro il fatto che il backup bisogna
> che essere fatto da qualcuno per forza. Che succede se il proprietario non c'è? Chi gestisce il backup? Ogni fine
> giornata qualcuno deve premere il bottone per il backup oppure bisogna configurare il backup automatico in base
> all'orario, giorno, settimanale, mensile, quello che è. Per cui appena fatta la chat, prova a fare queste
> configurazioni e prova a fare l'invito tramite QR code in modo che gli operai si collegano. E poi proviamo a
> collegare le applicazioni o i telefoni tramite offline first sul wifi e proviamo a vedere se funziona la chat e se
> vengono condivisi i prodotti e i dati che fanno. in tempo reale.»

Che cosa dice:

- **Dati e prodotti sincronizzati tra gli operai**: se uno crea un prodotto, arriva da solo agli altri. È il ticket 36
  (NET1-3). **Risposto all'utente**: sì, è il piano; **oggi non funziona così** (sulla rete locale passa solo la chat;
  via internet passa l'inventario intero solo con l'accesso Google, mai provato su due telefoni).
- **Backup**: non deve dipendere dal proprietario né da qualcuno che preme un pulsante. Va configurato **automatico**:
  orario, ogni giorno, ogni settimana, ogni mese. Ticket nuovo [`54`](issues/54-backup-automatico-e-programmato.md).
- **Ordine dei lavori dato dall'utente, dopo la chat**:
  1. le configurazioni del backup;
  2. l'**invito col QR** perché gli operai si colleghino (OP2, ticket 35);
  3. collegare i telefoni **offline first sul Wi-Fi** e provare che la chat funziona e che prodotti e dati si
     condividono **in tempo reale** (NET1 e NET3, ticket 36).
- Alla domanda «il backup lo può avviare anche un operaio autorizzato?» non ha risposto in modo diretto.

## Sesto messaggio (notte): quando cominciare il backup

Alla domanda se far partire subito il backup automatico in parallelo alla chat:

> «Dopo la chat»

**Deciso**: nessun lavoro in parallelo. Il backup (ticket 54) comincia quando la prima versione della chat è
verificata sui due telefoni; poi l'invito col QR, poi i telefoni collegati sul Wi-Fi.

## Osservazioni durante la prova dell'invito (mattina, dette nella sessione «invito-team»)

Non scritte in questa sessione: le riporta la sessione dell'invito nel suo resoconto
(`invito-e-collegamento.md`, branch `claude/invito-team-9ed65f`), con parole sue tranne dove tra virgolette.

1. «Cerca i colleghi sul Wi-Fi» non dà segno. Corretto in quel branch (`a193042`), da riprovare.
2. La risposta al permesso (sì per oggi, sempre, no) non dà conferma e l'altro non la legge. Corretto, da riprovare.
3. Sul Poco l'app si riapre sempre nella chat. Corretto, da riprovare.
4. «Team e collegamento» poco chiaro («Sara titolare non raggiungibile», «Mario operatore da lontano no»): non si
   capisce come collegarli. Scritte rifatte, da riprovare.
5. **Avvisi e suoni della chat**: nessun avviso a comparsa né suono; la chat non c'è in Suoni e notifiche.
   → ticket 37 (CHAT5) e 44.
6. **Primo avvio di un telefono nuovo**: scegliere tra «Accedi con Google», «Registrati con Google» ed «Entra con
   l'invito». → ticket 35 (OP2).
7. **Telefoni sincronizzati**: prodotti, automazioni e movimenti devono passare tra i telefoni del team, senza
   doppioni e senza errori. → ticket 36 (NET1). Oggi i due inventari sono diversi (sull'S25 quello vero): al primo
   collegamento non devono cancellarsi a vicenda; **da chiedere all'utente**: tenere l'S25, tenere il Poco o unirli.
