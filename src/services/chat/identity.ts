// Identità di questo telefono nella chat (ticket 37, CHAT2; minimo di OP1): una coppia di chiavi creata la prima volta.
// - La chiave SEGRETA sta nel portachiavi del telefono (`expo-secure-store`: su Android è cifrata dal Keystore) e non
//   esce mai: non va nei backup dell'app, in AsyncStorage né sul trasporto.
// - Chiave assente = prima volta: se ne crea una. Lettura FALLITA o chiave rovinata = non si crea niente (una chiave
//   nuova farebbe perdere i contatti e scriverebbe sopra quella vera): la chat dice che non è disponibile.
// - Sul browser il portachiavi non c'è: la chiave sta nella memoria del browser (meno protetta; il web serve per le prove).
// - I numeri casuali sono quelli del sistema (`expo-crypto`).
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ExpoCrypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { newKeyPair, publicFromSecret } from '../../../utils/chat/crypto';

const KEY = 'syncroflow_chat_identity_v1';

export const systemRandom = (n: number): Uint8Array => ExpoCrypto.getRandomBytes(n);

export type IdentityResult =
  | { ok: true; secretKey: string; id: string; created: boolean }
  | { ok: false; reason: 'lettura' | 'scrittura' };

const web = Platform.OS === 'web';
const read = () => (web ? AsyncStorage.getItem(KEY) : SecureStore.getItemAsync(KEY));
const write = (value: string) => (web
  ? AsyncStorage.setItem(KEY, value)
  : SecureStore.setItemAsync(KEY, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }));

export async function loadIdentity(): Promise<IdentityResult> {
  let stored: string | null;
  try { stored = await read(); } catch { return { ok: false, reason: 'lettura' }; }
  if (stored) {
    const id = publicFromSecret(stored);
    return id ? { ok: true, secretKey: stored, id, created: false } : { ok: false, reason: 'lettura' };
  }
  try {
    const pair = newKeyPair(systemRandom);
    await write(pair.secretKey);
    // si usa solo se è rimasta davvero: altrimenti alla prossima apertura sarei un'altra persona
    if ((await read()) !== pair.secretKey) return { ok: false, reason: 'scrittura' };
    return { ok: true, secretKey: pair.secretKey, id: pair.publicKey, created: true };
  } catch {
    return { ok: false, reason: 'scrittura' };
  }
}
