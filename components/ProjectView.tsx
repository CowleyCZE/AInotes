import React, { useState } from 'react';
import { Note, Project, ProjectEntry, ProjectEntryType } from '../types';
import { copyText, openExternalUrl } from '../services/entryActions';
import { NewEntryInput, validateEntryInput } from '../hooks/useProjects';
import { formatDate } from '../services/utils';

interface ProjectViewProps {
    project: Project;
    projectNotes: Note[];
    onAddEntry: (projectId: string, input: NewEntryInput) => string | null;
    onUpdateEntry: (projectId: string, entryId: string, patch: Partial<Pick<ProjectEntry, 'label' | 'value'>>) => void;
    onRemoveEntry: (projectId: string, entryId: string) => void;
    onOpenNote: (noteId: string) => void;
    onRenameProject: (projectId: string, name: string) => void;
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
    project, projectNotes, onAddEntry, onUpdateEntry, onRemoveEntry, onOpenNote, onRenameProject
}) => {
    const [label, setLabel] = useState('');
    const [type, setType] = useState<ProjectEntryType>('text');
    const [customTypeName, setCustomTypeName] = useState('');
    const [value, setValue] = useState('');
    const [formError, setFormError] = useState<string | null>(null);
    const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
    const [feedback, setFeedback] = useState<{ message: string; ok: boolean } | null>(null);

    const showFeedback = (message: string, ok: boolean) => {
        setFeedback({ message, ok });
        window.setTimeout(() => setFeedback(null), 2500);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const input: NewEntryInput = { label, type, value, customTypeName };
        const error = validateEntryInput(input);
        if (error) {
            setFormError(error);
            return;
        }
        const addError = onAddEntry(project.id, input);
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
        const ok = await copyText(entry.value);
        showFeedback(ok ? `Zkopírováno: ${entry.label}` : 'Kopírování se nepodařilo', ok);
    };

    const handleOpen = (entry: ProjectEntry) => {
        if (!openExternalUrl(entry.value)) {
            showFeedback('Adresu nelze bezpečně otevřít', false);
        }
    };

    const handleEditEntry = (entry: ProjectEntry) => {
        const newValue = window.prompt(`Nová hodnota pro "${entry.label}"`, entry.type === 'secret' && !revealedIds[entry.id] ? '' : entry.value);
        if (newValue === null || !newValue.trim()) return;
        onUpdateEntry(project.id, entry.id, { value: newValue });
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
                    {project.entries.length === 0 ? (
                        <p className="text-xs text-gray-600 italic mb-4">Zatím žádné údaje. Přidejte je pomocí formuláře níže.</p>
                    ) : (
                        <div className="space-y-2">
                            {project.entries.map(entry => {
                                const isSecret = entry.type === 'secret';
                                const revealed = !!revealedIds[entry.id];
                                return (
                                    <div key={entry.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-900/60 border border-gray-800">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-sm font-bold text-gray-300 truncate">{entry.label}</span>
                                                {entryTypeBadge(entry)}
                                            </div>
                                            <div className="font-mono text-xs text-gray-400 truncate">
                                                {isSecret && !revealed ? '••••••••••••' : entry.value}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            {isSecret && (
                                                <button
                                                    onClick={() => setRevealedIds(prev => ({ ...prev, [entry.id]: !prev[entry.id] }))}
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
            </div>
        </div>
    );
};
