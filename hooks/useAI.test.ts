import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useAI } from '../hooks/useAI';
import { GROQ_DEFAULT_MODEL } from '../services/groqService';
import type { VaultApi } from '../hooks/useVault';

function createStorage(): Storage {
    let data: Record<string, string> = {};
    return {
        get length() { return Object.keys(data).length; },
        clear() { data = {}; },
        getItem: (key: string) => key in data ? data[key] : null,
        setItem: (key: string, value: string) => { data[key] = String(value); },
        removeItem: (key: string) => { delete data[key]; },
        key: (index: number) => Object.keys(data)[index] ?? null
    } as Storage;
}

function makeVault(overrides: Partial<Record<string, unknown>> = {}): VaultApi {
    const records: Record<string, string> = {};
    const vault = {
        isConfigured: true,
        isUnlocked: true,
        setup: vi.fn(),
        unlock: vi.fn().mockResolvedValue(true),
        lock: vi.fn(),
        encrypt: vi.fn(async (_id: string, plaintext: string) => { records[_id] = plaintext; return `vault:${_id}`; }),
        decrypt: vi.fn(async (id: string) => records[id.replace('vault:', '')] ?? null),
        remove: vi.fn((id: string) => { delete records[id]; }),
        ...overrides
    };
    return vault as unknown as VaultApi;
}

describe('useAI (bod 13)', () => {
    let storage: Storage;

    beforeEach(() => {
        storage = createStorage();
        Object.defineProperty(window, 'localStorage', { value: storage, configurable: true });
        vi.restoreAllMocks();
    });

    it('výchozí stav je bez AI a nic se neodesílá', () => {
        const { result } = renderHook(() => useAI());
        expect(result.current.provider).toBe('none');
        expect(result.current.isAiEnabled).toBe(false);
        expect(result.current.hasGroqKey).toBe(false);
    });

    it('zapnutí Groq se persistuje včetně modelu', () => {
        const { result } = renderHook(() => useAI());
        act(() => { result.current.enableGroq('moje-model-v1'); });
        expect(result.current.provider).toBe('groq');
        expect(result.current.model).toBe('moje-model-v1');
        const saved = JSON.parse(storage.getItem('ainotes_ai_v1')!);
        expect(saved.provider).toBe('groq');
        expect(saved.model).toBe('moje-model-v1');
    });

    it('vypnutí AI vrátí provider na none, klíč zůstává v paměti', async () => {
        const { result } = renderHook(() => useAI());
        act(() => { result.current.enableGroq(); });
        await act(async () => { await result.current.saveGroqKey('klic'); });
        act(() => { result.current.disableAi(); });
        expect(result.current.provider).toBe('none');
        expect(result.current.isAiEnabled).toBe(false);
        expect(result.current.groqKey).toBe('klic');
    });

    it('uloží klíč zašifrovaně přes trezor, nikdy v otevřeném textu', async () => {
        const vault = makeVault();
        const { result } = renderHook(() => useAI(vault));
        await act(async () => { await result.current.saveGroqKey('tajny-groq-klic'); });
        expect(vault.encrypt).toHaveBeenCalledWith('ai-groq-key', 'tajny-groq-klic');
        expect(storage.getItem('ainotes_ai_v1')).not.toContain('tajny-groq-klic');
        const raw = storage.getItem('ainotes_ai_v1') ?? '';
        expect(raw).not.toContain('tajny');
        expect(result.current.hasGroqKey).toBe(true);
    });

    it('bez odemčeného trezoru neukládá klíč do localStorage', async () => {
        const vault = makeVault({ isUnlocked: false, encrypt: vi.fn() });
        const { result } = renderHook(() => useAI(vault));
        await act(async () => { await result.current.saveGroqKey('klic-bez-trezoru'); });
        expect(vault.encrypt).not.toHaveBeenCalled();
        expect(storage.getItem('ainotes_ai_v1')).not.toContain('klic-bez-trezoru');
        expect(result.current.hasGroqKey).toBe(true);
    });

    it('načte klíč z trezoru po odemčení', async () => {
        const records: Record<string, string> = { 'ai-groq-key': 'ulozeny-klic' };
        const vault = makeVault({
            decrypt: vi.fn(async (id: string) => records[id.replace('vault:', '')] ?? null)
        });
        const { result, rerender } = renderHook(({ unlocked }: { unlocked: boolean }) =>
            useAI({ ...vault, isUnlocked: unlocked } as VaultApi), { initialProps: { unlocked: false } });
        rerender({ unlocked: true });
        await waitFor(() => expect(result.current.groqKey).toBe('ulozeny-klic'));
    });

    it('odstranění klíče vyčistí trezor i paměť', async () => {
        const vault = makeVault();
        const { result } = renderHook(() => useAI(vault));
        await act(async () => { await result.current.saveGroqKey('klic'); });
        act(() => { result.current.clearGroqKey(); });
        expect(vault.remove).toHaveBeenCalledWith('ai-groq-key');
        expect(result.current.hasGroqKey).toBe(false);
    });

    it('potvrzení externího odeslání respektuje odpověď uživatele', () => {
        const confirmMock = vi.fn().mockReturnValue(false);
        vi.spyOn(window, 'confirm').mockImplementation(confirmMock);
        const { result } = renderHook(() => useAI());
        expect(result.current.confirmExternalSend()).toBe(false);
        expect(confirmMock).toHaveBeenCalledTimes(1);
        expect(confirmMock.mock.calls[0][0]).toContain('Groq');
    });

    it('výchozí model odpovídá konstantě', () => {
        const { result } = renderHook(() => useAI());
        expect(result.current.model).toBe(GROQ_DEFAULT_MODEL);
    });
});
