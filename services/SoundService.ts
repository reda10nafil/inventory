// Suoni e notifiche (30/11, richiesta dell'utente). Prima di oggi i beep non suonavano: dal 1° settembre (commit
// 6ba8575) i file `assets/audio/beep_*.wav` non si caricavano più e restava solo la vibrazione.
// Ora ogni evento ha il suo suono, scelto in Impostazioni › Suoni e notifiche (`utils/soundSettings.ts`):
// - toni generati in JS (`utils/tone.ts`) e suonati dal modulo nativo `SyncroSound` (AudioTrack), che li tiene in
//   memoria per chiave: a ogni lettura passa solo la chiave, non i campioni;
// - suoni del telefono e file con lo stesso modulo, fermati dopo il tempo massimo del suono;
// - sul web, Web Audio; senza modulo nativo, solo la vibrazione.
import { NativeModules, Platform, Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderTone, pcmToBase64, sanitizeTone, SAMPLE_RATE, type ToneSpec } from '../utils/tone';
import {
  defaultSettings, sanitizeSettings, resolveSound, soundDurationMs, type SoundDef, type SoundSettings, type BaseSoundId,
} from '../utils/soundSettings';

export const SOUND_STORAGE_KEY = 'furinventory_sound_settings';

interface NativeSound {
  loadTone(key: string, pcmBase64: string, sampleRate: number): Promise<boolean>;
  hasTone(key: string): Promise<boolean>;
  playTone(key: string, channel: string): Promise<boolean>;
  playUri(uri: string, kind: string, channel: string, volume: number, maxMs: number): Promise<boolean>;
  stop(): void;
  pickSystemSound(type: string, currentUri: string | null): Promise<{ uri: string; title: string } | null>;
}

const Native: NativeSound | undefined = Platform.OS === 'android' ? (NativeModules as any).SyncroSound : undefined;

/** Il modulo nativo c'è (APK Android). Senza, i toni si sentono solo sul web. */
export const nativeSoundAvailable = () => !!Native;

/** Chiave di un tono già calcolato: cambia se cambiano tono o volume. */
function toneKey(tone: ToneSpec, volume: number): string {
  const t = sanitizeTone(tone);
  return `${t.waveform}|${t.shape}|${t.frequencies.join(',')}|${t.beepMs}|${t.count}|${t.gapMs}|${Math.round(volume * 100)}`;
}

/** Vibrazione che segue i beep del tono (al massimo 4 colpi), o un colpo solo per suoni del telefono e file. */
function vibrationPattern(sound: SoundDef): number[] {
  if (sound.source.kind !== 'tone') return [0, 400];
  const t = sanitizeTone(sound.source.tone);
  const on = Math.min(t.beepMs, 600);
  const out = [0];
  for (let i = 0; i < Math.min(t.count, 4); i += 1) {
    if (i > 0) out.push(Math.max(t.gapMs, 60));
    out.push(on);
  }
  return out;
}

let webCtx: any = null;
function playWeb(tone: ToneSpec, volume: number) {
  try {
    const AC = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext;
    if (!AC) return;
    webCtx = webCtx ?? new AC();
    const samples = renderTone(tone, volume, SAMPLE_RATE);
    if (!samples.length) return;
    const buf = webCtx.createBuffer(1, samples.length, SAMPLE_RATE);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) ch[i] = samples[i] / 32768;
    const src = webCtx.createBufferSource();
    src.buffer = buf;
    src.connect(webCtx.destination);
    src.start();
  } catch {
    // il browser non lascia suonare prima di un tocco: niente
  }
}

type Listener = (s: SoundSettings) => void;

class SoundService {
  private settings: SoundSettings = defaultSettings();
  private listeners = new Set<Listener>();
  private loadedKeys = new Set<string>();
  private pending = new Map<string, Promise<boolean>>();
  readonly ready: Promise<void>;

  constructor() {
    this.ready = this.load();
  }

  private async load() {
    try {
      const raw = await AsyncStorage.getItem(SOUND_STORAGE_KEY);
      this.settings = sanitizeSettings(raw ? JSON.parse(raw) : null);
    } catch {
      this.settings = defaultSettings();
    }
    this.prepareAll();
    this.emit();
  }

  getSettings(): SoundSettings {
    return this.settings;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    for (const fn of this.listeners) fn(this.settings);
  }

  async update(next: SoundSettings) {
    this.settings = sanitizeSettings(next);
    this.emit();
    this.prepareAll();
    try {
      await AsyncStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // resta in memoria fino alla prossima apertura
    }
  }

  /** Calcola e passa al modulo nativo i toni della libreria, una volta sola per tono e volume. */
  private prepareAll() {
    if (!Native) return;
    for (const s of this.settings.sounds) {
      if (s.source.kind === 'tone') this.prepare(s.source.tone, this.settings.volume);
    }
  }

  private prepare(tone: ToneSpec, volume: number): Promise<boolean> {
    const key = toneKey(tone, volume);
    if (!Native || this.loadedKeys.has(key)) return Promise.resolve(true);
    const running = this.pending.get(key);
    if (running) return running;
    const p = Native.loadTone(key, pcmToBase64(renderTone(tone, volume)), SAMPLE_RATE)
      .then((ok) => {
        if (ok) this.loadedKeys.add(key);
        return ok;
      })
      .catch(() => false)
      .finally(() => this.pending.delete(key));
    this.pending.set(key, p);
    return p;
  }

  /** Suona un suono della libreria; `force` lo suona anche con i suoni spenti (pulsante «Prova»). */
  async playSound(sound: SoundDef, force = false) {
    const st = this.settings;
    if (sound.vibrate && Platform.OS !== 'web') Vibration.vibrate(vibrationPattern(sound));
    if (!st.enabled && !force) return;
    const src = sound.source;
    try {
      if (src.kind === 'tone') {
        if (Platform.OS === 'web') return playWeb(src.tone, st.volume);
        if (!Native) return;
        const key = toneKey(src.tone, st.volume);
        if (!this.loadedKeys.has(key)) await this.prepare(src.tone, st.volume);
        await Native.playTone(key, st.channel);
        return;
      }
      if (Native) await Native.playUri(src.uri, src.kind, st.channel, st.volume, soundDurationMs(sound));
    } catch (e) {
      console.log('SoundService: suono non riuscito', e);
    }
  }

  /** Fino a quando suona il suono partito per ultimo (ms dall'epoca): serve a `after`. */
  private busyUntil = 0;

  private async start(sound: SoundDef, after: boolean) {
    const now = Date.now();
    const wait = after ? Math.max(0, this.busyUntil - now) : 0;
    this.busyUntil = now + wait + soundDurationMs(sound);
    if (wait) await new Promise((r) => setTimeout(r, wait));
    await this.playSound(sound);
  }

  /** Il suono assegnato a un evento (`utils/soundSettings.ts`: `scanner.camera`, `tpl.audit.error`, passi…).
   *  Un suono nuovo ferma quello di prima, come sui palmari; con `after` aspetta invece che finisca. */
  async play(eventKey: string, opts: { after?: boolean; def?: string } = {}) {
    await this.ready;
    const sound = resolveSound(this.settings, eventKey, opts.def);
    if (sound) await this.start(sound, !!opts.after);
  }

  /** Uno dei tre suoni pronti, senza evento. */
  async playBase(id: BaseSoundId) {
    await this.ready;
    const sound = this.settings.sounds.find((s) => s.id === id);
    if (sound) await this.start(sound, false);
  }

  stop() {
    Native?.stop();
  }

  /** Selettore delle suonerie di Android (anche quelle Samsung). `null` se l'utente annulla o non c'è. */
  async pickSystemSound(type: 'all' | 'ringtone' | 'notification' | 'alarm', currentUri?: string) {
    if (!Native) return null;
    return Native.pickSystemSound(type, currentUri ?? null);
  }

  // ── Scorciatoie di prima, ora sopra i suoni scelti dall'utente ──
  playSuccess() { return this.playBase('ok'); }
  playAnomaly() { return this.playBase('anomaly'); }
  playWarning() { return this.playBase('anomaly'); }
  playBlockingError() { return this.playBase('error'); }
  playError() { return this.playBase('error'); }
  playFragileAlert() { return this.play('scanner.fragile'); }
  playBatteryLow() { return this.play('notify.battery'); }
  playOrderComplete() { return this.playBase('ok'); }
  playUrgentOrder() { return this.playBase('anomaly'); }
}

export const soundService = new SoundService();
