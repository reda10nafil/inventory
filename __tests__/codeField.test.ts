import { codeSettings, inputMode, newCode } from '../utils/fieldValues';

describe('campo codice', () => {
  it('impostazioni con i valori proposti e i limiti', () => {
    expect(codeSettings({})).toEqual({ kind: 'qr', prefix: '', digits: 8 });
    expect(codeSettings({ code: { kind: 'barcode', prefix: ' BOR- ', digits: 30 } })).toEqual({ kind: 'barcode', prefix: 'BOR-', digits: 12 });
  });
  it('codice nuovo: prefisso + cifre, mai uno già usato', () => {
    let n = 0;
    const seq = () => [0.1, 0.2, 0.3, 0.4, 0.1, 0.2, 0.3, 0.5][n++ % 8];
    expect(newCode({ kind: 'qr', prefix: 'B-', digits: 4 }, ['B-1234'], seq)).toBe('B-1235');
  });
  it('modo di compilare', () => {
    expect(inputMode({ type: 'text_short', uiType: 'text', input: 'code' })).toBe('code');
    expect(inputMode({ type: 'number', uiType: 'text', input: 'code' })).toBe('write');
  });
});
