import { useState, useEffect, useCallback } from 'react';
import { Project, ProjectEntry, ProjectEntryType } from '../types';
import { loadWorkspace, saveWorkspace, createProject, WORKSPACE_KEY } from '../services/workspaceStorage';
import { isVaultRef, entryIdFromRef, vaultRefFor } from '../services/vault';
import type { VaultApi } from './useVault';

export interface NewEntryInput {
    label: string;
    type: ProjectEntryType;
    value: string;
    customTypeName?: string;
}

export function validateEntryInput(input: NewEntryInput): string | null {
    if (!input.label.trim()) return 'Zadejte popisek položky.';
    if (!input.value.trim()) return 'Zadejte hodnotu položky.';
    if (input.type === 'custom' && !input.customTypeName?.trim()) return 'Zadejte název vlastního typu.';
    if (input.type === 'url' && !/^(https?:\/\/)\S+$/i.test(input.value.trim())) {
        return 'URL musí začínat http:// nebo https://.';
    }
    return null;
}

function makeEntryId(now: number): string {
    return `entry_${now}_${Math.random().toString(36).slice(2, 8)}`;
}

export function useProjects(vault?: VaultApi) {
    const [projects, setProjects] = useState<Project[]>([]);
    const [activeProjectId, setActiveProjectId] = useState<string>('');
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
        const workspace = loadWorkspace();
        setProjects(workspace.projects);
        setActiveProjectId(workspace.activeProjectId);
        setIsLoaded(true);
    }, []);

    useEffect(() => {
        if (!isLoaded) return;
        saveWorkspace({ version: 1, projects, activeProjectId });
    }, [projects, activeProjectId, isLoaded]);

    const selectProject = useCallback((projectId: string) => {
        setActiveProjectId(projectId);
    }, []);

    const handleCreateProject = useCallback((name: string) => {
        const trimmed = name.trim();
        if (!trimmed) return null;
        const project = createProject(trimmed);
        setProjects(prev => [...prev, project]);
        setActiveProjectId(project.id);
        return project;
    }, []);

    const handleRenameProject = useCallback((projectId: string, name: string) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        setProjects(prev => prev.map(p => p.id === projectId ? { ...p, name: trimmed, updatedAt: Date.now() } : p));
    }, []);

    const handleDeleteProject = useCallback((projectId: string) => {
        setProjects(prev => {
            const remaining = prev.filter(p => p.id !== projectId);
            if (remaining.length === 0) return prev;
            setActiveProjectId(current => current === projectId ? remaining[0].id : current);
            return remaining;
        });
    }, []);

    const handleAddEntry = useCallback(async (projectId: string, input: NewEntryInput) => {
        const error = validateEntryInput(input);
        if (error) return error;
        const now = Date.now();
        const entryId = makeEntryId(now);
        let value = input.value;
        if (input.type === 'secret' && vault?.isUnlocked) {
            value = await vault.encrypt(entryId, input.value);
        }
        const entry: ProjectEntry = {
            id: entryId,
            label: input.label.trim(),
            type: input.type,
            value,
            customTypeName: input.type === 'custom' ? input.customTypeName?.trim() : undefined,
            createdAt: now,
            updatedAt: now
        };
        setProjects(prev => prev.map(p => p.id === projectId
            ? { ...p, entries: [...p.entries, entry], updatedAt: now }
            : p));
        return null;
    }, [vault]);

    const handleUpdateEntry = useCallback(async (projectId: string, entryId: string, patch: Partial<Pick<ProjectEntry, 'label' | 'value' | 'customTypeName'>>) => {
        const now = Date.now();
        const target = projects.find(p => p.id === projectId)?.entries.find(e => e.id === entryId);
        const finalPatch = { ...patch };
        if (target && patch.value !== undefined && target.type === 'secret' && isVaultRef(target.value) && vault?.isUnlocked) {
            finalPatch.value = await vault.encrypt(entryId, patch.value);
        }
        setProjects(prev => prev.map(p => p.id !== projectId ? p : {
            ...p,
            updatedAt: now,
            entries: p.entries.map(e => e.id !== entryId ? e : { ...e, ...finalPatch, updatedAt: now })
        }));
    }, [projects, vault]);

    const handleRemoveEntry = useCallback((projectId: string, entryId: string) => {
        const now = Date.now();
        const target = projects.find(p => p.id === projectId)?.entries.find(e => e.id === entryId);
        if (target && isVaultRef(target.value)) {
            vault?.remove(entryIdFromRef(target.value));
        }
        setProjects(prev => prev.map(p => p.id !== projectId ? p : {
            ...p,
            updatedAt: now,
            entries: p.entries.filter(e => e.id !== entryId)
        }));
    }, [projects, vault]);

    const migrateSecretsToVault = useCallback(async () => {
        if (!vault?.isUnlocked) return 0;
        const updates: { projectId: string; entryId: string; ref: string }[] = [];
        projects.forEach(p => p.entries.forEach(e => {
            if (e.type === 'secret' && !isVaultRef(e.value) && e.value) {
                updates.push({ projectId: p.id, entryId: e.id, ref: vaultRefFor(e.id) });
            }
        }));
        for (const update of updates) {
            const entry = projects.find(p => p.id === update.projectId)?.entries.find(e => e.id === update.entryId);
            if (entry) {
                const ref = await vault.encrypt(update.entryId, entry.value);
                setProjects(prev => prev.map(p => p.id !== update.projectId ? p : {
                    ...p,
                    entries: p.entries.map(e => e.id !== update.entryId ? e : { ...e, value: ref, updatedAt: Date.now() })
                }));
            }
        }
        return updates.length;
    }, [projects, vault]);

    const activeProject = projects.find(p => p.id === activeProjectId) || null;

    return {
        projects, activeProjectId, activeProject, isLoaded,
        selectProject, createProject: handleCreateProject,
        renameProject: handleRenameProject, deleteProject: handleDeleteProject,
        addEntry: handleAddEntry, updateEntry: handleUpdateEntry, removeEntry: handleRemoveEntry,
        migrateSecretsToVault
    };
}

export { WORKSPACE_KEY };
