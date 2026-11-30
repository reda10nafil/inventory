import {
  sanitizeTone, toneDurationMs, waveAt, noteFrequenciesAt, renderTone, pcmToBase64, bytesToBase64, describeTone,
  TONE_LIMITS, TONE_PRESETS, SAMPLE_RATE, type ToneSpec, type ToneNote,
} from '../utils/tone';

const note = (p: Partial<ToneNote> = {}): ToneNote => ({ hz: [3000], ms: 350, gapMs: 100, ...p });
const tone = (p: Partial<ToneSpec> = {}): ToneSpec => ({ waveform: 'sine', notes: [note()], repeat: 1, ...p });

/** Frequenza stimata contando gli attraversamenti dello zero in salita in una finestra. */
function zeroCrossHz(s: Int16Array, from: number, to: number, rate: number): number {
  let n = 0;
  for (let i = from + 1; i < to; i += 1) if (s[i - 1] < 0 && s[i] >= 0) n += 1;
  return (n * rate) / (to - from);
}
const peakOf = (s: Int16Array, from = 0, to = s.length) => {
  let p = 0;
  for (let i = from; i < to; i += 1) p = Math.max(p, Math.abs(s[i]));
  return p;
};
const rmsOf = (s: Int16Array, from: number, to: number) => {
  let q = 0;
  for (let i = from; i < to; i += 1) q += s[i] * s[i];
  return Math.sqrt(q / (to - from));
};

describe('tone (Suoni e notifiche)', () => {
  it('sanitizeTone: valori mancanti o fuori misura', () => {
    expect(sanitizeTone(undefined)).toEqual({ waveform: 'square', notes: [{ hz: [3000], ms: 300, gapMs: 100 }], repeat: 1 });
    const s = sanitizeTone({
      waveform: 'boh',
      notes: [{ hz: [50, 99999, NaN, 1000, 2000, 3000], ms: 1, gapMs: -5, glideTo: 50 }, { hz: [] }, null],
      repeat: 99,
    });
    expect(s).toEqual({
      waveform: 'square',
      notes: [{ hz: [TONE_LIMITS.minHz, TONE_LIMITS.maxHz, 1000, 2000], ms: 20, gapMs: 0 }],
      repeat: TONE_LIMITS.maxRepeat,
    });
    // scivolata verso la stessa frequenza = nessuna scivolata
    expect(sanitizeTone(tone({ notes: [note({ glideTo: 3000 })] })).notes[0].glideTo).toBeUndefined();
  });

  it('toni salvati nel formato di prima (andamento, frequenze, numero di beep)', () => {
    const old = { waveform: 'sine', beepMs: 350, gapMs: 100 };
    expect(sanitizeTone({ ...old, shape: 'single', frequencies: [3000], count: 2 })).toEqual(tone({ repeat: 2 }));
    expect(sanitizeTone({ ...old, shape: 'dual', frequencies: [697, 1209], count: 1 }).notes[0].hz).toEqual([697, 1209]);
    expect(sanitizeTone({ ...old, shape: 'falling', frequencies: [1000, 3000], count: 1 }).notes[0]).toEqual(note({ hz: [3000], glideTo: 1000 }));
    const seq = sanitizeTone({ ...old, shape: 'sequence', frequencies: [1000, 2000], count: 3 });
    expect(seq.notes.map((n) => n.hz[0])).toEqual([1000, 2000, 1000]);
    expect(seq.repeat).toBe(1);
  });

  it('durate: i tre predefiniti dell\'utente, gradini e ripetizioni', () => {
    expect(toneDurationMs(tone())).toBe(350); // OK
    expect(toneDurationMs(tone({ repeat: 2 }))).toBe(800); // Anomalia: 350 + 100 + 350
    expect(toneDurationMs(tone({ notes: [note({ ms: 800 })] }))).toBe(800); // Errore
    // 2200 Hz poi 2800 Hz: 100 + 30 + 150 (la pausa dopo l'ultimo non conta)
    expect(toneDurationMs(tone({ notes: [note({ hz: [2200], ms: 100, gapMs: 30 }), note({ hz: [2800], ms: 150, gapMs: 500 })] }))).toBe(280);
    expect(toneDurationMs(tone({ notes: [note({ ms: 5000, gapMs: 5000 })], repeat: 20 }))).toBe(TONE_LIMITS.maxTotalMs);
  });

  it('forme d\'onda', () => {
    expect(waveAt('sine', 0.25)).toBeCloseTo(1);
    expect(waveAt('square', 0.1)).toBe(1);
    expect(waveAt('square', 0.6)).toBe(-1);
    expect(waveAt('triangle', 0)).toBe(-1);
    expect(waveAt('triangle', 0.5)).toBe(1);
    expect(waveAt('sawtooth', 0.75)).toBeCloseTo(0.5);
    expect(waveAt('sine', 1.25)).toBeCloseTo(1);
    // vicino al salto la quadra si smussa (niente note false), lontano resta piena
    expect(Math.abs(waveAt('square', 0.001, 0.0625))).toBeLessThan(1);
    expect(waveAt('square', 0.25, 0.0625)).toBe(1);
  });

  it('scivolate: crescente e decrescente, l\'accordo segue in proporzione', () => {
    expect(noteFrequenciesAt(note({ hz: [1000], glideTo: 3000 }), 0)).toEqual([1000]);
    expect(noteFrequenciesAt(note({ hz: [1000], glideTo: 3000 }), 1)).toEqual([3000]);
    expect(noteFrequenciesAt(note({ hz: [3000], glideTo: 1000 }), 0.5)).toEqual([2000]);
    expect(noteFrequenciesAt(note({ hz: [1000, 1500], glideTo: 2000 }), 1)).toEqual([2000, 3000]);
    expect(noteFrequenciesAt(note({ hz: [697, 1209] }), 0.7)).toEqual([697, 1209]);
  });

  it('renderTone: lunghezza, pause in silenzio, frequenza giusta', () => {
    const rate = 22050;
    const s = renderTone(tone({ notes: [note({ ms: 200, gapMs: 100 })], repeat: 2 }), 1, rate);
    expect(s.length).toBe(Math.round(0.5 * rate));
    const gapStart = Math.round(0.2 * rate) + 2;
    expect(Array.from(s.slice(gapStart, gapStart + 2000)).every((v) => v === 0)).toBe(true);
    expect(zeroCrossHz(s, 500, 4000, rate)).toBeGreaterThan(2950);
    expect(zeroCrossHz(s, 500, 4000, rate)).toBeLessThan(3050);
  });

  it('renderTone: fondo scala per ogni forma d\'onda, accordi compresi; attacco e rilascio senza clic', () => {
    for (const w of ['sine', 'square', 'triangle', 'sawtooth'] as const) {
      const s = renderTone(tone({ waveform: w }), 1);
      expect(s[0]).toBe(0);
      expect(s[s.length - 1]).toBe(0);
      expect(peakOf(s)).toBeGreaterThan(32000);
    }
    expect(peakOf(renderTone(tone({ notes: [note({ hz: [2000, 3000, 4500] })] }), 1))).toBeGreaterThan(32000);
    // la quadra ha più energia della sinusoide (suona più forte)
    const n = Math.round(0.3 * SAMPLE_RATE);
    expect(rmsOf(renderTone(tone({ waveform: 'square' })), 500, n)).toBeGreaterThan(rmsOf(renderTone(tone()), 500, n) * 1.2);
    // volume
    const loud = peakOf(renderTone(tone(), 1));
    expect(peakOf(renderTone(tone(), 0.5)) / loud).toBeCloseTo(0.5, 1);
    expect(peakOf(renderTone(tone(), 0))).toBe(0);
  });

  it('renderTone: gradini, una frequenza per beep (2200 poi 2800 Hz)', () => {
    const rate = 22050;
    const s = renderTone(tone({ notes: [note({ hz: [2200], ms: 200, gapMs: 50 }), note({ hz: [2800], ms: 200 })] }), 1, rate);
    const second = Math.round(0.25 * rate);
    expect(zeroCrossHz(s, 200, 4000, rate)).toBeCloseTo(2200, -2);
    expect(zeroCrossHz(s, second + 200, second + 4000, rate)).toBeCloseTo(2800, -2);
  });

  it('renderTone: banda larga piena e sempre uguale', () => {
    const t = tone({ waveform: 'noise', notes: [note({ hz: [2500], ms: 250 })] });
    const a = renderTone(t, 1);
    expect(Array.from(a)).toEqual(Array.from(renderTone(t, 1))); // stesso suono a ogni lettura
    const n = Math.round(0.25 * SAMPLE_RATE);
    expect(rmsOf(a, 500, n - 500)).toBeGreaterThan(10000);
    expect(peakOf(a)).toBeLessThanOrEqual(32767);
  });

  it('modelli pronti validi e sotto i limiti', () => {
    for (const p of TONE_PRESETS) {
      expect(sanitizeTone(p.tone)).toEqual(p.tone);
      expect(toneDurationMs(p.tone)).toBeLessThan(2000);
    }
  });

  it('base64', () => {
    expect(bytesToBase64(new Uint8Array([77, 97, 110]))).toBe('TWFu');
    expect(bytesToBase64(new Uint8Array([77, 97]))).toBe('TWE=');
    expect(bytesToBase64(new Uint8Array([77]))).toBe('TQ==');
    expect(pcmToBase64(new Int16Array([1, -1]))).toBe(bytesToBase64(new Uint8Array([1, 0, 255, 255])));
    const big = new Uint8Array(30000).map((_, i) => i % 251);
    expect(bytesToBase64(big)).toBe(Buffer.from(big).toString('base64'));
  });

  it('describeTone', () => {
    expect(describeTone(tone())).toBe('3000 Hz · 350 ms · sinusoidale');
    expect(describeTone(tone({ repeat: 2 }))).toBe('2 × 3000 Hz · 350 ms, pausa 100 ms · sinusoidale');
    expect(describeTone(tone({ waveform: 'square', notes: [note({ hz: [3000], glideTo: 1000 })] }))).toBe('3000→1000 Hz · 350 ms · quadra');
    expect(describeTone(tone({ notes: [note({ hz: [697, 1209] })] }))).toBe('697+1209 Hz · 350 ms · sinusoidale');
    expect(describeTone(tone({ waveform: 'noise', notes: [note({ hz: [1500], ms: 100, gapMs: 30 }), note({ hz: [2500], ms: 200 })] }))).toBe(
      '1500, 2500 Hz · 0,33 s · banda larga',
    );
  });
});
