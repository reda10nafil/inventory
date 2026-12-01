# Collegamento allo shop online

Tipo: grilling + research (consiglio di Claude approvato dall'utente). Stato: **aperto, schema** (1° dicembre 2026): il
piano di dettaglio si scrive dopo le risposte dell'utente e la ricerca SHOP0. Mappa: [`../map-4.md`](../map-4.md).
Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md), consiglio 12. Dipende dai ticket
36 (cloud dello spazio) e 41 (ordini).

## Idea

Il magazzino è la fonte vera: quando un capo si vende o si sposta nell'app, lo shop si aggiorna; quando arriva un
ordine dallo shop, entra nell'app come ordine (ticket 41) e la merce risulta prenotata.

## Fette

- **SHOP0 — ricerca**: come ci si collega al negozio online dell'utente, con quali permessi e limiti; dove sta la
  chiave (sul cloud dello spazio, mai nell'app); che cosa succede se le due parti non sono d'accordo.
- **SHOP1 — abbinamento**: ogni prodotto dell'app col suo articolo dello shop, tramite lo SKU; elenco di quelli non
  abbinati.
- **SHOP2 — dall'app allo shop**: giacenza e «venduto» in tempo reale; pubblicare un capo con foto, descrizione e
  prezzo.
- **SHOP3 — dallo shop all'app**: gli ordini arrivano come ordini da prelevare.

## Da confermare con l'utente (prima di tutto)

- Ha già uno shop online? Su quale piattaforma (Shopify, altro)?
- Lo shop vende gli stessi capi unici del negozio, o un assortimento a parte?
- Chi decide il prezzo online: l'app o lo shop.
