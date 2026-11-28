import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useMusicStudio } from './useMusicStudio';

describe('useMusicStudio hook', () => {
    beforeEach(() => {
        window.localStorage.clear();
        vi.clearAllMocks();
    });

    it('should initialize with empty composition', () => {
        const { result } = renderHook(() => useMusicStudio());
        expect(result.current.compositionContent).toBe("");
        expect(result.current.isSongwriterMode).toBe(false);
    });

    it('should update composition content and persist', () => {
        const { result } = renderHook(() => useMusicStudio());
        act(() => {
            result.current.setCompositionContent('Nová skladba');
        });
        expect(result.current.compositionContent).toBe('Nová skladba');
        expect(window.localStorage.getItem('ainotes_composition')).toBe('Nová skladba');
    });

    it('should add text to composition from source', () => {
        const { result } = renderHook(() => useMusicStudio());
        act(() => {
            result.current.setCompositionContent('Základ');
        });
        act(() => {
            result.current.addTextToComposition('Přidaný text', 'note123');
        });
        expect(result.current.compositionContent).toContain('Základ');
        expect(result.current.compositionContent).toContain('[Zdroj: note123]');
        expect(result.current.compositionContent).toContain('Přidaný text');
        expect(result.current.sourceNoteContents['note123']).toBe('Přidaný text');
    });

    it('should toggle songwriter mode', () => {
        const { result } = renderHook(() => useMusicStudio());
        act(() => {
            result.current.setIsSongwriterMode(true);
        });
        expect(result.current.isSongwriterMode).toBe(true);
    });

    it('should handle lyric modal visibility', () => {
        const { result } = renderHook(() => useMusicStudio());
        act(() => {
            result.current.setShowLyricModal(true);
        });
        expect(result.current.showLyricModal).toBe(true);
    });
});

describe('useMusicStudio – projektový výběr textů (bod 9)', () => {
    beforeEach(() => {
        window.localStorage.clear();
        vi.clearAllMocks();
    });

    it('stores selection per project and restores it on project switch', () => {
        const { result, rerender } = renderHook(({ projectId }: { projectId: string }) => useMusicStudio(projectId), {
            initialProps: { projectId: 'proj-1' }
        });

        act(() => {
            result.current.addNoteToStudio('note-a');
            result.current.addNoteToStudio('note-b');
        });
        expect(result.current.selectedSongwriterNotes).toEqual(['note-a', 'note-b']);

        rerender({ projectId: 'proj-2' });
        expect(result.current.selectedSongwriterNotes).toEqual([]);

        act(() => {
            result.current.addNoteToStudio('note-c');
        });

        rerender({ projectId: 'proj-1' });
        expect(result.current.selectedSongwriterNotes).toEqual(['note-a', 'note-b']);
    });

    it('migrates legacy selection from the old shared key', () => {
        window.localStorage.setItem('ainotes_selected_songwriter_notes', JSON.stringify(['legacy-note']));
        const { result } = renderHook(() => useMusicStudio('proj-legacy'));
        expect(result.current.selectedSongwriterNotes).toEqual(['legacy-note']);
    });

    it('prunes removed or missing notes from selection', () => {
        const { result } = renderHook(() => useMusicStudio('proj-1'));
        act(() => {
            result.current.addNoteToStudio('keep-1');
            result.current.addNoteToStudio('gone-1');
        });
        act(() => {
            result.current.pruneNotes(['keep-1', 'other']);
        });
        expect(result.current.selectedSongwriterNotes).toEqual(['keep-1']);
        expect(window.localStorage.getItem('ainotes_selected_songwriter_notes_proj-1')).toBe('["keep-1"]');
    });

    it('never crashes when a selected note was deleted', () => {
        const { result } = renderHook(() => useMusicStudio('proj-1'));
        act(() => {
            result.current.setSelectedSongwriterNotes(['missing-id']);
        });
        const lyricNotes = [{ id: 'real-1', title: 'T', content: 'C', categoryId: 'c', createdAt: 0, updatedAt: 0, type: 'lyric' as const }];
        const visible = result.current.selectedSongwriterNotes.filter(id => lyricNotes.some(n => n.id === id));
        expect(visible).toEqual([]);
        expect(result.current.compositionContent).toBe("");
    });
});
