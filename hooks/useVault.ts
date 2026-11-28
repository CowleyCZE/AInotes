import { useState, useEffect, useCallback } from 'react';
import {
    VaultStorageData, VaultRecord, loadVaultData, saveVaultData,
    createVaultData, deriveKey, encryptWithKey, decryptWithKey,
    vaultRefFor, decryptWithKey as decryptRecord
} from '../services/vault';

export function useVault() {
    const [vaultData, setVaultData] = useState<VaultStorageData | null>(null);
    const [key, setKey] = useState<CryptoKey | null>(null);

    useEffect(() => {
        setVaultData(loadVaultData());
    }, []);

    useEffect(() => {
        if (vaultData) saveVaultData(vaultData);
    }, [vaultData]);

    const setup = useCallback(async (password: string) => {
        if (!password) throw new Error('Hlavní heslo nesmí být prázdné.');
        const { data, key: derived } = await createVaultData(password);
        setVaultData(data);
        setKey(derived);
    }, []);

    const unlock = useCallback(async (password: string): Promise<boolean> => {
        const current = vaultData || loadVaultData();
        if (!current) return false;
        try {
            const derived = await deriveKey(password, Uint8Array.from(atob(current.salt), c => c.charCodeAt(0)));
            await decryptWithKey(derived, current.canary);
            setVaultData(current);
            setKey(derived);
            return true;
        } catch {
            return false;
        }
    }, [vaultData]);

    const lock = useCallback(() => {
        setKey(null);
    }, []);

    const encrypt = useCallback(async (entryId: string, plaintext: string): Promise<string> => {
        if (!key || !vaultData) throw new Error('Trezor je zamčený.');
        const record: VaultRecord = await encryptWithKey(key, plaintext);
        setVaultData(prev => prev ? { ...prev, records: { ...prev.records, [entryId]: record } } : prev);
        return vaultRefFor(entryId);
    }, [key, vaultData]);

    const decrypt = useCallback(async (entryId: string): Promise<string | null> => {
        if (!key || !vaultData) return null;
        const record = vaultData.records[entryId];
        if (!record) return null;
        try {
            return await decryptRecord(key, record);
        } catch {
            return null;
        }
    }, [key, vaultData]);

    const remove = useCallback((entryId: string) => {
        setVaultData(prev => {
            if (!prev || !prev.records[entryId]) return prev;
            const records = { ...prev.records };
            delete records[entryId];
            return { ...prev, records };
        });
    }, []);

    return {
        isConfigured: !!vaultData,
        isUnlocked: !!key && !!vaultData,
        setup, unlock, lock,
        encrypt, decrypt, remove
    };
}

export type VaultApi = ReturnType<typeof useVault>;
