# Registro degli errori e dell'uso dell'app

Tipo: proposta. Stato: **aperto, schema** (1° dicembre 2026). Mappa: [`../map-4.md`](../map-4.md). Richieste:
[`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md), punto G e consiglio 16.

## Richiesta dell'utente

> «Registro degli errori delle app, sì, bisogna configurarlo abbastanza bene in modo che registra anche dove si
> schiaccia, dove si preme, dove si incontrano problemi, per analizzare abbastanza bene l'app e dare la possibilità di
> farla evolvere ulteriormente nel tempo.»

## Che cosa c'è adesso

Da verificare all'inizio della fetta LOG1: da quanto visto finora gli errori finiscono solo nel log di sistema del
telefono (si leggono col computer collegato) e non resta niente nell'app.

## Proposta

Un diario che sta **sul telefono**, piccolo e sempre acceso, che scrive:

- **errori**: quelli dell'app e quelli detti all'utente (avvisi, rifiuti), con la schermata e il passo dove sono nati;
- **schermate**: quale si apre, quanto ci si resta, da dove si arriva;
- **tocchi**: quale pulsante (il suo nome, non le coordinate soltanto), con i tocchi a vuoto e quelli ripetuti in
  fretta sullo stesso punto, che dicono «qui non si capisce»;
- **inciampi**: avanti e indietro tra due schermate, moduli lasciati a metà, letture non riconosciute, attese lunghe;
- **contesto**: versione dell'app, modello del telefono, rete, batteria.

**Non scrive** i dati del negozio: né nomi di prodotti e clienti, né prezzi, né testo scritto nei campi.

## Fette

- **LOG1 — diario sul telefono**: funzione unica `log()` e file a rotazione nella memoria dell'app; errori, schermate
  (dalla navigazione) e tocchi (dai componenti comuni di `components/ui/`); schermata Impostazioni › Diagnostica con gli
  ultimi eventi e «Condividi il registro» (un file da mandare).
- **LOG2 — invio da solo** (dopo NET2): con il consenso, il registro va nello spazio sul cloud, così si leggono anche i
  telefoni degli operatori senza averli in mano.
- **LOG3 — lettura**: un riepilogo leggibile (errori più frequenti, schermate dove ci si ferma o si torna indietro,
  pulsanti mai usati, tempi) da cui tirare fuori le prossime correzioni; segnalazione dell'operatore «Qui c'è un
  problema» con una nota e la schermata.

**Proposta di ordine**: LOG1 presto, subito dopo il primo blocco, perché aiuta a provare tutto il resto sul telefono.

## Verifica

Jest per rotazione del file e filtro dei dati privati; sul telefono un errore provocato che compare nel registro, e il
file condiviso che si apre sul computer.

## Da confermare con l'utente

- Il registro resta sul telefono e si manda a mano (proposta per cominciare), o parte da solo verso il cloud.
- Per quanti giorni si tiene.
