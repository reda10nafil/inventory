// Schede del traffico della rete (4/12/2026 notte), varianti 1, 4 e 5 scelte dall'utente in Claude Design:
// - «Traffico» (1): byte al secondo nel tratto scelto (30 s … 1 anno), fasce di volume, tocco su un momento,
//   «Cosa è passato» con gli ultimi trasferimenti.
// - «In viaggio adesso» (4): l'anello del trasferimento più pesante (percentuale, velocità, quanto manca), le barrette
//   degli ultimi 40 secondi e la fila degli ultimi 3 minuti.
// - «Che cosa occupa la rete» (5): video, foto, modifiche e chat uno sopra l'altro negli ultimi 2 minuti, il nastro
//   del volume sotto e, toccando un secondo, la divisione per tipo.
// I dati vengono da `NetTraffic` (secondi e minuti, `utils/sync/netTraffic.ts`) e dallo storico dei picchi per i
// tratti lunghi; i tratti sono in `utils/sync/netRanges.ts`. Nessun numero inventato: dove non c'è misura, «—».
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Text } from '../../../components/ui/Text';
import { cardSurface } from '../../../components/ui/surfaces';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import type { PeakHistory } from '../../../utils/sync/metrics';
import { NET_RANGES, pointTime, rangeOf, rangeSeries, type RangeKey, type RangePoint } from '../../../utils/sync/netRanges';
import {
  NET_KIND_NAMES, VOLUME_LIMITS, VOLUME_NAMES, bytesText, volumeOf, type NetEvent, type NetKind, type NetTraffic,
} from '../../../utils/sync/netTraffic';
import { FlowChartHost, LayersChartHost, SparkBarsHost, TransferRingHost, type LayerKey, type VolumeColors } from './NetTrafficChartsHost';

const LAYERS: LayerKey[] = ['video', 'foto', 'mod', 'chat'];
const KIND_ICON: Record<NetKind, string> = { video: 'videocam', foto: 'image', mod: 'edit', chat: 'chat', ctrl: 'tune' };
const speed = (bps: number) => `${bytesText(bps)}/s`;
const hms = (t: number) => { const d = new Date(t); return [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, '0')).join(':'); };
const secsText = (s: number) => (s < 60 ? `${Math.max(1, Math.round(s))} s` : `${Math.round(s / 60)} min`);

export function useVolumeColors(): VolumeColors {
  const t = useTheme();
  return {
    quiet: t.colors.textMuted,
    light: t.colors.success ?? '#10b981',
    medium: t.colors.warning ?? '#f59e0b',
    heavy: t.colors.error ?? '#ef4444',
    text: t.colors.textSecondary,
    track: t.colors.borderLight,
    labelBg: t.dark ? 'rgba(20,20,22,0.72)' : 'rgba(255,255,255,0.8)',
  };
}

export function useKindColors(): Record<LayerKey, string> {
  const t = useTheme();
  return t.dark
    ? { video: '#E2C155', foto: '#C4A1FF', mod: '#7DB4F5', chat: '#D8D8D4' }
    : { video: '#B8901A', foto: '#8B5CF6', mod: '#2F7FD8', chat: '#8A8A85' };
}

/** Chi ha mandato o ricevuto, in parole: «Foto a Marco», «Modifiche da Sara». */
function eventTitle(e: NetEvent, nameOf: (id: string) => string): string {
  const what = e.kind === 'mod' ? (e.count > 1 ? `${e.count} modifiche` : 'Una modifica') : e.kind === 'chat' ? (e.count > 1 ? `${e.count} messaggi` : 'Un messaggio') : NET_KIND_NAMES[e.kind];
  return `${what} ${e.dir === 'out' ? 'a' : 'da'} ${nameOf(e.peer)}`;
}

/** Quanto è passato di un trasferimento, da 0 a 1; null se non si sa. */
function doneOf(e: NetEvent): number | null {
  if (e.state === 'done' || e.state === 'sent') return 1;
  if (e.total) return Math.min(1, e.bytes / e.total);
  if (e.of) return Math.min(1, (e.parts ?? 0) / e.of);
  return null;
}

/** Cosa è passato in un momento: i due tipi più pesanti. */
function whatPassed(k: RangePoint['k'], per: number): string {
  const parts = (['video', 'foto', 'mod', 'chat'] as NetKind[]).map((x) => ({ x, v: k[x] })).filter((p) => p.v > 0).sort((a, b) => b.v - a.v).slice(0, 2);
  if (!parts.length) return 'niente';
  return parts.map((p) => `${NET_KIND_NAMES[p.x].toLowerCase()} ${bytesText(p.v * per)}`).join(', ');
}

// ── variante 1 ──

export function TrafficFlowCard({ net, peaks, now, nameOf }: { net: NetTraffic; peaks: PeakHistory; now: number; nameOf: (id: string) => string }) {
  const styles = useStyles();
  const vol = useVolumeColors();
  const [range, setRange] = useState<RangeKey>('5m');
  const [sel, setSel] = useState<number | null>(null);
  const [frozen, setFrozen] = useState<RangePoint[] | null>(null);
  const r = rangeOf(range);
  const live = useMemo(() => rangeSeries(range, {
    seconds: (n) => net.seconds(n), minutes: (n) => net.minutes(n), trafficSlots: (s) => peaks.trafficSlots(s),
  }, now), [range, net, peaks, now]);
  const pts = frozen ?? live;
  const longRange = r.src !== 'sec';
  const values = pts.map((p) => (p.has ? (longRange ? p.peak : p.bps) : null));
  const p = sel !== null ? pts[sel] : null;
  const lastV = live[live.length - 1]?.bps ?? 0;
  const pick = (i: number | null) => { setSel(i); setFrozen(i === null ? null : (old) => old ?? live); };
  useEffect(() => { setSel(null); setFrozen(null); }, [range]);
  const events = net.events(now - 10 * 60_000).filter((e) => e.kind !== 'ctrl').slice(-4).reverse();
  const per = r.slot / 1000;
  return (
    <View style={styles.card} testID="rete-traffico">
      <View style={styles.rowBetween}>
        <Text style={styles.cardTitle}>Traffico</Text>
        <Text style={[styles.badge, { color: vol[volumeOf(lastV)] }]}>{`${VOLUME_NAMES[volumeOf(lastV)]} · ${speed(lastV)}`}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
        {NET_RANGES.map((x) => (
          <Pressable key={x.key} onPress={() => setRange(x.key)} style={[styles.pill, x.key === range && styles.pillOn]}
            accessibilityRole="button" accessibilityState={{ selected: x.key === range }} hitSlop={4}>
            <Text style={[styles.pillText, x.key === range && styles.pillTextOn]}>{x.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <FlowChartHost values={values} height={190} colors={vol} live={!frozen && !longRange} selected={sel} onSelect={pick}
        label={`Traffico ${r.label}: adesso ${speed(lastV)}, ${VOLUME_NAMES[volumeOf(lastV)].toLowerCase()}`} />
      <View style={styles.rowBetween}>
        <Text style={styles.axis}>{r.ago}</Text>
        <Text style={styles.axis}>{frozen ? 'fermo sul momento scelto' : 'adesso'}</Text>
      </View>
      {p ? (
        <Animated.View entering={FadeIn.duration(180)} style={[styles.panel, { borderColor: vol[volumeOf(longRange ? p.peak : p.bps)] }]}>
          <View style={styles.rowBetween}>
            <Text style={styles.rowTitle}>{pointTime(range, p.t)}</Text>
            <Pressable onPress={() => pick(null)} hitSlop={10} accessibilityRole="button"><Text style={styles.link}>Riprendi</Text></Pressable>
          </View>
          {p.has ? (
            <>
              <Text style={[styles.panelValue, { color: vol[volumeOf(longRange ? p.peak : p.bps)] }]}>
                {longRange ? `picco ${speed(p.peak)} · media ${speed(p.bps)}` : speed(p.bps)}
              </Text>
              <Text style={styles.note}>{`${VOLUME_NAMES[volumeOf(longRange ? p.peak : p.bps)]}. È passato: ${whatPassed(p.k, per)}.`}</Text>
            </>
          ) : <Text style={styles.note}>Nessuna misura: l'app era chiusa o la rete del team spenta.</Text>}
        </Animated.View>
      ) : (
        <Text style={styles.hint}>{longRange ? 'Ogni punto è il secondo più carico del tratto. Tocca o trascina per vedere un momento.' : 'Byte al secondo su questo telefono. Tocca o trascina per vedere un momento.'}</Text>
      )}
      <Text style={styles.rowTitle}>Cosa è passato</Text>
      {events.length === 0 && <Text style={styles.note}>Niente negli ultimi 10 minuti.</Text>}
      {events.map((e) => {
        const d = doneOf(e);
        const size = e.total && e.state === 'live' ? `${bytesText(e.bytes)} di ${bytesText(e.total)}` : bytesText(e.bytes);
        return (
          <Animated.View key={e.id} layout={LinearTransition} entering={FadeIn} style={styles.event}>
            <View style={[styles.eventIcon, { backgroundColor: vol.track }]}>
              <AppIcon name={KIND_ICON[e.kind]} size={16} color={vol.text} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.eventTitle} numberOfLines={1}>{eventTitle(e, nameOf)}</Text>
                <Text style={styles.axis}>{e.state === 'live' ? 'in corso' : hms(e.end ?? e.last)}</Text>
              </View>
              <Text style={styles.hint}>{`${size} · ${e.via === 'net' ? 'internet' : 'Wi-Fi'}${e.state === 'stopped' ? ' · interrotto' : ''}`}</Text>
              {e.state === 'live' && d !== null && (
                <View style={[styles.bar, { backgroundColor: vol.track }]}>
                  <View style={[styles.barFill, { width: `${Math.round(d * 100)}%`, backgroundColor: vol.light }]} />
                </View>
              )}
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

// ── variante 4 ──

export function TransfersCard({ net, now, nameOf }: { net: NetTraffic; now: number; nameOf: (id: string) => string }) {
  const styles = useStyles();
  const vol = useVolumeColors();
  const [sel, setSel] = useState<number | null>(null);
  const e = net.heaviest();
  const kind: NetKind = e?.kind ?? 'foto';
  const secs = net.seconds(40);
  const spark = secs.map((s) => s.k[kind]);
  const rate = secs.slice(-5).reduce((a, s) => a + s.k[kind], 0) / 5;
  const d = e ? doneOf(e) : null;
  const left = e && e.state === 'live' && e.total && rate > 0 ? (e.total - e.bytes) / rate : null;
  const train = net.events(now - 3 * 60_000).filter((x) => x.kind === 'foto' || x.kind === 'video').slice(-6).reverse();
  const s = sel !== null ? secs[sel] : null;
  return (
    <View style={styles.card} testID="rete-trasferimenti">
      <Text style={styles.cardTitle}>In viaggio adesso</Text>
      {!e ? (
        <Text style={styles.note}>Nessuna foto o video passato di recente. Quando parte un trasferimento lo vedi qui, dal vivo.</Text>
      ) : (
        <>
          <View style={styles.hero}>
            <View>
              <TransferRingHost pct={d === null ? 0 : d * 100} color={e.state === 'stopped' ? vol.heavy : e.state === 'live' && rate >= VOLUME_LIMITS.light ? vol[volumeOf(rate)] : vol.light} track={vol.track} />
              <View pointerEvents="none" style={styles.ringLabel}>
                <Text style={styles.ringPct}>{d === null ? '—' : `${Math.round(d * 100)}%`}</Text>
              </View>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.rowTitle} numberOfLines={2}>{eventTitle(e, nameOf)}</Text>
              <Text style={styles.note}>{e.total ? `${bytesText(e.bytes)} di ${bytesText(e.total)}` : bytesText(e.bytes)}</Text>
              <Text style={[styles.panelValue, { color: e.state === 'live' ? vol[volumeOf(rate)] : e.state === 'stopped' ? vol.heavy : vol.light }]}>{e.state === 'live' ? speed(rate) : e.state === 'stopped' ? 'interrotto' : 'arrivato'}</Text>
              <Text style={styles.hint}>{e.state === 'live' ? (left !== null ? `mancano circa ${secsText(left)}` : 'quanto manca si sa alla fine') : `finito alle ${hms(e.end ?? e.last)}`}</Text>
            </View>
          </View>
          <Text style={styles.hint}>{`${NET_KIND_NAMES[kind]}: velocità secondo per secondo, ultimi 40 s. Tocca una barra.`}</Text>
          <SparkBarsHost values={spark} colors={vol} selected={sel} onSelect={(i) => setSel(i === sel ? null : i)} />
          {s && <Text style={styles.note}>{`${hms(s.t)}: ${speed(s.k[kind])} di ${NET_KIND_NAMES[kind].toLowerCase()}, ${speed(s.bps)} in tutto.`}</Text>}
        </>
      )}
      {train.length > 0 && (
        <View style={{ gap: 6 }}>
          <Text style={styles.rowTitle}>Ultimi 3 minuti, in fila</Text>
          {train.map((x) => {
            const dur = ((x.end ?? x.last) - x.start) / 1000;
            return (
              <Animated.View key={x.id} layout={LinearTransition} style={styles.trainRow}>
                <Text style={styles.axis}>{hms(x.start)}</Text>
                <AppIcon name={KIND_ICON[x.kind]} size={14} color={vol.text} />
                <Text style={[styles.note, { flex: 1 }]} numberOfLines={1}>{eventTitle(x, nameOf)}</Text>
                <Text style={styles.axis}>{`${bytesText(x.total ?? x.bytes)}${x.state === 'live' ? ' · in corso' : dur >= 1 ? ` · ${secsText(dur)}` : ''}`}</Text>
              </Animated.View>
            );
          })}
        </View>
      )}
    </View>
  );
}

// ── variante 5 ──

export function LayersCard({ net, now }: { net: NetTraffic; now: number }) {
  const styles = useStyles();
  const vol = useVolumeColors();
  const kc = useKindColors();
  const [on, setOn] = useState<LayerKey[]>(LAYERS);
  const [sel, setSel] = useState<number | null>(null);
  const [frozen, setFrozen] = useState<ReturnType<NetTraffic['seconds']> | null>(null);
  const secs = frozen ?? net.seconds(120);
  const points = secs.map((p) => ({ video: p.k.video, foto: p.k.foto, mod: p.k.mod, chat: p.k.chat }));
  const totals = secs.map((p) => p.bps);
  const toggle = (k: LayerKey) => setOn((o) => (o.includes(k) ? (o.length > 1 ? o.filter((x) => x !== k) : o) : LAYERS.filter((x) => x === k || o.includes(x))));
  const pick = (i: number | null) => { setSel(i); setFrozen(i === null ? null : (old) => old ?? net.seconds(120)); };
  const p = sel !== null ? secs[sel] : null;
  const sum = (x: typeof secs) => LAYERS.reduce((a, k) => a + x.reduce((b, s) => b + s.k[k], 0), 0);
  const all = sum(secs);
  void now;
  return (
    <View style={styles.card} testID="rete-strati">
      <Text style={styles.cardTitle}>Che cosa occupa la rete</Text>
      <View style={styles.chips}>
        {LAYERS.map((k) => {
          const active = on.includes(k);
          return (
            <Pressable key={k} onPress={() => toggle(k)} style={[styles.chip, { borderColor: kc[k] }, active && { backgroundColor: kc[k] + '33' }]}
              accessibilityRole="checkbox" accessibilityState={{ checked: active }} hitSlop={4}>
              <View style={[styles.chipDot, { backgroundColor: active ? kc[k] : 'transparent', borderColor: kc[k] }]} />
              <Text style={styles.pillText}>{NET_KIND_NAMES[k]}</Text>
            </Pressable>
          );
        })}
      </View>
      <LayersChartHost points={points} keys={on} kindColors={kc} totals={totals} colors={vol} height={150} selected={sel} onSelect={pick}
        label={`Ultimi 2 minuti: ${LAYERS.map((k) => `${NET_KIND_NAMES[k]} ${bytesText(secs.reduce((a, s) => a + s.k[k], 0))}`).join(', ')}`} />
      <View style={styles.rowBetween}>
        <Text style={styles.axis}>2 min fa</Text>
        <Text style={styles.axis}>{frozen ? 'fermo sul momento scelto' : 'adesso'}</Text>
      </View>
      <Text style={styles.hint}>Il nastro sotto è il volume di ogni secondo: grigio tranquillo, verde leggero, giallo medio, rosso pesante.</Text>
      {(() => {
        const base = p ? [p] : secs;
        const tot = p ? LAYERS.reduce((a, k) => a + p.k[k], 0) : all;
        return (
          <Animated.View entering={FadeIn.duration(180)} style={[styles.panel, { borderColor: p ? vol[volumeOf(p.bps)] : vol.track }]}>
            <View style={styles.rowBetween}>
              <Text style={styles.rowTitle}>{p ? hms(p.t) : 'Negli ultimi 2 minuti'}</Text>
              {p && <Pressable onPress={() => pick(null)} hitSlop={10} accessibilityRole="button"><Text style={styles.link}>Riprendi</Text></Pressable>}
            </View>
            {tot <= 0 ? <Text style={styles.note}>Niente è passato.</Text> : LAYERS.map((k) => {
              const v = base.reduce((a, s) => a + s.k[k], 0);
              const share = v / tot;
              return (
                <View key={k} style={{ gap: 3 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.note}>{NET_KIND_NAMES[k]}</Text>
                    <Text style={styles.note}>{`${p ? speed(v) : bytesText(v)} · ${Math.round(share * 100)}%`}</Text>
                  </View>
                  <View style={[styles.bar, { backgroundColor: vol.track }]}>
                    <Animated.View layout={LinearTransition} style={[styles.barFill, { width: `${Math.round(share * 100)}%`, backgroundColor: kc[k] }]} />
                  </View>
                </View>
              );
            })}
          </Animated.View>
        );
      })()}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: { ...cardSurface(t), padding: 16, gap: 10 },
  cardTitle: { fontSize: 17, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  badge: { fontSize: 13, fontWeight: t.weights.strong },
  note: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary, flexShrink: 1 },
  hint: { fontSize: 12.5, lineHeight: 17, color: t.colors.textMuted, flexShrink: 1 },
  axis: { fontSize: 11.5, color: t.colors.textMuted },
  link: { fontSize: 13, fontWeight: t.weights.strong, color: t.colors.textPrimary, textDecorationLine: 'underline' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rowTitle: { fontSize: 15, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  pills: { gap: 6, paddingVertical: 2 },
  pill: { paddingHorizontal: 12, minHeight: 32, justifyContent: 'center', borderRadius: 999, backgroundColor: t.colors.borderLight },
  pillOn: { backgroundColor: t.colors.textPrimary },
  pillText: { fontSize: 13, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  pillTextOn: { color: t.colors.background },
  panel: { gap: 6, padding: 12, borderRadius: 14, borderWidth: 1, backgroundColor: t.colors.borderLight },
  panelValue: { fontSize: 18, lineHeight: 24, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  event: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingTop: 8, borderTopWidth: 1, borderTopColor: t.colors.borderLight },
  eventIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  eventTitle: { fontSize: 14, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  ringLabel: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ringPct: { fontSize: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  trainRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, minHeight: 34, borderRadius: 999, borderWidth: 1 },
  chipDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
}));
