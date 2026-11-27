// Controllo a due o tre voci (UX0: «Campi | Modulo» in Impostazioni › Campi, «Piccolo · Medio · Intero» nel Modulo).
// Le voci si dividono la larghezza; quella scelta ha il fondo delle pillole scelte e la spunta per chi legge lo schermo
// (`accessibilityState.selected`). Solo ruoli del tema.
import React from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { GradientFill } from './GradientFill';
import { Text } from './Text';
import { makeStyles, useTheme } from '../../contexts/ThemeContext';

export function Segmented<K extends string>({ items, value, onChange, label, style, small }: {
  items: readonly { id: K; label: string }[]; value: K; onChange: (id: K) => void; label?: string;
  style?: StyleProp<ViewStyle>; small?: boolean;
}) {
  const styles = useStyles();
  const t = useTheme();
  return (
    <View style={[styles.box, small && styles.boxSmall, style]} accessibilityRole="tablist" accessibilityLabel={label}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <Pressable
            key={it.id}
            style={[styles.item, on && styles.itemOn]}
            onPress={() => onChange(it.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            aria-selected={on}
          >
            {on && <GradientFill gradient={t.gradients.chipActive} style={{ borderRadius: t.radius.chip }} />}
            <Text style={[styles.text, small && styles.textSmall, on && styles.textOn]} numberOfLines={1}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  box: {
    flexDirection: 'row',
    padding: 3,
    gap: 3,
    borderRadius: t.radius.chip,
    backgroundColor: t.colors.chip,
    borderWidth: 1,
    borderColor: t.colors.chipBorder,
  },
  boxSmall: { padding: 2 },
  item: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.chip, overflow: 'hidden', paddingHorizontal: 6 },
  itemOn: { backgroundColor: t.colors.chipActive },
  text: { fontSize: 15, fontWeight: '500', color: t.colors.chipText },
  textSmall: { fontSize: 13 },
  textOn: { fontWeight: '600', color: t.colors.chipActiveText },
}));
