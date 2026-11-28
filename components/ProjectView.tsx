import React, { useState } from 'react';
import { Note, Project, ProjectEntry, ProjectEntryType } from '../types';
import { copyText, openExternalUrl } from '../services/entryActions';
import { NewEntryInput, validateEntryInput } from '../hooks/useProjects';
import { isVaultRef, entryIdFromRef } from '../services/vault';
import {
    collectBackup, validateBackup, applyBackup, downloadBackup, hasPlaintextSecrets
} from '../services/backup';
import type { VaultApi } from '../hooks/useVault';
import type { AiApi } from '../hooks/useAI';
import { GROQ_LIMITS_NOTE } from '../services/groqService';
import { formatDate } from '../services/utils';

interface ProjectViewProps {
    project: Project;
    projectNotes: Note[];
    onAddEntry: (projectId: string, input: NewEntryInput) => string | null | Promise<string | null>;
    onUpdateEntry: (projectId: string, entryId: string, patch: Partial<Pick<ProjectEntry, 'label' | 'value'>>) => void | Promise<void>;
    onRemoveEntry: (projectId: string, entryId: string) => void;
    onOpenNote: (noteId: string) => void;
    onRenameProject: (projectId: string, name: string) => void;
    vault: VaultApi;
    ai: AiApi;
    onVaultUnlocked: () => void;
}

const ENTRY_TYPE_LABELS: Record<ProjectEntryType, string> = {
    text: 'Text',
    secret: 'Tajný údaj',
    path: 'Cesta',
    url: 'URL',
    custom: 'Vlastní'
};

const ENTRY_TYPE_OPTIONS: ProjectEntryType[] = ['text', 'secret', 'path', 'url', 'custom'];

export const ProjectView: React.FC<ProjectViewProps> = ({
    project, projectNotes, onAddEntry, onUpdateEntry, onRemoveEntry, onOpenNote, onRenameProject, vault, ai, onVaultUnlocked
}) => {
    const [label, setLabel] = useState('');
    const [type, setType] = useState<ProjectEntryType>('text');
    const [customTypeName, setCustomTypeName] = useState('');
    const [value, setValue] = useState('');
    const [formError, setFormError] = useState<string | null>(null);
    const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
    const [decryptedValues, setDecryptedValues] = useState<Record<string, string>>({});
    const [feedback, setFeedback] = useState<{ message: string; ok: boolean } | null>(null);
    const [vaultPassword, setVaultPassword] = useState('');
    const [groqModelInput, setGroqModelInput] = useState('');
    const [groqKeyInput, setGroqKeyInput] = useState('');
    const fileInputRef = React.useRef<HTMLInputElement>(null);

    const showFeedback = (message: string, ok: boolean) => {
        setFeedback({ message, ok });
        window.setTimeout(() => setFeedback(null), 2500);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const input: NewEntryInput = { label, type, value, customTypeName };
        const error = validateEntryInput(input);
        if (error) {
            setFormError(error);
            return;
        }
        const addError = await onAddEntry(project.id, input);
        if (addError) {
            setFormError(addError);
            return;
        }
        setFormError(null);
        setLabel('');
        setValue('');
        setCustomTypeName('');
    };

    const handleCopy = async (entry: ProjectEntry) => {
        let valueToCopy = entry.value;
        if (isVaultRef(entry.value)) {
            const plain = await vault.decrypt(entryIdFromRef(entry.value));
            if (plain === null) {
                showFeedback('Trezor je zamčený, hodnotu nelze zkopírovat', false);
                return;
            }
            valueToCopy = plain;
        }
        const ok = await copyText(valueToCopy);
        showFeedback(ok ? `Zkopírováno: ${entry.label}` : 'Kopírování se nepodařilo', ok);
    };

    const handleOpen = (entry: ProjectEntry) => {
        if (!openExternalUrl(entry.value)) {
            showFeedback('Adresu nelze bezpečně otevřít', false);
        }
    };

    const handleEditEntry = (entry: ProjectEntry) => {
        const knownValue = isVaultRef(entry.value) ? (decryptedValues[entry.id] ?? '') : entry.value;
        const newValue = window.prompt(`Nová hodnota pro "${entry.label}"`, entry.type === 'secret' && !revealedIds[entry.id] ? '' : knownValue);
        if (newValue === null || !newValue.trim()) return;
        onUpdateEntry(project.id, entry.id, { value: newValue });
    };

    const handleUnlock = async () => {
        const ok = await vault.unlock(vaultPassword);
        if (ok) {
            setVaultPassword('');
            showFeedback('Trezor odemčen', true);
            onVaultUnlocked();
        } else {
            showFeedback('Nesprávné hlavní heslo', false);
        }
    };

    const handleExport = () => {
        const backup = collectBackup();
        if (hasPlaintextSecrets(backup)) {
            const confirmed = window.confirm('Záloha obsahuje tajné údaje v otevřeném textu (trezor není nastaven/odemčený). Chcete zálohu přesto stáhnout?');
            if (!confirmed) return;
        }
        downloadBackup(backup);
        showFeedback('Záloha stažena', true);
    };

    const handleImportFile = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            const raw = typeof reader.result === 'string' ? reader.result : '';
            const validation = validateBackup(raw);
            if (validation.ok === false) {
                showFeedback(`Import zamítnut: ${validation.error}`, false);
                return;
            }
            const confirmed = window.confirm('Import přepíše všechna současná data aplikace (projekty, poznámky, chat, trezor). Pokračovat?');
            if (!confirmed) {
                showFeedback('Import zrušen, stávající data zůstala beze změny.', true);
                return;
            }
            try {
                applyBackup(validation.backup);
                showFeedback('Záloha obnovena. Stránka se brzy obnoví.', true);
                window.setTimeout(() => window.location.reload(), 1200);
            } catch (error) {
                showFeedback(error instanceof Error ? error.message : 'Import selhal.', false);
            }
        };
        reader.onerror = () => showFeedback('Soubor se nepodařilo přečíst.', false);
        reader.readAsText(file);
    };

    const handleSetupVault = async () => {
        if (!vaultPassword) {
            showFeedback('Zadejte hlavní heslo pro nastavení trezoru', false);
            return;
        }
        try {
            await vault.setup(vaultPassword);
            setVaultPassword('');
            showFeedback('Trezor nastaven a odemčen', true);
            onVaultUnlocked();
        } catch {
            showFeedback('Trezor se nepodařilo nastavit', false);
        }
    };

    const entryTypeBadge = (entry: ProjectEntry) => {
        const text = entry.type === 'custom' ? (entry.customTypeName || 'Vlastní') : ENTRY_TYPE_LABELS[entry.type];
        const styles: Record<ProjectEntryType, string> = {
            text: 'bg-gray-800 text-gray-400',
            secret: 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30',
            path: 'bg-blue-500/10 text-blue-400',
            url: 'bg-green-500/10 text-green-400',
            custom: 'bg-purple-500/10 text-purple-400'
        };
        return <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${styles[entry.type]}`}>{text}</span>;
    };

    return (
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 lg:p-10">
            <div className="max-w-3xl mx-auto">
                <div className="flex items-start justify-between gap-4 mb-2">
                    <h1 className="text-2xl font-bold text-white">{project.name}</h1>
                    <button
                        onClick={() => {
                            const name = window.prompt('Nový název projektu', project.name);
                            if (name !== null) onRenameProject(project.id, name);
                        }}
                        className="p-2 text-gray-500 hover:text-cyan-400 transition-colors"
                        title="Přejmenovat projekt"
                    >
                        ✎
                    </button>
                </div>
                <p className="text-xs text-gray-600 mb-8">Vytvořeno {formatDate(project.createdAt)}</p>

                {feedback && (
                    <div className={`mb-6 px-4 py-2 rounded-lg text-sm ${feedback.ok ? 'bg-green-500/10 text-green-400 border border-green-500/30' : 'bg-red-500/10 text-red-400 border border-red-500/30'}`} role="status">
                        {feedback.message}
                    </div>
                )}

                <section className="mb-10">
                    <h2 className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-4">Údaje projektu</h2>

                    <div className="mb-4 p-3 rounded-xl bg-gray-900/60 border border-gray-800 flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex-1 min-w-0">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mb-1 ${vault.isUnlocked ? 'bg-green-500/10 text-green-400 border border-green-500/30' : vault.isConfigured ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/30' : 'bg-gray-800 text-gray-500'}`}>
                                Trezor: {vault.isUnlocked ? 'odemčen' : vault.isConfigured ? 'zamčený' : 'nenastaven'}
                            </span>
                            <p className="text-[10px] text-gray-600">
                                Šifrování (AES-GCM) chrání uložená data v klidu; nechrání před škodlivým kódem v odemčeném prohlížeči. Hlavní heslo se nikde neukládá – po obnovení stránky je trezor zamčený.
                            </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            {!vault.isConfigured && (
                                <>
                                    <input
                                        type="password"
                                        value={vaultPassword}
                                        onChange={(e) => setVaultPassword(e.target.value)}
                                        placeholder="Hlavní heslo"
                                        aria-label="Nové hlavní heslo trezoru"
                                        className="w-40 bg-gray-900 border border-gray-800 focus:border-cyan-500/50 rounded-lg px-3 py-1.5 text-xs outline-none placeholder-gray-600"
                                    />
                                    <button onClick={handleSetupVault} className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-lg transition-colors">
                                        Nastavit trezor
                                    </button>
                                </>
                            )}
                            {vault.isConfigured && !vault.isUnlocked && (
                                <>
                                    <input
                                        type="password"
                                        value={vaultPassword}
                                        onChange={(e) => setVaultPassword(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') handleUnlock(); }}
                                        placeholder="Hlavní heslo"
                                        aria-label="Hlavní heslo trezoru"
                                        className="w-40 bg-gray-900 border border-gray-800 focus:border-cyan-500/50 rounded-lg px-3 py-1.5 text-xs outline-none placeholder-gray-600"
                                    />
                                    <button onClick={handleUnlock} className="px-3 py-1.5 bg-yellow-600 hover:bg-yellow-500 text-white text-xs font-bold rounded-lg transition-colors">
                                        Odemknout
                                    </button>
                                </>
                            )}
                            {vault.isConfigured && vault.isUnlocked && (
                                <button onClick={() => { vault.lock(); showFeedback('Trezor zamčen', true); }} className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold rounded-lg transition-colors">
                                    Zamknout
                                </button>
                            )}
                        </div>
                    </div>
                    {project.entries.length === 0 ? (
                        <p className="text-xs text-gray-600 italic mb-4">Zatím žádné údaje. Přidejte je pomocí formuláře níže.</p>
                    ) : (
                        <div className="space-y-2">
                            {project.entries.map(entry => {
                                const isSecret = entry.type === 'secret';
                                const isVaultValue = isVaultRef(entry.value);
                                const revealed = !!revealedIds[entry.id];
                                const displayValue = isVaultValue
                                    ? (revealed ? (decryptedValues[entry.id] ?? '…') : '')
                                    : entry.value;
                                return (
                                    <div key={entry.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-900/60 border border-gray-800">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-sm font-bold text-gray-300 truncate">{entry.label}</span>
                                                {entryTypeBadge(entry)}
                                            </div>
                                            <div className="font-mono text-xs text-gray-400 truncate">
                                                {isSecret && !revealed ? '••••••••••••' : displayValue}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            {isSecret && (
                                                <button
                                                    onClick={async () => {
                                                        if (isVaultValue && !revealed) {
                                                            const plain = await vault.decrypt(entryIdFromRef(entry.value));
                                                            if (plain === null) {
                                                                showFeedback('Trezor je zamčený, nejprve jej odemkněte', false);
                                                                return;
                                                            }
                                                            setDecryptedValues(prev => ({ ...prev, [entry.id]: plain }));
                                                        }
                                                        setRevealedIds(prev => ({ ...prev, [entry.id]: !prev[entry.id] }));
                                                    }}
                                                    className="p-1.5 text-gray-500 hover:text-yellow-400 transition-colors text-xs"
                                                    title={revealed ? 'Skrýt hodnotu' : 'Zobrazit hodnotu'}
                                                >
                                                    {revealed ? '👁' : '🙈'}
                                                </button>
                                            )}
                                            <button
                                                onClick={() => handleCopy(entry)}
                                                className="p-1.5 text-gray-500 hover:text-cyan-400 transition-colors text-xs"
                                                title="Zkopírovat hodnotu"
                                            >
                                                ⧉
                                            </button>
                                            {entry.type === 'url' && (
                                                <button
                                                    onClick={() => handleOpen(entry)}
                                                    className="p-1.5 text-gray-500 hover:text-green-400 transition-colors text-xs"
                                                    title="Otevřít v nové kartě"
                                                >
                                                    ↗
                                                </button>
                                            )}
                                            <button
                                                onClick={() => handleEditEntry(entry)}
                                                className="p-1.5 text-gray-500 hover:text-cyan-400 transition-colors text-xs"
                                                title="Upravit hodnotu"
                                            >
                                                ✎
                                            </button>
                                            <button
                                                onClick={() => onRemoveEntry(project.id, entry.id)}
                                                className="p-1.5 text-gray-500 hover:text-red-400 transition-colors text-xs"
                                                title="Smazat položku"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="mt-4 p-4 rounded-xl bg-gray-900/40 border border-gray-800 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input
                                type="text"
                                value={label}
                                onChange={(e) => setLabel(e.target.value)}
                                placeholder="Popisek (např. GitHub repo)"
                                aria-label="Popisek položky"
                                className="bg-gray-900 border border-gray-800 focus:border-cyan-500/50 rounded-lg px-3 py-2 text-sm outline-none placeholder-gray-600"
                            />
                            <select
                                value={type}
                                onChange={(e) => setType(e.target.value as ProjectEntryType)}
                                aria-label="Typ položky"
                                className="bg-gray-900 border border-gray-800 focus:border-cyan-500/50 rounded-lg px-3 py-2 text-sm outline-none"
                            >
                                {ENTRY_TYPE_OPTIONS.map(t => (
                                    <option key={t} value={t}>{ENTRY_TYPE_LABELS[t]}</option>
                                ))}
                            </select>
                            {type === 'custom' ? (
                                <input
                                    type="text"
                                    value={customTypeName}
                                    onChange={(e) => setCustomTypeName(e.target.value)}
                                    placeholder="Název vlastního typu"
                                    aria-label="Název vlastního typu"
                                    className="bg-gray-900 border border-gray-800 focus:border-cyan-500/50 rounded-lg px-3 py-2 text-sm outline-none placeholder-gray-600"
                                />
                            ) : (
                                <input
                                    type="text"
                                    value={value}
                                    onChange={(e) => setValue(e.target.value)}
                                    placeholder={type === 'url' ? 'https://example.com' : type === 'secret' ? 'Hodnota klíče' : 'Hodnota'}
                                    aria-label="Hodnota položky"
                                    className="bg-gray-900 border border-gray-800 focus:border-cyan-500/50 rounded-lg px-3 py-2 text-sm outline-none placeholder-gray-600"
                                />
                            )}
                        </div>
                        {type === 'custom' && (
                            <input
                                type="text"
                                value={value}
                                onChange={(e) => setValue(e.target.value)}
                                placeholder="Hodnota"
                                aria-label="Hodnota položky"
                                className="w-full bg-gray-900 border border-gray-800 focus:border-cyan-500/50 rounded-lg px-3 py-2 text-sm outline-none placeholder-gray-600"
                            />
                        )}
                        {formError && <p className="text-xs text-red-400" role="alert">{formError}</p>}
                        <button type="submit" className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-bold rounded-lg transition-colors">
                            Přidat údaj
                        </button>
                    </form>
                </section>

                <section>
                    <h2 className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-4">Poznámky a texty projektu</h2>
                    {projectNotes.length === 0 ? (
                        <p className="text-xs text-gray-600 italic">Tento projekt zatím nemá žádné poznámky ani texty písní.</p>
                    ) : (
                        <div className="space-y-2">
                            {projectNotes.map(note => (
                                <div
                                    key={note.id}
                                    onClick={() => onOpenNote(note.id)}
                                    className="p-3 rounded-xl bg-gray-900/60 border border-gray-800 cursor-pointer hover:border-cyan-500/40 transition-colors"
                                >
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-bold text-gray-300 truncate">{note.title || 'Bez názvu'}</span>
                                        {note.type === 'lyric' && (
                                            <span className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400 text-[9px] font-bold uppercase tracking-wider">Text skladby</span>
                                        )}
                                    </div>
                                    <p className="text-xs text-gray-500 truncate mt-1">{note.content?.substring(0, 120) || ''}</p>
                                    <span className="text-[10px] text-gray-600">{formatDate(note.updatedAt)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <section className="mb-10">
                    <h2 className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-4">Záloha a obnova</h2>
                    <p className="text-xs text-gray-600 mb-4">
                        Záloha obsahuje projekty, údaje, poznámky, texty písní, chat i trezor. Tajné údaje zůstávají šifrované – po obnově je trezor zamčený a otevřete jej jen hlavním heslem.
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            onClick={handleExport}
                            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-bold rounded-lg transition-colors"
                        >
                            Exportovat zálohu
                        </button>
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-bold rounded-lg transition-colors"
                        >
                            Importovat zálohu
                        </button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="application/json,.json"
                            onChange={handleImportFile}
                            className="hidden"
                            aria-label="Soubor zálohy"
                        />
                    </div>
                </section>

                <section className="bg-gray-800/40 rounded-xl p-6 border border-gray-700/50">
                    <h2 className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mb-4">AI asistent (volitelné)</h2>
                    <p className="text-xs text-gray-500 mb-4">Aplikace plně funguje bez AI. Groq je externí služba a aktivuje se jen explicitně.</p>
                    <p className="text-xs text-amber-400/80 mb-4">{GROQ_LIMITS_NOTE}</p>
                    <div className="flex items-center gap-3 mb-4">
                        <select
                            value={ai.provider}
                            onChange={(e) => {
                                if (e.target.value === 'groq') ai.enableGroq(groqModelInput || undefined);
                                else ai.disableAi();
                            }}
                            aria-label="AI poskytovatel"
                            className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200"
                        >
                            <option value="none">Bez AI</option>
                            <option value="groq">Groq (externí)</option>
                        </select>
                        {ai.provider === 'groq' && (
                            <input
                                value={groqModelInput || ai.model}
                                onChange={(e) => setGroqModelInput(e.target.value)}
                                onBlur={() => { if (groqModelInput.trim()) ai.enableGroq(groqModelInput); }}
                                placeholder="Model (např. llama-3.3-70b-versatile)"
                                aria-label="Groq model"
                                className="flex-1 bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200"
                            />
                        )}
                    </div>
                    {ai.provider === 'groq' && (
                        <div className="space-y-2">
                            <input
                                type="password"
                                value={groqKeyInput}
                                onChange={(e) => setGroqKeyInput(e.target.value)}
                                placeholder={ai.hasGroqKey ? 'Klíč je nastaven (uložen skrytě)' : 'Vlož Groq API klíč'}
                                aria-label="Groq API klíč"
                                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200"
                            />
                            <p className="text-[11px] text-gray-500">
                                {vault.isUnlocked
                                    ? 'Klíč se uloží zašifrovaně v trezoru.'
                                    : 'Trezor je zamčený – klíč zůstane jen v paměti do obnovení stránky. Nastav trezor výše pro trvalé šifrované uložení.'}
                            </p>
                            <div className="flex gap-2">
                                <button
                                    onClick={async () => { await ai.saveGroqKey(groqKeyInput); setGroqKeyInput(''); showFeedback('Klíč uložen', true); }}
                                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-sm font-bold rounded-lg transition-colors"
                                >
                                    Uložit klíč
                                </button>
                                {ai.hasGroqKey && (
                                    <button
                                        onClick={() => { ai.clearGroqKey(); showFeedback('Klíč odstraněn', true); }}
                                        className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-sm font-bold rounded-lg transition-colors"
                                    >
                                        Odstranit klíč
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
};
