// Cifratura della chat (ticket 37): busta chiusa tra chi manda e chi riceve.
//
// Nessuna cifratura scritta a mano: tutto passa da `tweetnacl` (NaCl di D. J. Bernstein portata in JavaScript,
// verificata da Cure53 nel 2017). Si usa SOLO `nacl.box`: scambio X25519 + XSalsa20-Poly1305, cioè cifrato e firmato
// insieme. Chi trasporta la busta vede la chiave pubblica di chi manda e byte senza senso.
// - I numeri casuali arrivano da fuori (`random`): sul telefono `expo-crypto` (generatore del sistema), nei test Node.
//   Il generatore interno di tweetnacl non si usa mai (su Hermes non ce n'è uno).
// - base64url e UTF-8 con `buffer`, già nell'app: su Hermes `TextDecoder` non è garantito.
// - 4/12: la cifratura della busta (`nacl.secretbox`, cioè `nacl.box.after`) si può far fare a libsodium nativa, che
//   dà gli stessi byte; vedi `useSecretBox` più sotto.
import nacl from 'tweetnacl';
import { Buffer } from 'buffer';

export type RandomBytes = (n: number) => Uint8Array;

const B64URL = /^[A-Za-z0-9_-]+$/;

export function b64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** null se il testo non è base64url. */
export function unb64(text: unknown): Uint8Array | null {
  if (typeof text !== 'string' || !B64URL.test(text)) return null;
  return new Uint8Array(Buffer.from(text.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
}

const utf8 = (s: string) => new Uint8Array(Buffer.from(s, 'utf8'));
const fromUtf8 = (b: Uint8Array) => Buffer.from(b).toString('utf8');

/** Chiave (pubblica o segreta) valida: 32 byte. */
export function keyBytes(text: unknown): Uint8Array | null {
  const b = unb64(text);
  return b && b.length === nacl.box.publicKeyLength ? b : null;
}
export const isPeerId = (v: unknown): v is string => keyBytes(v) !== null;

export interface KeyPair { publicKey: string; secretKey: string }

export function newKeyPair(random: RandomBytes): KeyPair {
  const seed = random(nacl.box.secretKeyLength);
  if (!(seed instanceof Uint8Array) || seed.length !== nacl.box.secretKeyLength) throw new Error('Numeri casuali non disponibili');
  const pair = nacl.box.keyPair.fromSecretKey(seed);
  return { publicKey: b64(pair.publicKey), secretKey: b64(pair.secretKey) };
}

export function publicFromSecret(secretKey: string): string | null {
  const sk = keyBytes(secretKey);
  return sk ? b64(nacl.box.keyPair.fromSecretKey(sk).publicKey) : null;
}

/** Chiave comune tra me e un'altra persona (si calcola una volta e si riusa: è la parte lenta). */
export function sharedKey(theirPublic: string, mySecret: string): Uint8Array | null {
  const pk = keyBytes(theirPublic);
  const sk = keyBytes(mySecret);
  return pk && sk ? nacl.box.before(pk, sk) : null;
}

// ---------------------------------------------------------------------------
// La cifratura della busta (4/12): `nacl.box.after` è `nacl.secretbox` (XSalsa20-Poly1305) con la chiave comune. Sul
// telefono la fa libsodium nativa (`src/services/chat/nativeCrypto.ts`, circa 39 ms in meno per busta da 45 KB
// sull'S25), che dà gli stessi byte di tweetnacl: si accende solo se passa `checkSecretBox` (confronto byte per byte
// nei due versi). Restano a tweetnacl la chiave comune (`before`, una volta per collega), le coppie di chiavi e l'hash.
// ---------------------------------------------------------------------------
export interface SecretBox {
  name: string;
  seal(plain: Uint8Array, nonce: Uint8Array, key: Uint8Array): Uint8Array;
  /** null se la busta non si apre (mai un'eccezione) */
  open(box: Uint8Array, nonce: Uint8Array, key: Uint8Array): Uint8Array | null;
}

export const tweetSecretBox: SecretBox = {
  name: 'tweetnacl',
  seal: (m, n, k) => nacl.secretbox(m, n, k),
  open: (c, n, k) => nacl.secretbox.open(c, n, k),
};

let box: SecretBox = tweetSecretBox;

const same = (a: Uint8Array | null, b: Uint8Array | null): boolean => {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
};

/** La cifratura `impl` dà gli stessi byte di tweetnacl, nei due versi, e rifiuta una busta toccata? */
export function checkSecretBox(impl: SecretBox): boolean {
  try {
    const key = new Uint8Array(32).map((_, i) => (i * 7 + 1) & 255);
    const nonce = new Uint8Array(nacl.box.nonceLength).map((_, i) => (i * 3 + 5) & 255);
    for (const size of [0, 1, 31, 32, 33, 1000, 45_000]) {
      const m = new Uint8Array(size).map((_, i) => (i * 31 + size) & 255);
      const a = impl.seal(m, nonce, key);
      const b = tweetSecretBox.seal(m, nonce, key);
      if (!same(a, b) || !same(tweetSecretBox.open(a, nonce, key), m) || !same(impl.open(b, nonce, key), m)) return false;
      const bad = b.slice();
      bad[bad.length - 1] ^= 1;
      if (impl.open(bad, nonce, key) !== null) return false;
    }
    return true;
  } catch { return false; }
}

/** Usa `impl` per chiudere e aprire le buste, se passa il controllo (null: torna a tweetnacl). true se in uso. */
export function useSecretBox(impl: SecretBox | null): boolean {
  if (!impl) { box = tweetSecretBox; return true; }
  if (!checkSecretBox(impl)) return false;
  box = impl;
  return true;
}

/** Chi chiude le buste adesso (`tweetnacl` o `libsodium`). */
export const secretBoxName = (): string => box.name;
export const activeSecretBox = (): SecretBox => box;

function nonceOf(random: RandomBytes): Uint8Array {
  const nonce = random(nacl.box.nonceLength);
  if (!(nonce instanceof Uint8Array) || nonce.length !== nacl.box.nonceLength) throw new Error('Numeri casuali non disponibili');
  return nonce;
}

/** Chiude dei byte e restituisce numero e cifrato come byte (rete del team, 4/12: niente base64 sul Wi-Fi). */
export function sealRaw(plain: Uint8Array, shared: Uint8Array, random: RandomBytes): { n: Uint8Array; c: Uint8Array } {
  const n = nonceOf(random);
  return { n, c: box.seal(plain, n, shared) };
}

/** Chiude un testo nella busta: `n` (numero usato una volta) e `c` (cifrato), base64url. */
export function seal(plain: string, shared: Uint8Array, random: RandomBytes): { n: string; c: string } {
  const { n, c } = sealRaw(utf8(plain), shared, random);
  return { n: b64(n), c: b64(c) };
}

/** Come `seal`, ma chiude byte (pezzi di foto, 3/12): il contenuto non passa da base64 prima della busta. */
export function sealBytes(plain: Uint8Array, shared: Uint8Array, random: RandomBytes): { n: string; c: string } {
  const { n, c } = sealRaw(plain, shared, random);
  return { n: b64(n), c: b64(c) };
}

/** Apre la busta e restituisce i byte; null se non è per me, non viene da quella persona o è stata toccata. `n` e `c`
 *  in base64url (internet, app di prima) o già in byte (Wi-Fi, 4/12). */
export function openBytes(n: unknown, c: unknown, shared: Uint8Array): Uint8Array | null {
  const nonce = n instanceof Uint8Array ? n : unb64(n);
  const sealed = c instanceof Uint8Array ? c : unb64(c);
  if (!nonce || nonce.length !== nacl.box.nonceLength || !sealed) return null;
  return box.open(sealed, nonce, shared);
}

/** Apre la busta; null se non è per me, non viene da quella persona o è stata toccata. */
export function open(n: unknown, c: unknown, shared: Uint8Array): string | null {
  const plain = openBytes(n, c, shared);
  return plain ? fromUtf8(plain) : null;
}

/**
 * Nome della «casella» di un telefono sul trasporto: un riassunto (SHA-512) della chiave pubblica. Chi non conosce
 * la chiave pubblica non lo può indovinare; chi la conosce (i contatti) può solo lasciare buste, non aprirle.
 */
export function inboxTopic(publicKey: string): string {
  return `sfc1-${b64(nacl.hash(utf8(`syncroflow-chat-casella-v1:${publicKey}`))).slice(0, 40)}`;
}

/** Id casuale (messaggi, buste, inviti, gruppi). */
export const randomId = (random: RandomBytes, bytes = 12): string => b64(random(bytes));

export { utf8 as utf8Bytes, fromUtf8 as utf8Text };
