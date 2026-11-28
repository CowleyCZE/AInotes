# Dokumentace testů projektu AInotes

Projekt používá **Vitest** a **React Testing Library** pro zajištění stability a správné funkčnosti klíčových modulů. Testy běží kompletně offline – externí API (Groq, Ollama) jsou vždy mockovaná.

## Struktura testů

1.  **Unit testy služeb (`tests/`)**: čistá logika a integrace s API (pomocí mocků).
2.  **Hook testy (`hooks/*.test.ts`)**: stavová logika Reactu a persistence v `localStorage`.
3.  **Komponentové testy (`tests/*.test.tsx`)**: klíčové uživatelské cesty v UI.

### Seznam testovacích souborů

| Soubor | Co testuje |
| :--- | :--- |
| `tests/utils.test.ts` | Formátování dat, normalizace názvů, seskupování poznámek. |
| `tests/projectStorage.test.ts` | Verzovaný workspace, migrace legacy dat, opravy nevalidních dat. |
| `tests/useProjects.test.ts` | CRUD projektů, typované položky, validace, trezor a migrace tajných údajů. |
| `tests/ProjectComponents.test.tsx` | ProjectList a ProjectView (položky, maskování, trezor, záloha, AI panel). |
| `tests/backup.test.ts` | Export/import zálohy, validace, duplicitní import, kvóta s rollbackem, tajné údaje. |
| `tests/vault.test.ts` | Šifrování/dešifrování, canary, perzistence trezoru. |
| `tests/entryActions.test.ts` | Kopírování, bezpečné URL, otevírání odkazů. |
| `tests/globalSearch.test.ts` | Hledání napříč projekty, diakritika, filtry, vyloučení tajných hodnot. |
| `tests/GlobalSearchPanel.test.tsx` | Panel hledání – výsledky, navigace, nezobrazení tajných hodnot. |
| `tests/SimpleMarkdownRenderer.test.tsx` | Markdown, interní odkazy, sanitizace HTML (skripty, javascript:, handlery). |
| `tests/SongwriterStudio.test.tsx` | Zobrazení více textů vedle sebe, placeholder chybějících textů. |
| `tests/geminiService.test.ts` | Ollama operace (zpracování poznámek, propojování, chat session) s mockovaným fetch. |
| `tests/groqService.test.ts` | Groq klient – autorizace, chyby 401/429, sestavení promptů, ověření klíče. |
| `hooks/useNotes.test.ts` | Správa poznámek, ukládání, přiřazení projektu, ošetření kvóty. |
| `hooks/useChat.test.ts` | Chat, historie zpráv, AI odpovědi (mock session). |
| `hooks/useMusicStudio.test.ts` | Výběr textů per projekt, migrace klíčů, synchronizace scrollu. |
| `hooks/useAI.test.ts` | Volitelný AI provider, klíč v trezoru, potvrzení externího odeslání. |
| `hooks/useUI.test.ts` | Přepínání sekcí, focus mode. |

## Jak spouštět testy

Všechny příkazy spouštěj z adresáře projektu.

### Kompletní ověření (doporučeno před odevzdáním)

```bash
npm run verify
```

Spustí `tsc --noEmit`, ESLint, všechny testy a produkční build.

### Jednorázové spuštění testů

```bash
npm test -- --run
```

### Vývojový režim (watch mode)

```bash
npm test
```

## Důležité poznámky pro vývoj

*   **Mockování:** Pro služby vyžadující externí API (Groq, Ollama) vždy používej `vi.mock` nebo `vi.stubGlobal('fetch', ...)`. Nikdy nespouštěj testy proti reálným službám ani s reálnými klíči.
*   **localStorage:** Hook testy si nastavují vlastní Storage mocky (např. s limitem kvóty pro testování selhání zápisu).
*   **Async/Act:** Při testování hooků s asynchronními operacemi vždy používej `await act(async () => { ... })`.
*   **Vstupní data:** Testy pracují jen s lokálními mocky – žádné Firebase, žádné reálné trezory ani účty.
