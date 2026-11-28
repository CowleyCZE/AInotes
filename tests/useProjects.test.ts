import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useProjects, validateEntryInput } from '../hooks/useProjects';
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

    it('adds, updates and removes entries of every type', () => {
        const { result } = renderHook(() => useProjects());
        const projectId = result.current.activeProject!.id;

        const types = [
            { label: 'Popis', type: 'text' as const, value: 'běžný text' },
            { label: 'API klíč', type: 'secret' as const, value: 'sk123' },
            { label: 'Složka', type: 'path' as const, value: '/home/cowley/projekt' },
            { label: 'Web', type: 'url' as const, value: 'https://example.com' },
            { label: 'Vlastní', type: 'custom' as const, value: 'hodnota', customTypeName: 'Token' }
        ];

        types.forEach(input => {
            let error: string | null = null;
            act(() => { error = result.current.addEntry(projectId, input); });
            expect(error).toBeNull();
        });

        const entries = result.current.activeProject!.entries;
        expect(entries).toHaveLength(5);
        expect(entries.find(e => e.type === 'custom')?.customTypeName).toBe('Token');

        const entryId = entries[0].id;
        act(() => { result.current.updateEntry(projectId, entryId, { value: 'nová hodnota' }); });
        expect(result.current.activeProject!.entries[0].value).toBe('nová hodnota');

        act(() => { result.current.removeEntry(projectId, entryId); });
        expect(result.current.activeProject!.entries).toHaveLength(4);
    });

    it('rejects invalid entry input including unsafe URLs', () => {
        const { result } = renderHook(() => useProjects());
        const projectId = result.current.activeProject!.id;

        expect(result.current.addEntry(projectId, { label: '', type: 'text', value: 'x' })).toContain('popisek');
        expect(result.current.addEntry(projectId, { label: 'L', type: 'text', value: ' ' })).toContain('hodnotu');
        expect(result.current.addEntry(projectId, { label: 'L', type: 'custom', value: 'v' })).toContain('vlastního typu');
        expect(result.current.addEntry(projectId, { label: 'L', type: 'url', value: 'javascript:alert(1)' })).toContain('http');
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
