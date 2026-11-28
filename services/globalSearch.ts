import Fuse from 'fuse.js';
import { Note, Project } from '../types';

export type SearchResultKind = 'note' | 'project' | 'entry';
export type SearchTypeFilter = 'all' | SearchResultKind;

export interface SearchResult {
    kind: SearchResultKind;
    id: string;
    projectId: string;
    title: string;
    detail: string;
}

export const SEARCH_KIND_LABELS: Record<SearchResultKind, string> = {
    project: 'Projekt',
    note: 'Poznámka',
    entry: 'Položka'
};

export function buildSearchItems(projects: Project[], notes: Note[]): SearchResult[] {
    const items: SearchResult[] = [];

    for (const project of projects) {
        if (!project) continue;
        items.push({
            kind: 'project',
            id: project.id,
            projectId: project.id,
            title: project.name,
            detail: project.description ?? ''
        });
        for (const entry of project.entries ?? []) {
            items.push({
                kind: 'entry',
                id: entry.id,
                projectId: project.id,
                title: entry.label,
                detail: entry.type === 'secret' ? 'Tajný údaj' : (entry.customTypeName || entry.type)
            });
        }
    }

    for (const note of notes) {
        if (!note) continue;
        items.push({
            kind: 'note',
            id: note.id,
            projectId: note.projectId ?? '',
            title: note.title || 'Bez názvu',
            detail: note.content ?? ''
        });
    }

    return items;
}

export function searchAll(
    query: string,
    projects: Project[],
    notes: Note[],
    filter: SearchTypeFilter = 'all'
): SearchResult[] {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const allItems = buildSearchItems(projects, notes);
    const pool = filter === 'all' ? allItems : allItems.filter(item => item.kind === filter);
    const fuse = new Fuse(pool, {
        keys: ['title', 'detail'],
        threshold: 0.4,
        distance: 100,
        ignoreLocation: true,
        ignoreDiacritics: true
    });
    return fuse.search(trimmed).map(result => result.item).slice(0, 20);
}
