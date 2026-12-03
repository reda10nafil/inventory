// Cifratura della chat (ticket 37): busta chiusa tra chi manda e chi riceve.
//
// Nessuna cifratura scritta a mano: tutto passa da `tweetnacl` (NaCl di D. J. Bernstein portata in JavaScript,
// verificata da Cure53 nel 2017). Si usa SOLO `nacl.box`: scambio X25519 + XSalsa20-Poly1305, cioè cifrato e firmato
// insieme. Chi trasporta la busta vede la chiave pubblica di chi manda e byte senza senso.
// - I numeri casuali arrivano da fuori (`random`): sul telefono `expo-crypto` (generatore del sistema), nei test Node.
//   Il generatore interno di tweetnacl non si usa mai (su Hermes non ce n'è uno).
// - base64url e UTF-8 con `buffer`, già nell'app: su Hermes `TextDecoder` non è garantito.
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

/** Chiude un testo nella busta: `n` (numero usato una volta) e `c` (cifrato), base64url. */
export function seal(plain: string, shared: Uint8Array, random: RandomBytes): { n: string; c: string } {
  const nonce = random(nacl.box.nonceLength);
  if (!(nonce instanceof Uint8Array) || nonce.length !== nacl.box.nonceLength) throw new Error('Numeri casuali non disponibili');
  return { n: b64(nonce), c: b64(nacl.box.after(utf8(plain), nonce, shared)) };
}

/** Come `seal`, ma chiude byte (pezzi di foto, 3/12): il contenuto non passa da base64 prima della busta. */
export function sealBytes(plain: Uint8Array, shared: Uint8Array, random: RandomBytes): { n: string; c: string } {
  const nonce = random(nacl.box.nonceLength);
  if (!(nonce instanceof Uint8Array) || nonce.length !== nacl.box.nonceLength) throw new Error('Numeri casuali non disponibili');
  return { n: b64(nonce), c: b64(nacl.box.after(plain, nonce, shared)) };
}

/** Apre la busta e restituisce i byte; null se non è per me, non viene da quella persona o è stata toccata. */
export function openBytes(n: unknown, c: unknown, shared: Uint8Array): Uint8Array | null {
  const nonce = unb64(n);
  const box = unb64(c);
  if (!nonce || nonce.length !== nacl.box.nonceLength || !box) return null;
  return nacl.box.open.after(box, nonce, shared);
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
