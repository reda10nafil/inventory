import { benchEnvelope } from '../utils/sync/bench';

describe('misura di una busta sul telefono', () => {
  it('dà i millisecondi di ogni passaggio, senza errori', () => {
    const b = benchEnvelope(10_000, 2);
    expect(b.kb).toBe(10);
    for (const k of ['seal', 'open', 'b64enc', 'b64dec', 'json', 'tcp'] as const) expect(b[k]).toBeGreaterThanOrEqual(0);
  });
});
