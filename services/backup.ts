export const BACKUP_FORMAT = 'ainotes-backup';
export const BACKUP_VERSION = 1;
export const BACKUP_KEY_PREFIX = 'ainotes_';
export const BACKUP_EXCLUDED_KEYS = ['ainotes_theme'];

export interface BackupFile {
    format: string;
    version: number;
    exportedAt: string;
    data: Record<string, string>;
}

export type BackupValidation =
    | { ok: true; backup: BackupFile }
    | { ok: false; error: string };

export function collectBackup(storage: Storage = localStorage): BackupFile {
    const data: Record<string, string> = {};
    for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key || !key.startsWith(BACKUP_KEY_PREFIX) || BACKUP_EXCLUDED_KEYS.includes(key)) continue;
        const value = storage.getItem(key);
        if (value !== null) data[key] = value;
    }
    return {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        data
    };
}

export function hasPlaintextSecrets(backup: BackupFile): boolean {
    const workspaceRaw = backup.data['ainotes_workspace_v1'];
    if (!workspaceRaw) return false;
    try {
        const workspace = JSON.parse(workspaceRaw);
        if (!workspace || !Array.isArray(workspace.projects)) return false;
        return workspace.projects.some((project: { entries?: { type?: string; value?: string }[] }) =>
            (project.entries || []).some(entry =>
                entry.type === 'secret' && typeof entry.value === 'string' && !entry.value.startsWith('vault:')));
    } catch {
        return false;
    }
}

export function validateBackup(raw: string): BackupValidation {
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return { ok: false, error: 'Soubor není platný JSON.' };
    }
    const backup = parsed as BackupFile;
    if (!backup || typeof backup !== 'object') {
        return { ok: false, error: 'Neznámý formát zálohy.' };
    }
    if (backup.format !== BACKUP_FORMAT) {
        return { ok: false, error: 'Soubor není zálohou aplikace AInotes.' };
    }
    if (typeof backup.version !== 'number' || backup.version > BACKUP_VERSION) {
        return { ok: false, error: `Nepodporovaná verze zálohy (${backup.version}).` };
    }
    if (!backup.data || typeof backup.data !== 'object' || Array.isArray(backup.data)) {
        return { ok: false, error: 'Záloha neobsahuje platná data.' };
    }
    const valuesAreStrings = Object.values(backup.data).every(value => typeof value === 'string');
    if (!valuesAreStrings) {
        return { ok: false, error: 'Záloha obsahuje neplatné hodnoty.' };
    }
    return { ok: true, backup };
}

export function applyBackup(backup: BackupFile, storage: Storage = localStorage): void {
    const probeKey = `${BACKUP_KEY_PREFIX}_import_probe`;
    const previousProbe = storage.getItem(probeKey);
    try {
        storage.setItem(probeKey, 'probe');
    } catch {
        throw new Error('Uložiště není dostupné nebo je plné. Import byl zrušen, stávající data zůstala zachována.');
    } finally {
        if (previousProbe === null) {
            storage.removeItem(probeKey);
        } else {
            storage.setItem(probeKey, previousProbe);
        }
    }

    const snapshot: Record<string, string | null> = {};
    for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key) snapshot[key] = storage.getItem(key);
    }

    try {
        for (let i = storage.length - 1; i >= 0; i--) {
            const key = storage.key(i);
            if (key && key.startsWith(BACKUP_KEY_PREFIX) && !BACKUP_EXCLUDED_KEYS.includes(key)) {
                storage.removeItem(key);
            }
        }
        Object.entries(backup.data).forEach(([key, value]) => {
            storage.setItem(key, value);
        });
    } catch (error) {
        Object.entries(snapshot).forEach(([key, value]) => {
            try {
                if (value === null) {
                    if (storage.getItem(key) !== null) storage.removeItem(key);
                } else {
                    storage.setItem(key, value);
                }
            } catch {
                console.error('Obnova původních dat selhala pro klíč:', key);
            }
        });
        throw new Error('Import selhal (pravděpodobně kvóta úložiště). Původní data byla obnovena.');
    }
}

export function serializeBackup(backup: BackupFile): string {
    return JSON.stringify(backup, null, 2);
}

export function downloadBackup(backup: BackupFile): void {
    const blob = new Blob([serializeBackup(backup)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ainotes-zaloha-${backup.exportedAt.slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
