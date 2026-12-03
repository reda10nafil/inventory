import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

// Vibrazioni brevi degli avvisi e dei pulsanti. Sul web non ci sono; sul telefono, se il motore manca o è spento
// nelle impostazioni, la chiamata non fa nulla.
const native = Platform.OS === 'android' || Platform.OS === 'ios';

export type HapticKind = 'tap' | 'success' | 'warning' | 'error';

export function haptic(kind: HapticKind): void {
  if (!native) return;
  try {
    const job =
      kind === 'tap'
        ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        : Haptics.notificationAsync(
            kind === 'success'
              ? Haptics.NotificationFeedbackType.Success
              : kind === 'warning'
                ? Haptics.NotificationFeedbackType.Warning
                : Haptics.NotificationFeedbackType.Error,
          );
    job.catch(() => {});
  } catch {
    // nessun motore di vibrazione
  }
}
