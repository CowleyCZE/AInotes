import { describe, it, expect } from 'vitest';
import { buildSearchItems, searchAll } from '../services/globalSearch';
import { Note, Project } from '../types';

function makeProject(overrides: Partial<Project> = {}): Project {
    return {
        id: 'p1', name: 'Webová aplikace', description: 'Hlavní projekt',
        createdAt: 0, updatedAt: 0, entries: [],
        ...overrides
    };
}

function makeNote(overrides: Partial<Note> = {}): Note {
    return {
        id: 'n1', title: 'Poznámka k API', content: 'Klíče jsou popsané v dokumentaci',
        categoryId: 'c1', type: 'text', createdAt: 0, updatedAt: 0, tags: [],
        ...overrides
    };
}

describe('globální vyhledávání napříč projekty (bod 14)', () => {
    it('najde projekt podle názvu bez ohledu na diakritiku', () => {
        const results = searchAll('webova', [makeProject()], []);
        expect(results.length).toBeGreaterThan(0);
        expect(results[0].kind).toBe('project');
        expect(results[0].title).toBe('Webová aplikace');
    });

    it('najde poznámku podle obsahu v jiném projektu', () => {
        const projectB = makeProject({ id: 'p2', name: 'Hudba' });
        const note = makeNote({ id: 'n9', projectId: 'p2', content: 'Text písně o létě' });
        const results = searchAll('píseň'.replace('í', 'i'), [makeProject(), projectB], [note]);
        expect(results.some(r => r.kind === 'note' && r.id === 'n9')).toBe(true);
    });

    it('filtr typu vrátí jen výsledky daného druhu', () => {
        const project = makeProject({ entries: [{ id: 'e1', label: 'Repo URL', type: 'url', value: 'https://example.com', createdAt: 0, updatedAt: 0 }] });
        const results = searchAll('repo', [project], [makeNote({ title: 'Repo poznámka' })], 'entry');
        expect(results.length).toBe(1);
        expect(results[0].kind).toBe('entry');
        expect(results[0].title).toBe('Repo URL');
    });

    it('tajné hodnoty nikdy nezařadí do indexu ani výsledků', () => {
        const project = makeProject({
            entries: [{ id: 'e1', label: 'API klíč', type: 'secret', value: 'sk-gpt-super-tajne-heslo-123', createdAt: 0, updatedAt: 0 }]
        });
        const items = buildSearchItems([project], []);
        const serialized = JSON.stringify(items);
        expect(serialized).not.toContain('sk-gpt-super-tajne-heslo-123');

        expect(searchAll('sk-gpt-super-tajne-heslo-123', [project], [])).toEqual([]);
        const byLabel = searchAll('API klíč', [project], []);
        expect(byLabel.length).toBe(1);
        expect(JSON.stringify(byLabel)).not.toContain('sk-gpt-super-tajne-heslo-123');
    });

    it('otevřený trezor s vault referencí neunikne do výsledků', () => {
        const project = makeProject({
            entries: [{ id: 'e1', label: 'Token', type: 'secret', value: 'vault:e1', createdAt: 0, updatedAt: 0 }]
        });
        const serialized = JSON.stringify(buildSearchItems([project], []));
        expect(serialized).not.toContain('vault:e1');
    });

    it('prázdný dotaz nevrátí nic', () => {
        expect(searchAll('   ', [makeProject()], [makeNote()])).toEqual([]);
    });

    it('vrátí položku podle vlastního typu a popisku projektu', () => {
        const project = makeProject({
            entries: [{ id: 'e1', label: 'Build server', type: 'custom', customTypeName: 'Jenkins', value: 'http://localhost:8080', createdAt: 0, updatedAt: 0 }]
        });
        const results = searchAll('jenkins', [project], []);
        expect(results.length).toBe(1);
        expect(results[0].kind).toBe('entry');
        expect(results[0].detail).toBe('Jenkins');
    });
});
