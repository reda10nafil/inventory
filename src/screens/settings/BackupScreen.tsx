// Ticket 59 (3/12): Impostazioni › Dati e backup › Backup e ripristino. Backup completo dello spazio (prodotti,
// Cronologia, chat, campi, moduli, automazioni, posizioni, scaffali, impostazioni: tutte le chiavi dell'app tranne i
// segreti e la rete del team), ogni quanto farlo, elenco delle copie sul telefono e su Google Drive con «Ripristina» e
// «Scarica», ripristino da un file. Logica in `utils/backupService.ts` e `utils/fullBackup.ts`.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Backdrop } from '../../../components/ui/Backdrop';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text } from '../../../components/ui/Text';
import { Dimmed, PermissionNote } from '../../../components/PermissionNote';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';
import { usePermission } from '../../../contexts/ProfileContext';
import * as FileSystem from '../../lib/fileSystem';
import * as Sharing from '../../lib/sharing';
import { syncHub } from '../../services/sync/hub';
import { confirm, toast } from '../../../utils/feedback';
import { backupWhen } from '../../../utils/driveBackup';
import {
  BACKUP_EVERY, EVERY_LABEL, backupDateFromName, backupFileName, nextBackupAt, parseBackup, summarize, summaryText,
  type BackupEvery,
} from '../../../utils/fullBackup';
import {
  Copies, collectBackup, getBackupEvery, getLastBackup, getRestoredInfo, listDriveBackups, readDriveBackup, runBackup,
  setBackupEvery, startRestore, type LastBackup, type RestoredInfo,
} from '../../../utils/backupService';
import type { DriveFileInfo } from '../../../backend-auth/google/driveApi';
import type { LocalCopy } from '../../../utils/backupCopies';

const size = (n?: number | string) => {
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return '';
  return v >= 1024 * 1024 ? `${(v / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(v / 1024))} KB`;
};
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

function nextText(last: LastBackup | null, every: BackupEvery): string {
  const next = nextBackupAt(last?.at, every);
  if (next === null) return 'Nessun backup automatico: solo quando tocchi «Fai un backup adesso».';
  if (next <= Date.now()) return 'Il prossimo backup automatico parte alla prossima apertura dell’app.';
  const d = new Date(next);
  return `Prossimo backup automatico dal ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}, alla prima apertura dell’app.`;
}

export default function BackupScreen() {
  const styles = useStyles();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { organizationId } = useAuth();
  const space = organizationId ?? 'local';
  const settingsPerm = usePermission('impostazioni');
  const [every, setEvery] = useState<BackupEvery | null>(null);
  const [last, setLast] = useState<LastBackup | null>(null);
  const [restored, setRestored] = useState<RestoredInfo | null>(null);
  const [copies, setCopies] = useState<LocalCopy[]>([]);
  const [drive, setDrive] = useState<DriveFileInfo[] | null | 'loading' | string>('loading');
  const [busy, setBusy] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  const refresh = useCallback(async () => {
    setEvery(await getBackupEvery());
    setLast(await getLastBackup(space));
    setRestored(await getRestoredInfo());
    setCopies(await Copies.listLocalCopies());
    setDrive('loading');
    try { setDrive(await listDriveBackups(space)); } catch (e) { setDrive(message(e)); }
  }, [space]);
  useEffect(() => { void refresh(); }, [refresh]);

  const chooseEvery = async (next: BackupEvery) => {
    if (!settingsPerm.allowed) return;
    setEvery(next);
    await setBackupEvery(next).catch(() => undefined);
  };

  const backupNow = async () => {
    if (busy) return;
    setBusy('Backup in corso…');
    try {
      const info = await runBackup(space, 'A mano');
      await refresh();
      // Il riassunto completo resta nella riga «Ultimo backup» della schermata: qui solo dove è finita la copia
      if (info.drive === 'ok') toast.success('Backup fatto', 'Copia sul telefono e su Google Drive.');
      else if (info.drive === 'no-account') toast.success('Backup fatto', 'Copia sul telefono. Per averla anche su Google Drive accedi con Google.');
      else toast.warning('Backup fatto solo sul telefono', `Google Drive non riuscito: ${info.drive}`);
    } catch (e) {
      toast.error('Backup non riuscito', message(e));
    } finally { setBusy(null); }
  };

  const download = async (name: string, load: () => Promise<string>) => {
    if (busy) return;
    setBusy('Preparo il file…');
    try {
      const text = await load();
      const uri = await Copies.downloadText(name, text);
      if (Platform.OS !== 'web') {
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri);
        else toast.success('File salvato', uri);
      }
    } catch (e) {
      toast.error('File non pronto', message(e));
    } finally { setBusy(null); }
  };
  const downloadNow = () => download(backupFileName(new Date()), async () => (await collectBackup(space, 'Scaricato')).text);

  // Il ripristino lavora con la finestra aperta (il pulsante gira, un errore resta scritto nella finestra); se riesce
  // l'app riparte da sola (sul web la pagina si ricarica).
  const doRestore = (text: string, safetyCopy: boolean) => startRestore(text, space, { safetyCopy });

  const restore = async (load: () => Promise<string>) => {
    if (busy || !settingsPerm.allowed) return;
    let text: string;
    let when = '';
    let what = '';
    try {
      setBusy('Leggo il backup…');
      text = await load();
      const backup = parseBackup(text);
      when = backup.createdAt ? backupWhen(backup.createdAt) : 'data sconosciuta';
      what = summaryText(summarize(backup));
    } catch (e) {
      toast.error('Backup non valido', message(e));
      return;
    } finally { setBusy(null); }
    const team = syncHub.status();
    const teamNote = team.running && team.choice
      ? '\n\nSei in un team: i dati del backup arrivano anche ai colleghi; le righe che il team ha in più restano.'
      : '';
    // Se non riesce a salvare prima la copia di adesso, lo chiede in una seconda finestra: ripristinare lo stesso o no
    const failed: { copyError: string | null } = { copyError: null };
    const confirmed = await confirm({
      title: 'Ripristinare questo backup?',
      message: `Backup di ${when}: ${what}.\n\nTutti i dati di adesso su questo telefono vengono sostituiti da quelli del backup. Prima ne salvo una copia sul telefono («Prima del ripristino»).${teamNote}`,
      confirmLabel: 'Ripristina',
      destructive: true,
      onConfirm: async () => {
        try { await doRestore(text, true); } catch (e) { failed.copyError = message(e); }
      },
    });
    const copyError = failed.copyError;
    if (!confirmed || copyError === null) return;
    await confirm({
      title: 'Copia di adesso non salvata',
      message: `${copyError}\n\nPuoi ripristinare lo stesso, ma i dati di adesso andranno persi.`,
      confirmLabel: 'Ripristina lo stesso',
      destructive: true,
      onConfirm: () => doRestore(text, false),
    });
  };

  const pickFile = async () => {
    if (!settingsPerm.allowed) return;
    if (Platform.OS === 'web') { fileInput.current?.click(); return; }
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
      if (result.canceled || !result.assets?.[0]) return;
      const uri = result.assets[0].uri;
      await restore(() => FileSystem.readAsStringAsync(uri));
    } catch (e) {
      toast.error('File non letto', message(e));
    }
  };
  const onWebFile = (event: any) => {
    const file: File | undefined = event?.target?.files?.[0];
    if (event?.target) event.target.value = '';
    if (file) void restore(() => file.text());
  };

  const lastLine = last
    ? `Ultimo backup: ${backupWhen(last.at)} (${last.reason.toLowerCase()}) · ${summaryText(last.summary)}`
    : 'Ancora nessun backup su questo telefono.';

  return (
    <View style={styles.container}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}>
        <Text style={styles.intro}>
          Il backup salva tutto: prodotti, Cronologia, chat, campi, moduli, automazioni, posizioni, scaffali e impostazioni.
          Non salva le password né la chiave segreta della chat.
        </Text>

        {restored && (
          <View style={[styles.card, restored.error && styles.cardWarn]} testID="backup-restored">
            <AppIcon name={(restored.error ? 'error-outline' : 'restore') as never} size={22} color={restored.error ? t.colors.warning : t.colors.success} />
            <Text style={styles.cardText}>
              {restored.error
                ? `Ripristino non riuscito (${backupWhen(restored.at)}): ${restored.error}`
                : `Ripristinato ${backupWhen(restored.at)} il backup di ${restored.from ? backupWhen(restored.from) : '—'}: ${restored.summary ? summaryText(restored.summary) : ''}.`}
            </Text>
          </View>
        )}

        <View style={styles.card}>
          <AppIcon name="history" size={22} color={t.colors.textSecondary} />
          <Text style={styles.cardText} testID="backup-last">{lastLine}</Text>
        </View>

        <Text style={styles.section}>Ogni quanto</Text>
        <PermissionNote text={settingsPerm.reason} />
        <Dimmed off={!settingsPerm.allowed}>
          <View style={styles.chips}>
            {BACKUP_EVERY.map((option) => (
              <Pressable key={option} onPress={() => void chooseEvery(option)} accessibilityRole="radio"
                accessibilityState={{ selected: every === option }} style={[styles.chip, every === option && styles.chipOn]}>
                <Text style={[styles.chipText, every === option && styles.chipTextOn]}>{EVERY_LABEL[option]}</Text>
              </Pressable>
            ))}
          </View>
        </Dimmed>
        {every && <Text style={styles.note} testID="backup-next">{nextText(last, every)} L’app controlla quando si apre e quando torna in primo piano.</Text>}

        <Text style={styles.section}>Adesso</Text>
        <Pressable style={styles.primary} onPress={() => void backupNow()} accessibilityRole="button">
          <Text style={styles.primaryText}>Fai un backup adesso</Text>
        </Pressable>
        <Pressable style={styles.ghost} onPress={() => void downloadNow()} accessibilityRole="button">
          <Text style={styles.ghostText}>Scarica un backup in un file</Text>
        </Pressable>
        <Dimmed off={!settingsPerm.allowed}>
          <Pressable style={styles.ghost} onPress={() => void pickFile()} accessibilityRole="button">
            <Text style={styles.ghostText}>Ripristina da un file</Text>
          </Pressable>
        </Dimmed>
        {Platform.OS === 'web' && React.createElement('input', {
          ref: fileInput, type: 'file', accept: '.json,application/json', 'data-testid': 'backup-file-input',
          style: { display: 'none' }, onChange: onWebFile,
        })}
        {busy && <View style={styles.busy}><ActivityIndicator color={t.colors.accent} /><Text style={styles.note}>{busy}</Text></View>}

        <Text style={styles.section}>Sul telefono</Text>
        <Text style={styles.note}>Le ultime {Copies.COPIES_KEPT} copie. Si perdono se disinstalli l’app: per questo ci sono Google Drive e il file da scaricare.</Text>
        {copies.length === 0 && <Text style={styles.empty}>Nessuna copia.</Text>}
        {copies.map((copy) => (
          <View key={copy.name} style={styles.row} testID={`backup-copy-${copy.name}`}>
            <View style={styles.rowTexts}>
              <Text style={styles.rowTitle}>{backupWhen(new Date(copy.at).toISOString())}</Text>
              <Text style={styles.rowSub}>{[size(copy.size), copy.name].filter(Boolean).join(' · ')}</Text>
            </View>
            <Pressable style={styles.small} onPress={() => void download(copy.name, () => Copies.readLocalCopy(copy.name))} accessibilityRole="button">
              <Text style={styles.smallText}>Scarica</Text>
            </Pressable>
            <Dimmed off={!settingsPerm.allowed}>
              <Pressable style={styles.smallStrong} onPress={() => void restore(() => Copies.readLocalCopy(copy.name))} accessibilityRole="button">
                <Text style={styles.smallStrongText}>Ripristina</Text>
              </Pressable>
            </Dimmed>
          </View>
        ))}

        <Text style={styles.section}>Su Google Drive</Text>
        {drive === 'loading' && <ActivityIndicator color={t.colors.accent} />}
        {drive === null && <Text style={styles.note}>Questo telefono non ha fatto «Accedi con Google» (Impostazioni › Dati e backup): i backup restano solo sul telefono e nei file che scarichi.</Text>}
        {typeof drive === 'string' && drive !== 'loading' && <Text style={styles.note}>Google Drive non risponde: {drive}</Text>}
        {Array.isArray(drive) && drive.length === 0 && <Text style={styles.empty}>Nessun backup su Drive.</Text>}
        {Array.isArray(drive) && drive.map((file) => {
          const at = file.createdTime || backupDateFromName(file.name)?.toISOString();
          return (
            <View key={file.id} style={styles.row}>
              <View style={styles.rowTexts}>
                <Text style={styles.rowTitle}>{at ? backupWhen(at) : file.name}</Text>
                <Text style={styles.rowSub}>{[size(file.size), file.name].filter(Boolean).join(' · ')}</Text>
              </View>
              <Pressable style={styles.small} onPress={() => void download(file.name, () => readDriveBackup(file.id))} accessibilityRole="button">
                <Text style={styles.smallText}>Scarica</Text>
              </Pressable>
              <Dimmed off={!settingsPerm.allowed}>
                <Pressable style={styles.smallStrong} onPress={() => void restore(() => readDriveBackup(file.id))} accessibilityRole="button">
                  <Text style={styles.smallStrongText}>Ripristina</Text>
                </Pressable>
              </Dimmed>
            </View>
          );
        })}
        <Text style={[styles.note, { marginTop: 16 }]}>
          Le foto online (con il link) tornano col backup; quelle rimaste solo su un telefono no. La chat torna sullo stesso
          telefono: su un telefono nuovo la chat riparte, perché la sua chiave segreta non lascia mai il telefono.
        </Text>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  container: { flex: 1, backgroundColor: t.colors.background },
  intro: { ...t.typography.bodySecondary, marginBottom: 12 },
  note: { ...t.typography.caption, marginTop: 6 },
  empty: { ...t.typography.caption, fontStyle: 'italic', marginTop: 4 },
  section: { ...t.typography.sectionHeader, marginTop: 20, marginBottom: 8 },
  card: { ...cardSurface(t), flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, marginBottom: 10 },
  cardWarn: { borderColor: t.colors.warning, borderWidth: 1 },
  cardText: { ...t.typography.bodySecondary, flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: t.colors.buttonSecondaryBorder, borderRadius: t.radius.button, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { backgroundColor: t.colors.button, borderColor: t.colors.button },
  chipText: { ...t.typography.buttonSecondary, color: t.colors.onButtonSecondary, fontSize: 14 },
  chipTextOn: { color: t.colors.onButton },
  primary: { backgroundColor: t.colors.button, borderRadius: t.radius.button, paddingVertical: 14, alignItems: 'center' },
  primaryText: { ...t.typography.buttonPrimary, color: t.colors.onButton },
  ghost: { borderWidth: 1, borderColor: t.colors.buttonSecondaryBorder, borderRadius: t.radius.button, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  ghostText: { ...t.typography.buttonSecondary, color: t.colors.onButtonSecondary },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  row: { ...cardSurface(t), flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginBottom: 8 },
  rowTexts: { flex: 1, gap: 2 },
  rowTitle: { ...t.typography.cardTitle, fontSize: 15 },
  rowSub: { ...t.typography.caption },
  small: { borderWidth: 1, borderColor: t.colors.buttonSecondaryBorder, borderRadius: t.radius.button, paddingHorizontal: 10, paddingVertical: 6 },
  smallText: { ...t.typography.buttonSecondary, color: t.colors.onButtonSecondary, fontSize: 13 },
  smallStrong: { backgroundColor: t.colors.button, borderRadius: t.radius.button, paddingHorizontal: 10, paddingVertical: 6 },
  smallStrongText: { ...t.typography.buttonPrimary, color: t.colors.onButton, fontSize: 13 },
}));
