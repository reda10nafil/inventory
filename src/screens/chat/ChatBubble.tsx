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

const Stack = createNativeStackNavigator<{ ChatThread: { id: string; bubble: boolean } }>();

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
  const navTheme = { ...base, colors: { ...base.colors, background: t.colors.background, card: t.colors.background, text: t.colors.textPrimary, primary: t.colors.accent } };
  return (
    <ChatBridgeProvider fallback={<NotOpen convId={convId} />}>
      <NavigationContainer theme={navTheme}>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="ChatThread" component={ChatThreadScreen} initialParams={{ id: convId, bubble: true }} />
        </Stack.Navigator>
      </NavigationContainer>
    </ChatBridgeProvider>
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
