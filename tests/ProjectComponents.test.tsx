import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProjectList } from '../components/ProjectList';
import { ProjectView } from '../components/ProjectView';
import { Project, ProjectEntry } from '../types';

const makeEntry = (overrides: Partial<ProjectEntry> = {}): ProjectEntry => ({
    id: 'e1',
    label: 'API klíč',
    type: 'secret',
    value: 'super-tajny-klic',
    createdAt: 0,
    updatedAt: 0,
    ...overrides
});

const makeProject = (overrides: Partial<Project> = {}): Project => ({
    id: 'p1',
    name: 'Projekt Alfa',
    entries: [],
    createdAt: 0,
    updatedAt: 0,
    ...overrides
});

describe('ProjectList', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it('creates a project from the input', () => {
        const onCreate = vi.fn();
        render(<ProjectList projects={[makeProject()]} activeProjectId="p1" onSelect={vi.fn()} onCreate={onCreate} onRename={vi.fn()} onDelete={vi.fn()} />);

        fireEvent.change(screen.getByLabelText('Název nového projektu'), { target: { value: 'Nový projekt' } });
        fireEvent.click(screen.getByTitle('Vytvořit projekt'));

        expect(onCreate).toHaveBeenCalledWith('Nový projekt');
    });

    it('selects a project on click', () => {
        const onSelect = vi.fn();
        render(<ProjectList projects={[makeProject(), makeProject({ id: 'p2', name: 'Beta' })]} activeProjectId="p1" onSelect={onSelect} onCreate={vi.fn()} onRename={vi.fn()} onDelete={vi.fn()} />);

        fireEvent.click(screen.getByText('Beta'));
        expect(onSelect).toHaveBeenCalledWith('p2');
    });

    it('renames via prompt and deletes via confirm', () => {
        const onRename = vi.fn();
        const onDelete = vi.fn();
        vi.spyOn(window, 'prompt').mockReturnValue('Jiné jméno');
        vi.spyOn(window, 'confirm').mockReturnValue(true);

        render(<ProjectList projects={[makeProject(), makeProject({ id: 'p2', name: 'Beta' })]} activeProjectId="p1" onSelect={vi.fn()} onCreate={vi.fn()} onRename={onRename} onDelete={onDelete} />);

        fireEvent.click(screen.getAllByTitle('Přejmenovat projekt')[0]);
        expect(onRename).toHaveBeenCalledWith('p1', 'Jiné jméno');

        fireEvent.click(screen.getAllByTitle('Smazat projekt')[1]);
        expect(onDelete).toHaveBeenCalledWith('p2');
    });

    it('does not delete when confirmation is refused', () => {
        const onDelete = vi.fn();
        vi.spyOn(window, 'confirm').mockReturnValue(false);
        render(<ProjectList projects={[makeProject(), makeProject({ id: 'p2', name: 'Beta' })]} activeProjectId="p1" onSelect={vi.fn()} onCreate={vi.fn()} onRename={vi.fn()} onDelete={onDelete} />);

        fireEvent.click(screen.getAllByTitle('Smazat projekt')[0]);
        expect(onDelete).not.toHaveBeenCalled();
    });
});

describe('ProjectView', () => {
    const baseProps = {
        onAddEntry: vi.fn(() => null),
        onUpdateEntry: vi.fn(),
        onRemoveEntry: vi.fn(),
        onOpenNote: vi.fn(),
        onRenameProject: vi.fn()
    };

    beforeEach(() => {
        vi.restoreAllMocks();
        vi.clearAllMocks();
    });

    it('adds a typed entry with validation error for unsafe URL', () => {
        render(<ProjectView project={makeProject()} projectNotes={[]} {...baseProps} />);

        fireEvent.change(screen.getByLabelText('Popisek položky'), { target: { value: 'Web' } });
        fireEvent.change(screen.getByLabelText('Typ položky'), { target: { value: 'url' } });
        fireEvent.change(screen.getByLabelText('Hodnota položky'), { target: { value: 'javascript:alert(1)' } });
        fireEvent.click(screen.getByRole('button', { name: 'Přidat údaj' }));

        expect(screen.getByRole('alert')).toHaveTextContent('URL musí začínat');
        expect(baseProps.onAddEntry).not.toHaveBeenCalled();

        fireEvent.change(screen.getByLabelText('Hodnota položky'), { target: { value: 'https://example.com' } });
        fireEvent.click(screen.getByRole('button', { name: 'Přidat údaj' }));
        expect(baseProps.onAddEntry).toHaveBeenCalledWith('p1', expect.objectContaining({ label: 'Web', type: 'url', value: 'https://example.com' }));
    });

    it('masks secret values until revealed and copies exact content', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.assign(navigator, { clipboard: { writeText } });
        render(<ProjectView project={makeProject({ entries: [makeEntry()] })} projectNotes={[]} {...baseProps} />);

        expect(screen.getByText('••••••••••••')).toBeInTheDocument();
        expect(screen.queryByText('super-tajny-klic')).not.toBeInTheDocument();

        fireEvent.click(screen.getByTitle('Zkopírovat hodnotu'));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith('super-tajny-klic'));
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Zkopírováno: API klíč'));

        fireEvent.click(screen.getByTitle('Zobrazit hodnotu'));
        expect(screen.getByText('super-tajny-klic')).toBeInTheDocument();
    });

    it('opens only safe URLs in a new tab', () => {
        const open = vi.fn();
        vi.stubGlobal('open', open);
        render(<ProjectView project={makeProject({ entries: [makeEntry({ type: 'url', value: 'https://example.com' })] })} projectNotes={[]} {...baseProps} />);

        fireEvent.click(screen.getByTitle('Otevřít v nové kartě'));
        expect(open).toHaveBeenCalledWith('https://example.com', '_blank', 'noopener,noreferrer');
        vi.unstubAllGlobals();
    });

    it('shows project notes and opens them', () => {
        const notes = [
            { id: 'n1', title: 'Plán', content: 'Kroky', categoryId: 'c', projectId: 'p1', createdAt: 0, updatedAt: 0, type: 'text' as const }
        ];
        render(<ProjectView project={makeProject()} projectNotes={notes} {...baseProps} />);

        fireEvent.click(screen.getByText('Plán'));
        expect(baseProps.onOpenNote).toHaveBeenCalledWith('n1');
    });
});
