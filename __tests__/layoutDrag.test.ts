import { moveItem } from '../utils/layoutOrder';
import type { LayoutField } from '../constants/layout';

const f = (id: string, extra: Partial<LayoutField> = {}): LayoutField => ({ id, type: 'custom', size: 'small', visible: true, ...extra });
const s = (id: string) => f(id, { type: 'section', size: 'full' });
const ids = (fs: LayoutField[]) => fs.map((x) => x.id).join(',');

describe('trascinamento del Layout Builder', () => {
  const base = [s('S1'), f('a'), f('b'), s('S2'), f('c'), f('d')];
  it('una voce va prima o dopo un\'altra', () => {
    expect(ids(moveItem(base, 'd', 'a', 'before'))).toBe('S1,d,a,b,S2,c');
    expect(ids(moveItem(base, 'a', 'c', 'after'))).toBe('S1,b,S2,c,a,d');
    expect(ids(moveItem(base, 'a', 'a', 'after'))).toBe(ids(base));
  });
  it('una sezione porta con sé le sue voci', () => {
    expect(ids(moveItem(base, 'S2', 'S1', 'before'))).toBe('S2,c,d,S1,a,b');
    expect(ids(moveItem(base, 'S1', 'd', 'after'))).toBe('S2,c,d,S1,a,b');
    expect(ids(moveItem(base, 'S1', 'b', 'after'))).toBe(ids(base));
  });
});

import { removeItems } from '../utils/layoutOrder';
describe('togli dal modulo', () => {
  it('toglie le voci scelte, non Posizione', () => {
    const fs = [f('a'), f('location', { type: 'base' }), f('b')];
    expect(removeItems(fs, ['a', 'location']).map((x) => x.id)).toEqual(['location', 'b']);
  });
});

import { missingRequiredFields } from '../utils/formValidation';
describe('obbligatorio dal Layout Builder (31/11)', () => {
  const cf = (id: string, required = false, isSystem = false) => ({ id, name: id, type: 'text_short', uiType: 'text', required, order: 0, isSystem }) as any;
  it('la voce decide; le Base solo se segnate', () => {
    const fields = [cf('a', true), cf('b'), cf('sku', false, true)];
    const layout = [f('a', { required: false }), f('b', { required: true }), f('sku', { type: 'base', required: true })];
    expect(missingRequiredFields(layout, fields, {}, { sku: '' }).map((x) => x.id)).toEqual(['b', 'sku']);
    expect(missingRequiredFields(layout, fields, {}).map((x) => x.id)).toEqual(['b']);
  });
});
