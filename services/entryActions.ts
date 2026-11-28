export function isSafeUrl(value: string): boolean {
    if (!value || /[\s]/.test(value)) return false;
    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
        return false;
    }
}

export async function copyText(text: string): Promise<boolean> {
    if (text === null || text === undefined) return false;
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        console.warn('Clipboard API zamítnuto, zkouším záložní metodu.');
    }
    try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        return ok;
    } catch {
        return false;
    }
}

export function openExternalUrl(value: string): boolean {
    if (!isSafeUrl(value)) return false;
    window.open(value, '_blank', 'noopener,noreferrer');
    return true;
}
