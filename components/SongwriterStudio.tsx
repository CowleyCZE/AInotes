import React from 'react';
import { Note } from '../types';
import { MusicIcon, XIcon, ClockIcon } from './Icons';
import { SimpleMarkdownRenderer, SongwriterSourceToolbar } from './SimpleMarkdownRenderer';
import { formatDate } from '../services/utils';

interface SongwriterStudioProps {
    selectedSongwriterNotes: string[];
    notes: Note[];
    syncScrollEnabled: boolean;
    setSyncScrollEnabled: (val: boolean) => void;
    syncScrollMode: 'percentage' | 'paragraph' | 'line';
    setSyncScrollMode: (val: 'percentage' | 'paragraph' | 'line') => void;
    onClose: () => void;
    activeScrollIndex: number | null;
    handleSyncScroll: (e: React.UIEvent<HTMLDivElement>, noteIndex: number) => void;
    scrollSyncRefs: React.MutableRefObject<{[key: string]: HTMLDivElement | null}>;
    removeNoteFromStudio: (noteId: string) => void;
}

const songwriterColors = ['bg-purple-900/40 border-purple-500', 'bg-teal-900/40 border-teal-500', 'bg-green-900/40 border-green-500', 'bg-orange-900/40 border-orange-500'];

export const SongwriterStudio: React.FC<SongwriterStudioProps> = ({
    selectedSongwriterNotes,
    notes,
    syncScrollEnabled,
    setSyncScrollEnabled,
    syncScrollMode,
    setSyncScrollMode,
    onClose,
    activeScrollIndex,
    handleSyncScroll,
    scrollSyncRefs,
    removeNoteFromStudio
}) => {
    const isGridMode = selectedSongwriterNotes.length > 2;

    return (
        <div className="flex flex-col h-full bg-gray-950 overflow-hidden">
            <header className="h-auto min-h-[56px] bg-gray-900 border-b border-gray-800 flex items-center justify-between px-4 py-2 flex-wrap gap-2">
                <div className="flex items-center text-gray-200 font-bold">
                    <MusicIcon className="mr-2 text-purple-500" /> Studio – texty vedle sebe
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex items-center gap-2 bg-gray-800 rounded-lg px-3 py-1.5">
                        <span className="text-xs text-gray-400">Sync:</span>
                        <button
                            onClick={() => setSyncScrollEnabled(!syncScrollEnabled)}
                            className={`text-xs px-2 py-0.5 rounded transition ${syncScrollEnabled ? 'bg-purple-600 text-white' : 'bg-gray-700 text-gray-400'}`}
                        >
                            {syncScrollEnabled ? 'ON' : 'OFF'}
                        </button>
                    </div>

                    <div className="flex items-center gap-1 bg-gray-800 rounded-lg px-2 py-1">
                        <span className="text-xs text-gray-400 mr-1">Režim:</span>
                        <button
                            onClick={() => setSyncScrollMode('percentage')}
                            className={`text-xs px-2 py-1 rounded transition ${syncScrollMode === 'percentage' ? 'bg-cyan-600 text-white' : 'text-gray-400 hover:text-gray-200'}`}
                            title="Synchronizace podle procenta délky"
                        >
                            %
                        </button>
                        <button
                            onClick={() => setSyncScrollMode('paragraph')}
                            className={`text-xs px-2 py-1 rounded transition ${syncScrollMode === 'paragraph' ? 'bg-cyan-600 text-white' : 'text-gray-400 hover:text-gray-200'}`}
                            title="Synchronizace podle odstavce"
                        >
                            ¶
                        </button>
                        <button
                            onClick={() => setSyncScrollMode('line')}
                            className={`text-xs px-2 py-1 rounded transition ${syncScrollMode === 'line' ? 'bg-cyan-600 text-white' : 'text-gray-400 hover:text-gray-200'}`}
                            title="Synchronizace podle řádku"
                        >
                            ≡
                        </button>
                    </div>
                </div>

                <button onClick={onClose} className="text-sm bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-1 rounded transition">
                    <XIcon className="inline w-4 h-4 mr-1"/> Zavřít studio
                </button>
            </header>

            <div className="flex-1 overflow-hidden">
              <div className={`h-full ${isGridMode ? 'grid grid-cols-2 grid-rows-2 border-b md:border-b-0 md:border-r border-gray-800' : 'flex flex-col md:flex-row border-b md:border-b-0 md:border-r border-gray-800'}`}>
                   {selectedSongwriterNotes.map((noteId, index) => {
                       const note = notes.find(n => n.id === noteId);

                       if (!note) {
                           return (
                               <div key={noteId} className={`flex flex-col items-center justify-center border-gray-800 text-center p-6 ${isGridMode ? 'border-b border-r' : 'flex-1 border-r min-w-[300px]'} bg-gray-900/40`}>
                                   <p className="text-xs text-gray-500 mb-3">Text byl odstraněn nebo je nedostupný.</p>
                                   <button
                                       onClick={() => removeNoteFromStudio(noteId)}
                                       className="text-xs px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg transition"
                                   >
                                       Odebrat ze studia
                                   </button>
                               </div>
                           );
                       }

                        return (
                            <div key={noteId} className={`flex flex-col border-gray-800 overflow-hidden relative ${songwriterColors[index]} ${isGridMode ? 'border-b border-r' : 'flex-1 border-r min-w-[300px]'}`}>
                                {activeScrollIndex === index && (
                                    <div className="absolute top-0 left-0 right-0 h-0.5 bg-cyan-400 z-10 shadow-[0_0_10px_rgba(34,211,238,0.8)]"></div>
                                )}
                                <div
                                    className="flex-1 overflow-y-auto p-4 custom-scrollbar relative group pb-10"
                                    onScroll={(e) => handleSyncScroll(e, index)}
                                    ref={(el) => { scrollSyncRefs.current[noteId] = el; }}
                                >
                                   <SongwriterSourceToolbar
                                      onCopy={async () => {
                                          const selection = window.getSelection();
                                          if (selection) await navigator.clipboard.writeText(selection.toString());
                                      }}
                                   />
                                   <SimpleMarkdownRenderer content={note.content} />
                               </div>
                               <div className="absolute bottom-0 left-0 right-0 bg-black/40 p-2 text-xs flex justify-between items-center text-gray-400 border-t border-gray-700/30 backdrop-blur-sm">
                                   <span className="font-bold text-gray-200 truncate pr-2">{note.title}</span>
                                   <div className="flex items-center gap-2">
                                       <span className="whitespace-nowrap flex items-center"><ClockIcon className="mr-1 h-3 w-3"/> {formatDate(note.updatedAt)}</span>
                                       <button
                                           onClick={() => removeNoteFromStudio(noteId)}
                                           className="text-gray-500 hover:text-red-400 transition"
                                           title="Odebrat ze studia"
                                       >
                                           <XIcon className="h-3 w-3"/>
                                       </button>
                                   </div>
                               </div>
                           </div>
                       );
                   })}
              </div>
           </div>
       </div>
    );
};
