# Cruscotto del titolare

Tipo: proposta (consiglio di Claude approvato dall'utente). Stato: **aperto, schema** (1° dicembre 2026). Mappa:
[`../map-4.md`](../map-4.md). Richieste: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md),
consiglio 1. Toglie dalla nebbia di `map.md` il «valore di magazzino».

## Che cosa c'è adesso

I prezzi d'acquisto e di vendita sono numeri veri (fetta VAL), le vendite e i movimenti sono eventi con data. Non c'è
una schermata di riepilogo per il titolare; che cosa mostra oggi la Home in fatto di numeri va guardato all'inizio
della fetta.

## Fetta CRU1 (una sola, poi si allarga secondo l'uso)

Una schermata per il titolare (permesso del ruolo), con periodo a scelta:

- **valore del magazzino** al prezzo d'acquisto e di vendita, per categoria e per posizione;
- **venduto** del periodo, numero di capi, scontrino medio, **margine**;
- **merce ferma**: capi che non si muovono da N mesi, col valore che tengono fermo;
- **sotto scorta** e scaffali pieni;
- andamento rispetto al periodo prima; i più venduti; chi ha venduto che cosa (dopo il ticket 39);
- ogni numero si tocca e apre l'elenco dei capi; «Esporta PDF».

Calcoli in funzioni pure (`utils/dashboard.ts`) con test; dove manca il prezzo d'acquisto il margine lo dice («su 40
capi, 6 senza prezzo d'acquisto») invece di dare un numero falso.

## Verifica

Jest sui calcoli con dati di prova (resi, capi senza prezzo, articoli a quantità); confronto a mano con un export CSV.

## Da confermare con l'utente

- Quali numeri guarda davvero ogni giorno (per metterli in alto).
- Chi può vederlo oltre al titolare.
