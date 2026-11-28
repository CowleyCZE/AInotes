import React, { useMemo, useEffect, useState, useRef } from 'react';
import { AIAction } from './types';
import { useNotes } from './hooks/useNotes';
import { useChat } from './hooks/useChat';
import { useMusicStudio } from './hooks/useMusicStudio';
import { useProjects } from './hooks/useProjects';
import { useVault } from './hooks/useVault';
import { useAI } from './hooks/useAI';
import { useUI } from './hooks/useUI';
import {
    chatCompletion, quickActionMessages, reorganizeMessages, appendMessages, scanLyricsMessages
} from './services/groqService';
import { ChatView } from './components/ChatView';
import { SongwriterStudio } from './components/SongwriterStudio';
import { NoteView } from './components/NoteView';
import { CategoryTree } from './components/CategoryTree';
import { ProjectList } from './components/ProjectList';
import { ProjectView } from './components/ProjectView';
import { GlobalSearchPanel } from './components/GlobalSearchPanel';
import Fuse from 'fuse.js';
import { 
    PlusIcon, MusicIcon, BrainIcon, XIcon 
} from './components/Icons';

export default function App() {
    const notesHook = useNotes();
    const vaultHook = useVault();
    const aiHook = useAI(vaultHook);
    const chatHook = useChat({
        getGroqConfig: () => aiHook.isAiEnabled ? { apiKey: aiHook.groqKey, model: aiHook.model } : null,
        onBeforeExternalSend: () => aiHook.confirmExternalSend()
    });
    const projectsHook = useProjects(vaultHook);
    const musicHook = useMusicStudio(projectsHook.activeProjectId);
    const uiHook = useUI();
    const contentAreaRef = useRef<HTMLDivElement>(null);
    const [lastProjectId, setLastProjectId] = useState<string | null>(null);

    const handleSelectProject = (projectId: string) => {
        if (projectId !== projectsHook.activeProjectId) {
            setLastProjectId(projectsHook.activeProjectId);
        }
        projectsHook.selectProject(projectId);
    };

    const lastProject = useMemo(
        () => projectsHook.projects.find(p => p.id === lastProjectId) ?? null,
        [projectsHook.projects, lastProjectId]
    );
    const [isAIActionLoading, setIsAIActionLoading] = useState(false);
    const [isLoadingAI, setIsLoadingAI] = useState(false);
    const [isAppendingAI, setIsAppendingAI] = useState(false);
    const [textToAppend, setTextToAppend] = useState('');

    const runGroqAction = async <T,>(action: () => Promise<T>): Promise<T | null> => {
        if (!aiHook.isAiEnabled) return null;
        if (!aiHook.confirmExternalSend()) return null;
        try {
            return await action();
        } catch (error) {
            alert(error instanceof Error ? error.message : 'AI akce selhala.');
            return null;
        }
    };

    const parseJsonAnswer = (response: string) =>
        JSON.parse(response.replace(/```json/g, '').replace(/```/g, '').trim());

    const handleAIQuickAction = async (action: AIAction, selectedText?: string) => {
        const text = (selectedText ?? '').trim();
        if (!text || isAIActionLoading) return;
        setIsAIActionLoading(true);
        const result = await runGroqAction(() =>
            chatCompletion(quickActionMessages(action, text), aiHook.groqKey, aiHook.model)
        );
        setIsAIActionLoading(false);
        if (result && notesHook.selectedNote) {
            notesHook.setEditingContent(notesHook.editingContent.replace(text, result.trim()));
        }
    };

    const handleAIProcess = async () => {
        if (!notesHook.selectedNote || isLoadingAI) return;
        setIsLoadingAI(true);
        const categoryNames = notesHook.categories.map(c => c.name).join(', ');
        const result = await runGroqAction(async () =>
            parseJsonAnswer(await chatCompletion(reorganizeMessages(notesHook.editingContent, categoryNames), aiHook.groqKey, aiHook.model))
        );
        setIsLoadingAI(false);
        if (result) {
            if (typeof result.title === 'string') notesHook.setEditingTitle(result.title);
            if (typeof result.formattedContent === 'string') notesHook.setEditingContent(result.formattedContent);
            if (Array.isArray(result.tags)) notesHook.setEditingTags((prev: string[]) => Array.from(new Set([...prev, ...result.tags])));
        }
    };

    const handleAIAppend = async () => {
        if (isAppendingAI || !textToAppend.trim()) return;
        setIsAppendingAI(true);
        const result = await runGroqAction(async () =>
            parseJsonAnswer(await chatCompletion(appendMessages(textToAppend, notesHook.editingContent), aiHook.groqKey, aiHook.model))
        );
        setIsAppendingAI(false);
        if (result && typeof result.appendedContent === 'string') {
            notesHook.setEditingContent(`${notesHook.editingContent}\n\n${result.appendedContent}`);
            setTextToAppend('');
        }
    };

    const handleDeepScan = (content: string): Promise<string> =>
        runGroqAction(() => chatCompletion(scanLyricsMessages(content), aiHook.groqKey, aiHook.model))
            .then(result => result ?? '');

    const allTags = useMemo(() => {
        if (!Array.isArray(notesHook.notes)) return [];
        const tagSet = new Set<string>();
        notesHook.notes.forEach(note => {
            if (note && Array.isArray(note.tags)) {
                note.tags.forEach(tag => tagSet.add(tag));
            }
        });
        return Array.from(tagSet);
    }, [notesHook.notes]);

    const lyricNotes = useMemo(() => {
        const activeProjectId = projectsHook.activeProject?.id;
        return notesHook.notes.filter(n => {
            if (n.type !== 'lyric') return false;
            if (activeProjectId && n.projectId && n.projectId !== activeProjectId) return false;
            return true;
        });
    }, [notesHook.notes, projectsHook.activeProject]);

    useEffect(() => {
        musicHook.pruneNotes(notesHook.notes.map(n => n.id));
    }, [notesHook.notes]);

    const projectNotes = useMemo(() => {
        if (!projectsHook.activeProject) return [];
        return notesHook.notes.filter(n => n && n.projectId === projectsHook.activeProject!.id);
    }, [notesHook.notes, projectsHook.activeProject]);

    const filteredNotes = useMemo(() => {
        if (!Array.isArray(notesHook.notes)) return [];
        const isMusic = uiHook.activeSection === 'music';
        const activeProjectId = projectsHook.activeProject?.id;
        const relevantNotes = notesHook.notes.filter(n => {
            if (!n) return false;
            if (isMusic ? n.type !== 'lyric' : n.type === 'lyric') return false;
            if (activeProjectId && n.projectId && n.projectId !== activeProjectId) return false;
            return true;
        });
        let filtered = [...relevantNotes].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        
        if (notesHook.searchTerm.trim()) {
            const fuse = new Fuse(filtered, {
                keys: ['title', 'content', 'tags'],
                threshold: 0.35,
                distance: 100,
                ignoreLocation: true
            });
            filtered = fuse.search(notesHook.searchTerm).map(result => result.item);
        } else if (!isMusic) {
            if (notesHook.selectedTag) {
                filtered = filtered.filter(note => note.tags?.includes(notesHook.selectedTag!));
            } else if (notesHook.selectedCategoryId !== 'all') {
                filtered = filtered.filter(note => note.categoryId === notesHook.selectedCategoryId);
            }
        }
        return filtered;
    }, [notesHook.notes, notesHook.selectedCategoryId, notesHook.searchTerm, notesHook.selectedTag, uiHook.activeSection, projectsHook.activeProject]);

    if (!notesHook.isDataLoaded) {
        return (
            <div className="flex h-screen items-center justify-center bg-gray-950 text-gray-500">
                <div className="w-16 h-16 border-4 border-t-purple-500 border-gray-800 rounded-full animate-spin"></div>
            </div>
        );
    }

    return (
        <div className="flex h-screen font-sans bg-gray-950 text-gray-200 overflow-hidden select-none">
            {/* Sidebar - Hidden on small screens, shown on desktop */}
            <aside className={`w-64 bg-gray-900/80 flex flex-col p-4 border-r border-gray-800 ${uiHook.isFocusMode ? 'hidden' : 'hidden lg:flex'}`}>
                <div className="flex items-center gap-2 mb-8">
                    <div className="bg-gradient-to-br from-purple-500 to-blue-600 p-2 rounded-lg">
                        <MusicIcon className="h-6 w-6 text-white" />
                    </div>
                    <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">Studio Notes</h1>
                </div>

                <div className="flex mb-6 bg-gray-800/50 p-1 rounded-xl border border-gray-700">
                    <button 
                        onClick={() => uiHook.setActiveSection('projects')} 
                        className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${uiHook.activeSection === 'projects' ? 'bg-gray-700 text-cyan-400 shadow-lg' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                        Projekty
                    </button>
                    <button 
                        onClick={() => uiHook.setActiveSection('notes')} 
                        className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${uiHook.activeSection === 'notes' ? 'bg-gray-700 text-cyan-400 shadow-lg' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                        Poznámky
                    </button>
                    <button 
                        onClick={() => uiHook.setActiveSection('music')} 
                        className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${uiHook.activeSection === 'music' ? 'bg-purple-600/20 text-purple-400 shadow-lg' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                        Studio
                    </button>
                </div>

                {uiHook.activeSection === 'projects' ? (
                    <>
                        <GlobalSearchPanel
                            projects={projectsHook.projects}
                            notes={notesHook.notes}
                            lastProjectName={lastProject && lastProject.id !== projectsHook.activeProjectId ? lastProject.name : null}
                            onOpenProject={handleSelectProject}
                            onOpenNote={(noteId) => {
                                uiHook.setActiveSection('notes');
                                notesHook.setSelectedNoteId(noteId);
                            }}
                            onReturnToLastProject={() => { if (lastProject) handleSelectProject(lastProject.id); }}
                        />
                        <ProjectList
                            projects={projectsHook.projects}
                            activeProjectId={projectsHook.activeProjectId}
                            onSelect={handleSelectProject}
                            onCreate={(name) => projectsHook.createProject(name)}
                            onRename={projectsHook.renameProject}
                            onDelete={projectsHook.deleteProject}
                        />
                    </>
                ) : uiHook.activeSection === 'notes' ? (
                    <>
                        <div className="flex flex-col gap-2 mb-6">
                            <button onClick={() => notesHook.createNewNote(notesHook.selectedCategoryId === "all" ? notesHook.categories[0]?.id || "default" : notesHook.selectedCategoryId, 'text', projectsHook.activeProjectId || undefined)} className="flex items-center justify-center w-full bg-cyan-600 hover:bg-cyan-500 text-white font-bold py-3 rounded-xl shadow-lg shadow-cyan-600/20 transition-all hover:scale-[1.02]">
                                <PlusIcon className="h-5 w-5 mr-2" /> Nová Poznámka
                            </button>
                        </div>
                        <nav className="flex-grow overflow-y-auto space-y-1 pr-2 custom-scrollbar">
                            <div 
                                onClick={() => notesHook.setSelectedCategoryId('all')} 
                                className={`py-1.5 px-3 mb-2 rounded-lg cursor-pointer transition-colors ${notesHook.selectedCategoryId === 'all' ? 'bg-cyan-500/10 text-cyan-400 font-medium' : 'text-gray-400 hover:bg-gray-800'}`}
                            >
                                <span className="text-xs">Všechny poznámky</span>
                            </div>
                            
                            <div className="text-[10px] font-black text-gray-600 uppercase tracking-widest mb-2 px-3">Kategorie</div>
                            <CategoryTree 
                                categories={notesHook.categories}
                                selectedId={notesHook.selectedCategoryId}
                                onSelect={notesHook.setSelectedCategoryId}
                            />

                            <div className="pt-6 flex flex-wrap gap-2">
                                {allTags.map(tag => (
                                    <button key={tag} onClick={() => notesHook.setSelectedTag(tag)} className={`px-2.5 py-1 text-[10px] uppercase tracking-wider font-bold rounded-md transition-all ${notesHook.selectedTag === tag ? 'bg-cyan-500 text-white' : 'bg-gray-800 text-gray-500 hover:text-gray-300'}`}>{tag}</button>
                                ))}
                            </div>
                        </nav>
                    </>
                ) : (
                    <div className="flex-grow flex flex-col p-4 overflow-y-auto custom-scrollbar">
                        <button
                            onClick={() => notesHook.createNewNote(notesHook.selectedCategoryId === "all" ? "lyrics" : notesHook.selectedCategoryId, 'lyric', projectsHook.activeProjectId || undefined)}
                            className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 rounded-xl shadow-lg shadow-purple-600/20 transition-all hover:scale-[1.02] mb-4 flex items-center justify-center gap-2"
                        >
                            <PlusIcon className="h-5 w-5" /> Nový text skladby
                        </button>

                        <div className="text-[10px] font-black text-gray-600 uppercase tracking-widest mb-2 px-1">Moje texty</div>
                        
                        {lyricNotes.length === 0 ? (
                            <p className="text-xs text-gray-600 text-center py-4">Zatím nemáte žádné texty.</p>
                        ) : (
                            <div className="space-y-1">
                                {lyricNotes.map(note => (
                                    <div
                                        key={note.id}
                                        className={`group flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${musicHook.selectedSongwriterNotes.includes(note.id) ? 'bg-purple-600/20 border border-purple-500' : 'bg-gray-800/50 hover:bg-gray-800'}`}
                                    >
                                        <div
                                            onClick={() => notesHook.setSelectedNoteId(note.id)}
                                            className="flex-1 min-w-0"
                                        >
                                            <h4 className="text-xs font-bold text-gray-300 truncate">{note.title || 'Bez názvu'}</h4>
                                            <p className="text-[10px] text-gray-500 truncate">{note.content?.substring(0, 30) ?? ''}...</p>
                                        </div>
                                        <div className="flex items-center gap-1 ml-2">
                                            {musicHook.selectedSongwriterNotes.includes(note.id) ? (
                                                <button
                                                    onClick={() => musicHook.removeNoteFromStudio(note.id)}
                                                    className="p-1 text-purple-400 hover:text-purple-300"
                                                    title="Odebrat ze studia"
                                                >
                                                    <XIcon className="h-3 w-3" />
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={() => musicHook.addNoteToStudio(note.id)}
                                                    className="p-1 text-gray-500 hover:text-purple-400"
                                                    title="Přidat do studia"
                                                >
                                                    <PlusIcon className="h-3 w-3" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {musicHook.selectedSongwriterNotes.length > 0 && (
                            <button
                                onClick={() => musicHook.setIsSongwriterMode(true)}
                                className="mt-4 w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-bold py-2 rounded-xl shadow-lg transition-all hover:scale-[1.02] flex items-center justify-center gap-2"
                            >
                                <MusicIcon className="h-4 w-4" /> Otevřít studio ({musicHook.selectedSongwriterNotes.length})
                            </button>
                        )}
                    </div>
                )}
            </aside>

            {/* Note List */}
            <section className={`w-80 border-r border-gray-800 flex flex-col bg-gray-950/50 ${notesHook.selectedNoteId && 'hidden lg:flex'} ${uiHook.isFocusMode ? 'hidden' : ''}`}>
                <div className="p-4 border-b border-gray-800">
                    <div className="relative group">
                        <input 
                            type="text" 
                            placeholder="Rychlé hledání..." 
                            value={notesHook.searchTerm}
                            onChange={(e) => notesHook.setSearchTerm(e.target.value)}
                            className="w-full bg-gray-900 border border-gray-800 group-hover:border-gray-700 focus:border-cyan-500/50 rounded-xl py-2.5 pl-4 pr-10 text-sm outline-none transition-all placeholder-gray-600"
                        />
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600">
                            {notesHook.searchTerm ? (
                                <button onClick={() => notesHook.setSearchTerm('')}><XIcon className="h-4 w-4 hover:text-gray-400" /></button>
                            ) : (
                                <BrainIcon className="h-4 w-4" />
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {filteredNotes.map(note => (
                        <div 
                            key={note.id} 
                            onClick={() => notesHook.setSelectedNoteId(note.id)}
                            className={`p-4 cursor-pointer border-b border-gray-900 transition-all ${notesHook.selectedNoteId === note.id ? 'bg-cyan-500/5 border-l-2 border-l-cyan-500' : 'hover:bg-gray-900/50'}`}
                        >
                            <h3 className={`text-sm font-bold mb-1 truncate ${notesHook.selectedNoteId === note.id ? 'text-cyan-400' : 'text-gray-300'}`}>{note.title || 'Bez názvu'}</h3>
                            <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">{note.content}</p>
                            <div className="mt-3 flex items-center justify-between">
                                <span className="text-[10px] text-gray-600">{new Date(note.updatedAt).toLocaleDateString()}</span>
                                {note.tags && note.tags.length > 0 && (
                                    <div className="flex gap-1">
                                        {note.tags.slice(0, 2).map(tag => (
                                            <span key={tag} className="px-1.5 py-0.5 bg-gray-800 text-gray-500 rounded text-[9px]">#{tag}</span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                    {filteredNotes.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-64 text-gray-600 text-center p-6">
                            <BrainIcon className="h-12 w-12 mb-4 opacity-20" />
                            <p className="text-xs italic">Žádné poznámky neodpovídají hledání.</p>
                        </div>
                    )}
                </div>
            </section>

            {/* Main Editor */}
            <main className="flex-1 flex flex-col bg-gray-950 relative">
                {chatHook.isChatMode ? (
                    <ChatView 
                        chatMessages={chatHook.chatMessages} chatInput={chatHook.chatInput} setChatInput={chatHook.setChatInput}
                        isChatLoading={chatHook.isChatLoading} onSendMessage={(e) => chatHook.handleSendChatMessage(notesHook.notes, e)}
                        onToggleChat={() => chatHook.setIsChatMode(false)} onInternalLinkClick={notesHook.setSelectedNoteId}
                        notesCount={notesHook.notes.length}
                    />
                ) : musicHook.isSongwriterMode ? (
                    <SongwriterStudio 
                        selectedSongwriterNotes={musicHook.selectedSongwriterNotes}
                        notes={notesHook.notes}
                        syncScrollEnabled={musicHook.syncScrollEnabled}
                        setSyncScrollEnabled={musicHook.setSyncScrollEnabled}
                        syncScrollMode={musicHook.syncScrollMode}
                        setSyncScrollMode={musicHook.setSyncScrollMode}
                        onClose={() => musicHook.setIsSongwriterMode(false)}
                        activeScrollIndex={musicHook.activeScrollIndex}
                        handleSyncScroll={musicHook.handleSyncScroll}
                        scrollSyncRefs={musicHook.scrollSyncRefs}
                        removeNoteFromStudio={musicHook.removeNoteFromStudio}
                    />
                ) : uiHook.activeSection === 'projects' && projectsHook.activeProject ? (
                    <ProjectView
                        project={projectsHook.activeProject}
                        projectNotes={projectNotes}
                        onAddEntry={projectsHook.addEntry}
                        onUpdateEntry={(projectId, entryId, patch) => projectsHook.updateEntry(projectId, entryId, patch)}
                        onRemoveEntry={projectsHook.removeEntry}
                        vault={vaultHook}
                        ai={aiHook}
                        onVaultUnlocked={() => { projectsHook.migrateSecretsToVault(); }}
                        onOpenNote={(noteId) => {
                            uiHook.setActiveSection('notes');
                            notesHook.setSelectedNoteId(noteId);
                        }}
                        onRenameProject={projectsHook.renameProject}
                    />
                ) : notesHook.selectedNote ? (
                    <NoteView
                        selectedNote={notesHook.selectedNote} isEditing={notesHook.isEditing}
                        editingTitle={notesHook.editingTitle} setEditingTitle={notesHook.setEditingTitle}
                        editingContent={notesHook.editingContent} setEditingContent={notesHook.setEditingContent}
                        editingTags={notesHook.editingTags} removeEditingTag={(tag) => notesHook.setEditingTags(prev => prev.filter(t => t !== tag))}
                        tagInput={notesHook.tagInput} handleTagInputChange={notesHook.handleTagInputChange} handleTagInputKeyDown={notesHook.handleTagInputKeyDown}
                        setIsEditing={notesHook.setIsEditing} handleCancelEditing={() => {
                            if (notesHook.selectedNote) {
                                notesHook.setEditingContent(notesHook.selectedNote.content);
                                notesHook.setEditingTitle(notesHook.selectedNote.title);
                                notesHook.setEditingTags(notesHook.selectedNote.tags || []);
                            }
                            notesHook.setIsEditing(false);
                        }}
                        handleSaveNote={notesHook.handleSaveNote}
                        handleDeleteNote={(noteId: string) => {
                            // Nejprve odstranit ze studia pokud je tam poznámka
                            if (musicHook.selectedSongwriterNotes.includes(noteId)) {
                                musicHook.removeNoteFromStudio(noteId);
                            }
                            // Pak smazat poznámku
                            notesHook.handleDeleteNote(noteId);
                        }}
                        setIsFocusMode={uiHook.setIsFocusMode}
                        autoTitle={notesHook.handleAutoTitle}
                        handleUndo={() => notesHook.restoreVersion(0)}
                        handleFindConnections={notesHook.handleFindConnections}
                        isLinkingLoading={notesHook.isLinkingLoading}
                        toggleChatMode={() => chatHook.setIsChatMode(true)} saveStatus={notesHook.saveStatus}
                        error={null}
                        contentAreaRef={contentAreaRef} handleMouseUp={() => {}}
                        toolbarPosition={uiHook.toolbarPosition} handleCopyText={async () => {}}
                        handleAIAction={handleAIQuickAction} isAIActionLoading={isAIActionLoading}
                        handleAIProcess={handleAIProcess} isLoadingAI={isLoadingAI}
                        aiEnabled={aiHook.isAiEnabled}
                        onDeepScan={handleDeepScan}
                        textToAppend={textToAppend} setTextToAppend={setTextToAppend} handleAIAppend={handleAIAppend}
                        isAppendingAI={isAppendingAI} categories={notesHook.categories}
                        projects={projectsHook.projects}
                        onAssignProject={(projectId) => notesHook.assignNoteToProject(notesHook.selectedNote!.id, projectId)}
                        onInternalLinkClick={notesHook.setSelectedNoteId}
                        onClose={() => notesHook.setSelectedNoteId(null)}
                    />
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-purple-900/10 via-transparent to-transparent">
                        <div className="w-20 h-20 bg-gray-900 border border-gray-800 rounded-3xl flex items-center justify-center mb-8 shadow-2xl animate-pulse">
                            <BrainIcon className="h-10 w-10 text-cyan-500" />
                        </div>
                        <h2 className="text-2xl font-bold text-white mb-4">Vítejte v chytrém zápisníku</h2>
                        <p className="text-gray-500 max-w-md leading-relaxed">Vyberte poznámku ze seznamu nebo vytvořte novou v levém panelu</p>
                    </div>
                )}
            </main>
        </div>
    );
}
