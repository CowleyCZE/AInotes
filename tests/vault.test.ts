import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useVault } from '../hooks/useVault';
import { loadVaultData } from '../services/vault';

describe('useVault / vault storage', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    it('is not configured and locked on first run', () => {
        const { result } = renderHook(() => useVault());
        expect(result.current.isConfigured).toBe(false);
        expect(result.current.isUnlocked).toBe(false);
        expect(loadVaultData()).toBeNull();
    });

    it('sets up, encrypts and decrypts round-trip', async () => {
        const { result } = renderHook(() => useVault());
        await act(async () => { await result.current.setup('hlavni-heslo'); });
        expect(result.current.isUnlocked).toBe(true);

        let ref = '';
        await act(async () => { ref = await result.current.encrypt('e1', 'tajna-hodnota'); });
        expect(ref).toBe('vault:e1');

        let plain: string | null = null;
        await act(async () => { plain = await result.current.decrypt('e1'); });
        expect(plain).toBe('tajna-hodnota');
    });

    it('rejects a wrong password on unlock', async () => {
        const { result } = renderHook(() => useVault());
        await act(async () => { await result.current.setup('spravne-heslo'); });

        const fresh = renderHook(() => useVault());
        let ok = true;
        await act(async () => { ok = await fresh.result.current.unlock('spatne-heslo'); });
        expect(ok).toBe(false);
        expect(fresh.result.current.isUnlocked).toBe(false);

        await act(async () => { ok = await fresh.result.current.unlock('spravne-heslo'); });
        expect(ok).toBe(true);
        expect(fresh.result.current.isUnlocked).toBe(true);
    });

    it('is locked again after reload and decryption fails while locked', async () => {
        const { result } = renderHook(() => useVault());
        await act(async () => { await result.current.setup('heslo'); });
        await act(async () => { await result.current.encrypt('e9', 'obsah-e9'); });

        const reloaded = renderHook(() => useVault());
        expect(reloaded.result.current.isConfigured).toBe(true);
        expect(reloaded.result.current.isUnlocked).toBe(false);

        let plain: string | null = 'init';
        await act(async () => { plain = await reloaded.result.current.decrypt('e9'); });
        expect(plain).toBeNull();
    });

    it('never stores plaintext in the vault record', async () => {
        const { result } = renderHook(() => useVault());
        await act(async () => { await result.current.setup('heslo'); });
        await act(async () => { await result.current.encrypt('e2', 'citliva-hodnota'); });

        const raw = window.localStorage.getItem('ainotes_vault_v1')!;
        expect(raw).not.toContain('citliva-hodnota');
        expect(raw).not.toContain('heslo');

        const data = loadVaultData()!;
        expect(data.records['e2'].data).not.toBe('citliva-hodnota');
    });

    it('removes records when the entry is deleted', async () => {
        const { result } = renderHook(() => useVault());
        await act(async () => { await result.current.setup('heslo'); });
        await act(async () => { await result.current.encrypt('e3', 'neco'); });

        act(() => { result.current.remove('e3'); });
        let plain: string | null = 'init';
        await act(async () => { plain = await result.current.decrypt('e3'); });
        expect(plain).toBeNull();
    });
});
