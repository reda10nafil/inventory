import { hideBaseTwins } from '../utils/layoutOrder';
import type { LayoutField } from '../constants/layout';

const registry = [
  { id: 'height', name: 'Altezza', isSystem: true },
  { id: 'weight', name: 'Peso', isSystem: true },
  { id: 'sku', name: 'SKU / Codice', isSystem: true },
  { id: 'cf_alt', name: ' altezza ' },
];
const f = (id: string, type: LayoutField['type'], visible = true): LayoutField => ({ id, type, size: 'medium', visible });

describe('hideBaseTwins (due campi «Altezza» col modello Arredamento)', () => {
  it('nasconde l\'Altezza Base se c\'è un campo personalizzato visibile con lo stesso nome', () => {
    const out = hideBaseTwins([f('sku', 'base'), f('height', 'base'), f('weight', 'base'), f('cf_alt', 'custom')], registry);
    expect(out.find((x) => x.id === 'height')?.visible).toBe(false);
    expect(out.find((x) => x.id === 'weight')?.visible).toBe(true);
    expect(out.find((x) => x.id === 'cf_alt')?.visible).toBe(true);
  });
  it('lascia tutto com\'è se il campo personalizzato è nascosto o non c\'è', () => {
    const a = [f('height', 'base'), f('cf_alt', 'custom', false)];
    expect(hideBaseTwins(a, registry)).toBe(a);
    const b = [f('height', 'base')];
    expect(hideBaseTwins(b, registry)).toBe(b);
  });
  it('non nasconde mai le voci sempre visibili', () => {
    const reg = [...registry, { id: 'location', name: 'Posizione', isSystem: true }, { id: 'cf_pos', name: 'Posizione' }];
    const a = [f('location', 'base'), f('cf_pos', 'custom')];
    expect(hideBaseTwins(a, reg)).toBe(a);
  });
});
