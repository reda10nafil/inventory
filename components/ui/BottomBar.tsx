// Barra in basso fissa (R11 di UX0; ticket 34, fatta con MOD1 perché la usa la scheda Modulo): uno o due pulsanti a tutta
// larghezza sopra l'area sicura, con il filetto in alto e il fondo dello stile. Sopra i pulsanti, facoltativa, una riga
// (`note`: «Manca: Posizione», «Modifiche non salvate»). Solo ruoli del tema.
import React from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from './AppIcon';
import { GradientFill } from './GradientFill';
import { Text } from './Text';
import { makeStyles, useTheme } from '../../contexts/ThemeContext';

export function BottomBar({ children, note, style }: { children: React.ReactNode; note?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: 12 + insets.bottom }, style]}>
      {note ? <Text style={styles.note} numberOfLines={2}>{note}</Text> : null}
      <View style={styles.row}>{children}</View>
    </View>
  );
}

/** Pulsante della barra: `primary` col fondo del pulsante, altrimenti contornato. Spento: grigio, non si tocca. */
export function BarButton({ label, onPress, primary, disabled, icon, flex = 1 }: {
  label: string; onPress: () => void; primary?: boolean; disabled?: boolean; icon?: string; flex?: number;
}) {
  const styles = useStyles();
  const t = useTheme();
  const on = primary && !disabled;
  return (
    <Pressable
      style={[styles.button, primary ? styles.primary : styles.secondary, disabled && styles.disabled, { flex }]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
    >
      {on && <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />}
      {icon ? <AppIcon name={icon} size={20} color={on ? t.colors.onButton : t.colors.textSecondary} /> : null}
      <Text style={[styles.label, on ? styles.labelPrimary : styles.labelSecondary]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  bar: {
    paddingHorizontal: t.spacing.screenPadding,
    paddingTop: 12,
    gap: 8,
    backgroundColor: t.colors.background,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
  },
  note: { fontSize: 13, lineHeight: 18, color: t.colors.textSecondary, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 12 },
  button: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: t.radius.button,
    overflow: 'hidden',
  },
  primary: { backgroundColor: t.colors.button, ...t.shadows.button },
  secondary: { borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface },
  disabled: { backgroundColor: t.colors.border, opacity: 0.7, shadowOpacity: 0, elevation: 0 },
  label: { fontSize: 16, fontWeight: '600' },
  labelPrimary: { color: t.colors.onButton },
  labelSecondary: { color: t.colors.textPrimary },
}));
