// Se Skia non si carica nel browser, al posto del grafico resta una frase: il resto della schermata non dipende da lui.
import React from 'react';
import { View } from 'react-native';
import { Text } from '../../../components/ui/Text';

export class SkiaGuard extends React.Component<{ height: number; children: React.ReactNode }, { failed: boolean }> {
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
