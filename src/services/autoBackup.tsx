// Ticket 59: backup automatico secondo l'intervallo scelto (giorno, settimana, mese, solo a mano). Senza codice nativo
// l'app non lavora da chiusa: si controlla 15 secondi dopo l'apertura (i dati sono caricati e salvati) e ogni volta che
// l'app torna in primo piano. Prende il posto del CSV su Drive una volta al giorno del 26/11.
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { runAutoBackupIfDue } from '../../utils/backupService';

export function AutoBackup({ space }: { space: string }) {
  useEffect(() => {
    let busy = false;
    const check = () => {
      if (busy) return;
      busy = true;
      void runAutoBackupIfDue(space)
        .then((done) => { if (done) console.log(`Backup automatico fatto: ${done.name}${done.drive === 'ok' ? ' (anche su Drive)' : ''}`); })
        .catch((error) => console.warn('Backup automatico non riuscito: si riprova alla prossima apertura.', error))
        .finally(() => { busy = false; });
    };
    const timer = setTimeout(check, 15000);
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') check(); });
    return () => { clearTimeout(timer); sub.remove(); };
  }, [space]);
  return null;
}
