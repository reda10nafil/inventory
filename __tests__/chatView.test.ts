// Chat (ticket 37, CHAT2): ciò che le schermate mostrano (`utils/chat/view.ts`).
import {
  avatarColor, AVATAR_COLORS, badgeText, clock, conversationRows, dayLabel, initials, listTime, statusLabel, statusOf,
  threadItems, threadSubtitle, titleOf, totalUnread,
} from '../utils/chat/view';
import type { ChatState, Conversation, Message } from '../utils/chat/types';

const at = (h: number, m: number, d = 2) => new Date(2026, 11, d, h, m).getTime();
const NOW = at(10, 30);
const ME = 'io';

const state = (): ChatState => ({
  v: 1,
  me: { id: ME, name: 'Reda' },
  contacts: {
    bruno: { id: 'bruno', name: 'Bruno', addedAt: 1, via: 'qr', state: 'ok' },
    carla: { id: 'carla', name: 'Carla', addedAt: 1, via: 'group', state: 'ok' },
    dario: { id: 'dario', name: 'Dario', addedAt: 1, via: 'qr', state: 'pending' },
  },
  convs: {
    bruno: { id: 'bruno', kind: 'direct', name: '', members: [], rev: 0, createdAt: at(8, 0), unread: 2 },
    g1: { id: 'g1', kind: 'group', name: 'Magazzino', members: [ME, 'bruno', 'carla'], admin: ME, rev: 1, createdAt: at(7, 0), unread: 1 },
    dario: { id: 'dario', kind: 'direct', name: '', members: [], rev: 0, createdAt: at(6, 0), unread: 0 },
  },
  outbox: [],
  invites: [],
});

const msg = (over: Partial<Message>): Message => ({ id: 'm', conv: 'bruno', from: 'bruno', kind: 'text', text: 'ciao', at: at(9, 0), arrivedAt: at(9, 0), ...over });

describe('stato di un mio messaggio', () => {
  it('vale il destinatario più indietro', () => {
    expect(statusOf(msg({ from: ME, to: { a: 'read', b: 'delivered' } }))).toBe('delivered');
    expect(statusOf(msg({ from: ME, to: { a: 'read', b: 'read' } }))).toBe('read');
    expect(statusOf(msg({ from: ME, to: { a: 'pending', b: 'read' } }))).toBe('pending');
    expect(statusOf(msg({ from: ME, to: {} }))).toBe('sent');
    expect(statusOf(msg({}))).toBeNull();
    expect(['pending', 'sent', 'delivered', 'read'].map((s) => statusLabel(s as any))).toEqual(['In attesa di partire', 'Inviato', 'Consegnato', 'Letto']);
  });
});

describe('avatar', () => {
  it('iniziali dal nome', () => {
    expect(initials('Mario Rossi')).toBe('MR');
    expect(initials('  anna  ')).toBe('A');
    expect(initials('Banco 1')).toBe('B1');
    expect(initials('Gian Luca De Santis')).toBe('GS');
    expect(initials('')).toBe('?');
  });
  it('colore stabile per id', () => {
    expect(avatarColor('bruno')).toBe(avatarColor('bruno'));
    expect(AVATAR_COLORS).toContain(avatarColor('carla'));
  });
});

describe('ore e giorni scritti a mano', () => {
  it('ora di un messaggio', () => {
    expect(clock(at(9, 5))).toBe('09:05');
    expect(clock(at(18, 40))).toBe('18:40');
  });
  it('elenco: oggi l’ora, ieri, il giorno, la data', () => {
    expect(listTime(at(9, 5), NOW)).toBe('09:05');
    expect(listTime(at(23, 50, 1), NOW)).toBe('Ieri');
    expect(listTime(at(12, 0, 30 - 30 - 2), NOW)).toBe('sabato'); // 28 novembre 2026
    expect(listTime(new Date(2026, 10, 20, 12, 0).getTime(), NOW)).toBe('20/11/26');
  });
  it('separatore dei giorni', () => {
    expect(dayLabel(at(0, 1), NOW)).toBe('Oggi');
    expect(dayLabel(at(8, 0, 1), NOW)).toBe('Ieri');
    expect(dayLabel(new Date(2026, 10, 20, 12, 0).getTime(), NOW)).toBe('20 novembre 2026');
  });
});

describe('elenco delle conversazioni', () => {
  const s = state();
  const messages: Record<string, Message[]> = {
    bruno: [msg({ id: 'a', text: 'ci sei?', arrivedAt: at(9, 0) }), msg({ id: 'b', text: 'ok\narrivo', arrivedAt: at(9, 10) })],
    g1: [msg({ id: 'c', conv: 'g1', from: 'carla', text: 'buongiorno', arrivedAt: at(10, 0) })],
    dario: [msg({ id: 'd', conv: 'dario', from: ME, text: 'benvenuto', arrivedAt: at(6, 30), to: { dario: 'sent' } })],
  };
  const rows = conversationRows(s, messages);

  it('la più recente in alto, con titolo, anteprima e non letti', () => {
    expect(rows.map((r) => r.id)).toEqual(['g1', 'bruno', 'dario']);
    expect(rows[0]).toMatchObject({ title: 'Magazzino', preview: 'Carla: buongiorno', unread: 1, kind: 'group', status: null });
    expect(rows[1]).toMatchObject({ title: 'Bruno', preview: 'ok arrivo', unread: 2, status: null });
    expect(rows[2]).toMatchObject({ title: 'Dario', preview: 'benvenuto', status: 'sent', pending: true });
  });
  it('totale dei non letti e pallino', () => {
    expect(totalUnread(s)).toBe(3);
    expect(totalUnread(null)).toBe(0);
    expect(badgeText(7)).toBe('7');
    expect(badgeText(120)).toBe('99+');
  });
  it('una conversazione senza messaggi usa la data di creazione', () => {
    expect(conversationRows(s, {})[0].id).toBe('bruno');
  });
});

describe('righe di una conversazione', () => {
  const s = state();
  const group = s.convs.g1 as Conversation;
  const list: Message[] = [
    msg({ id: 's', conv: 'g1', from: '', kind: 'system', text: 'Hai creato il gruppo', at: at(8, 0, 1) }),
    msg({ id: '1', conv: 'g1', from: 'bruno', text: 'uno', at: at(9, 0) }),
    msg({ id: '2', conv: 'g1', from: 'bruno', text: 'due', at: at(9, 1) }),
    msg({ id: '3', conv: 'g1', from: ME, text: 'tre', at: at(9, 2), to: { bruno: 'read', carla: 'sent' }, re: '1' }),
    msg({ id: '4', conv: 'g1', from: 'carla', text: 'quattro', at: at(9, 3), re: 'sparito' }),
  ];
  const items = threadItems(group, list, s, NOW);

  it('separatori dei giorni, righe di servizio e bolle', () => {
    expect(items.map((i) => i.type)).toEqual(['day', 'system', 'day', 'msg', 'msg', 'msg', 'msg']);
    expect(items[0]).toMatchObject({ type: 'day', label: 'Ieri' });
    expect(items[2]).toMatchObject({ type: 'day', label: 'Oggi' });
  });
  it('nel gruppo il nome sta solo sul primo messaggio di fila di una persona', () => {
    const bubbles = items.filter((i) => i.type === 'msg') as Extract<typeof items[number], { type: 'msg' }>[];
    expect(bubbles.map((b) => b.showName)).toEqual([true, false, false, true]);
    expect(bubbles.map((b) => b.mine)).toEqual([false, false, true, false]);
    expect(bubbles[2].status).toBe('sent');
    expect(bubbles[2].quote).toEqual({ name: 'Bruno', text: 'uno' });
    expect(bubbles[3].quote).toBeUndefined();
  });
  it('a due il nome non si ripete sulle bolle', () => {
    const direct = threadItems(s.convs.bruno, [msg({ id: '1' })], s, NOW);
    expect(direct.filter((i) => i.type === 'msg').every((i: any) => i.showName === false)).toBe(true);
  });
  it('titolo e sottotitolo', () => {
    expect(titleOf(group, s.contacts)).toBe('Magazzino');
    expect(threadSubtitle(group, s)).toBe('Tu, Bruno, Carla');
    expect(threadSubtitle({ ...group, left: true }, s)).toBe('Non fai più parte del gruppo');
    expect(threadSubtitle(s.convs.bruno, s)).toBe('Cifrata da telefono a telefono');
    expect(threadSubtitle(s.convs.dario, s)).toBe('In attesa che confermi il collegamento');
  });
});
