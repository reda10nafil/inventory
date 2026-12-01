# Operatore: profilo e identità

Tipo: task (riprodurre sul telefono) + proposta. Stato: **aperto** (1° dicembre 2026). Mappa: [`../map-4.md`](../map-4.md).
Richieste del giorno: [`../richieste-utente-1-dicembre.md`](../richieste-utente-1-dicembre.md), punto E. Viene da
[`32-accesso-e-rete-del-negozio.md`](32-accesso-e-rete-del-negozio.md) (ACC1 fatta il 24/11; **ACC3 assorbita qui** come OP2).

## Richiesta dell'utente

> «Profilo operatore o profili generali bisogna rifarlo più correttamente. Primo, perché all'esterno non mostra nulla,
> li mostra solamente all'interno e non sono sicuro che funziona correttamente. Oltre al fatto che non mostra le foto.»

## Che cosa c'è adesso (letto nel codice il 1/12, non provato sul telefono)

- Il profilo sta **sul telefono**, non nello spazio di lavoro: chiave `device:v1:profile` (più `device:v1:permissions`),
  `contexts/ProfileContext.tsx:16-17`. Nessuna copia sul cloud: un altro telefono non lo può conoscere.
- **Dove si vede**: schermata Accesso (foto e campi), sottotitolo di Impostazioni (`SettingsScreen.tsx:719`), Rete del
  negozio (nome nella presenza), Cronologia (solo nome e telefono). **Non** si vede nell'intestazione della Home né
  nella Chat (i messaggi non hanno mittente).
- **Foto**: è una stringa `data:image/jpeg;base64` dentro il JSON del profilo, non un file. Limite 150.000 caratteri e
  un controllo rigido della forma (`utils/profile.ts:23-30`). Arriva da `src/lib/profilePhoto.ts`, che il codice stesso
  segna come non provato sul telefono.
- **Perché la foto può non comparire (ipotesi, da riprodurre)**: un base64 con gli a capo non passa il controllo; una
  foto molto alta, ridotta solo in larghezza (160 px), può superare il limite. In tutti e due i casi alla riapertura la
  foto viene tolta in silenzio.

## Proposta

Un operatore è una **persona dello spazio di lavoro**, non un'impostazione del telefono: ha un id stabile, nome, foto,
ruolo e colore, e tutti i telefoni dello spazio lo conoscono. Ogni cosa fatta porta il suo id.

### Fetta OP1 — profilo che funziona e si vede (non dipende dalla rete)

1. **Riprodurre sul telefono** la foto che non compare (galleria, fotocamera, foto alta, foto grande) e leggere il
   motivo nel log, prima di cambiare.
2. Foto salvata come **file** nella memoria dell'app (quadrata, 256 px, WebP) con il percorso nel profilo; la stringa
   base64 di prima si legge e si converte una volta. Un errore si dice con un avviso, mai in silenzio.
3. **Nome chiesto al primo avvio** (una schermata sola: «Come ti chiami?», foto facoltativa). Senza nome gli eventi oggi
   mostrano «Questo telefono».
4. **Avatar** (foto o iniziali sul colore dell'operatore), un componente solo in `components/ui/`, usato in:
   intestazione della Home (tocco = profilo), Cronologia (ogni riga), Scheda (eventi del prodotto), Rete del negozio,
   Chat (ticket 37), mappa del Navigatore (ticket 42).
5. Schermata **Profilo** rifatta: foto grande, nome, ruolo, telefono, «Le mie attività di oggi» (dalla Cronologia).

### Fetta OP2 — operatori dello spazio (dopo NET1 del ticket 36; assorbe ACC3)

1. **Elenco degli operatori** dello spazio, condiviso tra i telefoni (id, nome, miniatura della foto, ruolo, colore,
   stato: attivo o tolto). Un evento mostra nome e foto **di adesso** partendo dall'id; il nome copiato nell'evento
   resta come riserva.
2. **Invito**: il titolare mostra un QR (o manda un link); chi lo legge entra nello spazio col suo profilo. Togliere un
   operatore gli toglie l'accesso ma lascia il suo nome nella Cronologia.
3. **Ruoli e permessi** del titolare (`utils/roles.ts`, già applicati in 6 punti da ACC1) validi su tutti i telefoni.
4. Più operatori sullo **stesso telefono** (cambio rapido col PIN): **proposta, da confermare**.

## Verifica

- Jest: conversione della foto di prima, `authorOf(evento, operatori)` (id → nome di adesso, riserva, operatore tolto).
- Telefono: foto da galleria e da fotocamera, riapertura dell'app, «Svuota cache» di Android; avatar nei cinque posti.
- Due telefoni (OP2): invito col QR, nome cambiato su A visibile su B, operatore tolto.

## Da confermare con l'utente

- Più operatori sullo stesso telefono, col PIN: sì o no.
- L'invito basta col QR, o serve anche un account (Google) per ogni operatore. Vedi il ticket 36.
