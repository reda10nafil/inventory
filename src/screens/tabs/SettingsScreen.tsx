// FurInventory Pro - Settings Screen
import React, { useEffect, useState } from 'react';
import { View, Pressable, ScrollView, Alert, Platform, Linking } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarSpace } from '../../navigation/useTabBarSpace';
import { useRouter } from '../../navigation/compat';
import * as FileSystem from '../../lib/fileSystem';
import * as Sharing from '../../lib/sharing';
import { useInventory } from '../../../contexts/InventoryContext';
import { photoCounts } from '../../../utils/photoCloud';
import { googleAccountAvailable } from '../../../utils/googleAccount';
import { backupWhen, lastDriveBackup, runDriveBackup, type DriveBackupInfo } from '../../../utils/driveBackup';
import { stringifyCsv } from '../../../utils/csv';
import { movementCsvRows, productCsvRows, stockCsvRows } from '../../../utils/productCsv';
// EXP (DATI, ticket 26): colonne dei campi, avviso delle foto ed «Esporta con le foto»
import { localPhotoCount, photoFiles, photosWarning, rowsWithImageFiles, ZIP_CSV_NAME, ZIP_IMAGES_DIR } from '../../../utils/productExport';
import { base64ToBytes, bytesToBase64, dataUrlBytes, makeZip, utf8 } from '../../../utils/zip';
import { useCustomFields } from '../../../contexts/CustomFieldsContext';
import { useLayout } from '../../../contexts/LayoutContext';
import { categoryPath } from '../../../utils/categories';
import { usePlaceLabel } from '../../../hooks/usePlaceLabel';
import { useFurTypes } from '../../../contexts/FurTypesContext';
import { useContacts } from '../../../contexts/ContactsContext';
import { useShelves } from '../../../contexts/ShelvesContext';
import { LOGIN_ENABLED, useAuth } from '../../../contexts/AuthContext';
import { createGoogleSheetBackup, ensureOrganizationDriveFolder, uploadDriveFile } from '../../../backend-auth/google/driveApi';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Backdrop } from '../../../components/ui/Backdrop';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text } from '../../../components/ui/Text';
import { Dimmed, PermissionNote } from '../../../components/PermissionNote';
import { usePermission, useProfile } from '../../../contexts/ProfileContext';
import { profileSubtitle } from '../../../utils/profile';
import { useChat } from '../../../contexts/ChatContext';
import { roleLabel } from '../../../utils/chat/team';
import { permissionsAvailable } from '../../services/permissions';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';

export default function SettingsScreen() {
  const t = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace(); // la barra in basso sta sopra la schermata
  const router = useRouter();
  const { products, timeline, libraries } = useInventory();
  const photos = photoCounts(products);
  // S1b: nei report le chiavi con lo scaffale si leggono «Magazzino › A1»
  const placeLabel = usePlaceLabel();
  const { furTypes, labelOf } = useFurTypes();
  const { nameOf: contactName } = useContacts();
  // S1a: colonna «Scaffale» nel CSV dei prodotti (nome dello scaffale dentro la posizione)
  const { shelves } = useShelves();
  // EXP (DATI): campi personalizzati nell'ordine del modulo Aggiungi, per le colonne dei campi dell'export
  const { customFields } = useCustomFields();
  const { layout } = useLayout();
  const [photoNote, setPhotoNote] = useState('');
  // `contact`: nome del fornitore o cliente nel report dei movimenti (M10); undefined per un id sconosciuto, che resta scritto
  // C1: nel report delle giacenze «Categoria» è la cartella (nome completo) e «Tipo di pelle» il nome del tipo
  const reportLabels = {
    place: placeLabel,
    category: (id: string | undefined) => categoryPath(libraries, id),
    furType: labelOf,
    contact: contactName,
  };
  const { session, organizationId, user, signOut, signInWithGoogle, cloudOrganizationId } = useAuth();
  const [accountBusy, setAccountBusy] = useState(false);
  // 26/11: account Google del telefono (facoltativo), come il backup di WhatsApp: un negozio = un account
  const connectGoogle = async () => {
    if (accountBusy) return;
    setAccountBusy(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      Alert.alert('Accesso non riuscito', error instanceof Error ? error.message : String(error));
    } finally {
      setAccountBusy(false);
    }
  };
  const [cloudBackupBusy, setCloudBackupBusy] = useState(false);
  // ACC1 (ticket 32): profilo e permessi di questo telefono. Le voci che cambiano le impostazioni e l'import restano
  // visibili, attenuate e senza effetto, con il motivo sopra il blocco, quando il ruolo non le permette
  const { profile } = useProfile();
  const settingsPerm = usePermission('impostazioni');
  const addPerm = usePermission('aggiungere');
  const openSetting = (path: string) => { if (settingsPerm.allowed) router.push(path); };
  // Team (OP2): chi sono nel team e quanti colleghi ci sono
  const chat = useChat();
  const team = chat.state?.team && !chat.state.team.left ? chat.state.team : undefined;
  const teamPeople = team ? Object.values(team.members).filter((m) => !m.removed) : [];
  const myRole = team && chat.state ? team.members[chat.state.me.id]?.role : undefined;
  // 2/12: quanti sono in linea adesso (io compreso: l'app è aperta), così si vede senza entrare
  const teamOnline = teamPeople.filter((m) => m.id === chat.state?.me.id || chat.presenceOf(m.id).online).length;
  const teamSubtitle = !team ? 'Crea il team o entra con un invito'
    : `${chat.isOwner ? 'Sei il titolare' : myRole ? roleLabel(myRole) : 'Operatore'} · ${teamPeople.length} ${teamPeople.length === 1 ? 'persona' : 'persone'} · ${teamOnline} in linea`;

  const showComingSoon = (feature: string) => {
    Alert.alert('Prossimamente', `${feature} sarà disponibile nella prossima versione`);
  };

  // Un solo modo di scaricare (web) o condividere (telefono) un CSV: prodotti, giacenze e movimenti (M08)
  const exportCsv = async (name: string, rows: readonly (readonly unknown[])[]) => {
    try {
      const csvContent = `\uFEFF${stringifyCsv(rows)}`; // EXP: BOM, così Excel legge gli accenti (CSV-E4)

      if (Platform.OS === 'web') {
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${name}_${Date.now()}.csv`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }

      const fileUri = FileSystem.documentDirectory + `${name}_${Date.now()}.csv`;
      await FileSystem.writeAsStringAsync(fileUri, csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(fileUri);
      } else {
        Alert.alert('Successo', `File salvato in: ${fileUri}`);
      }
    } catch (error) {
      Alert.alert('Errore', 'Impossibile esportare i dati');
    }
  };
  // EXP (DATI): una sola funzione delle righe per l'export e il backup Drive (CSV-E5), con le colonne dei campi in fondo
  const inventoryRows = () => productCsvRows(products, libraries, shelves, { fields: customFields, layoutIds: layout.fields.map((f) => f.id), furTypes });
  const exportToCSV = async () => {
    await exportCsv('inventario', inventoryRows());
    setPhotoNote(photosWarning(products) ?? '');
  };

  // «Esporta con le foto»: ZIP con il CSV (più «Immagini file») e la cartella immagini/ con le foto del dispositivo
  const photoBytes = async (uri: string): Promise<Uint8Array | null> => {
    const inline = dataUrlBytes(uri);
    if (inline) return inline.data;
    try { return base64ToBytes(await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 })); } catch { return null; }
  };
  const exportWithPhotos = async () => {
    try {
      const live = products.filter((p) => !p.deletedAt);
      const files = photoFiles(live);
      const entries: { name: string; data: Uint8Array }[] = [];
      const skipped = new Set<string>();
      for (const f of files) {
        const data = await photoBytes(f.uri);
        if (data && data.length) entries.push({ name: `${ZIP_IMAGES_DIR}${f.name}`, data });
        else skipped.add(f.name); // una foto non più leggibile (blob: scaduto) non ferma l'export
      }
      const csv = `\uFEFF${stringifyCsv(rowsWithImageFiles(inventoryRows(), live, files, skipped))}`;
      const zip = makeZip([{ name: ZIP_CSV_NAME, data: utf8(csv) }, ...entries]);
      const name = `inventario-con-foto_${Date.now()}.zip`;
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: 'application/zip' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const fileUri = FileSystem.documentDirectory + name;
        await FileSystem.writeAsStringAsync(fileUri, bytesToBase64(zip), { encoding: FileSystem.EncodingType.Base64 });
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(fileUri);
        else Alert.alert('Successo', `File salvato in: ${fileUri}`);
      }
      // le foto dei campi Immagini restano fuori dallo ZIP (solo i link http): si dice (revisore DATI)
      const fieldPhotos = localPhotoCount(live).fields;
      setPhotoNote(`ZIP con ${entries.length} foto${skipped.size ? `; ${skipped.size} non più leggibili su questo dispositivo, rimaste fuori` : ''}${fieldPhotos ? `; ${fieldPhotos} foto dei campi personalizzati non incluse` : ''}.`);
    } catch (error) {
      Alert.alert('Errore', 'Impossibile esportare con le foto');
    }
  };
  const exportStockCsv = () => exportCsv('giacenze', stockCsvRows(products, reportLabels));
  const exportMovementsCsv = () => exportCsv('movimenti', movementCsvRows(timeline, products, reportLabels));

  // 26/11: backup su Drive con l'account Google del telefono (prima cercava il permesso del vecchio accesso dal
  // browser, che non c'è più: per questo il pulsante restava spento anche con l'accesso fatto)
  const [lastBackup, setLastBackup] = useState<DriveBackupInfo | null>(null);
  useEffect(() => {
    if (!cloudOrganizationId) { setLastBackup(null); return; }
    void lastDriveBackup(cloudOrganizationId).then(setLastBackup);
  }, [cloudOrganizationId]);
  const backupNow = async () => {
    if (!session || !cloudOrganizationId) {
      Alert.alert('Prima accedi con Google', 'Tocca «Accedi con Google» qui sopra: il backup va nel Drive del tuo account.');
      return;
    }
    setCloudBackupBusy(true);
    try {
      const info = await runDriveBackup(cloudOrganizationId, inventoryRows());
      setLastBackup(info);
      Alert.alert('Backup fatto', 'CSV dell\'inventario e foglio Google nella cartella «Syncro Flow» del tuo Google Drive.',
        info.sheetUrl ? [{ text: 'Apri foglio', onPress: () => void Linking.openURL(info.sheetUrl!) }, { text: 'Chiudi' }] : undefined);
    } catch (error) {
      Alert.alert('Backup non riuscito', error instanceof Error ? error.message : 'Google Drive non ha completato il caricamento.');
    } finally {
      setCloudBackupBusy(false);
    }
  };

  const backupToDrive = async () => {
    const accessToken = (session as any)?.provider_token as string | undefined;
    if (!accessToken || !organizationId) {
      Alert.alert('Google Drive non collegato', 'Accedi di nuovo con Google dopo la configurazione OAuth per autorizzare Drive.');
      return;
    }
    setCloudBackupBusy(true);
    try {
      const values = inventoryRows(); // EXP: stesse righe dell'export (CSV-E5), senza il cestino
      const content = stringifyCsv(values);
      const folderId = await ensureOrganizationDriveFolder(accessToken, organizationId);
      const file = await uploadDriveFile(
        accessToken, folderId, `inventario_${new Date().toISOString().slice(0, 10)}.csv`,
        new Blob([content], { type: 'text/csv;charset=utf-8' }), 'text/csv',
      );
      const sheet = await createGoogleSheetBackup(accessToken, `Inventario ${new Date().toLocaleDateString('it-IT')}`, values.map((row) => row.map((cell) => cell == null ? '' : String(cell))));
      Alert.alert(
        'Backup completato',
        `CSV su Drive${file.webViewLink ? `: ${file.webViewLink}` : ''}\nFoglio Google: ${sheet.spreadsheetUrl}`,
        [{ text: 'Apri foglio', onPress: () => void Linking.openURL(sheet.spreadsheetUrl) }, { text: 'Chiudi' }],
      );
    } catch (error) {
      Alert.alert('Backup non riuscito', error instanceof Error ? error.message : 'Google Drive non ha completato il caricamento.');
    } finally {
      setCloudBackupBusy(false);
    }
  };

  // IMP (DATI): l'import è nella schermata «Importa prodotti» (`settings/import`), con abbinamento e anteprima
  const openImport = () => { if (addPerm.allowed) router.push('/settings/import'); };

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <Backdrop />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: t.spacing.screenPadding,
          paddingBottom: tabBarSpace + 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Impostazioni</Text>
        </View>



        {/* ASPETTO: stile dell'app, scelto su questo dispositivo */}
        <Text style={styles.sectionTitle}>Aspetto</Text>

        <Pressable
          style={styles.settingRow}
          onPress={() => router.push('/settings/appearance')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#EC4899' }]}>
              <AppIcon name="palette" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Aspetto</Text>
              <Text style={styles.settingDescription}>
                Stile: {t.name}
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        {/* 3/12: i permessi del telefono, con un tasto per riga che apre la pagina giusta (vale per ogni telefono) */}
        {permissionsAvailable && (
        <Pressable
          style={styles.settingRow}
          onPress={() => router.push('/settings/permissions')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#10B981' }]}>
              <AppIcon name="verified-user" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Permessi e autorizzazioni</Text>
              <Text style={styles.settingDescription}>
                Notifiche, bolla, microfono, fotocamera, NFC: cosa è attivo
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>
        )}

        {/* CONFIGURAZIONE HARDWARE E GS1 - NEW */}
        <Text style={styles.sectionTitle}>Configurazione hardware</Text>
        <PermissionNote text={settingsPerm.reason} />
        <Dimmed off={!settingsPerm.allowed}>

        <Pressable
          style={styles.settingRow}
          onPress={() => openSetting('/settings/gs1-config')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#F59E0B' }]}>
              <AppIcon name="link" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>GS1 Digital Link</Text>
              <Text style={styles.settingDescription}>
                Configura lo standard URL per i prodotti
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        <Pressable
          style={styles.settingRow}
          onPress={() => openSetting('/settings/hardware')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#3B82F6' }]}>
              <AppIcon name="settings-cell" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Scanner & NFC</Text>
              <Text style={styles.settingDescription}>
                Preferenze lettura/scrittura hardware
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        {/* 30/11: suoni dei palmari, uno per evento e per passo delle automazioni */}
        <Pressable
          style={styles.settingRow}
          onPress={() => openSetting('/settings/sounds')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#EC4899' }]}>
              <AppIcon name="volume-up" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Suoni e notifiche</Text>
              <Text style={styles.settingDescription}>
                Toni, suonerie e a quale evento vanno
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        </Dimmed>

        {/* GESTIONE INVENTARIO */}
        <Text style={styles.sectionTitle}>Gestione inventario</Text>
        <PermissionNote text={settingsPerm.reason} />
        <Dimmed off={!settingsPerm.allowed}>

        <Pressable
          style={styles.settingRow}
          onPress={() => openSetting('/settings/folders')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#3B82F6' }]}>
              <AppIcon name="folder" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Categorie</Text>
              <Text style={styles.settingDescription}>
                Categorie e sottocategorie dei prodotti
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        <Pressable
          style={styles.settingRow}
          onPress={() => openSetting('/settings/fields')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#10B981' }]}>
              <AppIcon name="tune" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Campi Personalizzati</Text>
              <Text style={styles.settingDescription}>
                Aggiungi e riordina campi prodotto
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        {/* MOD1 (ticket 24): il Layout Builder è la scheda Modulo di Campi Personalizzati; 27/11 la voce torna qui */}
        <Pressable
          style={styles.settingRow}
          onPress={() => openSetting('/settings/layout-builder')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#6366F1' }]}>
              <AppIcon name="dashboard-customize" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Layout Builder</Text>
              <Text style={styles.settingDescription}>
                Modelli del modulo, campi, sezioni e grandezze
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        {/* 30/11: i Modelli di settore sono nel Layout Builder (pulsante «Modello»), qui non c'è più il doppione */}

        <Pressable
          style={styles.settingRow}
          onPress={() => openSetting('/settings/trash')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#EF4444' }]}>
              <AppIcon name="delete" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Cestino</Text>
              <Text style={styles.settingDescription}>
                Recupera o elimina prodotti cancellati
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        <Pressable
          style={styles.settingRow}
          onPress={() => openSetting('/settings/locations')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: t.colors.accent }]}>
              <AppIcon name="location-on" size={24} color={t.colors.onAccent} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Gestisci Posizioni</Text>
              <Text style={styles.settingDescription}>
                Modifica locazioni disponibili
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        {/* Scaffali (S1a): dentro le posizioni, generici o di una categoria */}
        <Pressable
          style={styles.settingRow}
          onPress={() => openSetting('/settings/shelves')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: t.colors.accent }]}>
              <AppIcon name="shelves" size={24} color={t.colors.onAccent} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Scaffali</Text>
              <Text style={styles.settingDescription}>
                Dentro le posizioni, generici o di una categoria
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        {/* C2 (ticket 21): i valori di «Tipo di pelle» si gestiscono solo da Campi Personalizzati (matita del campo) */}
        <Pressable
          style={styles.settingRow}
          onPress={() => openSetting('/settings/contacts')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: t.colors.accent }]}>
              <AppIcon name="people" size={24} color={t.colors.onAccent} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Fornitori e clienti</Text>
              <Text style={styles.settingDescription}>
                Contatti da scegliere nei carichi e negli scarichi
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>


        </Dimmed>

        {/* CONDIVISIONE */}
        <Text style={styles.sectionTitle}>Condivisione</Text>
        <PermissionNote text={settingsPerm.reason} />
        <Dimmed off={!settingsPerm.allowed}>

        <Pressable
          style={styles.settingRow}
          onPress={() => openSetting('/settings/share')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#06B6D4' }]}>
              <AppIcon name="share" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Configurazione Condivisione</Text>
              <Text style={styles.settingDescription}>
                Personalizza info condivise Cliente/Professionista
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        </Dimmed>

        {/* ALERT E NOTIFICHE */}
        <Text style={styles.sectionTitle}>Alert e notifiche</Text>

        <Pressable
          style={styles.settingRow}
          onPress={() => showComingSoon('Configurazione alert manutenzione')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#F59E0B' }]}>
              <AppIcon name="notifications" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Alert Prodotti Dormienti</Text>
              <Text style={styles.settingDescription}>
                Soglia: 6 mesi senza movimenti
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        <Pressable
          style={styles.settingRow}
          onPress={() => showComingSoon('Configurazione suggerimenti AI')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#8B5CF6' }]}>
              <AppIcon name="auto-awesome" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Suggerimenti AI</Text>
              <Text style={styles.settingDescription}>
                Consigli automatici per prodotti in magazzino
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        {/* DATI E BACKUP */}
        <Text style={styles.sectionTitle}>Dati e backup</Text>

        <Pressable
          style={styles.settingRow}
          onPress={exportToCSV}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#10B981' }]}>
              <AppIcon name="file-download" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Esporta Inventario</Text>
              <Text style={styles.settingDescription}>
                Esporta CSV completo, apribile anche in Excel
              </Text>
              {/* 26/11: quante foto hanno già il link (il CSV porta solo quelle online) */}
              {photos.total > 0 ? (
                <Text style={styles.settingDescription}>
                  {photos.online === photos.total
                    ? `Foto online con link: ${photos.total} su ${photos.total}`
                    : `Foto online con link: ${photos.online} su ${photos.total} (le altre si caricano con la connessione)`}
                </Text>
              ) : null}
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        {/* EXP (DATI): il CSV più la cartella immagini/ in un file ZIP, per il sito o un gestionale */}
        <Pressable style={styles.settingRow} onPress={() => void exportWithPhotos()}>
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#10B981' }]}>
              <AppIcon name="photo-library" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Esporta con le foto</Text>
              <Text style={styles.settingDescription}>
                ZIP con il CSV e la cartella immagini, per il sito o un gestionale
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>
        {photoNote ? <Text style={styles.exportNote} testID="export-avviso">{photoNote}</Text> : null}
        <Text style={styles.exportNote}>Per avere i link delle foto serve il cloud (in arrivo)</Text>

        <Pressable style={styles.settingRow} onPress={exportStockCsv}>
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: t.colors.accent }]}>
              <AppIcon name="inventory" size={24} color={t.colors.onAccent} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Esporta giacenze</Text>
              <Text style={styles.settingDescription}>
                CSV con quantità per posizione e articoli sotto scorta
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        <Pressable style={styles.settingRow} onPress={exportMovementsCsv}>
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: t.colors.accent }]}>
              <AppIcon name="swap-vert" size={24} color={t.colors.onAccent} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Esporta movimenti</Text>
              <Text style={styles.settingDescription}>
                CSV di carichi, scarichi, trasferimenti e rettifiche
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        <PermissionNote text={addPerm.reason} />
        <Dimmed off={!addPerm.allowed}>
        <Pressable style={styles.settingRow} onPress={openImport}>
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#8B5CF6' }]}>
              <AppIcon name="file-upload" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Importa prodotti CSV</Text>
              <Text style={styles.settingDescription}>
                CSV o ZIP con le foto: abbini le colonne e vedi l'anteprima
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        </Dimmed>

        {/* 26/11: account Google del telefono, facoltativo. Con l'account: copia nel cloud del negozio, foto nella sua
            cartella e sincronizzazione con gli altri telefoni dello stesso account. Solo sul telefono. */}
        {!LOGIN_ENABLED && googleAccountAvailable ? (
          <Pressable
            style={styles.settingRow}
            onPress={() => {
              if (!session) { void connectGoogle(); return; }
              Alert.alert('Esci dall’account?', `${user?.email || 'Google'}\n\nI prodotti restano sul telefono; non si sincronizzano più finché non rientri.`, [
                { text: 'Annulla', style: 'cancel' },
                { text: 'Esci', style: 'destructive', onPress: () => void signOut() },
              ]);
            }}
            accessibilityRole="button"
            accessibilityLabel={session ? 'Account Google collegato' : 'Accedi con Google'}
          >
            <View style={styles.settingLeft}>
              <View style={[styles.iconContainer, { backgroundColor: '#4285F4' }]}>
                <AppIcon name="account-circle" size={24} color={t.colors.onData} />
              </View>
              <View style={styles.settingContent}>
                <Text style={styles.settingTitle}>
                  {accountBusy ? 'Accesso in corso…' : session ? (user?.email || 'Account Google') : 'Accedi con Google'}
                </Text>
                <Text style={styles.settingDescription}>
                  {session
                    ? (cloudOrganizationId ? 'Prodotti e foto salvati nel tuo cloud. Tocca per uscire.' : 'Collegamento al cloud in corso…')
                    : 'Usa l’account Google del telefono: prodotti e foto nel tuo cloud, anche su altri telefoni'}
                </Text>
              </View>
            </View>
            <AppIcon name={session ? 'logout' : 'chevron-right'} size={22} color={t.colors.textSecondary} />
          </Pressable>
        ) : null}

        {/* ACC1 (AR12): col login spento la voce resta, attenuata e senza effetto, con il motivo */}
        <Pressable
          style={[styles.settingRow, !LOGIN_ENABLED && !session && styles.settingRowOff]}
          onPress={() => {
            if (cloudBackupBusy) return;
            if (LOGIN_ENABLED) void backupToDrive();
            else void backupNow();
          }}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#3B82F6' }]}>
              <AppIcon name="cloud-upload" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>{cloudBackupBusy ? 'Backup in corso…' : 'Backup Google Drive'}</Text>
              <Text style={styles.settingDescription}>
                {LOGIN_ENABLED ? 'Copia privata di CSV, fogli, foto e allegati'
                  : !session ? 'Prima accedi con Google qui sopra'
                    : lastBackup ? `Ultimo backup: ${backupWhen(lastBackup.at)} · da solo una volta al giorno. Tocca per rifarlo ora`
                      : 'Ancora nessun backup: tocca per salvare CSV e foglio nel tuo Drive (poi da solo ogni giorno)'}
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        {LOGIN_ENABLED && <Pressable
          style={styles.settingRow}
          onPress={() => Alert.alert('Esci dall’account?', user?.email || 'Google', [
            { text: 'Annulla', style: 'cancel' },
            { text: 'Esci', style: 'destructive', onPress: () => void signOut() },
          ])}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#52525B' }]}>
              <AppIcon name="account-circle" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>{user?.email || 'Account Google'}</Text>
              <Text style={styles.settingDescription}>Esci da questo profilo</Text>
            </View>
          </View>
          <AppIcon name="logout" size={22} color={t.colors.textSecondary} />
        </Pressable>}

        {/* PERSONE E TELEFONI (ACC1, ticket 32): due voci, lo stato nel sottotitolo (AR09, AR13) */}
        <Text style={styles.sectionTitle}>Persone e telefoni</Text>

        {/* OP2 (2/12): il team del titolare e il collegamento dei telefoni (Wi-Fi del negozio e internet) */}
        <Pressable
          style={styles.settingRow}
          onPress={() => router.push('/team')}
          testID="impostazioni-team"
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#8B5CF6' }]}>
              <AppIcon name="connect-without-contact" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Team e collegamento</Text>
              <Text style={styles.settingDescription}>{teamSubtitle}</Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        <Pressable
          style={styles.settingRow}
          onPress={() => router.push('/settings/access')}
        >
          <View style={styles.settingLeft}>
            <View style={[styles.iconContainer, { backgroundColor: '#8B5CF6' }]}>
              <AppIcon name="badge" size={24} color={t.colors.onData} />
            </View>
            <View style={styles.settingContent}>
              <Text style={styles.settingTitle}>Accesso</Text>
              <Text style={styles.settingDescription}>
                {profileSubtitle(profile)}
              </Text>
            </View>
          </View>
          <AppIcon name="chevron-right" size={24} color={t.colors.textSecondary} />
        </Pressable>

        {/* INFO */}
        <Text style={styles.sectionTitle}>Info</Text>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>Syncro Flow</Text>
          <Text style={styles.infoVersion}>Versione 1.0.0</Text>
          <Text style={styles.infoDescription}>
            Sistema di gestione inventario professionale per pellicce di lusso
          </Text>
          <View style={styles.infoDivider} />
          <Text style={styles.infoLabel}>{LOGIN_ENABLED ? 'Spazio di lavoro sicuro' : 'Dove stanno i dati'}</Text>
          <Text style={styles.infoText}>
            {LOGIN_ENABLED
              ? 'Prodotti e impostazioni inventario sono separati per organizzazione. La cache locale permette di continuare offline; la sincronizzazione avviene con Supabase.'
              : 'Prodotti e impostazioni restano su questo telefono (o in questo browser). La copia nel cloud arriverà con gli account.'}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => ({
  container: {
    flex: 1,
    backgroundColor: t.colors.background,
  },
  header: {
    paddingTop: 20,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: t.title.size,
    fontWeight: t.title.weight,
    letterSpacing: t.title.tracking,
    color: t.colors.textPrimary,
  },
  sectionTitle: {
    ...t.typography.sectionHeader,
    lineHeight: 18,
    marginTop: 24,
    marginBottom: 10,
    ...(t.section.line ? { paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: t.section.line } : null),
  },
  settingRow: {
    ...cardSurface(t),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    marginBottom: 10,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: t.radius.iconWrap,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    ...t.typography.cardTitle,
    fontSize: 15,
    fontWeight: t.weights.strong,
    marginBottom: 2,
  },
  settingDescription: {
    ...t.typography.caption,
    fontSize: 12,
  },
  infoCard: {
    ...cardSurface(t),
    padding: 20,
    marginBottom: 16,
  },
  infoTitle: {
    ...t.typography.cardTitle,
    fontSize: 20,
    fontWeight: t.title.weight,
    letterSpacing: t.title.tracking,
    marginBottom: 4,
  },
  infoVersion: {
    ...t.typography.caption,
    fontSize: 13,
    marginBottom: 12,
  },
  infoDescription: {
    ...t.typography.body,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  infoDivider: {
    height: 1,
    backgroundColor: t.colors.borderLight,
    marginVertical: 16,
  },
  infoLabel: {
    ...t.typography.sectionHeader,
    fontSize: 12,
    marginBottom: 8,
  },
  infoText: {
    ...t.typography.caption,
    fontSize: 13,
    lineHeight: 18,
  },
  settingRowOff: { opacity: 0.55 },
  // EXP (DATI): avviso delle foto non esportate e riga del cloud
  exportNote: { ...t.typography.caption, fontSize: 12, lineHeight: 17, marginTop: -4, marginBottom: 10, paddingHorizontal: 4 },
}));
