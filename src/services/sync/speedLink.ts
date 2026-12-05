// Il collegamento vero della prova di velocità 13: il modem con il ping di Android (`pingGateway`), il collega con i
// pacchetti `sp`/`sq` del motore della rete (`engine.probe` e `engine.flow`). Vedi `utils/sync/speedRun.ts`.
import type { Via } from '../../../utils/sync/engine';
import type { SpeedLink } from '../../../utils/sync/speedRun';
import { phoneBench } from './phoneBench';
import { answersBench } from '../../../utils/chat/proto';
import { pingGateway } from '../chat/teamLink';
import { syncHub } from './hub';

export function engineLink(peer: string | null, via: Via): SpeedLink {
  const timeout = via === 'lan' ? 2_500 : 4_000;
  return {
    modem: (n) => (via === 'lan' ? pingGateway(n) : Promise.resolve(null)),
    probe: async () => (syncHub.engine && peer ? syncHub.engine.probe(peer, via, timeout) : null),
    flow: async (dir, o) => {
      const e = syncHub.engine;
      if (!e || !peer) return { lost: 0, unsupported: false };
      const r = await e.flow(peer, via, dir, { ...o, timeoutMs: timeout * 2 });
      return { lost: r.lost, unsupported: r.unsupported };
    },
    // dal cloud: il dispositivo scrive a sé stesso (5/12), così il cloud si misura anche senza colleghi
    ...(via === 'net' && {
      cloud: async (n: number) => { const rtt = await syncHub.cloudEcho?.({ count: n }); return rtt ? { rtt } : null; },
      cloudFlow: async (o: { size: number; max: number; onSample: (s: { at: number; bytes: number }) => void }) => {
        const t0 = Date.now();
        const rtt = await syncHub.cloudEcho?.({ count: o.max, size: o.size, onEach: (x) => { if (x !== null) o.onSample({ at: Date.now() - t0, bytes: o.size }); } });
        return { lost: rtt ? rtt.filter((x) => x === null).length : o.max };
      },
    }),
  };
}

/** Quanto costa a un dispositivo chiudere e aprire una busta da 45 KB (ms), qui e dai colleghi che sanno rispondere.
 *  `pv`: il livello dell'app del collega; chi ha l'app di prima non viene interrogato. */
export function myEnvelopeMs(): number | null {
  try { return phoneBench().after; } catch { return null; }
}
export async function peerEnvelopeMs(peer: string, pv: number | undefined): Promise<number | null> {
  if (!syncHub.engine || !answersBench(pv)) return null;
  const b = await syncHub.engine.peerBench(peer, 4_000);
  return b ? b.after : null;
}
