// «Come viaggia ogni dato» (schermata 16, 4/12/2026 notte): la tavola «16 · Come viaggia ogni dato» approvata
// dall'utente in Claude Design, fatta schermata. Si scelgono uno o più simboli (foto, video, modifica, chat…), partono
// insieme dal tuo dispositivo e si vede, rallentato, chi passa prima: corsia per corsia sulla rete locale del negozio,
// oppure dal cloud (archi come linee di campo: da te al cloud al centro, poi al collega nella sua corsia). Tutto si tocca: i quadratini che viaggiano, le corsie, le righe della linea del tempo (che
// si trascina), i pezzi di un file. È una simulazione con le regole vere del motore (`utils/sync/travelSim.ts`): il
// Wi-Fi parte dalla tua ultima prova di velocità nel negozio, i nomi sono quelli dei colleghi collegati.
// Disegno: Skia per la scena e la linea del tempo (le scritte sono testo dell'app sopra la tela, Skia sul web non ha
// font), icone con react-native-svg. Il tempo scorre in un orologio a parte: scena e linea si ridisegnano a ogni
// fotogramma, il resto della schermata 4 volte al secondo. Niente animazioni di layout di Reanimated qui: con le liste
// ridisegnate 4 volte al secondo facevano chiudere l'app sul Poco (Fabric, «Unable to find viewState», 4/12 notte).
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Path as SvgPath } from 'react-native-svg';
import { Canvas, Circle, Group, Line as SkLine, Path, Rect, RoundedRect, Skia, vec, type SkPath } from '@shopify/react-native-skia';
import { useLocalSearchParams, useRouter } from '../../navigation/compat';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Backdrop } from '../../../components/ui/Backdrop';
import { Text } from '../../../components/ui/Text';
import { cardSurface } from '../../../components/ui/surfaces';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useChat } from '../../../contexts/ChatContext';
import { syncHub } from '../../services/sync/hub';
import { parseHistory } from '../../../utils/sync/speedReport';
import {
  CALL_STALE_MS, TRAVEL_CHUNK, TRAVEL_KINDS, TRAVEL_LANES, TRAVEL_SEAL, TRAVEL_SLOW, TRAVEL_WIFI, TRAVEL_WINDOW,
  fmtBytes, fmtMs, kindOf, stateOf, travelSim, whoUnit,
  type KindKey, type TravelItem, type TravelRun, type TravelUnit, type UnitState, type WifiPreset,
} from '../../../utils/sync/travelSim';

const HISTORY_KEY = '@syncro/prova-velocita';
const SCENE_W = 334;
const SCENE_H = 248;
const DARK = '#0B0B0C';
const QUEUE = '#F5B544';
const DONE = '#34D399';
const ARRIVED = '#7DB4F5';
const RED = '#F87171';

const KIND_COLOR: Record<KindKey, string> = {
  foto: '#E9C46A', big: '#F4A261', video: '#E76F51', mod: '#7DB4F5', nuovo: '#A78BFA', move: '#5EC8D8', nfc: '#FB7185', auto: '#F0ABFC', chat: '#4ADE80', call: '#3A3A3D',
};
const IC: Record<KindKey, string[]> = {
  foto: ['M4 6h16v12H4z', 'M4 15l4-4 4 4 3-3 5 5', 'M15 9.5h.01'],
  big: ['M3 8h13v11H3z', 'M7 5h14v11', 'M3 16l4-4 3 3 2-2 4 4'],
  video: ['M3 6h12v12H3z', 'M15 10l6-3v10l-6-3z'],
  mod: ['M4 20h4L19 9l-4-4L4 16z', 'M13.5 6.5l4 4'],
  nuovo: ['M3 8l9-5 9 5v8l-9 5-9-5z', 'M3 8l9 5 9-5', 'M12 13v8'],
  move: ['M4 8h14', 'M15 5l3 3-3 3', 'M20 16H6', 'M9 13l-3 3 3 3'],
  nfc: ['M8 8.5a5 5 0 0 1 0 7', 'M11.5 6a8.5 8.5 0 0 1 0 12', 'M15 3.5a12 12 0 0 1 0 17', 'M4.5 12h.01'],
  auto: ['M13 2L5 13h6l-1 9 8-11h-6z'],
  chat: ['M4 5h16v11H10l-5 4v-4H4z'],
  call: ['M6 3h3l2 5-2.5 1.5a11 11 0 0 0 5 5L15 12l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z', 'M3 3l18 18'],
};
const skIcons: Partial<Record<KindKey, SkPath[]>> = {};
const skIcon = (k: KindKey): SkPath[] => (skIcons[k] ??= IC[k].map((d) => Skia.Path.MakeFromSVGString(d)).filter((p): p is SkPath => !!p));

const laneY = (l: number) => 34 + l * 34;
// Dal cloud (4/12 notte, richiesta dell'utente): il cloud sta al centro della scena e ogni corsia diventa una linea di
// campo, come in un magnete: da te si curva verso il cloud, lo attraversa e si riapre verso il collega nel negozio, nella
// sua corsia. Linee in più, deboli, fra una corsia e l'altra; un'onda parte dal cloud quando un dato lo attraversa.
const CLOUD_X = 167;
const CLOUD_Y = 133;
const CLOUD_R = 20;
const laneMid = (l: number) => laneY(l) + 14;
const quadAt = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, f: number): [number, number] => {
  const g = 1 - f;
  return [g * g * x0 + 2 * g * f * cx + f * f * x1, g * g * y0 + 2 * g * f * cy + f * f * y1];
};
/** il punto sulla linea di campo all'altezza `y` (centro del quadratino), `f` da 0 (tu) a 1 (il collega) */
const fieldAt = (y: number, f: number): [number, number] => (f < 0.5
  ? quadAt(62, y, 118, y, CLOUD_X, CLOUD_Y, f * 2)
  : quadAt(CLOUD_X, CLOUD_Y, 216, y, 272, y, f * 2 - 1));
const fieldPath = (y: number, x0 = 54, x1 = 280): SkPath => {
  const p = Skia.Path.Make();
  p.moveTo(x0, y); p.quadTo(118, y, CLOUD_X, CLOUD_Y); p.quadTo(216, y, x1, y);
  return p;
};
const LANE_FIELDS = [0, 1, 2, 3, 4, 5].map((l) => fieldPath(laneMid(l)));
const FAINT_FIELDS = Array.from({ length: 11 }, (_, i) => fieldPath(laneMid(0) - 6 + i * 18.4));
const CLOUD_ICON = Skia.Path.MakeFromSVGString('M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z');
const ALL_KINDS = TRAVEL_KINDS.filter((k) => k.kind !== 'none').map((k) => k.k);
const STATE_COLORS = (c: string): Record<UnitState, string> => ({ 0: '#3A3A3D', 1: QUEUE, 2: c, 3: ARRIVED, 4: DONE });
/** Mbit/s della prova vera → il Wi-Fi più vicino (scala a salti di 10) */
const wifiMbit = (w: WifiPreset) => (w.rate * 8) / 1000;
const nearestWifi = (mbit: number) => TRAVEL_WIFI.reduce((a, w) => (Math.abs(Math.log10(wifiMbit(w)) - Math.log10(mbit)) < Math.abs(Math.log10(wifiMbit(a)) - Math.log10(mbit)) ? w : a));

// ---------------------------------------------------------------- orologio: il tempo vero (ms) della simulazione
interface Clock { get: () => number; set: (v: number, force?: boolean) => void; sub: (f: (force: boolean) => void) => () => void }
function makeClock(): Clock {
  let t = 0;
  const subs = new Set<(force: boolean) => void>();
  return { get: () => t, set: (v, force = false) => { t = v; subs.forEach((f) => f(force)); }, sub: (f) => { subs.add(f); return () => { subs.delete(f); }; } };
}
/** il tempo, al massimo ogni `every` ms (o subito quando lo chiede chi lo sposta) */
function useClock(clock: Clock, every: number): number {
  const last = useRef(0);
  const shown = useRef(clock.get());
  const subscribe = useCallback((cb: () => void) => clock.sub((force) => {
    const n = Date.now();
    if (force || n - last.current >= every) { last.current = n; shown.current = clock.get(); cb(); }
  }), [clock, every]);
  return useSyncExternalStore(subscribe, () => shown.current);
}

// ---------------------------------------------------------------- la scena: corsie, quadratini, segnali
interface SceneTile { x: number; y: number; k: KindKey; op: number; u: TravelUnit | null }
function Scene({ S, clock, net, det, lane, toName, slow, onTile, onLane, colors }: {
  S: TravelRun; clock: Clock; net: boolean; det: KindKey; lane: number | null; toName: string; slow: number;
  onTile: (k: KindKey, cell: number | null) => void; onLane: (l: number) => void;
  colors: { box: string; boxLine: string; lane: string; lane1: string; text: string; sub: string; muted: string; gold: string; sel: string };
}) {
  const t = useClock(clock, 33);
  const [w, setW] = useState(SCENE_W);
  const s = w / SCENE_W;
  const tiles: SceneTile[] = [];
  const badges: { x: number; y: number; a: 'start' | 'end'; t: string; c: string }[] = [];
  const sigs: [number, number][] = [];
  const fly = (u: TravelUnit): [number, number] => {
    const f = Math.min(1, (t - u.tw) / Math.max(0.001, u.ta - u.tw));
    if (net) { const [x, y] = fieldAt(laneMid(u.lane), f); return [x - 11, y - 9]; }
    return [56 + f * 200, laneY(u.lane) + 5];
  };
  const waves: number[] = [];
  const busy = new Set<number>();
  for (let l = 0; l <= 5; l++) {
    const q: { it: TravelItem; u: TravelUnit | null; blocked: boolean }[] = [];
    const arrived: { it: TravelItem; got: number; n: number; all: boolean }[] = [];
    for (const it of S.items) {
      if (it.blocked && l === 5) { q.push({ it, u: null, blocked: true }); continue; }
      for (const u of it.units) {
        if (u.lane !== l) continue;
        const st = stateOf(u, t);
        if (st === 1) q.push({ it, u, blocked: false });
        if (st === 2) {
          const [x, y] = fly(u); tiles.push({ x, y, k: it.k.k, op: 1, u });
          const f = (t - u.tw) / Math.max(0.001, u.ta - u.tw);
          if (net && f > 0.46 && f < 0.82 && waves.length < 4) waves.push((f - 0.46) / 0.36);
        }
        if (st === 1 || st === 2) busy.add(l);
      }
      const us = it.units.filter((u) => u.lane === l);
      if (!us.length) continue;
      const got = us.filter((u) => stateOf(u, t) >= 3).length;
      if (got) arrived.push({ it, got, n: us.length, all: us.every((u) => stateOf(u, t) === 4) });
    }
    const ly = laneY(l) + 5;
    if (q.length) {
      tiles.push({ x: 4, y: ly, k: q[0].it.k.k, op: q[0].blocked ? 0.4 : 1, u: q[0].u });
      const others = new Set(q.map((x) => x.it)).size;
      if (q[0].blocked) badges.push({ x: 29, y: ly + 12, a: 'start', t: 'attesa', c: RED });
      else if (q.length > 1 || others > 1) badges.push({ x: 29, y: ly + 12, a: 'start', t: `×${q.length}`, c: QUEUE });
    }
    arrived.slice(-2).forEach((g, i) => tiles.push({ x: 288 + (arrived.length > 1 ? i * 23 : 0), y: ly, k: g.it.k.k, op: 1, u: null }));
    if (arrived.length === 1 && arrived[0].n > 1) badges.push({ x: 332, y: ly + 29, a: 'end', t: `${arrived[0].got}/${arrived[0].n}`, c: arrived[0].all ? DONE : ARRIVED });
  }
  for (const u of S.ctl) {
    if (stateOf(u, t) !== 2) continue;
    const f = Math.min(1, (t - u.tw) / Math.max(0.001, u.ta - u.tw));
    const ly = laneY(0) + 14;
    sigs.push(net ? fieldAt(ly, f) : [60 + f * 210, ly]);
  }
  if (sigs.length) busy.add(0);
  const hit = useRef<SceneTile[]>([]);
  hit.current = tiles;
  const flying = tiles.filter((x) => x.x > 40 && x.x < 280).length;
  const done = t >= S.end;
  const clockTxt = done ? `Arrivato tutto in ${fmtMs(S.end)}` : `Tempo vero: ${fmtMs(t)}`;

  const press = (e: GestureResponderEvent) => {
    const x = e.nativeEvent.locationX / s;
    const y = e.nativeEvent.locationY / s;
    const tile = [...hit.current].reverse().find((q) => x >= q.x - 4 && x <= q.x + 26 && y >= q.y - 4 && y <= q.y + 22);
    if (tile) { onTile(tile.k, tile.u && tile.u.lane === 5 ? tile.u.j : null); return; }
    const l = Math.floor((y - 34) / 34);
    if (x >= 54 && x <= 280 && l >= 0 && l <= 5 && y - laneY(l) <= 28) onLane(l);
  };

  return (
    <View style={{ gap: 6 }}>
      <Pressable onPress={press} onLayout={(e: LayoutChangeEvent) => setW(Math.max(200, e.nativeEvent.layout.width))} style={{ height: SCENE_H * s }}
        accessibilityRole="image" accessibilityLabel={`${flying} dati in viaggio, ${clockTxt}`}>
        <Canvas style={{ width: w, height: SCENE_H * s }}>
          <Group transform={[{ scale: s }]}>
            <RoundedRect x={0.5} y={26.5} width={49} height={215} r={12} color={colors.box} />
            <RoundedRect x={0.5} y={26.5} width={49} height={215} r={12} color={colors.boxLine} style="stroke" strokeWidth={1} />
            <RoundedRect x={284.5} y={26.5} width={49} height={215} r={12} color={colors.box} />
            <RoundedRect x={284.5} y={26.5} width={49} height={215} r={12} color={colors.boxLine} style="stroke" strokeWidth={1} />
            {net && FAINT_FIELDS.map((p, i) => <Path key={`f${i}`} path={p} style="stroke" strokeWidth={1} color={ARRIVED} opacity={0.12} />)}
            {net && <RoundedRect x={54} y={laneY(5) + 8} width={70} height={12} r={6} color={colors.lane} opacity={0.6} />}
            {net && TRAVEL_LANES.filter(([l]) => l !== 5).map(([l]) => {
              const on = lane === l || busy.has(l);
              return (
                <Group key={`n${l}`}>
                  <Path path={LANE_FIELDS[l]} style="stroke" strokeWidth={12} strokeCap="round" color={colors.lane} />
                  {on && <Path path={LANE_FIELDS[l]} style="stroke" strokeWidth={1.5} color={lane === l ? colors.gold : ARRIVED} opacity={lane === l ? 1 : 0.7} />}
                </Group>
              );
            })}
            {net && waves.map((p, i) => <Circle key={`w${i}`} cx={CLOUD_X} cy={CLOUD_Y} r={CLOUD_R + p * 44} color={ARRIVED} style="stroke" strokeWidth={1.5} opacity={(1 - p) * 0.55} />)}
            {net && <Circle cx={CLOUD_X} cy={CLOUD_Y} r={CLOUD_R} color="#16202C" />}
            {net && <Circle cx={CLOUD_X} cy={CLOUD_Y} r={CLOUD_R} color={ARRIVED} style="stroke" strokeWidth={1.5} />}
            {net && CLOUD_ICON && (
              <Group transform={[{ translateX: CLOUD_X - 13.2 }, { translateY: CLOUD_Y - 14.5 }, { scale: 1.1 }]}>
                <Path path={CLOUD_ICON} style="stroke" strokeWidth={1.6} strokeJoin="round" color={ARRIVED} />
              </Group>
            )}
            {!net && TRAVEL_LANES.map(([l]) => {
              const on = lane === l || busy.has(l);
              return (
                <Group key={l}>
                  <RoundedRect x={54} y={laneY(l)} width={226} height={28} r={8} color={l === 1 ? colors.lane1 : colors.lane} />
                  {(lane === l || on) && <RoundedRect x={54.5} y={laneY(l) + 0.5} width={225} height={27} r={8} color={lane === l ? colors.gold : colors.sub + '44'} style="stroke" strokeWidth={1} />}
                </Group>
              );
            })}
            {tiles.map((q, i) => (
              <Group key={i} transform={[{ translateX: q.x }, { translateY: q.y }]} opacity={q.op}>
                <RoundedRect x={0} y={0} width={22} height={18} r={4} color={KIND_COLOR[q.k]} />
                {det === q.k && <RoundedRect x={0} y={0} width={22} height={18} r={4} color={colors.sel} style="stroke" strokeWidth={2} />}
                <Group transform={[{ translateX: 4 }, { translateY: 2 }, { scale: 0.58 }]}>
                  {skIcon(q.k).map((p, j) => <Path key={j} path={p} style="stroke" strokeWidth={2.6} strokeCap="round" strokeJoin="round" color={DARK} />)}
                </Group>
              </Group>
            ))}
            {sigs.map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={3} color={colors.sub} />)}
          </Group>
        </Canvas>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Text style={[sc.label, { left: 0, width: 50 * s, top: 6 * s, color: colors.sub }]} numberOfLines={1}>{net ? 'Tu, fuori' : 'Tu'}</Text>
          <Text style={[sc.label, { left: 280 * s, width: 54 * s, top: 6 * s, color: colors.sub }]} numberOfLines={1}>{toName}</Text>
          {net && <Text style={[sc.label, { left: (CLOUD_X - 30) * s, width: 60 * s, top: (CLOUD_Y + CLOUD_R + 3) * s, color: ARRIVED, fontSize: 10 }]}>cloud</Text>}
          {TRAVEL_LANES.map(([l, n]) => {
            const on = lane === l || busy.has(l);
            return <Text key={l} style={[sc.lane, { left: 58 * s, top: (net ? laneY(l) - 2 : laneY(l) + 2) * s, color: on ? colors.text : colors.muted }]} numberOfLines={1}>{`${l} · ${n.toLowerCase()}${l === 5 && net ? ': non passa dal cloud' : ''}`}</Text>;
          })}
          {badges.map((b, i) => (
            <Text key={i} style={[sc.badge, { top: (b.y - 9) * s, color: b.c }, b.a === 'start' ? { left: b.x * s } : { right: (SCENE_W - b.x) * s }]}>{b.t}</Text>
          ))}
        </View>
      </Pressable>
      <View style={sc.row}>
        <Text style={[sc.clock, { color: colors.text }]}>{clockTxt}</Text>
        <Text style={[sc.slow, { color: colors.sub }]}>{`rallentato ${slow} volte`}</Text>
      </View>
    </View>
  );
}
const sc = StyleSheet.create({
  label: { position: 'absolute', textAlign: 'center', fontSize: 10.5 },
  lane: { position: 'absolute', fontSize: 9.5 },
  badge: { position: 'absolute', fontSize: 9, fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  clock: { fontSize: 12, fontWeight: '600' },
  slow: { fontSize: 12 },
});

// ---------------------------------------------------------------- linea del tempo, scala a salti di 10
function Timeline({ S, clock, det, onPick, onSeek, colors }: {
  S: TravelRun; clock: Clock; det: KindKey; onPick: (k: KindKey) => void; onSeek: (t: number) => void;
  colors: { grid: string; text: string; sub: string; cursor: string; gold: string };
}) {
  const t = useClock(clock, 33);
  const [w, setW] = useState(SCENE_W);
  const s = w / SCENE_W;
  const LOG = Math.log10(1 + S.end);
  const X = (v: number) => 30 + (302 * Math.log10(1 + Math.max(0, v))) / LOG;
  const H = S.items.length * 28 + 18;
  const ticks = [1, 10, 100, 1000, 10000].filter((v) => v < S.end);
  const offset = useRef(0);
  const seek = (e: GestureResponderEvent, first: boolean) => {
    if (first) offset.current = e.nativeEvent.pageX - e.nativeEvent.locationX;
    const x = (e.nativeEvent.pageX - offset.current) / s;
    const v = Math.pow(10, (Math.max(0, x - 30) / 302) * LOG) - 1;
    onSeek(Math.max(0, Math.min(S.end, v)));
    if (first) { const row = S.items[Math.floor(e.nativeEvent.locationY / s / 28)]; if (row) onPick(row.k.k); }
  };
  return (
    <View onLayout={(e) => setW(Math.max(200, e.nativeEvent.layout.width))} style={{ height: H * s }}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => seek(e, true)} onResponderMove={(e) => seek(e, false)}
      accessibilityRole="adjustable" accessibilityLabel="Linea del tempo: quando ogni dato aspetta, viaggia ed è scritto. Trascina per tornare indietro.">
      <Canvas style={{ width: w, height: H * s }}>
        <Group transform={[{ scale: s }]}>
          {ticks.map((v) => <SkLine key={v} p1={vec(X(v), 0)} p2={vec(X(v), H - 14)} color={colors.grid} strokeWidth={1} />)}
          {S.items.map((it, i) => {
            const y = i * 28;
            const segs: [number, number, string, number][] = it.blocked ? [] : [[it.st, it.tw0, QUEUE + 'b3', 8], [it.tw0, it.ta1, KIND_COLOR[it.k.k], 12], [it.ta1, it.tx1, DONE, 12]];
            return (
              <Group key={it.k.k}>
                {det === it.k.k && <RoundedRect x={0} y={y} width={334} height={24} r={6} color={colors.gold + '1a'} />}
                <RoundedRect x={2} y={y + 3} width={22} height={18} r={4} color={KIND_COLOR[it.k.k]} />
                <Group transform={[{ translateX: 6 }, { translateY: y + 5 }, { scale: 0.58 }]}>
                  {skIcon(it.k.k).map((p, j) => <Path key={j} path={p} style="stroke" strokeWidth={2.6} strokeCap="round" strokeJoin="round" color={DARK} />)}
                </Group>
                {segs.map(([a, b, c, h], j) => { const x1 = X(a); const x2 = Math.max(x1 + 1.5, X(b)); return <Rect key={j} x={x1} y={y + 12 - h / 2} width={x2 - x1} height={h} color={c} />; })}
              </Group>
            );
          })}
          <SkLine p1={vec(X(t), 0)} p2={vec(X(t), H - 14)} color={colors.cursor} strokeWidth={1.5} />
        </Group>
      </Canvas>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {ticks.map((v) => <Text key={v} style={[tl.tick, { left: X(v) * s - 20, top: (H - 12) * s, color: colors.sub }]}>{v >= 1000 ? `${v / 1000} s` : `${v} ms`}</Text>)}
        {S.items.map((it, i) => {
          const note = it.blocked ? 'aspetta la rete locale: foto e video non passano dal cloud' : X(it.tx1) < 250 ? fmtMs(it.tx1) : '';
          const x = it.blocked ? 34 : Math.min(300, X(it.tx1) + 4);
          return note ? <Text key={it.k.k} style={[tl.note, { left: x * s, top: (i * 28 + 6) * s, color: colors.sub }]} numberOfLines={1}>{note}</Text> : null;
        })}
      </View>
    </View>
  );
}
const tl = StyleSheet.create({
  tick: { position: 'absolute', width: 40, textAlign: 'center', fontSize: 9 },
  note: { position: 'absolute', fontSize: 9.5 },
});

function KindIcon({ k, color, size = 26, width = 1.9 }: { k: KindKey; color: string; size?: number; width?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {IC[k].map((d, i) => <SvgPath key={i} d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />)}
    </Svg>
  );
}

// ---------------------------------------------------------------- la schermata
export default function TravelScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ demo?: string }>();
  const demo = __DEV__ && params.demo === '1';
  const team = useChat().state?.team;
  const gold = t.colors.accent ?? '#D4AF37';

  const [sel, setSel] = useState<KindKey[]>(['big', 'mod', 'chat', 'move']);
  const [wifi, setWifi] = useState<WifiPreset>(TRAVEL_WIFI[0]);
  const [measured, setMeasured] = useState<number | null>(null);
  const [net, setNet] = useState(false);
  const [slow, setSlow] = useState<number>(100);
  const [on, setOn] = useState(true);
  const [det, setDet] = useState<KindKey>('mod');
  const [lane, setLane] = useState<number | null>(null);
  const [call, setCall] = useState(false);
  const [cell, setCell] = useState<number | null>(null);
  const [names, setNames] = useState<{ lan: string; net: string }>({ lan: 'Collega', net: 'Collega' });
  const [gridW, setGridW] = useState(300);

  const S = useMemo(() => travelSim(sel.map(kindOf), wifi, net), [sel, wifi, net]);
  const clock = useMemo(makeClock, []);
  const live = useRef({ S, on, slow, hold: 0 });
  live.current.S = S; live.current.on = on; live.current.slow = slow;
  const tNow = useClock(clock, 250);

  // ogni volta che cambia la scelta si riparte da zero
  useEffect(() => { clock.set(0, true); live.current.hold = 0; setCell(null); }, [S, clock]);

  // il tempo scorre: rallentato `slow` volte; alla fine si ferma 3 s e riparte
  useEffect(() => {
    let raf = 0;
    let last = Date.now();
    const loop = () => {
      const n = Date.now();
      const raw = n - last;
      last = n;
      const L = live.current;
      if (L.on) {
        const cur = clock.get();
        if (cur < L.S.end) { const v = Math.min(L.S.end, cur + raw / L.slow); clock.set(v, v >= L.S.end); }
        else { L.hold += raw; if (L.hold > 3000) { L.hold = 0; clock.set(0, true); } }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [clock]);

  // il Wi-Fi parte dalla tua ultima prova nel negozio; i nomi dai colleghi collegati
  useEffect(() => {
    if (demo) { setMeasured(34); setWifi(nearestWifi(34)); setNames({ lan: 'Anna', net: 'Marco' }); return; }
    void AsyncStorage.getItem(HISTORY_KEY).then((s) => {
      if (!s) return;
      try { const down = parseHistory(JSON.parse(s)?.shop).at(-1)?.m.down; if (typeof down === 'number' && down > 0) { setMeasured(down); setWifi(nearestWifi(down)); } } catch { /* storico rotto: resta «buono» */ }
    });
    const step = () => {
      const peers = syncHub.view?.()?.peers ?? [];
      const nm = (id?: string) => (id ? team?.members[id]?.name?.split(' ')[0] ?? 'Collega' : 'Collega');
      setNames({ lan: nm(peers.find((p) => p.route === 'lan')?.id), net: nm(peers.find((p) => p.route === 'net')?.id) });
    };
    step();
    const i = setInterval(step, 10_000);
    return () => clearInterval(i);
  }, [demo, team]);

  const pickKind = (k: KindKey) => {
    if (k === 'call') { setCall(!call); return; }
    const has = sel.includes(k);
    const next = has ? (sel.length > 1 ? sel.filter((x) => x !== k) : sel) : [...sel, k];
    setSel(next);
    setDet(next.includes(k) ? k : next[0]);
    setOn(true);
  };
  const allOn = sel.length === ALL_KINDS.length;
  const seek = (v: number) => { clock.set(v, true); live.current.hold = 0; setOn(false); };
  const pickDet = (k: KindKey, c: number | null = null) => { setDet(k); if (c !== null) setCell(c); };

  // ------------------------------------------------ scheda del dato scelto
  const it = S.items.find((x) => x.k.k === det) ?? S.items[0];
  const k = it.k;
  const isFile = k.kind === 'file';
  const kc = KIND_COLOR[k.k];
  const states = it.units.map((u) => stateOf(u, tNow));
  const cnt = (v: UnitState) => states.filter((x) => x === v).length;
  let state: string;
  let stateColor = t.colors.textSecondary;
  if (it.blocked) { state = 'Aspetta la rete locale del negozio'; stateColor = RED; }
  else if (cnt(4) === states.length) { state = `Scritto dal collega${isFile ? `, tutti i ${states.length} pezzi` : ''}`; stateColor = DONE; }
  else if (isFile) state = `${cnt(4)} scritti, ${cnt(3)} arrivati, ${cnt(2)} in viaggio, ${cnt(1)} in coda, ${cnt(0)} da leggere`;
  else state = ['Non ancora partito', `In coda nella corsia ${k.lane}`, net ? 'In viaggio nel cloud' : 'In viaggio sulla rete locale', 'Arrivato, il collega lo apre', 'Scritto dal collega'][states[0]];
  const u0 = it.units[0];
  const stp: [string, number, number][] = [];
  if (!it.blocked) {
    if (isFile) {
      const last = it.units[it.units.length - 1];
      stp.push([`Letto dal tuo dispositivo e tagliato in ${it.units.length} pezzi`, it.st, last.ready]);
      stp.push(['Ogni pezzo chiuso con la chiave del team', it.st, it.tw0]);
      stp.push([`In coda nella corsia 5, al massimo ${TRAVEL_WINDOW} pezzi`, it.st, last.tw]);
      stp.push([net ? 'Attraverso il cloud' : 'Sulla rete locale', it.tw0, it.ta1]);
      stp.push(['Il collega scrive ogni pezzo al suo posto', it.ta1, it.tx1]);
      stp.push(['Conferma: il file è tutto', it.tx1, it.done]);
    } else {
      stp.push(['Fatto sul tuo dispositivo', it.st, it.st + 0.6]);
      stp.push(['Chiuso con la chiave del team', it.st + 0.6, u0.ready]);
      stp.push([`In coda nella corsia ${k.lane}`, u0.ready, u0.tw]);
      stp.push([net ? 'Da te al cloud, poi al collega' : 'Sulla rete locale', u0.tw, u0.ta]);
      stp.push([k.show ?? 'Il collega lo vede', u0.ta, u0.tx]);
    }
  }
  const rows: [string, string][] = [
    ['Grandezza', isFile ? `${fmtBytes(k.bytes)} in ${Math.ceil(k.bytes / TRAVEL_CHUNK)} pezzi` : `una busta, circa ${fmtBytes(k.bytes)}`],
    ['Corsia', `${k.lane} · ${TRAVEL_LANES[k.lane][1]}`],
  ];
  if (!it.blocked) {
    rows.push(['Partito da te', `a ${fmtMs(it.st)}`], [net ? 'Partito verso il cloud' : 'Partito sulla rete locale', `a ${fmtMs(it.tw0)}`], ['Scritto dal collega', `a ${fmtMs(it.tx1)}`]);
    rows.push(['Ha aspettato in coda', isFile ? `${fmtMs(it.wait / it.units.length)} a pezzo, in media` : fmtMs(u0.wait)]);
    rows.push(isFile ? ['Ha lasciato passare', `${it.letPass} buste e ${it.sigPass} segnali`] : ['Davanti aveva', u0.behind ? whoUnit(u0.behind) : 'niente: è partito subito']);
  }
  const maxIn = k.inside ? Math.max(...k.inside.map((r) => r[2])) : 1;
  const n = it.units.length;
  const cols = n > 60 ? 13 : n > 10 ? 10 : Math.max(1, n);
  const cellH = n > 60 ? 14 : n > 10 ? 18 : 36;
  const cellW = (gridW - 3 * (cols - 1)) / cols;
  const sc5 = STATE_COLORS(kc);
  const cu = cell !== null && it.units[cell] ? it.units[cell] : null;
  const cellTxt = cu
    ? `Pezzo ${cu.j + 1} di ${n}: ${['da leggere', 'in coda', 'in viaggio', 'arrivato', 'scritto'][stateOf(cu, tNow)]}. Byte da ${(cu.j * TRAVEL_CHUNK).toLocaleString('it-IT')} a ${(cu.j * TRAVEL_CHUNK + cu.size - TRAVEL_SEAL - 1).toLocaleString('it-IT')}. In coda a ${fmtMs(cu.ready)}, sul Wi-Fi a ${fmtMs(cu.tw)} per ${fmtMs(cu.dur)}, scritto a ${fmtMs(cu.tx)}${cu.wait > 0.05 ? `, dopo ${fmtMs(cu.wait)} di attesa${cu.behind ? ` dietro ${whoUnit(cu.behind)}` : ''}` : ''}.`
    : 'Grigio da leggere, giallo in coda, colore del dato in viaggio, azzurro arrivato, verde scritto.';
  const more = isFile
    ? (net ? 'Foto e video passano solo sulla rete locale del negozio: partono quando torni.' : 'Quando c’è tutto il collega conferma: da quel momento può darlo anche agli altri.')
    : (net ? 'La busta va da te al cloud e dal cloud al collega, nella sua corsia.' : 'Se la busta si perde, il giro di recupero la rimanda.')
      + (k.k === 'auto' ? ' L’automazione stessa viaggia solo quando la crei o la cambi.' : '') + (k.k === 'chat' ? ' Se il collega non si raggiunge, un altro collega fa da ponte.' : '');

  // ------------------------------------------------ insieme e corsie
  const together = S.items.map((x) => {
    let s: string;
    if (x.blocked) s = `${x.k.n}: dal cloud non parte, aspetta la rete locale del negozio.`;
    else if (x.k.kind === 'file') s = `${x.k.n}: ${x.units.length} pezzi, finiti a ${fmtMs(x.tx1)}. Nel frattempo ha lasciato passare ${x.letPass} buste e ${x.sigPass} segnali.`;
    else { const u = x.units[0]; s = `${x.k.n}: pronta a ${fmtMs(u.ready)}, ${u.wait > 0.01 ? `ha aspettato ${fmtMs(u.wait)} dietro ${whoUnit(u.behind)}` : 'partita subito'}, scritta a ${fmtMs(u.tx)}.`; }
    return { k: x.k.k, s };
  });
  const rule = net
    ? 'Dal cloud ogni busta fa un arco: da te sale al cloud, poi riparte verso il collega nella stessa corsia. Circa 0,2 secondi. Foto e video restano sul tuo dispositivo finché non torni sulla rete locale.'
    : `Passa prima la corsia col numero più basso. Un pezzo già in viaggio finisce il suo viaggio: chi arriva dopo aspetta al massimo un pezzo, ${fmtMs((TRAVEL_CHUNK + TRAVEL_SEAL) / S.R)} con questo Wi-Fi.`;
  const sigsFlying = S.ctl.filter((u) => stateOf(u, tNow) === 2).length;
  const laneList = TRAVEL_LANES.map(([l, name, v]) => {
    let q = 0; let f = 0;
    for (const x of S.items) for (const u of x.units) { if (u.lane !== l) continue; const st = stateOf(u, tNow); if (st === 1) q++; if (st === 2) f++; }
    if (l === 0) f = sigsFlying;
    const now = l === 1 ? 'vuota' : q || f ? [q ? `${q} in coda` : '', f ? `${f} in viaggio` : ''].filter(Boolean).join(' · ') : 'libera';
    return { l, name, v, now, busy: l !== 1 && (q || f) > 0 };
  });
  const names2 = sel.map((x) => kindOf(x).n);
  const selTxt = `${names2.length > 1 ? 'Insieme: ' : 'Scelto: '}${names2.join(', ')}.`;
  const toName = net ? names.net : names.lan;

  const Seg = ({ label, opts }: { label: string; opts: { t: string; on: boolean; go: () => void }[] }) => (
    <View style={styles.segRow}>
      <Text style={styles.segLabel}>{label}</Text>
      <View style={styles.seg}>
        {opts.map((o) => (
          <Pressable key={o.t} onPress={o.go} style={[styles.segBtn, o.on && styles.segBtnOn]} accessibilityRole="button" accessibilityState={{ selected: o.on }}>
            <Text style={[styles.segText, o.on && styles.segTextOn]}>{o.t}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
      <Backdrop />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Indietro">
          <AppIcon name="arrow-back" size={24} color={t.colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle} accessibilityRole="header" numberOfLines={1}>Come viaggia ogni dato</Text>
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.lead}>Scegli uno o più simboli: partono insieme dal tuo dispositivo e vedi chi passa prima. Tocca qualsiasi cosa che si muove.</Text>
        {demo && <Text style={styles.hint}>Nomi e Wi-Fi simulati (solo nella versione di sviluppo).</Text>}

        <View style={styles.card}>
          <View style={styles.kinds}>
            {TRAVEL_KINDS.map((kd) => {
              const isC = kd.k === 'call';
              const sOn = sel.includes(kd.k);
              const bg = isC ? (call ? RED + '26' : t.colors.borderLight) : sOn ? KIND_COLOR[kd.k] : t.colors.borderLight;
              const bc = isC ? (call ? RED : 'transparent') : sOn ? KIND_COLOR[kd.k] : 'transparent';
              return (
                <Pressable key={kd.k} onPress={() => pickKind(kd.k)} style={[styles.kind, { backgroundColor: bg, borderColor: bc }]}
                  accessibilityRole="button" accessibilityLabel={kd.n} accessibilityState={{ selected: sOn || (isC && call) }}>
                  <KindIcon k={kd.k} color={isC ? t.colors.textMuted : sOn ? DARK : t.colors.textSecondary} />
                  {sOn && !isC && <View style={styles.kindDot} />}
                </Pressable>
              );
            })}
          </View>
          <View style={styles.rowBetween}>
            <Text style={[styles.small, { flex: 1 }]}>{selTxt}</Text>
            <Pressable onPress={() => { const next = allOn ? ['mod' as KindKey] : ALL_KINDS; setSel(next); if (!next.includes(det)) setDet('mod'); setOn(true); }} style={styles.ghostBtn} accessibilityRole="button">
              <Text style={styles.ghostText}>{allOn ? 'Solo uno' : 'Tutti insieme'}</Text>
            </Pressable>
          </View>
        </View>

        {call && (
          <View style={[styles.card, { borderColor: RED }]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { flex: 1 }]}>Chiamate e videochiamate non ci sono</Text>
              <Pressable onPress={() => setCall(false)} style={styles.close} accessibilityRole="button" accessibilityLabel="Chiudi"><AppIcon name="close" size={18} color={t.colors.textPrimary} /></Pressable>
            </View>
            <Text style={styles.body}>Oggi l’app non fa chiamate né videochiamate: non c’è niente da mettere in viaggio.</Text>
            <Text style={styles.body}>{`La rete ha già una corsia tenuta libera per loro, la numero 1, che passerebbe davanti a tutto tranne i segnali di controllo. Un pezzo di voce arrivato con più di ${(CALL_STALE_MS / 1000).toFixed(1).replace('.', ',')} secondi di ritardo verrebbe buttato, perché la chiamata va avanti.`}</Text>
          </View>
        )}

        <View style={styles.card}>
          <Scene S={S} clock={clock} net={net} det={det} lane={lane} toName={toName} slow={slow}
            onTile={(kk, c) => pickDet(kk, c)} onLane={(l) => setLane(lane === l ? null : l)}
            colors={{ box: t.colors.borderLight, boxLine: t.colors.textMuted + '33', lane: t.colors.borderLight, lane1: t.colors.background, text: t.colors.textPrimary, sub: t.colors.textSecondary, muted: t.colors.textMuted, gold, sel: t.colors.textPrimary }} />
          <View style={styles.btnRow}>
            <Pressable onPress={() => { if (clock.get() >= S.end) clock.set(0, true); setOn(!on); }} style={[styles.btn, { flex: 2, backgroundColor: gold }]} accessibilityRole="button">
              <Text style={[styles.btnText, { color: t.colors.onAccent ?? DARK }]}>{on ? 'Pausa' : 'Riprendi'}</Text>
            </Pressable>
            <Pressable onPress={() => { clock.set(0, true); live.current.hold = 0; setOn(true); }} style={[styles.btn, styles.btnGhost]} accessibilityRole="button">
              <Text style={styles.ghostText}>Da capo</Text>
            </Pressable>
          </View>
          <Seg label="Rallenta" opts={TRAVEL_SLOW.map((v) => ({ t: `${v}×`, on: slow === v, go: () => setSlow(v) }))} />
          <Seg label="Wi-Fi" opts={TRAVEL_WIFI.map((w) => ({ t: w.t, on: wifi === w && !net, go: () => { setWifi(w); setNet(false); setOn(true); } }))} />
          <Seg label="Strada" opts={[{ t: 'Rete locale', on: !net, go: () => { setNet(false); setOn(true); } }, { t: 'Cloud', on: net, go: () => { setNet(true); setOn(true); } }]} />
          <Text style={styles.hint}>
            {measured !== null
              ? `La tua ultima prova della rete locale: ${measured.toFixed(0)} Mbit/s, vicino al Wi-Fi «${nearestWifi(measured).t}» (${wifiMbit(nearestWifi(measured)).toFixed(0)} Mbit/s).`
              : `Wi-Fi «buono» ${wifiMbit(TRAVEL_WIFI[0]).toFixed(0)}, «medio» ${wifiMbit(TRAVEL_WIFI[1]).toFixed(0)}, «scarso» ${wifiMbit(TRAVEL_WIFI[2]).toFixed(1).replace('.', ',')} Mbit/s. Fai la prova di velocità per partire dal tuo.`}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Chi passa quando</Text>
            <Text style={styles.hint}>trascina per tornare indietro</Text>
          </View>
          <Timeline S={S} clock={clock} det={det} onPick={(kk) => pickDet(kk)} onSeek={seek}
            colors={{ grid: t.colors.borderLight, text: t.colors.textPrimary, sub: t.colors.textMuted, cursor: t.colors.textPrimary, gold }} />
          <View style={styles.legend}>
            <Text style={styles.legendText}><Text style={{ color: QUEUE }}>■</Text> in coda</Text>
            <Text style={styles.legendText}><Text style={{ color: t.colors.textSecondary }}>■</Text> in viaggio (colore del dato)</Text>
            <Text style={styles.legendText}><Text style={{ color: DONE }}>■</Text> scritto dal collega</Text>
            <Text style={styles.legendText}>scala a salti di 10</Text>
          </View>
        </View>

        <View style={[styles.card, { borderColor: kc }]}>
          <View style={styles.dcHead}>
            <View style={[styles.dcIcon, { backgroundColor: kc }]}><KindIcon k={k.k} color={DARK} size={24} width={2} /></View>
            <View style={{ flex: 1, gap: 1 }}>
              <Text style={styles.cardTitle}>{k.n}</Text>
              <Text style={[styles.small, { color: stateColor }]}>{state}</Text>
            </View>
          </View>
          <Text style={styles.body}>{k.what}</Text>
          <View style={{ gap: 4 }}>
            {stp.map(([label, a, b]) => {
              const dn = tNow >= b; const run = tNow >= a && tNow < b;
              return (
                <View key={label} style={[styles.step, { opacity: dn || run ? 1 : 0.5 }]}>
                  <View style={[styles.stepDot, { backgroundColor: dn ? DONE : run ? gold : '#3A3A3D' }]} />
                  <Text style={[styles.small, { flex: 1, color: t.colors.textPrimary }]}>{label}</Text>
                  <Text style={styles.num}>{dn || run ? fmtMs(Math.max(0, b - a)) : ''}</Text>
                </View>
              );
            })}
          </View>
          <View style={styles.panel}>
            {rows.map(([a, b]) => <View key={a} style={styles.kv}><Text style={styles.k}>{a}</Text><Text style={styles.v}>{b}</Text></View>)}
          </View>
          {!isFile && k.inside && (
            <View style={{ gap: 5 }}>
              <Text style={styles.over}>Dentro la busta · pesi indicativi</Text>
              {k.inside.map(([a, b, bytes]) => (
                <View key={a} style={styles.inside}>
                  <Text style={[styles.small, { flex: 1, color: t.colors.textPrimary }]}>{a} <Text style={styles.muted}>· {b}</Text></Text>
                  <View style={styles.inTrack}><View style={{ width: `${(bytes / maxIn) * 100}%`, height: 8, borderRadius: 4, backgroundColor: kc }} /></View>
                  <Text style={[styles.num, { width: 56 }]}>{fmtBytes(bytes)}</Text>
                </View>
              ))}
            </View>
          )}
          {isFile && !it.blocked && (
            <View style={{ gap: 6 }}>
              <Text style={styles.over}>{`I ${n} pezzi · tocca un pezzo`}</Text>
              <View style={styles.grid} onLayout={(e) => setGridW(e.nativeEvent.layout.width)}>
                {it.units.map((u, i) => (
                  <Pressable key={i} onPress={() => setCell(u.j)} hitSlop={2} accessibilityRole="button" accessibilityLabel={`Pezzo ${u.j + 1}`}
                    style={{ width: cellW, height: cellH, borderRadius: 3, backgroundColor: sc5[states[i]], borderWidth: cell === u.j ? 2 : 0, borderColor: t.colors.textPrimary }} />
                ))}
              </View>
              <Text style={styles.body}>{cellTxt}</Text>
            </View>
          )}
          <Text style={styles.hint}>{more}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Come lavorano insieme</Text>
          {together.map((x) => (
            <Pressable key={x.k} onPress={() => pickDet(x.k)} style={[styles.together, det === x.k && { borderColor: gold }]} accessibilityRole="button">
              <View style={[styles.sq, { backgroundColor: KIND_COLOR[x.k] }]} />
              <Text style={[styles.body, { flex: 1 }]}>{x.s}</Text>
            </Pressable>
          ))}
          <Text style={styles.hint}>{rule}</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Le corsie, dalla più veloce</Text>
            <Text style={styles.hint}>tocca una corsia</Text>
          </View>
          {laneList.map((l) => {
            const open = lane === l.l;
            return (
              <View key={l.l}>
                <Pressable onPress={() => setLane(open ? null : l.l)} style={[styles.laneRow, open && { borderColor: gold, backgroundColor: gold + '14' }]}
                  accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Corsia ${l.l}, ${l.name}: ${l.now}`}>
                  <View style={styles.rowCenter}>
                    <View style={[styles.laneNum, { backgroundColor: l.l === 1 ? '#5A5A5E' : l.busy ? gold : t.colors.textMuted }]}><Text style={[styles.laneNumText, l.busy && l.l !== 1 && { color: t.colors.onAccent ?? DARK }]}>{l.l}</Text></View>
                    <Text style={[styles.laneName, { flex: 1 }]}>{l.name}</Text>
                    <Text style={styles.hint}>{l.now}</Text>
                  </View>
                  {open && <Text style={[styles.body, { paddingLeft: 30 }]}>{l.v}</Text>}
                </Pressable>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => ({
  container: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: t.colors.borderLight },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  scroll: { padding: t.spacing.screenPadding, gap: 12, paddingBottom: 40, width: '100%', maxWidth: 520, alignSelf: 'center' },
  lead: { fontSize: 12.5, lineHeight: 17, color: t.colors.textSecondary },
  card: { ...cardSurface(t), padding: 12, gap: 8 },
  cardTitle: { fontSize: 15, lineHeight: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  hint: { fontSize: 11.5, lineHeight: 16, color: t.colors.textMuted },
  small: { fontSize: 12, lineHeight: 16, color: t.colors.textSecondary },
  body: { fontSize: 12, lineHeight: 17, color: t.colors.textSecondary },
  muted: { color: t.colors.textMuted },
  num: { fontSize: 11.5, color: t.colors.textMuted, textAlign: 'right', fontVariant: ['tabular-nums'] },
  over: { fontSize: 10.5, color: t.colors.textMuted, textTransform: 'uppercase' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  kind: { flexBasis: '18%', flexGrow: 1, minHeight: 56, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  kindDot: { position: 'absolute', top: 5, right: 6, width: 7, height: 7, borderRadius: 4, backgroundColor: DARK },
  ghostBtn: { minHeight: 36, borderRadius: 10, borderWidth: 1, borderColor: t.colors.borderLight, paddingHorizontal: 10, justifyContent: 'center' },
  ghostText: { fontSize: 13, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.borderLight },
  btnRow: { flexDirection: 'row', gap: 8 },
  btn: { flex: 1, minHeight: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnGhost: { borderWidth: 1, borderColor: t.colors.borderLight },
  btnText: { fontSize: 14, fontWeight: t.weights.strong, color: DARK },
  segRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  segLabel: { width: 62, fontSize: 11.5, color: t.colors.textMuted },
  seg: { flex: 1, flexDirection: 'row', padding: 3, borderRadius: 10, backgroundColor: t.colors.borderLight },
  segBtn: { flex: 1, minHeight: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  segBtnOn: { backgroundColor: t.colors.background },
  segText: { fontSize: 12, fontWeight: t.weights.strong, color: t.colors.textMuted, textAlign: 'center' },
  segTextOn: { color: t.colors.textPrimary },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  legendText: { fontSize: 10.5, color: t.colors.textMuted },
  dcHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dcIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepDot: { width: 9, height: 9, borderRadius: 5 },
  panel: { gap: 4, padding: 10, borderRadius: 12, backgroundColor: t.colors.borderLight },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  k: { fontSize: 11.5, color: t.colors.textMuted },
  v: { fontSize: 11.5, color: t.colors.textPrimary, textAlign: 'right', flexShrink: 1, fontVariant: ['tabular-nums'] },
  inside: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inTrack: { width: 70, height: 8, borderRadius: 4, backgroundColor: t.colors.borderLight, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  together: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: 'transparent', backgroundColor: t.colors.borderLight },
  sq: { width: 10, height: 10, borderRadius: 3, marginTop: 4 },
  laneRow: { gap: 4, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: 'transparent', backgroundColor: t.colors.borderLight },
  laneNum: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  laneNumText: { fontSize: 11, fontWeight: t.weights.strong, color: DARK },
  laneName: { fontSize: 12.5, fontWeight: t.weights.strong, color: t.colors.textPrimary },
}));
