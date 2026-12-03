// Avviso dentro la schermata (ticket 34): gli errori di un modulo («Compila la posizione», «Numero non valido»)
// stanno vicino al pulsante che salva, non in una finestra che blocca. Entra scendendo con una molla (Reanimated) e
// trema una volta quando lo stesso errore torna; vibra una volta
// sul telefono e si chiude con la X o quando il problema è sistemato (chi lo mostra toglie `message`).
// Uso: `const [error, setError] = useState<string | null>(null)` e `<InlineNotice message={error} onClose={() => setError(null)} />`.
import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import type { StyleProp, ViewStyle } from 'react-native';
import { AppIcon } from './AppIcon';
import { Text } from './Text';
import { haptic } from './haptics';
import { makeStyles, useTheme } from '../../contexts/ThemeContext';
import { withAlpha } from '../../utils/color';
import type { ToastTone } from '../../utils/feedback';

/** Messaggio dell'avviso: un testo solo, oppure titolo e testo. */
export type Notice = string | { title: string; message?: string; tone?: ToastTone };

const ICON: Record<ToastTone, string> = { error: 'error-outline', warning: 'warning-amber', success: 'check-circle-outline', info: 'info-outline' };

export function InlineNotice({ message, onClose, style }: { message: Notice | null | undefined; onClose?: () => void; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const t = useTheme();
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const notice = typeof message === 'string' ? { title: message, tone: 'error' as ToastTone } : message;
  const key = notice ? `${notice.title}|${notice.message ?? ''}` : '';

  useEffect(() => {
    if (!key) return;
    shake.value = withSequence(withTiming(-6, { duration: 50 }), withTiming(6, { duration: 50 }), withTiming(-3, { duration: 50 }), withTiming(0, { duration: 50 }));
    if (notice?.tone === 'error' || notice?.tone === undefined) haptic('error');
    else if (notice.tone === 'warning') haptic('warning');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!notice) return null;
  const tone = notice.tone ?? 'error';
  const color = tone === 'error' ? t.colors.error : tone === 'warning' ? t.colors.warning : tone === 'success' ? t.colors.success : t.colors.accentInk;
  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      entering={FadeInDown.springify().damping(16)}
      exiting={FadeOut.duration(150)}
      style={[styles.box, { backgroundColor: withAlpha(color, t.dark ? 0.14 : 0.08), borderColor: withAlpha(color, 0.35) }, shakeStyle, style]}
    >
      <AppIcon name={ICON[tone]} size={20} color={color} style={styles.icon} />
      <View style={styles.text}>
        <Text style={[styles.title, { color: tone === 'error' ? t.colors.error : t.colors.textPrimary }]}>{notice.title}</Text>
        {notice.message ? <Text style={styles.message}>{notice.message}</Text> : null}
      </View>
      {onClose ? (
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Chiudi l'avviso">
          <AppIcon name="close" size={18} color={t.colors.textMuted} />
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: t.radius.input,
    borderWidth: 1,
  },
  icon: { marginTop: 1 },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  message: { fontSize: 13, lineHeight: 19, color: t.colors.textSecondary },
}));

export default InlineNotice;
