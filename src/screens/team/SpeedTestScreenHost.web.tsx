// Sul web Skia (CanvasKit) va caricato prima di aprire la prova di velocità: la schermata intera aspetta Skia.
import React from 'react';
import { View } from 'react-native';
import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { SkiaGuard } from './skiaGuard';

const opts = { locateFile: (file: string) => `/${file}` };

export function SpeedTestScreenHost() {
  return (
    <SkiaGuard height={400}>
      <WithSkiaWeb opts={opts} getComponent={() => import('./SpeedTestScreen')} fallback={<View style={{ flex: 1 }} />} />
    </SkiaGuard>
  );
}
