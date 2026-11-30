import { addModel, chooseModel, initStore, readModelStore, removeModel, withActiveFields, freeName } from '../utils/formModelStore';
import type { LayoutField } from '../constants/layout';

const f = (id: string): LayoutField => ({ id, type: 'custom', size: 'small', visible: true });

describe('modelli del modulo', () => {
  it('primo avvio: il modulo salvato è Pellicce; Borse attivo se era scelto', () => {
    expect(initStore([f('a')]).active).toBe('pellicce');
    const s = initStore([f('a')], [f('b')]);
    expect(s.active).toBe('borse');
    expect(s.models.map((m) => m.id)).toEqual(['pellicce', 'borse']);
  });
  it('scegliere tiene il modulo di prima nel suo modello', () => {
    const s = chooseModel(initStore([f('a')], [f('b')]), 'pellicce', [f('b'), f('c')]);
    expect(s.active).toBe('pellicce');
    expect(s.models.find((m) => m.id === 'borse')!.fields.map((x) => x.id)).toEqual(['b', 'c']);
  });
  it('nuovo modello attivo, nome libero; l\'attivo non si elimina', () => {
    let s = addModel(initStore([f('a')]), { name: 'Pellicce', fields: [f('z')] });
    expect(s.models[1].name).toBe('Pellicce 2');
    expect(removeModel(s, s.active).active).toBe('pellicce');
    s = withActiveFields(s, [f('y')]);
    expect(s.models[1].fields[0].id).toBe('y');
    expect(freeName(s, ' ')).toBe('Nuovo modello');
  });
  it('lettura dalla memoria', () => {
    expect(readModelStore(null)).toBeNull();
    expect(readModelStore({ active: 'x', models: [{ id: 'p', name: 'P', fields: [] }] })!.active).toBe('p');
  });
});
