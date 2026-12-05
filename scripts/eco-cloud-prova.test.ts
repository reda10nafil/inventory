// PROVA VERA dal computer (5/12): l'eco della prova di velocità — il dispositivo che scrive a sé stesso attraverso il
// cloud — col trasporto dell'app (`src/services/chat/broadcastTransport.ts`, `echo`). Non fa parte dei test di tutti i
// giorni (usa internet):
//
//   npx jest@29.7.0 --config jest.config.js --rootDir . --roots scripts --testPathPattern eco-cloud-prova --forceExit
//
// Non scrive niente sul progetto remoto: 8 messaggi «broadcast» su una casella a caso, che spariscono.
import { randomBytes } from 'crypto';
import appConfig from '../app.json';
import { createBroadcastTransport, type TransportStatus } from '../src/services/chat/broadcastTransport';

jest.setTimeout(60_000);

const { supabaseUrl: url, supabasePublishableKey: key } = (appConfig as any).expo.extra;
const log = (...a: unknown[]) => process.stdout.write(`${a.map(String).join(' ')}\n`);

it('il dispositivo sente i suoi pacchetti tornare dal cloud, piccoli e da 14.000 caratteri', async () => {
  const transport = createBroadcastTransport({ url, key, log });
  let status: TransportStatus = 'connecting';
  transport.start(`chat:prova-${randomBytes(8).toString('hex')}`, () => undefined, (s) => { status = s; });
  const t0 = Date.now();
  while (status !== 'online' && Date.now() - t0 < 20_000) await new Promise((r) => setTimeout(r, 50));
  expect(status).toBe('online');
  const small = await transport.echo({ count: 5 });
  log('eco piccoli (ms):', JSON.stringify(small));
  const t1 = Date.now();
  const big = await transport.echo({ count: 3, size: 14_000 });
  const secs = (Date.now() - t1) / 1000;
  log('eco da 14.000 caratteri (ms):', JSON.stringify(big), `→ circa ${Math.round(((3 * 14_000 * 8) / secs / 1e6) * 100) / 100} Mbit/s di andata e ritorno`);
  transport.stop();
  expect(small).not.toBeNull();
  expect(small!.filter((x) => x !== null).length).toBeGreaterThanOrEqual(4);
  expect(big!.filter((x) => x !== null).length).toBeGreaterThanOrEqual(2);
});
