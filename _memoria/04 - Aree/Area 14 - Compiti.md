---
status: "active"
project: "syncro-flow"
type: "reference"
kind: "area"
title: "Area 14 - Compiti"
stato: "Non iniziato (proposta non ancora approvata)"
fonti_lette: "2026-12-03"
---
# Area 14 - Compiti

Sintesi al 3 dicembre 2026 (`main` a `bbbd0e9`). Sezione 14 dell'[elenco del 3/12](../../piani%20di%20implementazione/funzionalita/da-fare-3-dicembre.md).
Se questa nota e una fonte dicono cose diverse, vale la fonte. Panoramica: [[Syncro Flow - Panoramica]].

## Che cosa fa

Dovrà dare un posto ai lavori da fare in magazzino: un compito ha un titolo, una persona o un gruppo a cui è dato,
uno stato e quanto ne è stato fatto. Chi non finisce deve poter passare a un collega quello che manca, senza far
rifare niente. Oggi **il compito non esiste**: nell'app non c'è un lavoro assegnato a qualcuno.

## Fatto e verificato

Niente di fatto e niente di provato. Il ticket 53 è uno schema: il piano di dettaglio si scrive quando tocca a
questo blocco. Lo stato del codice è stato letto l'1/12 sera, senza prove sul telefono:

- cercati `compit`, `assegn`, `assigned`, `assignee` in tutti i file dell'app: escono solo i suoni assegnati agli
  eventi (`utils/soundSettings.ts`);
- un'automazione lasciata a metà oggi si perde: nessuna schermata salva l'esecuzione in corso;
- i ruoli (`utils/roles.ts`) non hanno un'azione «dare lavoro»;
- `utils/tasks.ts` non esiste (controllato il 3/12 con `git ls-files`).

## Che cosa manca

Tutto, *Non iniziato* (ticket 53). Le fette e da che cosa dipendono (mappa 4, riga 34):

- **LAV1 — schermata «Compiti» su un telefono**: creare, prendere, finire, prodotti e posizioni allegati, righe in
  Cronologia. Dopo OP1; non dipende dalla rete. Prima un prototipo da far vedere, insieme a quello della chat.
- **LAV2 — compiti tra operatori**: dare a una persona o a un gruppo, «Passa a un collega» con l'accettazione,
  riassegnare dall'alto, avviso all'arrivo. Dopo OP2 e NET2 o NET3.
- **LAV3 — compiti in chat**: card viva del compito e conversazione del compito. Dopo CHAT4.
- **LAV4 — lavoro lasciato a metà**: un'automazione o una lista di prelievo fermata diventa un compito, e la
  riprende un altro col mancante. Dopo RUN2 e DOC2.
- **LAV5 — vista del titolare**: lavoro per operatore, compiti fermi e scaduti. Con CRU1 e NAV6.

Verifica prevista dal ticket: `tasks.test.ts` in jest, prova web con due finestre, poi due telefoni (A fa 4 righe
su 10 e passa a B, che vede le 6 che mancano).

## Difetti noti

Nessuno scritto nelle fonti. Da sapere: un'automazione lasciata a metà si perde (ticket 53, letto nel codice l'1/12);
riguarda [[Area 07 - Automazioni]].

## Decisioni prese

**Dell'utente (1/12, sesto messaggio).** Vuole poter «passare i compiti mancanti di un operatore a un altro» e una
«chat collettiva per i compiti e per lavoro». Ha chiesto lui a Claude dove metterli: nella chat o «da qualche altra
parte con i compiti». Non ha ancora risposto alla proposta.

**Proposta dell'agente, non ancora approvata** (ticket 53). Non è in `DECISIONI_DA_RIVEDERE.md`: lì c'è solo una
riga del 2/12 (`claude/chat-whatsapp-121af2`) che dice che le card dei compiti in chat non ci sono ancora.

- Tutti e due i posti: una schermata «Compiti» a sé in Home, e in chat la card del compito.
- Un compito ha un solo responsabile alla volta; un compito passato resta a chi l'aveva finché il collega non
  accetta.
- Due operatori senza rete prendono lo stesso compito: vale il primo, le righe fatte da tutti e due restano fatte.
- Stati proposti: da fare, preso, in corso, a metà, fatto; in più passato, rifiutato, annullato.

Rimando: [[Syncro Flow - Decisioni da rivedere]].

## Domande aperte per l'utente

- D11 — Va bene una schermata «Compiti» a sé con la card in chat? Chi può dare un compito? Un compito passato va
  accettato?
- Senza numero (ticket 53): servono i compiti che si ripetono? Il nome nell'app è «Compiti» o «Lavori»?

## Codice e grafo

Nessun file dei compiti. I punti da cui partirà il lavoro, secondo il ticket 53:

- `utils/roles.ts` (ruoli e azioni), `src/hooks/useTeamPermissions.ts` (segnaposto che nessuna schermata usa);
- `src/screens/automations/CustomRunnerScreen.tsx` e `utils/automationRun.ts` (esecuzione che oggi non si salva);
- `contexts/AutomationsContext.tsx` (salva solo l'elenco delle automazioni).
- Grafo: `graphify explain "CustomRunnerScreen.tsx"` e `graphify explain "roles.ts"`.

## Ticket e fonti

- [Ticket 53](../../piani%20di%20implementazione/funzionalita/issues/53-compiti-assegnati-e-passati.md)
- [map-4](../../piani%20di%20implementazione/funzionalita/map-4.md) (LAV1-LAV5, riga 34)
- [richieste del 1° dicembre](../../piani%20di%20implementazione/funzionalita/richieste-utente-1-dicembre.md)
  (sesto e settimo messaggio)

Aree collegate: [[Area 07 - Automazioni]], [[Area 08 - Ordini e documenti]], [[Area 11 - Chat]],
[[Area 13 - Team operatori e profilo]], [[Area 15 - Rete e telefoni]], [[Area 20 - Cruscotto e registro uso]]
