// Disegno degli avvisi dell'app (logica in `utils/feedback.ts`, ticket 34 R13), con due librerie open source (MIT):
// - toast: `sonner-native` (Sonner per React Native: pila di toast, scorrimento verso l'alto per chiuderli,
//   azione «Annulla», animazioni Reanimated sul thread dell'interfaccia), vestito con i ruoli dello stile scelto;
// - finestra delle decisioni (`confirm`, `choose`, `inform`): `@gorhom/bottom-sheet` 5 (altezza dal contenuto,
//   trascinamento verso il basso per chiudere, velatura che sfuma).
// `FeedbackHost` è montato una volta in `App.tsx`, sopra la navigazione. La finestra sta in un `Modal` suo, così
// resta sopra anche alle finestre già aperte (`Sheet` e le altre). I toast passano da `utils/feedback.ts` a Sonner
// (`useSonnerBridge`); il `Toaster` è uno solo alla volta: quello dell'ultimo `ToastOutlet` montato (la radice, oppure
// dentro la finestra aperta), perché un toast della radice resterebbe sotto un `Modal` di Android.
import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomSheet, { BottomSheetBackdrop, BottomSheetView } from '@gorhom/bottom-sheet';
import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet';
import { Toaster, toast as sonner } from 'sonner-native';
import { PressableScale } from 'pressto';
import { AppIcon } from './AppIcon';
import { Button } from './Button';
import { Text, fontStyle } from './Text';
import { haptic } from './haptics';
import { makeStyles, useTheme } from '../../contexts/ThemeContext';
import { feedback } from '../../utils/feedback';
import type { DialogAction, OpenDialog, Toast, ToastTone } from '../../utils/feedback';
import { withAlpha } from '../../utils/color';
import type { AppTheme } from '../../constants/themes';

const useFeedback = () => useSyncExternalStore(feedback.subscribe, feedback.getState, feedback.getState);

const TONE_ICON: Record<ToastTone, string> = {
  success: 'check-circle',
  error: 'error',
  warning: 'warning-amber',
  info: 'info-outline',
};

export const toneColor = (t: AppTheme, tone: ToastTone) =>
  tone === 'success' ? t.colors.success : tone === 'error' ? t.colors.error : tone === 'warning' ? t.colors.warning : t.colors.accentInk;

// ---------------------------------------------------------------- Toast (Sonner)

const sonnerId = (toast: Toast) => `fb-${toast.id}`;

/** Ogni toast nuovo (o ripetuto con lo stesso `key`) dell'archivio diventa un toast di Sonner. */
function useSonnerBridge() {
  const { toast } = useFeedback();
  const shown = useRef<string>('');
  useEffect(() => {
    if (!toast) return;
    const version = `${toast.id}:${toast.count}`;
    if (shown.current === version) return;
    shown.current = version;
    if (toast.tone !== 'info') haptic(toast.tone === 'success' ? 'success' : toast.tone === 'error' ? 'error' : 'warning');
    const id = sonnerId(toast);
    sonner[toast.tone](toast.count > 1 ? `${toast.title}  ×${toast.count}` : toast.title, {
      id,
      description: toast.message,
      duration: toast.duration,
      action: toast.action
        ? { label: toast.action.label, onClick: () => { haptic('tap'); sonner.dismiss(id); void feedback.pressToastAction(toast.id); } }
        : undefined,
      onDismiss: () => feedback.dismissToast(toast.id),
      onAutoClose: () => feedback.dismissToast(toast.id),
    });
  }, [toast]);
}

/** Il `Toaster` di Sonner nello stile attivo: superficie rialzata, bordo e raggio delle card, carattere dello stile,
 *  icone dell'app colorate per esito, «Annulla» col colore d'accento. */
function AppToaster() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const icon = (tone: ToastTone) => (
    <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: withAlpha(toneColor(t, tone), 0.16) }}>
      <AppIcon name={TONE_ICON[tone]} size={18} color={toneColor(t, tone)} />
    </View>
  );
  return (
    <Toaster
      position="top-center"
      offset={insets.top + 8}
      theme={t.dark ? 'dark' : 'light'}
      visibleToasts={3}
      gap={8}
      swipeToDismissDirection="up"
      icons={{ success: icon('success'), error: icon('error'), warning: icon('warning'), info: icon('info') }}
      toastOptions={{
        style: {
          backgroundColor: t.colors.surfaceElevated,
          borderColor: t.colors.border,
          borderWidth: 1,
          borderRadius: t.radius.card,
          paddingVertical: 12,
          paddingHorizontal: 14,
          maxWidth: 520,
          shadowColor: '#000',
          shadowOpacity: t.dark ? 0.4 : 0.14,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 8,
        },
        titleStyle: { ...fontStyle(t, t.weights.strong), fontSize: 15, lineHeight: 20, color: t.colors.textPrimary },
        descriptionStyle: { ...fontStyle(t, '400'), fontSize: 13, lineHeight: 18, color: t.colors.textSecondary },
        actionButtonStyle: { backgroundColor: t.colors.accentSoft, borderRadius: t.radius.button, paddingHorizontal: 14, paddingVertical: 8 },
        actionButtonTextStyle: { ...fontStyle(t, '700'), fontSize: 14, color: t.colors.accentInk },
      }}
    />
  );
}

/** Punto che disegna i toast: la radice e ogni finestra a schermo intero ne montano uno; disegna l'ultimo montato. */
/** `ownRoot`: dentro un `Modal` senza `GestureHandlerRootView` (Android) il toast ha la sua radice, a tutto schermo
 *  ma senza prendere i tocchi. */
export function ToastOutlet({ ownRoot = false }: { ownRoot?: boolean }) {
  const [id, setId] = useState<number | null>(null);
  useEffect(() => {
    const mine = feedback.registerOutlet();
    setId(mine);
    return () => feedback.unregisterOutlet(mine);
  }, []);
  const { outlet } = useFeedback();
  if (id == null || outlet !== id) return null;
  if (!ownRoot) return <AppToaster />;
  return (
    <GestureHandlerRootView style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <AppToaster />
    </GestureHandlerRootView>
  );
}

// ---------------------------------------------------------------- Finestra (bottom sheet)

function DialogModal() {
  const styles = useStyles();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { dialog } = useFeedback();
  const sheet = useRef<BottomSheet>(null);
  const lastError = useRef<string | null>(null);
  const lastId = useRef<number | null>(null);

  useEffect(() => {
    if (!dialog) return;
    if (lastId.current !== dialog.id) {
      lastId.current = dialog.id;
      if (dialog.tone === 'destructive' || dialog.tone === 'warning') haptic('warning');
    }
    if (dialog.closing) sheet.current?.close();
    if (dialog.error && dialog.error !== lastError.current) haptic('error');
    lastError.current = dialog.error;
  }, [dialog]);

  // Chiusa la finestra (pulsante, velatura, trascinamento o Indietro): risponde a chi aspetta e passa alla prossima
  // (solo se è ancora la stessa finestra: la riserva di `utils/feedback.ts` può averla già chiusa)
  const closeFor = useCallback((id: number) => {
    const d = feedback.getState().dialog;
    if (!d || d.id !== id) return;
    if (!d.closing) feedback.cancel(id);
    feedback.finish(id);
  }, []);

  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={t.dark ? 0.6 : 0.42} pressBehavior={dialog?.busy ? 'none' : 'close'} />
    ),
    [t.dark, dialog?.busy],
  );

  if (!dialog) return null;
  const d: OpenDialog = dialog;
  const cancel = () => { if (!d.busy) sheet.current?.close(); };
  const toneIcon = d.tone === 'destructive' ? 'delete-outline' : d.tone === 'warning' ? 'warning-amber' : null;
  const iconColor = d.tone === 'destructive' ? t.colors.error : t.colors.warning;
  const choice = d.actions.length > 1 || d.actions.some((a) => a.description);

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={cancel}>
      <GestureHandlerRootView style={styles.fill}>
        <BottomSheet
          key={d.id}
          ref={sheet}
          index={0}
          enableDynamicSizing
          enablePanDownToClose={!d.busy}
          onClose={() => closeFor(d.id)}
          backdropComponent={backdrop}
          backgroundStyle={styles.sheetBackground}
          handleIndicatorStyle={styles.handle}
          style={styles.sheetShadow}
          accessibilityViewIsModal
        >
          <BottomSheetView style={[styles.panel, { paddingBottom: 16 + insets.bottom }]}>
            <View style={styles.head}>
              {toneIcon ? (
                <View style={[styles.headIcon, { backgroundColor: withAlpha(iconColor, 0.14) }]}>
                  <AppIcon name={toneIcon} size={22} color={iconColor} />
                </View>
              ) : null}
              <Text style={styles.title} accessibilityRole="header">{d.title}</Text>
            </View>
            {d.message ? (
              // ScrollView normale: un BottomSheetScrollView dentro BottomSheetView misura l'altezza al posto del
              // pannello e su Android la finestra resta chiusa in fondo (provato sul Poco, 3/12)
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
          </BottomSheetView>
        </BottomSheet>
        <ToastOutlet />
      </GestureHandlerRootView>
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
      <PressableScale
        onPress={() => { haptic('tap'); press(); }}
        disabled={!!dialog.busy}
        style={[styles.row, disabled && { opacity: 0.45 }]}
        accessibilityRole="button"
        accessibilityLabel={action.description ? `${action.label}. ${action.description}` : action.label}
      >
        <View style={styles.rowText}>
          <Text style={[styles.rowLabel, action.tone === 'destructive' && { color: t.colors.error }]}>{action.label}</Text>
          {action.description ? <Text style={styles.rowDescription}>{action.description}</Text> : null}
        </View>
        <AppIcon name="chevron-right" size={22} color={t.colors.textMuted} />
      </PressableScale>
    );
  }
  const variant = action.tone === 'destructive' ? 'destructive' : action.tone === 'neutral' ? 'secondary' : 'primary';
  return <Button label={action.label} variant={variant} onPress={press} loading={dialog.busy === action.key} disabled={disabled} />;
}

// ---------------------------------------------------------------- Radice

export function FeedbackHost() {
  const styles = useStyles();
  useEffect(() => feedback.registerHost(), []);
  useSonnerBridge();
  return (
    <View pointerEvents="box-none" style={styles.root}>
      <ToastOutlet />
      <DialogModal />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { ...StyleSheet.absoluteFillObject, zIndex: 1000 },
  fill: { flex: 1 },
  sheetBackground: {
    backgroundColor: t.colors.backgroundSecondary,
    borderTopLeftRadius: t.radius.card + 8,
    borderTopRightRadius: t.radius.card + 8,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  sheetShadow: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 560,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  handle: { width: 40, height: 4, backgroundColor: t.colors.border },
  panel: { paddingHorizontal: 20, paddingTop: 6 },
  head: { gap: 12, marginBottom: 6 },
  headIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, lineHeight: 26, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  messageBox: { flexGrow: 0, maxHeight: Platform.OS === 'web' ? 320 : 260 },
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
    minHeight: 60,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: t.radius.tile,
    borderWidth: 1,
    borderColor: t.colors.tileBorder,
    backgroundColor: t.colors.tile,
  },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 16, fontWeight: '600', color: t.colors.textPrimary },
  rowDescription: { fontSize: 13, lineHeight: 18, marginTop: 2, color: t.colors.textSecondary },
}));
