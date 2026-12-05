// Compat layer expo-router → React Navigation per Fase 2
// Permette a src/screens/* di mantenere router.push/back/replace e useLocalSearchParams senza modifiche massicce
import { StackActions, useNavigation, useRoute } from '@react-navigation/native';

type Href = string | { pathname: string; params?: Record<string, any> };

function parseHref(href: Href): { name: string; params?: any } {
  if (typeof href === 'string') {
    // Inventario filtrato per cartella («Vedi prodotti» dall'Azione rapida): il parametro va alla schermata
    // dell'Inventario dentro le schede, non al navigatore delle schede (D14: il filtro si perdeva).
    const library = href.match(/^\/(?:\(tabs\)\/?)?\?library=([^&]+)/);
    if (library) return { name: '(tabs)', params: { screen: 'index', params: { library: decodeURIComponent(library[1]) } } };
    // Gestore casi comuni: /product/xxx, /(tabs), /scanner, /settings/xxx, /automations/xxx, /scanner-action, /+not-found
    if (href.startsWith('/product/edit/')) {
      return { name: 'ProductEdit', params: { id: href.replace('/product/edit/', '').split('?')[0] } };
    }
    if (href.startsWith('/product/')) {
      const id = href.split('/product/')[1].split('?')[0];
      return { name: 'ProductDetail', params: { id } };
    }
    if (href === '/' || href === '/(tabs)' || href.startsWith('/(tabs)')) {
      return { name: '(tabs)' };
    }
    if (href.startsWith('/scanner-action')) {
      // /scanner-action con query? gestito via params
      return { name: 'ScannerAction' };
    }
    if (href === '/scanner') return { name: 'Scanner' };
    if (href === '/chat') return { name: 'Chat' };
    // OP2 (2/12): team e collegamento
    if (href.split('?')[0] === '/team') return { name: 'Team' };
    if (href.split('?')[0] === '/team/join') return { name: 'TeamJoin' };
    if (href.split('?')[0] === '/team/rete') return { name: 'TeamNetwork' };
    // prova di velocità 13 (4/12): `?demo=1` con i dati simulati (solo sviluppo)
    if (href.split('?')[0] === '/team/viaggio') return { name: 'TeamTravel', params: href.includes('demo=1') ? { demo: '1' } : undefined };
    // `?prova=1` (5/12, tavola 20): «Prova adesso» dalla Rete del team, la prova sulla rete locale parte da sola
    if (href.split('?')[0] === '/team/velocita') {
      const params = { ...(href.includes('demo=1') && { demo: '1' }), ...(href.includes('prova=1') && { prova: '1' }) };
      return { name: 'TeamSpeed', params: Object.keys(params).length ? params : undefined };
    }
    // CHAT2 (ticket 37): conversazione, collega un collega, gruppo
    if (href.startsWith('/chat/')) {
      const chat: Record<string, string> = { '/chat/thread': 'ChatThread', '/chat/pair': 'ChatPair', '/chat/group': 'ChatGroup' };
      const base = href.split('?')[0];
      if (chat[base]) return { name: chat[base] };
    }
    if (href.startsWith('/settings/')) {
      const map: Record<string,string> = {
        '/settings/locations': 'SettingsLocations',
        '/settings/categories': 'SettingsCategories',
        '/settings/contacts': 'SettingsContacts',
        '/settings/shelves': 'SettingsShelves',
        '/settings/fields': 'SettingsFields',
        '/settings/folders': 'SettingsFolders',
        '/settings/layout-builder': 'SettingsLayoutBuilder',
        '/settings/gs1-config': 'SettingsGs1',
        '/settings/hardware': 'SettingsHardware',
        '/settings/sounds': 'SettingsSounds',
        '/settings/trash': 'SettingsTrash',
        '/settings/share': 'SettingsShare',
        '/settings/sector-templates': 'SettingsSector',
        '/settings/network': 'SettingsNetwork', // RETE0
        '/settings/team': 'SettingsTeam',
        '/settings/access': 'SettingsAccess', // ACC1
        '/settings/import': 'SettingsImport', // IMP (DATI)
        '/settings/backup': 'SettingsBackup', // ticket 59
        '/settings/appearance': 'SettingsAppearance',
        '/settings/permissions': 'SettingsPermissions',
        '/settings/automation-builder': 'SettingsAutomationBuilder',
      };
      return { name: map[href.split('?')[0]] || href };
    }
    if (href.startsWith('/automations/')) {
      const map: Record<string,string> = {
        '/automations/automation-flow': 'AutomationFlow',
        '/automations/custom-runner': 'CustomRunner',
        '/automations/audit': 'Audit',
        '/automations/batch-move': 'BatchMove',
        '/automations/scan-sell': 'ScanSell',
        '/automations/quick-tag': 'QuickTag',
        '/automations/count': 'Count',
      };
      const base = href.split('?')[0];
      return { name: map[base] || base };
    }
    // fallback tabs
    return { name: href as any };
  } else {
    const { pathname, params } = href;
    const parsed = parseHref(pathname as any);
    return { name: parsed.name, params: { ...parsed.params, ...params } };
  }
}

export function useRouter() {
  const navigation: any = useNavigation();
  return {
    push: (href: Href) => {
      const { name, params } = parseHref(href as any);
      // La barra delle schede sta sempre in fondo allo stack (`initialRouteName` in linking.ts, C2): si torna a quella
      // invece di aggiungerne una copia sopra («Vedi prodotti», «Return Home»: IND-P3, IND-5). Lanciata anche da una
      // scheda (Aggiungi), l'azione sale allo stack come le altre.
      if (name === '(tabs)') navigation.dispatch(StackActions.popTo('(tabs)', params));
      else navigation.navigate(name, params);
    },
    replace: (href: Href) => {
      const { name, params } = parseHref(href as any);
      // @ts-ignore
      if (navigation.replace) navigation.replace(name, params);
      else navigation.navigate(name, params);
    },
    back: () => navigation.goBack(),
    // @ts-ignore per compatibilità as any in 11 file
    pushAsAny: (href: any) => navigation.navigate(href),
  };
}

export function useLocalSearchParams<T = any>(): T {
  const route: any = useRoute();
  return (route.params || {}) as T;
}

// Re-export per compat Stack/Tabs se necessario (non usato in src/screens)
export const Stack = () => null;
export const Tabs = () => null;
