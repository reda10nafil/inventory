// Sul web Skia (CanvasKit) va caricato prima di aprire il grafico: `WithSkiaWeb` lo carica una volta sola, poi apre
// `NetLoadChart`. Il file `canvaskit.wasm` sta in `public/` (lo copia `npm run web` con `setup-skia-web`). Se non si
// carica, al posto del grafico resta la frase: i numeri e le parole della schermata non dipendono da Skia.
import React from 'react';
import { View } from 'react-native';
import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { Text } from '../../../components/ui/Text';
import type { NetLoadChartProps } from './NetLoadChart';

export type { LoadKey, LoadPoint, NetLoadChartProps } from './NetLoadChart';

class Guard extends React.Component<{ height: number; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={{ height: this.props.height, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 12, opacity: 0.7 }}>Il grafico non si è caricato in questo browser.</Text>
      </View>
    );
  }
}

export function NetLoadChartHost(props: NetLoadChartProps) {
  return (
    <Guard height={props.height}>
      <WithSkiaWeb<NetLoadChartProps>
        opts={{ locateFile: (file: string) => `/${file}` }}
        getComponent={() => import('./NetLoadChart')}
        fallback={<View style={{ height: props.height }} />}
        componentProps={props}
      />
    </Guard>
  );
}
