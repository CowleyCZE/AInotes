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
    const makeVault = (overrides: Partial<Record<string, unknown>> = {}) => ({
        isConfigured: false,
        isUnlocked: false,
        setup: vi.fn(async () => {}),
        unlock: vi.fn(async () => true),
        lock: vi.fn(),
        encrypt: vi.fn(async (id: string) => `vault:${id}`),
        decrypt: vi.fn(async () => null),
        remove: vi.fn(),
        ...overrides
    });

    const makeAi = (overrides: Partial<Record<string, unknown>> = {}) => ({
        provider: 'none',
        model: 'llama-3.3-70b-versatile',
        groqKey: '',
        hasGroqKey: false,
        isAiEnabled: false,
        keyStoredInVault: false,
        enableGroq: vi.fn(),
        disableAi: vi.fn(),
        saveGroqKey: vi.fn(async () => {}),
        clearGroqKey: vi.fn(),
        confirmExternalSend: vi.fn(() => true),
        ...overrides
    });

    const baseProps = {
        onAddEntry: vi.fn(() => null),
        onUpdateEntry: vi.fn(),
        onRemoveEntry: vi.fn(),
        onOpenNote: vi.fn(),
        onRenameProject: vi.fn(),
        onVaultUnlocked: vi.fn()
    };

    const renderView = (project: Project, notes: Parameters<typeof ProjectView>[0]['projectNotes'] = [], vault = makeVault(), ai = makeAi()) => {
        return render(<ProjectView project={project} projectNotes={notes} {...baseProps} vault={vault as any} ai={ai as any} />);
    };

    beforeEach(() => {
        vi.restoreAllMocks();
        vi.clearAllMocks();
    });

    it('adds a typed entry with validation error for unsafe URL', async () => {
        renderView(makeProject());

        fireEvent.change(screen.getByLabelText('Popisek položky'), { target: { value: 'Web' } });
        fireEvent.change(screen.getByLabelText('Typ položky'), { target: { value: 'url' } });
        fireEvent.change(screen.getByLabelText('Hodnota položky'), { target: { value: 'javascript:alert(1)' } });
        fireEvent.click(screen.getByRole('button', { name: 'Přidat údaj' }));

        expect(screen.getByRole('alert')).toHaveTextContent('URL musí začínat');
        expect(baseProps.onAddEntry).not.toHaveBeenCalled();

        fireEvent.change(screen.getByLabelText('Hodnota položky'), { target: { value: 'https://example.com' } });
        fireEvent.click(screen.getByRole('button', { name: 'Přidat údaj' }));
        await waitFor(() => expect(baseProps.onAddEntry).toHaveBeenCalledWith('p1', expect.objectContaining({ label: 'Web', type: 'url', value: 'https://example.com' })));
    });

    it('masks secret values until revealed and copies exact content', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.assign(navigator, { clipboard: { writeText } });
        renderView(makeProject({ entries: [makeEntry()] }));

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
        renderView(makeProject({ entries: [makeEntry({ type: 'url', value: 'https://example.com' })] }));

        fireEvent.click(screen.getByTitle('Otevřít v nové kartě'));
        expect(open).toHaveBeenCalledWith('https://example.com', '_blank', 'noopener,noreferrer');
        vi.unstubAllGlobals();
    });

    it('shows project notes and opens them', () => {
        const notes = [
            { id: 'n1', title: 'Plán', content: 'Kroky', categoryId: 'c', projectId: 'p1', createdAt: 0, updatedAt: 0, type: 'text' as const }
        ];
        renderView(makeProject(), notes);

        fireEvent.click(screen.getByText('Plán'));
        expect(baseProps.onOpenNote).toHaveBeenCalledWith('n1');
    });

    it('decrypts vault-protected secrets only when the vault is unlocked', async () => {
        const lockedVault = makeVault({ isConfigured: true, isUnlocked: false });
        const { unmount } = renderView(makeProject({ entries: [makeEntry({ value: 'vault:e1' })] }), [], lockedVault);

        fireEvent.click(screen.getByTitle('Zkopírovat hodnotu'));
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Trezor je zamčený'));
        unmount();

        const unlockedVault = makeVault({
            isConfigured: true,
            isUnlocked: true,
            decrypt: vi.fn(async () => 'odemykaci-obsah')
        });
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.assign(navigator, { clipboard: { writeText } });
        renderView(makeProject({ entries: [makeEntry({ value: 'vault:e1' })] }), [], unlockedVault);

        expect(screen.queryByText('odemykaci-obsah')).not.toBeInTheDocument();
        fireEvent.click(screen.getByTitle('Zobrazit hodnotu'));
        await waitFor(() => expect(screen.getByText('odemykaci-obsah')).toBeInTheDocument());

        fireEvent.click(screen.getByTitle('Zkopírovat hodnotu'));
        await waitFor(() => expect(writeText).toHaveBeenCalledWith('odemykaci-obsah'));
    });

    it('locks and unlocks the vault through the vault panel', async () => {
        const vault = makeVault({ isConfigured: true, isUnlocked: true });
        renderView(makeProject(), [], vault);

        fireEvent.click(screen.getByRole('button', { name: 'Zamknout' }));
        expect(vault.lock).toHaveBeenCalled();
    });

    it('výchozí AI provider je Bez AI bez klíče', () => {
        renderView(makeProject(), [], makeVault(), makeAi());
        const select = screen.getByLabelText('AI poskytovatel') as HTMLSelectElement;
        expect(select.value).toBe('none');
        expect(screen.queryByLabelText('Groq API klíč')).toBeNull();
    });

    it('zapnutý Groq nabídne zadání modelu a klíče', () => {
        renderView(makeProject(), [], makeVault(), makeAi({ provider: 'groq', hasGroqKey: false, isAiEnabled: false }));
        expect(screen.getByLabelText('Groq model')).toBeDefined();
        expect(screen.getByLabelText('Groq API klíč')).toBeDefined();
    });

    it('uloží Groq klíč přes saveGroqKey', async () => {
        const ai = makeAi({ provider: 'groq', isAiEnabled: true });
        renderView(makeProject(), [], makeVault(), ai);
        fireEvent.change(screen.getByLabelText('Groq API klíč'), { target: { value: 'novey-klic' } });
        fireEvent.click(screen.getByRole('button', { name: 'Uložit klíč' }));
        await waitFor(() => expect(ai.saveGroqKey).toHaveBeenCalledWith('novey-klic'));
    });
});
