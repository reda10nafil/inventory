// Schede della Rete del team, tavola 20 (5/12/2026, scelta dell'utente in Claude Design): Chi è collegato, Proprio ora,
// Prova di velocità, Le corsie adesso, Come viaggia ogni dato. I numeri vengono da `utils/sync/netBoard.ts` (puro, con
// test); qui solo il disegno. Le scritte sono testo dell'app sopra il disegno, così si leggono anche dall'esterno
// (lettore di schermo, prove con `uiautomator`).
import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { Text } from '../../../components/ui/Text';
import { cardSurface } from '../../../components/ui/surfaces';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import type { PeerState } from '../../../utils/sync/metrics';
import type { DeviceKind } from '../../../utils/chat/types';
import {
  MAP_W, STAGE_NAMES, STAGE_SHORT, agoText, cloudShare, moveScale, msText,
  type LaneRow, type MapEdge, type MapNode, type MapTag, type MoveRow, type NodeDetail, type SpeedTile,
} from '../../../utils/sync/netBoard';
import { useKindColors } from './TrafficCards';

const BLUE = '#7DB4F5';
/** la luce del tuo dispositivo nella mappa: un azzurro acceso che non è nessuno degli stati (verde, giallo, grigio) */
const NEON = '#22D3EE';

/** simboli nei cerchi (tavola 20, `IC` del template): centrati in 0,0, larghi circa 20 */
const ICONS: Record<DeviceKind | 'modem' | 'cloud' | 'person', string> = {
  phone: 'M-4.5 -8.5 h9 a1.8 1.8 0 0 1 1.8 1.8 v13.4 a1.8 1.8 0 0 1 -1.8 1.8 h-9 a1.8 1.8 0 0 1 -1.8 -1.8 v-13.4 a1.8 1.8 0 0 1 1.8 -1.8 Z M-1.5 6 h3',
  tablet: 'M-7 -8.5 h14 a1.6 1.6 0 0 1 1.6 1.6 v13.8 a1.6 1.6 0 0 1 -1.6 1.6 h-14 a1.6 1.6 0 0 1 -1.6 -1.6 v-13.8 a1.6 1.6 0 0 1 1.6 -1.6 Z M-1.5 6 h3',
  pc: 'M-7 -6.5 h14 a1 1 0 0 1 1 1 v9 h-16 v-9 a1 1 0 0 1 1 -1 Z M-9.5 4.5 h19 l-1.5 2.5 h-16 Z',
  modem: 'M-8.5 0.5 h17 a1.5 1.5 0 0 1 1.5 1.5 v4 a1.5 1.5 0 0 1 -1.5 1.5 h-17 a1.5 1.5 0 0 1 -1.5 -1.5 v-4 a1.5 1.5 0 0 1 1.5 -1.5 Z M-5 0.5 l-2.5 -8 M5 0.5 l2.5 -8 M-5 4 h0.5 M-2 4 h0.5',
  cloud: 'M-5.5 6 a4.5 4.5 0 0 1 -0.5 -9 a6 6 0 0 1 11.5 -0.5 a4.8 4.8 0 0 1 0.5 9.5 Z',
  person: 'M0 -9 a4.2 4.2 0 1 1 -0.01 0 Z M-8.5 11 a8.5 7.5 0 0 1 17 0 Z',
};

/** foto del profilo e tipo di dispositivo di un punto della mappa (`tu` = il mio) */
export type NodeLook = (id: string) => { photo?: string; dev?: DeviceKind };

/** Una luce che si accende e si spegne: l'anello azzurro del tuo dispositivo e quello di rete locale e cloud col colore del
 *  carico (lampi corti se in rosso). È uno stato, non un ornamento: lampeggia anche se il sistema chiede meno movimento
 *  (o ha le animazioni spente, come l'S25 delle prove, 5/12: la luce restava ferma), ma più lenta e più tenue. */
function Glow({ size, left, top, color, period }: { size: number; left: number; top: number; color: string; period: number }) {
  const reduce = useReducedMotion();
  const v = useSharedValue(1);
  useEffect(() => {
    v.value = 1;
    const low = reduce ? 0.45 : 0.2;
    const half = (reduce ? period * 1.5 : period) / 2;
    v.value = withRepeat(withTiming(low, { duration: half, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never }), -1, true, undefined, ReduceMotion.Never);
  }, [reduce, v, period]);
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left, top, width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: color,
      shadowColor: color, shadowOpacity: 0.9, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } }, style]} />
  );
}

/** stato di rete locale e cloud per la loro luce: accesa se qualcuno ci passa, colore e ritmo dal carico */
export interface HubLight { on: boolean; band: 'light' | 'medium' | 'jam' }
function useStateColors(): Record<PeerState, string> {
  const t = useTheme();
  return { ok: t.colors.success ?? '#10b981', slow: t.colors.warning ?? '#f59e0b', down: t.colors.textMuted };
}

const HUB_PERIOD: Record<HubLight['band'], number> = { light: 2400, medium: 1400, jam: 500 };

export type TeamMapData = { height: number; nodes: MapNode[]; edges: MapEdge[]; tags: MapTag[] };

/** La mappa dei dispositivi del team (tavola 20), usata da «Chi è collegato» e dalla prova di velocità. `active`: i punti
 *  che la prova sta usando adesso, con una luce veloce del colore `activeColor`. */
export function TeamMap({ map, look, hubs, selected, onPick, active = [], activeColor = NEON }: {
  map: TeamMapData; look: NodeLook; hubs: { modem: HubLight; cloud: HubLight }; selected: string; onPick: (id: string) => void;
  active?: readonly string[]; activeColor?: string;
}) {
  const t = useTheme();
  const styles = useStyles();
  const sc = useStateColors();
  const bc = { light: t.colors.success ?? '#10b981', medium: t.colors.warning ?? '#f59e0b', jam: t.colors.error ?? '#ef4444' };
  // larga quanto la scheda, ma non oltre 440 punti: sul computer i cerchi non diventano enormi
  const [avail, setAvail] = useState(0);
  const w = Math.min(avail, 440);
  const s = w ? w / MAP_W : 1;
  // rete locale: verde se ci passa qualcuno, gialla se lenta, grigia solo se tutti fermi; cloud e internet azzurri
  const edgeColor = (e: MapEdge) => (e.kind === 'net' || e.kind === 'internet' ? BLUE : e.state ? sc[e.state] : t.colors.textMuted + '88');
  const iconOf = (n: MapNode): string => (n.kind === 'modem' ? ICONS.modem : n.kind === 'cloud' ? ICONS.cloud : ICONS[look(n.id).dev ?? 'phone']);
  const photoOf = (n: MapNode): string | undefined => (n.kind === 'dev' || n.kind === 'me' ? look(n.id).photo : undefined);
  const dash = (e: MapEdge) => (e.kind === 'net' || e.kind === 'internet' ? '4 4' : e.kind === 'bridge' ? '2 3' : undefined);
  return (
    <>
      <View onLayout={(e) => setAvail(Math.round(e.nativeEvent.layout.width))} />
      <View style={{ height: map.height * s, width: w || '100%', alignSelf: 'center' }}
        accessibilityLabel="Mappa dei dispositivi del team: rete locale, cloud e chi non è collegato">
        {w > 0 && (
          <>
            <Svg width={w} height={map.height * s} viewBox={`0 0 ${MAP_W} ${map.height}`}>
              {map.edges.map((e, i) => (
                <Line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke={edgeColor(e)} strokeWidth={e.width} strokeDasharray={dash(e)} strokeLinecap="round" />
              ))}
              {map.nodes.map((n) => {
                const hub = n.kind === 'modem' || n.kind === 'cloud';
                const ring = n.id === selected ? t.colors.textPrimary : n.kind === 'me' ? NEON : n.state ? sc[n.state] : t.colors.textMuted + '66';
                return (
                  <G key={n.id}>
                    <Circle cx={n.x} cy={n.y} r={n.r} fill={hub ? t.colors.borderLight : t.colors.background} stroke={ring} strokeWidth={n.id === selected ? 3 : hub ? 1.6 : 2} />
                    {!photoOf(n) && (
                      <G transform={`translate(${n.x} ${n.y}) scale(${hub ? 1.35 : 1})`}>
                        <Path d={iconOf(n)} fill="none" stroke={n.state === 'down' ? t.colors.textMuted : t.colors.textPrimary} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
                      </G>
                    )}
                  </G>
                );
              })}
              {map.nodes.filter((n) => n.state).map((n) => (
                <Circle key={`d${n.id}`} cx={n.x + 11} cy={n.y - 11} r={4} fill={n.kind === 'me' ? NEON : sc[n.state!]} stroke={t.colors.background} strokeWidth={1.5} />
              ))}
            </Svg>
            {map.tags.map((g) => (
              <Text key={g.text} style={[styles.mapTag, { left: g.x * s, top: (g.y - 10) * s, color: g.kind === 'net' ? BLUE : t.colors.textMuted }]}>{g.text}</Text>
            ))}
            {map.nodes.filter((n) => active.includes(n.id)).map((n) => (
              <Glow key={`act-${n.id}`} color={activeColor} period={500} size={(n.r * 2 + 16) * s} left={(n.x - n.r - 8) * s} top={(n.y - n.r - 8) * s} />
            ))}
            {map.nodes.filter((n) => n.kind === 'me').map((n) => (
              <Glow key="glow" color={NEON} period={1800} size={(n.r * 2 + 8) * s} left={(n.x - n.r - 4) * s} top={(n.y - n.r - 4) * s} />
            ))}
            {map.nodes.filter((n) => (n.kind === 'modem' || n.kind === 'cloud') && hubs[n.kind].on).map((n) => {
              const h = hubs[n.kind as 'modem' | 'cloud'];
              return <Glow key={`glow-${n.id}`} color={bc[h.band]} period={HUB_PERIOD[h.band]} size={(n.r * 2 + 8) * s} left={(n.x - n.r - 4) * s} top={(n.y - n.r - 4) * s} />;
            })}
            {map.nodes.map((n) => {
              const hub = n.kind === 'modem' || n.kind === 'cloud';
              const box = hub ? 70 * s : 42 * s;
              const photo = photoOf(n);
              const d = (n.r - 2) * 2 * s;
              return (
                <Pressable key={n.id} onPress={() => onPick(n.id)} hitSlop={4} testID={`rete-punto-${n.id}`}
                  accessibilityRole="button" accessibilityState={{ selected: n.id === selected }}
                  accessibilityLabel={`${n.kind === 'me' ? 'Il tuo dispositivo' : n.name}${n.value ? `, ${n.value}` : ''}`}
                  style={[styles.node, { left: n.x * s - box / 2, top: (n.y - n.r) * s, width: box }]}>
                  <View style={{ height: n.r * 2 * s, justifyContent: 'center', alignItems: 'center' }}>
                    {photo && <Image source={{ uri: photo }} style={{ width: d, height: d, borderRadius: d / 2, opacity: n.state === 'down' ? 0.5 : 1 }} />}
                  </View>
                  <Text style={[styles.nodeName, n.kind === 'me' && { color: NEON }]} numberOfLines={1}>{n.name}</Text>
                  {!!n.value && (
                    <Text style={[styles.nodeValue, { color: n.state === 'slow' ? sc.slow : n.state === 'down' ? t.colors.textMuted : n.group === 'net' || n.kind === 'cloud' ? BLUE : sc.ok }]}
                      numberOfLines={1} testID={`rete-ping-${n.id}`}>{n.value}</Text>
                  )}
                </Pressable>
              );
            })}
          </>
        )}
      </View>
    </>
  );
}

export function ConnectedCard({ map, counts, linked, detail, selected, onPick, look, hubs }: {
  map: TeamMapData;
  look: NodeLook;
  hubs: { modem: HubLight; cloud: HubLight };
  counts: { state: PeerState; text: string }[];
  linked: string;
  detail: NodeDetail;
  selected: string;
  onPick: (id: string) => void;
}) {
  const styles = useStyles();
  const sc = useStateColors();
  return (
    <View style={styles.card} testID="rete-collegati">
      <View>
        <Text style={styles.cardTitle}>Chi è collegato</Text>
        <Text style={styles.hint} testID="rete-collegati-conto">{`${linked} colleghi collegati · tocca un punto`}</Text>
      </View>
      <View style={styles.chips}>
        {counts.map((c) => (
          <View key={c.state} style={styles.chip}>
            <View style={[styles.dotSmall, { backgroundColor: sc[c.state] }]} />
            <Text style={styles.chipText}>{c.text}</Text>
          </View>
        ))}
      </View>
      <TeamMap map={map} look={look} hubs={hubs} selected={selected} onPick={onPick} />
      <Text style={styles.hint}>{`Il tuo dispositivo ha la luce azzurra. Rete locale e cloud si accendono quando qualcuno ci passa: verde carico leggero, giallo medio, rosso a lampi corti se la rete è intasata. Nel cerchio la foto del profilo, se c'è, o il simbolo del dispositivo. La linea più spessa è il collegamento Wi-Fi più veloce; sotto il nome c'è il ping. Lento oltre 150 ms sulla rete locale, 800 ms dal cloud, 1.200 ms col ponte; fermo dopo 15 s senza notizie.`}</Text>
      <DetailPanel detail={detail} />
    </View>
  );
}

export function DetailPanel({ detail }: { detail: NodeDetail }) {
  const styles = useStyles();
  return (
    <View style={styles.panel} testID="rete-dettaglio">
      <Text style={styles.panelTitle}>{detail.title}</Text>
      {!!detail.sub && <Text style={styles.hint}>{detail.sub}</Text>}
      {detail.rows.map(([k, v]) => (
        <View key={k} style={styles.kv}>
          <Text style={styles.kvKey}>{k}</Text>
          <Text style={styles.kvValue}>{v}</Text>
        </View>
      ))}
    </View>
  );
}

// ── 3. Proprio ora ──────────────────────────────────────────────────────────────────────────────────────────────────

export function NowCard({ perMin, perSec, netRate, planRate, netHeld }: { perMin: number; perSec: number[]; netRate: number; planRate: number; netHeld: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  const kc = useKindColors();
  const W = 120; const H = 40;
  const top = Math.max(1, ...perSec);
  const pts = perSec.map((v, i) => [(i / Math.max(1, perSec.length - 1)) * W, H - 3 - (v / top) * (H - 8)] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const share = cloudShare(netRate, planRate);
  const C = 2 * Math.PI * 26;
  return (
    <View style={styles.card} testID="rete-ora">
      <View>
        <Text style={styles.cardTitle}>Proprio ora</Text>
        <Text style={styles.hint}>Le modifiche dell'ultimo minuto e il cloud</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.huge} testID="rete-ora-modifiche">{String(perMin)}</Text>
        <Text style={[styles.note, { flex: 1 }]}>{'modifiche\nnell\'ultimo minuto'}</Text>
        <Svg width={W} height={H} accessibilityLabel="Modifiche al secondo nell'ultimo minuto">
          {perSec.length > 1 && <Path d={`${line} L${W} ${H} L0 ${H} Z`} fill={kc.mod + '22'} />}
          {perSec.length > 1 && <Path d={line} fill="none" stroke={kc.mod} strokeWidth={1.8} />}
        </Svg>
      </View>
      <View style={[styles.row, styles.divider]}>
        <View style={{ width: 64, height: 64 }}>
          <Svg width={64} height={64}>
            <Circle cx={32} cy={32} r={26} fill="none" stroke={t.colors.borderLight} strokeWidth={7} />
            <Circle cx={32} cy={32} r={26} fill="none" stroke={netHeld ? (t.colors.warning ?? '#f59e0b') : BLUE} strokeWidth={7} strokeLinecap="round"
              strokeDasharray={`${share * C} ${C}`} transform="rotate(-90 32 32)" />
          </Svg>
          <View style={styles.ringLabel} pointerEvents="none"><Text style={styles.ringText} testID="rete-ora-quota">{String(netRate)}</Text></View>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.noteStrong}>{`pacchetti al secondo: la quota di questo dispositivo sul cloud${netHeld ? ' (adesso al limite)' : ''}`}</Text>
          <Text style={styles.hint}>{`Il cloud regge ${planRate} messaggi al secondo per tutto il team e il margine si divide tra chi lo usa adesso; ogni pacchetto conta due messaggi. Oltre, le modifiche aspettano in coda, non si perdono.`}</Text>
        </View>
      </View>
    </View>
  );
}

// ── 4. Carico della rete (variante 18 «linea e soglia», 5/12 utente) ──────────────────────────────────────────────────

/** Le parole brevi della fascia, come nella tavola. */
const LOAD_WORD: Record<'light' | 'medium' | 'jam', string> = { light: 'leggero', medium: 'medio', jam: 'collo di bottiglia' };
/** Dove sta un valore sull'asse del grafico: fino a 1,5 (150 %), soglie al 30 % e al 100 % come nel motore. */
const LOAD_TOP = 1.5;
const CH = 118; // altezza del disegno: la linea va da 6 a 116 come nella tavola
const loadY = (v: number) => 116 - (Math.min(LOAD_TOP, Math.max(0, v)) / LOAD_TOP) * 110;
/** La curva morbida della tavola: un tratto di Bézier tra ogni coppia di punti. */
function smoothPath(p: [number, number][]): string {
  if (!p.length) return '';
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]; const b = p[i]; const m = ((a[0] + b[0]) / 2).toFixed(1);
    d += ` C${m} ${a[1].toFixed(1)} ${m} ${b[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
  }
  return d;
}

/** Scheda del carico: percentuale grande, barra delle tre fasce, linea dell'ultimo minuto con le soglie tratteggiate.
 *  Si tocca o si trascina il grafico: la pillola dice quanto, in che fascia e quanti secondi fa. Niente altro sotto. */
export function LoadCard({ values, band, wait, colors }: {
  /** un valore al secondo, il più vecchio per primo (null dove non c'è ancora il dato); 1 = 100 % */
  values: (number | null)[];
  band: 'light' | 'medium' | 'jam';
  /** «il più vecchio aspetta 56 ms» o «nessuno in coda» */
  wait: string;
  colors: Record<'light' | 'medium' | 'jam', string>;
}) {
  const t = useTheme();
  const styles = useStyles();
  const [w, setW] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [pillW, setPillW] = useState(0);
  const n = values.length;
  const now = values[n - 1] ?? 0;
  const pct = Math.round(now * 100);
  const xOf = (i: number) => (n > 1 ? (i / (n - 1)) * w : 0);
  const pts = values.flatMap((v, i) => (v === null ? [] : [[xOf(i), loadY(v)] as [number, number]]));
  const y100 = loadY(1); const y30 = loadY(0.3);
  const hand = t.colors.textPrimary;
  const sel = pick !== null && values[pick] !== null && values[pick] !== undefined ? pick : null;
  const sv = sel !== null ? (values[sel] as number) : 0;
  const sBand = sv >= 1 ? 'jam' : sv >= 0.3 ? 'medium' : 'light';
  const ago = sel !== null ? n - 1 - sel : 0;
  const pillText = sel !== null ? `${Math.round(sv * 100)} % · ${LOAD_WORD[sBand]} · ${ago === 0 ? 'adesso' : `${ago} s fa`}` : '';
  const choose = (x: number) => { if (w > 0 && n > 1) setPick(Math.max(0, Math.min(n - 1, Math.round((x / w) * (n - 1))))); };
  return (
    <View style={styles.card} testID="rete-carico">
      <Text style={styles.cardTitle}>Carico della rete</Text>
      <View style={[styles.row, { alignItems: 'baseline', gap: 10 }]}>
        <Text style={[styles.loadBig, { color: colors[band] }]} testID="rete-carico-valore">{`${pct} %`}</Text>
        <Text style={[styles.note, { flex: 1 }]} testID="rete-carico-attesa">{`${LOAD_WORD[band]} · ${wait}`}</Text>
      </View>
      <View style={styles.loadBar}>
        <View style={[styles.loadPart, { width: '20%', backgroundColor: colors.light }]} />
        <View style={[styles.loadPart, { width: '46.7%', backgroundColor: colors.medium }]} />
        <View style={[styles.loadPart, { flex: 1, backgroundColor: colors.jam }]} />
        <View style={[styles.loadHand, { left: `${(Math.min(150, Math.max(0, pct)) / 150) * 100}%`, backgroundColor: hand }]} />
      </View>
      <View style={styles.row}>
        <Text style={[styles.axis, { width: '20%' }]}>leggero</Text>
        <Text style={[styles.axis, { width: '46.7%' }]}>medio</Text>
        <Text style={styles.axis} numberOfLines={1}>collo di bottiglia</Text>
      </View>
      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} style={{ height: CH + 16 }}
        accessible accessibilityRole="adjustable" accessibilityLabel={`Carico dell'ultimo minuto: adesso ${pct} %, ${LOAD_WORD[band]}. Soglie al 30 e al 100 %.`}>
        {w > 0 && (
          <Svg width={w} height={CH}>
            <Rect x={0} y={6} width={w} height={y100 - 6} fill={colors.jam} opacity={0.1} />
            <Rect x={0} y={y100} width={w} height={y30 - y100} fill={colors.medium} opacity={0.09} />
            <Line x1={0} x2={w} y1={y100} y2={y100} stroke={colors.jam} strokeDasharray="3 4" />
            <Line x1={0} x2={w} y1={y30} y2={y30} stroke={colors.medium} strokeDasharray="3 4" />
            {pts.length > 1 && <Path d={smoothPath(pts)} fill="none" stroke={hand} strokeWidth={2.2} strokeLinecap="round" />}
            {sel !== null && (
              <>
                <Line x1={xOf(sel)} x2={xOf(sel)} y1={6} y2={116} stroke={hand} opacity={0.5} />
                <Circle cx={xOf(sel)} cy={loadY(sv)} r={5} fill={hand} stroke={t.colors.background} strokeWidth={2} />
              </>
            )}
          </Svg>
        )}
        <View style={styles.rowBetweenAxis}>
          <Text style={styles.axis}>60 s fa</Text>
          <Text style={styles.axis}>adesso</Text>
        </View>
        {/* il dito: tocco o trascinamento, la scheda non scorre mentre si trascina */}
        <View style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => choose(e.nativeEvent.locationX)} onResponderMove={(e) => choose(e.nativeEvent.locationX)} />
        {sel !== null && (
          <View pointerEvents="none" onLayout={(e) => setPillW(e.nativeEvent.layout.width)}
            style={[styles.loadPill, { left: Math.max(0.36, Math.min(0.64, xOf(sel) / Math.max(1, w))) * w - pillW / 2, backgroundColor: hand }]}>
            <Text style={[styles.loadPillText, { color: t.colors.background }]} testID="rete-carico-pillola">{pillText}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

// ── 5. Prova di velocità ────────────────────────────────────────────────────────────────────────────────────────────

export function SpeedCard({ tiles, last, now, onRun }: { tiles: SpeedTile[]; last: number | null; now: number; onRun: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  const kc = useKindColors();
  const tone = { acc: t.colors.accent ?? '#D4AF37', net: BLUE, peer: kc.foto, off: t.colors.borderLight };
  return (
    <View style={styles.card} testID="rete-velocita">
      <View style={styles.kv}>
        <Text style={styles.cardTitle}>Prova di velocità</Text>
        <Text style={styles.hint}>{last ? `ultima: ${agoText(last, now)}` : 'mai fatta'}</Text>
      </View>
      <View style={styles.tiles}>
        {tiles.map((x) => (
          <View key={x.key} style={styles.tile} testID={`rete-velocita-${x.key}`}>
            <View style={styles.kv}>
              <Text style={styles.hint} numberOfLines={1}>{x.title}</Text>
              <View style={[styles.letter, { backgroundColor: tone[x.tone] }]}><Text style={styles.letterText}>{x.letter}</Text></View>
            </View>
            <Text style={styles.tileValue}>{x.value}<Text style={styles.hint}>{x.unit ? ` ${x.unit}` : ''}</Text></Text>
            <Text style={styles.hint}>{x.sub}</Text>
          </View>
        ))}
      </View>
      <Pressable onPress={onRun} style={styles.runBtn} accessibilityRole="button" testID="rete-apri-velocita">
        <Text style={[styles.runText, { color: (t.colors as { onAccent?: string }).onAccent ?? t.colors.background }]}>Prova adesso</Text>
      </Pressable>
      <Text style={[styles.hint, { textAlign: 'center' }]}>Misura il modem, il cloud e i colleghi collegati; download e upload con un collega alla volta. Se un numero manca, c'è scritto perché.</Text>
    </View>
  );
}

// ── 6. Le corsie, adesso ────────────────────────────────────────────────────────────────────────────────────────────

function Bead({ clk, i, n, width, color, size }: { clk: SharedValue<number>; i: number; n: number; width: number; color: string; size: number }) {
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: (((clk.value + i / n) % 1) * (width + size)) - size }] }));
  return <Animated.View style={[{ position: 'absolute', top: 6, height: 10, width: size, borderRadius: 5, backgroundColor: color }, st]} />;
}

function LaneTrack({ q, color, size, period }: { q: number; color: string; size: number; period: number }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const clk = useSharedValue(0);
  useEffect(() => { clk.value = 0; clk.value = withRepeat(withTiming(1, { duration: period, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false, undefined, ReduceMotion.Never); }, [clk, period]);
  const n = Math.min(6, q);
  return (
    <View style={{ height: 22, borderRadius: 11, backgroundColor: t.colors.borderLight, overflow: 'hidden' }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {w > 0 && Array.from({ length: n }, (_, i) => <Bead key={i} clk={clk} i={i} n={n} width={w} color={color} size={size} />)}
    </View>
  );
}

export function LanesCard({ rows }: { rows: LaneRow[] }) {
  const t = useTheme();
  const styles = useStyles();
  const kc = useKindColors();
  const color: Record<number, string> = { 0: t.colors.textMuted, 2: kc.mod, 3: kc.chat, 4: '#C08457', 5: kc.foto };
  const size: Record<number, number> = { 0: 10, 2: 14, 3: 14, 4: 22, 5: 30 };
  const period: Record<number, number> = { 0: 1200, 2: 1600, 3: 2400, 4: 3400, 5: 4600 };
  const total = rows.reduce((a, r) => a + r.queued, 0);
  return (
    <View style={styles.card} testID="rete-corsie">
      <View style={styles.kv}>
        <Text style={styles.cardTitle}>Le corsie, adesso</Text>
        <Text style={styles.badgeOutline} testID="rete-corsie-totale">{`${total} in coda`}</Text>
      </View>
      {rows.map((r) => (
        <View key={r.lane} style={{ gap: 4 }} testID={`rete-corsia-${r.lane}`}>
          <View style={styles.kv}>
            <Text style={styles.note}>{r.name}</Text>
            <Text style={styles.hint}>
              <Text style={[styles.noteStrong, { color: r.held ? (t.colors.error ?? '#ef4444') : r.queued ? t.colors.textPrimary : t.colors.textMuted }]}>{r.word}</Text>
              {` · attesa ${r.wait}`}
            </Text>
          </View>
          <Text style={styles.hint}>{r.rule}</Text>
          <LaneTrack q={r.queued} color={color[r.lane]} size={size[r.lane]} period={period[r.lane]} />
        </View>
      ))}
      <Text style={styles.hint}>Ogni trattino è una busta in coda su quella corsia. Passa prima la corsia più in alto. L'attesa è il valore di mezzo delle buste mandate da qui negli ultimi 10 minuti; «—» se non ne è passata nessuna.</Text>
    </View>
  );
}

// ── 7. Come viaggia ogni dato ───────────────────────────────────────────────────────────────────────────────────────

export function MovesCard({ rows }: { rows: MoveRow[] }) {
  const t = useTheme();
  const styles = useStyles();
  const kc = useKindColors();
  const [open, setOpen] = useState<string | null>(null);
  const scale = moveScale(rows);
  const SC = [t.colors.textMuted, kc.mod, t.colors.warning ?? '#f59e0b', kc.foto, t.colors.success ?? '#10b981', kc.video];
  const stageColor = (q: number, via: 'lan' | 'net') => (q === 1 && via === 'net' ? BLUE : SC[q]);
  const pct = (v: number) => `${Math.min(100, (v / scale) * 100)}%` as const;
  return (
    <View style={styles.card} testID="rete-viaggio">
      <View>
        <Text style={styles.cardTitle}>Come viaggia ogni dato</Text>
        <Text style={styles.hint}>Le ultime modifiche arrivate qui, tappa per tappa</Text>
      </View>
      <View style={styles.chips}>
        {STAGE_SHORT.map((n, q) => (
          <View key={n} style={styles.row}><View style={[styles.dotSquare, { backgroundColor: SC[q] }]} /><Text style={styles.hint}>{n}</Text></View>
        ))}
      </View>
      <View style={[styles.kv, styles.scaleRow]}>
        {[0, 1, 2, 3, 4].map((i) => <Text key={i} style={styles.axis}>{i === 4 ? `${(scale * i) / 4} ms` : String((scale * i) / 4)}</Text>)}
      </View>
      {rows.length === 0 && <Text style={styles.note}>Nessuna modifica arrivata qui da quando l'app è aperta. Quando un collega cambia un prodotto, la vedi qui con i suoi tempi.</Text>}
      {rows.map((m) => {
        const isOpen = open === m.key;
        return (
          <Pressable key={m.key} onPress={() => setOpen(isOpen ? null : m.key)} style={{ gap: 6, paddingVertical: 4 }}
            accessibilityRole="button" accessibilityState={{ expanded: isOpen }} testID={`rete-modifica-${m.key}`}>
            <View style={styles.row}>
              <Text style={[styles.noteStrong, { flex: 1 }]} numberOfLines={1}>{m.title}</Text>
              <Text style={[styles.hint, { color: m.via === 'net' ? BLUE : t.colors.textSecondary }]}>{m.road}</Text>
              <Text style={[styles.noteStrong, { color: m.fast ? (t.colors.success ?? '#10b981') : (t.colors.warning ?? '#f59e0b') }]}>{m.totalText}</Text>
            </View>
            <View style={styles.stageTrack}>
              {m.stages.map((s, q) => s.ms !== null && (
                <View key={q} style={{ position: 'absolute', top: 0, height: 14, left: pct(s.from), width: `${Math.max(1.5, Math.min(100, (s.ms / scale) * 100))}%`, backgroundColor: stageColor(q, m.via), borderRadius: 3 }} />
              ))}
            </View>
            {isOpen && (
              <View style={styles.panel}>
                {m.stages.map((s, q) => (
                  <View key={q} style={styles.row}>
                    <View style={[styles.dotSquare, { backgroundColor: stageColor(q, m.via) }]} />
                    <Text style={[styles.hint, { flex: 1, color: t.colors.textSecondary }]}>{STAGE_NAMES[q]}</Text>
                    <Text style={styles.hint}>{`da ${Math.round(s.from)} ms`}</Text>
                    <Text style={[styles.noteStrong, { width: 64, textAlign: 'right' }]}>{s.text}</Text>
                  </View>
                ))}
                <Text style={styles.hint}>{m.note}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
      <Text style={styles.hint}>Il viaggio è metà del ping con quel collega: una stima. Per le modifiche mandate da qui e per la chat i tempi del collega non arrivano: chi riceve non li rimanda.</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  loadBig: { fontSize: 40, lineHeight: 46, fontWeight: t.weights.strong, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  loadBar: { position: 'relative', flexDirection: 'row', gap: 3, height: 10, marginVertical: 8 },
  loadPart: { height: 10, borderRadius: 5, opacity: 0.75 },
  loadHand: { position: 'absolute', top: -6, width: 4, height: 22, marginLeft: -2, borderRadius: 2 },
  loadPill: { position: 'absolute', top: -4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  loadPillText: { fontSize: 12, lineHeight: 16, fontWeight: t.weights.strong },
  rowBetweenAxis: { flexDirection: 'row', justifyContent: 'space-between' },
  card: { ...cardSurface(t), padding: 16, gap: 12 },
  cardTitle: { fontSize: 17, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  note: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary, flexShrink: 1 },
  noteStrong: { fontSize: 14, lineHeight: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary, fontVariant: ['tabular-nums'] },
  hint: { fontSize: 12, lineHeight: 16, color: t.colors.textMuted, flexShrink: 1 },
  axis: { fontSize: 11, lineHeight: 16, color: t.colors.textMuted, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kv: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  kvKey: { fontSize: 13, lineHeight: 18, color: t.colors.textSecondary, flexShrink: 0 },
  kvValue: { fontSize: 13, lineHeight: 18, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1, textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, columnGap: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, minHeight: 28, borderRadius: 999, backgroundColor: t.colors.borderLight },
  chipText: { fontSize: 12, color: t.colors.textPrimary },
  dotSmall: { width: 8, height: 8, borderRadius: 4 },
  dotSquare: { width: 9, height: 9, borderRadius: 2 },
  mapTag: { position: 'absolute', fontSize: 10, lineHeight: 12 },
  node: { position: 'absolute', alignItems: 'center' },
  nodeName: { fontSize: 10, lineHeight: 13, color: t.colors.textSecondary, marginTop: 2 },
  nodeValue: { fontSize: 10, lineHeight: 13, fontWeight: t.weights.strong, fontVariant: ['tabular-nums'] },
  panel: { gap: 6, padding: 12, borderRadius: 14, backgroundColor: t.colors.borderLight },
  panelTitle: { fontSize: 15, lineHeight: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  huge: { fontSize: 48, lineHeight: 54, fontWeight: t.weights.strong, color: t.colors.textPrimary, fontVariant: ['tabular-nums'] },
  divider: { paddingTop: 10, borderTopWidth: 1, borderTopColor: t.colors.borderLight, gap: 14 },
  ringLabel: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ringText: { fontSize: 14, fontWeight: t.weights.strong, color: t.colors.textPrimary, fontVariant: ['tabular-nums'] },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '47%', flexGrow: 1, minWidth: 0, padding: 12, gap: 4, borderRadius: 16, backgroundColor: t.colors.borderLight },
  tileValue: { fontSize: 22, lineHeight: 28, fontWeight: t.weights.strong, color: t.colors.textPrimary, fontVariant: ['tabular-nums'] },
  letter: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  letterText: { fontSize: 11, fontWeight: t.weights.strong, color: '#0A0A0A' },
  runBtn: { minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.accent ?? t.colors.textPrimary },
  runText: { fontSize: 15, fontWeight: t.weights.strong },
  badgeOutline: { fontSize: 12, fontWeight: t.weights.strong, color: t.colors.textSecondary, borderWidth: 1, borderColor: t.colors.borderLight, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  scaleRow: { paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: t.colors.borderLight },
  stageTrack: { position: 'relative', height: 14, borderRadius: 4, backgroundColor: t.colors.borderLight, overflow: 'hidden' },
}));
