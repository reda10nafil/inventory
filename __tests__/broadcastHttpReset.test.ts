// Ottava prova (4/12): connessione HTTP morta dopo un guasto di rete. Dalle 14:55:51 alle 15:11:55 ogni invio HTTP
// dell'S25 a Supabase è finito «Aborted» dopo 10 s (websocket a posto). Qui: dopo due invii senza risposta di fila il
// trasporto chiede al telefono di rifare le connessioni HTTP; una risposta (anche d'errore) azzera il conto.
import { HTTP_FAILS_RESET, HTTP_RESET_MS, createBroadcastTransport } from '../src/services/chat/broadcastTransport';

type Mode = 'hang' | 'ok' | 'error';

function setup() {
  let mode: Mode = 'hang';
  const calls: string[] = [];
  const fetch = jest.fn((_url: string, init: { signal?: AbortSignal }) => {
    if (mode === 'ok') return Promise.resolve({ status: 202 } as Response);
    if (mode === 'error') return Promise.resolve({ status: 429 } as Response);
    // connessione morta: la richiesta non finisce finché non la si annulla
    return new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
    });
  });
  const reset = jest.fn((why: string) => { calls.push(why); });
  const log: string[] = [];
  const t = createBroadcastTransport({
    url: 'https://esempio.supabase.co', key: 'chiave', fetch: fetch as unknown as typeof globalThis.fetch,
    timeoutMs: 20, resetHttp: reset, log: (m) => log.push(m),
  });
  const send = (i: number) => t.post(`sf1-casella-${i}`, { v: 1, f: 'io', n: 'n', c: 'c' } as never);
  return { t, fetch, reset, calls, log, send, setMode: (m: Mode) => { mode = m; } };
}

describe('connessioni HTTP rifatte dopo invii senza risposta (4/12)', () => {
  let now = 1_000_000;
  beforeEach(() => { now = 1_000_000; jest.spyOn(Date, 'now').mockImplementation(() => now); });
  afterEach(() => jest.restoreAllMocks());

  it('un invio annullato non basta, il secondo di fila rifà le connessioni', async () => {
    const s = setup();
    expect(await s.send(1)).toBe(false);
    expect(s.reset).not.toHaveBeenCalled();
    expect(await s.send(2)).toBe(false);
    expect(HTTP_FAILS_RESET).toBe(2);
    expect(s.reset).toHaveBeenCalledTimes(1);
    expect(s.calls[0]).toMatch(/2 invii senza risposta/);
    expect(s.log.some((l) => l.includes('connessioni HTTP rifatte'))).toBe(true);
    s.t.stop();
  });

  it('dopo il rifacimento il prossimo invio passa (connessione nuova)', async () => {
    const s = setup();
    await s.send(1); await s.send(2);
    s.setMode('ok');
    expect(await s.send(3)).toBe(true);
    s.t.stop();
  });

  it('una risposta del servizio, anche d\'errore, azzera il conto', async () => {
    const s = setup();
    await s.send(1);
    s.setMode('error');
    expect(await s.send(2)).toBe(false);
    s.setMode('hang');
    await s.send(3);
    expect(s.reset).not.toHaveBeenCalled();
    s.t.stop();
  });

  it('non più di una volta ogni 15 s, anche se gli invii continuano a non rispondere', async () => {
    const s = setup();
    for (let i = 0; i < 6; i += 1) await s.send(i);
    expect(s.reset).toHaveBeenCalledTimes(1);
    now += HTTP_RESET_MS;
    await s.send(7);
    expect(s.reset).toHaveBeenCalledTimes(2);
    s.t.stop();
  });

  it('quando cambia la rete le connessioni si rifanno subito', () => {
    const s = setup();
    s.t.netChanged();
    expect(s.calls).toEqual(['rete cambiata']);
    s.t.stop();
  });
});
