// Wi-Fi del negozio (ticket 36, 2/12): stretta di mano con prova della chiave, righe sul filo, dove cercare i colleghi.
// Regole del team: chi può usare internet (permesso del titolare). Tutto senza rete vera.
import { randomBytes } from 'crypto';
import { newKeyPair } from '../utils/chat/crypto';
import { LineReader, MAX_LINE, checkProof, frameLine, isPrivateIp, makeHi, makeProof, parseFrame, splitAddr, subnetCandidates } from '../utils/chat/lan';
import { activeMembers, canTalk, endOfDay, grantActive, grantLabel, netLink, remoteAllowed } from '../utils/chat/team';
import type { Team } from '../utils/chat/types';

const random = (n: number) => new Uint8Array(randomBytes(n));

describe('stretta di mano sul Wi-Fi', () => {
  const a = newKeyPair(random);
  const b = newKeyPair(random);
  const m = newKeyPair(random); // chi si finge un altro

  function handshake() {
    const ha = makeHi(a.publicKey, random);
    const hb = makeHi(b.publicKey, random);
    return { na: ha.nonce, nb: hb.nonce };
  }

  it('chi ha la chiave segreta si fa riconoscere, nei due versi', () => {
    const { na, nb } = handshake();
    const pa = makeProof(a.publicKey, a.secretKey, b.publicKey, na, nb, random)!;
    const pb = makeProof(b.publicKey, b.secretKey, a.publicKey, nb, na, random)!;
    expect(pa.t).toBe('proof');
    expect(checkProof(pa as any, b.publicKey, b.secretKey, a.publicKey, nb, na)).toBe(true);
    expect(checkProof(pb as any, a.publicKey, a.secretKey, b.publicKey, na, nb)).toBe(true);
  });

  it('chi dice di essere A senza la sua chiave non passa', () => {
    const { na, nb } = handshake();
    // M ha solo la sua chiave segreta ma dichiara la chiave pubblica di A
    const fake = makeProof(a.publicKey, m.secretKey, b.publicKey, na, nb, random)!;
    expect(checkProof(fake as any, b.publicKey, b.secretKey, a.publicKey, nb, na)).toBe(false);
  });

  it('una prova rimandata indietro (riflessa) non vale: dentro c’è chi prova', () => {
    const { na, nb } = handshake();
    // B fa la sua prova per A; qualcuno la rimanda a B dicendo che viene da A
    const pb = makeProof(b.publicKey, b.secretKey, a.publicKey, nb, na, random)!;
    expect(checkProof(pb as any, b.publicKey, b.secretKey, a.publicKey, nb, na)).toBe(false);
    // e nemmeno scambiando i numeri
    expect(checkProof(pb as any, b.publicKey, b.secretKey, a.publicKey, na, nb)).toBe(false);
  });

  it('una prova vecchia (numeri di un altro collegamento) non vale', () => {
    const first = handshake();
    const old = makeProof(a.publicKey, a.secretKey, b.publicKey, first.na, first.nb, random)!;
    const second = handshake();
    expect(checkProof(old as any, b.publicKey, b.secretKey, a.publicKey, second.nb, second.na)).toBe(false);
  });

  it('con sé stessi non ci si collega', () => {
    const { na, nb } = handshake();
    const p = makeProof(a.publicKey, a.secretKey, a.publicKey, na, nb, random)!;
    expect(checkProof(p as any, a.publicKey, a.secretKey, a.publicKey, nb, na)).toBe(false);
  });
});

describe('righe sul filo', () => {
  const a = newKeyPair(random);

  it('i pezzi che arrivano a metà si ricompongono in righe', () => {
    const r = new LineReader();
    const line = frameLine({ t: 'ping' });
    expect(r.push(line.slice(0, 3))).toEqual([]);
    expect(r.push(line.slice(3) + frameLine({ t: 'ping' }))).toEqual(['{"t":"ping"}', '{"t":"ping"}']);
  });

  it('una riga troppo lunga chiude il collegamento', () => {
    const r = new LineReader();
    r.push('x'.repeat(MAX_LINE + 10));
    expect(r.overflow).toBe(true);
  });

  it('si accettano solo cornici note e pulite', () => {
    const hi = makeHi(a.publicKey, random).frame;
    expect(parseFrame(JSON.stringify(hi))).toEqual(hi);
    expect(parseFrame('{"t":"ping"}')).toEqual({ t: 'ping' });
    // la risposta al ping (2/12); un valore strano vale come ping qualsiasi
    expect(parseFrame('{"t":"ping","r":1}')).toEqual({ t: 'ping', r: 1 });
    expect(parseFrame('{"t":"ping","r":"x"}')).toEqual({ t: 'ping' });
    expect(parseFrame(JSON.stringify({ t: 'env', e: { v: 1, f: a.publicKey, n: 'abc', c: 'def', x: 1 } }))).toEqual({ t: 'env', e: { v: 1, f: a.publicKey, n: 'abc', c: 'def' } });
    for (const bad of ['', 'ciao', '[]', '{"t":"hi","v":2,"k":"x","n":"y"}', `{"t":"hi","v":1,"k":"${a.publicKey}","n":"corto"}`, '{"t":"env","e":{}}', '{"t":"boh"}']) {
      expect(parseFrame(bad)).toBeNull();
    }
  });
});

describe('dove cercare i colleghi', () => {
  it('solo reti private', () => {
    expect(isPrivateIp('192.168.8.100')).toBe(true);
    expect(isPrivateIp('10.1.2.3')).toBe(true);
    expect(isPrivateIp('100.67.164.101')).toBe(false); // indirizzo di Tailscale: non è il Wi-Fi del negozio
    expect(isPrivateIp('8.8.8.8')).toBe(false);
    expect(isPrivateIp('192.168.8.255')).toBe(false);
  });

  it('gli altri indirizzi della rete, prima i vicini, senza il mio', () => {
    const list = subnetCandidates('192.168.8.100');
    expect(list).toHaveLength(253);
    expect(list.slice(0, 4)).toEqual(['192.168.8.99', '192.168.8.101', '192.168.8.98', '192.168.8.102']);
    expect(list).not.toContain('192.168.8.100');
    expect(list).toContain('192.168.8.115');
    expect(subnetCandidates('8.8.8.8')).toEqual([]);
  });

  it('`ip:porta`', () => {
    expect(splitAddr('192.168.8.115:47821')).toEqual({ host: '192.168.8.115', port: 47821 });
    expect(splitAddr('8.8.8.8:47821')).toBeNull();
    expect(splitAddr('192.168.8.115')).toBeNull();
  });
});

describe('regole del team: chi può usare internet', () => {
  const now = new Date(2026, 11, 2, 10, 0).getTime();
  const team: Team = {
    id: 'tteam', name: 'Negozio', owner: 'A', rev: 3,
    members: {
      A: { id: 'A', name: 'Anna', role: 'titolare', remote: 'always', joinedAt: 1 },
      B: { id: 'B', name: 'Bruno', role: 'operatore', remote: 'no', joinedAt: 2 },
      C: { id: 'C', name: 'Carla', role: 'operatore', remote: 'always', joinedAt: 3 },
      D: { id: 'D', name: 'Dario', role: 'operatore', remote: endOfDay(now), joinedAt: 4 },
      E: { id: 'E', name: 'Elena', role: 'operatore', remote: 'always', joinedAt: 5, removed: true },
    },
  };

  it('il titolare sempre; gli operai col permesso, finché vale', () => {
    expect(remoteAllowed(team, 'A', now)).toBe(true);
    expect(remoteAllowed(team, 'B', now)).toBe(false);
    expect(remoteAllowed(team, 'C', now)).toBe(true);
    expect(remoteAllowed(team, 'D', now)).toBe(true);
    expect(remoteAllowed(team, 'D', endOfDay(now) + 1)).toBe(false);
    expect(remoteAllowed(team, 'E', now)).toBe(false); // tolta
    expect(remoteAllowed(team, 'X', now)).toBe(false); // sconosciuto
  });

  it('internet tra due telefoni solo se ce l’hanno tutti e due', () => {
    expect(netLink(team, 'A', 'C', now)).toBe(true);
    expect(netLink(team, 'A', 'B', now)).toBe(false);
    expect(netLink(team, 'B', 'A', now)).toBe(false);
    expect(netLink(team, 'C', 'D', now)).toBe(true);
  });

  it('si parla solo dentro il team; chi è fuori non parla con nessuno', () => {
    expect(canTalk(team, 'A', 'B')).toBe(true);
    expect(canTalk(team, 'A', 'E')).toBe(false);
    expect(canTalk(team, 'A', 'A')).toBe(false);
    expect(canTalk({ ...team, left: true }, 'B', 'A')).toBe(false);
    expect(canTalk(undefined, 'A', 'B')).toBe(false);
    expect(activeMembers(team).map((m) => m.id)).toEqual(['A', 'B', 'C', 'D']);
  });

  it('il permesso in parole', () => {
    expect(grantLabel('always', now)).toBe('Sempre');
    expect(grantLabel('no', now)).toBe('No');
    expect(grantLabel(endOfDay(now), now)).toBe('Fino alle 23:59');
    expect(grantLabel(now - 1, now)).toBe('No');
    expect(grantActive(undefined, now)).toBe(false);
  });
});
