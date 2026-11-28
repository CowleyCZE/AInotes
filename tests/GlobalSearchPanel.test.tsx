import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GlobalSearchPanel } from '../components/GlobalSearchPanel';
import { Note, Project } from '../types';
import React from 'react';

const projects: Project[] = [{
    id: 'p1', name: 'Webová aplikace', description: '', createdAt: 0, updatedAt: 0,
    entries: [{ id: 'e1', label: 'API klíč', type: 'secret', value: 'super-tajna-hodnota-xyz', createdAt: 0, updatedAt: 0 }]
}];

const notes: Note[] = [{
    id: 'n1', title: 'Nápady', content: 'Rozmyslet barvy rozhraní', categoryId: 'c1',
    type: 'text', createdAt: 0, updatedAt: 0, tags: [], projectId: 'p1'
}];

describe('GlobalSearchPanel (bod 14)', () => {
    it('zobrazí výsledky po zadání dotazu a naviguje na poznámku', () => {
        const onOpenNote = vi.fn();
        const onOpenProject = vi.fn();
        render(<GlobalSearchPanel projects={projects} notes={notes} lastProjectName={null} onOpenProject={onOpenProject} onOpenNote={onOpenNote} />);

        fireEvent.change(screen.getByLabelText('Hledat napříč projekty'), { target: { value: 'barvy' } });
        const result = screen.getByText('Nápady');
        fireEvent.click(result);
        expect(onOpenNote).toHaveBeenCalledWith('n1');
        expect(onOpenProject).not.toHaveBeenCalled();
    });

    it('po dotazu na tajnou hodnotu nic nevrátí a hodnota se nezobrazí', () => {
        render(<GlobalSearchPanel projects={projects} notes={notes} lastProjectName={null} onOpenProject={vi.fn()} onOpenNote={vi.fn()} />);
        const input = screen.getByLabelText('Hledat napříč projekty');
        fireEvent.change(input, { target: { value: 'super-tajna-hodnota-xyz' } });
        expect(screen.getByText('Nic nenalezeno.')).toBeDefined();
        expect(document.body.textContent).not.toContain('super-tajna-hodnota-xyz');
    });

    it('filtr typu Položky skryje poznámky a projekty', () => {
        render(<GlobalSearchPanel projects={projects} notes={notes} lastProjectName={null} onOpenProject={vi.fn()} onOpenNote={vi.fn()} />);
        fireEvent.change(screen.getByLabelText('Hledat napříč projekty'), { target: { value: 'web' } });
        fireEvent.change(screen.getByLabelText('Filtr typu výsledků'), { target: { value: 'note' } });
        expect(screen.getByText('Nic nenalezeno.')).toBeDefined();
    });

    it('zobrazí tlačítko návratu na poslední projekt', () => {
        const onReturn = vi.fn();
        render(<GlobalSearchPanel projects={projects} notes={notes} lastProjectName="Hudba" onOpenProject={vi.fn()} onOpenNote={vi.fn()} onReturnToLastProject={onReturn} />);
        const button = screen.getByText(/Zpět: Hudba/);
        fireEvent.click(button);
        expect(onReturn).toHaveBeenCalledTimes(1);
    });
});
