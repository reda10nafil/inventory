// Sul web Skia (CanvasKit) va caricato prima di aprire i grafici del traffico: come `NetLoadChartHost.web.tsx`.
import React from 'react';
import { View } from 'react-native';
import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import type { ComponentProps } from 'react';
import type { FlowChartProps, LayersChartProps, SparkBars, TransferRing } from './NetTrafficCharts';
import { SkiaGuard } from './skiaGuard';

export type { FlowChartProps, LayerKey, LayersChartProps, VolumeColors } from './NetTrafficCharts';

const opts = { locateFile: (file: string) => `/${file}` };
type SparkProps = ComponentProps<typeof SparkBars>;
type RingProps = ComponentProps<typeof TransferRing>;

export function FlowChartHost(props: FlowChartProps) {
  return (
    <SkiaGuard height={props.height}>
      <WithSkiaWeb<FlowChartProps> opts={opts} getComponent={() => import('./NetTrafficCharts')}
        fallback={<View style={{ height: props.height }} />} componentProps={props} />
    </SkiaGuard>
  );
}

export function LayersChartHost(props: LayersChartProps) {
  return (
    <SkiaGuard height={props.height}>
      <WithSkiaWeb<LayersChartProps> opts={opts} getComponent={() => import('./NetTrafficCharts').then((m) => ({ default: m.LayersChart }))}
        fallback={<View style={{ height: props.height + 18 }} />} componentProps={props} />
    </SkiaGuard>
  );
}

export function SparkBarsHost(props: SparkProps) {
  const h = props.height ?? 56;
  return (
    <SkiaGuard height={h}>
      <WithSkiaWeb<SparkProps> opts={opts} getComponent={() => import('./NetTrafficCharts').then((m) => ({ default: m.SparkBars }))}
        fallback={<View style={{ height: h }} />} componentProps={props} />
    </SkiaGuard>
  );
}

export function TransferRingHost(props: RingProps) {
  const s = props.size ?? 92;
  return (
    <SkiaGuard height={s}>
      <WithSkiaWeb<RingProps> opts={opts} getComponent={() => import('./NetTrafficCharts').then((m) => ({ default: m.TransferRing }))}
        fallback={<View style={{ width: s, height: s }} />} componentProps={props} />
    </SkiaGuard>
  );
}
