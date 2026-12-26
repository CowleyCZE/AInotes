import type { Category, Note, Project, ProjectEntry, ProjectEntryType } from '../types';

/**
 * Validace typovaných údajů a exportního dokumentu (audit AIN-04).
 *
 * Strojový kontrakt je v `schemas/project-entry.schema.json` a
 * `schemas/ainotes-export.schema.json`. Tenhle ruční validátor (bez nové
 * závislosti) vynucuje stejná pravidla při zápisu/importu a vrací
 * srozumitelné české chyby s cestou k poli, např.
 * `projects[0].entries[2].value: URL musí začínat http:// nebo https://.`
 * Při změně schématu měň i tento soubor a testy v tests/exportImport.test.ts.
 */

export const PROJECT_ENTRY_TYPES: ProjectEntryType[] = ['text', 'secret', 'path', 'url', 'custom'];

export interface ValidationResult<T> {
    ok: boolean;
    value?: T;
    errors: string[];
}

const MAX_LABEL = 200;
const MAX_VALUE = 10000;

function isRecord(v: unknown): v is Record<string, unknown> {
    return !!v && typeof v === 'object' && !Array.isArray(v);
}

function checkString(
    errors: string[], path: string, v: unknown,
    opts: { required?: boolean; min?: number; max?: number } = {},
): void {
    if (v === undefined) {
        if (opts.required) errors.push(`${path}: chybí povinné pole.`);
        return;
    }
    if (typeof v !== 'string') {
        errors.push(`${path}: musí být text.`);
        return;
    }
    if (opts.min !== undefined && v.length < opts.min) {
        errors.push(`${path}: nesmí být prázdné.`);
    }
    if (opts.max !== undefined && v.length > opts.max) {
        errors.push(`${path}: je příliš dlouhé (max ${opts.max} znaků).`);
    }
}

function checkTimestamp(errors: string[], path: string, v: unknown): void {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
        errors.push(`${path}: musí být nezáporné číslo (časové razítko v ms).`);
    }
}

/**
 * Ověří jeden typovaný údaj. `forExport` navíc zakazuje plaintext tajného
 * údaje (v exportu/importu smí být jen odkaz `vault:…` nebo prázdná hodnota).
 */
export function validateProjectEntry(
    raw: unknown, path = 'entry', opts: { forExport?: boolean } = {},
): ValidationResult<ProjectEntry> {
    const errors: string[] = [];
    if (!isRecord(raw)) {
        return { ok: false, errors: [`${path}: musí být objekt.`] };
    }
    checkString(errors, `${path}.id`, raw.id, { required: true, min: 1 });
    checkString(errors, `${path}.label`, raw.label, { required: true, min: 1, max: MAX_LABEL });
    checkString(errors, `${path}.value`, raw.value, { required: true, max: MAX_VALUE });
    checkString(errors, `${path}.customTypeName`, raw.customTypeName, { min: 1, max: 100 });
    checkTimestamp(errors, `${path}.createdAt`, raw.createdAt);
    checkTimestamp(errors, `${path}.updatedAt`, raw.updatedAt);

    const type = raw.type;
    if (typeof type !== 'string' || !PROJECT_ENTRY_TYPES.includes(type as ProjectEntryType)) {
        errors.push(`${path}.type: musí být jeden z typů ${PROJECT_ENTRY_TYPES.join(', ')}.`);
    } else if (typeof raw.value === 'string') {
        if (type === 'custom' && (typeof raw.customTypeName !== 'string' || !raw.customTypeName)) {
            errors.push(`${path}.customTypeName: vlastní typ musí mít název (customTypeName).`);
        }
        if (type === 'url' && !/^https?:\/\/[^\s]+$/.test(raw.value)) {
            errors.push(`${path}.value: URL musí začínat http:// nebo https:// a neobsahovat mezery.`);
        }
        if (type === 'secret' && opts.forExport && raw.value !== '' && !raw.value.startsWith('vault:')) {
            errors.push(`${path}.value: tajný údaj se v exportu/importu nesmí vyskytovat v plaintextu (jen odkaz vault:…).`);
        }
    }
    return errors.length
        ? { ok: false, errors }
        : { ok: true, value: raw as unknown as ProjectEntry, errors };
}

export function validateProject(raw: unknown, path = 'project'): ValidationResult<Project> {
    const errors: string[] = [];
    if (!isRecord(raw)) return { ok: false, errors: [`${path}: musí být objekt.`] };
    checkString(errors, `${path}.id`, raw.id, { required: true, min: 1 });
    checkString(errors, `${path}.name`, raw.name, { required: true, min: 1, max: MAX_LABEL });
    checkString(errors, `${path}.description`, raw.description);
    checkTimestamp(errors, `${path}.createdAt`, raw.createdAt);
    checkTimestamp(errors, `${path}.updatedAt`, raw.updatedAt);
    if (!Array.isArray(raw.entries)) {
        errors.push(`${path}.entries: musí být pole typovaných údajů.`);
    } else {
        raw.entries.forEach((entry, i) => {
            errors.push(...validateProjectEntry(entry, `${path}.entries[${i}]`, { forExport: true }).errors);
        });
    }
    return errors.length
        ? { ok: false, errors }
        : { ok: true, value: raw as unknown as Project, errors };
}

export function validateNote(raw: unknown, path = 'note'): ValidationResult<Note> {
    const errors: string[] = [];
    if (!isRecord(raw)) return { ok: false, errors: [`${path}: musí být objekt.`] };
    checkString(errors, `${path}.id`, raw.id, { required: true, min: 1 });
    checkString(errors, `${path}.title`, raw.title, { required: true });
    checkString(errors, `${path}.content`, raw.content, { required: true });
    checkString(errors, `${path}.categoryId`, raw.categoryId, { required: true });
    checkString(errors, `${path}.projectId`, raw.projectId);
    checkTimestamp(errors, `${path}.createdAt`, raw.createdAt);
    checkTimestamp(errors, `${path}.updatedAt`, raw.updatedAt);
    if (raw.type !== undefined && raw.type !== 'text' && raw.type !== 'lyric') {
        errors.push(`${path}.type: musí být "text" nebo "lyric".`);
    }
    if (raw.tags !== undefined
        && (!Array.isArray(raw.tags) || raw.tags.some(t => typeof t !== 'string'))) {
        errors.push(`${path}.tags: musí být pole textů.`);
    }
    return errors.length
        ? { ok: false, errors }
        : { ok: true, value: raw as unknown as Note, errors };
}

export function validateCategory(raw: unknown, path = 'category'): ValidationResult<Category> {
    const errors: string[] = [];
    if (!isRecord(raw)) return { ok: false, errors: [`${path}: musí být objekt.`] };
    checkString(errors, `${path}.id`, raw.id, { required: true, min: 1 });
    checkString(errors, `${path}.name`, raw.name, { required: true, min: 1 });
    checkString(errors, `${path}.parentId`, raw.parentId);
    return errors.length
        ? { ok: false, errors }
        : { ok: true, value: raw as unknown as Category, errors };
}
