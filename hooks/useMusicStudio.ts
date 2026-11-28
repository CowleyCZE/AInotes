import React, { useState, useRef, useEffect } from 'react';
import { Note, RhymeAnalysis } from '../types';
import { analyzeLyricsRhymeAndMeter, CREATIVE_OLLAMA_MODEL } from '../services/geminiService';

const COMPOSITION_KEY = 'ainotes_composition';
const LEGACY_SELECTION_KEY = 'ainotes_selected_songwriter_notes';

function selectionKeyFor(projectId: string): string {
    return `ainotes_selected_songwriter_notes_${projectId || 'none'}`;
}

function readSelection(projectId: string): string[] {
    const projectKey = selectionKeyFor(projectId);
    const stored = localStorage.getItem(projectKey);
    if (stored !== null) {
        try {
            const parsed = JSON.parse(stored);
            return Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string') : [];
        } catch (e) {
            console.error('Failed to parse selected notes:', e);
            return [];
        }
    }
    const legacy = localStorage.getItem(LEGACY_SELECTION_KEY);
    if (legacy !== null) {
        try {
            const parsed = JSON.parse(legacy);
            return Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string') : [];
        } catch (e) {
            console.error('Failed to parse legacy selected notes:', e);
            return [];
        }
    }
    return [];
}

export function useMusicStudio(activeProjectId: string = '') {
    const [isSongwriterMode, setIsSongwriterMode] = useState(false);
    const [selectedSongwriterNotes, setSelectedSongwriterNotes] = useState<string[]>([]);
    const [compositionContent, setCompositionContent] = useState("");
    const [sourceNoteContents, setSourceNoteContents] = useState<Record<string, string>>({});
    const [syncScrollEnabled, setSyncScrollEnabled] = useState(true);
    const [syncScrollMode, setSyncScrollMode] = useState<'percentage' | 'paragraph' | 'line'>('percentage');
    const [activeScrollIndex, setActiveScrollIndex] = useState<number | null>(null);
    const [showRhymeAnalyzer, setShowRhymeAnalyzer] = useState(false);
    const [rhymeAnalysis, setRhymeAnalysis] = useState<RhymeAnalysis | null>(null);
    const [isAnalyzingRhyme, setIsAnalyzingRhyme] = useState(false);
    const [autoNumbering, setAutoNumbering] = useState(true);
    const [showLyricModal, setShowLyricModal] = useState(false);
    const scrollSyncRefs = useRef<Record<string, HTMLDivElement | null>>({});

    useEffect(() => {
        const storedComposition = localStorage.getItem(COMPOSITION_KEY);
        if (storedComposition) setCompositionContent(storedComposition);

        const storedSourceContents = localStorage.getItem('ainotes_source_note_contents');
        if (storedSourceContents) {
            try {
                setSourceNoteContents(JSON.parse(storedSourceContents));
            } catch (e) {
                console.error('Failed to parse source contents:', e);
                setSourceNoteContents({});
            }
        }
    }, []);

    useEffect(() => {
        setSelectedSongwriterNotes(readSelection(activeProjectId));
    }, [activeProjectId]);

    useEffect(() => {
        localStorage.setItem(selectionKeyFor(activeProjectId), JSON.stringify(selectedSongwriterNotes));
    }, [selectedSongwriterNotes, activeProjectId]);

    const updateCompositionContent = (newContent: string) => {
        setCompositionContent(newContent);
        localStorage.setItem(COMPOSITION_KEY, newContent);
    };

    const updateSelectedSongwriterNotes = (notes: string[]) => {
        setSelectedSongwriterNotes(notes);
    };

    const updateSourceNoteContents = (contents: Record<string, string>) => {
        setSourceNoteContents(contents);
        localStorage.setItem('ainotes_source_note_contents', JSON.stringify(contents));
    };

    const addTextToComposition = (text: string, sourceId: string) => {
        const newContent = compositionContent + `\n\n[Zdroj: ${sourceId}]\n${text}`;
        updateCompositionContent(newContent);
        const newSourceContents = {
            ...sourceNoteContents,
            [sourceId]: (sourceNoteContents[sourceId] || "") + text
        };
        updateSourceNoteContents(newSourceContents);
    };

    const addNoteToStudio = (noteId: string) => {
        setSelectedSongwriterNotes(prev => prev.includes(noteId) ? prev : [...prev, noteId]);
    };

    const removeNoteFromStudio = (noteId: string) => {
        setSelectedSongwriterNotes(prev => prev.filter(id => id !== noteId));
    };

    const pruneNotes = (existingIds: string[]) => {
        const existing = new Set(existingIds);
        setSelectedSongwriterNotes(prev => {
            const valid = prev.filter(id => existing.has(id));
            return valid.length === prev.length ? prev : valid;
        });
    };

    const getLyricNotes = (notes: Note[]): Note[] => {
        return notes.filter(n => n.type === 'lyric');
    };

    const handleSyncScroll = (e: React.UIEvent<HTMLDivElement>, index: number) => {
        if (!syncScrollEnabled) return;
        setActiveScrollIndex(index);
        const target = e.currentTarget;
        const scrollPercentage = target.scrollTop / (target.scrollHeight - target.clientHeight);
        Object.values(scrollSyncRefs.current).forEach((ref) => {
            if (ref && (ref as HTMLDivElement) !== target) {
                const el = ref as HTMLDivElement;
                el.scrollTop = scrollPercentage * (el.scrollHeight - el.clientHeight);
            }
        });
    };

    const handleAnalyzeRhyme = async (creativeModel: string = CREATIVE_OLLAMA_MODEL) => {
        setIsAnalyzingRhyme(true);
        setShowRhymeAnalyzer(true);
        try {
            const analysis = await analyzeLyricsRhymeAndMeter(compositionContent, creativeModel);
            setRhymeAnalysis(analysis);
        } catch (err) {
            console.error("Chyba při analýze rýmů", err);
        } finally {
            setIsAnalyzingRhyme(false);
        }
    };

    const saveCompositionToLocalStorage = () => {
        localStorage.setItem(COMPOSITION_KEY, compositionContent);
    };

    return {
        isSongwriterMode, setIsSongwriterMode, selectedSongwriterNotes, setSelectedSongwriterNotes: updateSelectedSongwriterNotes,
        compositionContent, setCompositionContent: updateCompositionContent,
        sourceNoteContents, setSourceNoteContents: updateSourceNoteContents, scrollSyncRefs, syncScrollEnabled,
        setSyncScrollEnabled, syncScrollMode, setSyncScrollMode, activeScrollIndex,
        showRhymeAnalyzer, setShowRhymeAnalyzer, rhymeAnalysis, isAnalyzingRhyme,
        autoNumbering, setAutoNumbering, showLyricModal, setShowLyricModal,
        addTextToComposition, handleSyncScroll, handleAnalyzeRhyme,
        addNoteToStudio, removeNoteFromStudio, getLyricNotes, saveCompositionToLocalStorage,
        pruneNotes
    };
}
