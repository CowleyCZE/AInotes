import { describe, it, expect, vi, afterEach } from 'vitest';
import {
    chatCompletion, verifyGroqKey, quickActionMessages, buildChatMessages,
    GROQ_DEFAULT_MODEL
} from '../services/groqService';
import { Note } from '../types';

const okResponse = (content: string) => ({
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content } }] }),
    text: async () => ''
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('Groq provider (bod 13)', () => {
    it('odešle požadavek s autorizací a vrátí odpověď', async () => {
        const fetchMock = vi.fn().mockResolvedValue(okResponse('Ahoj'));
        vi.stubGlobal('fetch', fetchMock);

        const result = await chatCompletion([{ role: 'user', content: 'ahoj' }], 'test-klic');

        expect(result).toBe('Ahoj');
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toContain('api.groq.com');
        expect(init.headers.Authorization).toBe('Bearer test-klic');
        expect(JSON.parse(init.body).model).toBe(GROQ_DEFAULT_MODEL);
    });

    it('hlásí neplatný klíč při 401', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
            ok: false, status: 401, json: async () => ({}), text: async () => 'unauthorized'
        }));
        await expect(chatCompletion([{ role: 'user', content: 'a' }], 'spatny')).rejects.toThrow('401');
    });

    it('hlásí překročení limitu při 429', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
            ok: false, status: 429, json: async () => ({}), text: async () => 'rate limited'
        }));
        await expect(chatCompletion([{ role: 'user', content: 'a' }], 'k')).rejects.toThrow('limit');
    });

    it('odmítne volání bez klíče', async () => {
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
        await expect(chatCompletion([{ role: 'user', content: 'a' }], '')).rejects.toThrow('klíč');
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('verifyGroqKey vrátí true/false podle odpovědi', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(okResponse('pong')));
        expect(await verifyGroqKey('dobry')).toBe(true);
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
            ok: false, status: 401, json: async () => ({}), text: async () => ''
        }));
        expect(await verifyGroqKey('spatny')).toBe(false);
    });

    it('sestaví zprávy rychlých akcí podle typu', () => {
        const messages = quickActionMessages('translate_en', 'Ahoj světe');
        expect(messages[0].content).toContain('překladatel');
        expect(messages[1].content).toContain('Ahoj světe');
    });

    it('sestaví chat s kontextem relevantních poznámek', () => {
        const note: Note = {
            id: 'n1', title: 'API klíče', content: 'Klíč je v trezoru', categoryId: 'c1',
            type: 'text', createdAt: 0, updatedAt: 0, tags: []
        };
        const messages = buildChatMessages('Kde je klíč?', [note]);
        expect(messages[0].role).toBe('system');
        expect(messages[1].content).toContain('Kde je klíč?');
        expect(messages[1].content).toContain('API klíče');
    });
});
