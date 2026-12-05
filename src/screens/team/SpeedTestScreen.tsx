// Prova di velocità 13 (4/12/2026 notte): la tavola «13 · Prova: tachimetro» approvata dall'utente in Claude Design,
// fatta schermata. Tutto si tocca e si muove: il tachimetro segue la prova dal vivo, il grafico della velocità si
// trascina, sulla mappa i puntini fanno la strada della fase in corso, ogni barra, numero e riga apre il suo perché.
// - Rete locale: ping al modem, poi download e upload con un collega sul Wi-Fi del negozio (non usa internet).
// - Cloud: prima il cloud da solo (il dispositivo scrive a sé stesso: c'è un numero anche senza colleghi), poi download
//   e upload con un collega raggiunto da remoto; circa 120 KB, solo dopo la conferma.
// - 5/12: è l'unica prova di velocità (la «prova tecnica» di prima, `SpeedTestCard`, è entrata qui): giro di tutti i
//   colleghi su tutte e due le strade, costo di una busta, le due strade a confronto, e per ogni numero che manca il
//   motivo scritto (`run.why`). Chi non risponde a 3 pacchetti si lascia: non conta come «100 % persi».
// Logica pura in `utils/sync/speedRun.ts` (la prova) e `utils/sync/speedReport.ts` (soglie, potenza del modem,
// consigli). Grafici: Skia (tachimetro, mappa, barre) e Victory Native XL (velocità nel tempo); sul web la schermata
// intera si apre dopo Skia (`SpeedTestScreenHost.web.tsx`). Dove non c'è misura si scrive «—», mai numeri inventati;
// i dati simulati esistono solo nella versione di sviluppo (`?demo=1`).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Canvas, Circle, DashPathEffect, Group, Line as SkLine, Path, RoundedRect, Skia, rect, vec, type SkPath } from '@shopify/react-native-skia';
import { Easing, runOnJS, useAnimatedReaction, useDerivedValue, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { CartesianChart, Line, useChartPressState, type ChartBounds } from 'victory-native';
import { useLocalSearchParams, useRouter } from '../../navigation/compat';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Backdrop } from '../../../components/ui/Backdrop';
import { Text } from '../../../components/ui/Text';
import { cardSurface } from '../../../components/ui/surfaces';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useChat } from '../../../contexts/ChatContext';
import { logEvent } from '../../../utils/activityLogCore';
import { syncHub, type NetPeerView } from '../../services/sync/hub';
import { engineLink, myEnvelopeMs, peerEnvelopeMs } from '../../services/sync/speedLink';
import { wifiLink } from '../../services/sync/wifiInfo';
import {
  METRICS, METRIC_KEYS, advice, bandOfFreq, delta, fiveGhzGuess, judge, linkNow, linkOfWire, mbText, metricText, modemPower,
  msText, parseHistory, pushHistory, sameKind, speedSeries, stdCode, stdName, transferSecs,
  type Device, type Judge, type MetricKey, type PastRun, type SpeedRun, type SpeedView, type WifiLink,
} from '../../../utils/sync/speedReport';
import { AWAY_ALONE_BYTES, AWAY_BYTES, AWAY_ECHO_BYTES, DEAD_AFTER, peerLap, runSpeed, SPEED_PLANS, type PeerLap } from '../../../utils/sync/speedRun';
import { demoSpeedLink } from './netDemo';

const HISTORY_KEY = '@syncro/prova-velocita';
const VIDEO = 7_000_000;
const PHOTO = 2_400_000;
const nf = (x: number, d: number) => x.toFixed(d).replace('.', ',');
const secText = (ms: number) => `${nf(ms / 1000, 1)} s`;
const withArticle = (n: string) => (/^(dispositivo|PC) /.test(n) ? `il ${n}` : n);
const BLUE = '#7DB4F5';

// ── tachimetro: scala a logaritmo da 1 a 1.000 Mbit/s, come la tavola ──
const gaugeFrac = (v: number) => Math.min(1, Math.log10(Math.max(1, v)) / 3);
const gaugePt = (v: number, r: number): [number, number] => { const a = Math.PI * (1 - gaugeFrac(v)); return [160 + r * Math.cos(a), 160 - r * Math.sin(a)]; };

function Gauge({ value, color, track, textColor, sub, big, unit, phase }: { value: number; color: string; track: string; textColor: string; sub: string; big: string; unit: string; phase: string }) {
  const f = useSharedValue(0);
  useEffect(() => { f.value = withTiming(gaugeFrac(value), { duration: 320, easing: Easing.out(Easing.cubic) }); }, [value, f]);
  const arc = useMemo(() => { const p = Skia.Path.Make(); p.addArc(rect(40, 40, 240, 240), 180, 180); return p; }, []);
  const nx = useDerivedValue(() => 160 + 120 * Math.cos(Math.PI * (1 - f.value)));
  const ny = useDerivedValue(() => 160 - 120 * Math.sin(Math.PI * (1 - f.value)));
  const nr = useDerivedValue(() => (f.value > 0.004 ? 11 : 0));
  const ticks = [1, 10, 100, 1000].map((v) => { const [x, y] = gaugePt(v, v === 1 || v === 1000 ? 120 : 143); return { x, y: v === 1 || v === 1000 ? y + 22 : y + 4, t: v === 1000 ? '1.000' : String(v) }; });
  return (
    <View style={{ width: 320, height: 212, alignSelf: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`Velocità: ${big} ${unit}. ${phase}`}>
      <Canvas style={{ width: 320, height: 190 }}>
        <Path path={arc} style="stroke" strokeWidth={16} strokeCap="round" color={track} />
        <Path path={arc} style="stroke" strokeWidth={16} strokeCap="round" color={color} start={0} end={f} />
        <Circle cx={nx} cy={ny} r={nr} color={textColor} />
        <Circle cx={nx} cy={ny} r={nr} color={track} style="stroke" strokeWidth={4} />
      </Canvas>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {ticks.map((k) => <Text key={k.t} style={[gs.tick, { left: k.x - 20, top: k.y - 10, color: sub }]}>{k.t}</Text>)}
        <Text style={[gs.big, { color: textColor }]} numberOfLines={1}>{big}</Text>
        <Text style={[gs.unit, { color: sub }]} numberOfLines={1}>{unit}</Text>
        <Text style={[gs.phase, { color: textColor }]} numberOfLines={1}>{phase}</Text>
      </View>
    </View>
  );
}
const gs = StyleSheet.create({
  tick: { position: 'absolute', width: 40, textAlign: 'center', fontSize: 10 },
  big: { position: 'absolute', left: 0, right: 0, top: 84, textAlign: 'center', fontSize: 46, lineHeight: 54, fontWeight: '600', fontVariant: ['tabular-nums'] },
  unit: { position: 'absolute', left: 0, right: 0, top: 146, textAlign: 'center', fontSize: 12 },
  phase: { position: 'absolute', left: 16, right: 16, top: 192, textAlign: 'center', fontSize: 12, lineHeight: 16 },
});

// ── la velocità secondo per secondo, trascinabile ──
type SpeedPt = { x: number; d: number | null; u: number | null };
function SpeedChart({ pts, end, top, colors, onPick }: { pts: SpeedPt[]; end: number; top: number; colors: { down: string; up: string; grid: string; text: string }; onPick: (i: number | null) => void }) {
  const [w, setW] = useState(0);
  const [b, setB] = useState<ChartBounds | null>(null);
  const { state: press, isActive } = useChartPressState({ x: 0, y: { d: 0, u: 0 } });
  const cb = useRef(onPick); cb.current = onPick;
  const pick = (i: number) => cb.current(i);
  const off = () => cb.current(null);
  useAnimatedReaction(() => (press.isActive.value ? press.matchedIndex.value : -1), (i, prev) => { if (i >= 0 && i !== prev) runOnJS(pick)(i); });
  useEffect(() => { if (!isActive) off(); }, [isActive]);
  const data = pts.length > 1 ? pts : [{ x: 0, d: null, u: null }, { x: end, d: null, u: null }];
  const grid = [0, top / 2, top];
  return (
    <View style={{ height: 130 }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {w > 0 && (
        <CartesianChart explicitSize={{ width: w, height: 130 }} data={data} xKey="x" yKeys={['d', 'u']} padding={{ left: 30, right: 0, top: 4, bottom: 18 }}
          domain={{ x: [0, Math.max(1, end)], y: [0, top] }} onChartBoundsChange={setB} chartPressState={press}
          xAxis={{ lineWidth: 0, tickCount: 0 }} yAxis={[{ lineWidth: 0, tickCount: 0 }]} frame={{ lineWidth: 0 }}
          chartPressConfig={{ pan: { activateAfterLongPress: 0 } }} gestureHandlerConfig={{ enableContextMenu: false, userSelect: 'none' }}>
          {({ points, chartBounds, yScale }) => (
            <>
              {grid.map((v) => <SkLine key={v} p1={vec(chartBounds.left, yScale(v))} p2={vec(chartBounds.right, yScale(v))} color={colors.grid} strokeWidth={1} />)}
              <Line points={points.d} color={colors.down} strokeWidth={2} curveType="monotoneX" connectMissingData={false} />
              <Line points={points.u} color={colors.up} strokeWidth={2} curveType="monotoneX" connectMissingData={false} />
            </>
          )}
        </CartesianChart>
      )}
      {b && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {grid.map((v) => <Text key={v} style={[ss.axisY, { top: b.top + (1 - v / top) * (b.bottom - b.top) - 7, color: colors.text }]}>{nf(v, 0)}</Text>)}
          <Text style={[ss.axisX, { left: b.left, color: colors.text }]}>0 s</Text>
          <Text style={[ss.axisX, { right: 0, color: colors.text }]}>{secText(end)}</Text>
        </View>
      )}
    </View>
  );
}
const ss = StyleSheet.create({
  axisY: { position: 'absolute', left: 0, width: 26, textAlign: 'right', fontSize: 9.5 },
  axisX: { position: 'absolute', bottom: 0, fontSize: 9.5 },
});

// ── la mappa: tu, il modem, il collega sul Wi-Fi, il cloud, il collega fuori ──
type NodeKey = 'tu' | 'modem' | 'lan' | 'cloud' | 'net';
const NODE_POS: Record<NodeKey, [number, number]> = { tu: [44, 52], modem: [167, 52], lan: [290, 52], cloud: [167, 146], net: [290, 146] };
const ICONS: Record<'dev' | 'modem' | 'cloud' | 'pc', string[]> = {
  dev: ['M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z', 'M11 18h2'],
  modem: ['M4 14h16v5H4z', 'M8 14l-2-7', 'M16 14l2-7', 'M8 17h.5', 'M11 17h.5'],
  cloud: ['M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z'],
  pc: ['M3 5h18v11H3z', 'M9 20h6', 'M12 16v4'],
};
const iconPaths = (k: keyof typeof ICONS): SkPath[] => ICONS[k].map((d) => Skia.Path.MakeFromSVGString(d)).filter((p): p is SkPath => !!p);

function MapDot({ route, clk, offset, color, s }: { route: [number, number][]; clk: SharedValue<number>; offset: number; color: string; s: number }) {
  const cx = useDerivedValue(() => {
    const f = (clk.value + offset) % 1;
    const seg = (route.length - 1) * f; const i = Math.min(route.length - 2, Math.floor(seg)); const g = seg - i;
    return (route[i][0] + (route[i + 1][0] - route[i][0]) * g) * s;
  });
  const cy = useDerivedValue(() => {
    const f = (clk.value + offset) % 1;
    const seg = (route.length - 1) * f; const i = Math.min(route.length - 2, Math.floor(seg)); const g = seg - i;
    return (route[i][1] + (route[i + 1][1] - route[i][1]) * g) * s;
  });
  return <Circle cx={cx} cy={cy} r={4} color={color} />;
}

interface MapEdge { a: NodeKey; b: NodeKey; label: string; color: string; dash?: boolean }
function NetMap({ nodes, edges, route, routeColor, period, selected, onPick, colors }: {
  nodes: { k: NodeKey; label: string; icon: keyof typeof ICONS }[]; edges: MapEdge[]; route: NodeKey[] | null; routeColor: string; period: number;
  selected: NodeKey; onPick: (k: NodeKey) => void; colors: { node: string; ring: string; on: string; text: string; sub: string; label: string };
}) {
  const [w, setW] = useState(0);
  const s = w ? w / 334 : 1;
  const clk = useSharedValue(0);
  const key = route ? route.join('-') : 'idle';
  useEffect(() => { clk.value = 0; clk.value = withRepeat(withTiming(1, { duration: period, easing: Easing.linear }), -1, false); }, [key, period, clk]);
  const pts = (route ?? (nodes.some((n) => n.k === 'lan') ? ['tu', 'modem', 'lan', 'modem', 'tu'] : ['tu', 'modem', 'tu'])).map((k) => NODE_POS[k as NodeKey]);
  const used = new Set<string>();
  if (route) for (let i = 0; i < route.length - 1; i++) { used.add(route[i] + route[i + 1]); used.add(route[i + 1] + route[i]); }
  const icons = useMemo(() => ({ dev: iconPaths('dev'), modem: iconPaths('modem'), cloud: iconPaths('cloud'), pc: iconPaths('pc') }), []);
  return (
    <View style={{ height: 200 * s }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {w > 0 && (
        <Canvas style={{ width: w, height: 200 * s }}>
          {edges.map((e) => {
            const [x1, y1] = NODE_POS[e.a]; const [x2, y2] = NODE_POS[e.b];
            return (
              <SkLine key={e.a + e.b} p1={vec(x1 * s, y1 * s)} p2={vec(x2 * s, y2 * s)} color={e.color} strokeWidth={used.has(e.a + e.b) ? 3 : 1.6} opacity={0.85}>
                {e.dash ? <DashPathEffect intervals={[5, 4]} /> : null}
              </SkLine>
            );
          })}
          {(route ? [0, 1 / 3, 2 / 3] : [0]).map((o) => <MapDot key={`${key}${o}`} route={pts} clk={clk} offset={o} color={route ? routeColor : colors.sub} s={s} />)}
          {nodes.map((n) => {
            const [x, y] = NODE_POS[n.k];
            return (
              <Group key={n.k}>
                <Circle cx={x * s} cy={y * s} r={22 * s} color={colors.node} />
                <Circle cx={x * s} cy={y * s} r={22 * s} color={selected === n.k ? colors.on : colors.ring} style="stroke" strokeWidth={2} />
                <Group transform={[{ translateX: (x - 12) * s }, { translateY: (y - 12) * s }, { scale: s }]}>
                  {icons[n.icon].map((p, i) => <Path key={i} path={p} style="stroke" strokeWidth={1.8} strokeCap="round" strokeJoin="round" color={colors.text} />)}
                </Group>
              </Group>
            );
          })}
        </Canvas>
      )}
      {w > 0 && (
        <View style={StyleSheet.absoluteFill}>
          {edges.map((e) => {
            const [x1, y1] = NODE_POS[e.a]; const [x2, y2] = NODE_POS[e.b];
            const flat = y1 === y2;
            const mx = ((x1 + x2) / 2) * s; const my = ((y1 + y2) / 2) * s;
            return (
              <View key={`l${e.a}${e.b}`} pointerEvents="none" style={[ms.edge, flat ? { left: mx - 50, top: my - 22, width: 100, alignItems: 'center' } : { left: mx + 6, top: my - 9 }]}>
                <Text style={[ms.edgeText, { color: e.color, backgroundColor: colors.label }]} numberOfLines={1}>{e.label}</Text>
              </View>
            );
          })}
          {nodes.map((n) => {
            const [x, y] = NODE_POS[n.k];
            return (
              <Pressable key={`p${n.k}`} onPress={() => onPick(n.k)} accessibilityRole="button" accessibilityLabel={n.label}
                style={[ms.node, { left: (x - 30) * s, top: (y - 26) * s, width: 60 * s, height: 72 * s }]}>
                <Text style={[ms.nodeText, { color: colors.sub, marginTop: 52 * s }]} numberOfLines={1}>{n.label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
const ms = StyleSheet.create({
  edge: { position: 'absolute' },
  edgeText: { fontSize: 9.5, paddingHorizontal: 6, lineHeight: 16, borderRadius: 8, overflow: 'hidden' },
  node: { position: 'absolute', alignItems: 'center' },
  nodeText: { fontSize: 10, textAlign: 'center', width: 90 },
});

// ── barre: pacchetti e prove di prima ──
function Bars({ bars, height, selected, onPick, grid, gridColor, textColor, left = 30, label }: {
  bars: { h: number; c: string; op?: number }[]; height: number; selected: number | null; onPick: (i: number) => void;
  grid?: { f: number; t: string }[]; gridColor: string; textColor: string; left?: number; label: string;
}) {
  const [w, setW] = useState(0);
  const iw = Math.max(1, w - left);
  const bw = iw / Math.max(1, bars.length);
  const tap = (x: number) => { const i = Math.floor((x - left) / bw); if (i >= 0 && i < bars.length) onPick(i); };
  return (
    <Pressable onPress={(e) => tap(e.nativeEvent.locationX)} style={{ height }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
      accessibilityRole="adjustable" accessibilityLabel={label}>
      {w > 0 && (
        <Canvas style={{ width: w, height }}>
          {(grid ?? []).map((g) => <SkLine key={g.t} p1={vec(left, height - g.f * (height - 4))} p2={vec(w, height - g.f * (height - 4))} color={gridColor} strokeWidth={1} />)}
          {bars.map((b, i) => {
            const h = Math.max(1, b.h * (height - 4));
            return (
              <Group key={i}>
                <RoundedRect x={left + i * bw + Math.min(2, bw * 0.15)} y={height - h} width={Math.max(1, bw - Math.min(4, bw * 0.3))} height={h} r={Math.min(4, bw / 4)} color={b.c} opacity={b.op ?? 1} />
                {selected === i && <RoundedRect x={left + i * bw} y={0} width={bw} height={height} r={3} color={textColor} opacity={0.14} />}
              </Group>
            );
          })}
        </Canvas>
      )}
      {(grid ?? []).map((g) => <Text key={g.t} pointerEvents="none" style={[ss.axisY, { top: height - g.f * (height - 4) - 7, color: textColor }]}>{g.t}</Text>)}
    </Pressable>
  );
}

// ── la schermata ──
type Live = { view: SpeedView; t: number; phase: number; label: string } | null;
interface DevRow { id: string; name: string; me: boolean; link: WifiLink }
const linkOf = (o: Partial<WifiLink>): WifiLink => ({ std: null, link: null, tx: null, rx: null, maxTx: null, maxRx: null, freq: null, rssi: null, signal: null, can: [], g5: false, g6: false, ...o });
const DEMO_DEVS: DevRow[] = [
  { id: 'me', name: 'Il tuo dispositivo', me: true, link: linkOf({ std: 6, rx: 1201, maxRx: 1201, freq: 5180, signal: 82, can: [8, 6, 5, 4] }) },
  { id: 'demo-a', name: 'dispositivo di Anna', me: false, link: linkOf({ std: 4, link: 72, maxRx: 72, freq: 2437, signal: 41, can: [5, 4] }) },
];
const DEMO_HIST: PastRun[] = [9.8, 10.4, 6.1, 11.6, 12.1, 12.9, 12.8].map((d, i) => ({ when: Date.now() - (7 - i) * 86_400_000, peerName: 'dispositivo di Anna', m: { down: d, up: d * 0.88, rtt: [5.2, 4.8, 11.3, 4.4, 4.2, 4, 4.1][i], load: 18, jit: 1, lost: 0 } }));
const DAYS = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const whenText = (t: number) => {
  const d = new Date(t); const n = new Date();
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (d.toDateString() === n.toDateString()) return `oggi alle ${hm}`;
  const y = new Date(n); y.setDate(n.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `ieri alle ${hm}`;
  return `${DAYS[d.getDay()]} ${d.getDate()} alle ${hm}`;
};
const dayShort = (t: number) => { const d = new Date(t); return d.toDateString() === new Date().toDateString() ? 'oggi' : DAYS[d.getDay()]; };

export default function SpeedTestScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ demo?: string; prova?: string }>();
  const demo = __DEV__ && params.demo === '1';
  const chat = useChat();
  const team = chat.state?.team;
  const gold = t.colors.accent ?? '#D4AF37';
  const tone: Record<Judge, string> = { good: t.colors.success ?? '#34D399', mid: t.colors.warning ?? '#F5B544', bad: t.colors.error ?? '#F87171' };

  const [view, setView] = useState<SpeedView>('shop');
  const [runs, setRuns] = useState<Record<SpeedView, SpeedRun | null>>({ shop: null, away: null });
  const [live, setLive] = useState<Live>(null);
  const [hist, setHist] = useState<Record<SpeedView, PastRun[]>>({ shop: demo ? DEMO_HIST : [], away: [] });
  const [ask, setAsk] = useState<string | null>(null);
  const [tile, setTile] = useState<MetricKey | null>('down');
  const [node, setNode] = useState<NodeKey>('modem');
  const [pk, setPk] = useState<number | null>(null);
  const [sp, setSp] = useState<number | null>(null);
  const [pw, setPw] = useState<string>('max');
  const [wi, setWi] = useState(false);
  const [devOpen, setDevOpen] = useState<string | null>(null);
  const [mate, setMate] = useState<string | null>(null);
  const [histSel, setHistSel] = useState<number | null>(null);
  const [adv, setAdv] = useState<string | null>(null);
  const [peers, setPeers] = useState<NetPeerView[]>([]);
  const [me, setMe] = useState<WifiLink | null>(null);
  // il giro dei colleghi dell'ultima prova (chiave «strada:collega») e il costo di una busta per dispositivo («me» o il collega)
  const [laps, setLaps] = useState<Record<string, PeerLap>>({});
  const [bench, setBench] = useState<Record<string, number | null>>({});
  const signals = useRef(new Map<string, number[]>());
  const [, setTick] = useState(0);
  const cancelled = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    void AsyncStorage.getItem(HISTORY_KEY).then((s) => {
      if (!s || demo) return;
      try { const v = JSON.parse(s); setHist({ shop: parseHistory(v?.shop), away: parseHistory(v?.away) }); } catch { /* storico rotto: si riparte */ }
    });
    const step = () => {
      const v = syncHub.view?.();
      setPeers(v?.peers ?? []);
      const mine = demo ? DEMO_DEVS[0].link : wifiLink();
      setMe(mine);
      // segnale degli ultimi 10 minuti, un punto ogni 10 s, solo mentre la schermata è aperta
      const add = (id: string, sig: number | null) => { if (sig === null) return; const a = signals.current.get(id) ?? []; a.push(sig); signals.current.set(id, a.slice(-60)); };
      if (demo) DEMO_DEVS.forEach((d, i) => add(d.id, (d.link.signal ?? 50) + Math.sin(Date.now() / 7000 + i * 2) * (i ? 12 : 4)));
      else { add('me', mine?.signal ?? null); (v?.peers ?? []).forEach((p) => add(p.id, linkOfWire(p.stats?.wl)?.signal ?? null)); }
      setTick((n) => n + 1);
    };
    step();
    const i = setInterval(step, 10_000);
    return () => { cancelled.current = true; clearInterval(i); };
  }, [demo]);

  // chi c'è: nel negozio (Wi-Fi) e fuori (internet). Con i dati simulati, Anna sul Wi-Fi e Marco da casa.
  const nameOf = (id: string) => (demo ? (id === 'demo-a' ? 'dispositivo di Anna' : 'PC di Marco') : `dispositivo di ${team?.members[id]?.name ?? 'un collega'}`);
  const short = (id: string) => (demo ? (id === 'demo-a' ? 'Anna' : 'Marco') : team?.members[id]?.name ?? 'Collega');
  const lanPeers = demo ? [{ id: 'demo-a', rtt: 9.1 }] : peers.filter((p) => p.route === 'lan').map((p) => ({ id: p.id, rtt: p.rttLan }));
  // Cloud: chi si raggiunge da internet adesso, anche se è sul Wi-Fi del negozio (4/12 notte: prima solo chi era fuori,
  // e con tutti nel negozio la prova dal cloud non partiva). Prima chi è fuori, poi chi ha internet acceso.
  // 5/12: in fondo chi ha solo il permesso ma dal cloud adesso non si sente (app chiusa): prima si partiva da lui e
  // la prova dava «100 % persi».
  const netPeers = demo ? [{ id: 'demo-m', rtt: 190 as number | null, live: true }] : [...peers.filter((p) => p.route === 'net'), ...peers.filter((p) => p.route !== 'net' && p.net && p.netLive), ...peers.filter((p) => p.route !== 'net' && p.net && !p.netLive)]
    .map((p) => ({ id: p.id, rtt: p.rttNet, live: p.route === 'net' || !!p.netLive }));
  const devices: DevRow[] = demo ? DEMO_DEVS : [
    ...(me ? [{ id: 'me', name: 'Il tuo dispositivo', me: true, link: me }] : []),
    ...peers.filter((p) => p.route === 'lan').map((p) => ({ id: p.id, name: nameOf(p.id), me: false, link: linkOfWire(p.stats?.wl) })).filter((d): d is DevRow => !!d.link),
  ];
  const devs: Device[] = devices.map((d) => ({ id: d.id, name: d.name, me: d.me, link: d.link }));
  const modem = modemPower(devs);
  const cand = devices.find((d) => !d.me && bandOfFreq(d.link.freq) === '2,4 GHz' && fiveGhzGuess(d, modem)) ?? devices.find((d) => bandOfFreq(d.link.freq) === '2,4 GHz' && fiveGhzGuess(d, modem));
  const candGuess = cand ? fiveGhzGuess(cand, modem) : null;
  const linkShown = (d: DevRow) => (wi && cand && d.id === cand.id && candGuess ? candGuess : linkNow(d.link));

  const start = async (v: SpeedView, only?: string) => {
    if (live) return;
    const cands = only ? [only] : (v === 'shop' ? lanPeers : netPeers).map((p) => p.id);
    const via = v === 'shop' ? 'lan' : 'net';
    const stopped = () => cancelled.current;
    setView(v); setAsk(null); setPk(null); setSp(null);
    setLive({ view: v, t: 0, phase: 0, label: SPEED_PLANS[v].ping.label });
    try {
      // 1. chi risponde: la prova grande si fa col primo collega vivo; chi tace a 3 pacchetti resta scritto nel suo giro
      const found: Record<string, PeerLap> = {};
      let peer: string | null = demo ? cands[0] ?? null : null;
      if (!demo) for (const id of cands) {
        setLive({ view: v, t: 0, phase: 0, label: `Cerco ${withArticle(nameOf(id))}…` });
        const lap = await peerLap({ link: engineLink(id, via), view: v, name: nameOf(id), count: DEAD_AFTER, cancelled: stopped });
        if (stopped()) return;
        if (lap.rtt !== null) { peer = id; break; }
        found[`${v}:${id}`] = lap;
      }
      const link = demo ? demoSpeedLink(v) : engineLink(peer, via);
      // 2. la prova grande
      const run = await runSpeed({
        view: v, link, peer, peerName: peer ? nameOf(peer) : null, cancelled: () => cancelled.current,
        onUpdate: (p) => {
          if (cancelled.current) return;
          setLive({ view: v, t: p.t, phase: p.phase, label: p.label });
          setRuns((r) => ({ ...r, [v]: { ...p.run, phases: p.run.phases.map((x) => ({ ...x })), packets: [...p.run.packets], samples: [...p.run.samples] } }));
        },
      });
      if (cancelled.current) return;
      // nessuno dei colleghi ha risposto: il motivo vero, non «nessun collega»
      const silent = Object.values(found);
      if (!peer && silent.length) for (const k of ['down', 'up', 'load'] as const) run.why = { ...run.why, [k]: silent.length === 1 ? silent[0].why ?? '' : `nessuno dei ${silent.length} colleghi ha risposto ${v === 'shop' ? 'sulla rete locale' : 'da remoto'}: hanno l'app chiusa` };
      setRuns((r) => ({ ...r, [v]: run }));
      // 3. il giro dei colleghi: ping di mezzo e peggiore con ognuno; sulla rete locale anche un secondo di download e
      //    uno di upload (con chi ha fatto la prova grande valgono i suoi numeri). Da remoto solo il ping: costa internet.
      const endT = run.phases[2]?.b ?? 0;
      if (!demo) for (const id of cands) {
        if (found[`${v}:${id}`] || stopped()) continue;
        setLive({ view: v, t: endT, phase: 3, label: `Giro dei colleghi: ${nameOf(id)}…` });
        const lap = await peerLap({ link: engineLink(id, via), view: v, name: nameOf(id), count: 5, flowMs: v === 'shop' && id !== peer ? 1_000 : 0, cancelled: stopped });
        found[`${v}:${id}`] = id === peer ? { ...lap, down: run.m.down, up: run.m.up, why: run.why?.down ?? run.why?.up ?? lap.why } : lap;
      } else if (peer) found[`${v}:${peer}`] = { rtt: v === 'shop' ? 9.1 : 190, worst: v === 'shop' ? 14 : 260, sent: 5, lost: 0, down: run.m.down, up: run.m.up, why: null };
      if (stopped()) return;
      setLaps((l) => ({ ...Object.fromEntries(Object.entries(l).filter(([k]) => !k.startsWith(`${v}:`) || (only !== undefined && k !== `${v}:${only}`))), ...found }));
      // 4. quanto costa una busta da 45 KB: qui e sui colleghi che hanno risposto e sanno dirlo
      setLive({ view: v, t: endT, phase: 3, label: 'Costo di una busta sui dispositivi…' });
      const cost: Record<string, number | null> = { me: demo ? 3.2 : myEnvelopeMs() };
      if (!demo) for (const id of cands) {
        if (found[`${v}:${id}`]?.rtt == null || stopped()) continue;
        cost[id] = await peerEnvelopeMs(id, chat.state?.contacts[id]?.pv);
      } else if (peer) cost[peer] = 4.6;
      if (stopped()) return;
      setBench((b) => ({ ...b, ...cost }));
      // una prova senza nessuna misura (collega non raggiunto) non diventa la «prova di prima» dei confronti (5/12)
      if (METRIC_KEYS.some((k) => k !== 'lost' && run.m[k] != null)) setHist((h) => {
        const next = { ...h, [v]: pushHistory(h[v], run) };
        if (!demo) void AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        return next;
      });
      setHistSel(null);
      logEvent('team', `prova di velocità ${v === 'shop' ? 'rete locale' : 'cloud'}${peer ? ` con ${peer.slice(0, 8)}` : ''}: ${METRIC_KEYS.map((k) => `${k} ${run.m[k] ?? '—'}`).join(', ')}${run.modem ? `, modem ${run.modem}` : ''}${run.echoMbps != null ? `, andata e ritorno col cloud ${run.echoMbps} Mbit/s` : ''}; giro: ${Object.entries(found).map(([k, l]) => `${k.slice(k.indexOf(':') + 1, k.indexOf(':') + 9)} ${l.rtt ?? 'muto'}`).join(', ') || 'nessun collega'}`);
    } finally {
      if (!cancelled.current) setLive(null);
    }
  };
  // «Prova adesso» dalla Rete del team (tavola 20, 5/12): la prova sulla rete locale parte da sola, una volta, dopo il
  // primo giro di lettura dei colleghi (la `start` dell'ultimo disegno, non quella del primo, che non li conosceva)
  const startRef = useRef(start);
  startRef.current = start;
  const autoRun = useRef(false);
  useEffect(() => {
    if (params.prova !== '1' || autoRun.current) return;
    const id = setTimeout(() => { autoRun.current = true; void startRef.current('shop'); }, 1_200);
    return () => clearTimeout(id);
  }, [params.prova]);

  // ── quello che si vede adesso ──
  const shop = view === 'shop';
  const R = runs[view];
  const isLive = live?.view === view;
  const has = !!R;
  const accent = shop ? gold : BLUE;
  const phases = R?.phases ?? [];
  const planMs = shop ? [1_500, 3_000, 3_000] : [1_200, 1_500, 1_500];
  // «la prova di prima»: l'ultima dello storico che non è quella a schermo (una prova senza misure non entra nello storico)
  const shownInHist = !!R && !isLive && hist[view].length > 0 && hist[view][hist[view].length - 1].when === R.when;
  // e solo una prova dello stesso tipo: fino al 4/12 il ping dal cloud era quello fino a un collega (circa 225 ms),
  // dal 5/12 è quello del cloud da solo (circa 60 ms): confrontarli darebbe un «−165 da prima» finto
  const lastPast = hist[view].slice(0, hist[view].length - (shownInHist ? 1 : 0)).reverse().find((h) => !R || sameKind(h, R));
  // la prova grande è ancora in corso: i numeri sono parziali, niente confronti (5/12: «+100 da prima» a metà prova)
  const measuring = isLive && live!.phase < 3;
  // senza colleghi restano due misure vere: il collegamento col modem letto dal dispositivo, e l'andata e ritorno col cloud
  const meRx = me ? me.rx ?? me.link : null;
  const meTx = me ? me.tx ?? me.link : null;
  const altOf = (k: MetricKey): { v: number; sub: string; row: string } | null => {
    if (!R || measuring || R.m[k] !== null) return null;
    if (shop && k === 'down' && meRx) return { v: meRx, sub: 'col modem', row: 'Collegamento col modem, in arrivo' };
    if (shop && k === 'up' && meTx) return { v: meTx, sub: 'col modem', row: 'Collegamento col modem, in partenza' };
    if (!shop && k === 'down' && R.echoMbps) return { v: R.echoMbps, sub: 'col cloud', row: 'Andata e ritorno col cloud (pezzi da 14 KB)' };
    return null;
  };

  let val = 0; let unit = ''; let big = '—';
  if (!has) { unit = shop ? 'tocca «Prova la rete locale»' : 'prova dal cloud non ancora fatta'; }
  else if (measuring && live && (live.phase === 1 || live.phase === 2)) {
    const ph = phases[live.phase];
    const s = speedSeries(R.samples.filter((x) => x.dn === (live.phase === 1)), ph.a, live.t);
    val = s.length ? s[s.length - 1].v : 0;
    big = val > 0 ? mbText(val) : '…'; unit = live.phase === 1 ? 'Mbit/s in download' : 'Mbit/s in upload';
  } else if (measuring) { big = '…'; unit = ''; }
  else if (R.m.down !== null) { val = R.m.down; big = mbText(R.m.down); unit = 'Mbit/s in download'; }
  // senza download con un collega: quello che si è misurato davvero, col suo nome
  else if (altOf('down')) { const a = altOf('down')!; val = a.v; big = mbText(a.v); unit = shop ? 'Mbit/s, collegamento col modem' : 'Mbit/s di andata e ritorno col cloud'; }
  else if (R.m.rtt !== null) { big = msText(R.m.rtt); unit = shop ? 'ms di ping al modem' : 'ms di ping al cloud'; }
  else { unit = 'nessuna misura: tocca un numero per il motivo'; }
  const phaseText = isLive ? live!.label : has ? `Prova finita · ${shop ? 'rete locale' : 'cloud'}` : shop ? '' : 'Tocca «Prova dal cloud»';
  const steps = [0, 1, 2].map((k) => {
    const skipped = !!phases[k]?.skipped;
    const f = !has || skipped ? 0 : !isLive ? 1 : live!.phase > k ? 1 : live!.phase === k ? Math.min(1, (live!.t - (phases[k]?.a ?? 0)) / planMs[k]) : 0;
    return { f, t: `${phases[k]?.short ?? [SPEED_PLANS[view].ping.short, 'Download', 'Upload'][k]}${skipped ? ' · saltato' : ''}`, on: f > 0 && f < 1 };
  });
  const M = R?.m;
  const tiles = METRIC_KEYS.map((k) => {
    const v = M?.[k] ?? null;
    const d = v === null || measuring ? null : delta(k, view, v, lastPast?.m[k]);
    const alt = altOf(k);
    // a prova in corso i pacchetti persi sono un conto a metà: si scrivono alla fine
    const text = measuring && (v === null || k === 'lost') ? '…' : v !== null ? metricText(k, v) : alt ? mbText(alt.v) : '—';
    return { k, v, alt, text, c: v === null ? (alt ? t.colors.textPrimary : t.colors.textMuted) : tone[judge(k, view, v)], d };
  });
  const td = tile ? (() => {
    const D = METRICS[tile]; const [g, m, top, hi] = D.th[view]; const v = M?.[tile] ?? null;
    const sc = (x: number) => Math.max(0, Math.min(97, (x / top) * 100));
    return { D, v, g: hi ? sc(m) : sc(g), a: hi ? sc(g) - sc(m) : sc(m) - sc(g), hi, mark: v === null ? null : sc(v), th0: g };
  })() : null;
  const meaning = !has ? (shop ? '' : 'La prova dal cloud misura la strada che fanno modifiche e chat quando passano da internet, come per chi lavora fuori dal negozio.')
    : shop ? (isLive ? 'Durante la prova l’app continua a funzionare: le modifiche passano davanti.'
      : R.m.down ? `Un video da 7 MB si scarica in circa ${nf(transferSecs(VIDEO, R.m.down) ?? 0, 0)} secondi; una foto in ${(transferSecs(PHOTO, R.m.down) ?? 0) < 1 ? 'meno di 1' : `circa ${nf(transferSecs(PHOTO, R.m.down) ?? 0, 0)}`}.` : '')
      : isLive ? 'La prova passa da internet, attraverso il cloud.'
        : R.m.rtt !== null ? `Attraverso il cloud una modifica arriva in circa ${Math.round((R.cloud ? R.m.rtt : R.m.rtt / 2) + 50)} ms (normale sotto 300 ms). Foto e video non passano dal cloud.` : '';
  const runTxt = isLive ? (measuring ? `Prova in corso… ${Math.round((steps.reduce((a, s) => a + s.f, 0) / Math.max(1, steps.filter((s) => !/saltato/.test(s.t)).length)) * 100)} %` : 'Giro dei colleghi…') : shop ? (has ? 'Rifai la prova della rete locale' : 'Prova la rete locale') : has ? 'Rifai la prova dal cloud' : 'Prova dal cloud';
  const awayPeer = netPeers[0]?.id;

  // velocità nel tempo
  const from = phases[1]?.a ?? 0;
  const spEnd = has && phases[2]?.b ? phases[2].b - from : planMs[1] + planMs[2];
  const series = R ? speedSeries(R.samples, from, isLive ? live!.t : phases[2]?.b ?? from) : [];
  const spPts: SpeedPt[] = series.map((p) => ({ x: p.at - from, d: p.dn ? p.v : null, u: p.dn ? null : p.v }));
  const spTop = Math.max(shop ? 20 : 4, Math.ceil(Math.max(0, ...series.map((p) => p.v)) * 1.15));
  const spSel = sp !== null ? spPts[sp] : null;
  const spPacket = spSel && R ? R.packets.find((p) => p.rtt !== null && Math.abs(p.at - (spSel.x + from)) < 150) : undefined;

  // mappa
  const lanId = lanPeers[0]?.id; const netId = netPeers[0]?.id;
  const mapNodes: { k: NodeKey; label: string; icon: keyof typeof ICONS }[] = [
    { k: 'tu', label: 'Tu', icon: 'dev' }, { k: 'modem', label: 'Modem', icon: 'modem' },
    ...(lanId ? [{ k: 'lan' as NodeKey, label: short(lanId), icon: 'dev' as const }] : []),
    { k: 'cloud', label: 'Cloud', icon: 'cloud' },
    ...(netId ? [{ k: 'net' as NodeKey, label: demo ? 'PC di Marco' : short(netId), icon: (demo ? 'pc' : 'dev') as keyof typeof ICONS }] : []),
  ];
  const lanDev = devices.find((d) => d.id === lanId);
  const lanLink = lanDev ? linkShown(lanDev) : null;
  const myLink = me ? linkNow(me) : null;
  const shopRun = runs.shop; const awayRun = runs.away;
  const edges: MapEdge[] = [
    { a: 'tu', b: 'modem', label: `${shopRun?.m.rtt != null ? `${msText(shopRun.m.rtt)} ms` : '—'}${myLink ? ` · ${mbText(myLink)}` : ''}`, color: tone.good },
    ...(lanId ? [{ a: 'modem' as NodeKey, b: 'lan' as NodeKey, label: wi && cand?.id === lanId && candGuess ? `stima: ${mbText(candGuess)}` : `${lanPeers[0].rtt != null ? `${msText(lanPeers[0].rtt)} ms` : '—'}${lanLink ? ` · ${mbText(lanLink)}` : ''}`, color: lanLink && lanLink > 400 ? tone.good : tone.mid }] : []),
    { a: 'modem', b: 'cloud', label: awayRun?.cloud && awayRun.m.rtt != null ? `${msText(awayRun.m.rtt)} ms` : 'internet', color: BLUE, dash: true },
    ...(netId ? [{ a: 'cloud' as NodeKey, b: 'net' as NodeKey, label: laps[`away:${netId}`]?.rtt != null ? `${msText(laps[`away:${netId}`].rtt!)} ms` : netPeers[0].rtt != null ? `${msText(netPeers[0].rtt)} ms` : '—', color: BLUE, dash: true }] : []),
  ];
  const ph = isLive ? phases[live!.phase]?.key : null;
  const route: NodeKey[] | null = !isLive || !ph ? null : shop
    ? (ph === 'modem' ? ['tu', 'modem', 'tu'] : ph === 'down' ? ['lan', 'modem', 'tu'] : ['tu', 'modem', 'lan'])
    : (ph === 'ping' ? ['tu', 'modem', 'cloud', 'modem', 'tu'] : ph === 'down' ? ['net', 'cloud', 'modem', 'tu'] : ['tu', 'modem', 'cloud', 'net']);
  const routeOk = route && route.every((k) => mapNodes.some((n) => n.k === k)) ? route : null;
  const ndRows = (): { title: string; sub: string; rows: [string, string][] } => {
    const meDev = devices.find((d) => d.me);
    if (node === 'tu') return { title: 'Il tuo dispositivo', sub: meDev ? `Collegato al modem sui ${bandOfFreq(meDev.link.freq) ?? '—'}.` : 'Il collegamento Wi-Fi non si legge su questo dispositivo.', rows: meDev ? [['Collegato a', `${linkNow(meDev.link) != null ? mbText(linkNow(meDev.link)!) : '—'} Mbit/s`], ['Standard', `${stdName(meDev.link.std) ?? '—'}${bandOfFreq(meDev.link.freq) ? `, ${bandOfFreq(meDev.link.freq)}` : ''}`], ['Segnale', meDev.link.signal != null ? `${meDev.link.signal} %` : '—'], ['Ping al modem', shopRun?.m.rtt != null ? `${msText(shopRun.m.rtt)} ms` : '—']] : [] };
    if (node === 'modem') return { title: 'Il modem del negozio', sub: 'Tutto quello che passa sulla rete locale del negozio passa da qui. Standard e velocità li leggono i dispositivi dal loro collegamento.', rows: [['Standard', modem.std ? `${stdName(modem.std)} (${stdCode(modem.std)})` : '—'], ['Massimo visto', modem.max ? `${mbText(modem.max)} Mbit/s${modem.band ? `, ${modem.band}` : ''}` : '—'], ...(Object.entries(modem.byBand).map(([b, v]) => [`Massimo sui ${b}`, `${mbText(v as number)} Mbit/s`] as [string, string])), ['Ping', shopRun?.m.rtt != null ? `${msText(shopRun.m.rtt)} ms` : '—'], ...(shopRun?.modem ? [['Indirizzo', shopRun.modem] as [string, string]] : [])] };
    if (node === 'lan' && lanDev) return { title: cap(lanDev.name), sub: `È sui ${bandOfFreq(lanDev.link.freq) ?? '—'}${bandOfFreq(lanDev.link.freq) === '2,4 GHz' ? ', la banda più lenta: per questo i file con lui vanno più piano.' : '.'}`, rows: [['Collegato a', `${lanLink != null ? mbText(lanLink) : '—'} Mbit/s${wi && cand?.id === lanDev.id ? ' (stima sui 5 GHz)' : ''}`], ['Standard', `${stdName(lanDev.link.std) ?? '—'}${bandOfFreq(lanDev.link.freq) ? `, ${bandOfFreq(lanDev.link.freq)}` : ''}`], ['Segnale', lanDev.link.signal != null ? `${lanDev.link.signal} %` : '—'], ['Ping', lanPeers[0]?.rtt != null ? `${msText(lanPeers[0].rtt!)} ms` : '—'], ['Sa fare', stdName(Math.max(0, ...lanDev.link.can)) ?? '—']] };
    if (node === 'cloud') return { title: 'Il cloud', sub: 'Il server dove passano modifiche e chat quando la rete locale non basta, per esempio con un collega fuori dal negozio. Foto e video non passano da qui.', rows: [['Che cosa passa', 'modifiche, prodotti, spostamenti, chat'], ['Ping al cloud', awayRun?.cloud && awayRun.m.rtt != null ? `${msText(awayRun.m.rtt)} ms (normale sotto 300 ms)` : '— (fai la prova dal cloud)'], ['Andata e ritorno', awayRun?.echoMbps != null ? `${mbText(awayRun.echoMbps)} Mbit/s con pezzi da 14 KB` : '—'], ['Prova dal cloud', awayRun ? whenText(awayRun.when) : 'non fatta oggi']] };
    if (node === 'net' && netId) return { title: cap(nameOf(netId)), sub: 'Raggiunto da internet, attraverso il cloud.', rows: [['Ping', laps[`away:${netId}`]?.rtt != null ? `${msText(laps[`away:${netId}`].rtt!)} ms (normale sotto 600 ms)` : netPeers[0]?.rtt != null ? `${msText(netPeers[0].rtt!)} ms` : '—'], ['Download / upload', awayRun?.peer === netId ? `${awayRun.m.down != null ? mbText(awayRun.m.down) : '—'} / ${awayRun.m.up != null ? mbText(awayRun.m.up) : '—'} Mbit/s` : '— (fai la prova dal cloud)'], ['Foto e video', 'solo sulla rete locale del negozio']] };
    return { title: 'Nessuno qui', sub: '', rows: [] };
  };
  const nd = ndRows();

  // pacchetti
  const pkTop = shop ? 300 : 1000;
  const PY = (r: number) => Math.max(0.03, Math.log10(Math.max(1, r)) / Math.log10(pkTop));
  const thr = METRICS.rtt.th[view];
  const pkBars = (R?.packets ?? []).map((p) => ({ h: p.rtt === null ? 1 : PY(p.rtt), c: p.rtt === null ? tone.bad : p.rtt <= thr[0] ? tone.good : p.rtt <= thr[1] ? tone.mid : tone.bad, op: p.rtt === null ? 0.45 : 1 }));
  const pkSel = pk !== null ? R?.packets[pk] : undefined;
  const pkTxt = pkSel && R ? `Pacchetto ${pk! + 1} di ${R.packets.length} · ${pkSel.phase === 0 ? 'a rete ferma' : pkSel.phase === 1 ? 'durante il download' : 'durante l’upload'} · partito a ${secText(pkSel.at)}. ${pkSel.rtt === null ? 'Perso: non è tornato in tempo.' : `Tornato dopo ${msText(pkSel.rtt)} ms${pkSel.rtt > thr[0] ? ', più lento: in quel momento la rete era piena.' : '.'}`}`
    : has ? `Tocca una barra per leggere il suo pacchetto.${R.m.rtt != null ? ` A rete ferma il ping è ${msText(R.m.rtt)} ms` : ''}${R.m.load != null ? `; durante download e upload ${R.m.load > (R.m.rtt ?? 0) ? 'sale a' : 'resta'} ${msText(R.m.load)} ms.` : '.'}` : 'Le barre compaiono durante la prova.';

  // potenza del modem
  const PWP = (v: number) => Math.max(2, Math.min(100, (Math.log10(Math.max(10, v) / 10) / 3) * 100));
  const pwRows = [
    ...Object.entries(modem.byBand).map(([b, v]) => ({ k: `m-${b}`, t: `Modem, ${b}`, v: v as number, c: b === modem.band ? gold : t.colors.textMuted, ghost: null as number | null })),
    ...devices.map((d) => ({ k: d.id, t: d.me ? 'Il tuo dispositivo' : cap(d.name), v: linkShown(d) ?? 0, c: (linkShown(d) ?? 0) > 400 ? tone.good : tone.mid, ghost: cand && d.id === cand.id && !wi ? candGuess : null })),
  ];
  const pwDetail = (): { title: string; what: string; rows: [string, string][] } => {
    if (pw === 'std') return { title: modem.std ? stdName(modem.std)! : 'Standard non letto', what: modem.std ? `Lo standard migliore visto con questo modem. ${modem.std >= 6 ? 'Wi-Fi 6 e 7 reggono molti dispositivi insieme senza rallentare.' : 'Uno standard più nuovo reggerebbe più dispositivi insieme.'}` : 'Nessun dispositivo del team ha detto il suo collegamento Wi-Fi.', rows: [['Più vecchi', 'Wi-Fi 4 (2009), Wi-Fi 5 (2014)'], ['Più nuovo', 'Wi-Fi 7: serve solo se tutti i dispositivi lo hanno']] };
    if (pw === 'band') return { title: modem.band ?? 'Banda non letta', what: 'I 5 GHz sono veloci ma arrivano meno lontano dei 2,4 GHz, che passano i muri ma hanno più disturbi.', rows: Object.entries(modem.byBand).map(([b, v]) => [b, `fino a ${mbText(v as number)} Mbit/s visti`] as [string, string]) };
    if (pw === 'max' || pw.startsWith('m-')) return { title: modem.max ? `${mbText(modem.max)} Mbit/s al massimo` : 'Massimo non letto', what: 'Il collegamento più veloce che un dispositivo del team ha visto con questo modem. Senza il permesso della posizione non si legge il massimo dichiarato dal modem: è il migliore visto.', rows: [['Chi lo raggiunge', modem.maxBy === 'me' ? 'il tuo dispositivo' : modem.maxBy ? nameOf(modem.maxBy) : '—'], ...Object.entries(modem.byBand).map(([b, v]) => [`Sui ${b}`, `${mbText(v as number)} Mbit/s`] as [string, string])] };
    const d = devices.find((x) => x.id === pw);
    if (d) { const v = linkShown(d) ?? 0; return { title: d.me ? 'Il tuo dispositivo' : cap(d.name), what: wi && cand?.id === d.id ? `Stima: sui 5 GHz arriverebbe a ${mbText(candGuess ?? 0)} Mbit/s.` : `Oggi è a ${mbText(v)} Mbit/s sui ${bandOfFreq(d.link.freq) ?? '—'}${modem.max ? `: il ${Math.round((v / modem.max) * 100)} % del modem` : ''}.${cand?.id === d.id && candGuess ? ' Il tratteggio è quello che saprebbe fare sui 5 GHz.' : ''}`, rows: [['Collegato a', `${mbText(v)} Mbit/s`], ...(modem.max ? [['Parte del modem', `${Math.round((v / modem.max) * 100)} %`] as [string, string]] : []), ['Sa fare', stdName(Math.max(0, ...d.link.can)) ?? '—']] }; }
    return { title: '', what: '', rows: [] };
  };
  const pd = pwDetail();
  const vidSecs = (mbit: number) => 56 / Math.min(mbit * 0.2, 60);

  // colleghi
  // le righe del giro: ping di mezzo e peggiore di questa prova, download e upload, costo di una busta, e il motivo se manca
  const lapRows = (l: PeerLap | undefined, id: string): [string, string][] => [
    ['Ping in questa prova', !l ? 'non ancora provato' : l.rtt === null ? 'non ha risposto' : `${msText(l.rtt)} ms, il peggiore ${msText(l.worst ?? l.rtt)} ms${l.lost ? ` · ${l.lost} persi su ${l.sent}` : ''}`],
    ['Download / upload', l && (l.down !== null || l.up !== null) ? `${l.down !== null ? mbText(l.down) : '—'} / ${l.up !== null ? mbText(l.up) : '—'} Mbit/s` : '—'],
    ['Busta da 45 KB', bench[id] != null ? `${msText(bench[id]!)} ms per chiuderla e aprirla` : '—'],
  ];
  const mateOf = (p: { id: string; rtt: number | null }, v: SpeedView) => {
    const l = laps[`${v}:${p.id}`];
    const rtt = l ? l.rtt : p.rtt;
    const fast = v === 'shop' ? 20 : 600;
    return { l, v: rtt != null ? `${msText(rtt)} ms` : '—', ok: rtt != null && rtt <= fast, mute: !!l && l.rtt === null };
  };
  const mates = [
    { k: 'me', name: 'Tu', sub: 'rete locale', v: shopRun?.m.rtt != null ? `${msText(shopRun.m.rtt)} ms` : '—', w: 'dal modem', c: tone.good, why: null as string | null, rows: [['Strada', 'rete locale del negozio'], ['Ping al modem', shopRun?.m.rtt != null ? `${msText(shopRun.m.rtt)} ms (normale sotto 20 ms)` : '—'], ['Ping al cloud', awayRun?.cloud && awayRun.m.rtt != null ? `${msText(awayRun.m.rtt)} ms (normale sotto 300 ms)` : '—'], ['Collegamento col modem', meRx || meTx ? `${meRx ? mbText(meRx) : '—'} / ${meTx ? mbText(meTx) : '—'} Mbit/s` : '—'], ['Busta da 45 KB', bench.me != null ? `${msText(bench.me)} ms per chiuderla e aprirla` : '—']] as [string, string][], pass: [1, 1, 1, 1], via: null as SpeedView | null },
    ...lanPeers.map((p) => { const m = mateOf(p, 'shop'); const band = bandOfFreq(devices.find((d) => d.id === p.id)?.link.freq); return { k: p.id, name: cap(nameOf(p.id)), sub: 'rete locale', v: m.v, w: m.mute ? 'non risponde' : m.ok ? 'veloce' : 'lento', c: m.mute ? tone.bad : m.ok ? tone.good : tone.mid, why: m.l?.why ?? null, rows: [['Strada', `rete locale${band ? `, ${band}` : ''}`], ...lapRows(m.l, p.id), ['Video da 7 MB', m.l?.down ? `circa ${nf(transferSecs(VIDEO, m.l.down) ?? 0, 0)} s` : '—']] as [string, string][], pass: [1, 1, 1, 1], via: 'shop' as SpeedView }; }),
    ...netPeers.map((p) => { const m = mateOf(p, 'away'); return { k: p.id, name: cap(nameOf(p.id)), sub: p.live ? 'dal cloud' : 'dal cloud · adesso non si sente', v: m.v, w: m.mute ? 'non risponde' : m.ok ? 'veloce per modifiche e chat' : m.v === '—' ? 'non misurato' : 'lento', c: m.mute ? tone.bad : BLUE, why: m.l?.why ?? null, rows: [['Strada', 'internet, attraverso il cloud'], ...lapRows(m.l, p.id), ['Ultima prova', awayRun?.peer === p.id ? whenText(awayRun.when) : hist.away.length ? whenText(hist.away[hist.away.length - 1].when) : 'mai']] as [string, string][], pass: [1, 1, 0, 0], via: 'away' as SpeedView }; }),
  ];

  // storico (in arrivo, delle ultime prove su questa strada)
  const H = hist[view];
  const hTop = Math.max(shop ? 16 : 4, ...H.map((h) => h.m.down ?? 0));
  const hSel = histSel ?? H.length - 1;
  const hs = H[hSel]; const hNow = H[H.length - 1];
  const dd = (a: number | null, b: number | null, lowGood: boolean): { d: string; c: string } => {
    if (a === null || b === null) return { d: '', c: t.colors.textMuted };
    const d = b - a; if (Math.abs(d) < 0.05) return { d: '', c: t.colors.textMuted };
    return { d: `(ora ${d > 0 ? '+' : '−'}${nf(Math.abs(d), 1)})`, c: (lowGood ? d < 0 : d > 0) ? tone.good : tone.bad };
  };

  // consigli
  const advs = advice({ shop: runs.shop, away: runs.away, devices: devs });
  const goAdvice = (a: (typeof advs)[number]) => {
    if (a.go.kind === 'guess') { setWi(true); setPw(a.go.id); return; }
    const id = a.go.id;
    setNode(id === 'modem' ? 'modem' : id === 'cloud' ? 'cloud' : id === 'me' ? 'tu' : id === lanId ? 'lan' : id === netId ? 'net' : 'modem');
  };

  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Indietro">
        <AppIcon name="arrow-back" size={24} color={t.colors.textPrimary} />
      </Pressable>
      <Text style={styles.headerTitle} accessibilityRole="header" numberOfLines={1}>Prova di velocità</Text>
    </View>
  );
  const Row = ({ k, v, c }: { k: string; v: string; c?: string }) => (
    <View style={styles.kv}><Text style={styles.k}>{k}</Text><Text style={[styles.v, c ? { color: c } : null]}>{v}</Text></View>
  );

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
      <Backdrop />
      {header}
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.lead}>Due strade: la rete locale del negozio (Wi-Fi e modem) e il cloud, da internet. Tocca un numero, un punto o una riga per i dettagli.</Text>
        {demo && <Text style={styles.hint}>Dati simulati (solo nella versione di sviluppo).</Text>}

        <View style={[styles.card, styles.hero]} testID="velocita-tachimetro">
          <View style={styles.tabs}>
            {(['shop', 'away'] as SpeedView[]).map((k) => (
              <Pressable key={k} onPress={() => { setView(k); setPk(null); setSp(null); if (k === 'away' && !runs.away && !live) setAsk(awayPeer ?? ''); }}
                style={[styles.tab, view === k && styles.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: view === k }}>
                <Text style={[styles.tabText, view === k && styles.tabTextOn]}>{k === 'shop' ? 'Rete locale' : 'Cloud'}</Text>
              </Pressable>
            ))}
          </View>
          <Gauge value={val} color={accent} track={t.colors.borderLight} textColor={t.colors.textPrimary} sub={t.colors.textMuted} big={big} unit={unit} phase={phaseText} />
          <View style={styles.steps}>
            {steps.map((s, i) => (
              <View key={i} style={{ flex: 1, gap: 4 }}>
                <View style={[styles.stepTrack, { backgroundColor: t.colors.borderLight }]}>
                  <View style={{ width: `${Math.round(s.f * 100)}%`, height: 4, backgroundColor: accent }} />
                </View>
                <Text style={[styles.stepText, s.on && { color: t.colors.textPrimary }]}>{s.t}</Text>
              </View>
            ))}
          </View>

          {ask !== null && (
            <View style={[styles.ask, { borderColor: BLUE }]}>
              <Text style={styles.askTitle}>Fare la prova dal cloud?</Text>
              <Text style={styles.note}>{ask || awayPeer
                ? `Passa da internet e usa circa ${Math.round((AWAY_BYTES + AWAY_ECHO_BYTES) / 1000)} KB di dati: prima il cloud da solo, poi ${withArticle(nameOf(ask || awayPeer!))}${netPeers.find((p) => p.id === (ask || awayPeer))?.live === false ? ', che adesso dal cloud non si sente: se non risponde restano i numeri del cloud' : ''}. La prova della rete locale non usa internet.`
                : `Passa da internet e usa circa ${Math.round(AWAY_ALONE_BYTES / 1000)} KB di dati: pochi pacchetti che questo dispositivo manda a sé stesso attraverso il cloud. Adesso nessun collega è raggiungibile da remoto: download e upload con un collega non si misurano.`}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable onPress={() => setAsk(null)} style={[styles.btn, styles.btnGhost]} accessibilityRole="button"><Text style={styles.btnGhostText}>Non ora</Text></Pressable>
                <Pressable onPress={() => void start('away', ask || undefined)} style={[styles.btn, { backgroundColor: BLUE }]} accessibilityRole="button" testID="velocita-cloud-si"><Text style={styles.btnText}>Sì, prova</Text></Pressable>
              </View>
            </View>
          )}

          <View style={styles.tiles}>
            {tiles.map((n) => (
              <Pressable key={n.k} onPress={() => setTile(tile === n.k ? null : n.k)} style={[styles.tile, { borderColor: tile === n.k ? gold : 'transparent' }]}
                accessibilityRole="button" accessibilityState={{ expanded: tile === n.k }} accessibilityLabel={`${METRICS[n.k].name}: ${n.v !== null ? `${metricText(n.k, n.v)} ${METRICS[n.k].unit}` : n.alt ? `${mbText(n.alt.v)} Mbit/s ${n.alt.sub}` : `non misurato${R?.why?.[n.k] ? `: ${R.why[n.k]}` : ''}`}`}>
                <Text style={styles.tileK}>{METRICS[n.k].name}</Text>
                <Text style={[styles.tileV, { color: n.c }]}>{n.text}</Text>
                <Text style={[styles.tileD, n.d?.better === true && { color: tone.good }, n.d?.better === false && { color: tone.bad }]} numberOfLines={1}>{n.d ? n.d.text : n.alt ? n.alt.sub : n.v === null && has && !measuring ? 'tocca: perché' : METRICS[n.k].unit}</Text>
              </Pressable>
            ))}
          </View>
          {td && (
            <View style={styles.panel}>
              <View style={styles.kv}>
                <Text style={styles.panelTitle}>{`${td.D.name}, ${shop ? 'rete locale' : 'cloud'}`}</Text>
                <Text style={[styles.panelValue, { color: td.v === null ? t.colors.textMuted : tone[judge(tile!, view, td.v)] }]}>{td.v === null ? (measuring ? 'in misura…' : has ? 'non misurato' : 'in attesa') : `${metricText(tile!, td.v)} ${td.D.unit}`}</Text>
              </View>
              <Text style={styles.note}>{td.D.what}</Text>
              {td.v === null && has && !measuring && R?.why?.[tile!] ? <Text style={[styles.note, { color: tone.mid }]} testID="velocita-perche">{`Perché manca: ${R.why[tile!]}.`}</Text> : null}
              {altOf(tile!) ? <Row k={altOf(tile!)!.row} v={`${mbText(altOf(tile!)!.v)} Mbit/s`} /> : null}
              <View style={styles.thBar}>
                <View style={{ width: `${td.g}%`, backgroundColor: (td.hi ? tone.bad : tone.good) + '66' }} />
                <View style={{ width: `${td.a}%`, backgroundColor: tone.mid + '66' }} />
                <View style={{ flex: 1, backgroundColor: (td.hi ? tone.good : tone.bad) + '66' }} />
                {td.mark !== null && <View style={[styles.thMark, { left: `${td.mark}%`, backgroundColor: t.colors.textPrimary }]} />}
              </View>
              <View style={styles.kv}><Text style={styles.small}>{`0 ${td.D.unit}`}</Text><Text style={styles.small}>{`verde ${td.hi ? 'da' : 'fino a'} ${metricText(tile!, td.th0)} ${td.D.unit}`}</Text></View>
              <Text style={styles.hint}>{`Nasce da: ${td.D.from[view]}.`}</Text>
              <Row k="Prova di prima" v={lastPast?.m[tile!] != null ? `${metricText(tile!, lastPast.m[tile!]!)} ${td.D.unit}, ${whenText(lastPast.when)}` : 'nessuna'} />
            </View>
          )}
          {meaning ? <Text style={[styles.note, { textAlign: 'center' }]}>{meaning}</Text> : null}
          <Pressable onPress={() => (live ? undefined : shop ? void start('shop') : setAsk(awayPeer ?? ''))} disabled={!!live}
            style={[styles.run, { backgroundColor: accent, opacity: live && !isLive ? 0.5 : 1 }]} accessibilityRole="button" testID="velocita-avvia">
            <Text style={[styles.runText, shop && { color: t.colors.onAccent ?? '#0B0B0C' }]}>{runTxt}</Text>
          </Pressable>
          <Text style={[styles.small, { textAlign: 'center' }]}>{shop ? (lanPeers.length ? 'La prova resta sulla rete locale: non usa internet.' : 'Nessun collega sulla rete locale adesso: si misurano il modem e il collegamento di questo dispositivo.') : `Circa ${Math.round((awayPeer ? AWAY_BYTES + AWAY_ECHO_BYTES : AWAY_ALONE_BYTES) / 1000)} KB di internet, solo dopo la tua conferma.`}</Text>
        </View>

        <View style={styles.card} testID="velocita-strade">
          <View style={styles.kv}><Text style={styles.cardTitle}>Le due strade a confronto</Text><Text style={styles.small}>tocca una riga</Text></View>
          <View style={styles.kv}>
            <Text style={[styles.small, { flex: 1.5 }]}> </Text>
            <Text style={[styles.small, { flex: 1, textAlign: 'right', color: gold }]}>Rete locale</Text>
            <Text style={[styles.small, { flex: 1, textAlign: 'right', color: BLUE }]}>Cloud</Text>
          </View>
          {METRIC_KEYS.map((k) => {
            const cell = (v: SpeedView) => {
              const m = runs[v] ? runs[v]!.m[k] : hist[v][hist[v].length - 1]?.m[k] ?? null;
              return { text: m === null ? '—' : `${metricText(k, m)} ${METRICS[k].unit}`, c: m === null ? t.colors.textMuted : tone[judge(k, v, m)] };
            };
            const a = cell('shop'); const b = cell('away');
            return (
              <Pressable key={k} onPress={() => setTile(k)} style={styles.kv} accessibilityRole="button" accessibilityLabel={`${METRICS[k].name}: rete locale ${a.text}, cloud ${b.text}`}>
                <Text style={[styles.k, { flex: 1.5 }]}>{METRICS[k].name}</Text>
                <Text style={[styles.v, { flex: 1, textAlign: 'right', color: a.c }]}>{a.text}</Text>
                <Text style={[styles.v, { flex: 1, textAlign: 'right', color: b.c }]}>{b.text}</Text>
              </Pressable>
            );
          })}
          <Text style={styles.hint}>{`${runs.shop || hist.shop.length ? '' : 'Rete locale: prova non ancora fatta. '}${runs.away || hist.away.length ? '' : 'Cloud: prova non ancora fatta. '}La rete locale resta nel negozio e non usa internet; il cloud è la strada di riserva, da remoto.`}</Text>
        </View>

        <View style={styles.card} testID="velocita-tempo">
          <View style={styles.kv}><Text style={styles.cardTitle}>Download e upload, secondo per secondo</Text><Text style={styles.small}>trascina il dito</Text></View>
          <SpeedChart pts={spPts} end={spEnd} top={spTop} colors={{ down: gold, up: BLUE, grid: t.colors.borderLight, text: t.colors.textMuted }} onPick={setSp} />
          {spSel ? (
            <View style={styles.tip}>
              <Text style={styles.small}>{`a ${secText(spSel.x)} dall’inizio del download`}</Text>
              <Text style={styles.tipV}>{`${mbText(spSel.d ?? spSel.u ?? 0)} Mbit/s in ${spSel.d !== null ? 'download' : 'upload'}`}</Text>
              <Text style={styles.small}>{spPacket ? `ping in quel momento: ${msText(spPacket.rtt!)} ms` : shop && (spSel.d ?? spSel.u) ? `un pezzo da 45 KB ogni ${msText((45_000 * 8) / ((spSel.d ?? spSel.u ?? 1) * 1e6) * 1000)} ms` : ''}</Text>
            </View>
          ) : null}
          <View style={styles.legend}><Text style={styles.small}><Text style={{ color: gold }}>● </Text>download, verso di te</Text><Text style={styles.small}><Text style={{ color: BLUE }}>● </Text>upload, da te</Text></View>
        </View>

        <View style={styles.card} testID="velocita-mappa">
          <View style={styles.kv}><Text style={styles.cardTitle}>Dove passa la prova</Text><Text style={styles.small}>tocca un punto</Text></View>
          <NetMap nodes={mapNodes} edges={edges} route={routeOk} routeColor={accent} period={ph === 'modem' || ph === 'ping' ? 700 : routeOk ? 420 : 2400}
            selected={node} onPick={setNode} colors={{ node: t.colors.borderLight, ring: t.colors.textMuted + '55', on: gold, text: t.colors.textPrimary, sub: t.colors.textSecondary, label: t.colors.background }} />
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>{nd.title}</Text>
            {nd.sub ? <Text style={styles.hint}>{nd.sub}</Text> : null}
            {nd.rows.map(([k, v]) => <Row key={k} k={k} v={v} />)}
          </View>
        </View>

        <View style={styles.card} testID="velocita-pacchetti">
          <Text style={styles.cardTitle}>Ping, pacchetto per pacchetto</Text>
          <Bars bars={pkBars} height={100} selected={pk} onPick={setPk} grid={(shop ? [1, 10, 100] : [10, 100, 1000]).map((v) => ({ f: PY(v), t: String(v) }))}
            gridColor={t.colors.borderLight} textColor={t.colors.textMuted} label="Un pacchetto per barra, l’altezza è il ping" />
          {R && phases.length === 3 && (
            <View style={[styles.kv, { paddingLeft: 30 }]}>{phases.map((p) => <Text key={p.key} style={styles.small}>{p.short}</Text>)}</View>
          )}
          <View style={styles.panel}><Text style={styles.note}>{pkTxt}</Text></View>
          <View style={styles.legend}>
            <Text style={styles.small}><Text style={{ color: tone.good }}>● </Text>veloce</Text>
            <Text style={styles.small}><Text style={{ color: tone.mid }}>● </Text>medio</Text>
            <Text style={styles.small}><Text style={{ color: tone.bad }}>● </Text>lento o perso</Text>
            <Text style={styles.small}>scala a salti di 10</Text>
          </View>
        </View>

        <View style={styles.card} testID="velocita-modem">
          <Text style={styles.cardTitle}>La potenza del modem</Text>
          <View style={styles.tiles}>
            {[{ k: 'std', t: 'Standard', v: stdName(modem.std) ?? '—', s: stdCode(modem.std) ?? 'non letto' }, { k: 'band', t: 'Banda', v: modem.band ?? '—', s: modem.band ? 'la più veloce vista' : 'non letta' }, { k: 'max', t: 'Massimo', v: modem.max ? mbText(modem.max) : '—', s: 'Mbit/s visti' }].map((m) => (
              <Pressable key={m.k} onPress={() => setPw(m.k)} style={[styles.tile, { alignItems: 'flex-start', borderColor: pw === m.k ? gold : 'transparent' }]} accessibilityRole="button">
                <Text style={styles.tileK}>{m.t}</Text><Text style={styles.tileV2}>{m.v}</Text><Text style={styles.tileD}>{m.s}</Text>
              </Pressable>
            ))}
          </View>
          {pwRows.length > 0 && (
            <>
              <View style={[styles.kv, { paddingLeft: 112, paddingRight: 54 }]}>{['10', '100', '1.000', '10.000'].map((x) => <Text key={x} style={styles.small}>{x}</Text>)}</View>
              {pwRows.map((p) => (
                <Pressable key={p.k} onPress={() => setPw(p.k)} style={[styles.pwRow, { borderColor: pw === p.k ? gold : 'transparent', backgroundColor: pw === p.k ? gold + '1a' : t.colors.borderLight }]} accessibilityRole="button" accessibilityLabel={`${p.t}: ${mbText(p.v)} Mbit/s`}>
                  <Text style={styles.pwName} numberOfLines={2}>{p.t}</Text>
                  <View style={styles.pwTrack}>
                    {p.ghost ? <View style={[styles.pwGhost, { width: `${PWP(p.ghost)}%`, borderColor: tone.mid }]} /> : null}
                    <View style={[styles.pwFill, { width: `${PWP(p.v)}%`, backgroundColor: p.c }]} />
                    {modem.max ? <View style={[styles.pwMax, { left: `${PWP(modem.max)}%`, backgroundColor: gold }]} /> : null}
                  </View>
                  <Text style={styles.pwV}>{p.v ? mbText(p.v) : '—'}</Text>
                </Pressable>
              ))}
              <Text style={styles.small}>La riga d’oro è il massimo visto col modem. Scala a salti di 10, in Mbit/s.</Text>
            </>
          )}
          {pwRows.length === 0 && <Text style={styles.note}>Nessun dispositivo ha detto il suo collegamento Wi-Fi: serve l'app aggiornata sul telefono, collegato al Wi-Fi.</Text>}
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>{pd.title}</Text>
            <Text style={styles.note}>{pd.what}</Text>
            {pd.rows.map(([k, v]) => <Row key={k} k={k} v={v} />)}
          </View>
          {cand && candGuess ? (
            <Pressable onPress={() => { setWi(!wi); setPw(cand.id); }} style={[styles.toggle, { borderColor: wi ? gold : 'transparent' }]} accessibilityRole="switch" accessibilityState={{ checked: wi }}>
              <View style={[styles.switchTrack, { backgroundColor: wi ? gold : t.colors.textMuted + '66' }]}>
                <View style={[styles.switchKnob, { left: wi ? 19 : 3 }]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleTitle}>{`E se ${cand.me ? 'il tuo dispositivo passa' : `${cand.name.replace(/^dispositivo di /, '')} passa`} ai 5 GHz?`}</Text>
                <Text style={styles.small}>{wi ? `Stima: video da 7 MB in ${nf(vidSecs(candGuess), 1)} s invece di ${nf(vidSecs(linkNow(cand.link) ?? 1), 1)} s. Va cambiato nelle impostazioni Wi-Fi del dispositivo.` : 'Tocca per vedere la stima sul grafico e sulla mappa.'}</Text>
              </View>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.card} testID="velocita-dispositivi">
          <View style={styles.kv}><Text style={styles.cardTitle}>I dispositivi sulla rete locale</Text><Text style={styles.small}>tocca per i dettagli</Text></View>
          {devices.length === 0 && <Text style={styles.note}>Nessun collegamento Wi-Fi letto: sul computer e con l'app di prima non si vede.</Text>}
          {devices.map((d) => {
            const v = linkShown(d) ?? 0; const w = modem.max ? Math.max(3, (v / modem.max) * 100) : 0; const open = devOpen === d.id;
            const c = w > 60 ? tone.good : w > 20 ? tone.mid : tone.bad;
            const sig = signals.current.get(d.id) ?? [];
            return (
              <View key={d.id} style={[styles.dev, { borderColor: open ? gold : 'transparent' }]}>
                <Pressable onPress={() => setDevOpen(open ? null : d.id)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ gap: 6 }}>
                  <View style={styles.kv}>
                    <Text style={[styles.rowTitle, { flex: 1 }]}>{d.me ? 'Il tuo dispositivo' : cap(d.name)}</Text>
                    <Text style={styles.v}>{v ? `${mbText(v)} Mbit/s` : '—'}</Text>
                    <AppIcon name={open ? 'expand-less' : 'expand-more'} size={18} color={t.colors.textMuted} />
                  </View>
                  <View style={[styles.devTrack, { backgroundColor: t.colors.borderLight }]}><View style={{ width: `${w}%`, height: 10, borderRadius: 5, backgroundColor: c }} /></View>
                  <View style={styles.kv}>
                    <Text style={styles.small}>{wi && cand?.id === d.id ? `${stdName(Math.max(0, ...d.link.can)) ?? 'Wi-Fi 5'} · 5 GHz · stima` : `${stdName(d.link.std) ?? '—'} · ${bandOfFreq(d.link.freq) ?? '—'} · segnale ${d.link.signal ?? '—'} %`}</Text>
                    <Text style={styles.small}>{modem.max && v ? `${Math.round((v / modem.max) * 100)} % del modem` : ''}</Text>
                  </View>
                </Pressable>
                {open && (
                  <View style={styles.devOpen}>
                    <Text style={styles.small}>Segnale negli ultimi 10 minuti</Text>
                    {sig.length > 1 ? <Spark values={sig} color={c} grid={t.colors.borderLight} /> : <Text style={styles.hint}>Si riempie mentre la schermata resta aperta.</Text>}
                    <Row k="Collegato al modem a" v={v ? `${mbText(v)} Mbit/s` : '—'} />
                    <Row k="Banda e standard" v={`${bandOfFreq(d.link.freq) ?? '—'}, ${stdName(d.link.std) ?? '—'}`} />
                    <Row k="Il dispositivo sa fare" v={stdName(Math.max(0, ...d.link.can)) ?? '—'} />
                    <Row k="Segnale, ora" v={d.link.signal != null ? `${d.link.signal} %` : '—'} />
                    <Pressable onPress={() => setNode(d.me ? 'tu' : d.id === lanId ? 'lan' : 'modem')} style={[styles.btnSmall]} accessibilityRole="button"><Text style={styles.btnSmallText}>Mostra sulla mappa</Text></Pressable>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <View style={styles.card} testID="velocita-colleghi">
          <View style={styles.kv}><Text style={styles.cardTitle}>I colleghi</Text><Text style={styles.small}>tocca un collega</Text></View>
          {mates.map((m) => {
            const open = mate === m.k;
            return (
              <View key={m.k} style={[styles.dev, { borderColor: open ? gold : 'transparent' }]}>
                <Pressable onPress={() => setMate(open ? null : m.k)} style={styles.mateRow} accessibilityRole="button" accessibilityState={{ expanded: open }}>
                  <View style={[styles.dot, { backgroundColor: m.c }]} />
                  <View style={{ flex: 1 }}><Text style={styles.rowTitle}>{m.name}</Text><Text style={styles.small}>{m.sub}</Text></View>
                  <View style={{ alignItems: 'flex-end' }}><Text style={styles.v}>{m.v}</Text><Text style={[styles.small, { color: m.c }]}>{m.w}</Text></View>
                </Pressable>
                {open && (
                  <View style={styles.devOpen}>
                    {m.rows.map(([k, v]) => <Row key={k} k={k} v={v} />)}
                    {m.why ? <Text style={[styles.note, { color: tone.mid }]}>{`${cap(m.why)}.`}</Text> : null}
                    <View style={styles.chips}>
                      {['modifiche', 'chat', 'foto', 'video'].map((x, i) => (
                        <Text key={x} style={[styles.chip, { backgroundColor: (m.pass[i] ? tone.good : tone.bad) + '22', color: m.pass[i] ? tone.good : tone.bad }]}>{`${x}: ${m.pass[i] ? 'sì' : 'no'}`}</Text>
                      ))}
                    </View>
                    {m.via && !live ? (
                      <Pressable onPress={() => (m.via === 'away' ? setAsk(m.k) : void start('shop', m.k))} style={[styles.btnSmall, { borderColor: BLUE }]} accessibilityRole="button">
                        <Text style={[styles.btnSmallText, { color: BLUE }]}>Prova solo con lui</Text>
                      </Pressable>
                    ) : null}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <View style={styles.card} testID="velocita-storico">
          <View style={styles.kv}><Text style={styles.cardTitle}>Le prove di prima</Text><Text style={styles.small}>tocca una barra</Text></View>
          {H.length === 0 ? <Text style={styles.note}>{`Ancora nessuna prova ${shop ? 'della rete locale' : 'dal cloud'}: si tengono le ultime 8.`}</Text> : (
            <>
              <Bars bars={H.map((h, i) => ({ h: (h.m.down ?? 0) / hTop, c: i === hSel ? gold : (h.m.down ?? 0) < (shop ? 8 : 1) ? tone.mid + '8c' : gold + '4d' }))} height={92} left={0}
                selected={null} onPick={setHistSel} gridColor={t.colors.borderLight} textColor={t.colors.textMuted} label="Download nelle ultime prove" />
              <View style={styles.kv}>{H.map((h, i) => <Text key={i} style={[styles.small, { flex: 1, textAlign: 'center' }]}>{`${h.m.down != null ? mbText(h.m.down) : '—'}\n${i === H.length - 1 && !histSel ? 'ora' : dayShort(h.when)}`}</Text>)}</View>
              {hs && (
                <View style={styles.panel}>
                  <Text style={styles.panelTitle}>{hSel === H.length - 1 ? 'L’ultima prova' : `Prova di ${whenText(hs.when)}`}</Text>
                  {([['down', 'Download', 'Mbit/s', false], ['up', 'Upload', 'Mbit/s', false], ['rtt', shop ? 'Ping al modem' : 'Ping', 'ms', true]] as [MetricKey, string, string, boolean][]).map(([k, label, u, low]) => {
                    const x = hSel === H.length - 1 ? { d: '', c: '' } : dd(hs.m[k], hNow.m[k], low);
                    return <View key={k} style={styles.kv}><Text style={styles.k}>{label}</Text><Text style={styles.v}>{`${hs.m[k] != null ? metricText(k, hs.m[k]!) : '—'} ${u} `}<Text style={{ color: x.c }}>{x.d}</Text></Text></View>;
                  })}
                  <Text style={styles.small}>{hSel === H.length - 1 ? 'Tocca una prova per confrontarla con l’ultima.' : 'Tra parentesi la differenza con l’ultima prova.'}</Text>
                </View>
              )}
            </>
          )}
        </View>

        <View style={styles.card} testID="velocita-consigli">
          <View style={styles.kv}><Text style={styles.cardTitle}>Consigli</Text><Text style={styles.small}>tocca per vedere da dove nasce</Text></View>
          {advs.length === 0 && <Text style={styles.note}>I consigli nascono dalle misure: fai la prova della rete locale.</Text>}
          {advs.map((a) => {
            const open = (adv ?? advs[0]?.key) === a.key;
            return (
              <View key={a.key} style={[styles.dev, { borderColor: open ? gold + '80' : 'transparent' }]}>
                <Pressable onPress={() => setAdv(open ? '' : a.key)} style={styles.mateRow} accessibilityRole="button" accessibilityState={{ expanded: open }}>
                  <View style={[styles.dotSmall, { backgroundColor: tone[a.tone] }]} />
                  <Text style={[styles.rowTitle, { flex: 1 }]}>{a.title}</Text>
                  <AppIcon name={open ? 'expand-less' : 'expand-more'} size={18} color={t.colors.textMuted} />
                </Pressable>
                {open && (
                  <View style={{ gap: 5 }}>
                    <Text style={styles.note}>{a.what}</Text>
                    <Text style={styles.small}>Nasce da queste misure</Text>
                    {a.rows.map(([k, v]) => <Row key={k} k={k} v={v} />)}
                    <Pressable onPress={() => goAdvice(a)} style={styles.btnSmall} accessibilityRole="button"><Text style={styles.btnSmallText}>{a.go.text}</Text></Pressable>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Spark({ values, color, grid }: { values: number[]; color: string; grid: string }) {
  const [w, setW] = useState(0);
  const path = useMemo(() => {
    const p = Skia.Path.Make();
    values.forEach((v, i) => { const x = (i / Math.max(1, values.length - 1)) * w; const y = 38 - (Math.max(0, Math.min(100, v)) / 100) * 36; if (i) p.lineTo(x, y); else p.moveTo(x, y); });
    return p;
  }, [values, w]);
  return (
    <View style={{ height: 40 }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {w > 0 && (
        <Canvas style={{ width: w, height: 40 }}>
          <SkLine p1={vec(0, 20)} p2={vec(w, 20)} color={grid} strokeWidth={1}><DashPathEffect intervals={[3, 3]} /></SkLine>
          <Path path={path} style="stroke" strokeWidth={2} color={color} />
        </Canvas>
      )}
    </View>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const useStyles = makeStyles((t) => ({
  container: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: t.colors.borderLight },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  scroll: { padding: t.spacing.screenPadding, gap: 16, paddingBottom: 40, width: '100%', maxWidth: 520, alignSelf: 'center' },
  lead: { fontSize: 13, lineHeight: 20, color: t.colors.textSecondary },
  card: { ...cardSurface(t), padding: 16, gap: 12 },
  hero: { borderRadius: 20, padding: 16, alignItems: 'stretch', gap: 12 },
  cardTitle: { fontSize: 15, lineHeight: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: 12, backgroundColor: t.colors.borderLight },
  tab: { flex: 1, minHeight: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: t.colors.background },
  tabText: { fontSize: 14, fontWeight: t.weights.strong, color: t.colors.textSecondary },
  tabTextOn: { color: t.colors.textPrimary },
  steps: { flexDirection: 'row', gap: 8 },
  stepTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  stepText: { fontSize: 11, lineHeight: 16, textAlign: 'center', color: t.colors.textMuted },
  ask: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8, backgroundColor: '#7DB4F51f' },
  askTitle: { fontSize: 14, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  btn: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnGhost: { borderWidth: 1, borderColor: t.colors.borderLight },
  btnGhostText: { fontSize: 14, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  btnText: { fontSize: 14, fontWeight: t.weights.strong, color: '#0B0B0C' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexBasis: '30%', flexGrow: 1, minWidth: 0, minHeight: 76, borderWidth: 1, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: t.colors.borderLight },
  tileK: { fontSize: 11, lineHeight: 16, color: t.colors.textSecondary, textAlign: 'center' },
  tileV: { fontSize: 18, lineHeight: 24, fontWeight: t.weights.strong, fontVariant: ['tabular-nums'] },
  tileV2: { fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums'], fontWeight: t.weights.strong, color: t.colors.textPrimary },
  tileD: { fontSize: 11, lineHeight: 16, color: t.colors.textMuted },
  panel: { gap: 8, padding: 12, borderRadius: 12, backgroundColor: t.colors.borderLight },
  panelTitle: { fontSize: 14, lineHeight: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  panelValue: { fontSize: 16, fontWeight: t.weights.strong, fontVariant: ['tabular-nums'] },
  thBar: { height: 10, borderRadius: 5, overflow: 'hidden', flexDirection: 'row', position: 'relative' },
  thMark: { position: 'absolute', top: 0, width: 4, height: 10, borderRadius: 2 },
  run: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  runText: { fontSize: 15, fontWeight: t.weights.strong, color: '#0B0B0C' },
  note: { fontSize: 13, lineHeight: 20, color: t.colors.textSecondary, flexShrink: 1 },
  hint: { fontSize: 12, lineHeight: 16, color: t.colors.textMuted, flexShrink: 1 },
  small: { fontSize: 11, lineHeight: 16, color: t.colors.textMuted },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  k: { fontSize: 12, lineHeight: 16, color: t.colors.textSecondary, flexShrink: 1 },
  v: { fontSize: 12, lineHeight: 16, color: t.colors.textPrimary, textAlign: 'right', flexShrink: 1, fontVariant: ['tabular-nums'] },
  tip: { gap: 4, padding: 8, borderRadius: 8, backgroundColor: t.colors.borderLight },
  tipV: { fontSize: 12, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  pwRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, minHeight: 40 },
  pwName: { width: 96, fontSize: 12, lineHeight: 16, color: t.colors.textPrimary },
  pwTrack: { flex: 1, height: 12, borderRadius: 6, backgroundColor: t.colors.background, position: 'relative' },
  pwGhost: { position: 'absolute', left: 0, top: 0, height: 12, borderRadius: 6, borderWidth: 1.5, borderStyle: 'dashed' },
  pwFill: { position: 'absolute', left: 0, top: 0, height: 12, borderRadius: 6 },
  pwMax: { position: 'absolute', top: -4, width: 2, height: 20, opacity: 0.7 },
  pwV: { width: 48, textAlign: 'right', fontSize: 12, fontVariant: ['tabular-nums'], fontWeight: t.weights.strong, color: t.colors.textPrimary },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 52, backgroundColor: t.colors.borderLight },
  switchTrack: { width: 40, height: 24, borderRadius: 12 },
  switchKnob: { position: 'absolute', top: 3, width: 18, height: 18, borderRadius: 9, backgroundColor: '#F2F2F0' },
  toggleTitle: { fontSize: 13, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  dev: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8, backgroundColor: t.colors.borderLight },
  devTrack: { height: 10, borderRadius: 5, overflow: 'hidden' },
  devOpen: { gap: 8, borderTopWidth: 1, borderTopColor: t.colors.background, paddingTop: 8 },
  rowTitle: { fontSize: 14, lineHeight: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  mateRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 32 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotSmall: { width: 8, height: 8, borderRadius: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { fontSize: 11, lineHeight: 16, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
  btnSmall: { alignSelf: 'flex-start', minHeight: 36, borderRadius: 8, borderWidth: 1, borderColor: t.colors.textMuted + '55', paddingHorizontal: 12, justifyContent: 'center' },
  btnSmallText: { fontSize: 13, color: t.colors.textPrimary },
}));
