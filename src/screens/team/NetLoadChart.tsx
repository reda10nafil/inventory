// Grafico del carico della rete dal vivo (4/12/2026), per la schermata «Rete del team».
// Libreria: Victory Native XL (`victory-native` 41.26, su Skia e Reanimated, già nell'app). Il grafico disegna:
// - tre fasce ferme sullo sfondo (traffico leggero, medio, collo di bottiglia) e la linea rossa del freno delle foto;
// - la linea del carico, colorata dalla fascia in cui si trova (verde, ambra, rosso), con l'area sotto sfumata;
// - lo scorrimento a 60 fps: i dati arrivano una volta al secondo e tutta la linea scivola di un passo a sinistra in
//   un secondo esatto (valore condiviso di Reanimated), così il punto nuovo entra da destra; l'ultimo punto pulsa.
// Si tocca: un tocco o un trascinamento (tieni premuto e scorri) sceglie un momento; compare un mirino e la
// schermata mostra sotto il perché di quel momento. Mentre un momento è scelto il grafico si ferma.
// I nomi delle fasce sono testo React Native sopra il grafico (Skia sul web non ha caratteri di sistema).
// Sul web Skia va caricato prima di questo file: lo fa `NetLoadChartHost.web.tsx`.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { Circle, DashPathEffect, Group, LinearGradient, Line as SkLine, Rect, rect, vec } from '@shopify/react-native-skia';
import { Easing, runOnJS, useAnimatedReaction, useDerivedValue, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Area, CartesianChart, Line, useChartPressState, type ChartBounds } from 'victory-native';
import { Text } from '../../../components/ui/Text';
import { NET_BAND_NAMES, NET_MEDIUM, NET_TOP } from '../../../utils/sync/metrics';

export type LoadKey = 'total' | 'l0' | 'l1' | 'l2' | 'l3' | 'l4' | 'l5';
export type LoadPoint = { x: number } & Record<LoadKey, number | null>;

export interface NetLoadChartProps {
  points: LoadPoint[];
  yKey: LoadKey;
  /** cresce di uno a ogni campione nuovo: fa partire lo scorrimento */
  tick: number;
  height: number;
  colors: { light: string; medium: string; jam: string; text: string; grid: string; labelBg: string };
  /** piccolo, per una corsia: niente nomi delle fasce */
  compact?: boolean;
  /** per i lettori di schermo */
  label: string;
  /** il punto scelto (indice di `points`) e chi lo vuole sapere */
  selected?: number | null;
  onSelect?: (index: number) => void;
}

const PAD = { top: 6, bottom: 6, left: 0, right: 0 };

export default function NetLoadChart({ points, yKey, tick, height, colors, compact, label, selected, onSelect }: NetLoadChartProps) {
  const [bounds, setBounds] = useState<ChartBounds | null>(null);
  // larghezza misurata qui: sul web la misura della libreria arriva a volte a 0 e non si ripete
  const [width, setWidth] = useState(0);
  const shift = useSharedValue(0);
  const slot = bounds ? (bounds.right - bounds.left) / Math.max(1, points.length - 2) : 0;
  const frozen = selected !== null && selected !== undefined;

  // campione nuovo: la linea riparte spostata di un passo a destra e scivola al suo posto in un secondo
  useEffect(() => {
    if (!slot || frozen) { shift.value = 0; return; }
    shift.value = slot;
    shift.value = withTiming(0, { duration: 1000, easing: Easing.linear });
  }, [tick, slot, shift, frozen]);

  // l'ultimo punto pulsa: è il «adesso»
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false);
  }, [pulse]);
  const ringR = useDerivedValue(() => 5 + pulse.value * 10);
  const ringO = useDerivedValue(() => 0.45 * (1 - pulse.value));

  const transform = useDerivedValue(() => [{ translateX: shift.value }]);
  const last = points[points.length - 1]?.[yKey] ?? null;

  // trascinamento della libreria: sceglie il punto più vicino al dito
  const { state: press } = useChartPressState({ x: 0, y: { [yKey]: 0 } as Record<LoadKey, number> });
  const pick = useRef(onSelect);
  pick.current = onSelect;
  const choose = (i: number) => { if (i >= 0 && i < points.length && points[i]?.[yKey] !== null) pick.current?.(i); };
  useAnimatedReaction(
    () => (press.isActive.value ? press.matchedIndex.value : -1),
    (i, prev) => { if (i >= 0 && i !== prev) runOnJS(choose)(i); },
  );
  // tocco semplice: il punto sotto il dito (gesto della stessa libreria dei gesti, così sul web non lo blocca)
  const tapAt = useRef((_x: number) => {});
  tapAt.current = (x: number) => {
    if (!bounds || !onSelect) return;
    const n = points.length;
    const xv = -(n - 2) + ((x - bounds.left) / (bounds.right - bounds.left)) * (n - 2);
    choose(Math.round(xv) + (n - 1));
  };
  const tap = useMemo(() => Gesture.Race(Gesture.Tap().runOnJS(true).onEnd((e) => tapAt.current(e.x))), []);

  // fasce in frazioni dell'altezza (dall'alto): rosso da NET_TOP a 1, ambra da 1 a NET_MEDIUM, verde sotto
  const pJam = (NET_TOP - 1) / NET_TOP;
  const pMed = (NET_TOP - NET_MEDIUM) / NET_TOP;
  const bandColors = useMemo(() => [colors.jam, colors.jam, colors.medium, colors.medium, colors.light, colors.light], [colors]);
  const bandStops = [0, pJam, pJam, pMed, pMed, 1];
  const colorOf = (v: number) => (v >= 1 ? colors.jam : v >= NET_MEDIUM ? colors.medium : colors.light);

  const yOf = (v: number) => (bounds ? bounds.top + (1 - v / NET_TOP) * (bounds.bottom - bounds.top) : 0);

  return (
    <View style={{ height }} accessible accessibilityRole={onSelect ? 'adjustable' : 'image'} accessibilityLabel={label}
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
      {width > 0 && <CartesianChart
        explicitSize={{ width, height }}
        data={points}
        xKey="x"
        yKeys={[yKey]}
        padding={PAD}
        domain={{ x: [-(points.length - 2), 0], y: [0, NET_TOP] }}
        onChartBoundsChange={setBounds}
        xAxis={{ lineWidth: 0, tickCount: 0 }}
        yAxis={[{ lineWidth: 0, tickCount: 0 }]}
        frame={{ lineWidth: 0 }}
        chartPressState={onSelect ? press : undefined}
        customGestures={onSelect ? tap : undefined}
        chartPressConfig={{ pan: { activateAfterLongPress: 120 } }}
        gestureHandlerConfig={{ enableContextMenu: false, userSelect: 'none' }}
      >
        {({ points: pts, chartBounds, yScale }) => {
          const w = chartBounds.right - chartBounds.left;
          const y1 = yScale(1);
          const yMed = yScale(NET_MEDIUM);
          const yTop = yScale(NET_TOP);
          const y0 = yScale(0);
          const p = pts[yKey];
          const tail = p[p.length - 1];
          const sel = frozen ? p[selected as number] : undefined;
          const selV = frozen ? points[selected as number]?.[yKey] ?? 0 : 0;
          return (
            <>
              {/* fasce */}
              <Rect x={chartBounds.left} y={yTop} width={w} height={y1 - yTop} color={colors.jam} opacity={0.09} />
              <Rect x={chartBounds.left} y={y1} width={w} height={yMed - y1} color={colors.medium} opacity={0.06} />
              <Rect x={chartBounds.left} y={yMed} width={w} height={y0 - yMed} color={colors.light} opacity={0.06} />
              <SkLine p1={vec(chartBounds.left, yMed)} p2={vec(chartBounds.right, yMed)} color={colors.medium} strokeWidth={1} opacity={0.7}>
                <DashPathEffect intervals={[4, 4]} />
              </SkLine>
              <SkLine p1={vec(chartBounds.left, y1)} p2={vec(chartBounds.right, y1)} color={colors.jam} strokeWidth={compact ? 1.5 : 2} />
              {/* linea che scorre, tagliata ai bordi del grafico */}
              <Group clip={rect(chartBounds.left, 0, w, y0 + 2)}>
                <Group transform={transform}>
                  <Area points={p} y0={y0} curveType="monotoneX" opacity={0.16}>
                    <LinearGradient start={vec(0, yTop)} end={vec(0, y0)} colors={bandColors} positions={bandStops} />
                  </Area>
                  <Line points={p} curveType="monotoneX" strokeWidth={compact ? 2 : 3} strokeCap="round" strokeJoin="round">
                    <LinearGradient start={vec(0, yTop)} end={vec(0, y0)} colors={bandColors} positions={bandStops} />
                  </Line>
                  {tail && typeof tail.y === 'number' && !frozen && (
                    <>
                      {!compact && <Circle cx={tail.x} cy={tail.y} r={ringR} color={colorOf(last ?? 0)} opacity={ringO} />}
                      <Circle cx={tail.x} cy={tail.y} r={compact ? 3 : 5} color={colorOf(last ?? 0)} />
                    </>
                  )}
                </Group>
              </Group>
              {/* mirino sul momento scelto */}
              {sel && typeof sel.y === 'number' && (
                <>
                  <SkLine p1={vec(sel.x, chartBounds.top)} p2={vec(sel.x, y0)} color={colors.text} strokeWidth={1} opacity={0.8} />
                  <Circle cx={sel.x} cy={sel.y} r={compact ? 5 : 8} color={colorOf(selV)} opacity={0.3} />
                  <Circle cx={sel.x} cy={sel.y} r={compact ? 3 : 4.5} color={colorOf(selV)} />
                </>
              )}
            </>
          );
        }}
      </CartesianChart>}
      {!compact && bounds && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <BandLabel top={yOf(NET_TOP) + 4} text={NET_BAND_NAMES.jam} color={colors.jam} bg={colors.labelBg} />
          <BandLabel top={yOf(1) + 4} text={NET_BAND_NAMES.medium} color={colors.text} bg={colors.labelBg} />
          <BandLabel top={yOf(NET_MEDIUM) + 4} text={NET_BAND_NAMES.light} color={colors.text} bg={colors.labelBg} />
          <Text style={[styles.tag, styles.redTag, { top: yOf(1) - 20, color: colors.jam, backgroundColor: colors.labelBg }]} numberOfLines={1}>sopra: le foto aspettano</Text>
        </View>
      )}
    </View>
  );
}

function BandLabel({ top, text, color, bg }: { top: number; text: string; color: string; bg: string }) {
  return <Text style={[styles.tag, styles.band, { top, color, backgroundColor: bg }]} numberOfLines={1}>{text}</Text>;
}

const styles = StyleSheet.create({
  tag: { position: 'absolute', paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden' },
  band: { left: 6, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  redTag: { right: 6, fontSize: 11, lineHeight: 17, fontWeight: '600' },
});
