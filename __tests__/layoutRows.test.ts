import { moveRow, moveSide, rowsOf } from '../utils/layoutOrder';
import type { LayoutField } from '../constants/layout';

const f = (id: string, size: LayoutField['size'], extra: Partial<LayoutField> = {}): LayoutField => ({ id, type: 'custom', size, visible: true, ...extra });
const ids = (fs: LayoutField[]) => fs.map((x) => x.id);
const rows = (fs: LayoutField[]) => rowsOf(fs).map((r) => r.map((x) => x.id).join(','));

describe('righe del modulo', () => {
  const base = [f('a', 'small'), f('b', 'small'), f('c', 'small'), f('d', 'medium'), f('e', 'medium'), f('g', 'full')];

  it('va a capo quando la riga è piena; sezioni e nascosti', () => {
    expect(rows(base)).toEqual(['a,b,c', 'd,e', 'g']);
    expect(rows([f('a', 'medium'), f('s', 'full', { type: 'section' }), f('b', 'small'), f('h', 'small', { visible: false })])).toEqual(['a', 's', 'b']);
    expect(rows([f('a', 'medium'), f('b', 'small'), f('c', 'medium')])).toEqual(['a,b', 'c']);
  });

  it('la larghezza vera conta (un binario prende la riga)', () => {
    expect(rowsOf(base, (x) => (x.id === 'b' ? 'full' : x.size)).map((r) => ids(r).join(','))).toEqual(['a', 'b', 'c,d', 'e', 'g']);
  });

  it('← e → saltano i nascosti', () => {
    const fs = [f('a', 'small'), f('h', 'small', { visible: false }), f('b', 'small')];
    expect(ids(moveSide(fs, 'b', -1))).toEqual(['b', 'a', 'h']);
    expect(ids(moveSide(fs, 'a', 1))).toEqual(['h', 'b', 'a']);
    expect(ids(moveSide(fs, 'a', -1))).toEqual(['a', 'h', 'b']);
  });

  it('↑ va a inizio della riga sopra, ↓ in fondo alla riga sotto', () => {
    expect(rows(moveRow(base, 'd', -1))).toEqual(['d,a', 'b,c', 'e', 'g']);
    expect(rows(moveRow(base, 'a', 1))).toEqual(['b,c', 'd,e', 'a', 'g']);
    expect(ids(moveRow(base, 'a', -1))).toEqual(ids(base));
    expect(ids(moveRow(base, 'g', 1))).toEqual(ids(base));
  });
});
