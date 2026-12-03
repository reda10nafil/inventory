// Suoni e notifiche (30/11, richiesta dell'utente): una libreria di suoni creati dall'utente (toni generati, suoni
// del telefono, file audio) e la loro assegnazione a ogni evento dell'app, come i profili beep dei palmari.
// Funzioni pure: il suono lo fa `services/SoundService.ts`, la schermata è `src/screens/settings/SoundsScreen.tsx`.

import { sanitizeTone, toneDurationMs, describeTone, type ToneSpec } from './tone';

export type SoundSource =
  | { kind: 'tone'; tone: ToneSpec }
  /** Suoneria, notifica o allarme scelti dal selettore di Android (anche quelli Samsung). */
  | { kind: 'system'; uri: string; title: string }
  /** File audio scelto dal telefono e copiato nella cartella dell'app. */
  | { kind: 'file'; uri: string; title: string };

export interface SoundDef {
  id: string;
  name: string;
  source: SoundSource;
  vibrate: boolean;
  /** Per suoni del telefono e file: per quanto tempo suonano al massimo (ms). I toni durano quanto i loro beep. */
  maxMs: number;
}

export type Channel = 'media' | 'notification' | 'alarm';

export interface SoundSettings {
  version: 1;
  /** Interruttore generale: spento, nessun suono (la vibrazione resta se il suono la chiede). */
  enabled: boolean;
  /** Volume dei toni, 0..1. */
  volume: number;
  channel: Channel;
  sounds: SoundDef[];
  /** Evento → id del suono, oppure `NONE`. Gli eventi senza voce usano il loro suono predefinito. */
  assign: Record<string, string>;
}

export const NONE = 'none';
export type BaseSoundId = 'ok' | 'anomaly' | 'error' | 'message' | 'call';
export const BASE_IDS: BaseSoundId[] = ['ok', 'anomaly', 'error', 'message', 'call'];

export const CHANNELS: { id: Channel; label: string; hint: string }[] = [
  { id: 'media', label: 'Media', hint: 'Si regola coi tasti del volume' },
  { id: 'notification', label: 'Notifiche', hint: 'Tace col telefono in silenzioso' },
  { id: 'alarm', label: 'Allarme', hint: 'Suona anche in silenzioso' },
];

export const MAX_PLAY_MS = { min: 300, max: 30000, default: 3000 };

/** I tre suoni pronti, come li ha chiesti l'utente il 30/11. Si modificano ma non si cancellano: sono il ripiego
 *  di ogni evento. */
export const BASE_SOUNDS: SoundDef[] = [
  {
    id: 'ok',
    name: 'OK',
    source: { kind: 'tone', tone: { waveform: 'sine', notes: [{ hz: [3000], ms: 350, gapMs: 100 }], repeat: 1 } },
    vibrate: false,
    maxMs: MAX_PLAY_MS.default,
  },
  {
    id: 'anomaly',
    name: 'Anomalia',
    source: { kind: 'tone', tone: { waveform: 'sine', notes: [{ hz: [3000], ms: 350, gapMs: 100 }], repeat: 2 } },
    vibrate: true,
    maxMs: MAX_PLAY_MS.default,
  },
  {
    id: 'error',
    name: 'Errore',
    source: { kind: 'tone', tone: { waveform: 'sine', notes: [{ hz: [3000], ms: 800, gapMs: 100 }], repeat: 1 } },
    vibrate: true,
    maxMs: MAX_PLAY_MS.default,
  },
  // 3/12, richiesta dell'utente: la chat ha i suoi suoni, morbidi e diversi dai beep del lavoro (3000 Hz), così si
  // capisce subito che è un collega e non lo scanner.
  {
    id: 'message',
    name: 'Messaggio',
    source: { kind: 'tone', tone: { waveform: 'sine', notes: [{ hz: [1320], ms: 90, gapMs: 40 }, { hz: [1760], ms: 160, gapMs: 100 }], repeat: 1 } },
    vibrate: true,
    maxMs: MAX_PLAY_MS.default,
  },
  {
    id: 'call',
    name: 'Chiamata',
    source: { kind: 'tone', tone: { waveform: 'sine', notes: [{ hz: [880, 1320], ms: 400, gapMs: 200 }, { hz: [880, 1320], ms: 400, gapMs: 1200 }], repeat: 3 } },
    vibrate: true,
    maxMs: MAX_PLAY_MS.default,
  },
];

export const isBaseSound = (id: string): id is BaseSoundId => (BASE_IDS as string[]).includes(id);

// ── Eventi ──────────────────────────────────────────────────

export interface SoundEvent {
  key: string;
  label: string;
  def: BaseSoundId;
}

export interface SoundEventGroup {
  id: string;
  title: string;
  /** riga sotto il titolo, anche a gruppo chiuso: dice cosa c'è dentro */
  hint?: string;
  events: SoundEvent[];
}

/** Modelli pronti delle automazioni (id come in `AutomationsScreen`). */
export const TEMPLATES: { id: string; title: string }[] = [
  { id: 'batch_move', title: 'Spostamento rapido' },
  { id: 'scan_sell', title: 'Vendita flash' },
  { id: 'audit', title: 'Audit posizione' },
  { id: 'count', title: 'Conta magazzino' },
  { id: 'tagging', title: 'Tagging di massa' },
];

const TEMPLATE_OUTCOMES: { suffix: BaseSoundId; label: string }[] = [
  { suffix: 'ok', label: 'Passo riuscito' },
  { suffix: 'anomaly', label: 'Avviso' },
  { suffix: 'error', label: 'Errore' },
];

export const templateKey = (templateId: string, outcome: BaseSoundId) => `tpl.${templateId}.${outcome}`;

export const EVENT_GROUPS: SoundEventGroup[] = [
  {
    id: 'scanner',
    title: 'Scanner',
    events: [
      { key: 'scanner.camera', label: 'Codice letto con la fotocamera', def: 'ok' },
      { key: 'scanner.nfc', label: 'Tag NFC letto', def: 'ok' },
      { key: 'scanner.fragile', label: 'Prodotto fragile', def: 'anomaly' },
      { key: 'scanner.unknown', label: 'Codice non riconosciuto', def: 'error' },
    ],
  },
  {
    id: 'tag',
    title: 'Tag NFC',
    events: [
      { key: 'tag.written', label: 'Tag scritto o registrato', def: 'ok' },
      { key: 'tag.failed', label: 'Scrittura non riuscita', def: 'error' },
    ],
  },
  {
    id: 'place',
    title: 'Scaffali e posizioni',
    events: [
      { key: 'place.read', label: 'Scaffale o posizione letti', def: 'ok' },
      { key: 'place.unknown', label: 'Posizione non trovata', def: 'error' },
    ],
  },
  // 3/12: prima c'era solo «Notifiche» con la batteria, chiuso: l'utente sentiva il doppio beep e non sapeva da dove
  // venisse. Ora i gruppi dicono cosa c'è dentro anche da chiusi.
  {
    id: 'chat',
    title: 'Chat',
    hint: 'Messaggi dei colleghi e chiamate',
    events: [
      { key: 'chat.message', label: 'Messaggio da un collega', def: 'message' },
      { key: 'chat.group', label: 'Messaggio in un gruppo', def: 'message' },
      { key: 'chat.call', label: 'Chiamata in arrivo (quando ci saranno le chiamate)', def: 'call' },
    ],
  },
  {
    id: 'notify',
    title: 'Avvisi del telefono',
    hint: 'Batteria bassa (sotto il 15%, senza caricatore)',
    events: [{ key: 'notify.battery', label: 'Batteria bassa', def: 'anomaly' }],
  },
  ...TEMPLATES.map((tpl) => ({
    id: `tpl.${tpl.id}`,
    title: tpl.title,
    events: TEMPLATE_OUTCOMES.map((o) => ({ key: templateKey(tpl.id, o.suffix), label: o.label, def: o.suffix })),
  })),
];

const EVENT_DEFAULTS: Record<string, BaseSoundId> = Object.fromEntries(
  EVENT_GROUPS.flatMap((g) => g.events.map((e) => [e.key, e.def])),
);

// ── Automazioni dell'utente: un suono per esito di ogni passo ─────

export type StepSoundOutcome = 'ok' | 'error';
export const stepKey = (automationId: string, stepId: string, outcome: StepSoundOutcome) => `auto.${automationId}.${stepId}.${outcome}`;
/** Fine del giro (si torna a leggere il prossimo prodotto) o automazione completata. */
export const automationDoneKey = (automationId: string) => `auto.${automationId}.done`;

/** Predefinito di un passo: una lettura riuscita fa OK; un passo d'azione riuscito (sposta, vendi, tag, campo) è muto,
 *  perché arriva subito dopo il beep della lettura e due OK di fila sembrerebbero un avviso. Errore sempre Errore. */
export function stepDefault(isScanStep: boolean, outcome: StepSoundOutcome): string {
  return outcome === 'ok' && !isScanStep ? NONE : outcome;
}

/** Suono predefinito di un evento qualunque, anche di un'automazione o di un evento che questa versione non conosce.
 *  La fine del giro di un'automazione è muta: il beep l'ha già fatto la lettura. */
export function defaultSoundFor(key: string): string {
  if (EVENT_DEFAULTS[key]) return EVENT_DEFAULTS[key];
  if (/^auto\..+\.done$/.test(key)) return NONE;
  if (key.endsWith('.error')) return 'error';
  if (key.endsWith('.anomaly')) return 'anomaly';
  return 'ok';
}

// ── Impostazioni ───────────────────────────────────────────

export function defaultSettings(): SoundSettings {
  return {
    version: 1,
    enabled: true,
    volume: 1,
    channel: 'media',
    sounds: BASE_SOUNDS.map((s) => clone(s)),
    assign: {},
  };
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');

function sanitizeSource(raw: any): SoundSource | null {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.kind === 'tone') return { kind: 'tone', tone: sanitizeTone(raw.tone) };
  if ((raw.kind === 'system' || raw.kind === 'file') && str(raw.uri)) {
    return { kind: raw.kind, uri: str(raw.uri), title: str(raw.title) || 'Suono' };
  }
  return null;
}

function sanitizeSound(raw: any): SoundDef | null {
  if (!raw || typeof raw !== 'object' || !str(raw.id)) return null;
  const source = sanitizeSource(raw.source);
  if (!source) return null;
  const maxMs = typeof raw.maxMs === 'number' && Number.isFinite(raw.maxMs) ? raw.maxMs : MAX_PLAY_MS.default;
  return {
    id: str(raw.id),
    name: str(raw.name).trim() || 'Suono',
    source,
    vibrate: raw.vibrate === true,
    maxMs: Math.round(Math.min(MAX_PLAY_MS.max, Math.max(MAX_PLAY_MS.min, maxMs))),
  };
}

/** Impostazioni valide da quello che c'è in memoria (anche vuoto, rovinato o di una versione diversa).
 *  I tre suoni pronti ci sono sempre, in testa; un'assegnazione a un suono che non c'è più si toglie. */
export function sanitizeSettings(raw: unknown): SoundSettings {
  const base = defaultSettings();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as any;
  const seen = new Set<string>();
  const loaded: SoundDef[] = [];
  for (const item of Array.isArray(r.sounds) ? r.sounds : []) {
    const s = sanitizeSound(item);
    if (s && !seen.has(s.id)) {
      seen.add(s.id);
      loaded.push(s);
    }
  }
  const sounds = [
    ...BASE_IDS.map((id) => loaded.find((s) => s.id === id) ?? clone(BASE_SOUNDS.find((b) => b.id === id)!)),
    ...loaded.filter((s) => !isBaseSound(s.id)),
  ];
  const ids = new Set(sounds.map((s) => s.id));
  const assign: Record<string, string> = {};
  if (r.assign && typeof r.assign === 'object') {
    for (const [k, v] of Object.entries(r.assign)) {
      if (typeof v === 'string' && (v === NONE || ids.has(v))) assign[k] = v;
    }
  }
  const volume = typeof r.volume === 'number' && Number.isFinite(r.volume) ? Math.min(1, Math.max(0, r.volume)) : base.volume;
  const channel = CHANNELS.some((c) => c.id === r.channel) ? (r.channel as Channel) : base.channel;
  return { version: 1, enabled: r.enabled !== false, volume, channel, sounds, assign };
}

/** Id del suono assegnato all'evento (`NONE` se muto). `def`: il predefinito, se non è quello della chiave
 *  (passi delle automazioni, `stepDefault`). */
export function assignedSoundId(settings: SoundSettings, key: string, def: string = defaultSoundFor(key)): string {
  const id = settings.assign[key];
  if (id === NONE) return NONE;
  if (id && settings.sounds.some((s) => s.id === id)) return id;
  return def;
}

/** Il suono da fare per un evento, o `null` se l'evento è senza suono. */
export function resolveSound(settings: SoundSettings, key: string, def: string = defaultSoundFor(key)): SoundDef | null {
  const id = assignedSoundId(settings, key, def);
  if (id === NONE) return null;
  return settings.sounds.find((s) => s.id === id) ?? null;
}

/** Assegna un suono a un evento; il suono predefinito non si scrive (l'evento segue i cambi dei predefiniti). */
export function assignSound(settings: SoundSettings, key: string, soundId: string, def: string = defaultSoundFor(key)): SoundSettings {
  const assign = { ...settings.assign };
  if (soundId === def) delete assign[key];
  else assign[key] = soundId;
  return { ...settings, assign };
}

/** Aggiunge o sostituisce un suono della libreria. */
export function upsertSound(settings: SoundSettings, sound: SoundDef): SoundSettings {
  const clean = sanitizeSound(sound);
  if (!clean) return settings;
  const exists = settings.sounds.some((s) => s.id === clean.id);
  const sounds = exists ? settings.sounds.map((s) => (s.id === clean.id ? clean : s)) : [...settings.sounds, clean];
  return { ...settings, sounds };
}

/** Toglie un suono creato dall'utente; gli eventi che lo usavano tornano al loro predefinito. I tre pronti restano. */
export function removeSound(settings: SoundSettings, id: string): SoundSettings {
  if (isBaseSound(id)) return settings;
  const assign = Object.fromEntries(Object.entries(settings.assign).filter(([, v]) => v !== id));
  return { ...settings, sounds: settings.sounds.filter((s) => s.id !== id), assign };
}

/** Riporta un suono pronto ai valori di fabbrica. */
export function resetBaseSound(settings: SoundSettings, id: BaseSoundId): SoundSettings {
  const fresh = clone(BASE_SOUNDS.find((b) => b.id === id)!);
  return { ...settings, sounds: settings.sounds.map((s) => (s.id === id ? fresh : s)) };
}

/** Eventi che usano un suono (per avvisare prima di cancellarlo). */
export function eventsUsing(settings: SoundSettings, id: string): string[] {
  return Object.entries(settings.assign)
    .filter(([, v]) => v === id)
    .map(([k]) => k);
}

/** Toglie le scelte dei passi e delle automazioni cancellati. */
export function pruneAutomationSounds(
  settings: SoundSettings,
  automations: { id: string; steps: { id: string }[] }[],
): SoundSettings {
  const live = new Set<string>();
  for (const a of automations) {
    live.add(automationDoneKey(a.id));
    for (const st of a.steps) {
      live.add(stepKey(a.id, st.id, 'ok'));
      live.add(stepKey(a.id, st.id, 'error'));
    }
  }
  const assign = Object.fromEntries(Object.entries(settings.assign).filter(([k]) => !k.startsWith('auto.') || live.has(k)));
  return Object.keys(assign).length === Object.keys(settings.assign).length ? settings : { ...settings, assign };
}

/** Durata di un suono in ms: i beep per i toni, il massimo scelto per suoni del telefono e file. */
export function soundDurationMs(sound: SoundDef): number {
  return sound.source.kind === 'tone' ? toneDurationMs(sound.source.tone) : sound.maxMs;
}

/** Riga di descrizione nell'elenco della libreria. */
export function describeSound(sound: SoundDef): string {
  const s = sound.source;
  const what =
    s.kind === 'tone'
      ? describeTone(s.tone)
      : `${s.kind === 'system' ? 'Suono del telefono' : 'File'}: ${s.title} · max ${(sound.maxMs / 1000).toLocaleString('it-IT')} s`;
  return sound.vibrate ? `${what} · vibra` : what;
}

/** Id nuovo per un suono creato dall'utente. */
export function newSoundId(settings: SoundSettings, now = Date.now()): string {
  let id = `s${now.toString(36)}`;
  let n = 1;
  while (settings.sounds.some((s) => s.id === id)) id = `s${now.toString(36)}${n++}`;
  return id;
}
