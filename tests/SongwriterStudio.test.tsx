import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SongwriterStudio } from '../components/SongwriterStudio';
import { Note } from '../types';

const baseProps = {
    syncScrollEnabled: false,
    setSyncScrollEnabled: vi.fn(),
    syncScrollMode: 'percentage' as const,
    setSyncScrollMode: vi.fn(),
    onClose: vi.fn(),
    activeScrollIndex: null,
    handleSyncScroll: vi.fn(),
    scrollSyncRefs: { current: {} },
    removeNoteFromStudio: vi.fn()
};

const makeNote = (id: string, title: string): Note => ({
    id, title, content: `Obsah ${title}`, categoryId: 'c', projectId: 'p1',
    createdAt: 0, updatedAt: 0, type: 'lyric'
});

describe('SongwriterStudio (bod 9)', () => {
    it('shows two selected lyric notes side by side', () => {
        render(<SongwriterStudio
            {...baseProps}
            selectedSongwriterNotes={['n1', 'n2']}
            notes={[makeNote('n1', 'První text'), makeNote('n2', 'Druhý text')]}
        />);

        expect(screen.getByText('První text')).toBeInTheDocument();
        expect(screen.getByText('Druhý text')).toBeInTheDocument();
        expect(screen.getByText('Obsah První text')).toBeInTheDocument();
        expect(screen.getByText('Obsah Druhý text')).toBeInTheDocument();
    });

    it('shows a placeholder for a deleted note instead of crashing', () => {
        render(<SongwriterStudio
            {...baseProps}
            selectedSongwriterNotes={['n1', 'deleted']}
            notes={[makeNote('n1', 'První text')]}
        />);

        expect(screen.getByText('Text byl odstraněn nebo je nedostupný.')).toBeInTheDocument();
        expect(screen.getByText('První text')).toBeInTheDocument();

        const removeButtons = screen.getAllByRole('button', { name: 'Odebrat ze studia' });
        fireEvent.click(removeButtons.find(b => b.textContent?.includes('Odebrat'))!);
        expect(baseProps.removeNoteFromStudio).toHaveBeenCalledWith('deleted');
    });

    it('closes the studio', () => {
        render(<SongwriterStudio
            {...baseProps}
            selectedSongwriterNotes={['n1']}
            notes={[makeNote('n1', 'První text')]}
        />);

        fireEvent.click(screen.getByRole('button', { name: /Zavřít studio/ }));
        expect(baseProps.onClose).toHaveBeenCalled();
    });
});
