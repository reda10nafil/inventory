// Ticket 59: far ripartire l'app dopo aver messo da parte un ripristino. Sul web si ricarica la pagina; sul telefono
// (nessuna libreria per riavviare) `App.tsx` smonta tutto, applica il ripristino e rimonta (`setRestartHandler`).
import { Platform } from 'react-native';

let handler: (() => void) | null = null;

export function setRestartHandler(fn: () => void): () => void {
  handler = fn;
  return () => { if (handler === fn) handler = null; };
}

export function restartApp(): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') { window.location.reload(); return; }
  handler?.();
}
