# Suoni e notifiche — proposta (30/11/2026)

Richiesta dell'utente del 30/11: scegliere il suono di ogni evento come sui palmari e sugli scanner industriali.
Stato: **realizzata il 30/11** sul branch `claude/suoni-notifiche` (non ancora su `main`), APK
`Desktop\APK\SyncroFlow-suoni-30nov.apk` (9b2b877) installato sul telefono. Lavoro da una sessione sola: per la regola
di Wayfinder («se non c'è nebbia non serve una mappa») decisioni e ordine stanno qui, senza ticket in `issues/`.

## Beep troppo deboli: causa e correzione (30/11 pomeriggio)

L'utente ha provato l'APK 9b2b877: il beep a 3000 Hz quasi non si sentiva, a 4 metri per niente. Un'app generatore
di frequenze, sullo stesso telefono, a 3000 Hz era assordante.

- **Il tono era giusto.** Era a 0,9 del fondo scala (i vecchi `beep_*.wav` erano a 0,5, cioè −6 dB), 3000 Hz.
- **Anche il volume era giusto.** `dumpsys media.audio_flinger` mostrava altoparlante, guadagno 0 dB e volume media
  15/15.
- **La differenza era nel percorso audio.** Il nostro AudioTrack `MODE_STATIC` a 22 050 Hz finiva sull'uscita
  `DEEP_BUFFER` della musica (AudioOut_15), dove Samsung applica Dolby_FX, SoundAlivePlus e SoundBooster. Il
  generatore usa un AudioTrack a bassa latenza e 48 kHz, che va sull'uscita `FAST` (AudioOut_1D).
- **Correzione (commit 246366e).** `SyncroSoundModule.playTone` ora usa streaming, `PERFORMANCE_MODE_LOW_LATENCY` e
  48 kHz, come il generatore. Nel logcat il tag `SyncroSound` registra uscita, modalità e volume del canale.
- **Volume dei beep.** Ogni beep arriva a fondo scala; la quadra non è più abbassata (polyBLEP contro le note false).
- **Prova sul telefono (30/11, 12:53, APK 246366e).** L'utente: «Si sente forte».
  - Logcat `SyncroSound`: uscita 2 (altoparlante), 16 800 campioni a 48 kHz scritti tutti, uscita «Allarme» 15/15.
  - Le prestazioni risultano 0: Android **non** ha concesso la bassa latenza.
  - Il beep forte potrebbe quindi venire dall'uscita Allarme (scelta dall'utente), che non passa per Dolby. Non è
    provato che la bassa latenza serva.
  - Con l'uscita «Media» non ancora riprovato.

Editor dei toni rifatto sulle indicazioni dell'utente: come fanno i palmari, con frequenze discrete, multifrequenza,
salita e discesa, banda larga.

- **Un tono è una lista di beep.** Ogni beep ha:
  - una o più frequenze insieme (accordo);
  - «Scivola fino a» (crescente o decrescente);
  - durata e pausa dopo.

  Beep diversi in fila fanno i gradini (2200 poi 2800 Hz sale, 700 poi 400 Hz scende). «Ripeti tutto» ripete la
  lista.
- **Forme d'onda.** Quadra, sinusoidale, triangolare, dente di sega e **Banda larga**, un fruscio filtrato attorno
  alla frequenza per gli errori gravi.
- **Modelli da cui partire.** Beep, Doppio beep, Gradini su, Gradini giù, Scivolata su, Scivolata giù, Accordo,
  Banda larga, Ronzio.
- **Toni salvati prima.** Restano validi: la forma {andamento, frequenze, n. beep} viene convertita.
- **Non fatto.** La salita progressiva a ogni conferma nella packing list: il modello Packing list non esiste ancora.

## Com'è fatta (dopo la risposta dell'utente)

L'utente (30/11): «dovrei poterlo configurare io», con tanti suoni suoi come nei palmari e nei WMS, e assegnarli alle
funzioni. Quindi al posto di tre suoni fissi c'è una **libreria di suoni dell'utente** (quanti ne vuole); OK, Anomalia
ed Errore sono solo i primi tre, modificabili e non cancellabili, e fanno da predefiniti.

- `utils/tone.ts`: campioni del tono (onda sinusoidale, quadra, triangolare, dente di sega; andamento singolo,
  multifrequenza, crescente, decrescente, sequenza; frequenze 100–8000 Hz, durata del beep, numero, pausa; attacco e
  rilascio di 5 ms). Test `__tests__/tone.test.ts`.
- `utils/soundSettings.ts`: libreria, eventi, assegnazioni, predefiniti, pulizia. Test `__tests__/soundSettings.test.ts`.
  Salvato per telefono (non per spazio) in AsyncStorage `furinventory_sound_settings`.
- `android/.../sound/SyncroSoundModule.kt`: toni con AudioTrack (in memoria per chiave), selettore delle suonerie
  (`RingtoneManager`), suonerie con `Ringtone`, file con `MediaPlayer`, tempo massimo. Registrato in `MainApplication.kt`.
- `services/SoundService.ts`: `play(evento)`, `playBase`, «Prova»; un suono nuovo ferma il precedente, `after` lo mette
  in coda (passi d'azione e fine giro delle automazioni). Le vecchie `playSuccess`… restano come scorciatoie.
- `src/screens/settings/SoundsScreen.tsx`: Impostazioni › Suoni e notifiche (dopo «Scanner & NFC»): suoni attivi,
  volume (25–100%), uscita (Media, Notifiche, Allarme); «I tuoi suoni» con Prova e «Nuovo suono»; «Quando suonano»
  per gruppi; «Modelli pronti»; «Le tue automazioni» con Riuscito ed Errore per ogni passo e il suono di fine giro.
- Collegati: Scanner (fotocamera, NFC, fragile, sconosciuto, posizioni e scaffali), `NfcSheet` (tag scritto o collegato,
  scrittura non riuscita), Spostamento rapido, Vendita flash, Audit, Tagging, Conta, automazioni dell'utente, batteria.
- Automazioni: una lettura riuscita fa un beep solo. I passi d'azione riusciti (sposta, vendi, tag, campo) e la fine
  del giro sono muti di base (`stepDefault`): due OK di fila sembravano un avviso. Suonano se l'utente sceglie un suono.
- Errore: 3000 Hz da 0,8 s come chiesto (nessuna risposta sulla frequenza: si cambia dalla schermata).
- Notifiche: solo «Batteria bassa», l'unico avviso che oggi suona; gli altri si aggiungono quando esisteranno.

Verifiche: tsc 0 errori; jest 55 suite, 808 test verdi. APK compilato e installato.
**Non provato sul telefono**: l'utente lo stava usando, nessuna prova da adb. Da provare: i tre suoni con «Prova»,
un tono nuovo, una suoneria Samsung dal selettore, un file audio, una lettura nello Scanner e in un'automazione.

## Perché oggi non si sente niente

`services/SoundService.ts` non carica più `assets/audio/beep_short.wav` e `beep_long.wav`: il commit 6ba8575
(1 settembre 2026, «build standalone debug APK») ha tolto i `require` («wav require rimosso per bundle») e messo
`null`. Da quel giorno `playSuccess`, `playBlockingError`, `playFragileAlert` e gli altri trovano il suono vuoto e
fanno solo vibrare. `expo-av` ed `expo-audio` sono comunque compilati nell'APK (`ExpoModulesPackageList`).

## Come fanno i palmari

- **Honeywell** (manuali 2020, 1280i, Xenon): tono della lettura buona Basso 1600 Hz, Medio 3200–3250 Hz
  (predefinito), Alto 4200 Hz; durata Normale o Corta; volume; tono d'errore separato, predefinito «Razz» (ronzio basso).
- **Zebra DataWedge**: per ogni evento (lettura buona, errore) si sceglie un tono software o un file audio, con
  durata, frequenza e LED; il volume segue un canale a scelta (Suoneria, Media, Allarmi, Notifiche), predefinito Notifiche.
- **Datalogic**: stessi parametri (tono, durata, volume, numero di beep). Valori indicativi, cambiano col modello.

Fonti: [Honeywell 2020, Beeper Pitch](https://www.manualslib.com/manual/607138/Honeywell-2020.html?page=80),
[Honeywell 1250g, pitch errore](https://www.manualsdir.com/manuals/90212/honeywell-voyager-1250g.html?page=55),
[Zebra MC9400, Data Capture](https://docs.zebra.com/us/en/mobile-computers/handheld/mc9-series/mc9400-mc9450-product-reference-guide/c-mc94-data-capture.html),
[42Gears, volume DataWedge](https://knowledgebase.42gears.com/article/how-to-adjust-the-volume-level-of-the-decode-audio-feedback-via-datawedge-and-import-the-same-using-suremdm/).

## Proposta

### 1. Tre suoni base, modificabili

| Suono | Predefinito |
|---|---|
| **OK** | 1 beep, 3000 Hz, 0,35 s, sinusoide |
| **Anomalia** (guarda il telefono) | 2 beep veloci, 3000 Hz, 0,35 s, pausa 0,1 s |
| **Errore** | 1 beep lungo, 0,8 s; frequenza da decidere (3000 Hz come l'OK, o più bassa come il «Razz» Honeywell) |

### 2. Eventi

Ogni evento usa uno dei tre suoni base (predefinito), un suono suo, oppure nessuno.

| Gruppo | Eventi (suono base predefinito) |
|---|---|
| Scanner | codice letto con la fotocamera (OK), tag NFC letto (OK), codice non riconosciuto (Errore), prodotto fragile (Anomalia) |
| Tag | tag scritto o registrato (OK), scrittura non riuscita (Errore) |
| Posizioni | scaffale o posizione letti (OK), posizione non trovata (Errore) |
| Notifiche | da chiarire con l'utente; oggi l'unico avviso che suona è la batteria bassa (Anomalia) |
| Modelli pronti | Spostamento rapido, Vendita flash, Audit, Tagging, Conteggio: riuscito, avviso, errore. Packing list avrà il suo posto quando esisterà |
| Automazioni dell'utente | ogni passo: riuscito e errore |

### 3. Sorgenti di un suono

- **Tono generato**: forma d'onda (sinusoidale, quadra, triangolare, a dente di sega); andamento singolo, doppio
  (due frequenze insieme), crescente, decrescente o a sequenza (ogni beep la frequenza successiva della lista);
  frequenze in Hz, durata del beep, numero di beep, pausa.
- **Suono del telefono**: il selettore di suonerie di Android (suonerie, notifiche, allarmi, comprese quelle Samsung).
- **Musica o file audio**: un file scelto dal telefono, copiato nella cartella documenti dell'app.
- Suoni del telefono e file durano al massimo **3 secondi** (regolabile) e si fermano al suono successivo: una
  canzone non deve suonare 30 secondi a ogni lettura.
- Per ogni suono: **vibrazione** sì o no. Per tutta l'app: **volume** dei toni e **canale** (Media, Notifiche,
  Allarme), predefinito Media perché si regola coi tasti del volume.

### 4. Modello dei dati

```ts
type Waveform = 'sine' | 'square' | 'triangle' | 'sawtooth';
type ToneShape = 'single' | 'dual' | 'rising' | 'falling' | 'sequence';
type ToneSpec = { waveform: Waveform; shape: ToneShape; frequencies: number[]; beepMs: number; count: number; gapMs: number };
type SoundSource =
  | { kind: 'base'; base: 'ok' | 'anomaly' | 'error' }
  | { kind: 'tone'; tone: ToneSpec }
  | { kind: 'system'; uri: string; title: string }   // suoneria scelta dal selettore Android
  | { kind: 'file'; uri: string; title: string }     // file copiato nell'app
  | { kind: 'none' };
type SoundChoice = { source: SoundSource; vibrate: boolean };
type SoundSettings = {
  version: 1; volume: number; channel: 'media' | 'notification' | 'alarm'; maxMs: number;
  base: Record<'ok' | 'anomaly' | 'error', SoundChoice>;   // mai 'base' dentro i suoni base
  events: Record<string, SoundChoice>;                   // solo le scelte diverse dal predefinito
};
```

- Chiavi degli eventi: `scanner.camera`, `scanner.nfc`, `scanner.unknown`, `scanner.fragile`, `tag.written`,
  `tag.failed`, `place.read`, `place.unknown`, `notify.battery`, `tpl.<modello>.ok|anomaly|error`,
  `auto.<idAutomazione>.<idPasso>.ok|error`.
- Ordine di ricerca: passo dell'automazione → suono base. Modello pronto → suono base. Evento → suono base.
- Le scelte dei passi stanno in questa mappa, non dentro l'automazione: l'automazione condivisa non si porta dietro i
  suoni di un telefono. Un'automazione o un passo cancellati lasciano chiavi orfane, che la schermata ignora e il
  salvataggio successivo toglie.
- Salvate in AsyncStorage come `HardwareConfigContext`: chiave `furinventory_sound_settings:<spazio>`.

### 5. Schermata

Impostazioni → **Suoni e notifiche**: in alto volume, canale e i tre suoni base con «Prova»; sotto gli eventi divisi
per gruppo. Toccando un evento si apre la scheda con la scelta (Suono base / Tono / Suono del telefono / File /
Nessuno), i campi del tono e «Prova».

### 6. Tecnica

- I campioni del tono li calcola una funzione pura in TypeScript (`utils/tone.ts`, test jest), con attacco e
  rilascio di 5 ms contro i clic.
- Su Android un piccolo modulo nativo Kotlin nell'app (`SyncroSound`, nessuna libreria nuova): tiene in memoria i
  toni già calcolati per chiave e li suona con `AudioTrack` (i campioni passano dal ponte solo quando cambia
  un'impostazione, non a ogni lettura); apre il selettore `RingtoneManager`; suona gli URI con `MediaPlayer`.
- Sul web gli stessi campioni con Web Audio.
- `soundService.play('scanner.camera')` sostituisce le chiamate di oggi; `playSuccess` e le altre restano come
  scorciatoie verso OK, Anomalia, Errore.
- Primo passo dopo il sì: un APK di prova col solo modulo e un tono, per vedere che `SyncroSound` esiste nella release.

## Decisioni aperte (per l'utente)

1. Approvazione della proposta.
2. «Notifiche»: quali eventi intende (batteria bassa, chat, promemoria a data e ora, altro)?
3. Errore: 3000 Hz come l'OK o più basso?
