// Picchi della rete per ora o per giorno (4/12/2026), per la schermata «Rete del team». Victory Native XL, barre su
// Skia: ogni barra è il carico più alto di quell'ora (Giorno) o di quel giorno (Settimana, Mese), colorata con le
// stesse fasce del grafico dal vivo (verde, ambra, rosso sopra la linea rossa). Le barre crescono con un'animazione
// quando si cambia periodo. Un tocco (o tieni premuto e scorri) sceglie una barra: la colonna si accende e la
// schermata mostra sotto quando è stato il picco e perché. I nomi delle fasce e le ore sono testo React Native.
import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { DashPathEffect, LinearGradient, Line as SkLine, Rect, vec } from '@shopify/react-native-skia';
import { runOnJS, useAnimatedReaction } from 'react-native-reanimated';
import { Bar, CartesianChart, useChartPressState, type ChartBounds } from 'victory-native';
import { Text } from '../../../components/ui/Text';
import { NET_BAND_NAMES, NET_MEDIUM, NET_TOP } from '../../../utils/sync/metrics';

export interface PeakChartProps {
  bars: { x: number; peak: number }[];
  height: number;
  colors: { light: string; medium: string; jam: string; text: string; labelBg: string; empty: string };
  /** scritte sotto le barre, nella posizione (0-1) dove vanno */
  ticks: { at: number; text: string }[];
  label: string;
  selected?: number | null;
  onSelect?: (index: number) => void;
}

const PAD = { top: 6, bottom: 4, left: 2, right: 2 };

export default function PeakChart({ bars, height, colors, ticks, label, selected, onSelect }: PeakChartProps) {
  const { state: press } = useChartPressState({ x: 0, y: { peak: 0 } });
  const pick = useRef(onSelect);
  pick.current = onSelect;
  const choose = (i: number) => { if (i >= 0 && i < bars.length) pick.current?.(i); };
  useAnimatedReaction(
    () => (press.isActive.value ? press.matchedIndex.value : -1),
    (i, prev) => { if (i >= 0 && i !== prev) runOnJS(choose)(i); },
  );
  const [bounds, setBounds] = useState<ChartBounds | null>(null);
  // larghezza misurata qui: sul web la misura della libreria arriva a volte a 0 e non si ripete
  const [width, setWidth] = useState(0);
  const pJam = (NET_TOP - 1) / NET_TOP;
  const pMed = (NET_TOP - NET_MEDIUM) / NET_TOP;
  const gradient = [colors.jam, colors.jam, colors.medium, colors.medium, colors.light, colors.light];
  const stops = [0, pJam, pJam, pMed, pMed, 1];
  const data = bars.map((b) => ({ x: b.x, peak: Math.min(NET_TOP, b.peak) }));
  const yOf = (v: number) => (bounds ? bounds.top + (1 - v / NET_TOP) * (bounds.bottom - bounds.top) : 0);
  const w = bounds ? bounds.right - bounds.left : 0;
  // tocco semplice: la barra sotto il dito (gesto della stessa libreria dei gesti, così sul web non lo blocca)
  const tapAt = useRef((_x: number) => {});
  tapAt.current = (x) => { if (bounds) choose(Math.floor(((x - bounds.left - 8) / Math.max(1, w - 16)) * bars.length)); };
  const tap = useMemo(() => Gesture.Race(Gesture.Tap().runOnJS(true).onEnd((e) => tapAt.current(e.x))), []);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={{ height }} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        {width > 0 && <CartesianChart
          explicitSize={{ width, height }}
          data={data}
          xKey="x"
          yKeys={['peak']}
          padding={PAD}
          domain={{ y: [0, NET_TOP] }}
          domainPadding={{ left: 8, right: 8 }}
          onChartBoundsChange={setBounds}
          xAxis={{ lineWidth: 0, tickCount: 0 }}
          yAxis={[{ lineWidth: 0, tickCount: 0 }]}
          frame={{ lineWidth: 0 }}
          chartPressState={onSelect ? press : undefined}
          customGestures={onSelect ? tap : undefined}
          chartPressConfig={{ pan: { activateAfterLongPress: 120 } }}
          gestureHandlerConfig={{ enableContextMenu: false, userSelect: 'none' }}
        >
          {({ points, chartBounds, yScale }) => {
            const cw = chartBounds.right - chartBounds.left;
            const col = (cw - 16) / Math.max(1, bars.length);
            const sel = selected !== null && selected !== undefined ? points.peak[selected] : undefined;
            return (
              <>
                {sel && <Rect x={sel.x - col / 2} y={chartBounds.top} width={col} height={chartBounds.bottom - chartBounds.top} color={colors.text} opacity={0.16} />}
                <Rect x={chartBounds.left} y={yScale(NET_TOP)} width={cw} height={yScale(1) - yScale(NET_TOP)} color={colors.jam} opacity={0.07} />
                <SkLine p1={vec(chartBounds.left, yScale(NET_MEDIUM))} p2={vec(chartBounds.right, yScale(NET_MEDIUM))} color={colors.medium} strokeWidth={1} opacity={0.7}>
                  <DashPathEffect intervals={[4, 4]} />
                </SkLine>
                <Bar points={points.peak} chartBounds={chartBounds} barCount={bars.length} innerPadding={0.3}
                  roundedCorners={{ topLeft: 3, topRight: 3 }} animate={{ type: 'spring' }}>
                  <LinearGradient start={vec(0, yScale(NET_TOP))} end={vec(0, yScale(0))} colors={gradient} positions={stops} />
                </Bar>
                <SkLine p1={vec(chartBounds.left, yScale(1))} p2={vec(chartBounds.right, yScale(1))} color={colors.jam} strokeWidth={2} />
                <SkLine p1={vec(chartBounds.left, yScale(0))} p2={vec(chartBounds.right, yScale(0))} color={colors.empty} strokeWidth={1} />
              </>
            );
          }}
        </CartesianChart>}
        {bounds && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Text style={[styles.tag, { left: 6, top: yOf(NET_TOP) + 2, color: colors.jam, backgroundColor: colors.labelBg }]} numberOfLines={1}>{NET_BAND_NAMES.jam}</Text>
            <Text style={[styles.tag, { left: 6, top: yOf(1) + 3, color: colors.text, backgroundColor: colors.labelBg }]} numberOfLines={1}>{NET_BAND_NAMES.medium}</Text>
          </View>
        )}
      </View>
      <View style={styles.ticks}>
        {bounds && ticks.map((t) => (
          <Text key={`${t.at}-${t.text}`} numberOfLines={1}
            style={[styles.tick, { left: bounds.left + 8 + t.at * (w - 16) - 30, color: colors.text }]}>{t.text}</Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { position: 'absolute', paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden', fontSize: 11.5, lineHeight: 16, fontWeight: '600' },
  ticks: { height: 18 },
  tick: { position: 'absolute', width: 60, textAlign: 'center', fontSize: 11, lineHeight: 16 },
});
