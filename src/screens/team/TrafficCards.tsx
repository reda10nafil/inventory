// Scheda «Traffico» della Rete del team, tavola 20 (5/12/2026, scelta dell'utente in Claude Design): sette periodi
// (30 s … 1 anno), i quattro tipi (video, foto, modifiche, chat) uno sopra l'altro, la parola del volume, un tocco o
// un trascinamento su un momento con la divisione per tipo, e sotto la parte di ogni tipo nel periodo.
// Prima c'erano tre schede (flusso, «In viaggio adesso», «Che cosa occupa la rete»): la tavola 20 le unisce in questa.
// I dati vengono da `NetTraffic` (secondi e minuti, `utils/sync/netTraffic.ts`) e dallo storico per i periodi
// lunghi (`utils/sync/netRanges.ts`). Nessun numero inventato: dove non c'è misura, «—» e il perché.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '../../../components/ui/Text';
import { cardSurface } from '../../../components/ui/surfaces';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import type { PeakHistory } from '../../../utils/sync/metrics';
import { NET_RANGES, pointTime, rangeOf, rangeSeries, type RangeKey, type RangePoint } from '../../../utils/sync/netRanges';
import { NET_KIND_NAMES, VOLUME_NAMES, bytesText, volumeOf, type NetTraffic } from '../../../utils/sync/netTraffic';
import { LayersChartHost, type LayerKey, type VolumeColors } from './NetTrafficChartsHost';

const LAYERS: LayerKey[] = ['video', 'foto', 'mod', 'chat'];
const speed = (bps: number) => `${bytesText(bps)}/s`;
const LONG: Record<RangeKey, string> = {
  '30s': 'ultimi 30 secondi', '5m': 'ultimi 5 minuti', '1h': 'ultima ora', '24h': 'ultime 24 ore', '7g': 'ultimi 7 giorni', '30g': 'ultimi 30 giorni', '1a': 'ultimo anno',
};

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

/** byte passati di un tipo in un periodo: la media al secondo di ogni tratto per la sua durata */
const bytesOf = (pts: readonly RangePoint[], k: LayerKey, per: number) => pts.reduce((a, p) => a + p.k[k] * per, 0);

export function TrafficCard({ net, peaks, now }: { net: NetTraffic; peaks: PeakHistory; now: number }) {
  const styles = useStyles();
  const vol = useVolumeColors();
  const kc = useKindColors();
  const [range, setRange] = useState<RangeKey>('5m');
  const [sel, setSel] = useState<number | null>(null);
  const [frozen, setFrozen] = useState<RangePoint[] | null>(null);
  const r = rangeOf(range);
  const live = useMemo(() => rangeSeries(range, {
    seconds: (n) => net.seconds(n), minutes: (n) => net.minutes(n), trafficSlots: (s) => peaks.trafficSlots(s),
  }, now), [range, net, peaks, now]);
  useEffect(() => { setSel(null); setFrozen(null); }, [range]);
  const pts = frozen ?? live;
  const per = r.slot / 1000;
  const pick = (i: number | null) => { setSel(i); setFrozen(i === null ? null : (old) => old ?? live); };
  // adesso: l'ultimo secondo intero misurato su questo dispositivo, in ogni periodo
  const last = net.seconds(2)[0];
  const nowBps = last?.bps ?? 0;
  const nowK = last?.k;
  const points = pts.map((p) => ({ video: p.k.video, foto: p.k.foto, mod: p.k.mod, chat: p.k.chat }));
  const totals = pts.map((p) => (r.src === 'sec' ? p.bps : p.peak));
  const sums = LAYERS.map((k) => bytesOf(pts, k, per));
  const all = sums.reduce((a, b) => a + b, 0);
  const p = sel !== null ? pts[sel] : null;
  const pTot = p ? LAYERS.reduce((a, k) => a + p.k[k], 0) : 0;
  const measured = pts.some((x) => x.has);
  return (
    <View style={styles.card} testID="rete-traffico">
      <View style={styles.rowBetween}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.kicker}>{`Traffico · ${LONG[range]}`}</Text>
          <View style={styles.row}>
            <Text style={styles.big} testID="rete-traffico-ora">{speed(nowBps)}</Text>
            <Text style={[styles.badge, { color: vol[volumeOf(nowBps)], backgroundColor: vol[volumeOf(nowBps)] + '22' }]}>{VOLUME_NAMES[volumeOf(nowBps)].toLowerCase()}</Text>
          </View>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
        {NET_RANGES.map((x) => (
          <Pressable key={x.key} onPress={() => setRange(x.key)} style={[styles.pill, x.key === range && styles.pillOn]}
            accessibilityRole="button" accessibilityState={{ selected: x.key === range }} hitSlop={4}>
            <Text style={[styles.pillText, x.key === range && styles.pillTextOn]}>{x.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.chips}>
        {LAYERS.map((k) => (
          <View key={k} style={styles.chip}>
            <View style={[styles.chipDot, { backgroundColor: kc[k] }]} />
            <Text style={styles.chipText}>{NET_KIND_NAMES[k]}</Text>
            <Text style={styles.chipValue}>{nowK ? speed(nowK[k]) : '—'}</Text>
          </View>
        ))}
      </View>
      <LayersChartHost points={points} keys={LAYERS} kindColors={kc} totals={totals} colors={vol} height={180} selected={sel} onSelect={pick}
        label={`Traffico, ${LONG[range]}: ${LAYERS.map((k, i) => `${NET_KIND_NAMES[k]} ${bytesText(sums[i])}`).join(', ')}`} />
      <View style={styles.rowBetween}>
        <Text style={styles.axis}>{r.ago}</Text>
        <Text style={styles.axis}>{frozen ? 'fermo sul momento scelto' : 'adesso'}</Text>
      </View>
      {p && (
        <View style={[styles.panel, { borderColor: vol[volumeOf(pTot)] }]}>
          <View style={styles.rowBetween}>
            <Text style={styles.rowTitle}>{pointTime(range, p.t)}</Text>
            <Pressable onPress={() => pick(null)} hitSlop={10} accessibilityRole="button"><Text style={styles.link}>Torna al vivo</Text></Pressable>
          </View>
          {p.has ? (
            <>
              <Text style={styles.panelValue}>{r.src === 'sec' ? speed(pTot) : `media ${speed(pTot)} · picco ${speed(p.peak)}`}</Text>
              {[...LAYERS].reverse().map((k) => (
                <View key={k} style={styles.rowBetween}>
                  <View style={styles.row}><View style={[styles.chipDot, { backgroundColor: kc[k] }]} /><Text style={styles.note}>{NET_KIND_NAMES[k]}</Text></View>
                  <Text style={styles.noteStrong}>{speed(p.k[k])}</Text>
                </View>
              ))}
            </>
          ) : <Text style={styles.note}>Nessuna misura: l'app era chiusa o la rete del team spenta.</Text>}
        </View>
      )}
      <View style={styles.share}>
        {all > 0 && LAYERS.map((k, i) => sums[i] > 0 && <View key={k} style={{ flex: sums[i], backgroundColor: kc[k], borderRadius: 6 }} />)}
        {all <= 0 && <View style={{ flex: 1, backgroundColor: vol.track, borderRadius: 6 }} />}
      </View>
      {LAYERS.map((k, i) => (
        <View key={k} style={styles.rowBetween} testID={`rete-traffico-${k}`}>
          <View style={[styles.row, { flex: 1 }]}><View style={[styles.chipDot, { backgroundColor: kc[k] }]} /><Text style={styles.note}>{NET_KIND_NAMES[k]}</Text></View>
          <Text style={styles.noteMuted}>{all > 0 ? `${bytesText(sums[i])} · ${Math.round((sums[i] / all) * 100)} %` : '—'}</Text>
        </View>
      ))}
      <Text style={styles.hint}>{measured
        ? "Si misura su questo dispositivo mentre l'app è aperta: dove manca, l'app era chiusa o la rete del team spenta."
        : "Nessuna misura in questo periodo: l'app era chiusa o la rete del team spenta."}</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: { ...cardSurface(t), padding: 16, gap: 10 },
  kicker: { fontSize: 13, color: t.colors.textMuted },
  big: { fontSize: 30, lineHeight: 36, fontWeight: t.weights.strong, color: t.colors.textPrimary, fontVariant: ['tabular-nums'] },
  badge: { fontSize: 12, fontWeight: t.weights.strong, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  note: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary, flexShrink: 1 },
  noteStrong: { fontSize: 14, lineHeight: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary, fontVariant: ['tabular-nums'] },
  noteMuted: { fontSize: 13, lineHeight: 20, color: t.colors.textMuted, fontVariant: ['tabular-nums'] },
  hint: { fontSize: 12, lineHeight: 16, color: t.colors.textMuted, flexShrink: 1 },
  axis: { fontSize: 11, lineHeight: 16, color: t.colors.textMuted, fontVariant: ['tabular-nums'] },
  link: { fontSize: 13, fontWeight: t.weights.strong, color: t.colors.textPrimary, textDecorationLine: 'underline' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rowTitle: { fontSize: 15, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  pills: { gap: 6, paddingVertical: 2 },
  pill: { paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', borderRadius: 10, backgroundColor: t.colors.borderLight },
  pillOn: { backgroundColor: t.colors.textPrimary },
  pillText: { fontSize: 13, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  pillTextOn: { color: t.colors.background },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, minHeight: 30, borderRadius: 10, backgroundColor: t.colors.borderLight },
  chipDot: { width: 9, height: 9, borderRadius: 3 },
  chipText: { fontSize: 12, color: t.colors.textSecondary },
  chipValue: { fontSize: 12, fontWeight: t.weights.strong, color: t.colors.textPrimary, fontVariant: ['tabular-nums'] },
  panel: { gap: 6, padding: 12, borderRadius: 14, borderWidth: 1, backgroundColor: t.colors.borderLight },
  panelValue: { fontSize: 18, lineHeight: 24, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  share: { flexDirection: 'row', gap: 4, height: 12 },
}));
