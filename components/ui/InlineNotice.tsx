// Avviso dentro la schermata (ticket 34): gli errori di un modulo («Compila la posizione», «Numero non valido»)
// stanno vicino al pulsante che salva, non in una finestra che blocca. Entra con una breve dissolvenza, vibra una volta
// sul telefono e si chiude con la X o quando il problema è sistemato (chi lo mostra toglie `message`).
// Uso: `const [error, setError] = useState<string | null>(null)` e `<InlineNotice message={error} onClose={() => setError(null)} />`.
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { AppIcon } from './AppIcon';
import { Text } from './Text';
import { haptic } from './haptics';
import { makeStyles, useTheme } from '../../contexts/ThemeContext';
import { withAlpha } from '../../utils/color';
import type { ToastTone } from '../../utils/feedback';

const useNative = Platform.OS !== 'web';

/** Messaggio dell'avviso: un testo solo, oppure titolo e testo. */
export type Notice = string | { title: string; message?: string; tone?: ToastTone };

const ICON: Record<ToastTone, string> = { error: 'error-outline', warning: 'warning-amber', success: 'check-circle-outline', info: 'info-outline' };

export function InlineNotice({ message, onClose, style }: { message: Notice | null | undefined; onClose?: () => void; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const t = useTheme();
  const fade = useRef(new Animated.Value(0)).current;
  const notice = typeof message === 'string' ? { title: message, tone: 'error' as ToastTone } : message;
  const key = notice ? `${notice.title}|${notice.message ?? ''}` : '';

  useEffect(() => {
    if (!key) return;
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: useNative }).start();
    if (notice?.tone === 'error' || notice?.tone === undefined) haptic('error');
    else if (notice.tone === 'warning') haptic('warning');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!notice) return null;
  const tone = notice.tone ?? 'error';
  const color = tone === 'error' ? t.colors.error : tone === 'warning' ? t.colors.warning : tone === 'success' ? t.colors.success : t.colors.accentInk;
  const translateY = fade.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] });
  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.box, { backgroundColor: withAlpha(color, t.dark ? 0.14 : 0.08), borderColor: withAlpha(color, 0.35), opacity: fade, transform: [{ translateY }] }, style]}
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
