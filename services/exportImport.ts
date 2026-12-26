import type { Category, Note, Project, WorkspaceData } from '../types';
import { validateCategory, validateNote, validateProject } from './validation';

/**
 * Otevřený export/import (audit AIN-03): strukturovaný JSON + čitelný Markdown.
 *
 * Na rozdíl od syrové zálohy localStorage (`services/backup.ts`, formát
 * `ainotes-backup`) je tenhle dokument popsaný schématem
 * `schemas/ainotes-export.schema.json`, takže ho přečte i jiný nástroj/Muse.
 * Obsahuje projekty (vč. typovaných údajů), poznámky a kategorie.
 *
 * Bezpečnost: tajné údaje (`type: 'secret'`) se nikdy neexportují
 * v plaintextu. Odkaz do trezoru (`vault:…`) se zachová, plaintext se
 * nahradí prázdnou hodnotou a započítá do `redactedSecrets`; import takový
 * dokument přijme a uživatel tajemství doplní po odemčení trezoru.
 * Markdown export tajemství nezobrazuje vůbec.
 *
 * Poznámka: `Note.history` (undo zásobník) se záměrně neexportuje.
 */

export const EXPORT_FORMAT = 'ainotes-export';
export const EXPORT_VERSION = 1;

export interface ExportDocument {
    format: typeof EXPORT_FORMAT;
    version: typeof EXPORT_VERSION;
    exportedAt: string;
    activeProjectId?: string;
    redactedSecrets: number;
    projects: Project[];
    notes: Note[];
    categories: Category[];
}

// `errors` je i v úspěšné větvi (prázdné pole): projekt jede bez strict
// režimu TS, kde se union podle `ok` spolehlivě nenarrowuje.
export type ImportResult =
    | { ok: true; document: ExportDocument; warnings: string[]; errors: string[] }
    | { ok: false; errors: string[] };

function exportProject(project: Project, counter: { redacted: number }): Project {
    return {
        ...project,
        entries: project.entries.map(entry => {
            if (entry.type === 'secret' && entry.value !== '' && !entry.value.startsWith('vault:')) {
                counter.redacted += 1;
                return { ...entry, value: '' };
            }
            return { ...entry };
        }),
    };
}

function exportNote(note: Note): Note {
    const rest = { ...note };
    delete rest.history; // undo zásobník se neexportuje
    return rest;
}

export function buildExportDocument(
    workspace: WorkspaceData,
    notes: Note[],
    categories: Category[],
    now: Date = new Date(),
): ExportDocument {
    const counter = { redacted: 0 };
    const projects = workspace.projects.map(p => exportProject(p, counter));
    return {
        format: EXPORT_FORMAT,
        version: EXPORT_VERSION,
        exportedAt: now.toISOString(),
        activeProjectId: workspace.activeProjectId,
        redactedSecrets: counter.redacted,
        projects,
        notes: notes.map(exportNote),
        categories: categories.map(c => ({ ...c })),
    };
}

export function serializeExport(doc: ExportDocument): string {
    return JSON.stringify(doc, null, 2);
}

/** Čitelný Markdown: projekty s údaji (bez tajemství) a poznámky po projektech. */
export function exportToMarkdown(doc: ExportDocument): string {
    const lines: string[] = [
        '# Export AInotes',
        '',
        `Exportováno: ${doc.exportedAt} · formát ${doc.format} v${doc.version}`,
        '',
    ];
    if (doc.redactedSecrets > 0) {
        lines.push(`> Tajných údajů v plaintextu bylo při exportu odstraněno: ${doc.redactedSecrets}.`, '');
    }
    const categoryName = new Map(doc.categories.map(c => [c.id, c.name]));
    for (const project of doc.projects) {
        lines.push(`## Projekt: ${project.name}`, '');
        if (project.description) lines.push(project.description, '');
        if (project.entries.length) {
            lines.push('### Údaje', '');
            for (const entry of project.entries) {
                const typeLabel = entry.type === 'custom' && entry.customTypeName
                    ? entry.customTypeName : entry.type;
                const value = entry.type === 'secret'
                    ? (entry.value.startsWith('vault:') ? '(uloženo v trezoru)' : '(neexportováno)')
                    : entry.value;
                lines.push(`- **${entry.label}** (${typeLabel}): ${value}`);
            }
            lines.push('');
        }
        const projectNotes = doc.notes.filter(n => n.projectId === project.id);
        for (const note of projectNotes) {
            lines.push(`### ${note.title || '(bez názvu)'}`, '');
            const meta = [
                categoryName.get(note.categoryId) ? `Kategorie: ${categoryName.get(note.categoryId)}` : '',
                note.tags?.length ? `Štítky: ${note.tags.join(', ')}` : '',
            ].filter(Boolean).join(' · ');
            if (meta) lines.push(`_${meta}_`, '');
            lines.push(note.content, '');
        }
    }
    const orphanNotes = doc.notes.filter(
        n => !n.projectId || !doc.projects.some(p => p.id === n.projectId));
    if (orphanNotes.length) {
        lines.push('## Poznámky bez projektu', '');
        for (const note of orphanNotes) {
            lines.push(`### ${note.title || '(bez názvu)'}`, '', note.content, '');
        }
    }
    return lines.join('\n');
}

/**
 * Rozparsuje a zvaliduje importní JSON. Neplatný dokument odmítne celý
 * (žádný částečný import) a vrátí všechny chyby s cestami k polím.
 */
export function parseImport(raw: string): ImportResult {
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return { ok: false, errors: ['Soubor není platný JSON.'] };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { ok: false, errors: ['Neznámý formát exportu.'] };
    }
    const doc = parsed as Partial<ExportDocument>;
    const errors: string[] = [];
    if (doc.format !== EXPORT_FORMAT) {
        errors.push(`format: soubor není exportem AInotes (očekáváno "${EXPORT_FORMAT}").`);
    }
    if (doc.version !== EXPORT_VERSION) {
        errors.push(`version: nepodporovaná verze exportu (${String(doc.version)}).`);
    }
    if (!Array.isArray(doc.projects)) errors.push('projects: musí být pole projektů.');
    if (!Array.isArray(doc.notes)) errors.push('notes: musí být pole poznámek.');
    if (!Array.isArray(doc.categories)) errors.push('categories: musí být pole kategorií.');
    if (errors.length) return { ok: false, errors };

    (doc.projects as unknown[]).forEach((p, i) => {
        errors.push(...validateProject(p, `projects[${i}]`).errors);
    });
    (doc.notes as unknown[]).forEach((n, i) => {
        errors.push(...validateNote(n, `notes[${i}]`).errors);
    });
    (doc.categories as unknown[]).forEach((c, i) => {
        errors.push(...validateCategory(c, `categories[${i}]`).errors);
    });

    const projectIds = new Set((doc.projects as Project[]).map(p => p.id));
    if (projectIds.size !== (doc.projects as Project[]).length) {
        errors.push('projects: duplicitní id projektu.');
    }
    const noteIds = new Set((doc.notes as Note[]).map(n => n.id));
    if (noteIds.size !== (doc.notes as Note[]).length) {
        errors.push('notes: duplicitní id poznámky.');
    }
    if (errors.length) return { ok: false, errors };

    const warnings: string[] = [];
    if ((doc.redactedSecrets ?? 0) > 0) {
        warnings.push(
            `Export neobsahoval ${doc.redactedSecrets} tajných údajů v plaintextu; `
            + 'po importu je doplň ručně nebo z trezoru.');
    }
    const unknownProjectNotes = (doc.notes as Note[])
        .filter(n => n.projectId && !projectIds.has(n.projectId)).length;
    if (unknownProjectNotes > 0) {
        warnings.push(`${unknownProjectNotes} poznámek odkazuje na neexistující projekt; zůstanou bez projektu.`);
    }
    return {
        ok: true,
        document: {
            format: EXPORT_FORMAT,
            version: EXPORT_VERSION,
            exportedAt: typeof doc.exportedAt === 'string' ? doc.exportedAt : '',
            activeProjectId: doc.activeProjectId,
            redactedSecrets: doc.redactedSecrets ?? 0,
            projects: doc.projects as Project[],
            notes: doc.notes as Note[],
            categories: doc.categories as Category[],
        },
        warnings,
        errors: [],
    };
}

/** Převede importovaný dokument na stav aplikace (workspace + poznámky + kategorie). */
export function importToState(doc: ExportDocument): {
    workspace: WorkspaceData; notes: Note[]; categories: Category[];
} {
    const activeProjectId = doc.activeProjectId
        && doc.projects.some(p => p.id === doc.activeProjectId)
        ? doc.activeProjectId
        : (doc.projects[0]?.id ?? '');
    return {
        workspace: { version: 1, projects: doc.projects, activeProjectId },
        notes: doc.notes,
        categories: doc.categories,
    };
}
