// Dove se ne va il tempo di una busta sul telefono (3 dicembre 2026): la prova di velocità misura anche quanto costano,
// su questo telefono, i passaggi fatti in JavaScript per ogni busta da 45 KB: chiusura e apertura (tweetnacl), base64
// della busta, JSON della riga, e il base64 in più della libreria del Wi-Fi. Così si vede se i 20-30 ms tra due telefoni vengono da lì o dalla rete.
// Funzione pura: nessuna chiave vera (chiave e numeri casuali finti, la busta non va da nessuna parte).
import { Buffer } from 'buffer';
import { b64, openBytes, sealBytes, unb64 } from '../chat/crypto';

export interface BenchResult { kb: number; rounds: number; seal: number; open: number; b64enc: number; b64dec: number; json: number; tcp: number }

const now = (): number => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

/** Millisecondi per busta (media su `rounds`) di ogni passaggio, con un pezzo di `size` byte. */
export function benchEnvelope(size = 45_000, rounds = 5): BenchResult {
  const key = new Uint8Array(32).fill(7);
  const random = (n: number) => new Uint8Array(n).fill(3);
  const plain = new Uint8Array(size);
  for (let i = 0; i < size; i += 1) plain[i] = (i * 31) & 255;
  const time = (f: () => void): number => { const t = now(); for (let i = 0; i < rounds; i += 1) f(); return (now() - t) / rounds; };
  let box = sealBytes(plain, key, random);
  const seal = time(() => { box = sealBytes(plain, key, random); });
  const open = time(() => { openBytes(box.n, box.c, key); });
  const raw = unb64(box.c)!;
  const b64enc = time(() => { b64(raw); });
  const b64dec = time(() => { unb64(box.c); });
  const line = { v: 1, f: 'x'.repeat(43), n: box.n, c: box.c };
  const json = time(() => { JSON.parse(JSON.stringify(line)); });
  // la libreria del Wi-Fi (react-native-tcp-socket) passa ogni riga in base64 tra JavaScript e nativo, andata e arrivo
  const tcp = time(() => { Buffer.from(Buffer.from(JSON.stringify(line), 'utf8').toString('base64'), 'base64'); });
  const r = (x: number) => Math.round(x * 10) / 10;
  return { kb: Math.round(size / 1000), rounds, seal: r(seal), open: r(open), b64enc: r(b64enc), b64dec: r(b64dec), json: r(json), tcp: r(tcp) };
}
