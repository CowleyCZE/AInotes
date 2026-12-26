import { describe, expect, it } from 'vitest';
import type { Category, Note, WorkspaceData } from '../types';
import {
    buildExportDocument, exportToMarkdown, importToState, parseImport, serializeExport,
} from '../services/exportImport';
import { validateProjectEntry } from '../services/validation';

const workspace: WorkspaceData = {
    version: 1,
    activeProjectId: 'proj-1',
    projects: [
        {
            id: 'proj-1',
            name: 'Web klienta',
            description: 'Redesign',
            createdAt: 1000,
            updatedAt: 2000,
            entries: [
                { id: 'e1', label: 'Repozitář', type: 'url', value: 'https://github.com/example/web', createdAt: 1000, updatedAt: 1000 },
                { id: 'e2', label: 'API klíč', type: 'secret', value: 'vault:abc123', createdAt: 1000, updatedAt: 1000 },
                { id: 'e3', label: 'Starý token', type: 'secret', value: 'plaintext-nesmí-ven', createdAt: 1000, updatedAt: 1000 },
                { id: 'e4', label: 'Hosting', type: 'custom', customTypeName: 'Poskytovatel', value: 'ExampleCloud', createdAt: 1000, updatedAt: 1000 },
            ],
        },
        { id: 'proj-2', name: 'Písně', entries: [], createdAt: 1000, updatedAt: 1000 },
    ],
};

const notes: Note[] = [
    {
        id: 'n1', title: 'Plán', content: '# Plán\n\nText poznámky.', categoryId: 'cat-1',
        projectId: 'proj-1', createdAt: 1000, updatedAt: 2000, tags: ['důležité'],
        history: ['starší verze'],
    },
    {
        id: 'n2', title: 'Text písně', content: 'Sloka…', categoryId: 'cat-1',
        projectId: 'proj-2', createdAt: 1000, updatedAt: 1000, type: 'lyric',
    },
];

const categories: Category[] = [{ id: 'cat-1', name: 'Práce' }];

describe('export/import (AIN-03)', () => {
    it('round-trip zachová projekty, typované údaje, poznámky i kategorie', () => {
        const doc = buildExportDocument(workspace, notes, categories, new Date('2026-12-26T00:00:00Z'));
        const parsed = parseImport(serializeExport(doc));
        expect(parsed.ok).toBe(true);
        if (!parsed.ok) return;
        const state = importToState(parsed.document);
        expect(state.workspace.activeProjectId).toBe('proj-1');
        expect(state.workspace.projects.map(p => p.name)).toEqual(['Web klienta', 'Písně']);
        expect(state.workspace.projects[0].entries.map(e => e.id)).toEqual(['e1', 'e2', 'e3', 'e4']);
        expect(state.notes.map(n => n.id)).toEqual(['n1', 'n2']);
        expect(state.notes[0].content).toContain('Text poznámky.');
        expect(state.notes[0].history).toBeUndefined(); // undo zásobník se neexportuje
        expect(state.categories).toEqual(categories);
    });

    it('plaintext tajemství se neexportuje, odkaz do trezoru ano', () => {
        const doc = buildExportDocument(workspace, notes, categories);
        const json = serializeExport(doc);
        expect(json).not.toContain('plaintext-nesmí-ven');
        expect(json).toContain('vault:abc123');
        expect(doc.redactedSecrets).toBe(1);
        const parsed = parseImport(json);
        expect(parsed.ok && parsed.warnings.length).toBe(1);
    });

    it('Markdown obsahuje projekty a poznámky, ale žádná tajemství', () => {
        const md = exportToMarkdown(buildExportDocument(workspace, notes, categories));
        expect(md).toContain('## Projekt: Web klienta');
        expect(md).toContain('https://github.com/example/web');
        expect(md).toContain('Text poznámky.');
        expect(md).not.toContain('plaintext-nesmí-ven');
        expect(md).not.toContain('vault:abc123');
    });

    it('neplatný import odmítne celý a popíše chyby s cestami', () => {
        const doc = buildExportDocument(workspace, notes, categories);
        const broken = JSON.parse(serializeExport(doc));
        broken.projects[0].entries[0].value = 'ftp://neplatne';
        broken.notes[0].createdAt = 'včera';
        const parsed = parseImport(JSON.stringify(broken));
        expect(parsed.ok).toBe(false);
        if (parsed.ok) return;
        expect(parsed.errors.join('\n')).toContain('projects[0].entries[0].value');
        expect(parsed.errors.join('\n')).toContain('notes[0].createdAt');
    });

    it('odmítne cizí formát i plaintext tajemství v importu', () => {
        expect(parseImport('{"format":"ainotes-backup","version":1}').ok).toBe(false);
        const doc = buildExportDocument(workspace, notes, categories);
        const withSecret = JSON.parse(serializeExport(doc));
        withSecret.projects[0].entries[1].value = 'sk-plaintext';
        const parsed = parseImport(JSON.stringify(withSecret));
        expect(parsed.ok).toBe(false);
        if (!parsed.ok) expect(parsed.errors.join('\n')).toContain('plaintextu');
    });
});

describe('validace typovaných údajů (AIN-04)', () => {
    const base = { id: 'e', label: 'Popisek', value: 'x', createdAt: 1, updatedAt: 1 };

    it('přijme platné údaje všech typů', () => {
        expect(validateProjectEntry({ ...base, type: 'text' }).ok).toBe(true);
        expect(validateProjectEntry({ ...base, type: 'url', value: 'https://example.com' }).ok).toBe(true);
        expect(validateProjectEntry({ ...base, type: 'custom', customTypeName: 'Vlastní' }).ok).toBe(true);
    });

    it('odmítne neplatný typ, URL bez schématu a custom bez názvu', () => {
        expect(validateProjectEntry({ ...base, type: 'heslo' }).ok).toBe(false);
        expect(validateProjectEntry({ ...base, type: 'url', value: 'example.com' }).ok).toBe(false);
        const custom = validateProjectEntry({ ...base, type: 'custom' });
        expect(custom.ok).toBe(false);
        expect(custom.errors.join('\n')).toContain('customTypeName');
    });
});
