# AInotes (Chytrý Zápisník)

Lokální aplikace pro osobní poznámky a přehled o projektech: API klíče, cesty, URL, repozitáře, poznámky i texty písní. **Všechna data zůstávají lokálně v prohlížeči** – žádné účty, žádný cloud, plná funkčnost bez internetu a bez AI.

## Hlavní vlastnosti

*   **Projekty:** Vlastní projekty s typovanými údaji – text, tajný údaj, cesta, URL, vlastní typ. Kopírování na jedno kliknutí, bezpečné otevírání odkazů (jen http/https).
*   **Trezor:** Tajné údaje lze šifrovat (AES-GCM, PBKDF2) pod hlavním heslem. Bez odemčení se zobrazují jen maskovaně.
*   **Poznámky:** Kategorie, tagy, historie verzí (undo), Markdown se sanitizací, interní odkazy `[[id|Název]]`, přiřazení poznámky k projektu.
*   **Studio textů:** Více textů písní vedle sebe se synchronizovaným scrollováním, výběr textů per projekt.
*   **Globální hledání:** Fulltext napříč projekty, položkami i poznámkami včetně hledání bez diakritiky. Tajné hodnoty se do indexu nikdy nedostávají.
*   **Záloha a obnova:** Export/import kompletní zálohy všech dat (JSON) s validací a potvrzením před přepsáním; při chybě kvóty se původní data obnoví.
*   **AI jen volitelně:** Aplikace je plně použitelná bez AI. Volitelně lze zapnout **Groq** (externí služba, klíč se ukládá šifrovaně v trezoru, před odesláním obsahu se vždy ptá) nebo použít lokální **Ollamu** pro chat.

## Použité technologie

*   **Frontend:** React 19, TypeScript, Tailwind CSS, Vite
*   **Úložiště:** `localStorage` (verzovaný workspace `ainotes_workspace_v1`, atomické zápisy)
*   **Hledání:** Fuse.js
*   **AI (volitelné):** Groq API nebo lokální Ollama

## Instalace a spuštění

```bash
npm install
npm run dev
```

Vývojový server běží na portu 3000. Žádné API klíče ani `.env` nejsou potřeba.

## Ověření a build

```bash
npm run verify
```

Spustí typovou kontrolu, ESLint, všechny testy (Vitest) a produkční build. Jednotlivě: `npm run typecheck`, `npm run lint`, `npm test -- --run`, `npm run build`, `npm run preview`.

## Struktura dat (localStorage)

*   `ainotes_workspace_v1` – projekty, položky, aktivní projekt
*   `ainotes_notes` – poznámky (s `projectId`), `ainotes_categories` – kategorie
*   `ainotes_vault_v1` – šifrovaný trezor (salt, canary, šifrované záznamy)
*   `ainotes_chat`, `ainotes_composition` a další – chat, stav studia, nastavení

Kompletní záloha zahrnuje všechna `ainotes_*` data (mimo motiv vzhledu); trezor se obnoví uzamčený a tajné údaje jsou k dispozici až po zadání hlavního hesla.
