// 26/11: qui c'era il backup su Google Drive come WhatsApp (CSV dei prodotti e foglio Google, da solo una volta al
// giorno). Dal 3/12 (ticket 59) il backup è completo, in JSON, con l'intervallo a scelta: `utils/backupService.ts`.
// Resta la data scritta in parole, usata dalle schermate del backup.

/** «oggi alle 05:10», «ieri alle 22:03», altrimenti «24/11 alle 09:15». */
export function backupWhen(iso: string, now = new Date()): string {
  const at = new Date(iso);
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  const day = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (day(at) === day(now)) return `oggi alle ${time}`;
  if (day(at) === day(yesterday)) return `ieri alle ${time}`;
  return `${String(at.getDate()).padStart(2, '0')}/${String(at.getMonth() + 1).padStart(2, '0')} alle ${time}`;
}
