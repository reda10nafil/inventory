// Suoni e notifiche (30/11, richiesta dell'utente): toni generati come sui palmari e sugli scanner industriali.
// Funzioni pure: dalla descrizione del tono ai campioni PCM a 16 bit, senza file. Il suono vero lo fa
// `services/SoundService.ts` (AudioTrack su Android, Web Audio sul web).
//
// Un tono è una lista di beep («note»), ripetuta quante volte si vuole. Ogni beep ha:
// - una o più frequenze suonate insieme (accordo, multifrequenza);
// - se serve, una frequenza d'arrivo: il beep scivola verso l'alto (crescente) o verso il basso (decrescente);
// - durata e pausa dopo.
// Beep diversi uno dopo l'altro fanno le frequenze a gradini (1500 → 2500 → 3000 Hz, 700 → 400 Hz).
// La forma d'onda vale per tutto il suono; «Banda larga» è un fruscio filtrato attorno alla frequenza, come lo
// «squawk» degli allarmi.
//
// Volume (30/11, «a 4 metri non si sente»): ogni beep si porta al massimo (picco a fondo scala) prima del volume
// scelto; quadra e dente di sega non si abbassano più. Campioni a 48 kHz, la frequenza nativa del telefono: serve al
// canale veloce di Android (vedi `SyncroSoundModule.kt`) e a 22 kHz le armoniche della quadra a 3000 Hz sopra gli
// 11 kHz si perdevano o tornavano indietro come note false.

export type Waveform = 'sine' | 'square' | 'triangle' | 'sawtooth' | 'noise';

export interface ToneNote {
  /** Hz suonati insieme: uno = beep semplice, più di uno = accordo. */
  hz: number[];
  /** Se c'è, la prima frequenza scivola fino a qui durante il beep (le altre la seguono in proporzione). */
  glideTo?: number;
  /** Durata del beep, millisecondi. */
  ms: number;
  /** Pausa dopo il beep, millisecondi. */
  gapMs: number;
}

export interface ToneSpec {
  waveform: Waveform;
  notes: ToneNote[];
  /** Quante volte suona l'intera lista di beep. */
  repeat: number;
}

export const WAVEFORMS: { id: Waveform; label: string; hint: string }[] = [
  { id: 'square', label: 'Quadra', hint: 'Il beep dei palmari: secco, buca il rumore' },
  { id: 'sine', label: 'Sinusoidale', hint: 'Pulito e morbido, stanca meno' },
  { id: 'triangle', label: 'Triangolare', hint: 'Tra sinusoidale e quadra' },
  { id: 'sawtooth', label: 'Dente di sega', hint: 'Ronzante, stridente' },
  { id: 'noise', label: 'Banda larga', hint: 'Fruscio attorno alla frequenza: per errori gravi e allarmi' },
];

export const TONE_LIMITS = {
  minHz: 100,
  maxHz: 8000,
  minBeepMs: 20,
  maxBeepMs: 5000,
  maxGapMs: 5000,
  maxNotes: 16,
  maxChord: 4,
  maxRepeat: 20,
  /** Durata totale massima di un tono: oltre, il tono si taglia. */
  maxTotalMs: 15000,
};

export const SAMPLE_RATE = 48000;
/** Attacco e rilascio di ogni beep: tolgono il «clic» all'inizio e alla fine. */
const RAMP_MS = 4;
/** Larghezza della banda del fruscio (Q del filtro: più basso = più largo). */
const NOISE_Q = 1.1;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const hzOk = (v: unknown) => Math.round(clamp(num(v, 3000), TONE_LIMITS.minHz, TONE_LIMITS.maxHz));

export const DEFAULT_NOTE: ToneNote = { hz: [3000], ms: 300, gapMs: 100 };

function sanitizeNote(raw: any): ToneNote | null {
  if (!raw || typeof raw !== 'object') return null;
  const hz = (Array.isArray(raw.hz) ? raw.hz : [])
    .filter((f: unknown) => typeof f === 'number' && Number.isFinite(f))
    .map(hzOk)
    .slice(0, TONE_LIMITS.maxChord);
  if (!hz.length) return null;
  const note: ToneNote = {
    hz,
    ms: Math.round(clamp(num(raw.ms, 300), TONE_LIMITS.minBeepMs, TONE_LIMITS.maxBeepMs)),
    gapMs: Math.round(clamp(num(raw.gapMs, 100), 0, TONE_LIMITS.maxGapMs)),
  };
  if (typeof raw.glideTo === 'number' && Number.isFinite(raw.glideTo)) {
    const g = hzOk(raw.glideTo);
    if (g !== hz[0]) note.glideTo = g;
  }
  return note;
}

/** Toni salvati prima del 30/11 pomeriggio: forma {shape, frequencies, beepMs, count, gapMs}. */
function fromLegacy(r: any): ToneSpec {
  const freqs: number[] = (Array.isArray(r.frequencies) ? r.frequencies : [])
    .filter((f: unknown) => typeof f === 'number' && Number.isFinite(f))
    .map(hzOk);
  const f = freqs.length ? freqs : [3000];
  const ms = num(r.beepMs, 300);
  const gapMs = num(r.gapMs, 100);
  const count = Math.round(clamp(num(r.count, 1), 1, TONE_LIMITS.maxRepeat));
  const lo = Math.min(...f);
  const hi = Math.max(...f);
  let notes: any[];
  let repeat = count;
  switch (r.shape) {
    case 'dual':
      notes = [{ hz: f, ms, gapMs }];
      break;
    case 'rising':
      notes = [{ hz: [lo], glideTo: hi, ms, gapMs }];
      break;
    case 'falling':
      notes = [{ hz: [hi], glideTo: lo, ms, gapMs }];
      break;
    case 'sequence':
      notes = Array.from({ length: Math.min(count, TONE_LIMITS.maxNotes) }, (_, i) => ({ hz: [f[i % f.length]], ms, gapMs }));
      repeat = 1;
      break;
    default:
      notes = [{ hz: [f[0]], ms, gapMs }];
  }
  return { waveform: r.waveform, notes, repeat } as ToneSpec;
}

/** Un tono valido da qualunque dato salvato o scritto a mano: valori fuori misura riportati nei limiti. */
export function sanitizeTone(input: unknown): ToneSpec {
  const raw: any = input && typeof input === 'object' ? input : {};
  const r: any = Array.isArray(raw.notes) ? raw : raw.frequencies || raw.shape ? fromLegacy(raw) : {};
  const waveform = WAVEFORMS.some((w) => w.id === r.waveform) ? (r.waveform as Waveform) : 'square';
  const notes = (Array.isArray(r.notes) ? r.notes : [])
    .map(sanitizeNote)
    .filter((n: ToneNote | null): n is ToneNote => !!n)
    .slice(0, TONE_LIMITS.maxNotes);
  return {
    waveform,
    notes: notes.length ? notes : [{ ...DEFAULT_NOTE, hz: [...DEFAULT_NOTE.hz] }],
    repeat: Math.round(clamp(num(r.repeat, 1), 1, TONE_LIMITS.maxRepeat)),
  };
}

/** Durata totale del tono in millisecondi (beep e pause, senza la pausa dopo l'ultimo beep), tagliata al massimo. */
export function toneDurationMs(spec: ToneSpec): number {
  const s = sanitizeTone(spec);
  const cycle = s.notes.reduce((a, n) => a + n.ms + n.gapMs, 0);
  const last = s.notes[s.notes.length - 1].gapMs;
  return Math.min(TONE_LIMITS.maxTotalMs, s.repeat * cycle - last);
}

function polyBlep(t: number, dt: number): number {
  if (dt <= 0) return 0;
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

/** Valore dell'onda in [-1, 1] alla fase `phase` (in giri: 0..1). `dt` (frequenza / campionamento) smussa i
 *  salti di quadra e dente di sega, così non nascono note false. Il fruscio non è periodico: qui vale 0. */
export function waveAt(waveform: Waveform, phase: number, dt = 0): number {
  const p = phase - Math.floor(phase);
  switch (waveform) {
    case 'square': {
      const q = p + 0.5 - Math.floor(p + 0.5);
      return (p < 0.5 ? 1 : -1) + polyBlep(p, dt) - polyBlep(q, dt);
    }
    case 'triangle':
      return p < 0.5 ? 4 * p - 1 : 3 - 4 * p;
    case 'sawtooth':
      return 2 * p - 1 - polyBlep(p, dt);
    case 'noise':
      return 0;
    default:
      return Math.sin(2 * Math.PI * p);
  }
}

/** Frequenze del beep all'istante `t` (0..1 della sua durata). */
export function noteFrequenciesAt(note: ToneNote, t: number): number[] {
  if (!note.glideTo) return note.hz;
  const f0 = note.hz[0];
  const ratio = (f0 + (note.glideTo - f0) * t) / f0;
  return note.hz.map((f) => f * ratio);
}

/** Campioni PCM a 16 bit, mono. `volume` 0..1. Ogni beep arriva a fondo scala, poi si applica il volume. */
export function renderTone(raw: ToneSpec, volume = 1, sampleRate = SAMPLE_RATE): Int16Array {
  const spec = sanitizeTone(raw);
  const total = Math.round((toneDurationMs(spec) * sampleRate) / 1000);
  const buf = new Float32Array(total);
  const rampN = Math.max(1, Math.round((RAMP_MS * sampleRate) / 1000));
  const noise = spec.waveform === 'noise';
  let seed = 0x5eed;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
  let pos = 0;
  for (let r = 0; r < spec.repeat && pos < total; r += 1) {
    for (const note of spec.notes) {
      if (pos >= total) break;
      const n = Math.round((note.ms * sampleRate) / 1000);
      const start = pos;
      const phases = note.hz.map(() => 0);
      // filtro passa-banda (RBJ) per il fruscio, uno per frequenza
      const bp = note.hz.map(() => ({ x1: 0, x2: 0, y1: 0, y2: 0 }));
      for (let i = 0; i < n && pos < total; i += 1, pos += 1) {
        const freqs = noteFrequenciesAt(note, n > 1 ? i / (n - 1) : 0);
        let v = 0;
        if (noise) {
          const x = rand();
          for (let k = 0; k < freqs.length; k += 1) {
            const w0 = (2 * Math.PI * Math.min(freqs[k], sampleRate * 0.45)) / sampleRate;
            const alpha = Math.sin(w0) / (2 * NOISE_Q);
            const a0 = 1 + alpha;
            const s = bp[k];
            const y = (alpha * x - alpha * s.x2 + 2 * Math.cos(w0) * s.y1 - (1 - alpha) * s.y2) / a0;
            s.x2 = s.x1;
            s.x1 = x;
            s.y2 = s.y1;
            s.y1 = y;
            v += y;
          }
        } else {
          for (let k = 0; k < freqs.length; k += 1) {
            const dt = freqs[k] / sampleRate;
            v += waveAt(spec.waveform, phases[k], dt);
            phases[k] += dt;
          }
        }
        buf[pos] = v * Math.min(1, i / rampN, (n - 1 - i) / rampN);
      }
      // ogni beep al massimo: accordi e fruscio non restano più bassi dei beep semplici
      let peak = 0;
      let sq = 0;
      for (let i = start; i < pos; i += 1) {
        const a = Math.abs(buf[i]);
        if (a > peak) peak = a;
        sq += buf[i] * buf[i];
      }
      if (peak > 0) {
        // il fruscio ha picchi rari: si guarda la media, poi si taglia a fondo scala (suona più pieno)
        const rms = Math.sqrt(sq / Math.max(1, pos - start));
        const gain = noise ? Math.min(3 / peak, 0.5 / Math.max(rms, 1e-9)) : 1 / peak;
        for (let i = start; i < pos; i += 1) buf[i] = clamp(buf[i] * gain, -1, 1);
      }
      pos += Math.round((note.gapMs * sampleRate) / 1000);
    }
  }
  const out = new Int16Array(total);
  const amp = 32767 * clamp(volume, 0, 1);
  for (let i = 0; i < total; i += 1) out[i] = Math.round(buf[i] * amp);
  return out;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Byte in base64, senza dipendere da `btoa` o `Buffer` (che su Hermes non ci sono sempre). */
export function bytesToBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  let s = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
    if (s.length >= 8192) {
      parts.push(s);
      s = '';
    }
  }
  const rest = bytes.length - i;
  if (rest === 1) {
    const n = bytes[i] << 16;
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + '==';
  } else if (rest === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + '=';
  }
  parts.push(s);
  return parts.join('');
}

/** Campioni PCM 16 bit little-endian in base64, come li legge il modulo nativo. */
export function pcmToBase64(samples: Int16Array): string {
  const bytes = new Uint8Array(samples.length * 2);
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i];
    bytes[2 * i] = v & 0xff;
    bytes[2 * i + 1] = (v >> 8) & 0xff;
  }
  return bytesToBase64(bytes);
}

function noteLabel(n: ToneNote): string {
  return n.glideTo ? `${n.hz[0]}→${n.glideTo} Hz` : `${n.hz.join('+')} Hz`;
}

/** Descrizione breve per l'elenco: «3000 Hz · 350 ms», «2 × 3000 Hz · 350 ms, pausa 100 ms»,
 *  «1500, 2500, 3000 Hz · 0,4 s»… */
export function describeTone(raw: ToneSpec): string {
  const s = sanitizeTone(raw);
  const wave = WAVEFORMS.find((w) => w.id === s.waveform)!.label.toLowerCase();
  const times = s.repeat > 1 ? `${s.repeat} × ` : '';
  if (s.notes.length === 1) {
    const n = s.notes[0];
    const gap = s.repeat > 1 ? `, pausa ${n.gapMs} ms` : '';
    return `${times}${noteLabel(n)} · ${n.ms} ms${gap} · ${wave}`;
  }
  const secs = (toneDurationMs(s) / 1000).toLocaleString('it-IT', { maximumFractionDigits: 2 });
  const labels = s.notes.map((n) => noteLabel(n).replace(/ Hz$/, ''));
  return `${times}${labels.join(', ')} Hz · ${secs} s · ${wave}`;
}

/** Modelli da cui partire nell'editor: le logiche dei palmari (gradini, scivolate, accordi, banda larga). */
export const TONE_PRESETS: { id: string; label: string; hint: string; tone: ToneSpec }[] = [
  {
    id: 'beep',
    label: 'Beep',
    hint: 'Un beep secco: lettura buona',
    tone: { waveform: 'square', notes: [{ hz: [3000], ms: 350, gapMs: 100 }], repeat: 1 },
  },
  {
    id: 'double',
    label: 'Doppio beep',
    hint: 'Due beep veloci: guarda lo schermo',
    tone: { waveform: 'square', notes: [{ hz: [3000], ms: 150, gapMs: 80 }], repeat: 2 },
  },
  {
    id: 'steps_up',
    label: 'Gradini su',
    hint: 'Note che salgono: avanti, completato',
    tone: { waveform: 'square', notes: [{ hz: [1500], ms: 110, gapMs: 30 }, { hz: [2500], ms: 110, gapMs: 30 }, { hz: [3000], ms: 200, gapMs: 100 }], repeat: 1 },
  },
  {
    id: 'steps_down',
    label: 'Gradini giù',
    hint: 'Note che scendono: rifiuto, annullato',
    tone: { waveform: 'square', notes: [{ hz: [700], ms: 180, gapMs: 40 }, { hz: [400], ms: 320, gapMs: 100 }], repeat: 1 },
  },
  {
    id: 'glide_up',
    label: 'Scivolata su',
    hint: 'Sale senza stacchi',
    tone: { waveform: 'square', notes: [{ hz: [1200], glideTo: 3200, ms: 300, gapMs: 100 }], repeat: 1 },
  },
  {
    id: 'glide_down',
    label: 'Scivolata giù',
    hint: 'Scende senza stacchi: errore',
    tone: { waveform: 'square', notes: [{ hz: [3000], glideTo: 800, ms: 400, gapMs: 100 }], repeat: 1 },
  },
  {
    id: 'chord',
    label: 'Accordo',
    hint: 'Due note insieme: timbro pieno, si riconosce',
    tone: { waveform: 'square', notes: [{ hz: [2000, 3000], ms: 300, gapMs: 100 }], repeat: 1 },
  },
  {
    id: 'broadband',
    label: 'Banda larga',
    hint: 'Fruscio forte: errore bloccante, allarme',
    tone: { waveform: 'noise', notes: [{ hz: [2500], ms: 250, gapMs: 70 }], repeat: 3 },
  },
  {
    id: 'razz',
    label: 'Ronzio',
    hint: 'Ronzio basso, come l\'errore dei lettori Honeywell',
    tone: { waveform: 'sawtooth', notes: [{ hz: [220, 233], ms: 700, gapMs: 100 }], repeat: 1 },
  },
];
