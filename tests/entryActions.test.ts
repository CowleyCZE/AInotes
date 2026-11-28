import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { copyText, isSafeUrl, openExternalUrl } from '../services/entryActions';

describe('isSafeUrl', () => {
    it('accepts only http and https', () => {
        expect(isSafeUrl('https://example.com')).toBe(true);
        expect(isSafeUrl('http://example.com/path?q=1')).toBe(true);
        expect(isSafeUrl('javascript:alert(1)')).toBe(false);
        expect(isSafeUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
        expect(isSafeUrl('file:///etc/passwd')).toBe(false);
        expect(isSafeUrl('ftp://example.com')).toBe(false);
        expect(isSafeUrl('not a url')).toBe(false);
        expect(isSafeUrl('')).toBe(false);
    });
});

describe('openExternalUrl', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('opens safe URLs in a new tab with noopener', () => {
        const open = vi.fn();
        vi.stubGlobal('open', open);
        expect(openExternalUrl('https://example.com')).toBe(true);
        expect(open).toHaveBeenCalledWith('https://example.com', '_blank', 'noopener,noreferrer');
    });

    it('refuses unsafe protocols without opening anything', () => {
        const open = vi.fn();
        vi.stubGlobal('open', open);
        expect(openExternalUrl('javascript:alert(1)')).toBe(false);
        expect(open).not.toHaveBeenCalled();
    });
});

describe('copyText', () => {
    const navigatorAny = navigator as any;
    let originalClipboard: PropertyDescriptor | undefined;

    beforeEach(() => {
        originalClipboard = Object.getOwnPropertyDescriptor(Navigator.prototype, 'clipboard')
            || Object.getOwnPropertyDescriptor(navigatorAny, 'clipboard');
    });

    afterEach(() => {
        if (originalClipboard) {
            Object.defineProperty(navigatorAny, 'clipboard', originalClipboard);
        } else {
            delete navigatorAny.clipboard;
        }
        delete (document as any).execCommand;
        vi.restoreAllMocks();
    });

    it('uses the clipboard API when available', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigatorAny, 'clipboard', { value: { writeText }, configurable: true });
        await expect(copyText('tajemství')).resolves.toBe(true);
        expect(writeText).toHaveBeenCalledWith('tajemství');
    });

    it('returns false when both clipboard and fallback fail', async () => {
        Object.defineProperty(navigatorAny, 'clipboard', { value: undefined, configurable: true });
        (document as any).execCommand = vi.fn(() => { throw new Error('blocked'); });
        await expect(copyText('text')).resolves.toBe(false);
    });

    it('falls back to execCommand when clipboard write is rejected', async () => {
        const writeText = vi.fn().mockRejectedValue(new Error('denied'));
        Object.defineProperty(navigatorAny, 'clipboard', { value: { writeText }, configurable: true });
        const exec = vi.fn(() => true);
        (document as any).execCommand = exec;
        await expect(copyText('text')).resolves.toBe(true);
        expect(exec).toHaveBeenCalledWith('copy');
    });
});
