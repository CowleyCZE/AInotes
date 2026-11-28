import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useProjects, validateEntryInput } from '../hooks/useProjects';
import { useVault } from '../hooks/useVault';
import { WORKSPACE_KEY, LEGACY_NOTES_KEY } from '../services/workspaceStorage';

describe('useProjects hook', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    it('loads a default project on first run', () => {
        const { result } = renderHook(() => useProjects());
        expect(result.current.isLoaded).toBe(true);
        expect(result.current.projects).toHaveLength(1);
        expect(result.current.activeProject).not.toBeNull();
    });

    it('creates, renames and deletes projects', () => {
        const { result } = renderHook(() => useProjects());

        act(() => { result.current.createProject('Projekt A'); });
        expect(result.current.projects).toHaveLength(2);
        const created = result.current.activeProject!;
        expect(created.name).toBe('Projekt A');

        act(() => { result.current.createProject('   '); });
        expect(result.current.projects).toHaveLength(2);

        act(() => { result.current.renameProject(created.id, 'Přejmenovaný'); });
        expect(result.current.projects.find(p => p.id === created.id)?.name).toBe('Přejmenovaný');

        const firstId = result.current.projects[0].id;
        act(() => { result.current.deleteProject(created.id); });
        expect(result.current.projects).toHaveLength(1);
        expect(result.current.activeProjectId).toBe(firstId);
    });

    it('never deletes the last remaining project', () => {
        const { result } = renderHook(() => useProjects());
        const onlyId = result.current.projects[0].id;
        act(() => { result.current.deleteProject(onlyId); });
        expect(result.current.projects).toHaveLength(1);
        expect(result.current.projects[0].id).toBe(onlyId);
    });

    it('adds, updates and removes entries of every type', async () => {
        const { result } = renderHook(() => useProjects());
        const projectId = result.current.activeProject!.id;

        const types = [
            { label: 'Popis', type: 'text' as const, value: 'běžný text' },
            { label: 'Poznámka k trezoru', type: 'secret' as const, value: 'sk123' },
            { label: 'Složka', type: 'path' as const, value: '/home/cowley/projekt' },
            { label: 'Web', type: 'url' as const, value: 'https://example.com' },
            { label: 'Vlastní', type: 'custom' as const, value: 'hodnota', customTypeName: 'Token' }
        ];

        for (const input of types) {
            let error: string | null = null;
            await act(async () => { error = await result.current.addEntry(projectId, input); });
            expect(error).toBeNull();
        }

        const entries = result.current.activeProject!.entries;
        expect(entries).toHaveLength(5);
        expect(entries.find(e => e.type === 'custom')?.customTypeName).toBe('Token');

        const entryId = entries[0].id;
        await act(async () => { await result.current.updateEntry(projectId, entryId, { value: 'nová hodnota' }); });
        expect(result.current.activeProject!.entries[0].value).toBe('nová hodnota');

        act(() => { result.current.removeEntry(projectId, entryId); });
        expect(result.current.activeProject!.entries).toHaveLength(4);
    });

    it('rejects invalid entry input including unsafe URLs', async () => {
        const { result } = renderHook(() => useProjects());
        const projectId = result.current.activeProject!.id;

        let e1 = 'x', e2 = 'x', e3 = 'x', e4 = 'x';
        await act(async () => { e1 = await result.current.addEntry(projectId, { label: '', type: 'text', value: 'x' })!; });
        await act(async () => { e2 = await result.current.addEntry(projectId, { label: 'L', type: 'text', value: ' ' })!; });
        await act(async () => { e3 = await result.current.addEntry(projectId, { label: 'L', type: 'custom', value: 'v' })!; });
        await act(async () => { e4 = await result.current.addEntry(projectId, { label: 'L', type: 'url', value: 'javascript:alert(1)' })!; });
        expect(e1).toContain('popisek');
        expect(e2).toContain('hodnotu');
        expect(e3).toContain('vlastního typu');
        expect(e4).toContain('http');
        expect(result.current.activeProject!.entries).toHaveLength(0);
    });

    it('persists projects and selection to the versioned workspace key', () => {
        const { result } = renderHook(() => useProjects());
        act(() => { result.current.createProject('Trvalý projekt'); });

        const raw = window.localStorage.getItem(WORKSPACE_KEY);
        expect(raw).toBeTruthy();
        const parsed = JSON.parse(raw!);
        expect(parsed.version).toBe(1);
        expect(parsed.projects.some((p: { name: string }) => p.name === 'Trvalý projekt')).toBe(true);

        const second = renderHook(() => useProjects());
        expect(second.result.current.projects.some(p => p.name === 'Trvalý projekt')).toBe(true);
    });

    it('stores secrets in plaintext when the vault is not unlocked', async () => {
        const { result } = renderHook(() => useProjects());
        const projectId = result.current.activeProject!.id;

        await act(async () => {
            await result.current.addEntry(projectId, { label: 'Klíč', type: 'secret', value: 'plain-key' });
        });
        expect(result.current.activeProject!.entries[0].value).toBe('plain-key');
    });

    it('stores secrets encrypted once the vault is set up and unlocked', async () => {
        const vault = renderHook(() => useVault());
        await act(async () => { await vault.result.current.setup('heslo-123'); });
        expect(vault.result.current.isUnlocked).toBe(true);

        const { result } = renderHook(() => useProjects(vault.result.current));
        const projectId = result.current.activeProject!.id;

        await act(async () => {
            await result.current.addEntry(projectId, { label: 'API klíč', type: 'secret', value: 'super-tajny-klic' });
        });

        const entry = result.current.activeProject!.entries[0];
        expect(entry.value.startsWith('vault:')).toBe(true);
        expect(entry.value).not.toContain('super-tajny-klic');

        const stored = window.localStorage.getItem(WORKSPACE_KEY)!;
        expect(stored).not.toContain('super-tajny-klic');
        const vaultStored = window.localStorage.getItem('ainotes_vault_v1')!;
        expect(vaultStored).not.toContain('super-tajny-klic');

        let decrypted: string | null = null;
        await act(async () => { decrypted = await vault.result.current.decrypt(entry.id); });
        expect(decrypted).toBe('super-tajny-klic');
    });

    it('migrates existing plaintext secrets into the vault on unlock', async () => {
        const { result, rerender } = renderHook(({ vault }: { vault?: ReturnType<typeof useVault> }) => useProjects(vault), { initialProps: { vault: undefined } });
        const projectId = result.current.activeProject!.id;
        await act(async () => {
            await result.current.addEntry(projectId, { label: 'Starý klíč', type: 'secret', value: 'stary-plain' });
        });
        expect(result.current.activeProject!.entries[0].value).toBe('stary-plain');

        const vault = renderHook(() => useVault());
        await act(async () => { await vault.result.current.setup('heslo-123'); });
        const unlockedVault = vault.result.current;
        rerender({ vault: unlockedVault });

        let migrated = 0;
        await act(async () => { migrated = await result.current.migrateSecretsToVault(); });
        expect(migrated).toBe(1);
        expect(result.current.activeProject!.entries[0].value.startsWith('vault:')).toBe(true);
        expect(window.localStorage.getItem(WORKSPACE_KEY)).not.toContain('stary-plain');

        let decrypted: string | null = null;
        await act(async () => { decrypted = await vault.result.current.decrypt(result.current.activeProject!.entries[0].id); });
        expect(decrypted).toBe('stary-plain');
    });

    it('migrated notes key stays untouched when no legacy notes exist', () => {
        const { result } = renderHook(() => useProjects());
        expect(window.localStorage.getItem(LEGACY_NOTES_KEY)).toBeNull();
        expect(result.current.projects[0].entries).toEqual([]);
    });
});

describe('validateEntryInput', () => {
    it('accepts valid http and https URLs', () => {
        expect(validateEntryInput({ label: 'L', type: 'url', value: 'http://example.com' })).toBeNull();
        expect(validateEntryInput({ label: 'L', type: 'url', value: 'https://example.com/x' })).toBeNull();
        expect(validateEntryInput({ label: 'L', type: 'url', value: 'ftp://example.com' })).toContain('http');
    });
});
