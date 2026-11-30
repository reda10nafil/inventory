// Suoni e notifiche (30/11, richiesta dell'utente): toni generati come sui palmari e sugli scanner industriali.
// Funzioni pure: dalla descrizione del tono ai campioni PCM a 16 bit, senza file. Il suono vero lo fa
// `services/SoundService.ts` (AudioTrack su Android, Web Audio sul web).

export type Waveform = 'sine' | 'square' | 'triangle' | 'sawtooth';
/** single: ogni beep alla prima frequenza; dual: tutte le frequenze insieme (multifrequenza, tipo DTMF);
 *  rising / falling: ogni beep scivola dalla frequenza più bassa alla più alta, o al contrario;
 *  sequence: ogni beep usa la frequenza successiva della lista, poi ricomincia. */
export type ToneShape = 'single' | 'dual' | 'rising' | 'falling' | 'sequence';

export interface ToneSpec {
  waveform: Waveform;
  shape: ToneShape;
  /** Hz, almeno una. */
  frequencies: number[];
  /** Durata di ogni beep, millisecondi. */
  beepMs: number;
  /** Numero di beep. */
  count: number;
  /** Pausa tra un beep e l'altro, millisecondi. */
  gapMs: number;
}

export const WAVEFORMS: { id: Waveform; label: string }[] = [
  { id: 'sine', label: 'Sinusoidale' },
  { id: 'square', label: 'Quadra' },
  { id: 'triangle', label: 'Triangolare' },
  { id: 'sawtooth', label: 'Dente di sega' },
];

export const TONE_SHAPES: { id: ToneShape; label: string; hint: string }[] = [
  { id: 'single', label: 'Singola', hint: 'Una frequenza' },
  { id: 'dual', label: 'Multifrequenza', hint: 'Più frequenze insieme' },
  { id: 'rising', label: 'Crescente', hint: 'Dal grave all\'acuto' },
  { id: 'falling', label: 'Decrescente', hint: 'Dall\'acuto al grave' },
  { id: 'sequence', label: 'Sequenza', hint: 'Un beep per frequenza' },
];

export const TONE_LIMITS = {
  minHz: 100,
  maxHz: 8000,
  minBeepMs: 20,
  maxBeepMs: 5000,
  maxCount: 20,
  maxGapMs: 5000,
  maxFrequencies: 8,
  /** Durata totale massima di un tono: oltre, il tono si taglia. */
  maxTotalMs: 15000,
};

export const SAMPLE_RATE = 22050;
/** Attacco e rilascio di ogni beep: tolgono il «clic» all'inizio e alla fine. */
const RAMP_MS = 5;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Un tono valido da qualunque dato salvato o scritto a mano: valori fuori misura riportati nei limiti. */
export function sanitizeTone(raw: Partial<ToneSpec> | undefined | null): ToneSpec {
  const r = raw ?? {};
  const waveform = WAVEFORMS.some((w) => w.id === r.waveform) ? (r.waveform as Waveform) : 'sine';
  const shape = TONE_SHAPES.some((s) => s.id === r.shape) ? (r.shape as ToneShape) : 'single';
  const freqs = (Array.isArray(r.frequencies) ? r.frequencies : [])
    .map((f) => num(f, NaN))
    .filter((f) => Number.isFinite(f))
    .map((f) => Math.round(clamp(f, TONE_LIMITS.minHz, TONE_LIMITS.maxHz)))
    .slice(0, TONE_LIMITS.maxFrequencies);
  return {
    waveform,
    shape,
    frequencies: freqs.length ? freqs : [3000],
    beepMs: Math.round(clamp(num(r.beepMs, 300), TONE_LIMITS.minBeepMs, TONE_LIMITS.maxBeepMs)),
    count: Math.round(clamp(num(r.count, 1), 1, TONE_LIMITS.maxCount)),
    gapMs: Math.round(clamp(num(r.gapMs, 100), 0, TONE_LIMITS.maxGapMs)),
  };
}

/** Durata totale del tono in millisecondi (beep e pause, senza la pausa dopo l'ultimo), tagliata al massimo. */
export function toneDurationMs(spec: ToneSpec): number {
  const s = sanitizeTone(spec);
  return Math.min(TONE_LIMITS.maxTotalMs, s.count * s.beepMs + (s.count - 1) * s.gapMs);
}

/** Valore dell'onda in [-1, 1] alla fase `phase` (in giri: 0..1). */
export function waveAt(waveform: Waveform, phase: number): number {
  const p = phase - Math.floor(phase);
  switch (waveform) {
    case 'square':
      return p < 0.5 ? 1 : -1;
    case 'triangle':
      return p < 0.5 ? 4 * p - 1 : 3 - 4 * p;
    case 'sawtooth':
      return 2 * p - 1;
    default:
      return Math.sin(2 * Math.PI * p);
  }
}

/** Frequenze del beep `index` (0..count-1) all'istante `t` (0..1 della durata del beep). */
export function frequenciesAt(spec: ToneSpec, index: number, t: number): number[] {
  const f = spec.frequencies;
  switch (spec.shape) {
    case 'dual':
      return f;
    case 'sequence':
      return [f[index % f.length]];
    case 'rising':
    case 'falling': {
      const lo = Math.min(...f);
      const hi = Math.max(...f);
      const [a, b] = spec.shape === 'rising' ? [lo, hi] : [hi, lo];
      return [a + (b - a) * t];
    }
    default:
      return [f[0]];
  }
}

/** Campioni PCM a 16 bit, mono. `volume` 0..1. Le onde quadra e a dente di sega suonano più forti a parità di
 *  ampiezza: si abbassano un po' perché i suoni restino confrontabili. */
export function renderTone(raw: ToneSpec, volume = 1, sampleRate = SAMPLE_RATE): Int16Array {
  const spec = sanitizeTone(raw);
  const total = Math.round((toneDurationMs(spec) * sampleRate) / 1000);
  const out = new Int16Array(total);
  const beepN = Math.round((spec.beepMs * sampleRate) / 1000);
  const gapN = Math.round((spec.gapMs * sampleRate) / 1000);
  const rampN = Math.max(1, Math.round((RAMP_MS * sampleRate) / 1000));
  const loud = spec.waveform === 'square' ? 0.5 : spec.waveform === 'sawtooth' ? 0.6 : 0.9;
  const amp = 32767 * clamp(volume, 0, 1) * loud;
  let pos = 0;
  for (let b = 0; b < spec.count && pos < total; b += 1) {
    // fase per ogni frequenza, accumulata: lo scivolamento delle frequenze resta continuo, senza salti
    const phases = new Array(spec.shape === 'dual' ? spec.frequencies.length : 1).fill(0);
    for (let i = 0; i < beepN && pos < total; i += 1, pos += 1) {
      const freqs = frequenciesAt(spec, b, beepN > 1 ? i / (beepN - 1) : 0);
      let v = 0;
      for (let k = 0; k < freqs.length; k += 1) {
        v += waveAt(spec.waveform, phases[k]);
        phases[k] += freqs[k] / sampleRate;
      }
      v /= freqs.length;
      const env = Math.min(1, i / rampN, (beepN - 1 - i) / rampN);
      out[pos] = Math.round(v * env * amp);
    }
    pos += gapN;
  }
  return out;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Byte in base64, senza dipendere da `btoa` o `Buffer` (che su Hermes non ci sono sempre). */
export function bytesToBase64(bytes: Uint8Array): string {
  let s = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
  }
  const rest = bytes.length - i;
  if (rest === 1) {
    const n = bytes[i] << 16;
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + '==';
  } else if (rest === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + '=';
  }
  return s;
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

/** Descrizione breve per l'elenco: «1 × 3000 Hz · 350 ms», «2 × 3000 Hz · 350 ms, pausa 100 ms»… */
export function describeTone(raw: ToneSpec): string {
  const s = sanitizeTone(raw);
  const lo = Math.min(...s.frequencies);
  const hi = Math.max(...s.frequencies);
  const hz =
    s.shape === 'rising'
      ? `${lo}→${hi} Hz`
      : s.shape === 'falling'
        ? `${hi}→${lo} Hz`
        : s.shape === 'dual'
        ? `${s.frequencies.join('+')} Hz`
        : s.shape === 'sequence'
          ? `${s.frequencies.join(', ')} Hz`
          : `${s.frequencies[0]} Hz`;
  const gap = s.count > 1 ? `, pausa ${s.gapMs} ms` : '';
  return `${s.count} × ${hz} · ${s.beepMs} ms${gap}`;
}
