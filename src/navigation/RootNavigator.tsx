import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import TabsNavigator from './TabsNavigator';
import { useTheme } from '../../contexts/ThemeContext';

// Import screens from src/screens (copied)
import ScannerScreen from '../screens/ScannerScreen';
import ScannerActionScreen from '../screens/ScannerActionScreen';
import ProductDetailScreen from '../screens/product/DetailScreen';
import ProductEditScreen from '../screens/product/EditScreen';
import NotFoundScreen from '../screens/NotFoundScreen';
import NfcOpenScreen from '../screens/NfcOpenScreen';

import LocationsScreen from '../screens/settings/LocationsScreen';
import ContactsScreen from '../screens/settings/ContactsScreen';
import ShelvesScreen from '../screens/settings/ShelvesScreen';
import FieldsScreen from '../screens/settings/FieldsScreen';
import FoldersScreen from '../screens/settings/FoldersScreen';
import FieldsTabsScreen from '../screens/settings/FieldsTabsScreen';
import Gs1ConfigScreen from '../screens/settings/Gs1ConfigScreen';
import HardwareScreen from '../screens/settings/HardwareScreen';
import SoundsScreen from '../screens/settings/SoundsScreen';
import TrashScreen from '../screens/settings/TrashScreen';
import ShareScreen from '../screens/settings/ShareScreen';
import SectorTemplatesScreen from '../screens/settings/SectorTemplatesScreen';
import AutomationBuilderScreen from '../screens/settings/AutomationBuilderScreen';
import StoreNetworkScreen from '../screens/settings/StoreNetworkScreen';
import AccessScreen from '../screens/settings/AccessScreen';
import AppearanceScreen from '../screens/settings/AppearanceScreen';
import PermissionsScreen from '../screens/settings/PermissionsScreen';
import ImportScreen from '../screens/settings/ImportScreen'; // IMP (DATI)
import BackupScreen from '../screens/settings/BackupScreen'; // ticket 59
// CHAT2 (ticket 37): la chat vera, al posto della demo di prima (ChatScreen)
import ChatListScreen from '../screens/chat/ChatListScreen';
import ChatThreadScreen from '../screens/chat/ChatThreadScreen';
// OP2 (2/12): il collegamento a due col QR della chat è sostituito dall'invito nel team
import TeamScreen from '../screens/team/TeamScreen';
import TeamNetworkScreen from '../screens/team/TeamNetworkScreen';
import { SpeedTestScreenHost } from '../screens/team/SpeedTestScreenHost';
import { TravelScreenHost } from '../screens/team/TravelScreenHost';
import ChatGroupScreen from '../screens/chat/ChatGroupScreen';

import AutomationFlowScreen from '../screens/automations/AutomationFlowScreen';
import CustomRunnerScreen from '../screens/automations/CustomRunnerScreen';
import AuditScreen from '../screens/automations/AuditScreen';
import BatchMoveScreen from '../screens/automations/BatchMoveScreen';
import ScanSellScreen from '../screens/automations/ScanSellScreen';
import QuickTagScreen from '../screens/automations/QuickTagScreen';
import CountScreen from '../screens/automations/CountScreen';

export type RootStackParamList = {
  '(tabs)': undefined;
  Scanner: undefined;
  ScannerAction: { type?: string; id?: string; productId?: string; library?: string } | undefined;
  ProductDetail: { id: string };
  ProductEdit: { id: string };
  SettingsLocations: undefined;
  SettingsCategories: undefined;
  SettingsContacts: undefined;
  SettingsShelves: undefined;
  SettingsFields: undefined;
  SettingsFolders: undefined;
  SettingsLayoutBuilder: undefined;
  SettingsGs1: undefined;
  SettingsHardware: undefined;
  SettingsSounds: undefined;
  SettingsTrash: undefined;
  SettingsShare: undefined;
  SettingsSector: undefined;
  SettingsTeam: undefined;
  SettingsNetwork: undefined;
  SettingsAccess: undefined;
  SettingsAppearance: undefined;
  SettingsPermissions: undefined;
  SettingsImport: undefined; // IMP (DATI)
  SettingsBackup: undefined; // ticket 59
  Chat: undefined;
  ChatThread: { id: string };
  ChatPair: { code?: string } | undefined;
  Team: { code?: string } | undefined;
  TeamJoin: { code?: string } | undefined;
  TeamNetwork: undefined;
  TeamSpeed: { demo?: string } | undefined;
  TeamTravel: { demo?: string } | undefined;
  ChatGroup: { id?: string } | undefined;
  SettingsAutomationBuilder: { editId?: string } | undefined;
  AutomationFlow: { id: string } | undefined;
  CustomRunner: { id: string } | undefined;
  Audit: undefined;
  BatchMove: undefined;
  ScanSell: undefined;
  QuickTag: undefined;
  Count: undefined;
  /** 3/12: tag avvicinato ad app chiusa (`syncroflow://nfc?uid=…&text=…`, da MainActivity) */
  NfcOpen: { uid?: string; text?: string; t?: string } | undefined;
  NotFound: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const t = useTheme();
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        // Intestazioni native (lavoro L6): fondo dello stile, frecce d'accento, titolo come i testi; carattere e
        // filetto sotto (`border`) vengono dal tema di navigazione di App.tsx
        headerStyle: { backgroundColor: t.colors.background },
        headerTintColor: t.colors.accentInk,
        headerTitleStyle: { color: t.colors.textPrimary },
        // IND-P7 (ticket 28): la freccia nativa non prende più il nome della schermata sotto («(tabs), back»,
        // «Scanner, back»); sul web cambia l'etichetta accessibile e il testo non si vede, su iOS si legge «Indietro»
        headerBackTitle: 'Indietro',
      }}
    >
      <Stack.Screen name="(tabs)" component={TabsNavigator} options={{ headerShown: false }} />
      <Stack.Screen name="Scanner" component={ScannerScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="ScannerAction"
        component={ScannerActionScreen}
        options={{
          presentation: 'modal',
          headerShown: true,
          headerTitle: 'Azione Rapida',
        }}
      />
      <Stack.Screen name="ProductDetail" component={ProductDetailScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ProductEdit" component={ProductEditScreen} options={{ headerShown: false }} />
      <Stack.Screen name="SettingsLocations" component={LocationsScreen} options={{ headerShown: true, headerTitle: 'Gestisci Posizioni' }} />
      {/* C2 (ticket 21): l'indirizzo di Impostazioni › Tipi di pelle (M01) apre Campi Personalizzati con i valori di
          «Tipo di pelle» aperti (FieldsScreen guarda il nome della schermata); la voce non è più in Impostazioni */}
      <Stack.Screen name="SettingsCategories" component={FieldsScreen} options={{ headerShown: true, headerTitle: 'Campi Personalizzati' }} />
      <Stack.Screen name="SettingsContacts" component={ContactsScreen} options={{ headerShown: true, headerTitle: 'Fornitori e clienti' }} />
      <Stack.Screen name="SettingsShelves" component={ShelvesScreen} options={{ headerShown: true, headerTitle: 'Scaffali' }} />
      <Stack.Screen name="SettingsFields" component={FieldsTabsScreen} options={{ headerShown: true, headerTitle: 'Campi Personalizzati' }} />
      <Stack.Screen name="SettingsFolders" component={FoldersScreen} options={{ headerShown: true, headerTitle: 'Categorie' }} />
      {/* MOD1 (ticket 24): l'indirizzo di «Configura Layout Aggiungi» apre Campi Personalizzati sulla scheda Modulo */}
      <Stack.Screen name="SettingsLayoutBuilder" component={FieldsTabsScreen} options={{ headerShown: true, headerTitle: 'Campi Personalizzati' }} />
      <Stack.Screen name="SettingsGs1" component={Gs1ConfigScreen} options={{ headerShown: true, headerTitle: 'GS1 Digital Link' }} />
      <Stack.Screen name="SettingsHardware" component={HardwareScreen} options={{ headerShown: true, headerTitle: 'Scanner e NFC' }} />
      <Stack.Screen name="SettingsSounds" component={SoundsScreen} options={{ headerShown: true, headerTitle: 'Suoni e notifiche' }} />
      <Stack.Screen name="SettingsAppearance" component={AppearanceScreen} options={{ headerShown: true, headerTitle: 'Aspetto' }} />
      <Stack.Screen name="SettingsPermissions" component={PermissionsScreen} options={{ headerShown: true, headerTitle: 'Permessi e autorizzazioni' }} />
      <Stack.Screen name="SettingsTrash" component={TrashScreen} options={{ headerShown: false }} />
      <Stack.Screen name="SettingsShare" component={ShareScreen} options={{ headerShown: false }} />
      <Stack.Screen name="SettingsSector" component={SectorTemplatesScreen} options={{ headerShown: false }} />
      {/* RETE0 (ticket 32): Rete del negozio; `settings/team` resta come indirizzo vecchio verso la stessa schermata */}
      <Stack.Screen name="SettingsNetwork" component={StoreNetworkScreen} options={{ headerShown: true, headerTitle: 'Rete locale', title: 'Rete locale' }} />
      <Stack.Screen name="SettingsTeam" component={StoreNetworkScreen} options={{ headerShown: true, headerTitle: 'Rete locale', title: 'Rete locale' }} />
      {/* ACC1 (ticket 32): profilo dell'operatore, account onesto, ruoli e permessi di questo telefono */}
      <Stack.Screen name="SettingsAccess" component={AccessScreen} options={{ headerShown: true, headerTitle: 'Accesso' }} />
      {/* IMP (DATI, ticket 26): Impostazioni › Dati e backup › Importa prodotti */}
      <Stack.Screen name="SettingsBackup" component={BackupScreen} options={{ headerShown: true, headerTitle: 'Backup e ripristino', title: 'Backup e ripristino' }} />
      <Stack.Screen name="SettingsImport" component={ImportScreen} options={{ headerShown: true, headerTitle: 'Importa prodotti', title: 'Importa prodotti' }} />
      <Stack.Screen name="Chat" component={ChatListScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ChatThread" component={ChatThreadScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ChatPair" component={TeamScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Team" component={TeamScreen} options={{ headerShown: false }} />
      <Stack.Screen name="TeamJoin" component={TeamScreen} options={{ headerShown: false }} />
      <Stack.Screen name="TeamNetwork" component={TeamNetworkScreen} options={{ headerShown: false }} />
      <Stack.Screen name="TeamSpeed" component={SpeedTestScreenHost} options={{ headerShown: false }} />
      <Stack.Screen name="TeamTravel" component={TravelScreenHost} options={{ headerShown: false }} />
      <Stack.Screen name="ChatGroup" component={ChatGroupScreen} options={{ headerShown: false }} />
      <Stack.Screen name="SettingsAutomationBuilder" component={AutomationBuilderScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AutomationFlow" component={AutomationFlowScreen} options={{ headerShown: false }} />
      <Stack.Screen name="CustomRunner" component={CustomRunnerScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Audit" component={AuditScreen} options={{ headerShown: false }} />
      <Stack.Screen name="BatchMove" component={BatchMoveScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ScanSell" component={ScanSellScreen} options={{ headerShown: false }} />
      <Stack.Screen name="QuickTag" component={QuickTagScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Count" component={CountScreen} options={{ headerShown: false }} />
      <Stack.Screen name="NfcOpen" component={NfcOpenScreen} getId={({ params }) => params?.t} options={{ headerShown: false, animation: 'none' }} />
      <Stack.Screen name="NotFound" component={NotFoundScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
}
