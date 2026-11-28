const VAULT_SALT_LENGTH = 16;
const VAULT_IV_LENGTH = 12;
const PBKDF2_ITERATIONS = 150000;
export const VAULT_REF_PREFIX = 'vault:';

export interface VaultRecord {
    iv: string;
    data: string;
}

export interface VaultStorageData {
    salt: string;
    canary: VaultRecord;
    records: Record<string, VaultRecord>;
}

export function isVaultRef(value: string | undefined): boolean {
    return typeof value === 'string' && value.startsWith(VAULT_REF_PREFIX) && value.length > VAULT_REF_PREFIX.length;
}

export function vaultRefFor(entryId: string): string {
    return `${VAULT_REF_PREFIX}${entryId}`;
}

export function entryIdFromRef(ref: string): string {
    return ref.slice(VAULT_REF_PREFIX.length);
}

function toBase64(bytes: Uint8Array): string {
    let binary = '';
    bytes.forEach(b => { binary += String.fromCharCode(b); });
    return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

export async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
    const keyMaterial = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(password),
        'PBKDF2',
        false,
        ['deriveKey']
    );
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
    );
}

export async function encryptWithKey(key: CryptoKey, plaintext: string): Promise<VaultRecord> {
    const iv = crypto.getRandomValues(new Uint8Array(VAULT_IV_LENGTH));
    const encoded = new TextEncoder().encode(plaintext);
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, encoded);
    return { iv: toBase64(iv), data: toBase64(new Uint8Array(cipher)) };
}

export async function decryptWithKey(key: CryptoKey, record: VaultRecord): Promise<string> {
    const iv = fromBase64(record.iv);
    const data = fromBase64(record.data);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, data as BufferSource);
    return new TextDecoder().decode(plain);
}

export function loadVaultData(storage: Storage = localStorage): VaultStorageData | null {
    try {
        const raw = storage.getItem('ainotes_vault_v1');
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.salt === 'string' && parsed.canary && parsed.records && typeof parsed.records === 'object') {
            return parsed as VaultStorageData;
        }
    } catch {
        console.error('Trezor nelze načíst.');
    }
    return null;
}

export function saveVaultData(data: VaultStorageData, storage: Storage = localStorage): void {
    storage.setItem('ainotes_vault_v1', JSON.stringify(data));
}

export async function createVaultData(password: string): Promise<{ data: VaultStorageData; key: CryptoKey }> {
    const salt = crypto.getRandomValues(new Uint8Array(VAULT_SALT_LENGTH));
    const key = await deriveKey(password, salt);
    const canary = await encryptWithKey(key, 'ainotes-vault-check');
    return { data: { salt: toBase64(salt), canary, records: {} }, key };
}
