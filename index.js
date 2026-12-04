// 4/12: i timer che non si fermano a schermo spento, prima di ogni altro modulo dell'app (`utils/bgTimers.ts`)
import './utils/installBgTimers';
import { Alert, AppRegistry, Platform } from 'react-native';
import App from './App';
import { installWebAlert } from './utils/webAlert';
import { installActivityLog } from './utils/activityLog';

// 3/12: registro attività (errori, stato, link, rete, battito dei timer): prima di tutto il resto
installActivityLog();

// Sul web Alert.alert di react-native-web è vuoto: conferme e avvisi diventano finestre del browser.
if (Platform.OS === 'web') installWebAlert(Alert, window);

// Package android: com.redako35.syncroflow, scheme syncroflow://
// MainActivity getMainComponentName = "main" (expo legacy) — mantenuto per compatibilità Fase 1-5
// In Fase 5 verrà allineato a "SyncroFlow" se necessario
if (Platform.OS === 'web') {
  // Sul web registerRootComponent monta l'app nel DOM (#root) e carica il runtime Metro di Expo.
  // Senza, AppRegistry.registerComponent da solo lascia la pagina bianca.
  require('expo').registerRootComponent(App);
} else {
  AppRegistry.registerComponent('main', () => App);
  // 2/12: compito senza fine del servizio «Raggiungibile dal team» (TeamLinkService.kt). Finché è attivo React Native
  // non ferma i timer con l'app in secondo piano: il battito e internet della chat continuano. Lo chiude il servizio.
  AppRegistry.registerHeadlessTask('SyncroTeamLink', () => () => new Promise(() => {}));
  // 3/12: la chat a bolla (BubbleActivity.kt), un'altra finestra che legge la chat dell'app aperta
  AppRegistry.registerComponent('chatBubble', () => require('./src/screens/chat/ChatBubble').default);
}
