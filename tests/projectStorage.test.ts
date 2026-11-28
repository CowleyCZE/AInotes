import { describe, it, expect, beforeEach } from 'vitest';
import {
    loadWorkspace, saveWorkspace, migrateLegacyData,
    WORKSPACE_KEY, LEGACY_NOTES_KEY, DEFAULT_PROJECT_NAME
} from '../services/workspaceStorage';
import { Note } from '../types';

describe('workspaceStorage', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    it('migrates legacy notes into the default project without data loss', () => {
        const legacyNotes: Note[] = [
            { id: 'n1', title: 'Poznámka', content: 'Obsah', categoryId: 'personal', createdAt: 1, updatedAt: 1, type: 'text' },
            { id: 'n2', title: 'Text', content: 'Sloka', categoryId: 'lyrics', createdAt: 2, updatedAt: 2, type: 'lyric' }
        ];
        window.localStorage.setItem(LEGACY_NOTES_KEY, JSON.stringify(legacyNotes));

        const workspace = loadWorkspace(window.localStorage);

        expect(workspace.projects).toHaveLength(1);
        expect(workspace.projects[0].name).toBe(DEFAULT_PROJECT_NAME);
        const stored = JSON.parse(window.localStorage.getItem(LEGACY_NOTES_KEY) || '[]') as Note[];
        expect(stored).toHaveLength(2);
        expect(stored.every(n => n.projectId === workspace.projects[0].id)).toBe(true);
        expect(stored.map(n => n.content).sort()).toEqual(['Obsah', 'Sloka']);
        expect(workspace.activeProjectId).toBe(workspace.projects[0].id);
    });

    it('does not duplicate projects on repeated loads', () => {
        window.localStorage.setItem(LEGACY_NOTES_KEY, JSON.stringify([
            { id: 'n1', title: 'T', content: 'C', categoryId: 'c', createdAt: 0, updatedAt: 0 }
        ]));

        const first = loadWorkspace(window.localStorage);
        const second = loadWorkspace(window.localStorage);

        expect(second.projects).toHaveLength(1);
        expect(second.projects[0].id).toBe(first.projects[0].id);
    });

    it('creates a fresh workspace when legacy data is missing or corrupt', () => {
        const empty = loadWorkspace(window.localStorage);
        expect(empty.projects).toHaveLength(1);
        expect(empty.projects[0].name).toBe(DEFAULT_PROJECT_NAME);

        window.localStorage.clear();
        window.localStorage.setItem(LEGACY_NOTES_KEY, '{neplatny json');
        const corrupt = loadWorkspace(window.localStorage);
        expect(corrupt.projects).toHaveLength(1);
        expect(window.localStorage.getItem(WORKSPACE_KEY)).toContain('"version":1');
    });

    it('repairs a workspace with invalid structure instead of crashing', () => {
        window.localStorage.setItem(WORKSPACE_KEY, '{"version": 2, "projects": "neplatné"}');
        const workspace = loadWorkspace(window.localStorage);
        expect(workspace.version).toBe(1);
        expect(Array.isArray(workspace.projects)).toBe(true);
    });

    it('keeps existing project data intact across save and load', () => {
        const workspace = migrateLegacyData(window.localStorage);
        workspace.projects[0].name = 'Můj projekt';
        saveWorkspace(workspace, window.localStorage);

        const reloaded = loadWorkspace(window.localStorage);
        expect(reloaded.projects[0].name).toBe('Můj projekt');
        expect(reloaded.activeProjectId).toBe(workspace.activeProjectId);
    });
});
