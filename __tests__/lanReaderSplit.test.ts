// Settima prova (4/12): il lettore della presa Wi-Fi non deve perdere né inventare niente quando TCP consegna una riga
// a pezzi. Prima cercava l'a-capo anche oltre i byte arrivati, dove il buffer (riusato) aveva ancora quelli di prima:
// leggeva una riga finta, perdeva quella vera e da lì in poi ogni lettura lanciava un errore (collegamento sordo).
import { randomBytes } from 'crypto';
import { FrameReader, binSyncFrame, frameLine, type ReadItem } from '../utils/chat/lan';
import { LANE } from '../utils/sync/lanes';

const bytes = (s: string) => Uint8Array.from(Buffer.from(s, 'utf8'));

describe('FrameReader: righe spezzate dopo altre righe', () => {
  it('una riga spezzata, più corta di quelle di prima, arriva intera e una volta sola', () => {
    const r = new FrameReader();
    expect(r.push(bytes('{"t":"ping"}\n{"t":"ping","r":1}\n'))).toHaveLength(2);
    expect(r.push(bytes('{"t":"pi'))).toHaveLength(0);
    expect(r.push(bytes('ng"}\n'))).toEqual([{ line: '{"t":"ping"}' }]);
    // e il lettore continua a funzionare
    expect(r.push(bytes('{"t":"ping"}\n'))).toEqual([{ line: '{"t":"ping"}' }]);
    expect(r.overflow).toBe(false);
  });

  it('una riga da 40 KB (pacchetto grosso di un\'app di prima) a pezzi da 1448 byte dopo righe piccole e grosse', () => {
    const r = new FrameReader();
    const big = `{"t":"sync","l":4,"e":"${'x'.repeat(40_000)}"}`;
    const small = '{"t":"sync","l":0,"e":"y"}';
    const got: ReadItem[] = [];
    for (const line of [big, small, big, small, small, big]) {
      const b = bytes(`${line}\n`);
      for (let at = 0; at < b.length; at += 1448) got.push(...r.push(b.subarray(at, at + 1448)));
    }
    expect(got.map((i) => ('line' in i ? i.line.length : -1))).toEqual([big, small, big, small, small, big].map((l) => l.length));
    expect(got.every((i) => 'line' in i && (i.line === big || i.line === small))).toBe(true);
  });

  it('righe e cornici binarie di misure a caso, tagliate a caso: tutto torna uguale e nell\'ordine (300 giri)', () => {
    const from = new Uint8Array(32).fill(5);
    let seed = 12345;
    const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >>> 11) % n; };
    for (let round = 0; round < 300; round += 1) {
      const r = new FrameReader();
      const want: string[] = [];
      const got: string[] = [];
      for (let step = 0; step < 12; step += 1) {
        // misure molto diverse: una corta dopo una lunga lascia nel buffer i byte di quella lunga
        const size = [3, 40, 700, 5000, 30_000][rnd(5)] + rnd(50);
        let chunk: Uint8Array;
        if (rnd(2)) {
          const line = JSON.stringify({ t: 'x', z: 'a\nb'.slice(0, 1) + 'q'.repeat(size) });
          want.push(`L${line}`);
          chunk = bytes(`${line}\n`);
        } else {
          const c = new Uint8Array(randomBytes(size + 16));
          const f = binSyncFrame(LANE.data, from, { v: 1, f: 'x', n: new Uint8Array(24).fill(1), c });
          want.push(`B${Buffer.from(f.subarray(5)).toString('hex')}`);
          chunk = f;
        }
        // due cornici ogni tanto nella stessa lettura, e tagli a caso
        let at = 0;
        while (at < chunk.length) {
          const n = Math.min(chunk.length - at, 1 + rnd([5, 200, 1448, 70_000][rnd(4)]));
          for (const i of r.push(chunk.subarray(at, at + n))) got.push('line' in i ? `L${i.line}` : `B${Buffer.from(i.bin).toString('hex')}`);
          at += n;
        }
      }
      expect(r.overflow).toBe(false);
      expect(got).toEqual(want);
    }
  });
});

describe('riga che comincia la cornice', () => {
  it('frameLine finisce con un a-capo solo', () => {
    expect(frameLine({ t: 'ping' })).toBe('{"t":"ping"}\n');
  });
});
