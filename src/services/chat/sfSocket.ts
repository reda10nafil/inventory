// Prese TCP per il Wi-Fi del negozio (4/12/2026). Due strade dietro la stessa forma:
// - `sf-socket` (modulo nostro, `modules/sf-socket`): i byte passano tra JavaScript e Android come Uint8Array senza base64;
// - `react-native-tcp-socket` (quella di prima), se il modulo nostro non c'è: ogni scrittura e ogni arrivo passano in
//   base64 dentro la libreria (circa 46 ms per una busta da 45 KB sull'S25).
// Sul filo i byte sono gli stessi: un telefono con l'app di prima non vede differenze.
import { Platform } from 'react-native';
import { Buffer } from 'buffer';

export interface RawSocket {
  /** byte arrivati (in ordine) */
  onData(fn: (bytes: Uint8Array) => void): void;
  /** collegamento chiuso, da noi, dall'altra parte o per un errore (una volta sola) */
  onClose(fn: (error?: string) => void): void;
  /** scrive byte o un testo (righe JSON, in UTF-8); `done` quando sono partiti, con l'errore se non sono partiti */
  write(data: Uint8Array | string, done?: (err?: Error) => void): void;
  destroy(): void;
}

export interface RawServer { close(): void }

export interface SocketLib {
  name: 'sf-socket' | 'tcp-socket';
  listen(port: number, onSocket: (s: RawSocket, addr: string) => void, onListening: () => void, onError: (msg: string) => void): RawServer;
  /** chiama `host:port`; `onConnect` quando la presa è aperta (prima si può già scrivere: parte dopo) */
  connect(host: string, port: number, timeoutMs: number, onConnect: () => void): RawSocket;
  /** solo `sf-socket`: andata e ritorno di byte tra JavaScript e Android (per la prova di velocità) */
  echo?: (bytes: Uint8Array) => Uint8Array;
}

const noop = () => {};

// ---------------------------------------------------------------------------
// sf-socket (nativo, byte)
// ---------------------------------------------------------------------------
interface NativeSf {
  listen(host: string, port: number): number;
  closeServer(id: number): void;
  connect(host: string, port: number, timeoutMs: number): number;
  write(id: number, data: Uint8Array): number;
  writeText(id: number, text: string): number;
  read(id: number): Uint8Array | null;
  close(id: number): void;
  forget(id: number): void;
  echo(data: Uint8Array): Uint8Array;
  addListener(event: string, fn: (e: any) => void): { remove(): void };
}

interface SockState {
  data: (b: Uint8Array) => void;
  close: (error?: string) => void;
  connect: () => void;
  writes: Map<number, (err?: Error) => void>;
  closed: boolean;
}

function sfLib(mod: NativeSf): SocketLib {
  const socks = new Map<number, SockState>();
  const servers = new Map<number, { onSocket: (s: RawSocket, addr: string) => void; onListening: () => void; onError: (m: string) => void }>();

  const flush = (id: number, st: SockState) => {
    for (;;) {
      const b = mod.read(id);
      if (!b || !b.length) return;
      try { st.data(b); } catch { /* chi legge gestisce i suoi errori */ }
      if (st.closed) return;
    }
  };

  const wrap = (id: number, st: SockState): RawSocket => ({
    onData(fn) { st.data = fn; },
    onClose(fn) { st.close = fn; },
    write(data, done) {
      if (st.closed) { done?.(new Error('chiusa')); return; }
      const seq = typeof data === 'string' ? mod.writeText(id, data) : mod.write(id, data);
      if (seq < 0) { done?.(new Error('chiusa')); return; }
      if (done) st.writes.set(seq, done);
    },
    destroy() { if (!st.closed) mod.close(id); },
  });

  const state = (): SockState => ({ data: noop, close: noop, connect: noop, writes: new Map(), closed: false });

  mod.addListener('sfData', (e: { id: number }) => {
    const st = socks.get(e.id);
    if (st && !st.closed) flush(e.id, st);
  });
  mod.addListener('sfWritten', (e: { id: number; seq: number }) => {
    const st = socks.get(e.id);
    const done = st?.writes.get(e.seq);
    if (!st || !done) return;
    st.writes.delete(e.seq);
    try { done(); } catch { /* niente */ }
  });
  mod.addListener('sfConnect', (e: { id: number }) => {
    const st = socks.get(e.id);
    if (st && !st.closed) { try { st.connect(); } catch { /* niente */ } }
  });
  mod.addListener('sfClose', (e: { id: number; error?: string }) => {
    const st = socks.get(e.id);
    if (!st || st.closed) { if (!st) mod.forget(e.id); return; }
    // prima i byte arrivati prima della chiusura
    flush(e.id, st);
    st.closed = true;
    socks.delete(e.id);
    mod.forget(e.id);
    const err = new Error(e.error ?? 'chiusa');
    for (const done of st.writes.values()) { try { done(err); } catch { /* niente */ } }
    st.writes.clear();
    try { st.close(e.error ?? undefined); } catch { /* niente */ }
  });
  mod.addListener('sfAccept', (e: { server: number; id: number; addr: string }) => {
    const srv = servers.get(e.server);
    if (!srv) { mod.close(e.id); return; }
    const st = state();
    socks.set(e.id, st);
    try { srv.onSocket(wrap(e.id, st), e.addr); } catch { mod.close(e.id); }
    // byte arrivati prima che qualcuno ascoltasse
    flush(e.id, st);
  });
  mod.addListener('sfListening', (e: { id: number }) => { try { servers.get(e.id)?.onListening(); } catch { /* niente */ } });
  mod.addListener('sfServerError', (e: { id: number; error?: string }) => {
    const srv = servers.get(e.id);
    servers.delete(e.id);
    try { srv?.onError(e.error ?? 'errore'); } catch { /* niente */ }
  });

  return {
    name: 'sf-socket',
    listen(port, onSocket, onListening, onError) {
      const id = mod.listen('0.0.0.0', port);
      servers.set(id, { onSocket, onListening, onError });
      return { close() { servers.delete(id); mod.closeServer(id); } };
    },
    connect(host, port, timeoutMs, onConnect) {
      const id = mod.connect(host, port, timeoutMs);
      const st = state();
      st.connect = onConnect;
      socks.set(id, st);
      return wrap(id, st);
    },
    echo: (b) => mod.echo(b),
  };
}

// ---------------------------------------------------------------------------
// react-native-tcp-socket (quella di prima)
// ---------------------------------------------------------------------------
function tcpLib(tcp: any): SocketLib {
  const wrap = (socket: any): RawSocket => {
    let onClose: (error?: string) => void = noop;
    let closed = false;
    const fire = (error?: string) => { if (closed) return; closed = true; try { onClose(error); } catch { /* niente */ } };
    socket.on('error', (e: any) => fire(String(e?.message ?? e)));
    socket.on('close', () => fire());
    return {
      onData(fn) {
        socket.on('data', (data: Buffer | string) => {
          fn(typeof data === 'string' ? new Uint8Array(Buffer.from(data, 'latin1')) : data);
        });
      },
      onClose(fn) { onClose = fn; },
      write(data, done) {
        try {
          if (typeof data === 'string') socket.write(data, 'utf8', done);
          else socket.write(Buffer.from(data.buffer as ArrayBuffer, data.byteOffset, data.length), undefined, done);
        } catch (e: any) { done?.(e instanceof Error ? e : new Error(String(e))); }
      },
      destroy() { try { socket.destroy(); } catch { /* già chiusa */ } },
    };
  };
  return {
    name: 'tcp-socket',
    listen(port, onSocket, onListening, onError) {
      const server = tcp.createServer({ noDelay: true, keepAlive: true }, (socket: any) => onSocket(wrap(socket), `${socket.remoteAddress ?? '?'}`));
      server.on('error', (e: any) => onError(String(e?.message ?? e)));
      server.listen({ port, host: '0.0.0.0', reuseAddress: true }, onListening);
      return { close() { try { server.close(); } catch { /* già chiuso */ } } };
    },
    connect(host, port, timeoutMs, onConnect) {
      const socket = tcp.createConnection({ host, port, connectTimeout: timeoutMs }, onConnect);
      return wrap(socket);
    },
  };
}

let cached: SocketLib | null | undefined;

/** La libreria delle prese su questo telefono: prima la nostra (byte), poi quella di prima; null su web. */
export function loadSocketLib(): SocketLib | null {
  if (cached !== undefined) return cached;
  cached = null;
  if (Platform.OS === 'web') return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { requireOptionalNativeModule } = require('expo-modules-core');
    const mod = requireOptionalNativeModule('SfSocket') as NativeSf | null;
    if (mod && typeof mod.connect === 'function' && typeof mod.read === 'function') {
      cached = sfLib(mod);
      return cached;
    }
  } catch { /* si prova l'altra */ }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const m = require('react-native-tcp-socket');
    const tcp = m?.default ?? m;
    if (tcp && typeof tcp.createServer === 'function' && typeof tcp.createConnection === 'function') cached = tcpLib(tcp);
  } catch { /* nessuna presa */ }
  return cached;
}
