// La chat a bolla (3 dicembre 2026, richiesta dell'utente, come WhatsApp). È la radice React di BubbleActivity
// (`android/.../BubbleActivity.kt`, registrata come `chatBubble` in `index.js`): la stessa conversazione dell'app,
// in una finestrella sopra le altre app. Legge la chat dell'app con `ChatBridgeProvider` (nessuna seconda chat).
import React from 'react';
import { Linking, Pressable, View } from 'react-native';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { ChatBridgeProvider } from '../../../contexts/ChatContext';
import { Text } from '../../../components/ui/Text';
import ChatThreadScreen from './ChatThreadScreen';
import ChatListScreen from './ChatListScreen';
import { InBubble } from './bubbleMode';

// nella bolla: la conversazione e, sotto, la lista dei colleghi (3/12: «scrivere a chiunque dalla bolla»)
const Stack = createNativeStackNavigator<{ Chat: undefined; ChatThread: { id: string } }>();

function NotOpen({ convId }: { convId: string }) {
  const styles = useStyles();
  return (
    <View style={styles.center}>
      <Text style={styles.text}>Syncro Flow non è aperta: la chat a bolla usa quella dell'app.</Text>
      <Pressable
        style={styles.button}
        onPress={() => void Linking.openURL(`syncroflow://chat/thread?id=${encodeURIComponent(convId)}`)}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>Apri la chat</Text>
      </Pressable>
    </View>
  );
}

function Inner({ convId }: { convId: string }) {
  const t = useTheme();
  const base = t.dark ? DarkTheme : DefaultTheme;
  // si apre sulla conversazione della bolla; Indietro porta alla lista dei colleghi
  const start = convId
    ? { index: 1, routes: [{ name: 'Chat' }, { name: 'ChatThread', params: { id: convId } }] }
    : { index: 0, routes: [{ name: 'Chat' }] };
  const navTheme = { ...base, colors: { ...base.colors, background: t.colors.background, card: t.colors.background, text: t.colors.textPrimary, primary: t.colors.accent } };
  return (
    <InBubble.Provider value>
      <ChatBridgeProvider fallback={<NotOpen convId={convId} />}>
        <NavigationContainer theme={navTheme} initialState={start as any}>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Chat" component={ChatListScreen} />
            <Stack.Screen name="ChatThread" component={ChatThreadScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </ChatBridgeProvider>
    </InBubble.Provider>
  );
}

export default function ChatBubble({ convId }: { convId?: string }) {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Inner convId={convId ?? ''} />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const useStyles = makeStyles((t) => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16, backgroundColor: t.colors.background },
  text: { color: t.colors.textSecondary, textAlign: 'center', fontSize: 16 },
  button: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24, backgroundColor: t.colors.accent },
  buttonText: { color: t.colors.onAccent, fontWeight: '600' },
}));
