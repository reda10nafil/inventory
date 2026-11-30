import {
  sanitizeTone, toneDurationMs, waveAt, frequenciesAt, renderTone, pcmToBase64, bytesToBase64, describeTone,
  TONE_LIMITS, type ToneSpec,
} from '../utils/tone';

const tone = (p: Partial<ToneSpec> = {}): ToneSpec => ({
  waveform: 'sine', shape: 'single', frequencies: [3000], beepMs: 350, count: 1, gapMs: 100, ...p,
});

/** Frequenza stimata contando gli attraversamenti dello zero in salita in una finestra. */
function zeroCrossHz(s: Int16Array, from: number, to: number, rate: number): number {
  let n = 0;
  for (let i = from + 1; i < to; i += 1) if (s[i - 1] < 0 && s[i] >= 0) n += 1;
  return (n * rate) / (to - from);
}

describe('tone (Suoni e notifiche)', () => {
  it('sanitizeTone: valori mancanti o fuori misura', () => {
    expect(sanitizeTone(undefined)).toEqual(tone({ beepMs: 300 }));
    const s = sanitizeTone({ waveform: 'boh' as any, shape: 'x' as any, frequencies: [50, 99999, NaN as any], beepMs: 1, count: 99, gapMs: -5 });
    expect(s).toEqual({ waveform: 'sine', shape: 'single', frequencies: [TONE_LIMITS.minHz, TONE_LIMITS.maxHz], beepMs: 20, count: 20, gapMs: 0 });
    expect(sanitizeTone({ frequencies: [] }).frequencies).toEqual([3000]);
  });

  it('i tre predefiniti dell\'utente: durate', () => {
    expect(toneDurationMs(tone())).toBe(350); // OK
    expect(toneDurationMs(tone({ count: 2 }))).toBe(800); // Anomalia: 350 + 100 + 350
    expect(toneDurationMs(tone({ beepMs: 800 }))).toBe(800); // Errore
    expect(toneDurationMs(tone({ beepMs: 5000, count: 20, gapMs: 5000 }))).toBe(TONE_LIMITS.maxTotalMs);
  });

  it('forme d\'onda', () => {
    expect(waveAt('sine', 0.25)).toBeCloseTo(1);
    expect(waveAt('square', 0.1)).toBe(1);
    expect(waveAt('square', 0.6)).toBe(-1);
    expect(waveAt('triangle', 0)).toBe(-1);
    expect(waveAt('triangle', 0.5)).toBe(1);
    expect(waveAt('sawtooth', 0.75)).toBeCloseTo(0.5);
    expect(waveAt('sine', 1.25)).toBeCloseTo(1);
  });

  it('andamenti: singola, multifrequenza, crescente, decrescente, sequenza', () => {
    const f = [1000, 2000, 3000];
    expect(frequenciesAt(tone({ frequencies: f }), 2, 0.5)).toEqual([1000]);
    expect(frequenciesAt(tone({ shape: 'dual', frequencies: f }), 0, 0)).toEqual(f);
    expect(frequenciesAt(tone({ shape: 'rising', frequencies: [3000, 1000] }), 0, 0)).toEqual([1000]);
    expect(frequenciesAt(tone({ shape: 'rising', frequencies: [3000, 1000] }), 0, 1)).toEqual([3000]);
    expect(frequenciesAt(tone({ shape: 'falling', frequencies: [1000, 3000] }), 0, 0)).toEqual([3000]);
    expect(frequenciesAt(tone({ shape: 'falling', frequencies: [1000, 3000] }), 0, 0.5)).toEqual([2000]);
    expect(frequenciesAt(tone({ shape: 'sequence', frequencies: f }), 4, 0)).toEqual([2000]);
  });

  it('renderTone: lunghezza, pause in silenzio, frequenza giusta', () => {
    const rate = 22050;
    const s = renderTone(tone({ count: 2, beepMs: 200, gapMs: 100 }), 1, rate);
    expect(s.length).toBe(Math.round(0.5 * rate));
    // la pausa tra i due beep è silenzio
    const gapStart = Math.round(0.2 * rate) + 2;
    expect(Array.from(s.slice(gapStart, gapStart + 2000)).every((v) => v === 0)).toBe(true);
    // il beep è a 3000 Hz
    expect(zeroCrossHz(s, 500, 4000, rate)).toBeGreaterThan(2950);
    expect(zeroCrossHz(s, 500, 4000, rate)).toBeLessThan(3050);
  });

  it('renderTone: attacco e rilascio senza clic, volume', () => {
    const s = renderTone(tone({ waveform: 'square' }), 1);
    expect(s[0]).toBe(0);
    expect(s[s.length - 1]).toBe(0);
    const loud = Math.max(...Array.from(renderTone(tone(), 1)).map(Math.abs));
    const soft = Math.max(...Array.from(renderTone(tone(), 0.5)).map(Math.abs));
    expect(loud).toBeLessThanOrEqual(32767);
    expect(soft / loud).toBeCloseTo(0.5, 1);
    expect(Math.max(...Array.from(renderTone(tone(), 0)).map(Math.abs))).toBe(0);
  });

  it('renderTone: la sequenza cambia frequenza a ogni beep', () => {
    const rate = 22050;
    const s = renderTone(tone({ shape: 'sequence', frequencies: [1000, 4000], count: 2, beepMs: 200, gapMs: 50 }), 1, rate);
    const second = Math.round(0.25 * rate);
    expect(zeroCrossHz(s, 200, 4000, rate)).toBeCloseTo(1000, -2);
    expect(zeroCrossHz(s, second + 200, second + 4000, rate)).toBeCloseTo(4000, -2);
  });

  it('base64', () => {
    expect(bytesToBase64(new Uint8Array([77, 97, 110]))).toBe('TWFu');
    expect(bytesToBase64(new Uint8Array([77, 97]))).toBe('TWE=');
    expect(bytesToBase64(new Uint8Array([77]))).toBe('TQ==');
    expect(pcmToBase64(new Int16Array([1, -1]))).toBe(bytesToBase64(new Uint8Array([1, 0, 255, 255])));
  });

  it('describeTone', () => {
    expect(describeTone(tone())).toBe('1 × 3000 Hz · 350 ms');
    expect(describeTone(tone({ count: 2 }))).toBe('2 × 3000 Hz · 350 ms, pausa 100 ms');
    expect(describeTone(tone({ shape: 'falling', frequencies: [1000, 3000] }))).toBe('1 × 3000→1000 Hz · 350 ms');
    expect(describeTone(tone({ shape: 'dual', frequencies: [697, 1209] }))).toBe('1 × 697+1209 Hz · 350 ms');
  });
});
