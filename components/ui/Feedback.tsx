// Disegno degli avvisi dell'app (logica in `utils/feedback.ts`, ticket 34 R13).
// - `FeedbackHost`: montato una volta in `App.tsx`, sopra la navigazione. Disegna la finestra delle decisioni
//   (`confirm`, `choose`, `inform`) in un `Modal` suo, così sta sopra anche alle finestre già aperte, e i toast.
// - `ToastOutlet`: punto che disegna i toast. Uno è nella radice; ogni finestra a schermo intero (`Sheet` e le altre
//   con un `Modal`) ne monta uno suo, perché un toast della radice resterebbe sotto la finestra. Disegna solo l'ultimo
//   montato.
// Finestra: dal basso, larga al massimo 520, velatura che sfuma, pannello che sale con una molla; chiusa con Annulla,
// la velatura, Indietro o Esc. Mentre un'azione lavora il pulsante gira e la finestra non si chiude; se l'azione
// fallisce l'errore compare nella finestra. Toast: in cima, sotto la barra di stato, entra dall'alto, si tocca per
// chiuderlo; «Annulla» a destra quando l'azione si può disfare. Vibrazione breve all'arrivo (telefono).
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from './AppIcon';
import { Button } from './Button';
import { Text } from './Text';
import { haptic } from './haptics';
import { makeStyles, useTheme } from '../../contexts/ThemeContext';
import { feedback } from '../../utils/feedback';
import type { DialogAction, OpenDialog, Toast, ToastTone } from '../../utils/feedback';
import { withAlpha } from '../../utils/color';
import type { AppTheme } from '../../constants/themes';

const useNative = Platform.OS !== 'web';
const useFeedback = () => useSyncExternalStore(feedback.subscribe, feedback.getState, feedback.getState);

const TONE_ICON: Record<ToastTone, string> = {
  success: 'check-circle',
  error: 'error',
  warning: 'warning-amber',
  info: 'info-outline',
};

export const toneColor = (t: AppTheme, tone: ToastTone) =>
  tone === 'success' ? t.colors.success : tone === 'error' ? t.colors.error : tone === 'warning' ? t.colors.warning : t.colors.accentInk;

// ---------------------------------------------------------------- Toast

export function ToastOutlet() {
  const [id, setId] = useState<number | null>(null);
  useEffect(() => {
    const mine = feedback.registerOutlet();
    setId(mine);
    return () => feedback.unregisterOutlet(mine);
  }, []);
  const state = useFeedback();
  if (id == null || state.outlet !== id) return null;
  return <ToastView toast={state.toast} />;
}

function ToastView({ toast }: { toast: Toast | null }) {
  const styles = useStyles();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [shown, setShown] = useState<Toast | null>(toast);
  const enter = useRef(new Animated.Value(0)).current;
  const lastHaptic = useRef<number | null>(null);

  useEffect(() => {
    if (toast) {
      setShown(toast);
      if (lastHaptic.current !== toast.id) {
        lastHaptic.current = toast.id;
        if (toast.tone !== 'info') haptic(toast.tone === 'success' ? 'success' : toast.tone === 'error' ? 'error' : 'warning');
        enter.setValue(0);
      }
      Animated.spring(enter, { toValue: 1, useNativeDriver: useNative, speed: 18, bounciness: 5 }).start();
    } else if (shown) {
      Animated.timing(enter, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: useNative })
        .start(({ finished }) => { if (finished) setShown(null); });
    }
    // `shown` resta fuori: serve solo a sapere se c'è qualcosa da far uscire
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast, enter]);

  if (!shown) return null;
  const color = toneColor(t, shown.tone);
  const translateY = enter.interpolate({ inputRange: [0, 1], outputRange: [-28, 0] });
  return (
    <View pointerEvents="box-none" style={[styles.toastLayer, { top: insets.top + 8 }]}>
      <Animated.View style={[styles.toast, { opacity: enter, transform: [{ translateY }] }]}>
        <Pressable
          style={styles.toastBody}
          onPress={() => feedback.dismissToast(shown.id)}
          accessibilityRole="alert"
          accessibilityLabel={[shown.title, shown.message].filter(Boolean).join('. ')}
          accessibilityHint="Tocca per chiudere"
        >
          <View style={[styles.toastIcon, { backgroundColor: withAlpha(color, 0.16) }]}>
            <AppIcon name={TONE_ICON[shown.tone]} size={18} color={color} />
          </View>
          <View style={styles.toastText}>
            <Text style={styles.toastTitle} numberOfLines={2}>
              {shown.title}
              {shown.count > 1 ? <Text style={styles.toastCount}>{`  ×${shown.count}`}</Text> : null}
            </Text>
            {shown.message ? <Text style={styles.toastMessage} numberOfLines={4}>{shown.message}</Text> : null}
          </View>
        </Pressable>
        {shown.action ? (
          <Pressable
            onPress={() => { haptic('tap'); void feedback.pressToastAction(shown.id); }}
            hitSlop={8}
            style={({ pressed }) => [styles.toastAction, pressed && styles.toastActionPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.toastActionText}>{shown.action.label}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

// ---------------------------------------------------------------- Finestra

function DialogModal() {
  const styles = useStyles();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { dialog } = useFeedback();
  const [shown, setShown] = useState<OpenDialog | null>(dialog);
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const lastError = useRef<string | null>(null);

  // Entrata, uscita e passaggio alla finestra dopo
  useEffect(() => {
    if (!dialog) { setShown(null); return; }
    setShown(dialog);
    if (dialog.closing) {
      Animated.parallel([
        Animated.timing(fade, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: useNative }),
        Animated.timing(rise, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: useNative }),
      ]).start(() => feedback.finish(dialog.id));
      return;
    }
    if (shown?.id !== dialog.id) {
      fade.setValue(0);
      rise.setValue(0);
      if (dialog.tone === 'destructive' || dialog.tone === 'warning') haptic('warning');
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: useNative }),
        Animated.spring(rise, { toValue: 1, useNativeDriver: useNative, speed: 16, bounciness: 4 }),
      ]).start();
    }
    if (dialog.error && dialog.error !== lastError.current) haptic('error');
    lastError.current = dialog.error;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialog, fade, rise]);

  if (!shown) return null;
  const d = shown;
  const cancel = () => feedback.cancel(d.id);
  const translateY = rise.interpolate({ inputRange: [0, 1], outputRange: [48, 0] });
  const toneIcon = d.tone === 'destructive' ? 'delete-outline' : d.tone === 'warning' ? 'warning-amber' : null;
  const iconColor = d.tone === 'destructive' ? t.colors.error : t.colors.warning;
  const choice = d.actions.length > 1 || d.actions.some((a) => a.description);

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={cancel}>
      <View style={styles.overlay}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: fade }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={cancel} accessibilityRole="button" accessibilityLabel="Chiudi" />
        </Animated.View>
        <Animated.View
          style={[styles.panel, { paddingBottom: 16 + insets.bottom, opacity: fade, transform: [{ translateY }] }]}
          accessibilityViewIsModal
        >
          <View style={styles.handle} />
          <View style={styles.head}>
            {toneIcon ? (
              <View style={[styles.headIcon, { backgroundColor: withAlpha(iconColor, 0.14) }]}>
                <AppIcon name={toneIcon} size={22} color={iconColor} />
              </View>
            ) : null}
            <Text style={styles.title} accessibilityRole="header">{d.title}</Text>
          </View>
          {d.message ? (
            <ScrollView style={styles.messageBox} showsVerticalScrollIndicator={false}>
              <Text style={styles.message}>{d.message}</Text>
            </ScrollView>
          ) : null}
          {d.error ? (
            <View style={styles.error} accessibilityRole="alert">
              <AppIcon name="error-outline" size={18} color={t.colors.error} />
              <Text style={styles.errorText}>{d.error}</Text>
            </View>
          ) : null}
          <View style={styles.actions}>
            {d.actions.map((a) => (
              <DialogButton key={a.key} action={a} dialog={d} asRow={choice && !!a.description} />
            ))}
            {d.cancelLabel ? (
              <Button label={d.cancelLabel} variant={choice ? 'ghost' : 'secondary'} onPress={cancel} disabled={!!d.busy} haptic={false} />
            ) : null}
          </View>
        </Animated.View>
        <ToastOutlet />
      </View>
    </Modal>
  );
}

function DialogButton({ action, dialog, asRow }: { action: DialogAction; dialog: OpenDialog; asRow: boolean }) {
  const styles = useStyles();
  const t = useTheme();
  const press = () => { void feedback.press(dialog.id, action.key); };
  const disabled = !!dialog.busy && dialog.busy !== action.key;
  if (asRow) {
    return (
      <Pressable
        onPress={press}
        disabled={!!dialog.busy}
        style={({ pressed }) => [styles.row, pressed && styles.rowPressed, disabled && { opacity: 0.45 }]}
        accessibilityRole="button"
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.rowLabel, action.tone === 'destructive' && { color: t.colors.error }]}>{action.label}</Text>
          {action.description ? <Text style={styles.rowDescription}>{action.description}</Text> : null}
        </View>
        <AppIcon name="chevron-right" size={22} color={t.colors.textMuted} />
      </Pressable>
    );
  }
  const variant = action.tone === 'destructive' ? 'destructive' : action.tone === 'neutral' ? 'secondary' : 'primary';
  return <Button label={action.label} variant={variant} onPress={press} loading={dialog.busy === action.key} disabled={disabled} />;
}

// ---------------------------------------------------------------- Radice

export function FeedbackHost() {
  const styles = useStyles();
  useEffect(() => feedback.registerHost(), []);
  return (
    <View pointerEvents="box-none" style={styles.root}>
      <ToastOutlet />
      <DialogModal />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { ...StyleSheet.absoluteFillObject, zIndex: 1000 },
  // Toast
  toastLayer: { position: 'absolute', left: 12, right: 12, alignItems: 'center', zIndex: 1000 },
  toast: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: t.colors.surfaceElevated,
    borderRadius: t.radius.card,
    borderWidth: 1,
    borderColor: t.colors.border,
    ...t.shadows.cardElevated,
    shadowOpacity: Math.max(0.18, (t.shadows.cardElevated.shadowOpacity as number) ?? 0),
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  toastBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: 12, paddingRight: 8 },
  toastIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  toastText: { flex: 1, gap: 2 },
  toastTitle: { fontSize: 15, lineHeight: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  toastCount: { fontSize: 13, fontWeight: '500', color: t.colors.textMuted },
  toastMessage: { fontSize: 13, lineHeight: 18, color: t.colors.textSecondary },
  toastAction: { alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: 16, borderLeftWidth: 1, borderLeftColor: t.colors.border },
  toastActionPressed: { backgroundColor: t.colors.accentSoft },
  toastActionText: { fontSize: 15, fontWeight: '700', color: t.colors.accentInk },
  // Finestra
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  scrim: { backgroundColor: t.colors.scrimStrong },
  panel: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '88%',
    backgroundColor: t.colors.backgroundSecondary,
    borderTopLeftRadius: t.radius.card + 6,
    borderTopRightRadius: t.radius.card + 6,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: t.colors.border,
    paddingHorizontal: 20,
    ...t.shadows.cardElevated,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginTop: 8, marginBottom: 14, backgroundColor: t.colors.border },
  head: { gap: 12, marginBottom: 6 },
  headIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, lineHeight: 26, fontWeight: t.weights.strong, color: t.colors.textPrimary, letterSpacing: t.title.tracking / 2 },
  messageBox: { flexGrow: 0, maxHeight: 260 },
  message: { fontSize: 15, lineHeight: 22, color: t.colors.textSecondary },
  error: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    marginTop: 14,
    padding: 12,
    borderRadius: t.radius.input,
    backgroundColor: withAlpha(t.colors.error, t.dark ? 0.14 : 0.08),
  },
  errorText: { flex: 1, fontSize: 14, lineHeight: 20, color: t.colors.error },
  actions: { gap: 10, marginTop: 20 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: t.radius.tile,
    borderWidth: 1,
    borderColor: t.colors.tileBorder,
    backgroundColor: t.colors.tile,
  },
  rowPressed: { backgroundColor: t.colors.accentSoft, borderColor: t.colors.accent },
  rowLabel: { fontSize: 16, fontWeight: '600', color: t.colors.textPrimary },
  rowDescription: { fontSize: 13, lineHeight: 18, marginTop: 2, color: t.colors.textSecondary },
}));
