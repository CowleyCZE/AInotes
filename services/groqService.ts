import { AIAction, Note } from '../types';

export const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
export const GROQ_DEFAULT_MODEL = 'llama-3.3-70b-versatile';
export const GROQ_LIMITS_NOTE = 'Groq je externí služba. Obsah požadavku se odesílá na servery Groq a využívá limity tvého účtu (rate limity se liší podle tarifu, bezplatný taríf není neomezený).';

export interface GroqMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}

interface GroqResponse {
    choices?: { message?: { content?: string } }[];
}

export async function chatCompletion(
    messages: GroqMessage[],
    apiKey: string,
    model: string = GROQ_DEFAULT_MODEL
): Promise<string> {
    if (!apiKey) throw new Error('Chybí Groq API klíč.');
    const response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({ model, messages, temperature: 0.7 })
    });

    if (!response.ok) {
        const detail = await response.text().catch(() => 'Neznámá chyba');
        if (response.status === 401) throw new Error('Neplatný Groq API klíč (401).');
        if (response.status === 429) throw new Error('Překročen limit Groq (429). Zkus to později nebo zkontroluj tarif účtu.');
        throw new Error(`Groq error (${response.status}): ${detail}`);
    }

    const data: GroqResponse = await response.json();
    return data.choices?.[0]?.message?.content ?? '';
}

export async function verifyGroqKey(apiKey: string, model: string = GROQ_DEFAULT_MODEL): Promise<boolean> {
    try {
        await chatCompletion([{ role: 'user', content: 'ping' }], apiKey, model);
        return true;
    } catch {
        return false;
    }
}

export function quickActionMessages(action: AIAction, selectedText: string): GroqMessage[] {
    const roles: Record<AIAction, string> = {
        summarize: 'Jsi expert na sumarizaci.',
        fix_grammar: 'Jsi korektor češtiny.',
        translate_en: 'Jsi profesionální překladatel.'
    };
    const prompts: Record<AIAction, string> = {
        summarize: `Shrň tento vybraný text do jedné výstižné věty:\n${selectedText}`,
        fix_grammar: `Oprav gramatické a stylistické chyby v tomto textu. Zachovej formátování a vrať jen opravený text:\n${selectedText}`,
        translate_en: `Přelož tento text do angličtiny:\n${selectedText}`
    };
    return [
        { role: 'system', content: roles[action] },
        { role: 'user', content: prompts[action] }
    ];
}

export function reorganizeMessages(rawText: string, categoryNames: string): GroqMessage[] {
    return [
        {
            role: 'system',
            content: `Jsi asistent pro organizaci poznámek. Analyzuj text a vrať JSON.
Kategorie na výběr: [${categoryNames}]. Pokud žádná nesedí, vymysli novou.
Vrať POUZE tento JSON:
{
  "title": "Stručný název",
  "category": "Název kategorie",
  "formattedContent": "Obsah v Markdownu",
  "tags": ["tag1", "tag2"]
}`
        },
        { role: 'user', content: rawText }
    ];
}

export function appendMessages(newText: string, existingContent: string): GroqMessage[] {
    return [
        { role: 'system', content: 'Naformátuj NOVÝ text pomocí Markdown v kontextu existující poznámky. Vrať POUZE JSON: { "appendedContent": "markdown text" }' },
        { role: 'user', content: `EXISTUJÍCÍ OBSAH (prvních 500 znaků): ${existingContent.substring(0, 500)}...\n\nNOVÝ TEXT K PŘIDÁNÍ: ${newText}` }
    ];
}

export function scanLyricsMessages(lyrics: string): GroqMessage[] {
    return [
        {
            role: 'system',
            content: `Jsi "Lyric Architect". Analyzuj text, rozděl ho na segmenty, detekuj rytmické chyby a slabé rýmy a navrhni 3 varianty pro každý segment. Odpověz stručně shrnutím problémů a nejlepších návrhů.`
        },
        { role: 'user', content: lyrics }
    ];
}

export function buildChatMessages(userMessage: string, relevantNotes: Note[]): GroqMessage[] {
    const context = relevantNotes.length > 0
        ? '\n\nRELEVANTNÍ POZNÁMKY PRO KONTEXT:\n' + relevantNotes.map(n => `--- ${n.title} ---\n${n.content}`).join('\n\n')
        : '\n\n(Žádné relevantní poznámky nebyly nalezeny.)';
    return [
        {
            role: 'system',
            content: 'Jsi osobní AI asistent pro správu poznámek. Odpovídej česky, buď stručný, ale nápomocný. Pokud se uživatel ptá na něco, co má v poznámkách, použij poskytnutý kontext.'
        },
        { role: 'user', content: `UŽIVATELŮV DOTAZ: ${userMessage}${context}` }
    ];
}
