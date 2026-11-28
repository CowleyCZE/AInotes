import { useEffect, useState } from 'react';
import { writeJsonAtomic } from '../services/workspaceStorage';
import { GROQ_DEFAULT_MODEL, GROQ_LIMITS_NOTE } from '../services/groqService';
import { VaultApi } from './useVault';

export type AiProvider = 'none' | 'groq';

const AI_SETTINGS_KEY = 'ainotes_ai_v1';
const GROQ_KEY_RECORD = 'ai-groq-key';

interface AiSettings {
    provider: AiProvider;
    model: string;
}

function loadSettings(): AiSettings {
    try {
        const raw = localStorage.getItem(AI_SETTINGS_KEY);
        if (!raw) return { provider: 'none', model: GROQ_DEFAULT_MODEL };
        const parsed = JSON.parse(raw);
        const provider: AiProvider = parsed.provider === 'groq' ? 'groq' : 'none';
        return { provider, model: typeof parsed.model === 'string' && parsed.model ? parsed.model : GROQ_DEFAULT_MODEL };
    } catch {
        return { provider: 'none', model: GROQ_DEFAULT_MODEL };
    }
}

export function useAI(vault?: VaultApi) {
    const [settings, setSettings] = useState<AiSettings>(loadSettings);
    const [groqKey, setGroqKey] = useState('');

    useEffect(() => {
        try {
            writeJsonAtomic(AI_SETTINGS_KEY, settings);
        } catch (_err) {
            if (typeof localStorage !== 'undefined') {
                try { localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings)); } catch (_e2) {}
            }
        }
    }, [settings]);

    useEffect(() => {
        let cancelled = false;
        if (vault?.isUnlocked && !groqKey) {
            vault.decrypt(GROQ_KEY_RECORD).then(stored => {
                if (!cancelled && stored) setGroqKey(stored);
            });
        }
        return () => { cancelled = true; };
    }, [vault, vault?.isUnlocked, groqKey]);

    const enableGroq = (model: string = GROQ_DEFAULT_MODEL) => {
        setSettings({ provider: 'groq', model: model.trim() || GROQ_DEFAULT_MODEL });
    };

    const disableAi = () => {
        setSettings(prev => ({ ...prev, provider: 'none' }));
    };

    const saveGroqKey = async (key: string) => {
        const trimmed = key.trim();
        setGroqKey(trimmed);
        if (vault?.isUnlocked) {
            if (trimmed) await vault.encrypt(GROQ_KEY_RECORD, trimmed);
            else vault.remove(GROQ_KEY_RECORD);
        }
    };

    const clearGroqKey = () => {
        setGroqKey('');
        vault?.remove(GROQ_KEY_RECORD);
    };

    const confirmExternalSend = (): boolean => {
        return typeof window === 'undefined' ? false : window.confirm(`${GROQ_LIMITS_NOTE}\n\nChceš obsah odeslat službě Groq?`);
    };

    return {
        provider: settings.provider,
        model: settings.model,
        groqKey,
        hasGroqKey: groqKey.length > 0,
        isAiEnabled: settings.provider === 'groq' && groqKey.length > 0,
        keyStoredInVault: vault?.isUnlocked === true && groqKey.length > 0,
        enableGroq, disableAi, saveGroqKey, clearGroqKey, confirmExternalSend
    };
}

export type AiApi = ReturnType<typeof useAI>;
