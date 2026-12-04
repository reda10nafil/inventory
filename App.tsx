// FurInventory Pro - Root App (ejected from expo-router)
// Estratto da app/_layout.tsx:1 — mantiene identici provider + BatteryMonitor + theme
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, View } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import * as NavigationBar from 'expo-navigation-bar';
import { DefaultTheme, NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import type { Theme as NavigationTheme } from '@react-navigation/native';
import { InventoryProvider } from './contexts/InventoryContext';
import { LocationsProvider } from './contexts/LocationsContext';
import { FurTypesProvider } from './contexts/FurTypesContext';
import { ContactsProvider } from './contexts/ContactsContext';
import { ShelvesProvider } from './contexts/ShelvesContext';
import { CustomFieldsProvider } from './contexts/CustomFieldsContext';
import { LayoutProvider } from './contexts/LayoutContext';
import { AutomationsProvider } from './contexts/AutomationsContext';
import { GS1ConfigProvider } from './contexts/GS1ConfigContext';
import { HardwareConfigProvider } from './contexts/HardwareConfigContext';
import { ProfileProvider } from './contexts/ProfileContext';
import { StoreNetworkProvider } from './contexts/StoreNetworkContext';
import { ChatProvider } from './contexts/ChatContext';
import { soundService } from './services/SoundService';
import RootNavigator from './src/navigation/RootNavigator';
import { linking } from './src/navigation/linking';
import { AuthProvider, LOGIN_ENABLED, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import AuthScreen from './src/screens/AuthScreen';
import { markTouch } from './src/services/sync/hub';
import { showInfoNotice } from './src/services/chat/notify';
import { PermissionsPrompt } from './src/screens/settings/PermissionsScreen';
import { AutoBackup } from './src/services/autoBackup';
import { NetHistoryRecorder } from './src/services/sync/netHistory';
import { applyPendingRestore } from './utils/backupService';
import { setRestartHandler } from './utils/appRestart';
import { logPage, logTouch } from './utils/activityLog';

// registro: la prima pagina (anche quella aperta da un link a app chiusa) non passa da onStateChange
const navRef = createNavigationContainerRef();
import type { GestureResponderEvent } from 'react-native';

// BatteryMonitor — Fase 4: expo-battery -> react-native-device-info
import * as Battery from './src/lib/battery';
import { Text, fontStyle } from './components/ui/Text';
import { FeedbackHost } from './components/ui/Feedback';
import { makeStyles, useTheme } from './contexts/ThemeContext';
import type { AppTheme } from './constants/themes';

function BatteryMonitor() {
  // 3/12: prima suonava ogni minuto finché la batteria restava sotto il 15%, senza dire perché (l'utente sentiva il
  // doppio beep a 3000 Hz e non sapeva da dove venisse). Ora suona una volta sotto il 15%, poi al 10% e al 5%, e
  // insieme compare l'avviso «Batteria bassa» tra le notifiche. Il suono si sceglie in Suoni e notifiche › Avvisi del
  // telefono. Col caricatore attaccato o sopra il 15% si riparte da capo.
  const lastStep = useRef<number | null>(null);

  useEffect(() => {
    const checkBattery = async () => {
      try {
        if (!Battery) return;
        const level = await Battery.getBatteryLevelAsync();
        const state = await Battery.getBatteryStateAsync();
        const charging = state === Battery.BatteryState.CHARGING || state === Battery.BatteryState.FULL;
        if (level <= 0 || level >= 0.15 || charging) { lastStep.current = null; return; }
        const step = level < 0.05 ? 5 : level < 0.1 ? 10 : 15;
        if (lastStep.current !== null && step >= lastStep.current) return;
        lastStep.current = step;
        void soundService.playBatteryLow();
        void showInfoNotice('battery', 'Batteria bassa', `Batteria al ${Math.round(level * 100)}%: attacca il caricatore.`);
      } catch (err) {}
    };

    void checkBattery();
    const interval = setInterval(checkBattery, 15000);
    return () => clearInterval(interval);
  }, []);

  return null;
}

// Tema di React Navigation costruito dallo stile attivo: intestazioni native, fondo delle schermate, barra.
function navigationTheme(t: AppTheme): NavigationTheme {
  return {
    dark: t.dark,
    colors: {
      primary: t.colors.accent,
      background: t.colors.background,
      card: t.colors.backgroundSecondary,
      text: t.colors.textPrimary,
      border: t.colors.border,
      notification: t.colors.notification,
    },
    fonts: t.font.family
      ? {
          regular: fontStyle(t, '400') as NavigationTheme['fonts']['regular'],
          medium: fontStyle(t, '500') as NavigationTheme['fonts']['medium'],
          bold: fontStyle(t, '600') as NavigationTheme['fonts']['bold'],
          heavy: fontStyle(t, '700') as NavigationTheme['fonts']['heavy'],
        }
      : DefaultTheme.fonts,
  };
}

// Barre del sistema e fondo della pagina web secondo lo stile (chiaro o scuro). Con edge-to-edge su Android la
// barra di navigazione è trasparente: si cambia solo il colore dei pulsanti. Non provato su un telefono.
function SystemBars() {
  const t = useTheme();
  useEffect(() => {
    if (Platform.OS === 'android') {
      try { NavigationBar.setStyle(t.dark ? 'dark' : 'light'); } catch {}
    }
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.body.style.backgroundColor = t.colors.background;
      // anche gli elementi HTML scritti a mano (zona di trascinamento del CSV) usano il carattere dello stile
      document.body.style.fontFamily = fontStyle(t).fontFamily ?? 'system-ui, sans-serif';
    }
  }, [t]);
  return <StatusBar style={t.dark ? 'light' : 'dark'} />;
}

function SignedInApp() {
  const { session, organizationId, loading, authError, signOut } = useAuth();
  const t = useTheme();
  const styles = useStyles();
  const navTheme = React.useMemo(() => navigationTheme(t), [t]);

  if (loading || (session && !organizationId && !authError)) {
    return <View style={styles.center}><ActivityIndicator color={t.colors.accent} /><Text style={styles.loadingText}>Caricamento spazio di lavoro…</Text></View>;
  }
  if (!session && LOGIN_ENABLED) return <AuthScreen />;
  if (!organizationId) return <View style={styles.center}>
    <Text style={styles.loadingText}>{authError || 'Impossibile aprire lo spazio di lavoro.'}</Text>
    <Pressable onPress={() => void signOut()}><Text style={styles.signOut}>Esci e riprova</Text></Pressable>
  </View>;

  return (
    <AutomationsProvider key={organizationId}>
      <LocationsProvider>
        <FurTypesProvider>
        <ContactsProvider>
        {/* Scaffali (S1a) sopra l'inventario: InventoryProvider li legge per tenere lo scaffale nella posizione */}
        <ShelvesProvider>
        <CustomFieldsProvider>
          <LayoutProvider>
            <HardwareConfigProvider>
              <GS1ConfigProvider>
                {/* ACC1: profilo e permessi di questo telefono; l'inventario ne prende l'autore degli eventi */}
                <ProfileProvider>
                <InventoryProvider>
                  <BatteryMonitor />
                  {/* ticket 59: backup completo da solo all'apertura e al ritorno in primo piano, se è il momento */}
                  <AutoBackup space={organizationId} />
                  {/* rete del team: picchi del carico per ora, per lo storico di «Rete del team» (4/12) */}
                  <NetHistoryRecorder />
                  {/* RETE0: la connessione della Rete del negozio vive sopra la navigazione (nome del telefono dal profilo) */}
                  <StoreNetworkProvider>
                  {/* CHAT2 (ticket 37): la chat cifrata vive sopra la navigazione (messaggi anche a Chat chiusa, non letti in Home) */}
                  <ChatProvider>
                  <NavigationContainer ref={navRef} linking={linking as any} fallback={null} theme={navTheme} onReady={() => logPage(navRef.getRootState(), true)} onStateChange={(state) => logPage(state)}>
                    <RootNavigator />
                  </NavigationContainer>
                  {/* 3/12: alla prima apertura dopo installazione o aggiornamento, i permessi che mancano */}
                  <PermissionsPrompt />
                  </ChatProvider>
                  </StoreNetworkProvider>
                </InventoryProvider>
                </ProfileProvider>
              </GS1ConfigProvider>
            </HardwareConfigProvider>
          </LayoutProvider>
        </CustomFieldsProvider>
        </ShelvesProvider>
        </ContactsProvider>
        </FurTypesProvider>
      </LocationsProvider>
    </AutomationsProvider>
  );
}

// Ticket 59: un ripristino in attesa si applica qui, prima che stile, account e dati vengano caricati. Sul telefono
// `restartApp()` smonta tutto, aspetta che le ultime scritture finiscano, applica e rimonta (sul web ricarica la pagina).
function RestoreGate({ children }: { children: React.ReactNode }) {
  const [generation, setGeneration] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => setRestartHandler(() => { setReady(false); setGeneration((g) => g + 1); }), []);
  useEffect(() => {
    if (ready) return;
    let alive = true;
    void (async () => {
      if (generation > 0) await new Promise((r) => setTimeout(r, 800));
      try { await applyPendingRestore(); } catch { /* resta l'app com'era */ }
      if (alive) setReady(true);
    })();
    return () => { alive = false; };
  }, [ready, generation]);
  if (!ready) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator /></View>;
  return <React.Fragment key={generation}>{children}</React.Fragment>;
}

// 3/12: ogni tocco nel registro attività (coordinate e pagina) e per la misura della rete del team
const onTouchEnd = (e: GestureResponderEvent) => {
  markTouch();
  logTouch(e.nativeEvent.pageX, e.nativeEvent.pageY);
};

export default function App() {
  // l'ultimo tocco sullo schermo: da lì parte la misura «dal tocco allo schermo» della rete del team (mappa 6)
  // 3/12: SafeAreaProvider senza `initialMetrics` non mostra niente finché il telefono non gli manda i margini dello
  // schermo. Riaperta l'app dopo averla chiusa dalle recenti (processo ancora vivo) restava bianca (Poco).
  return <GestureHandlerRootView style={{ flex: 1 }} onTouchEndCapture={onTouchEnd}><SafeAreaProvider initialMetrics={initialWindowMetrics}><RestoreGate><ThemeProvider><SystemBars /><AuthProvider><SignedInApp /></AuthProvider><FeedbackHost /></ThemeProvider></RestoreGate></SafeAreaProvider></GestureHandlerRootView>;
}

const useStyles = makeStyles((t) => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: t.colors.background },
  loadingText: { color: t.colors.textSecondary, marginTop: 12, textAlign: 'center' },
  signOut: { color: t.colors.accentInk, marginTop: 20, fontWeight: '600' },
}));
