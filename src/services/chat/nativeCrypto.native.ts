// Cifratura nativa della busta (4/12/2026): `crypto_secretbox_easy` di libsodium (`react-native-libsodium`, C via JSI)
// al posto di `nacl.secretbox` di tweetnacl in JavaScript. Stessi byte (XSalsa20-Poly1305 con la chiave comune):
// `useSecretBox` la accende solo se il confronto byte per byte con tweetnacl passa (vedi `utils/chat/crypto.ts`).
// Se la libreria non si carica o il confronto non torna, resta tweetnacl come prima.
import { tweetSecretBox, useSecretBox, type SecretBox } from '../../../utils/chat/crypto';

let result: { on: boolean; note: string } | null = null;

/** Accende la cifratura nativa (una volta sola); dice se è accesa e perché no. */
export function enableNativeCrypto(): { on: boolean; note: string } {
  if (result) return result;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const sodium = require('react-native-libsodium');
    if (typeof (globalThis as any).jsi_crypto_secretbox_easy !== 'function' || typeof sodium?.crypto_secretbox_easy !== 'function') {
      result = { on: false, note: 'libsodium non caricata, resta tweetnacl' };
      return result;
    }
    const impl: SecretBox = {
      name: 'libsodium',
      // un messaggio vuoto non passa mai di qui; per prudenza lo chiude tweetnacl
      seal: (m, n, k) => (m.length ? sodium.crypto_secretbox_easy(m, n, k) : tweetSecretBox.seal(m, n, k)),
      open: (c, n, k) => {
        if (c.length <= 16) return tweetSecretBox.open(c, n, k);
        try { return sodium.crypto_secretbox_open_easy(c, n, k); } catch { return null; }
      },
    };
    const on = useSecretBox(impl);
    result = { on, note: on ? 'libsodium nativa' : 'libsodium dà byte diversi da tweetnacl: resta tweetnacl' };
  } catch (e: any) {
    result = { on: false, note: `libsodium non disponibile (${String(e?.message ?? e).slice(0, 80)}), resta tweetnacl` };
  }
  return result;
}
