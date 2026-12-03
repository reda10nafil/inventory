// Ticket 59: backup completo (chiavi, formato, ripristino esatto) e intervallo.
import {
  BACKUP_VERSION, BackupError, backupDateFromName, backupDue, backupFileName, buildBackup, isBackupKey, nextBackupAt,
  parseBackup, restorePlan, summarize,
} from '../utils/fullBackup';

const ORG = '0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d';
const OTHER = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

describe('isBackupKey', () => {
  it('prende i dati dello spazio e le impostazioni del telefono', () => {
    for (const key of [
      'inventory:v1:local:products', 'furinventory_custom_fields:local', '@furinventory_custom_automations:local',
      'chat:v2:local:qPu5Z3GeFXQUTUTe:meta', 'chat:v2:local:qPu5Z3GeFXQUTUTe:m:abc', 'syncro_form_models', '@syncro/stile',
      'device:v1:profile', 'device:v1:permissions', 'furinventory_sound_settings', 'home:sort:v1', 'inventory:migrated:local',
      'una:funzione:futura',
    ]) expect(isBackupKey(key, 'local')).toBe(true);
  });
  it('lascia fuori segreti, rete del team, conti dei backup e altri spazi', () => {
    for (const key of [
      'syncroflow_chat_identity_v1', 'sb-ymsnlixracwjgajldryb-auth-token', 'qualcosa:token', 'my-secret', 'auth:active-organization:u1',
      'sync:v1:local:meta', 'sync:v1:local:c:products', 'sync:backup:local:123', 'sync:backups:local', 'backup:v1:last:local',
      'backup:v1:copy:syncroflow-backup_2026-12-03_10-00-00.json', 'driveBackup:last:x', 'photoCloud:folder:v1',
      'furinventory_import_draft', '@syncroflow_last_pulled_at', `inventory:v1:${OTHER}:products`, `furinventory_shelves:${OTHER}`,
    ]) expect(isBackupKey(key, 'local')).toBe(false);
    expect(isBackupKey('inventory:v1:local:products', ORG)).toBe(false);
    expect(isBackupKey(`inventory:v1:${ORG}:products`, ORG)).toBe(true);
  });
});

describe('buildBackup e parseBackup', () => {
  const entries: [string, string | null][] = [
    ['inventory:v1:local:products', '[{"id":"p1"},{"id":"p2"}]'],
    ['inventory:v1:local:timeline', '[{"id":"e1"}]'],
    ['chat:v2:local:ID1:m:c1', '[{"id":"m1"},{"id":"m2"}]'],
    ['syncroflow_chat_identity_v1', 'SEGRETO'],
    ['sync:v1:local:meta', '{}'],
    ['vuota', null],
  ];
  it('scrive lo spazio come {spazio}, senza segreti né valori vuoti', () => {
    const file = buildBackup(entries, 'local', { reason: 'A mano', platform: 'web', now: new Date('2026-12-03T10:00:00Z') });
    expect(file.version).toBe(BACKUP_VERSION);
    expect(Object.keys(file.keys).sort()).toEqual(['chat:v2:{spazio}:ID1:m:c1', 'inventory:v1:{spazio}:products', 'inventory:v1:{spazio}:timeline']);
    expect(JSON.stringify(file)).not.toContain('SEGRETO');
    expect(summarize(file)).toMatchObject({ products: 2, timeline: 1, chatMessages: 2 });
    expect(parseBackup(JSON.stringify(file)).keys).toEqual(file.keys);
  });
  it("toglie i codici d'invito al team dalla chat", () => {
    const meta = JSON.stringify({ v: 1, me: { id: 'ID1' }, invites: [{ token: 'INVITO-SEGRETO', exp: 9 }], team: { id: 't' } });
    const file = buildBackup([['chat:v2:local:ID1:meta', meta]], 'local', { reason: 'A mano', platform: 'web' });
    expect(JSON.stringify(file)).not.toContain('INVITO-SEGRETO');
    expect(JSON.parse(file.keys['chat:v2:{spazio}:ID1:meta'])).toMatchObject({ invites: [], team: { id: 't' } });
  });
  it('rifiuta file non nostri, rovinati o di una versione più nuova', () => {
    expect(() => parseBackup('ciao')).toThrow(BackupError);
    expect(() => parseBackup('{"format":"altro"}')).toThrow(BackupError);
    expect(() => parseBackup(JSON.stringify({ format: 'syncro-flow-backup', version: 99, keys: {} }))).toThrow(/più nuova/);
    expect(() => parseBackup(JSON.stringify({ format: 'syncro-flow-backup', version: 1, keys: { a: 1 } }))).toThrow(/rovinato/);
    expect(parseBackup(`﻿${JSON.stringify({ format: 'syncro-flow-backup', version: 1, keys: {} })}`).version).toBe(1);
  });
});

describe('restorePlan', () => {
  const backup = buildBackup([
    ['inventory:v1:local:products', '[1]'],
    ['furinventory_custom_fields:local', '[2]'],
    ['chat:v2:local:ID1:meta', '{}'],
    ['@syncro/stile', 'scuro'],
  ], 'local', { reason: 'A mano', platform: 'web' });

  it('torna esattamente al backup: scrive le sue chiavi, toglie quelle nuove, non tocca segreti e rete', () => {
    const current = [
      'inventory:v1:local:products', 'inventory:v1:local:alerts', 'furinventory_locations:local', '@syncro/stile',
      'chat:v2:local:ID1:meta', 'chat:v2:local:ID1:m:c9', 'chat:v2:local:ID2:meta',
      'syncroflow_chat_identity_v1', 'sync:v1:local:meta', 'backup:v1:last:local', `inventory:v1:${OTHER}:products`,
    ];
    const plan = restorePlan(backup, current, 'local');
    expect(plan.set).toEqual([
      ['inventory:v1:local:products', '[1]'], ['furinventory_custom_fields:local', '[2]'], ['chat:v2:local:ID1:meta', '{}'], ['@syncro/stile', 'scuro'],
    ]);
    // la chat di un'altra identità (ID2) resta: il backup non la conosce
    expect(plan.remove.sort()).toEqual(['chat:v2:local:ID1:m:c9', 'furinventory_locations:local', 'inventory:v1:local:alerts']);
  });

  it('si ripristina anche in uno spazio con un altro nome', () => {
    const plan = restorePlan(backup, [`inventory:v1:${ORG}:timeline`], ORG);
    expect(plan.set[0]).toEqual([`inventory:v1:${ORG}:products`, '[1]']);
    expect(plan.remove).toEqual([`inventory:v1:${ORG}:timeline`]);
  });
});

describe('intervallo', () => {
  const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);
  it('ogni giorno: una volta per data, non ogni 24 ore', () => {
    const last = at(2026, 12, 2, 9, 5).toISOString();
    expect(backupDue(last, 'day', at(2026, 12, 2, 23, 59).getTime())).toBe(false);
    expect(backupDue(last, 'day', at(2026, 12, 3, 9, 0).getTime())).toBe(true);
  });
  it('ogni settimana: dal settimo giorno', () => {
    const last = at(2026, 12, 3, 18).toISOString();
    expect(backupDue(last, 'week', at(2026, 12, 9, 23).getTime())).toBe(false);
    expect(backupDue(last, 'week', at(2026, 12, 10, 0, 1).getTime())).toBe(true);
  });
  it('ogni mese: stesso giorno del mese dopo, l\'ultimo se manca; anche a cavallo d\'anno', () => {
    expect(nextBackupAt(at(2026, 1, 31, 10).toISOString(), 'month')).toBe(at(2026, 2, 28).getTime());
    expect(nextBackupAt(at(2028, 1, 31, 10).toISOString(), 'month')).toBe(at(2028, 2, 29).getTime());
    expect(nextBackupAt(at(2026, 12, 15, 10).toISOString(), 'month')).toBe(at(2027, 1, 15).getTime());
    expect(backupDue(at(2026, 11, 3).toISOString(), 'month', at(2026, 12, 2, 23).getTime())).toBe(false);
    expect(backupDue(at(2026, 11, 3).toISOString(), 'month', at(2026, 12, 3, 8).getTime())).toBe(true);
  });
  it('mai fatto: subito; solo a mano: mai da solo', () => {
    expect(backupDue(null, 'day')).toBe(true);
    expect(backupDue('rotto', 'week')).toBe(true);
    expect(backupDue(null, 'manual')).toBe(false);
    expect(nextBackupAt(null, 'manual')).toBeNull();
  });
});

describe('nome del file', () => {
  it('data e ora del telefono, e si rilegge', () => {
    const d = new Date(2026, 11, 3, 14, 5, 9);
    expect(backupFileName(d)).toBe('syncroflow-backup_2026-12-03_14-05-09.json');
    expect(backupDateFromName(backupFileName(d))?.getTime()).toBe(d.getTime());
    expect(backupDateFromName('altro.json')).toBeNull();
  });
});
