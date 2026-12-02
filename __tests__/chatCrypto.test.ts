// Chat (ticket 37, CHAT2): busta chiusa (`utils/chat/crypto.ts`) e controllo di ciò che arriva (`utils/chat/wire.ts`).
import { randomBytes } from 'crypto';
import { b64, inboxTopic, isPeerId, newKeyPair, open, publicFromSecret, randomId, seal, sharedKey, unb64 } from '../utils/chat/crypto';
import { LIMITS, buildTeamCode, cleanAddr, cleanAddrs, cleanName, cleanText, codeError, parseEnvelope, parsePayload, parseTeamWire, readTeamCode, teamLink } from '../utils/chat/wire';

const random = (n: number) => new Uint8Array(randomBytes(n));

describe('busta chiusa (tweetnacl box)', () => {
  const anna = newKeyPair(random);
  const bruno = newKeyPair(random);
  const carla = newKeyPair(random);

  it('le chiavi sono 32 byte in base64url e la pubblica si ricava dalla segreta', () => {
    expect(anna.publicKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(isPeerId(anna.publicKey)).toBe(true);
    expect(isPeerId('abc')).toBe(false);
    expect(isPeerId(`${anna.publicKey}=`)).toBe(false);
    expect(publicFromSecret(anna.secretKey)).toBe(anna.publicKey);
    expect(publicFromSecret('non-una-chiave')).toBeNull();
    expect(newKeyPair(random).publicKey).not.toBe(anna.publicKey);
  });

  it('senza numeri casuali veri non crea chiavi né buste', () => {
    expect(() => newKeyPair(() => new Uint8Array(3))).toThrow();
    expect(() => seal('x', sharedKey(bruno.publicKey, anna.secretKey)!, () => new Uint8Array(0))).toThrow();
  });

  it('chi riceve apre, e il testo torna uguale (accenti ed emoji compresi)', () => {
    const text = 'Portami la borsa blu del ripiano 3 — è già venduta? 👜';
    const { n, c } = seal(text, sharedKey(bruno.publicKey, anna.secretKey)!, random);
    expect(open(n, c, sharedKey(anna.publicKey, bruno.secretKey)!)).toBe(text);
  });

  it('nella busta il testo non si legge e due buste dello stesso testo sono diverse', () => {
    const key = sharedKey(bruno.publicKey, anna.secretKey)!;
    const one = seal('segreto del magazzino', key, random);
    const two = seal('segreto del magazzino', key, random);
    expect(one.c).not.toBe(two.c);
    expect(one.n).not.toBe(two.n);
    expect(Buffer.from(unb64(one.c)!).toString('latin1')).not.toContain('segreto');
  });

  it('un terzo non apre; una busta toccata non si apre', () => {
    const { n, c } = seal('solo per Bruno', sharedKey(bruno.publicKey, anna.secretKey)!, random);
    expect(open(n, c, sharedKey(anna.publicKey, carla.secretKey)!)).toBeNull();
    const bytes = unb64(c)!;
    bytes[bytes.length - 1] ^= 1;
    expect(open(n, b64(bytes), sharedKey(anna.publicKey, bruno.secretKey)!)).toBeNull();
    expect(open('corto', c, sharedKey(anna.publicKey, bruno.secretKey)!)).toBeNull();
    expect(open(n, 'non base64!', sharedKey(anna.publicKey, bruno.secretKey)!)).toBeNull();
  });

  it('la casella è sempre la stessa per una chiave e non la contiene', () => {
    const topic = inboxTopic(anna.publicKey);
    expect(topic).toBe(inboxTopic(anna.publicKey));
    expect(topic).toMatch(/^sfc1-[A-Za-z0-9_-]{40}$/);
    expect(topic).not.toContain(anna.publicKey.slice(0, 12));
    expect(inboxTopic(bruno.publicKey)).not.toBe(topic);
  });

  it('gli id casuali sono diversi e adatti a viaggiare', () => {
    const ids = new Set(Array.from({ length: 200 }, () => randomId(random)));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{16}$/);
  });
});

describe('invito nel team (QR, codice o link)', () => {
  const anna = newKeyPair(random);
  const token = randomId(random);
  const code = buildTeamCode({ owner: anna.publicKey, token, team: 'Pellicce · Centro', ownerName: 'Anna', addrs: ['192.168.8.100:47821'] });

  it('si scrive e si rilegge, con team, titolare e indirizzo sul Wi-Fi', () => {
    expect(code.startsWith('SFTEAM1.')).toBe(true);
    expect(readTeamCode(code)).toEqual({ ok: true, code: { owner: anna.publicKey, token, team: 'Pellicce · Centro', ownerName: 'Anna', addrs: ['192.168.8.100:47821'] } });
    // incollato con spazi e a capo, o dentro il link
    expect(readTeamCode(`  ${code.slice(0, 30)}\n ${code.slice(30)} `).ok).toBe(true);
    expect(readTeamCode(teamLink(code))).toEqual(readTeamCode(code));
    expect(readTeamCode(`Apri: ${teamLink(code)} grazie`).ok).toBe(true);
  });

  it('un indirizzo di internet nell’invito non passa (solo reti private)', () => {
    const bad = buildTeamCode({ owner: anna.publicKey, token, team: 'X', ownerName: 'A', addrs: ['8.8.8.8:47821', '192.168.1.5:80', '10.0.0.7:47821'] });
    expect(readTeamCode(bad).ok && (readTeamCode(bad) as any).code.addrs).toEqual(['10.0.0.7:47821']);
  });

  it('rifiuta ciò che non è un invito, col motivo in parole', () => {
    expect(readTeamCode('')).toEqual({ ok: false, reason: 'vuoto' });
    expect(readTeamCode(null)).toEqual({ ok: false, reason: 'vuoto' });
    expect(readTeamCode('ws://192.168.1.50:8080?token=ABC')).toEqual({ ok: false, reason: 'non-codice' });
    expect(readTeamCode(`SFTEAM1.${anna.publicKey}.${token}`)).toEqual({ ok: false, reason: 'non-codice' });
    expect(readTeamCode(`SFCHAT1.${anna.publicKey}.${token}.QQ`)).toEqual({ ok: false, reason: 'vecchio' });
    expect(readTeamCode(code, anna.publicKey)).toEqual({ ok: false, reason: 'mio' });
    for (const r of ['vuoto', 'non-codice', 'mio', 'vecchio'] as const) expect(codeError(r).length).toBeGreaterThan(10);
  });

  it('indirizzi: solo `ip:porta` di reti private, al massimo quattro', () => {
    expect(cleanAddr('192.168.8.115:47821')).toBe('192.168.8.115:47821');
    expect(cleanAddr('172.20.1.2:5000')).toBe('172.20.1.2:5000');
    for (const bad of ['8.8.8.8:47821', '172.32.0.1:47821', '192.168.1.255:47821', '192.168.1.0:47821', '192.168.1.5:80', '192.168.300.1:47821', 'casa:47821', 42]) {
      expect(cleanAddr(bad)).toBeNull();
    }
    expect(cleanAddrs(['10.0.0.1:2000', '10.0.0.1:2000', '10.0.0.2:2000', '10.0.0.3:2000', '10.0.0.4:2000', '10.0.0.5:2000'])).toHaveLength(4);
  });
});

describe('elenco del team (`roster`)', () => {
  const owner = newKeyPair(random).publicKey;
  const op = newKeyPair(random).publicKey;
  const good = { id: 'tAbCdEfGh123', name: 'Negozio', owner, rev: 2, members: [
    { id: owner, name: 'Anna', role: 'titolare', remote: 'always', joinedAt: 5 },
    { id: op, name: 'Bruno', role: 'operatore', remote: 1_800_000_000_000, joinedAt: 6, addrs: ['192.168.8.115:47821', '1.1.1.1:47821'] },
  ] };

  it('si legge pulito', () => {
    const team = parseTeamWire(good)!;
    expect(team.members[1]).toEqual({ id: op, name: 'Bruno', role: 'operatore', remote: 1_800_000_000_000, joinedAt: 6, addrs: ['192.168.8.115:47821'] });
  });

  it('senza titolare, con un ruolo inventato o un permesso strano non vale', () => {
    expect(parseTeamWire({ ...good, members: [good.members[1]] })).toBeNull();
    expect(parseTeamWire({ ...good, members: [{ ...good.members[0], role: 'operatore' }, good.members[1]] })).toBeNull();
    expect(parseTeamWire({ ...good, members: [good.members[0], { ...good.members[1], role: 'capo' }] })).toBeNull();
    expect(parseTeamWire({ ...good, members: [good.members[0], { ...good.members[1], remote: 'forse' }] })).toBeNull();
    expect(parseTeamWire({ ...good, rev: 0 })).toBeNull();
    expect(parseTeamWire(null)).toBeNull();
  });
});

describe('ciò che arriva si controlla prima di usarlo', () => {
  const a = newKeyPair(random).publicKey;
  const b = newKeyPair(random).publicKey;
  const base = { s: a, r: b };

  it('la busta ha solo versione, chi manda, numero e cifrato', () => {
    expect(parseEnvelope({ v: 1, f: a, n: 'abc', c: 'def', extra: 'x' })).toEqual({ v: 1, f: a, n: 'abc', c: 'def' });
    expect(parseEnvelope(null)).toBeNull();
    expect(parseEnvelope('testo')).toBeNull();
    expect(parseEnvelope({ v: 2, f: a, n: 'abc', c: 'def' })).toBeNull();
    expect(parseEnvelope({ v: 1, f: 'pippo', n: 'abc', c: 'def' })).toBeNull();
    expect(parseEnvelope({ v: 1, f: a, n: 'abc', c: 'x'.repeat(LIMITS.envelope + 1) })).toBeNull();
  });

  it('legge un messaggio buono e pulisce nome e testo', () => {
    const p = parsePayload(JSON.stringify({ ...base, t: 'msg', eid: 'eid-000001', id: 'msg-000001', conv: '', text: '  ciao  ', at: 1000, name: ' Anna\n Rossi ' }));
    expect(p).toEqual({ ...base, t: 'msg', eid: 'eid-000001', id: 'msg-000001', conv: '', text: 'ciao', at: 1000, name: 'Anna Rossi' });
  });

  it('rifiuta contenuti rotti o inventati', () => {
    const bad = [
      'non json', '[]', '{}', JSON.stringify({ ...base, t: 'boh' }),
      JSON.stringify({ t: 'hello', name: 'x' }),
      JSON.stringify({ ...base, t: 'msg', eid: 'eid-000001', id: 'msg-000001', conv: '', text: '   ', at: 1 }),
      JSON.stringify({ ...base, t: 'msg', eid: 'e', id: 'msg-000001', conv: '', text: 'ciao', at: 1 }),
      JSON.stringify({ ...base, t: 'msg', eid: 'eid-000001', id: 'msg-000001', conv: '../x', text: 'ciao', at: 1 }),
      JSON.stringify({ ...base, t: 'msg', eid: 'eid-000001', id: 'msg-000001', conv: '', text: 'ciao', at: 'ieri' }),
      JSON.stringify({ ...base, t: 'ack', eids: 'tutti' }),
      JSON.stringify({ ...base, t: 'read', eid: 'eid-000001', conv: '', ids: [1, 2] }),
      JSON.stringify({ ...base, t: 'group', eid: 'eid-000001', gid: 'g-00000001', name: 'x', admin: a, members: [{ id: 'finto' }], rev: 1 }),
      JSON.stringify({ ...base, t: 'group', eid: 'eid-000001', gid: 'g-00000001', name: 'x', admin: a, members: [], rev: 0 }),
      JSON.stringify({ ...base, t: 'pair', eid: 'eid-000001', token: '', name: 'x' }),
    ];
    for (const json of bad) expect(parsePayload(json)).toBeNull();
  });

  it('taglia i testi troppo lunghi e toglie i caratteri di controllo', () => {
    expect(cleanText('x'.repeat(LIMITS.text + 50))).toHaveLength(LIMITS.text);
    expect(cleanText('riga 1\nriga 2\u0000')).toBe('riga 1\nriga 2');
    expect(cleanText(42)).toBe('');
    expect(cleanName('  Mario \t\n Rossi  ')).toBe('Mario Rossi');
    expect(cleanName('n'.repeat(100))).toHaveLength(LIMITS.name);
  });
});
