import React, { useMemo, useState } from 'react';
import { Note, Project } from '../types';
import { searchAll, SEARCH_KIND_LABELS, SearchTypeFilter, SearchResult } from '../services/globalSearch';

interface GlobalSearchPanelProps {
    projects: Project[];
    notes: Note[];
    lastProjectName: string | null;
    onOpenProject: (projectId: string) => void;
    onOpenNote: (noteId: string) => void;
    onReturnToLastProject?: () => void;
}

const TYPE_FILTER_OPTIONS: { value: SearchTypeFilter; label: string }[] = [
    { value: 'all', label: 'Vše' },
    { value: 'project', label: 'Projekty' },
    { value: 'note', label: 'Poznámky' },
    { value: 'entry', label: 'Položky' }
];

export const GlobalSearchPanel: React.FC<GlobalSearchPanelProps> = ({
    projects, notes, lastProjectName, onOpenProject, onOpenNote, onReturnToLastProject
}) => {
    const [query, setQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<SearchTypeFilter>('all');

    const results = useMemo(
        () => searchAll(query, projects, notes, typeFilter),
        [query, projects, notes, typeFilter]
    );

    const openResult = (result: SearchResult) => {
        if (result.kind === 'note') onOpenNote(result.id);
        else onOpenProject(result.projectId);
    };

    return (
        <div className="mb-6" data-testid="global-search">
            <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Hledat napříč projekty…"
                aria-label="Hledat napříč projekty"
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 placeholder-gray-600"
            />
            <div className="flex gap-2 mt-2">
                <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as SearchTypeFilter)}
                    aria-label="Filtr typu výsledků"
                    className="flex-1 bg-gray-900 border border-gray-700 rounded-lg px-2 py-1.5 text-xs text-gray-300"
                >
                    {TYPE_FILTER_OPTIONS.map(option => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                </select>
                {onReturnToLastProject && lastProjectName && (
                    <button
                        onClick={onReturnToLastProject}
                        className="px-2 py-1.5 text-xs font-bold rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 transition-colors"
                        title="Zpět na poslední otevřený projekt"
                    >
                        Zpět: {lastProjectName}
                    </button>
                )}
            </div>
            {query.trim() && (
                <div className="mt-2 space-y-1">
                    {results.length === 0 && (
                        <p className="text-xs text-gray-600 text-center py-2">Nic nenalezeno.</p>
                    )}
                    {results.map(result => (
                        <button
                            key={`${result.kind}-${result.id}`}
                            onClick={() => openResult(result)}
                            className="w-full text-left p-2 rounded-lg bg-gray-800/50 hover:bg-gray-800 transition-colors"
                        >
                            <div className="flex items-center gap-2">
                                <span className="text-[9px] uppercase font-bold text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 rounded px-1.5 py-0.5">
                                    {SEARCH_KIND_LABELS[result.kind]}
                                </span>
                                <span className="text-xs font-bold text-gray-200 truncate">{result.title}</span>
                            </div>
                            {result.kind === 'note' && result.detail && (
                                <p className="text-[10px] text-gray-500 truncate mt-0.5">{result.detail}</p>
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default GlobalSearchPanel;
