import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage, Note } from '../types';
import { initializeChatWithNotes, AISession, findRelevantNotes } from '../services/geminiService';
import { buildChatMessages, chatCompletion } from '../services/groqService';

interface UseChatOptions {
    getGroqConfig?: () => { apiKey: string; model: string } | null;
    onBeforeExternalSend?: () => boolean;
}

export function useChat(options?: UseChatOptions) {
    const [isChatMode, setIsChatMode] = useState(false);
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [chatInput, setChatInput] = useState("");
    const [isChatLoading, setIsChatLoading] = useState(false);
    const aiSessionRef = useRef<AISession | null>(null);
    const optionsRef = useRef(options);
    optionsRef.current = options;

    useEffect(() => {
        const storedChat = localStorage.getItem('ainotes_chat');
        if (storedChat) setChatMessages(JSON.parse(storedChat));
    }, []);

    useEffect(() => {
        try {
            localStorage.setItem('ainotes_chat', JSON.stringify(chatMessages));
        } catch (_err) {
            console.error('Ukládání chatu selhalo (kvóta nebo zakázané úložiště). Zprávy zůstávají v aplikaci.');
        }
    }, [chatMessages]);

    const handleSendChatMessage = async (allNotes: Note[], e?: React.FormEvent) => {
        e?.preventDefault();
        if (!chatInput.trim() || isChatLoading) return;

        const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: chatInput };
        setChatMessages(prev => [...prev, userMsg]);
        const currentInput = chatInput;
        setChatInput('');
        setIsChatLoading(true);

        const assistantMsgId = (Date.now() + 1).toString();
        let assistantText = "";

        const groq = optionsRef.current?.getGroqConfig?.();
        if (groq && groq.apiKey) {
            const allowed = optionsRef.current?.onBeforeExternalSend?.() ?? true;
            if (!allowed) {
                setChatMessages(prev => [...prev, { id: assistantMsgId, role: 'model', text: 'Odeslání obsahu externí AI bylo zrušeno.' }]);
                setIsChatLoading(false);
                return;
            }
            try {
                const answer = await chatCompletion(buildChatMessages(currentInput, findRelevantNotes(currentInput, allNotes)), groq.apiKey, groq.model);
                setChatMessages(prev => [...prev, { id: assistantMsgId, role: 'model', text: answer }]);
            } catch (error) {
                console.error("Chat error:", error);
                setChatMessages(prev => [...prev, { id: assistantMsgId, role: 'model', text: error instanceof Error ? error.message : 'Komunikace s AI selhala.' }]);
            } finally {
                setIsChatLoading(false);
            }
            return;
        }

        // Inicializace session pokud neexistuje
        if (!aiSessionRef.current) {
            aiSessionRef.current = initializeChatWithNotes(allNotes);
        }

        try {
            const stream = aiSessionRef.current.sendMessageStream(currentInput);
            
            // Přidáme prázdnou zprávu asistenta, kterou budeme plnit
            setChatMessages(prev => [...prev, { id: assistantMsgId, role: 'model', text: "" }]);

            for await (const chunk of stream) {
                assistantText += chunk.text;
                setChatMessages(prev => prev.map(msg => 
                    msg.id === assistantMsgId ? { ...msg, text: assistantText } : msg
                ));
            }
        } catch (error) {
            console.error("Chat error:", error);
            setChatMessages(prev => [...prev, { 
                id: (Date.now() + 2).toString(), 
                role: 'model', 
                text: "Omlouvám se, ale došlo k chybě při komunikaci s AI." 
            }]);
        } finally {
            setIsChatLoading(false);
        }
    };

    return {
        isChatMode, setIsChatMode, chatMessages, setChatMessages, 
        chatInput, setChatInput, isChatLoading, setIsChatLoading, handleSendChatMessage
    };
}
