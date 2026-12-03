// Impostazioni › Suoni e notifiche (30/11, richiesta dell'utente). Come sui palmari e nei WMS: una libreria di suoni
// creati dall'utente (toni con onda, frequenze, andamento, durata, numero di beep e pause; suoni del telefono; file
// audio) e l'assegnazione di un suono a ogni evento: Scanner, tag, scaffali, notifiche, modelli pronti e ogni passo
// delle automazioni create dall'utente. «Prova» su ogni suono. Le regole stanno in `utils/soundSettings.ts`, il
// suono in `services/SoundService.ts`.
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as FS from 'expo-file-system/legacy';
import { soundService, nativeSoundAvailable } from '../../../services/SoundService';
import {
  EVENT_GROUPS, CHANNELS, NONE, MAX_PLAY_MS, assignedSoundId, assignSound, upsertSound, removeSound, resetBaseSound,
  isBaseSound, eventsUsing, describeSound, newSoundId, stepKey, automationDoneKey, pruneAutomationSounds,
  defaultSoundFor, stepDefault, type SoundDef, type SoundSettings, type SoundSource,
} from '../../../utils/soundSettings';
import { WAVEFORMS, TONE_LIMITS, TONE_PRESETS, sanitizeTone, toneDurationMs, type ToneNote, type ToneSpec, type Waveform } from '../../../utils/tone';
import { useAutomations, stepMeta } from '../../../contexts/AutomationsContext';
import { isScanStep } from '../../../utils/automationRun';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Backdrop } from '../../../components/ui/Backdrop';
import { GradientFill } from '../../../components/ui/GradientFill';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { withAlpha } from '../../../utils/color';

import { confirm, toast } from '../../../utils/feedback';
function useSoundSettings(): [SoundSettings, (s: SoundSettings) => void] {
  const [s, setS] = useState(soundService.getSettings());
  useEffect(() => {
    void soundService.ready.then(() => setS(soundService.getSettings()));
    return soundService.subscribe(setS);
  }, []);
  return [s, (next) => void soundService.update(next)];
}

const VOLUMES = [0.25, 0.5, 0.75, 1];
const SOURCE_KINDS: { id: SoundSource['kind']; label: string }[] = [
  { id: 'tone', label: 'Tono' },
  { id: 'system', label: 'Del telefono' },
  { id: 'file', label: 'File audio' },
];

const iconOf = (s: SoundDef) => (s.source.kind === 'tone' ? 'graphic-eq' : s.source.kind === 'system' ? 'notifications' : 'music-note');

// ── Bozza del suono in modifica (i numeri restano testo finché si scrive) ──
/** Un beep del tono: frequenze insieme (accordo), scivolata facoltativa, durata e pausa dopo. */
interface NoteDraft {
  hz: string[];
  glide: string;
  ms: string;
  gap: string;
}

const noteDraft = (n: ToneNote): NoteDraft => ({
  hz: n.hz.map(String),
  glide: n.glideTo ? String(n.glideTo) : '',
  ms: String(n.ms),
  gap: String(n.gapMs),
});
const toneDraft = (tone: ToneSpec) => ({ waveform: tone.waveform, notes: tone.notes.map(noteDraft), repeat: String(tone.repeat) });

interface Draft {
  id: string;
  isNew: boolean;
  name: string;
  kind: SoundSource['kind'];
  waveform: Waveform;
  notes: NoteDraft[];
  repeat: string;
  uri: string;
  title: string;
  fileUri: string;
  fileTitle: string;
  maxSec: string;
  vibrate: boolean;
}

function draftOf(s: SoundDef, isNew = false): Draft {
  const tone = s.source.kind === 'tone' ? sanitizeTone(s.source.tone) : sanitizeTone(null);
  return {
    id: s.id,
    isNew,
    name: s.name,
    kind: s.source.kind,
    ...toneDraft(tone),
    uri: s.source.kind === 'system' ? s.source.uri : '',
    title: s.source.kind === 'system' ? s.source.title : '',
    fileUri: s.source.kind === 'file' ? s.source.uri : '',
    fileTitle: s.source.kind === 'file' ? s.source.title : '',
    maxSec: String(s.maxMs / 1000).replace('.', ','),
    vibrate: s.vibrate,
  };
}

const toNum = (v: string) => Number(String(v).replace(',', '.'));

/** Il suono descritto dalla bozza, o il motivo per cui non si può ancora salvare. */
function soundOf(d: Draft): { sound: SoundDef } | { error: string } {
  let source: SoundSource;
  if (d.kind === 'tone') {
    const hzBad = (f: number) => !Number.isFinite(f) || f < TONE_LIMITS.minHz || f > TONE_LIMITS.maxHz;
    const notes: ToneNote[] = [];
    for (const n of d.notes) {
      const hz = n.hz.map(toNum);
      const glide = n.glide.trim() ? toNum(n.glide) : null;
      if (hz.some(hzBad) || (glide !== null && hzBad(glide))) {
        return { error: `Le frequenze vanno da ${TONE_LIMITS.minHz} a ${TONE_LIMITS.maxHz} Hz.` };
      }
      notes.push({ hz, ...(glide !== null ? { glideTo: glide } : null), ms: toNum(n.ms), gapMs: toNum(n.gap) });
    }
    source = { kind: 'tone', tone: sanitizeTone({ waveform: d.waveform, notes, repeat: toNum(d.repeat) }) };
  } else if (d.kind === 'system') {
    if (!d.uri) return { error: 'Scegli un suono del telefono.' };
    source = { kind: 'system', uri: d.uri, title: d.title };
  } else {
    if (!d.fileUri) return { error: 'Scegli un file audio.' };
    source = { kind: 'file', uri: d.fileUri, title: d.fileTitle };
  }
  const sec = toNum(d.maxSec);
  const maxMs = Number.isFinite(sec) ? Math.round(sec * 1000) : MAX_PLAY_MS.default;
  return { sound: { id: d.id, name: d.name.trim() || 'Suono', source, vibrate: d.vibrate, maxMs } };
}

export default function SoundsScreen() {
  const styles = useStyles();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [settings, save] = useSoundSettings();
  const { automations } = useAutomations();
  const [open, setOpen] = useState<Record<string, boolean>>({ scanner: true });
  const [assignKey, setAssignKey] = useState<{ key: string; label: string; def: string } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  // Le scelte dei passi e delle automazioni cancellati si tolgono. Con l'elenco ancora vuoto (in caricamento) no:
  // si perderebbero tutte; le scelte rimaste dopo aver cancellato l'ultima automazione non fanno nulla
  useEffect(() => {
    if (automations.length === 0) return;
    const pruned = pruneAutomationSounds(settings, automations);
    if (pruned !== settings) save(pruned);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [automations, settings]);

  const nameOf = (id: string) => (id === NONE ? 'Nessun suono' : settings.sounds.find((s) => s.id === id)?.name ?? '—');
  const test = (s: SoundDef) => void soundService.playSound(s, true);
  const testEvent = (key: string, def: string) => {
    const id = assignedSoundId(settings, key, def);
    const s = settings.sounds.find((x) => x.id === id);
    if (s) test(s);
  };
  const toggleGroup = (id: string) => setOpen((o) => ({ ...o, [id]: !o[id] }));

  const toggleColors = (value: boolean) => ({
    trackColor: { false: t.colors.checkRing, true: withAlpha(t.colors.accent, 0.502) },
    thumbColor: value ? t.colors.accent : t.colors.textMuted,
  });

  const chip = (key: string, label: string, active: boolean, onPress: () => void) => (
    <Pressable key={key} style={[styles.chip, active && styles.chipActive]} onPress={onPress} accessibilityRole="radio" aria-checked={active} accessibilityLabel={label}>
      {active && <GradientFill gradient={t.gradients.chipActive} style={{ borderRadius: t.radius.chip }} />}
      <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );

  const playButton = (onPress: () => void, label: string) => (
    <Pressable style={styles.playBtn} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      <AppIcon name="play-arrow" size={22} color={t.colors.accentInk} />
    </Pressable>
  );

  const eventRow = (key: string, label: string, def: string = defaultSoundFor(key)) => {
    const id = assignedSoundId(settings, key, def);
    const custom = id !== def;
    return (
      <View key={key} style={styles.row}>
        <Pressable style={styles.rowMain} onPress={() => setAssignKey({ key, label, def })} accessibilityRole="button" accessibilityLabel={`${label}: ${nameOf(id)}. Cambia suono`}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>{label}</Text>
            <Text style={[styles.rowSub, custom && { color: t.colors.accentInk }]}>{nameOf(id)}</Text>
          </View>
          <AppIcon name="chevron-right" size={20} color={t.colors.textMuted} />
        </Pressable>
        {id !== NONE ? playButton(() => testEvent(key, def), `Prova ${label}`) : null}
      </View>
    );
  };

  const groupHeader = (id: string, title: string, sub?: string) => (
    <Pressable style={styles.groupHeader} onPress={() => toggleGroup(id)} accessibilityRole="button" aria-expanded={!!open[id]} accessibilityLabel={title}>
      <View style={styles.rowText}>
        <Text style={styles.groupTitle}>{title}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      <AppIcon name={open[id] ? 'expand-less' : 'expand-more'} size={22} color={t.colors.textMuted} />
    </Pressable>
  );

  const newSound = () => {
    const base = settings.sounds.find((s) => s.id === 'ok')!;
    setDraft(draftOf({ ...base, id: newSoundId(settings), name: `Suono ${settings.sounds.length + 1}`, vibrate: false }, true));
  };

  const templateGroups = EVENT_GROUPS.filter((g) => g.id.startsWith('tpl.'));
  const appGroups = EVENT_GROUPS.filter((g) => !g.id.startsWith('tpl.'));

  return (
    <View style={styles.container}>
      <Backdrop />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: t.spacing.screenPadding, paddingTop: 16, paddingBottom: insets.bottom + 24, gap: 12 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Generale */}
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Suoni attivi</Text>
              <Text style={styles.rowSub}>{settings.enabled ? 'Ogni evento fa il suo suono' : 'Nessun suono; la vibrazione resta'}</Text>
            </View>
            <Switch value={settings.enabled} onValueChange={(v) => save({ ...settings, enabled: v })} {...toggleColors(settings.enabled)} accessibilityLabel="Suoni attivi" />
          </View>
          <Text style={styles.label}>Volume dei toni</Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {VOLUMES.map((v) => chip(`v${v}`, `${Math.round(v * 100)}%`, Math.abs(settings.volume - v) < 0.01, () => save({ ...settings, volume: v })))}
          </View>
          <Text style={styles.label}>Uscita audio</Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {CHANNELS.map((c) => chip(c.id, c.label, settings.channel === c.id, () => save({ ...settings, channel: c.id })))}
          </View>
          <Text style={styles.hint}>{CHANNELS.find((c) => c.id === settings.channel)?.hint}.</Text>
          {Platform.OS === 'android' && !nativeSoundAvailable() ? (
            <Text style={[styles.hint, { color: t.colors.error }]}>Questa versione dell'app non ha il motore dei suoni: aggiorna l'APK.</Text>
          ) : null}
        </View>

        {/* Libreria */}
        <Text style={styles.sectionTitle}>I tuoi suoni</Text>
        <View style={styles.card}>
          {settings.sounds.map((s, i) => (
            <View key={s.id}>
              {i > 0 ? <View style={styles.divider} /> : null}
              <View style={styles.row}>
                <Pressable style={styles.rowMain} onPress={() => setDraft(draftOf(s))} accessibilityRole="button" accessibilityLabel={`Modifica ${s.name}`}>
                  <View style={styles.rowIcon}><AppIcon name={iconOf(s)} size={20} color={t.colors.accentInk} /></View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{s.name}</Text>
                    <Text style={styles.rowSub} numberOfLines={2}>{describeSound(s)}</Text>
                  </View>
                </Pressable>
                {playButton(() => test(s), `Prova ${s.name}`)}
              </View>
            </View>
          ))}
          <View style={styles.divider} />
          <Pressable style={styles.row} onPress={newSound} accessibilityRole="button" accessibilityLabel="Nuovo suono">
            <View style={styles.rowIcon}><AppIcon name="add" size={20} color={t.colors.accentInk} /></View>
            <Text style={[styles.rowTitle, { color: t.colors.accentInk }]}>Nuovo suono</Text>
          </Pressable>
        </View>

        {/* Eventi dell'app */}
        <Text style={styles.sectionTitle}>Quando suonano</Text>
        {appGroups.map((g) => (
          <View key={g.id} style={styles.card}>
            {groupHeader(g.id, g.title, g.hint ?? g.events.map((e) => e.label).join(', '))}
            {open[g.id] ? g.events.map((e) => eventRow(e.key, e.label)) : null}
          </View>
        ))}

        <Text style={styles.sectionTitle}>Modelli pronti</Text>
        {templateGroups.map((g) => (
          <View key={g.id} style={styles.card}>
            {groupHeader(g.id, g.title)}
            {open[g.id] ? g.events.map((e) => eventRow(e.key, e.label)) : null}
          </View>
        ))}

        <Text style={styles.sectionTitle}>Le tue automazioni</Text>
        {automations.length === 0 ? (
          <View style={styles.card}><Text style={styles.hint}>Nessuna automazione creata. Ogni passo delle automazioni che crei avrà qui il suo suono.</Text></View>
        ) : (
          automations.map((a) => (
            <View key={a.id} style={styles.card}>
              {groupHeader(`auto.${a.id}`, a.name, `${a.steps.length} passi`)}
              {open[`auto.${a.id}`] ? (
                <>
                  {[...a.steps].sort((x, y) => x.order - y.order).map((st, i) => {
                    const label = `${i + 1}. ${st.label || stepMeta(st.type).label}`;
                    return (
                      <View key={st.id} style={styles.stepBlock}>
                        <Text style={styles.stepTitle}>{label}</Text>
                        {eventRow(stepKey(a.id, st.id, 'ok'), 'Riuscito', stepDefault(isScanStep(st), 'ok'))}
                        {eventRow(stepKey(a.id, st.id, 'error'), 'Errore', stepDefault(isScanStep(st), 'error'))}
                      </View>
                    );
                  })}
                  {eventRow(automationDoneKey(a.id), 'Giro finito, avanti il prossimo')}
                </>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>

      <AssignSheet
        target={assignKey}
        settings={settings}
        onClose={() => setAssignKey(null)}
        onPick={(id) => {
          if (assignKey) save(assignSound(settings, assignKey.key, id, assignKey.def));
          setAssignKey(null);
        }}
        onTest={test}
      />
      <EditorSheet
        draft={draft}
        setDraft={setDraft}
        settings={settings}
        onSave={(s) => {
          save(upsertSound(settings, s));
          setDraft(null);
        }}
        onDelete={(id) => {
          save(removeSound(settings, id));
          setDraft(null);
        }}
        onReset={(id) => {
          if (isBaseSound(id)) save(resetBaseSound(settings, id));
          setDraft(null);
        }}
        onTest={test}
      />
    </View>
  );
}

// ── Scelta del suono di un evento ──
function AssignSheet({ target, settings, onClose, onPick, onTest }: {
  target: { key: string; label: string; def: string } | null;
  settings: SoundSettings;
  onClose: () => void;
  onPick: (id: string) => void;
  onTest: (s: SoundDef) => void;
}) {
  const styles = useStyles();
  const t = useTheme();
  if (!target) return null;
  const current = assignedSoundId(settings, target.key, target.def);
  const option = (id: string, title: string, sub: string, sound?: SoundDef) => {
    const active = current === id;
    return (
      <View key={id} style={[styles.option, active && styles.optionActive]}>
        <Pressable style={styles.rowMain} onPress={() => onPick(id)} accessibilityRole="radio" aria-checked={active} accessibilityLabel={title}>
          <AppIcon name={active ? 'radio-button-checked' : 'radio-button-unchecked'} size={22} color={active ? t.colors.accentInk : t.colors.textMuted} />
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>{title}{id === target.def ? ' (predefinito)' : ''}</Text>
            <Text style={styles.rowSub} numberOfLines={1}>{sub}</Text>
          </View>
        </Pressable>
        {sound ? (
          <Pressable style={styles.playBtn} onPress={() => onTest(sound)} accessibilityRole="button" accessibilityLabel={`Prova ${title}`} hitSlop={6}>
            <AppIcon name="play-arrow" size={22} color={t.colors.accentInk} />
          </Pressable>
        ) : null}
      </View>
    );
  };
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.sheetTitle}>{target.label}</Text>
          <ScrollView contentContainerStyle={{ gap: 8 }}>
            {settings.sounds.map((s) => option(s.id, s.name, describeSound(s), s))}
            {option(NONE, 'Nessun suono', 'Questo evento resta muto')}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ── Modifica di un suono ──
function EditorSheet({ draft, setDraft, settings, onSave, onDelete, onReset, onTest }: {
  draft: Draft | null;
  setDraft: (d: Draft | null) => void;
  settings: SoundSettings;
  onSave: (s: SoundDef) => void;
  onDelete: (id: string) => void;
  onReset: (id: string) => void;
  onTest: (s: SoundDef) => void;
}) {
  const styles = useStyles();
  const t = useTheme();
  const [busy, setBusy] = useState(false);
  const built = useMemo(() => (draft ? soundOf(draft) : null), [draft]);
  if (!draft) return null;
  const set = (p: Partial<Draft>) => setDraft({ ...draft, ...p });
  const error = built && 'error' in built ? built.error : null;
  const sound = built && 'sound' in built ? built.sound : null;
  const digits = (v: string) => v.replace(/[^0-9]/g, '');
  const setNote = (i: number, p: Partial<NoteDraft>) => set({ notes: draft.notes.map((n, j) => (j === i ? { ...n, ...p } : n)) });
  const setHz = (i: number, k: number, v: string) => setNote(i, { hz: draft.notes[i].hz.map((h, j) => (j === k ? digits(v) : h)) });
  const base = isBaseSound(draft.id);

  const chip = (key: string, label: string, active: boolean, onPress: () => void) => (
    <Pressable key={key} style={[styles.chip, active && styles.chipActive]} onPress={onPress} accessibilityRole="radio" aria-checked={active} accessibilityLabel={label}>
      {active && <GradientFill gradient={t.gradients.chipActive} style={{ borderRadius: t.radius.chip }} />}
      <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
  const numField = (label: string, value: string, onChange: (v: string) => void, unit: string) => (
    <View style={styles.numField}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput style={styles.input} value={value} onChangeText={(v) => onChange(v.replace(/[^0-9,]/g, ''))} keyboardType="numeric" accessibilityLabel={label} selectTextOnFocus />
        <Text style={styles.unit}>{unit}</Text>
      </View>
    </View>
  );

  const pickSystem = async () => {
    try {
      const r = await soundService.pickSystemSound('all', draft.uri || undefined);
      if (r) set({ uri: r.uri, title: r.title, name: draft.name.startsWith('Suono ') ? r.title : draft.name });
    } catch {
      toast.info('Suoni del telefono', 'Il telefono non ha aperto la scelta dei suoni.');
    }
  };

  const pickFile = async () => {
    try {
      setBusy(true);
      const res = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets[0]) return;
      const a = res.assets[0];
      const dir = `${FS.documentDirectory}sounds/`;
      await FS.makeDirectoryAsync(dir, { intermediates: true }).catch(() => undefined);
      const ext = (a.name.match(/\.[a-z0-9]+$/i)?.[0] ?? '.mp3').toLowerCase();
      const dest = `${dir}${draft.id}-${Date.now()}${ext}`;
      await FS.copyAsync({ from: a.uri, to: dest });
      const title = a.name.replace(/\.[a-z0-9]+$/i, '');
      set({ fileUri: dest, fileTitle: title, name: draft.name.startsWith('Suono ') ? title : draft.name });
    } catch {
      toast.info('File audio', 'Il file non si è potuto copiare nell\'app.');
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    const used = eventsUsing(settings, draft.id).length;
    void confirm({
      title: 'Elimina suono',
      message: used ? `«${draft.name}» è usato da ${used} ${used === 1 ? 'evento, che tornerà' : 'eventi, che torneranno'} al suono predefinito.` : `Eliminare «${draft.name}»?`,
      confirmLabel: 'Elimina',
      destructive: true,
      onConfirm: () => onDelete(draft.id),
    });
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => setDraft(null)}>
      <Pressable style={styles.overlay} onPress={() => setDraft(null)}>
        <Pressable style={[styles.sheet, { maxHeight: '92%' }]} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.sheetTitle}>{draft.isNew ? 'Nuovo suono' : 'Modifica suono'}</Text>
          <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>Nome</Text>
            <TextInput style={styles.input} value={draft.name} onChangeText={(v) => set({ name: v })} accessibilityLabel="Nome del suono" maxLength={40} />

            <Text style={styles.label}>Sorgente</Text>
            <View style={styles.chips}>{SOURCE_KINDS.map((k) => chip(k.id, k.label, draft.kind === k.id, () => set({ kind: k.id })))}</View>

            {draft.kind === 'tone' ? (
              <>
                <Text style={styles.label}>Parti da un modello</Text>
                <View style={styles.chipsWrap}>
                  {TONE_PRESETS.map((p) => chip(p.id, p.label, false, () => set(toneDraft(p.tone))))}
                </View>
                <Text style={styles.hint}>Tocca un modello, poi cambia quello che vuoi qui sotto.</Text>

                <Text style={styles.label}>Forma d'onda</Text>
                <View style={styles.chipsWrap}>{WAVEFORMS.map((w) => chip(w.id, w.label, draft.waveform === w.id, () => set({ waveform: w.id })))}</View>
                <Text style={styles.hint}>{WAVEFORMS.find((w) => w.id === draft.waveform)?.hint}.</Text>

                {draft.notes.map((n, i) => (
                  <View key={i} style={styles.noteBox}>
                    <View style={styles.noteHead}>
                      <Text style={[styles.rowTitle, { flex: 1 }]}>Beep {i + 1}</Text>
                      {draft.notes.length > 1 ? (
                        <Pressable style={styles.iconBtn} onPress={() => set({ notes: draft.notes.filter((_, j) => j !== i) })} accessibilityRole="button" accessibilityLabel={`Togli il beep ${i + 1}`}>
                          <AppIcon name="delete-outline" size={20} color={t.colors.textMuted} />
                        </Pressable>
                      ) : null}
                    </View>
                    <Text style={styles.label}>{n.hz.length > 1 ? 'Frequenze insieme (accordo)' : 'Frequenza'}</Text>
                    {n.hz.map((h, k) => (
                      <View key={k} style={styles.inputRow}>
                        <TextInput style={styles.input} value={h} onChangeText={(v) => setHz(i, k, v)} keyboardType="numeric" accessibilityLabel={`Beep ${i + 1}, frequenza ${k + 1}`} selectTextOnFocus />
                        <Text style={styles.unit}>Hz</Text>
                        {n.hz.length > 1 ? (
                          <Pressable style={styles.iconBtn} onPress={() => setNote(i, { hz: n.hz.filter((_, j) => j !== k) })} accessibilityRole="button" accessibilityLabel={`Togli la frequenza ${k + 1} del beep ${i + 1}`}>
                            <AppIcon name="close" size={20} color={t.colors.textMuted} />
                          </Pressable>
                        ) : null}
                      </View>
                    ))}
                    {n.hz.length < TONE_LIMITS.maxChord ? (
                      <Pressable
                        style={styles.linkBtn}
                        onPress={() => setNote(i, { hz: [...n.hz, String(Math.min(TONE_LIMITS.maxHz, Math.round(toNum(n.hz[n.hz.length - 1]) * 1.5) || 3000))] })}
                        accessibilityRole="button"
                      >
                        <AppIcon name="add" size={18} color={t.colors.accentInk} />
                        <Text style={styles.linkText}>Frequenza insieme (accordo)</Text>
                      </Pressable>
                    ) : null}
                    <Text style={styles.label}>Scivola fino a</Text>
                    <View style={styles.inputRow}>
                      <TextInput
                        style={styles.input}
                        value={n.glide}
                        onChangeText={(v) => setNote(i, { glide: digits(v) })}
                        keyboardType="numeric"
                        placeholder="vuoto = frequenza fissa"
                        placeholderTextColor={t.colors.textMuted}
                        accessibilityLabel={`Beep ${i + 1}, scivola fino a`}
                        selectTextOnFocus
                      />
                      <Text style={styles.unit}>Hz</Text>
                    </View>
                    <Text style={styles.hint}>Più alta: il beep sale (crescente). Più bassa: scende (decrescente).</Text>
                    <View style={styles.numRow}>
                      {numField('Durata', n.ms, (v) => setNote(i, { ms: v }), 'ms')}
                      {numField('Pausa dopo', n.gap, (v) => setNote(i, { gap: v }), 'ms')}
                    </View>
                  </View>
                ))}
                {draft.notes.length < TONE_LIMITS.maxNotes ? (
                  <Pressable style={styles.linkBtn} onPress={() => set({ notes: [...draft.notes, { ...draft.notes[draft.notes.length - 1] }] })} accessibilityRole="button">
                    <AppIcon name="add" size={18} color={t.colors.accentInk} />
                    <Text style={styles.linkText}>Aggiungi un beep</Text>
                  </Pressable>
                ) : null}
                <Text style={styles.hint}>Beep con frequenze diverse uno dopo l'altro fanno i gradini: 2200 poi 2800 Hz sale, 700 poi 400 Hz scende.</Text>
                {numField('Ripeti tutto', draft.repeat, (v) => set({ repeat: v }), 'volte')}
                {sound && sound.source.kind === 'tone' ? (
                  <Text style={styles.hint}>Durata totale {(toneDurationMs(sound.source.tone) / 1000).toLocaleString('it-IT')} s</Text>
                ) : null}
              </>
            ) : draft.kind === 'system' ? (
              <>
                <Pressable style={styles.pickBtn} onPress={pickSystem} accessibilityRole="button" accessibilityLabel="Scegli un suono del telefono">
                  <AppIcon name="notifications" size={20} color={t.colors.accentInk} />
                  <Text style={styles.rowTitle} numberOfLines={1}>{draft.title || 'Scegli un suono del telefono'}</Text>
                </Pressable>
                <Text style={styles.hint}>Suonerie, notifiche e allarmi del telefono, comprese quelle Samsung.</Text>
                {numField('Suona al massimo per', draft.maxSec, (v) => set({ maxSec: v }), 's')}
              </>
            ) : (
              <>
                <Pressable style={styles.pickBtn} onPress={pickFile} disabled={busy} accessibilityRole="button" accessibilityLabel="Scegli un file audio">
                  <AppIcon name="music-note" size={20} color={t.colors.accentInk} />
                  <Text style={styles.rowTitle} numberOfLines={1}>{busy ? 'Copio il file…' : draft.fileTitle || 'Scegli musica o un file audio'}</Text>
                </Pressable>
                <Text style={styles.hint}>Il file si copia nell'app: resta anche se lo cancelli dal telefono.</Text>
                {numField('Suona al massimo per', draft.maxSec, (v) => set({ maxSec: v }), 's')}
              </>
            )}

            <View style={styles.row}>
              <Text style={[styles.rowTitle, { flex: 1 }]}>Vibrazione</Text>
              <Switch
                value={draft.vibrate}
                onValueChange={(v) => set({ vibrate: v })}
                trackColor={{ false: t.colors.checkRing, true: withAlpha(t.colors.accent, 0.502) }}
                thumbColor={draft.vibrate ? t.colors.accent : t.colors.textMuted}
                accessibilityLabel="Vibrazione"
              />
            </View>

            {error ? <Text style={[styles.hint, { color: t.colors.error }]}>{error}</Text> : null}

            <View style={styles.actions}>
              <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => sound && onTest(sound)} disabled={!sound} accessibilityRole="button" accessibilityLabel="Prova">
                <AppIcon name="play-arrow" size={20} color={t.colors.accentInk} />
                <Text style={styles.btnGhostText}>Prova</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.btnPrimary, !sound && { opacity: 0.5 }]} onPress={() => sound && onSave(sound)} disabled={!sound} accessibilityRole="button" accessibilityLabel="Salva">
                <Text style={styles.btnPrimaryText}>Salva</Text>
              </Pressable>
            </View>
            {!draft.isNew ? (
              base ? (
                <Pressable style={styles.linkBtn} onPress={() => onReset(draft.id)} accessibilityRole="button">
                  <AppIcon name="restore" size={18} color={t.colors.textSecondary} />
                  <Text style={[styles.linkText, { color: t.colors.textSecondary }]}>Ripristina il suono di fabbrica</Text>
                </Pressable>
              ) : (
                <Pressable style={styles.linkBtn} onPress={remove} accessibilityRole="button">
                  <AppIcon name="delete-outline" size={18} color={t.colors.error} />
                  <Text style={[styles.linkText, { color: t.colors.error }]}>Elimina suono</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  container: { flex: 1, backgroundColor: t.colors.background },
  sectionTitle: {
    ...t.typography.sectionHeader,
    lineHeight: 18,
    marginTop: 8,
    ...(t.section.line ? { paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: t.section.line } : null),
  },
  card: { ...cardSurface(t), padding: 16, gap: 8 },
  hint: { fontSize: 13, lineHeight: 18, color: t.colors.textMuted },
  label: { fontSize: t.label.size, fontWeight: t.label.weight, color: t.label.color, lineHeight: 18, marginTop: 4 },
  chips: { flexDirection: 'row', gap: 6 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexGrow: 1,
    minHeight: 40,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.chip,
    backgroundColor: t.colors.chip,
    borderWidth: 1,
    borderColor: t.colors.chipBorder,
    overflow: 'hidden',
  },
  chipActive: { backgroundColor: t.colors.chipActive, borderColor: t.colors.chipActive },
  chipText: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: t.colors.chipText },
  chipTextActive: { color: t.colors.chipActiveText },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: t.radius.iconWrap,
    backgroundColor: t.colors.iconWrap,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: t.colors.textPrimary },
  rowSub: { fontSize: 13, lineHeight: 18, color: t.colors.textSecondary },
  divider: { height: 1, backgroundColor: t.colors.borderLight },
  playBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: t.colors.iconWrap,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 8 },
  groupTitle: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: t.colors.textPrimary },
  stepBlock: { borderTopWidth: 1, borderTopColor: t.colors.borderLight, paddingTop: 8 },
  stepTitle: { fontSize: 14, lineHeight: 18, fontWeight: '700', color: t.colors.textSecondary },
  overlay: { flex: 1, backgroundColor: t.colors.scrimStrong, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: t.colors.backgroundSecondary,
    borderTopLeftRadius: t.radius.card,
    borderTopRightRadius: t.radius.card,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: t.colors.border,
    padding: 20,
    maxHeight: '80%',
  },
  sheetTitle: { fontSize: 20, fontWeight: t.title.weight, letterSpacing: t.title.tracking, color: t.colors.textPrimary, marginBottom: 12, textAlign: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: t.radius.chip, borderWidth: 1, borderColor: t.colors.borderLight },
  optionActive: { borderColor: t.colors.accent },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: t.radius.chip,
    borderWidth: 1,
    borderColor: t.colors.inputBorder,
    backgroundColor: t.colors.input,
    color: t.colors.inputText,
    fontSize: 15,
  },
  unit: { fontSize: 14, color: t.colors.textSecondary, minWidth: 22 },
  numRow: { flexDirection: 'row', gap: 8 },
  noteBox: { borderWidth: 1, borderColor: t.colors.borderLight, borderRadius: t.radius.chip, padding: 12, gap: 6 },
  noteHead: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  numField: { flex: 1, minWidth: 0 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
  linkText: { fontSize: 14, fontWeight: '600', color: t.colors.accentInk },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: t.radius.chip,
    borderWidth: 1,
    borderColor: t.colors.inputBorder,
    backgroundColor: t.colors.input,
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  btn: { flex: 1, minHeight: 48, borderRadius: t.radius.chip, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  btnGhost: { borderWidth: 1, borderColor: t.colors.accent },
  btnGhostText: { fontSize: 15, fontWeight: '700', color: t.colors.accentInk },
  btnPrimary: { backgroundColor: t.colors.accent },
  btnPrimaryText: { fontSize: 15, fontWeight: '700', color: t.colors.onAccent ?? '#fff' },
}));
