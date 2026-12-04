// Sul web Skia (CanvasKit) va caricato prima di aprire i grafici: `WithSkiaWeb` lo carica una volta sola, poi apre il
// grafico. Il file `canvaskit.wasm` sta in `public/` (lo copia `npm run web` con `setup-skia-web`). Se non si carica,
// al posto del grafico resta una frase (`SkiaGuard`).
import React from 'react';
import { View } from 'react-native';
import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import type { NetLoadChartProps } from './NetLoadChart';
import type { PeakChartProps } from './PeakChart';
import { SkiaGuard } from './skiaGuard';

export type { LoadKey, LoadPoint, NetLoadChartProps } from './NetLoadChart';
export type { PeakChartProps } from './PeakChart';

const opts = { locateFile: (file: string) => `/${file}` };

export function NetLoadChartHost(props: NetLoadChartProps) {
  return (
    <SkiaGuard height={props.height}>
      <WithSkiaWeb<NetLoadChartProps> opts={opts} getComponent={() => import('./NetLoadChart')}
        fallback={<View style={{ height: props.height }} />} componentProps={props} />
    </SkiaGuard>
  );
}

export function PeakChartHost(props: PeakChartProps) {
  return (
    <SkiaGuard height={props.height}>
      <WithSkiaWeb<PeakChartProps> opts={opts} getComponent={() => import('./PeakChart')}
        fallback={<View style={{ height: props.height }} />} componentProps={props} />
    </SkiaGuard>
  );
}
