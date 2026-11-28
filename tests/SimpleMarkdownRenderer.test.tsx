import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SimpleMarkdownRenderer } from '../components/SimpleMarkdownRenderer';
import React from 'react';

describe('SimpleMarkdownRenderer Component', () => {
    it('should render standard markdown correctly', () => {
        const content = '# Nadpis\n**Tučný text**\n- Bod 1';
        render(<SimpleMarkdownRenderer content={content} />);

        expect(screen.getByText('Nadpis')).toBeDefined();
        expect(screen.getByText('Tučný text')).toBeDefined();
        expect(screen.getByText('Bod 1')).toBeDefined();
    });

    it('should render tables (GFM)', () => {
        const content = '| Hlava | Popis |\n| :--- | :--- |\n| Data | Info |';
        render(<SimpleMarkdownRenderer content={content} />);

        expect(screen.getByRole('table')).toBeDefined();
        expect(screen.getByText('Hlava')).toBeDefined();
        expect(screen.getByText('Data')).toBeDefined();
    });

    it('should handle internal note links [[id|Title]]', () => {
        const onLinkClick = vi.fn();
        const content = 'Viz [[note123|Moje Poznámka]]';
        render(<SimpleMarkdownRenderer content={content} onLinkClick={onLinkClick} />);

        const link = screen.getByText('Moje Poznámka');
        expect(link).toBeDefined();

        fireEvent.click(link);
        expect(onLinkClick).toHaveBeenCalledWith('note123');
    });

    it('should not render raw HTML event handlers from note content', () => {
        const content = 'Text s vkladem <img src="x" onerror="window.__pwned = true"> a <script>window.__pwnedScript = true;</script>';
        const { container } = render(<SimpleMarkdownRenderer content={content} />);

        expect(container.querySelector('img')).toBeNull();
        expect(container.querySelector('script')).toBeNull();
        expect((window as any).__pwned).toBeUndefined();
        expect((window as any).__pwnedScript).toBeUndefined();
        // Obsah se zobrazí jako prostý text, nikoli jako HTML prvek
        expect(container.textContent).toContain('Text s vkladem');
    });

    it('should not produce javascript: href for links in content', () => {
        const content = '[Zlý odkaz](javascript:alert(1))';
        const { container } = render(<SimpleMarkdownRenderer content={content} />);

        const anchor = container.querySelector('a');
        expect(anchor).not.toBeNull();
        const href = anchor?.getAttribute('href') ?? '';
        expect(href.toLowerCase().startsWith('javascript:')).toBe(false);
    });

    it('should keep safe external links with noopener', () => {
        const content = '[Web](https://example.com)';
        const { container } = render(<SimpleMarkdownRenderer content={content} />);

        const anchor = container.querySelector('a');
        expect(anchor?.getAttribute('href')).toBe('https://example.com');
        expect(anchor?.getAttribute('rel')).toContain('noopener');
    });
});
