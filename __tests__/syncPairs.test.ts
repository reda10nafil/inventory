// Internet sul websocket aperto (3/12): canale per coppia di telefoni e quando usarlo (`utils/sync/pairs.ts`).
import { PAIR_FRESH_MS, PAIR_HELLO_MS, PAIR_MAX, PairBook, pairTopic } from '../utils/sync/pairs';

describe('canali di coppia su internet', () => {
  it('lo stesso nome dai due lati, diverso per ogni coppia', () => {
    expect(pairTopic('sfc1-aaa', 'sfc1-bbb')).toBe(pairTopic('sfc1-bbb', 'sfc1-aaa'));
    expect(pairTopic('sfc1-aaa', 'sfc1-bbb')).not.toBe(pairTopic('sfc1-aaa', 'sfc1-ccc'));
    expect(pairTopic('sfc1-aaa', 'sfc1-bbb')).toMatch(/^sfp1-[A-Za-z0-9_-]{40}$/);
  });

  it('websocket solo con il canale aperto e l\'altro sentito da poco; se no HTTP come prima', () => {
    let now = 1_000_000;
    const book = new PairBook(() => now);
    expect(book.live('x')).toBe(false);
    expect(book.shouldJoin('x')).toBe(true);
    book.joining('x');
    expect(book.shouldJoin('x')).toBe(false);
    book.heard('x');
    expect(book.live('x')).toBe(false); // canale non ancora aperto
    book.setJoined('x', true);
    expect(book.live('x')).toBe(true);
    now += PAIR_FRESH_MS + 1;
    expect(book.live('x')).toBe(false); // l'altro non si sente da troppo: forse non è più nel canale
    book.heard('x');
    book.setJoined('x', false);
    expect(book.live('x')).toBe(false);
  });

  it('«ci sono» al massimo ogni tanto, e mai a canale chiuso', () => {
    let now = 0;
    const book = new PairBook(() => now);
    book.joining('x');
    expect(book.hello('x')).toBe(false);
    book.setJoined('x', true);
    expect(book.hello('x')).toBe(true);
    expect(book.hello('x')).toBe(false);
    now += PAIR_HELLO_MS;
    expect(book.hello('x')).toBe(true);
  });

  it('non più di PAIR_MAX canali', () => {
    const book = new PairBook();
    for (let i = 0; i < PAIR_MAX; i += 1) book.joining(`t${i}`);
    expect(book.shouldJoin('altro')).toBe(false);
  });
});
