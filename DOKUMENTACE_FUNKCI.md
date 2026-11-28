# Detailní popis funkcí aplikace AInotes

Aplikace je navržena tak, aby **plně fungovala bez AI, bez účtů a bez internetu**. Všechna data zůstávají v `localStorage` prohlížeče. AI je výhradně volitelný doplněk.

## 1. Projekty a typované údaje

*   **Projekty:** Vytváření, přejmenování, mazání (poslední projekt nelze smazat), aktivní projekt se pamatuje.
*   **Typované položky:** text, tajný údaj (secret), cesta, URL, vlastní typ. Validace vstupů (neprázdný popisek i hodnota, vlastní typ vyžaduje název, URL musí být http/https).
*   **Kopírování:** Jedním kliknutím do schránky (s fallbackem pro starší prohlížeče).
*   **Otevírání odkazů:** Jen bezpečné http/https URL, vždy v nové záložce s `rel="noopener noreferrer"`.
*   **Poznámky projektu:** Přehled poznámek přiřazených k projektu; poznámka se projektu přiřazuje v jejím záhlaví. Nové poznámky a texty se razí aktivním projektem.

## 2. Trezor (šifrování tajných údajů)

*   Nastavení hlavního hesla: AES-GCM s klíčem odvozeným přes PBKDF2-SHA-256 (150 000 iterací).
*   Ověření hesla kanárkovým záznamem; odemknutí/zamknutí na vyžádání.
*   Tajné položky se po odemčení automaticky migrují do šifrované podoby (`vault:<id>` odkazy), v localStorage nikdy nejsou v otevřeném textu.
*   Bez odemčení se hodnoty zobrazují maskovaně; odkrytí a kopírování proběhne až po dešifrování.

## 3. Poznámky

*   Kategorie (strom), tagy, fulltext v poznámkách (Fuse.js).
*   Markdown rendering (GFM, tabulky, kód) se **sanitizací** – `javascript:` odkazy, `<script>` a event handlery jsou odstraněny.
*   Interní odkazy `[[id|Název]]` přepínají mezi poznámkami.
*   Historie posledních 10 verzí obsahu s možností návratu (undo).
*   Ukládání chráněné proti chybě kvóty – při selhání zápisu data v aplikaci zůstávají a zobrazí se hláška.

## 4. Studio textů (Songwriter Studio)

*   Výběr více lyric poznámek a jejich zobrazení vedle sebe.
*   Synchronizované scrollování (podle procent, odstavců nebo řádků).
*   Výběr textů pro studio je uložen per projekt.

## 5. Globální vyhledávání

*   Fulltext přes názvy a popisky projektů, položky a poznámky napříč projekty.
*   Hledání odpouští diakritiku (např. „webova“ najde „Webová“).
*   Filtr typu výsledků (Projekty / Poznámky / Položky).
*   **Tajné hodnoty se do indexu ani výsledků nikdy nedostávají** – u secret položek se hledá jen popisek.
*   Tlačítko pro návrat na poslední otevřený projekt.

## 6. Záloha a obnova

*   Export kompletní zálohy (JSON, formát `ainotes-backup` v1): projekty, položky, poznámky, kategorie, chat, texty, kompozice, trezor.
*   Upozornění, pokud záloha obsahuje tajné údaje v otevřeném textu (trezor není nastaven/odemčený); šifrované tajné údaje se exportují výhradně jako `vault:` reference.
*   Import s validací souboru a explicitním potvrzením přepsání; při selhání zápisu (kvóta) se původní data obnoví.
*   Trezor se po importu obnoví uzamčený – obsah je dostupný až s hlavním heslem.

## 7. AI (pouze volitelně)

### A. Groq (externí služba)
*   Výchozí stav je „Bez AI“ – Groq se musí explicitně zapnout v sekci Projekt → AI asistent.
*   API klíč se zadává v aplikaci; s odemčeným trezorem se ukládá zašifrovaně, bez trezoru zůstává jen v paměti do restartu. Nikdy se nedává do `.env`/bundle.
*   Před každým odesláním obsahu externí službě se zobrazí potvrzení s informací o limitech tarifu.
*   Funkce: rychlé akce nad vybraným textem (shrnutí, oprava gramatiky, překlad do EN), AI reorganizace poznámky, Smart Append, Deep Lyric Scan, chat.

### B. Lokální Ollama
*   Chat (Studio Context Chat) může běžet nad lokální Ollamou (localhost:11434) bez jakéhokoli klíče.
*   Bez běžící Ollamy chat jen vypíše chybu – zbytek aplikace funguje normálně.

## 8. Spolehlivost

*   Atomické zápisy (`writeJsonAtomic`) přes dočasný klíč – při chybě zůstávají původní data zachována.
*   Verzované schéma workspace s automatickou migrací starších dat.
*   Ověření kvality: `npm run verify` (typy, ESLint, testy, build) – vše běží bez externích API, CI na GitHub Actions.
