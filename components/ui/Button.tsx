// Pulsante comune dell'app (ticket 34): stesse misure e stessi ruoli del tema ovunque, al posto dei `Pressable`
// disegnati a mano schermata per schermata.
// - `primary`: fondo e sfumatura del pulsante del tema; `secondary`: fondo e bordo del pulsante secondario;
//   `destructive`: fondo pieno `error` con il testo che si legge in ogni stile (scuro sugli stili scuri, dove il rosso
//   è chiaro; bianco sugli stili chiari); `ghost`: solo testo d'accento.
// - Premuto si stringe con una molla di `pressto` (MIT, Reanimated sul thread dell'interfaccia); con `onPress` che
//   torna una promessa gira finché finisce e non si ripreme. Dentro un `Modal` di Android serve un
//   `GestureHandlerRootView` intorno al contenuto (c'è in `Sheet` e nella finestra degli avvisi).
// - Vibrazione breve al tocco sul telefono (`haptic`), spenta con `haptic={false}`.
import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { PressableScale } from 'pressto';
import type { StyleProp, ViewStyle } from 'react-native';
import { AppIcon } from './AppIcon';
import { GradientFill } from './GradientFill';
import { Text } from './Text';
import { haptic as vibrate } from './haptics';
import { makeStyles, useTheme } from '../../contexts/ThemeContext';
import type { AppTheme } from '../../constants/themes';

export type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'ghost';

interface Props {
  label: string;
  onPress?: () => void | Promise<unknown>;
  variant?: ButtonVariant;
  /** Nome per `AppIcon`, a sinistra dell'etichetta. */
  icon?: string;
  /** In corso da fuori (per esempio l'azione di una finestra). */
  loading?: boolean;
  disabled?: boolean;
  size?: 'md' | 'sm';
  /** Larghezza piena (predefinito) o quanto l'etichetta. */
  block?: boolean;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

/** Testo sopra il rosso pieno: il rosso degli stili scuri è chiaro, quello degli stili chiari è scuro. */
export const onError = (t: AppTheme) => (t.dark ? t.colors.background : t.colors.onData);

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  size = 'md',
  block = true,
  haptic = true,
  style,
  accessibilityLabel,
  testID,
}: Props) {
  const styles = useStyles();
  const t = useTheme();
  const [running, setRunning] = useState(false);
  const busy = !!loading || running;
  const off = !!disabled || busy;

  const handlePress = () => {
    if (off || !onPress) return;
    if (haptic) vibrate('tap');
    const result = onPress();
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      setRunning(true);
      (result as Promise<unknown>).catch(() => {}).finally(() => setRunning(false));
    }
  };

  const ink =
    variant === 'primary' ? t.colors.onButton
      : variant === 'secondary' ? t.colors.onButtonSecondary
        : variant === 'destructive' ? onError(t)
          : t.colors.accentInk;

  return (
    <View style={[block ? styles.block : styles.inline, style]}>
      <PressableScale
        onPress={handlePress}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: !!disabled, busy }}
        testID={testID}
        style={[styles.base, size === 'sm' && styles.small, styles[variant], disabled && styles.disabled]}
      >
        {variant === 'primary' ? <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} /> : null}
        <View style={styles.content}>
          {busy ? (
            <ActivityIndicator size="small" color={ink} />
          ) : icon ? (
            <AppIcon name={icon} size={size === 'sm' ? 18 : 20} color={ink} />
          ) : null}
          <Text style={[styles.label, size === 'sm' && styles.labelSmall, { color: ink }]} numberOfLines={2}>
            {label}
          </Text>
        </View>
      </PressableScale>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  block: { alignSelf: 'stretch' },
  inline: { alignSelf: 'flex-start' },
  base: {
    minHeight: 52,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: t.radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  small: { minHeight: 40, paddingHorizontal: 14, paddingVertical: 8 },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  label: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  labelSmall: { fontSize: 14 },
  primary: { backgroundColor: t.colors.button, ...t.shadows.button },
  secondary: { backgroundColor: t.colors.buttonSecondary, borderColor: t.colors.buttonSecondaryBorder },
  destructive: { backgroundColor: t.colors.error },
  ghost: { backgroundColor: 'transparent' },
  disabled: { opacity: 0.45 },
}));

export default Button;
