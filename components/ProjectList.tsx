import React, { useState } from 'react';
import { Project } from '../types';
import { PlusIcon, XIcon } from './Icons';

interface ProjectListProps {
    projects: Project[];
    activeProjectId: string;
    onSelect: (projectId: string) => void;
    onCreate: (name: string) => void;
    onRename: (projectId: string, name: string) => void;
    onDelete: (projectId: string) => void;
}

export const ProjectList: React.FC<ProjectListProps> = ({
    projects, activeProjectId, onSelect, onCreate, onRename, onDelete
}) => {
    const [newName, setNewName] = useState('');

    const handleCreate = () => {
        if (!newName.trim()) return;
        onCreate(newName);
        setNewName('');
    };

    return (
        <div className="flex flex-col h-full">
            <div className="flex gap-2 mb-4">
                <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); }}
                    placeholder="Název nového projektu"
                    aria-label="Název nového projektu"
                    className="flex-1 min-w-0 bg-gray-900 border border-gray-800 focus:border-cyan-500/50 rounded-lg px-3 py-2 text-sm outline-none placeholder-gray-600"
                />
                <button
                    onClick={handleCreate}
                    className="p-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg transition-colors"
                    title="Vytvořit projekt"
                >
                    <PlusIcon className="h-4 w-4" />
                </button>
            </div>

            <nav className="flex-grow overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                {projects.map(project => (
                    <div
                        key={project.id}
                        onClick={() => onSelect(project.id)}
                        className={`group flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${project.id === activeProjectId ? 'bg-cyan-500/10 border border-cyan-500/40' : 'bg-gray-800/40 border border-transparent hover:bg-gray-800'}`}
                    >
                        <div className="min-w-0">
                            <span className={`block text-sm truncate ${project.id === activeProjectId ? 'text-cyan-400 font-bold' : 'text-gray-300'}`}>
                                {project.name}
                            </span>
                            <span className="block text-[10px] text-gray-600">
                                {project.entries.length} {project.entries.length === 1 ? 'položka' : 'položek'}
                            </span>
                        </div>
                        <div className="flex items-center gap-1 ml-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    const name = window.prompt('Nový název projektu', project.name);
                                    if (name !== null) onRename(project.id, name);
                                }}
                                className="p-1 text-gray-500 hover:text-cyan-400"
                                title="Přejmenovat projekt"
                            >
                                ✎
                            </button>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (projects.length <= 1) {
                                        window.alert('Musí zůstat alespoň jeden projekt.');
                                        return;
                                    }
                                    const confirmed = window.confirm(`Smazat projekt "${project.name}"? Odstraní se jeho položky; poznámky a texty zůstanou uloženy.`);
                                    if (confirmed) onDelete(project.id);
                                }}
                                className="p-1 text-gray-500 hover:text-red-400"
                                title="Smazat projekt"
                            >
                                <XIcon className="h-3 w-3" />
                            </button>
                        </div>
                    </div>
                ))}
            </nav>
        </div>
    );
};
