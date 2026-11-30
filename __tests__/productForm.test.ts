// Modulo di Modifica (31/11): quello salvato col prodotto; per i prodotti di prima il modello più vicino.
import { productFormFields, snapshotForm, type FormCandidate } from '../utils/productForm';
import type { LayoutField } from '../constants/layout';
import type { ProductCustomData } from '../types';

const base = (id: string, size: LayoutField['size'] = 'full', visible = true): LayoutField => ({ id, type: 'base', size, visible });
const custom = (id: string, size: LayoutField['size'] = 'medium', visible = true): LayoutField => ({ id, type: 'custom', size, visible });
const data = (...ids: string[]): ProductCustomData[] => ids.map((id) => ({ value: 'x', fieldSnapshot: { id, name: id } as any }));
const none = () => false;

const pellicce: FormCandidate = { id: 'pellicce', name: 'Pellicce', fields: [base('images'), base('sku'), base('furType'), base('location', 'medium'), base('folder', 'medium')] };
const borse: FormCandidate = { id: 'borse', name: 'Borse', fields: [base('location'), custom('materiale'), custom('chiusura')] };
const camicia: FormCandidate = { id: 'model_1', name: 'Camicia', fields: [base('location'), custom('taglia'), custom('colore'), custom('materiale', 'small', false)] };

describe('snapshotForm', () => {
  it('salva solo le voci visibili, leggere, col modello', () => {
    const form = snapshotForm([
      { ...base('sku'), pinned: true, collapsed: false },
      base('furType', 'full', false),
      { ...custom('taglia', 'small'), required: true, icon: 'straighten' },
      { id: 'section_1', type: 'section', size: 'full', visible: true, label: 'MISURE' },
    ], { id: 'model_1', name: 'Camicia' });
    expect(form).toEqual({
      modelId: 'model_1',
      modelName: 'Camicia',
      fields: [
        base('sku'),
        { id: 'taglia', type: 'custom', size: 'small', visible: true, icon: 'straighten', required: true },
        { id: 'section_1', type: 'section', size: 'full', visible: true, label: 'MISURE' },
      ],
    });
  });

  it('senza modello non scrive le chiavi del modello', () => {
    expect(snapshotForm([base('location')], null)).toEqual({ fields: [base('location')] });
  });
});

describe('productFormFields', () => {
  const models = [camicia, pellicce, borse];

  it('usa il modulo salvato col prodotto, qualunque modello sia attivo', () => {
    const r = productFormFields(
      { form: { modelId: 'borse', modelName: 'Borse', fields: borse.fields as LayoutField[] }, customData: [] },
      { current: camicia.fields, models, hasBaseValue: none },
    );
    expect(r.source).toBe('saved');
    expect(r.modelName).toBe('Borse');
    expect(r.fields.map((f) => f.id)).toEqual(['location', 'materiale', 'chiusura']);
  });

  it('prodotto di prima: il modello con più campi del prodotto', () => {
    const r = productFormFields({ customData: data('materiale', 'chiusura') }, { current: camicia.fields, models, hasBaseValue: none });
    expect(r.source).toBe('model');
    expect(r.modelName).toBe('Borse');
  });

  it('un campo nascosto nel modello non conta per sceglierlo', () => {
    const r = productFormFields({ customData: data('materiale') }, { current: pellicce.fields, models: [camicia, borse], hasBaseValue: none });
    expect(r.modelName).toBe('Borse');
  });

  it('prodotto di prima senza campi di un modello: Pellicce, non il modello attivo', () => {
    const r = productFormFields({ customData: [] }, { current: camicia.fields, models, hasBaseValue: none });
    expect(r.source).toBe('pellicce');
    expect(r.fields.map((f) => f.id)).toEqual(['images', 'sku', 'furType', 'location', 'folder']);
  });

  it('senza modelli: il modulo attuale, con la Posizione aggiunta se manca', () => {
    const r = productFormFields({ customData: [] }, { current: [base('sku')], models: [], hasBaseValue: none });
    expect(r.source).toBe('current');
    expect(r.fields.map((f) => f.id)).toEqual(['sku', 'location']);
  });

  it('le voci Base con un valore che il modulo non ha vanno in fondo', () => {
    const r = productFormFields(
      { form: { fields: [base('location')] }, customData: [] },
      { current: pellicce.fields, models, hasBaseValue: (id) => id === 'sellPrice' || id === 'sku' },
    );
    expect(r.fields).toEqual([base('location'), base('sku'), base('sellPrice')]);
  });

  it('un modulo salvato vuoto conta come assente', () => {
    const r = productFormFields({ form: { fields: [] }, customData: data('taglia') }, { current: pellicce.fields, models, hasBaseValue: none });
    expect(r.source).toBe('model');
    expect(r.modelName).toBe('Camicia');
  });

  it('non cambia le voci del modulo salvato', () => {
    const fields = [base('location')];
    const r = productFormFields({ form: { fields }, customData: [] }, { current: [], models, hasBaseValue: () => true });
    r.fields[0].size = 'small';
    expect(fields[0].size).toBe('full');
  });
});
