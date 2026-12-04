// Il collegamento vero della prova di velocità 13: il modem con il ping di Android (`pingGateway`), il collega con i
// pacchetti `sp`/`sq` del motore della rete (`engine.probe` e `engine.flow`). Vedi `utils/sync/speedRun.ts`.
import type { Via } from '../../../utils/sync/engine';
import type { SpeedLink } from '../../../utils/sync/speedRun';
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
  };
}
