import { useState, useEffect, useCallback } from 'react';
import { Project, ProjectEntry, ProjectEntryType } from '../types';
import { loadWorkspace, saveWorkspace, createProject, WORKSPACE_KEY } from '../services/workspaceStorage';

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

export function useProjects() {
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

    const handleAddEntry = useCallback((projectId: string, input: NewEntryInput) => {
        const error = validateEntryInput(input);
        if (error) return error;
        const now = Date.now();
        const entry: ProjectEntry = {
            id: makeEntryId(now),
            label: input.label.trim(),
            type: input.type,
            value: input.value,
            customTypeName: input.type === 'custom' ? input.customTypeName?.trim() : undefined,
            createdAt: now,
            updatedAt: now
        };
        setProjects(prev => prev.map(p => p.id === projectId
            ? { ...p, entries: [...p.entries, entry], updatedAt: now }
            : p));
        return null;
    }, []);

    const handleUpdateEntry = useCallback((projectId: string, entryId: string, patch: Partial<Pick<ProjectEntry, 'label' | 'value' | 'customTypeName'>>) => {
        const now = Date.now();
        setProjects(prev => prev.map(p => p.id !== projectId ? p : {
            ...p,
            updatedAt: now,
            entries: p.entries.map(e => e.id !== entryId ? e : { ...e, ...patch, updatedAt: now })
        }));
    }, []);

    const handleRemoveEntry = useCallback((projectId: string, entryId: string) => {
        const now = Date.now();
        setProjects(prev => prev.map(p => p.id !== projectId ? p : {
            ...p,
            updatedAt: now,
            entries: p.entries.filter(e => e.id !== entryId)
        }));
    }, []);

    const activeProject = projects.find(p => p.id === activeProjectId) || null;

    return {
        projects, activeProjectId, activeProject, isLoaded,
        selectProject, createProject: handleCreateProject,
        renameProject: handleRenameProject, deleteProject: handleDeleteProject,
        addEntry: handleAddEntry, updateEntry: handleUpdateEntry, removeEntry: handleRemoveEntry
    };
}

export { WORKSPACE_KEY };
