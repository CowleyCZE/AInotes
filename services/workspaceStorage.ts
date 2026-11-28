import { Note, Project, WorkspaceData } from '../types';

export const WORKSPACE_KEY = 'ainotes_workspace_v1';
export const LEGACY_NOTES_KEY = 'ainotes_notes';
export const DEFAULT_PROJECT_NAME = 'Výchozí projekt';

export function createProject(name: string, description: string = '', now: number = Date.now()): Project {
    return {
        id: `proj_${now}_${Math.random().toString(36).slice(2, 8)}`,
        name: name.trim() || DEFAULT_PROJECT_NAME,
        description,
        entries: [],
        createdAt: now,
        updatedAt: now
    };
}

export function createEmptyWorkspace(now: number = Date.now()): WorkspaceData {
    const project = createProject(DEFAULT_PROJECT_NAME, '', now);
    return { version: 1, projects: [project], activeProjectId: project.id };
}

export function isValidWorkspace(data: unknown): data is WorkspaceData {
    if (!data || typeof data !== 'object') return false;
    const ws = data as WorkspaceData;
    return ws.version === 1
        && Array.isArray(ws.projects)
        && typeof ws.activeProjectId === 'string'
        && ws.projects.every(p => p && typeof p.id === 'string' && typeof p.name === 'string' && Array.isArray(p.entries));
}

function readLegacyNotes(storage: Storage): Note[] {
    try {
        const raw = storage.getItem(LEGACY_NOTES_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((n): n is Note => !!n && typeof n.id === 'string' && typeof n.content === 'string');
    } catch {
        return [];
    }
}

function writeLegacyNotes(storage: Storage, notes: Note[]): void {
    try {
        storage.setItem(LEGACY_NOTES_KEY, JSON.stringify(notes));
    } catch {
        throw new Error('Ukládání poznámek selhalo (kvóta nebo zakázané úložiště).');
    }
}

export function migrateLegacyData(storage: Storage, now: number = Date.now()): WorkspaceData {
    const workspace = createEmptyWorkspace(now);
    const defaultProject = workspace.projects[0];
    const notes = readLegacyNotes(storage);
    if (notes.length > 0) {
        const migratedNotes = notes.map(note => ({ ...note, projectId: note.projectId || defaultProject.id }));
        writeLegacyNotes(storage, migratedNotes);
    }
    return workspace;
}

export function writeJsonAtomic(key: string, value: unknown, storage: Storage = localStorage): void {
    const serialized = JSON.stringify(value);
    const tempKey = `${key}__tmp`;
    storage.setItem(tempKey, serialized);
    try {
        storage.setItem(key, serialized);
    } catch {
        storage.removeItem(tempKey);
        throw new Error('Ukládání selhalo (kvóta nebo zakázané úložiště). Původní data zůstala zachována.');
    }
    storage.removeItem(tempKey);
}

export function saveWorkspace(workspace: WorkspaceData, storage: Storage = localStorage): void {
    try {
        writeJsonAtomic(WORKSPACE_KEY, workspace, storage);
    } catch (error) {
        if (error instanceof Error && error.message.includes('kvóta')) throw error;
        throw new Error('Ukládání workspace selhalo (kvóta nebo zakázané úložiště).');
    }
}

export function loadWorkspace(storage: Storage = localStorage): WorkspaceData {
    try {
        const raw = storage.getItem(WORKSPACE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (isValidWorkspace(parsed)) {
                if (parsed.projects.length === 0) {
                    const fresh = createEmptyWorkspace();
                    saveWorkspace(fresh, storage);
                    return fresh;
                }
                if (!parsed.projects.some(p => p.id === parsed.activeProjectId)) {
                    return { ...parsed, activeProjectId: parsed.projects[0].id };
                }
                return parsed;
            }
        }
    } catch {
        console.error('Workspace nelze načíst, spouštím migraci.');
    }
    const workspace = migrateLegacyData(storage);
    saveWorkspace(workspace, storage);
    return workspace;
}
