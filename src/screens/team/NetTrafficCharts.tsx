// Grafici del traffico della rete del team (4/12/2026 notte), varianti 1, 4 e 5 scelte dall'utente in Claude Design.
// Libreria: Victory Native XL (Skia + Reanimated), come lo era il vecchio grafico del carico. Sul web Skia va caricato prima di questo
// file: lo fa `NetTrafficChartsHost.web.tsx`. Skia sul web non ha i caratteri di sistema: tutte le scritte sono testo
// React Native sopra il grafico.
// - `FlowChart` (variante 1, «flusso a fasce»): byte al secondo su scala a logaritmo, quattro fasce di volume
//   (tranquillo, leggero, medio, pesante) con la linea colorata dalla fascia; il «adesso» pulsa; tocco o trascinamento
//   sceglie un momento. Al cambio di tratto la linea si trasforma (percorso animato della libreria).
// - `LayersChart` (variante 5, «strati per tipo»): byte al secondo per tipo uno sopra l'altro (video, foto, modifiche,
//   chat) negli ultimi 2 minuti, e sotto il nastro del volume secondo per secondo.
// - `TransferRing` e `SparkBars` (variante 4, «treno dei trasferimenti»): l'anello della percentuale passata del
//   trasferimento più pesante e la sua velocità secondo per secondo.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { Canvas, Circle, DashPathEffect, Group, LinearGradient, Line as SkLine, Path, Rect, RoundedRect, Skia, vec } from '@shopify/react-native-skia';
import { Easing, runOnJS, useAnimatedReaction, useDerivedValue, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Area, CartesianChart, Line, StackedArea, useChartPressState, type ChartBounds } from 'victory-native';
import { Text } from '../../../components/ui/Text';
import { VOLUME_LIMITS, VOLUME_NAMES, volumeOf, volumeScale, type VolumeBand } from '../../../utils/sync/netTraffic';

export type VolumeColors = Record<VolumeBand, string> & { text: string; labelBg: string; track: string };

const PAD = { top: 4, bottom: 4, left: 0, right: 0 };
const BANDS: { b: VolumeBand; lo: number; lim: string }[] = [
  { b: 'heavy', lo: VOLUME_LIMITS.heavy, lim: 'da 3 MB/s' },
  { b: 'medium', lo: VOLUME_LIMITS.medium, lim: '0,5–3 MB/s' },
  { b: 'light', lo: VOLUME_LIMITS.light, lim: '10–500 KB/s' },
  { b: 'quiet', lo: 0, lim: 'sotto 10 KB/s' },
];

/** Tocco o trascinamento sul grafico → indice del punto (stesso modo del vecchio grafico del carico). */
function usePick<K extends string>(init: Record<K, number>, n: number, onSelect: ((i: number | null) => void) | undefined, bounds: ChartBounds | null) {
  const { state: press } = useChartPressState({ x: 0, y: init });
  const cb = useRef(onSelect);
  cb.current = onSelect;
  const choose = (i: number) => { if (i >= 0 && i < n) cb.current?.(i); };
  useAnimatedReaction(
    () => (press.isActive.value ? press.matchedIndex.value : -1),
    (i, prev) => { if (i >= 0 && i !== prev) runOnJS(choose)(i); },
  );
  const tapAt = useRef((_x: number) => {});
  tapAt.current = (x: number) => {
    if (!bounds) return;
    choose(Math.round(((x - bounds.left) / Math.max(1, bounds.right - bounds.left)) * (n - 1)));
  };
  const tap = useMemo(() => Gesture.Race(Gesture.Tap().runOnJS(true).onEnd((e) => tapAt.current(e.x))), []);
  return { press, tap };
}

// ── variante 1 ──

export interface FlowChartProps {
  /** byte al secondo, il più vecchio per primo; null dove non c'erano misure */
  values: (number | null)[];
  height: number;
  colors: VolumeColors;
  /** pulsa l'ultimo punto (tratti dal vivo) */
  live: boolean;
  selected: number | null;
  onSelect: (i: number | null) => void;
  label: string;
}

export default function FlowChart({ values, height, colors, live, selected, onSelect, label }: FlowChartProps) {
  const [bounds, setBounds] = useState<ChartBounds | null>(null);
  const [width, setWidth] = useState(0);
  const data = useMemo(() => values.map((v, i) => ({ x: i, y: v === null ? null : volumeScale(v) })), [values]);
  const n = data.length;
  const { press, tap } = usePick({ y: 0 }, n, onSelect, bounds);
  const pulse = useSharedValue(0);
  useEffect(() => { pulse.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false); }, [pulse]);
  const ringR = useDerivedValue(() => 4.5 + pulse.value * 11);
  const ringO = useDerivedValue(() => 0.5 * (1 - pulse.value));
  const yv = (v: number) => (bounds ? bounds.top + (1 - volumeScale(v)) * (bounds.bottom - bounds.top) : 0);
  // fasce dall'alto, in frazioni dell'altezza: confini a 3 MB/s, 500 KB/s, 10 KB/s
  const stops = [1 - volumeScale(VOLUME_LIMITS.heavy), 1 - volumeScale(VOLUME_LIMITS.medium), 1 - volumeScale(VOLUME_LIMITS.light)];
  const grad = [colors.heavy, colors.heavy, colors.medium, colors.medium, colors.light, colors.light, colors.quiet, colors.quiet];
  const pos = [0, stops[0], stops[0], stops[1], stops[1], stops[2], stops[2], 1];
  const last = values[n - 1] ?? 0;
  const sel = selected !== null && selected < n ? selected : null;
  return (
    <View style={{ height }} accessible accessibilityRole="adjustable" accessibilityLabel={label} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {width > 0 && n > 1 && (
        <CartesianChart
          explicitSize={{ width, height }} data={data} xKey="x" yKeys={['y']} padding={PAD}
          domain={{ x: [0, n - 1], y: [0, 1] }} onChartBoundsChange={setBounds}
          xAxis={{ lineWidth: 0, tickCount: 0 }} yAxis={[{ lineWidth: 0, tickCount: 0 }]} frame={{ lineWidth: 0 }}
          chartPressState={press} customGestures={tap} chartPressConfig={{ pan: { activateAfterLongPress: 100 } }}
          gestureHandlerConfig={{ enableContextMenu: false, userSelect: 'none' }}
        >
          {({ points, chartBounds, yScale }) => {
            const w = chartBounds.right - chartBounds.left;
            const y0 = yScale(0);
            const yTop = yScale(1);
            const p = points.y;
            const tail = p[p.length - 1];
            const sp = sel !== null ? p[sel] : undefined;
            return (
              <>
                {BANDS.map((b, i) => {
                  const top = i === 0 ? yTop : yScale(volumeScale(BANDS[i - 1].lo));
                  const bottom = b.lo === 0 ? y0 : yScale(volumeScale(b.lo));
                  return (
                    <Group key={b.b}>
                      <Rect x={chartBounds.left} y={top} width={w} height={Math.max(0, bottom - top)} color={colors[b.b]} opacity={0.06} />
                      {b.lo > 0 && <SkLine p1={vec(chartBounds.left, bottom)} p2={vec(chartBounds.right, bottom)} color={colors[b.b]} strokeWidth={1} opacity={0.45}><DashPathEffect intervals={[3, 4]} /></SkLine>}
                    </Group>
                  );
                })}
                <Area points={p} y0={y0} curveType="monotoneX" opacity={0.16} animate={{ type: 'timing', duration: 600 }}>
                  <LinearGradient start={vec(0, yTop)} end={vec(0, y0)} colors={grad} positions={pos} />
                </Area>
                <Line points={p} curveType="monotoneX" strokeWidth={2.5} strokeCap="round" strokeJoin="round" animate={{ type: 'timing', duration: 600 }}>
                  <LinearGradient start={vec(0, yTop)} end={vec(0, y0)} colors={grad} positions={pos} />
                </Line>
                {live && sel === null && tail && typeof tail.y === 'number' && (
                  <>
                    <Circle cx={tail.x} cy={tail.y} r={ringR} color={colors[volumeOf(last)]} opacity={ringO} />
                    <Circle cx={tail.x} cy={tail.y} r={4.5} color={colors[volumeOf(last)]} />
                  </>
                )}
                {sp && typeof sp.y === 'number' && (
                  <>
                    <SkLine p1={vec(sp.x, chartBounds.top)} p2={vec(sp.x, y0)} color={colors.text} strokeWidth={1} opacity={0.7} />
                    <Circle cx={sp.x} cy={sp.y} r={5} color={colors[volumeOf(values[sel as number] ?? 0)]} />
                  </>
                )}
              </>
            );
          }}
        </CartesianChart>
      )}
      {bounds && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {BANDS.map((b, i) => (
            <Text key={b.b} numberOfLines={1} style={[styles.tag, { top: Math.max(2, (i === 0 ? bounds.top : yv(BANDS[i - 1].lo)) + 3), color: colors[b.b], backgroundColor: colors.labelBg }]}>
              {`${VOLUME_NAMES[b.b]} · ${b.lim}`}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

// ── variante 5 ──

export type LayerKey = 'video' | 'foto' | 'mod' | 'chat';
export interface LayersChartProps {
  /** per ogni secondo i byte al secondo dei tipi accesi, il più vecchio per primo */
  points: Record<LayerKey, number>[];
  keys: LayerKey[];
  kindColors: Record<LayerKey, string>;
  /** volume di ogni secondo per il nastro */
  totals: number[];
  colors: VolumeColors;
  height: number;
  selected: number | null;
  onSelect: (i: number | null) => void;
  label: string;
}

export function LayersChart({ points, keys, kindColors, totals, colors, height, selected, onSelect, label }: LayersChartProps) {
  const [bounds, setBounds] = useState<ChartBounds | null>(null);
  const [width, setWidth] = useState(0);
  const n = points.length;
  const data = useMemo(() => points.map((p, i) => ({ x: i, ...p })), [points]);
  const { press, tap } = usePick({ video: 0, foto: 0, mod: 0, chat: 0 } as Record<LayerKey, number>, n, onSelect, bounds);
  const top = Math.max(20_000, ...points.map((p) => keys.reduce((a, k) => a + p[k], 0))) * 1.08;
  const ribbonH = 12;
  const sel = selected !== null && selected < n ? selected : null;
  return (
    <View accessible accessibilityRole="adjustable" accessibilityLabel={label} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      <View style={{ height }}>
        {width > 0 && n > 1 && keys.length > 0 && (
          <CartesianChart
            explicitSize={{ width, height }} data={data} xKey="x" yKeys={keys} padding={PAD}
            domain={{ x: [0, n - 1], y: [0, top] }} onChartBoundsChange={setBounds}
            xAxis={{ lineWidth: 0, tickCount: 0 }} yAxis={[{ lineWidth: 0, tickCount: 0 }]} frame={{ lineWidth: 0 }}
            chartPressState={press} customGestures={tap} chartPressConfig={{ pan: { activateAfterLongPress: 100 } }}
            gestureHandlerConfig={{ enableContextMenu: false, userSelect: 'none' }}
          >
            {({ points: pts, chartBounds, yScale }) => {
              const x = sel !== null ? chartBounds.left + (sel / Math.max(1, n - 1)) * (chartBounds.right - chartBounds.left) : null;
              return (
                <>
                  <SkLine p1={vec(chartBounds.left, yScale(top / 2))} p2={vec(chartBounds.right, yScale(top / 2))} color={colors.track} strokeWidth={1} />
                  <StackedArea points={keys.map((k) => pts[k])} y0={yScale(0)} curveType="monotoneX" colors={keys.map((k) => kindColors[k])}
                    animate={{ type: 'timing', duration: 400 }} areaOptions={() => ({ opacity: 0.85 })} />
                  {x !== null && <SkLine p1={vec(x, chartBounds.top)} p2={vec(x, yScale(0))} color={colors.text} strokeWidth={1} opacity={0.75} />}
                </>
              );
            }}
          </CartesianChart>
        )}
      </View>
      {width > 0 && (
        <Canvas style={{ width, height: ribbonH, marginTop: 6 }}>
          {totals.map((v, i) => (
            <Rect key={i} x={(i / totals.length) * width} y={0} width={width / totals.length + 0.4} height={ribbonH} color={colors[volumeOf(v)]} />
          ))}
        </Canvas>
      )}
    </View>
  );
}

// ── variante 4 ──

/** Anello della percentuale passata; la parte colorata si allunga animata. */
export function TransferRing({ pct, color, track, size = 92 }: { pct: number; color: string; track: string; size?: number }) {
  const end = useSharedValue(0);
  useEffect(() => { end.value = withTiming(Math.max(0, Math.min(1, pct / 100)), { duration: 900, easing: Easing.out(Easing.cubic) }); }, [pct, end]);
  const r = size / 2 - 7;
  const path = useMemo(() => { const p = Skia.Path.Make(); p.addCircle(size / 2, size / 2, r); return p; }, [size, r]);
  return (
    <Canvas style={{ width: size, height: size }}>
      <Path path={path} style="stroke" strokeWidth={9} color={track} />
      <Group transform={[{ rotate: -Math.PI / 2 }]} origin={vec(size / 2, size / 2)}>
        <Path path={path} style="stroke" strokeWidth={9} strokeCap="round" color={color} start={0} end={end} />
      </Group>
    </Canvas>
  );
}

/** Barrette della velocità secondo per secondo; l'ultima entra crescendo. */
export function SparkBars({ values, colors, height = 56, selected, onSelect }: { values: number[]; colors: VolumeColors; height?: number; selected?: number | null; onSelect?: (i: number) => void }) {
  const [width, setWidth] = useState(0);
  const grow = useSharedValue(1);
  const lastLen = useRef(values.length);
  const lastVal = values[values.length - 1] ?? 0;
  useEffect(() => { grow.value = 0; grow.value = withTiming(1, { duration: 600, easing: Easing.out(Easing.quad) }); lastLen.current = values.length; }, [lastVal, values.length, grow]);
  const mx = Math.max(1, ...values);
  const bw = width / Math.max(1, values.length);
  const lastH = Math.max(2, (lastVal / mx) * (height - 4));
  const lastY = useDerivedValue(() => height - lastH * grow.value);
  const lastHH = useDerivedValue(() => lastH * grow.value);
  const tap = (x: number) => { if (onSelect && bw > 0) onSelect(Math.max(0, Math.min(values.length - 1, Math.floor(x / bw)))); };
  return (
    <View style={{ height }} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      onStartShouldSetResponder={() => !!onSelect} onResponderGrant={(e) => tap(e.nativeEvent.locationX)} onResponderMove={(e) => tap(e.nativeEvent.locationX)}>
      {width > 0 && (
        <Canvas style={{ width, height }}>
          {values.slice(0, -1).map((v, i) => {
            const h = Math.max(2, (v / mx) * (height - 4));
            return <RoundedRect key={i} x={i * bw + 1} y={height - h} width={Math.max(1, bw - 2)} height={h} r={2} color={colors[volumeOf(v)]} opacity={selected === i ? 1 : 0.85} />;
          })}
          {values.length > 0 && <Rect x={(values.length - 1) * bw + 1} y={lastY} width={Math.max(1, bw - 2)} height={lastHH} color={colors[volumeOf(lastVal)]} />}
          {selected !== null && selected !== undefined && <Rect x={selected * bw} y={0} width={bw} height={height} color={colors.text} opacity={0.12} />}
        </Canvas>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { position: 'absolute', left: 6, fontSize: 10.5, lineHeight: 15, fontWeight: '600', paddingHorizontal: 5, borderRadius: 5, overflow: 'hidden' },
});

