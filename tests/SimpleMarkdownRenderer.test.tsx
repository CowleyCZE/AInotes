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

    it('odstraní javascript: URL z odkazů', () => {
        const { container } = render(<SimpleMarkdownRenderer content={'[škodlivý odkaz](javascript:alert(1))'} />);
        const anchors = Array.from(container.querySelectorAll('a'));
        expect(anchors.length).toBe(1);
        expect(anchors[0].getAttribute('href')).toBeNull();
        expect(anchors[0].textContent).toBe('škodlivý odkaz');
    });

    it('nevykreslí skripty ani event handlery z raw HTML', () => {
        const { container } = render(<SimpleMarkdownRenderer content={[
            '<script>alert(1)</script>',
            '<img src="x" onerror="alert(1)">',
            '<iframe src="http://evil.com"></iframe>',
            '<div onclick="alert(1)">text</div>'
        ].join('\n\n')} />);
        expect(container.querySelectorAll('script').length).toBe(0);
        expect(container.querySelectorAll('iframe').length).toBe(0);
        const imgs = container.querySelectorAll('img');
        imgs.forEach(img => expect(img.getAttribute('onerror')).toBeNull());
        expect(container.innerHTML).not.toContain('onclick');
        expect(screen.getByText('text')).toBeDefined();
    });

    it('zachová bezpečné externí odkazy s ochranou noopener', () => {
        const { container } = render(<SimpleMarkdownRenderer content={'[web](https://example.com)'} />);
        const anchor = container.querySelector('a');
        expect(anchor?.getAttribute('href')).toBe('https://example.com');
        expect(anchor?.getAttribute('rel')).toContain('noopener');
    });

    it('podporí interní odkazy i z raw HTML', () => {
        const onLinkClick = vi.fn();
        render(<SimpleMarkdownRenderer content={'<a href="#note456">Raw odkaz</a>'} onLinkClick={onLinkClick} />);
        const link = screen.getByText('Raw odkaz');
        fireEvent.click(link);
        expect(onLinkClick).toHaveBeenCalledWith('note456');
    });
});
