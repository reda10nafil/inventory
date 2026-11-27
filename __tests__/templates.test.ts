import {
  deleteTemplate, duplicateTemplate, EMPTY_STORE, freeFieldName, listTemplates, newTemplate, readStore, restoreTemplate, saveTemplate,
  templateNameError, typeConflicts, unhideTemplate, type SectorTemplate,
} from '../utils/userTemplates';

const F = (name: string, type: any = 'text_short', required = false) => ({ name, type, uiType: 'text' as const, required });
const builtIns: SectorTemplate[] = [
  { id: 'pellicce', name: 'Pellicce e pellicceria', description: '', fields: [F('Taglia', 'single_choice'), F('Colore', 'single_choice')] },
  { id: 'borse', name: 'Borse', description: '', fields: [F('Materiale')] },
];

describe('magazzino dei modelli (MSET, ticket 31)', () => {
  it('legge la chiave per spazio, oppure l’elenco vecchio senza spazio come modelli dell’utente', () => {
    const vecchio = [{ id: 'custom_1', name: 'Mio', description: '', fields: [F('A')] }];
    expect(readStore(null, vecchio).custom.map((t) => t.id)).toEqual(['custom_1']);
    expect(readStore({ custom: [], edited: {}, hidden: ['borse'] }, vecchio)).toEqual({ custom: [], edited: {}, hidden: ['borse'] });
    expect(readStore(null, null)).toEqual(EMPTY_STORE);
  });
  it('crea, modifica, rinomina, duplica ed elimina un modello dell’utente', () => {
    const nuovo = newTemplate(listTemplates(builtIns, EMPTY_STORE), 'custom_a', 'Abiti da sposa');
    let s = saveTemplate(builtIns, EMPTY_STORE, { ...nuovo, fields: [F('Taglia', 'single_choice', true)] });
    expect(listTemplates(builtIns, s).map((t) => t.name)).toEqual(['Pellicce e pellicceria', 'Borse', 'Abiti da sposa']);
    s = saveTemplate(builtIns, s, { ...s.custom[0], name: 'Sposa' });
    expect(s.custom.map((t) => t.name)).toEqual(['Sposa']);
    const copia = duplicateTemplate(listTemplates(builtIns, s), s.custom[0], 'custom_b');
    expect(copia.name).toBe('Sposa (copia)');
    s = saveTemplate(builtIns, s, copia);
    expect(s.custom).toHaveLength(2);
    s = deleteTemplate(builtIns, s, 'custom_a');
    expect(s.custom.map((t) => t.id)).toEqual(['custom_b']);
  });
  it('un pronto cambiato è una copia nello spazio; «Ripristina» torna al pronto', () => {
    const pel = listTemplates(builtIns, EMPTY_STORE)[0];
    let s = saveTemplate(builtIns, EMPTY_STORE, { ...pel, fields: [...pel.fields, F('Fodera')] });
    expect(s.custom).toEqual([]);
    const cambiato = listTemplates(builtIns, s)[0];
    expect(cambiato.edited).toBe(true);
    expect(cambiato.fields.map((f) => f.name)).toEqual(['Taglia', 'Colore', 'Fodera']);
    expect(builtIns[0].fields).toHaveLength(2);
    s = restoreTemplate(s, 'pellicce');
    expect(listTemplates(builtIns, s)[0].fields.map((f) => f.name)).toEqual(['Taglia', 'Colore']);
  });
  it('un pronto non si elimina: si nasconde e si rimostra', () => {
    let s = deleteTemplate(builtIns, EMPTY_STORE, 'borse');
    expect(listTemplates(builtIns, s).map((t) => t.id)).toEqual(['pellicce']);
    expect(listTemplates(builtIns, s, true).find((t) => t.id === 'borse')?.hidden).toBe(true);
    s = unhideTemplate(s, 'borse');
    expect(listTemplates(builtIns, s).map((t) => t.id)).toEqual(['pellicce', 'borse']);
  });
  it('nomi: vuoto o già usato', () => {
    const list = listTemplates(builtIns, EMPTY_STORE);
    expect(templateNameError(list, 'x', ' ')).toMatch(/nome/);
    expect(templateNameError(list, 'x', 'borse')).toMatch(/già/);
    expect(templateNameError(list, 'borse', 'Borse')).toBeNull();
    expect(newTemplate(list, 'n', 'Borse').name).toBe('Borse 2');
  });
});

describe('stesso nome, tipo diverso (CAM-L10)', () => {
  const existing = [{ id: 'f1', name: 'Condizione', type: 'text_short' as const }, { id: 'f2', name: 'Taglia', type: 'single_choice' as const }];
  it('avvisa solo dove il tipo cambia', () => {
    expect(typeConflicts([F('Condizione', 'single_choice'), F('Taglia', 'single_choice'), F('Nuovo')], existing))
      .toEqual([{ name: 'Condizione', want: 'single_choice', have: 'text_short', existingId: 'f1' }]);
  });
  it('propone un nome libero per il campo nuovo', () => {
    expect(freeFieldName(existing, 'Condizione')).toBe('Condizione 2');
    expect(freeFieldName(existing, 'Altro')).toBe('Altro');
  });
});
