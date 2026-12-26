import { describe, it, expect, beforeEach } from 'vitest';
import {
    loadWorkspace, WORKSPACE_KEY, LEGACY_NOTES_KEY
} from '../services/workspaceStorage';
import {
    collectBackup, validateBackup, applyBackup, serializeBackup, BackupFile
} from '../services/backup';

/**
 * AIN-02: migrace modelu projektů a návrat zpět.
 *
 * Scénář odpovídá reálnému přechodu ze starého modelu (jen poznámky +
 * kategorie v localStorage, žádný workspace) na model projektů:
 * 1. ze starých dat se pořídí záloha,
 * 2. migrace vytvoří výchozí projekt a poznámkám doplní projectId,
 *    aniž by ztratila jakékoli pole,
 * 3. návrat ze zálohy pořízené před migrací obnoví přesně původní
 *    stav (včetně absence workspace klíče),
 * 4. po návratu lze migraci spustit znovu se stejným výsledkem.
 */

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

// Vzorová data ve starém modelu (před zavedením projektů): poznámka,
// text písně s historií a tagy, kategorie a chat. Žádný projectId,
// žádný klíč ainotes_workspace_v1.
const LEGACY_NOTES = [
    {
        id: 'n1', title: 'Poznámka k projektu', content: 'Obsah s **markdownem**',
        categoryId: 'personal', createdAt: 1700000000000, updatedAt: 1700000100000,
        type: 'text', tags: ['důležité'], order: 2
    },
    {
        id: 'n2', title: 'Píseň', content: 'Sloka jedna\nSloka dvě',
        categoryId: 'lyrics', createdAt: 1700000200000, updatedAt: 1700000300000,
        type: 'lyric', history: ['Sloka jedna'], tags: ['demo'],
        userNotes: 'Zpívat pomalu', musicDescription: 'Akustická kytara'
    }
];
const LEGACY_CATEGORIES = [
    { id: 'personal', name: 'Osobní' },
    { id: 'lyrics', name: 'Texty písní', parentId: 'personal' }
];
const LEGACY_CHAT = [{ id: 'm1', role: 'user', text: 'Ahoj' }];

function seedLegacyStorage(storage: Storage): void {
    storage.setItem(LEGACY_NOTES_KEY, JSON.stringify(LEGACY_NOTES));
    storage.setItem('ainotes_categories', JSON.stringify(LEGACY_CATEGORIES));
    storage.setItem('ainotes_chat', JSON.stringify(LEGACY_CHAT));
}

function snapshot(storage: Storage): Record<string, string> {
    const result: Record<string, string> = {};
    for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key) result[key] = storage.getItem(key) as string;
    }
    return result;
}

describe('migrace modelu projektů a návrat ze zálohy (AIN-02)', () => {
    let storage: Storage;

    beforeEach(() => {
        storage = createStorage();
        seedLegacyStorage(storage);
    });

    it('migrace zachová všechna pole starých záznamů a doplní jen projectId', () => {
        expect(storage.getItem(WORKSPACE_KEY)).toBeNull();

        const workspace = loadWorkspace(storage);

        expect(workspace.version).toBe(1);
        expect(workspace.projects).toHaveLength(1);
        expect(workspace.activeProjectId).toBe(workspace.projects[0].id);

        const migrated = JSON.parse(storage.getItem(LEGACY_NOTES_KEY) as string);
        expect(migrated).toHaveLength(LEGACY_NOTES.length);
        migrated.forEach((note: Record<string, unknown>, index: number) => {
            const { projectId, ...rest } = note;
            expect(projectId).toBe(workspace.projects[0].id);
            expect(rest).toEqual(LEGACY_NOTES[index]);
        });

        // Ostatní staré klíče migrace nesmí přepsat ani smazat.
        expect(JSON.parse(storage.getItem('ainotes_categories') as string)).toEqual(LEGACY_CATEGORIES);
        expect(JSON.parse(storage.getItem('ainotes_chat') as string)).toEqual(LEGACY_CHAT);
    });

    it('návrat ze zálohy pořízené před migrací obnoví přesně původní stav', () => {
        const before = snapshot(storage);
        const backupRaw = serializeBackup(collectBackup(storage));

        const workspace = loadWorkspace(storage);
        expect(storage.getItem(WORKSPACE_KEY)).not.toBeNull();
        expect(workspace.projects).toHaveLength(1);

        const validation = validateBackup(backupRaw);
        expect(validation.ok).toBe(true);
        applyBackup((validation as { ok: true; backup: BackupFile }).backup, storage);

        // Přesná shoda včetně toho, že workspace klíč po návratu neexistuje
        // a poznámky nemají projectId.
        expect(snapshot(storage)).toEqual(before);
        expect(storage.getItem(WORKSPACE_KEY)).toBeNull();
        const restored = JSON.parse(storage.getItem(LEGACY_NOTES_KEY) as string);
        expect(restored).toEqual(LEGACY_NOTES);
        expect(restored.every((n: Record<string, unknown>) => !('projectId' in n))).toBe(true);
    });

    it('po návratu lze migraci spustit znovu a opakovaný start neduplikuje', () => {
        const backupRaw = serializeBackup(collectBackup(storage));

        loadWorkspace(storage);
        const validation = validateBackup(backupRaw);
        expect(validation.ok).toBe(true);
        applyBackup((validation as { ok: true; backup: BackupFile }).backup, storage);

        const remigrated = loadWorkspace(storage);
        const again = loadWorkspace(storage);

        expect(remigrated.projects).toHaveLength(1);
        expect(again.projects).toHaveLength(1);
        expect(again.projects[0].id).toBe(remigrated.projects[0].id);
        const notes = JSON.parse(storage.getItem(LEGACY_NOTES_KEY) as string);
        expect(notes).toHaveLength(LEGACY_NOTES.length);
        expect(notes.every((n: { projectId?: string }) => n.projectId === remigrated.projects[0].id)).toBe(true);
    });

    it('záloha pořízená po migraci obnoví migrovaný stav včetně workspace', () => {
        const workspace = loadWorkspace(storage);
        const backupRaw = serializeBackup(collectBackup(storage));

        storage.clear();
        const validation = validateBackup(backupRaw);
        expect(validation.ok).toBe(true);
        applyBackup((validation as { ok: true; backup: BackupFile }).backup, storage);

        const restored = loadWorkspace(storage);
        expect(restored.projects).toHaveLength(1);
        expect(restored.projects[0].id).toBe(workspace.projects[0].id);
        const notes = JSON.parse(storage.getItem(LEGACY_NOTES_KEY) as string);
        expect(notes.every((n: { projectId?: string }) => n.projectId === workspace.projects[0].id)).toBe(true);
    });
});
