import {
  defaultSettings, sanitizeSettings, resolveSound, assignedSoundId, assignSound, upsertSound, removeSound,
  resetBaseSound, pruneAutomationSounds, defaultSoundFor, stepKey, automationDoneKey, templateKey, eventsUsing,
  soundDurationMs, describeSound, newSoundId, stepDefault, EVENT_GROUPS, NONE, type SoundDef,
} from '../utils/soundSettings';

const beep = (id: string, name = 'Mio'): SoundDef => ({
  id, name, vibrate: false, maxMs: 3000,
  source: { kind: 'tone', tone: { waveform: 'square', notes: [{ hz: [1000], glideTo: 4000, ms: 100, gapMs: 50 }], repeat: 3 } },
});

describe('soundSettings (Suoni e notifiche)', () => {
  it('predefiniti: OK, Anomalia, Errore come li ha chiesti l\'utente', () => {
    const s = defaultSettings();
    expect(s.sounds.map((x) => x.id)).toEqual(['ok', 'anomaly', 'error', 'message', 'call']);
    expect(soundDurationMs(s.sounds[0])).toBe(350);
    expect(soundDurationMs(s.sounds[1])).toBe(800);
    expect(soundDurationMs(s.sounds[2])).toBe(800);
    expect(resolveSound(s, 'scanner.camera')?.id).toBe('ok');
    expect(resolveSound(s, 'scanner.unknown')?.id).toBe('error');
    expect(resolveSound(s, 'scanner.fragile')?.id).toBe('anomaly');
  });

  it('ogni evento del catalogo ha una chiave unica', () => {
    const keys = EVENT_GROUPS.flatMap((g) => g.events.map((e) => e.key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(templateKey('batch_move', 'error'));
  });

  it('predefinito di eventi sconosciuti e dei passi', () => {
    expect(defaultSoundFor(stepKey('a1', 'p1', 'ok'))).toBe('ok');
    expect(defaultSoundFor(stepKey('a1', 'p1', 'error'))).toBe('error');
    expect(defaultSoundFor(automationDoneKey('a1'))).toBe(NONE);
    expect(defaultSoundFor('futuro.qualcosa')).toBe('ok');
  });

  it("una lettura riuscita in un'automazione fa un beep solo: passi d'azione e fine giro muti di base", () => {
    const s = defaultSettings();
    expect(stepDefault(true, 'ok')).toBe('ok');
    expect(stepDefault(false, 'ok')).toBe(NONE);
    expect(stepDefault(false, 'error')).toBe('error');
    expect(resolveSound(s, stepKey('a1', 'move', 'ok'), stepDefault(false, 'ok'))).toBeNull();
    expect(resolveSound(s, stepKey('a1', 'scan', 'ok'), stepDefault(true, 'ok'))?.id).toBe('ok');
    expect(resolveSound(s, automationDoneKey('a1'))).toBeNull();
    // scelto dall'utente: suona; rimesso «Nessun suono» (il predefinito) non si salva
    let t = assignSound(s, stepKey('a1', 'move', 'ok'), 'anomaly', stepDefault(false, 'ok'));
    expect(resolveSound(t, stepKey('a1', 'move', 'ok'), stepDefault(false, 'ok'))?.id).toBe('anomaly');
    t = assignSound(t, stepKey('a1', 'move', 'ok'), NONE, stepDefault(false, 'ok'));
    expect(t.assign).toEqual({});
  });

  it('assegnare, spegnere, tornare al predefinito', () => {
    let s = upsertSound(defaultSettings(), beep('s1'));
    s = assignSound(s, 'scanner.camera', 's1');
    expect(resolveSound(s, 'scanner.camera')?.name).toBe('Mio');
    s = assignSound(s, 'scanner.nfc', NONE);
    expect(resolveSound(s, 'scanner.nfc')).toBeNull();
    s = assignSound(s, 'scanner.camera', 'ok');
    expect(s.assign['scanner.camera']).toBeUndefined();
  });

  it('cancellare un suono: gli eventi tornano al predefinito, i tre pronti non si cancellano', () => {
    let s = upsertSound(defaultSettings(), beep('s1'));
    s = assignSound(s, stepKey('a1', 'p1', 'error'), 's1');
    expect(eventsUsing(s, 's1')).toEqual([stepKey('a1', 'p1', 'error')]);
    s = removeSound(s, 's1');
    expect(resolveSound(s, stepKey('a1', 'p1', 'error'))?.id).toBe('error');
    expect(removeSound(s, 'ok')).toBe(s);
  });

  it('ripristino di un suono pronto', () => {
    let s = upsertSound(defaultSettings(), { ...beep('ok'), name: 'Cambiato' });
    expect(s.sounds[0].name).toBe('Cambiato');
    s = resetBaseSound(s, 'ok');
    expect(s.sounds[0].name).toBe('OK');
  });

  it('sanitizeSettings: dati rovinati, vecchi o di altre versioni', () => {
    expect(sanitizeSettings(null)).toEqual(defaultSettings());
    expect(sanitizeSettings('x')).toEqual(defaultSettings());
    const s = sanitizeSettings({
      volume: 7, channel: 'boh', enabled: false,
      sounds: [beep('s1'), beep('s1'), { id: 'rotto' }, { ...beep('error'), name: 'Err mio' }],
      assign: { 'scanner.camera': 's1', 'scanner.nfc': 'sparito', 'place.read': NONE, x: 3 },
    });
    expect(s.volume).toBe(1);
    expect(s.channel).toBe('media');
    expect(s.enabled).toBe(false);
    expect(s.sounds.map((x) => x.id)).toEqual(['ok', 'anomaly', 'error', 'message', 'call', 's1']);
    expect(s.sounds[2].name).toBe('Err mio');
    expect(s.assign).toEqual({ 'scanner.camera': 's1', 'place.read': NONE });
    expect(assignedSoundId(s, 'scanner.nfc')).toBe('ok');
  });

  it('suoni del telefono e file: durata massima nei limiti', () => {
    const s = sanitizeSettings({ sounds: [{ id: 'r', name: 'Suoneria', vibrate: true, maxMs: 999999, source: { kind: 'system', uri: 'content://media/internal/audio/media/12', title: 'Over the Horizon' } }] });
    const r = s.sounds.find((x) => x.id === 'r')!;
    expect(r.maxMs).toBe(30000);
    expect(soundDurationMs(r)).toBe(30000);
    expect(describeSound(r)).toBe('Suono del telefono: Over the Horizon · max 30 s · vibra');
    expect(sanitizeSettings({ sounds: [{ id: 'f', source: { kind: 'file', uri: '' } }] }).sounds).toHaveLength(5);
  });

  it('pruneAutomationSounds: via le scelte dei passi cancellati', () => {
    let s = upsertSound(defaultSettings(), beep('s1'));
    s = assignSound(s, stepKey('a1', 'p1', 'ok'), 's1');
    s = assignSound(s, stepKey('a1', 'p2', 'ok'), 's1');
    s = assignSound(s, stepKey('a2', 'p1', 'ok'), 's1');
    s = assignSound(s, 'scanner.camera', 's1');
    const p = pruneAutomationSounds(s, [{ id: 'a1', steps: [{ id: 'p1' }] }]);
    expect(Object.keys(p.assign).sort()).toEqual(['auto.a1.p1.ok', 'scanner.camera']);
    expect(pruneAutomationSounds(p, [{ id: 'a1', steps: [{ id: 'p1' }] }])).toBe(p);
  });

  it('newSoundId non si scontra', () => {
    const s = upsertSound(defaultSettings(), beep('s1'));
    expect(newSoundId(s, 1)).toBe('s11');
    expect(newSoundId(s, 2)).toBe('s2');
  });
});

describe('suoni della chat e avvisi del telefono (3/12)', () => {
  it('messaggi e chiamate hanno suoni propri, morbidi; la batteria resta il doppio beep e si vede tra gli avvisi', () => {
    const s = defaultSettings();
    expect(resolveSound(s, 'chat.message')?.id).toBe('message');
    expect(resolveSound(s, 'chat.group')?.id).toBe('message');
    expect(resolveSound(s, 'chat.call')?.id).toBe('call');
    expect(resolveSound(s, 'notify.battery')?.id).toBe('anomaly');
    const notify = EVENT_GROUPS.find((g) => g.id === 'notify');
    expect(notify?.hint).toMatch(/Batteria bassa/);
  });
});
