import { describe, it, expect, beforeEach } from 'vitest';
import {
    collectBackup, validateBackup, applyBackup, serializeBackup,
    hasPlaintextSecrets, BackupFile
} from '../services/backup';
import { createEmptyWorkspace, saveWorkspace, loadWorkspace } from '../services/workspaceStorage';

function createStorage(): Storage {
    let data: Record<string, string> = {};
    return {
        get length() { return Object.keys(data).length; },
        clear() { data = {}; },
        getItem: (key: string) => key in data ? data[key] : null,
        setItem: (key: string, value: string) => { data[key] = String(value); },
        removeItem: (key: string) => { delete data[key]; },
        key: (index: number) => Object.keys(data)[index] ?? null
    } as Storage;
}

function createQuotaStorage(limit: number): Storage {
    let used = 0;
    let data: Record<string, string> = {};
    return {
        get length() { return Object.keys(data).length; },
        clear() { data = {}; used = 0; },
        getItem: (key: string) => key in data ? data[key] : null,
        setItem: (key: string, value: string) => {
            if (used + value.length > limit) throw new DOMException('QuotaExceededError', 'QuotaExceededError');
            if (!(key in data)) used += value.length;
            data[key] = value;
        },
        removeItem: (key: string) => {
            if (key in data) used -= data[key].length;
            delete data[key];
        },
        key: (index: number) => Object.keys(data)[index] ?? null
    } as Storage;
}

describe('záloha a obnova (bod 10)', () => {
    let storage: Storage;

    beforeEach(() => {
        storage = createStorage();
    });

    it('round-trip: export, smazání a import obnoví stejná data', () => {
        saveWorkspace(createEmptyWorkspace(), storage);
        storage.setItem('ainotes_notes', JSON.stringify([{ id: 'n1', title: 'Poznámka', content: 'Obsah', categoryId: 'c', createdAt: 0, updatedAt: 0 }]));
        storage.setItem('ainotes_chat', JSON.stringify([{ id: 'm1', role: 'user', text: 'Ahoj' }]));
        storage.setItem('ainotes_composition', 'Skladba');
        storage.setItem('ainotes_vault_v1', JSON.stringify({ salt: 'AAA=', canary: { iv: 'B', data: 'C' }, records: {} }));
        storage.setItem('ainotes_theme', 'dark');

        const backup = collectBackup(storage);
        const raw = serializeBackup(backup);

        storage.clear();
        expect(storage.getItem('ainotes_notes')).toBeNull();

        const validation = validateBackup(raw);
        expect(validation.ok).toBe(true);
        applyBackup((validation as { ok: true; backup: BackupFile }).backup, storage);

        expect(JSON.parse(storage.getItem('ainotes_notes')!)[0].title).toBe('Poznámka');
        expect(JSON.parse(storage.getItem('ainotes_chat')!)[0].text).toBe('Ahoj');
        expect(storage.getItem('ainotes_composition')).toBe('Skladba');
        expect(JSON.parse(storage.getItem('ainotes_vault_v1')!).salt).toBe('AAA=');
        expect(loadWorkspace(storage).projects).toHaveLength(1);
        expect(storage.getItem('ainotes_theme')).toBeNull();
    });

    it('zamítne poškozený soubor a nezmění žádná data', () => {
        storage.setItem('ainotes_notes', 'původní');

        const corrupted = validateBackup('{neplatny json');
        expect(corrupted.ok).toBe(false);

        const wrongFormat = validateBackup('{"format":"jiny","version":1,"data":{}}');
        expect(wrongFormat.ok).toBe(false);
        expect((wrongFormat as { error: string }).error).toContain('není zálohou');

        const newerVersion = validateBackup('{"format":"ainotes-backup","version":99,"data":{}}');
        expect(newerVersion.ok).toBe(false);

        expect(storage.getItem('ainotes_notes')).toBe('původní');
    });

    it('duplicitní import je idempotentní (bez duplikací projektů)', () => {
        saveWorkspace(createEmptyWorkspace(), storage);
        const backup = collectBackup(storage);
        const raw = serializeBackup(backup);

        const parsed = validateBackup(raw);
        expect(parsed.ok).toBe(true);
        applyBackup((parsed as { ok: true; backup: BackupFile }).backup, storage);
        applyBackup((parsed as { ok: true; backup: BackupFile }).backup, storage);

        expect(loadWorkspace(storage).projects).toHaveLength(1);
    });

    it('při překročení kvóty import selže a původní data zůstávají', () => {
        storage.setItem('ainotes_notes', 'důležitá-data');

        const bigStorage = createStorage();
        bigStorage.setItem('ainotes_notes', JSON.stringify({ big: 'x'.repeat(1000) }));
        const backup = collectBackup(bigStorage);

        const quotaStorage = createQuotaStorage(200);
        quotaStorage.setItem('ainotes_notes', 'důležitá-data');

        const parsed = validateBackup(serializeBackup(backup));
        expect(parsed.ok).toBe(true);
        expect(() => applyBackup((parsed as { ok: true; backup: BackupFile }).backup, quotaStorage))
            .toThrow('Původní data byla obnovena');
        expect(quotaStorage.getItem('ainotes_notes')).toBe('důležitá-data');
    });

    it('tajné údaje v trezoru se exportují jen šifrovaně a po obnově je trezor zamčený', async () => {
        saveWorkspace(createEmptyWorkspace(), storage);
        storage.setItem('ainotes_workspace_v1', JSON.stringify({
            version: 1,
            activeProjectId: 'p1',
            projects: [{
                id: 'p1', name: 'Projekt', entries: [{
                    id: 'e1', label: 'Klíč', type: 'secret', value: 'vault:e1', createdAt: 0, updatedAt: 0
                }]
            }]
        }));
        storage.setItem('ainotes_vault_v1', JSON.stringify({ salt: 'AAA=', canary: { iv: 'B', data: 'C' }, records: { e1: { iv: 'D', data: 'E' } } }));

        const backup = collectBackup(storage);
        expect(hasPlaintextSecrets(backup)).toBe(false);
        expect(serializeBackup(backup)).not.toContain('tajemství');

        storage.clear();
        applyBackup(backup, storage);
        expect(storage.getItem('ainotes_vault_v1')).toBeTruthy();
        expect(loadWorkspace(storage).projects[0].entries[0].value).toBe('vault:e1');
    });

    it('detekuje otevřené tajné údaje před exportem', () => {
        const storage2 = createStorage();
        saveWorkspace({
            version: 1,
            activeProjectId: 'p1',
            projects: [{
                id: 'p1', name: 'Projekt', createdAt: 0, updatedAt: 0, entries: [{
                    id: 'e1', label: 'Klíč', type: 'secret', value: 'plaintext-klic', createdAt: 0, updatedAt: 0
                }]
            }]
        }, storage2);

        const backup = collectBackup(storage2);
        expect(hasPlaintextSecrets(backup)).toBe(true);

        const encryptedBackup = { ...backup, data: { ...backup.data, ainotes_workspace_v1: JSON.stringify({
            version: 1, activeProjectId: 'p1',
            projects: [{ id: 'p1', name: 'Projekt', entries: [{ id: 'e1', label: 'Klíč', type: 'secret', value: 'vault:e1', createdAt: 0, updatedAt: 0 }] }]
        }) } };
        expect(hasPlaintextSecrets(encryptedBackup)).toBe(false);
    });
});
