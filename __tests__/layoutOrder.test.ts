import {
  editableFields, orderByLayout,
  addItem, addSection, canHide, editLayout, migrateLayout, moveBelowSection, moveStep, moveTo, readLayout, removeSection,
  setHidden, sizeRule, withRequiredVisible,
} from '../utils/layoutOrder';
import { DEFAULT_LAYOUT, type LayoutField } from '../constants/layout';
import type { CustomField, ProductCustomData } from '../types';

describe('editableFields (D03)', () => {
  const fields = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const layout = [
    { id: 'sku', type: 'base', visible: true },
    { id: 'c', type: 'custom', visible: true },
    { id: 'a', type: 'custom', visible: true },
    { id: 'b', type: 'custom', visible: false },
  ];
  it('mostra i campi del modulo anche vuoti, nell\'ordine del layout', () => {
    expect(editableFields(fields, layout, []).map((f) => f.id)).toEqual(['c', 'a']);
  });
  it('aggiunge i campi già compilati anche se nascosti o fuori dal layout, in fondo', () => {
    expect(editableFields(fields, layout, ['d', 'b']).map((f) => f.id)).toEqual(['c', 'a', 'b', 'd']);
  });
});

const item = (id: string, value: string) => ({ value, fieldSnapshot: { id } }) as unknown as ProductCustomData;

describe('orderByLayout (D04)', () => {
  it('mette i campi nell\'ordine del layout', () => {
    const data = [item('c', '3'), item('a', '1'), item('b', '2')];
    expect(orderByLayout(data, ['sku', 'a', 'b', 'section_x', 'c']).map((d) => d.value)).toEqual(['1', '2', '3']);
  });

  it('lascia in fondo, nell\'ordine di prima, i campi che il layout non ha', () => {
    const data = [item('z', 'z'), item('b', 'b'), item('y', 'y'), item('a', 'a')];
    expect(orderByLayout(data, ['a', 'b']).map((d) => d.value)).toEqual(['a', 'b', 'z', 'y']);
  });
});

// ── MOD1 (ticket 24) ──────────────────────────────────────────────────────────────────────────────────────────

const L = (id: string, type: LayoutField['type'] = 'base', visible = true, extra: Partial<LayoutField> = {}): LayoutField =>
  ({ id, type, size: 'medium', visible, ...extra });
const idsOf = (fs: readonly LayoutField[]) => fs.map((f) => f.id);

describe('migrateLayout (CAM-L11)', () => {
  it("una version vecchia tiene le voci dell'utente e mette in fondo, nascoste, le predefinite che mancano", () => {
    const old = { version: 3, fields: [L('field_a', 'custom'), L('sku', 'base', false, { icon: 'tag' }), L('location')], extra: 'x' };
    const m = migrateLayout(old);
    expect(m.version).toBe(4);
    expect(idsOf(m.fields).slice(0, 3)).toEqual(['field_a', 'sku', 'location']);
    expect(m.fields[1]).toEqual(L('sku', 'base', false, { icon: 'tag' }));
    const added = m.fields.slice(3);
    expect(added.every((f) => f.type !== 'section' && !f.visible)).toBe(true);
    expect(idsOf(added)).toEqual(DEFAULT_LAYOUT.fields.filter((f) => f.type !== 'section' && !['sku', 'location'].includes(f.id)).map((f) => f.id));
    expect((m as any).extra).toBe('x');
  });
  it('senza version vale come vecchia; Posizione mancante entra visibile', () => {
    const m = migrateLayout({ fields: [L('field_a', 'custom')] });
    expect(m.fields.find((f) => f.id === 'location')?.visible).toBe(true);
    expect(m.fields.find((f) => f.id === 'sku')?.visible).toBe(false);
  });
  it("una version 4 resta com'è (stesso oggetto), chiavi sconosciute comprese", () => {
    const cur = { version: 4, fields: [L('sku', 'base', true, { collapsed: true })], lateFields: ['height', 'stock'], byCategory: { c1: [] } };
    expect(migrateLayout(cur)).toBe(cur);
  });
  it('voci doppie o rotte si scartano in lettura', () => {
    const m = migrateLayout({ version: 4, fields: [L('sku'), L('sku'), { nope: 1 }] });
    expect(idsOf(m.fields)).toEqual(['sku']);
  });
});

describe('readLayout: S2 e Posizione (CAM-L3)', () => {
  it('Posizione nascosta si legge visibile; il resto non cambia', () => {
    const r = readLayout({ version: 4, lateFields: ['height', 'stock'], fields: [L('sku'), L('location', 'base', false), L('weight', 'base', false)] });
    expect(r.fields.map((f) => [f.id, f.visible])).toEqual([['sku', true], ['location', true], ['weight', false]]);
  });
  it("l'Altezza nascosta o tolta dal Modulo non torna (lateFields)", () => {
    const tolta = readLayout({ version: 4, lateFields: ['height', 'stock'], fields: [L('location'), L('length'), L('weight')] });
    expect(idsOf(tolta.fields)).not.toContain('height');
    const nascosta = readLayout({ version: 4, lateFields: ['height', 'stock'], fields: [L('location'), L('weight'), L('height', 'base', false)] });
    expect(nascosta.fields.find((f) => f.id === 'height')?.visible).toBe(false);
  });
  it("un layout migrato riceve l'Altezza una volta sola", () => {
    const r = readLayout({ version: 3, fields: [L('location'), L('weight')] });
    expect(idsOf(r.fields).filter((id) => id === 'height')).toHaveLength(1);
    expect(r.lateFields).toContain('height');
  });
});

describe('regole del Modulo', () => {
  const base = [L('images'), L('section_a', 'section'), L('sku'), L('location'), L('section_b', 'section'), L('weight'), L('field_x', 'custom')];
  it('Posizione non si nasconde; SKU e Foto sì', () => {
    expect(canHide('location')).toBe(false);
    expect(setHidden(base, 'location', true).find((f) => f.id === 'location')?.visible).toBe(true);
    expect(setHidden(base, 'sku', true).find((f) => f.id === 'sku')?.visible).toBe(false);
    expect(setHidden(base, 'images', true).find((f) => f.id === 'images')?.visible).toBe(false);
  });
  it('withRequiredVisible rimette Posizione dopo lo SKU', () => {
    expect(idsOf(withRequiredVisible([L('images'), L('sku'), L('weight')]))).toEqual(['images', 'sku', 'location', 'weight']);
    const same = [L('location')];
    expect(withRequiredVisible(same)).toBe(same);
  });
  it('sposta in cima, in fondo, di un passo', () => {
    expect(idsOf(moveTo(base, 'weight', 'top'))[0]).toBe('weight');
    expect(idsOf(moveTo(base, 'sku', 'bottom')).at(-1)).toBe('sku');
    expect(idsOf(moveStep(base, 'sku', -1))).toEqual(['images', 'sku', 'section_a', 'location', 'section_b', 'weight', 'field_x']);
    expect(moveStep(base, 'images', -1)).toEqual(base);
  });
  it('sposta sotto la sezione: in fondo a quella sezione', () => {
    expect(idsOf(moveBelowSection(base, 'field_x', 'section_a'))).toEqual(['images', 'section_a', 'sku', 'location', 'field_x', 'section_b', 'weight']);
    expect(idsOf(moveBelowSection(base, 'sku', 'section_b'))).toEqual(['images', 'section_a', 'location', 'section_b', 'weight', 'field_x', 'sku']);
  });
  it('la sezione nuova va in fondo o sotto la voce scelta; togliere una sezione lascia le voci', () => {
    expect(idsOf(addSection(base, 'Nuova', 'section_n')).at(-1)).toBe('section_n');
    expect(idsOf(addSection(base, 'Nuova', 'section_n', 'sku'))).toEqual(['images', 'section_a', 'sku', 'section_n', 'location', 'section_b', 'weight', 'field_x']);
    expect(idsOf(removeSection(base, 'section_b'))).toEqual(['images', 'section_a', 'sku', 'location', 'weight', 'field_x']);
    expect(removeSection(base, 'sku')).toEqual(base);
  });
  it("aggiungere una voce che c'è nascosta la mostra, una nuova va in fondo", () => {
    expect(addItem([L('weight', 'base', false)], L('weight')).map((f) => f.visible)).toEqual([true]);
    expect(idsOf(addItem(base, L('field_y', 'custom'))).at(-1)).toBe('field_y');
  });
});

describe('sizeRule (CAM-L5)', () => {
  const cf = (o: Partial<CustomField>) => ({ id: 'f', name: 'F', type: 'text_short', uiType: 'text', required: false, order: 0, ...o }) as CustomField;
  it('Base', () => {
    expect(sizeRule(L('sku'))).toBe('respected');
    expect(sizeRule(L('weight'))).toBe('respected');
    expect(sizeRule(L('images'))).toBe('respected'); // 30/11: Foto e Note con la grandezza
    expect(sizeRule(L('technicalNotes'))).toBe('respected');
    expect(sizeRule(L('furType'))).toBe('wide');
    expect(sizeRule(L('folder'))).toBe('rail');
    expect(sizeRule(L('location'))).toBe('rail');
    expect(sizeRule(L('location'), cf({ look: 'dropdown' }))).toBe('respected');
  });
  it('personalizzati', () => {
    expect(sizeRule(L('f', 'custom'), cf({}))).toBe('respected');
    expect(sizeRule(L('f', 'custom'), cf({ type: 'images', uiType: 'images' as any }))).toBe('wide');
    expect(sizeRule(L('f', 'custom'), cf({ type: 'single_choice', uiType: 'grid' }))).toBe('wide');
    expect(sizeRule(L('f', 'custom'), cf({ type: 'single_choice', uiType: 'grid', look: 'chips' }))).toBe('rail');
    expect(sizeRule(L('f', 'custom'), cf({ type: 'single_choice', uiType: 'picker' }))).toBe('respected');
  });
});

describe('editLayout (CAM-L6)', () => {
  const fields = [L('sku'), L('section_m', 'section'), L('weight', 'base', false), L('section_h', 'section', false), L('field_a', 'custom'), L('field_b', 'custom', false)];
  it('ordine e sezioni del modulo, senza le voci nascoste vuote', () => {
    expect(idsOf(editLayout(fields, () => false))).toEqual(['sku', 'section_m', 'field_a']);
  });
  it('le voci nascoste con un valore compaiono al loro posto; quelle fuori dal modulo in fondo', () => {
    const has = (id: string) => ['weight', 'field_b', 'section_h'].includes(id);
    expect(idsOf(editLayout(fields, has, ['field_z', 'field_a']))).toEqual(['sku', 'section_m', 'weight', 'field_a', 'field_b', 'field_z']);
  });
});
