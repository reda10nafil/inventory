# Compiti: lavori assegnati, lasciati a metà e passati a un collega

Tipo: proposta + prototipo (da far vedere insieme a quello della chat). Stato: **aperto, schema** (1° dicembre 2026,
sera): il piano di dettaglio si scrive quando tocca a questo blocco. Mappa: [`../map-4.md`](../map-4.md). Richieste:
[`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md), sesto messaggio. Si appoggia a:
[`37`](37-chat-come-whatsapp.md) (card e richieste in chat), [`40`](40-automazioni-passi-pronte-esecuzione.md)
(esecuzione e ripresa), [`41`](41-ordini-e-documenti.md) (liste di prelievo e imballo),
[`35`](35-operatore-profilo-e-identita.md) (operatori e ruoli), [`36`](36-telefoni-collegati.md) (i dati che viaggiano),
[`44`](44-notifiche-e-avvisi-programmati.md) (avvisi).

## Richiesta dell'utente

> «…una chat di gruppo oppure chat collettiva per i compiti e per lavoro […] E la chat dovrebbe poter permettere certe
> cose. Oppure permettere anche di passare i compiti mancanti di un operatore a un altro, eccetera. Non so se metterla
> sull'app, cioè sulla chat, oppure sono delle funzionalità da mettere da qualche altra parte con i compiti. da fare
> durante le operazioni in magazzino.»

## Che cosa c'è adesso (letto nel codice il 1/12 sera; niente provato sul telefono)

- **Il compito non esiste.** In nessun file dell'app c'è un lavoro con qualcuno a cui è assegnato e uno stato. Cercato
  `compit`, `assegn`, `assigned`, `assignee` in tutti i `.ts` e `.tsx`: escono solo i suoni assegnati agli eventi
  (`utils/soundSettings.ts`). Lo diceva già la verifica del 23/11
  (`../ricerche/verifiche-23/verifica-chat-team.md:266`: «nessun "assegnato a", nessuna richiesta con uno stato»).
- **Un'automazione lasciata a metà si perde.** Il passo di adesso e il contatore vivono solo nella schermata
  (`src/screens/automations/CustomRunnerScreen.tsx:63, 69`). Nessuna delle sette schermate di
  `src/screens/automations/` salva un'esecuzione in corso (cercato `AsyncStorage`, `setItem`, `getItem`: niente);
  `contexts/AutomationsContext.tsx:114` salva solo l'elenco delle automazioni. `resumeIndex`
  (`utils/automationRun.ts:256`) dice a quale passo tornare dopo un rifiuto, dentro la stessa esecuzione: non è una
  ripresa dopo l'uscita. **Non verificato**: le cinque schermate pronte (Audit, Conta, Spostamento, Vendita, Tagging)
  sono state cercate, non lette riga per riga.
- **La richiesta «Trasferisci»** (fetta RIC1 del ticket 30, oggi dentro CHAT4 del 37) è solo un piano: `utils/requests.ts`
  e `contexts/RequestsContext.tsx` non esistono.
- **Ruoli**: `utils/roles.ts:8-9` ha quattro ruoli (titolare, responsabile, operatore, lettura) e sei azioni
  (aggiungere, modificare, vendere, eliminare, impostazioni, ruoli). Nessuna riguarda il dare lavoro a qualcuno.
  `src/hooks/useTeamPermissions.ts` è un segnaposto con tre ruoli diversi (admin, editor, viewer) che nessuna schermata
  usa.
- **Operatori**: il profilo sta sul telefono, non nello spazio di lavoro (ticket 35): oggi non c'è un elenco di persone
  a cui assegnare qualcosa.
- **Ordini e documenti** non esistono (ticket 41): non c'è una lista di prelievo da dividere tra due persone.

## Proposta

**Risposta alla domanda dell'utente: tutti e due, ma il compito ha un posto suo.** Il compito è come un foglio di
lavoro appeso in bacheca; la chat è dove te lo passano di mano e ne parli. Il foglio non sta dentro la chat: se il
messaggio si perde in mezzo a cento altri, il compito resta nell'elenco, col suo stato.

**Che cos'è un compito**: un lavoro da fare con un titolo, che cosa riguarda, per chi è (una persona, un gruppo, o
«chi lo prende»), chi l'ha dato, una scadenza facoltativa, uno stato, quanto ne è stato fatto (4 righe su 10) e la sua
storia.

**Da dove nasce**:

| Origine | Esempio |
| --- | --- |
| Un documento (ticket 41) | Una lista di prelievo o di imballo, intera o solo alcune righe |
| Un'automazione avviata (ticket 40) | Una conta o uno spostamento cominciati: se mi fermo, resta «a metà» con il fatto e il mancante |
| A mano | «Conta lo scaffale B2», «Sistema la vetrina», con prodotti o posizioni allegati |
| Una richiesta in chat (CHAT4) | «Trasferisci questi tre capi in negozio» |
| Un avviso (ticket 44) | Sotto scorta, posizione da verificare |

**Stati**: da fare → preso → in corso → a metà → fatto. In più: passato, rifiutato, annullato.

**Passare il lavoro che manca** (la richiesta dell'utente): chi ha un compito in corso tocca «Passa a un collega»,
sceglie a chi e scrive due parole. Il collega lo riceve con **quello che è già fatto e quello che manca**, lo accetta e
riparte dal punto giusto, senza rifare niente. Un compito ha **un solo responsabile alla volta**; finché l'altro non
accetta, resta a chi l'aveva. Titolare e responsabile possono riassegnare anche da soli (un operatore è andato via).

**Dove si vede**:

- schermata **«Compiti»**, in Home, col numero di quelli da fare: I miei · Del gruppo · Tutti (titolare e
  responsabile) · Fatti;
- **in chat** come card viva, come il prodotto: stato di adesso, avanzamento, pulsanti «Prendo io», «Passa», «Apri».
  Ogni compito può avere la **sua conversazione** (la «chat collettiva per i compiti»): lì finiscono foto, vocali e
  domande su quel lavoro;
- nell'**esecuzione** di un'automazione (RUN1 del ticket 40): «Pausa e passa a un collega»;
- nel **cruscotto del titolare** (ticket 46) e sulla **mappa** del Navigatore (NAV6 del ticket 42): «che cosa sta
  facendo» ogni operatore viene dai compiti;
- in **Cronologia** (ticket 39): chi ha dato, preso, passato e finito.

**Offline first**: un compito è un dato dello spazio di lavoro e viaggia come ogni altra operazione (ticket 36). Caso
da coprire coi test: due operatori senza rete prendono lo stesso compito. Proposta: vale il primo; l'altro, quando
torna la rete, legge «L'ha già preso Marco». Le righe fatte da tutti e due restano fatte e nessuna si conta due volte
(è la stessa regola del prelievo, DOC2).

## Fette

- **LAV1 — compiti a mano, su un telefono** (dopo OP1; non dipende dalla rete). Prototipo da far vedere, insieme a
  quello della chat. `utils/tasks.ts` con test (stati, un solo responsabile, avanzamento); schermata «Compiti»; creare,
  prendere, finire; prodotti e posizioni allegati; righe in Cronologia.
- **LAV2 — compiti tra operatori** (dopo OP2 e NET2 o NET3). Assegnare a una persona o a un gruppo, «chi lo prende»,
  «Passa a un collega» con l'accettazione, riassegnare dall'alto, avviso all'arrivo (NOT1), azione nuova nei ruoli
  («dare lavoro»).
- **LAV3 — compiti in chat** (dopo CHAT4). Card viva, «Prendo io» e «Passa» dalla chat, conversazione del compito.
- **LAV4 — lavoro lasciato a metà** (dopo RUN2 e DOC2). L'esecuzione di un'automazione e una lista di prelievo o di
  imballo diventano compiti: pausa, ripresa, ripresa **da un altro operatore** con il mancante.
- **LAV5 — vista del titolare** (con CRU1 e NAV6). Lavoro per operatore, compiti fermi, compiti scaduti.

## Verifica

- Jest `tasks.test.ts`: passaggi di stato ammessi; un solo responsabile; passaggio valido solo dopo l'accettazione;
  stesso compito preso da due telefoni senza rete; riga fatta due volte; compito di un operatore tolto dallo spazio.
- Prova web con due finestre e il centro finto.
- Due telefoni: A comincia un prelievo di 10 righe, ne fa 4 e passa a B; B vede 6 righe e finisce; la Cronologia
  porta i due nomi. Ripetuto con B senza rete al momento del passaggio.

## Da confermare con l'utente

- **Chi può dare un compito**: solo titolare e responsabile, o anche un operatore a un altro operatore. Proposta:
  tutti possono passare il proprio; solo titolare e responsabile possono assegnarne di nuovi agli altri.
- Un compito passato **va accettato** dal collega, o parte subito. Proposta: va accettato; il titolare può imporlo.
- **Compiti che si ripetono** (ogni lunedì la conta della vetrina): servono?
- Il nome nell'app: «Compiti» o «Lavori».
