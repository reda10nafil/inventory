// Sul web Skia (CanvasKit) va caricato prima di aprire la schermata «Come viaggia»: la schermata intera aspetta Skia.
import React from 'react';
import { View } from 'react-native';
import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { SkiaGuard } from './skiaGuard';

const opts = { locateFile: (file: string) => `/${file}` };

export function TravelScreenHost() {
  return (
    <SkiaGuard height={400}>
      <WithSkiaWeb opts={opts} getComponent={() => import('./TravelScreen')} fallback={<View style={{ flex: 1 }} />} />
    </SkiaGuard>
  );
}
