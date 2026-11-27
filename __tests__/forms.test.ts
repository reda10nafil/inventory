import { formFor, formFromTemplate, formOwner, isRequiredIn, lostOnChange, missingInForm, withCategoryForm, withoutCategoryForm } from '../utils/forms';
import { missingRequiredFields } from '../utils/formValidation';
import type { LayoutField } from '../constants/layout';
import type { CustomField } from '../types';

const L = (id: string, type: LayoutField['type'] = 'custom', extra: Partial<LayoutField> = {}): LayoutField => ({ id, type, size: 'medium', visible: true, ...extra });
const cat = (id: string, parentId?: string) => ({ id, name: id, ...(parentId && { parentId }) });
const cf = (id: string, required = false): CustomField => ({ id, name: id, type: 'text_short', uiType: 'text', required, order: 0 });

const libs = [cat('pellicce'), cat('visone', 'pellicce'), cat('borse'), cat('zaini', 'borse'), cat('usato')];
const all = [L('sku', 'base'), L('location', 'base'), L('taglia'), L('furType', 'base')];

describe('formFor (ticket 25)', () => {
  it('senza byCategory è il modulo di sempre', () => {
    const layout = { fields: all };
    expect(formFor('pellicce', libs, layout)).toBe(all);
    expect(formFor(undefined, libs, layout)).toBe(all);
    expect(formOwner('pellicce', libs, layout)).toBeNull();
  });
  it('la categoria usa il suo modulo; la sottocategoria quello della principale finché non ha il suo', () => {
    const pel = [L('location', 'base'), L('furType', 'base')];
    const layout = { fields: all, byCategory: { pellicce: pel } };
    expect(formFor('pellicce', libs, layout)).toBe(pel);
    expect(formFor('visone', libs, layout)).toBe(pel);
    expect(formOwner('visone', libs, layout)).toBe('pellicce');
    const vis = [L('location', 'base')];
    expect(formFor('visone', libs, withCategoryForm(layout, 'visone', vis))).toBe(vis);
    expect(formFor('borse', libs, layout)).toBe(all);
  });
  it('cicli e genitori spariti non bloccano; le categorie cancellate si ignorano', () => {
    const giro = [cat('a', 'b'), cat('b', 'a')];
    expect(formFor('a', giro, { fields: all, byCategory: { x: [] } })).toBe(all);
    const orfana = [cat('figlia', 'sparita')];
    expect(formFor('figlia', orfana, { fields: all, byCategory: { sparita: [L('x')] } })).toBe(all);
    expect(formFor('vecchia', libs, { fields: all, byCategory: { vecchia: [L('x')] } })).toBe(all);
  });
  it('«Come Pellicce» toglie il modulo della sottocategoria', () => {
    const layout = withCategoryForm({ fields: all }, 'visone', [L('a')]);
    expect(withoutCategoryForm(layout, 'visone').byCategory).toEqual({});
    expect(withoutCategoryForm({ fields: all }, 'visone')).toEqual({ fields: all });
  });
});

describe('obbligatori per modulo', () => {
  const fields = [cf('taglia', true), cf('colore'), cf('brand', true)];
  it('required della voce vale sopra quello del campo', () => {
    expect(isRequiredIn({}, { required: true })).toBe(true);
    expect(isRequiredIn({ required: false }, { required: true })).toBe(false);
    expect(isRequiredIn({ required: true }, { required: false })).toBe(true);
  });
  it('senza required nelle voci è uguale a missingRequiredFields', () => {
    const form = [L('taglia'), L('colore'), L('brand', 'custom', { visible: false })];
    expect(missingInForm(form, fields, {})).toEqual(missingRequiredFields(form, fields, {}));
  });
  it('un obbligatorio del registro fuori dal modulo della categoria non blocca; required del modulo sì', () => {
    const pel = [L('colore', 'custom', { required: true })];
    expect(missingInForm(pel, fields, {}).map((f) => f.id)).toEqual(['colore']);
    expect(missingInForm(pel, fields, { colore: 'Nero' })).toEqual([]);
  });
});

describe('cambio di categoria e modelli', () => {
  it('lostOnChange: solo i campi con un valore che spariscono', () => {
    const from = [L('taglia'), L('colore'), L('note')];
    const to = [L('colore')];
    expect(lostOnChange(from, to, { taglia: 'M', colore: 'Nero', note: '' })).toEqual(['taglia']);
    expect(lostOnChange(from, from, { taglia: 'M' })).toEqual([]);
  });
  it('formFromTemplate: Base del modulo, poi i campi del modello con il loro obbligatorio', () => {
    const base = [L('images', 'base'), L('location', 'base'), L('weight', 'base', { visible: false }), L('vecchio')];
    const out = formFromTemplate(base, [{ id: 'brand', type: 'custom', required: true }, { id: 'weight', type: 'base' }, { id: 'brand', type: 'custom' }]);
    expect(out.map((f) => f.id)).toEqual(['images', 'location', 'weight', 'brand']);
    expect(out.find((f) => f.id === 'weight')?.visible).toBe(true);
    expect(out.find((f) => f.id === 'brand')?.required).toBe(true);
  });
});
