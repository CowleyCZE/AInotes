# AI-INSTRUKCE.md – Chytrý Zápisník AI

## 1. O projektu

**Název:** Chytrý Zápisník AI (v rozhraní také Studio Notes; repozitář AInotes).  
**Účel:** Webová aplikace pro správu a filtrování poznámek, tvorbu textů písní, jejich analýzu a chat nad poznámkami. Aplikace ukládá poznámky do `localStorage`; obsahuje také Firebase službu, jejíž napojení do hlavního toku je v seznamu oprav. AI volání míří na Google Gemini nebo lokální Ollamu.  
**Kořen projektu:** `/home/cowley/Documents/Github/AInotes`  
**Repozitář:** `https://github.com/CowleyCZE/AInotes.git`

**Technologie podle manifestu:** React `^19.2.0`, TypeScript `~5.8.2`, Vite `^6.2.0`, Vitest `^4.1.1`, ESLint `^9.39.3`, Firebase `^12.6.0`, `@google/genai` `^1.29.1`, Fuse.js `^7.1.0`, React Markdown `^10.1.0`, rehype-raw `^7.0.0` a remark-gfm `^4.0.1`. Tailwind utility třídy se aktuálně načítají CDN skriptem v `index.html`, není v `package.json`. Vite je nastaven na portu 3000. `server_bridge.js` je samostatný Node HTTP proces na portu 3005. `start_app.sh` je určený pro Termux a obsahuje pevnou cestu `/data/data/com.termux/files/home/projects/AInotes`.

**Struktura a vstupní body:**

- `index.html` a `index.tsx`: HTML a vstupní bod React aplikace.
- `App.tsx`: hlavní obrazovka, navigace, seznam poznámek, chat a studio.
- `components/`: UI komponenty včetně `NoteView`, `ChatView`, `SongwriterStudio` a `SimpleMarkdownRenderer`.
- `hooks/`: stav aplikace a logika poznámek, chatu, nahrávání zvuku, UI a studia.
- `services/`: Gemini/Ollama integrace, Firebase služba a pomocné funkce.
- `tests/` a `hooks/*.test.ts`: Vitest testy; `setupTests.ts` inicializuje testovací prostředí.
- `types.ts`: sdílené typy; `vite.config.ts`, `tsconfig.json`, `eslint.config.js`: konfigurace nástrojů.
- Dokumentace: `README.md`, `DOKUMENTACE_FUNKCI.md`, `DOKUMENTACE_TESTU.md`, `BEZ_AI_A_NAVRHY.md`, `GEMINI.md`, `MCP_PLAYWRIGHT_SETUP.md`.

## 2. Příkazy projektu

Spouštěj z `/home/cowley/Documents/Github/AInotes`.

- Instalace závislostí: `npm install`
- Vývojový server: `npm run dev` (Vite, port 3000)
- Produkční sestavení: `npm run build`
- Náhled sestavení: `npm run preview` (po `npm run build`)
- Jednorázové testy: `npm test -- --run`
- Testy ve watch režimu: `npm test`
- Lint: `npm run lint`
- Samostatná typová kontrola: `npx tsc --noEmit` (v auditu 2026-11-28 skončila chybou: 21 TypeScript chyb)
- Termux spouštěč: `bash start_app.sh` pouze v odpovídajícím Termux prostředí s uvedenou pevnou cestou a nainstalovanou Ollamou.

**Ověření funkčnosti:** `npm run dev` musí spustit Vite na `http://localhost:3000`; aplikace má zobrazit poznámky po načtení lokálního stavu. Produkční příkaz je `npm run build`. V auditu 2026-11-28 build prošel s upozorněním na JS chunk 660.84 kB; `npm test -- --run` prošel (42 testů, 1 přeskočen); `npm run lint` skončil úspěšně s 9 varováními; `npx tsc --noEmit` neprošel (21 chyb). Tyto výsledky jsou auditní snímek, příkazy spouštěj znovu nad aktuálními soubory před závěrem o stavu.

## 3. Základní nastavení práce

Pracuj s aktuálními soubory z disku a aktuálním stavem Git repozitáře, ne ze zastaralé paměti. Cílem je maximální autonomie a minimum komunikace; kapacitu věnuj analýze a opravám. Piš česky včetně poznámek a dokumentace. Neprováděj destruktivní příkazy ani zápisy do produkčních služeb. Testy proti externím službám nahrazuj mocky; reálné Firebase, Gemini ani Ollama účty či přihlašovací údaje nepředpokládej.

## 4. Postup práce s `opravy-todo.md`

1. Přečti `/home/cowley/Documents/Github/AInotes/opravy-todo.md` celý.
2. Najdi naposledy označený bod `[x]` nebo `[~]` a ověř podle aktuálního kódu a vhodných testů, že je skutečně hotový. Stav v souboru sám o sobě není důkaz.
3. Pokud tento bod není hotový, dokonči ho. Pokud je hotový, pokračuj dalším bodem `[ ]` v pořadí priority a závislostí.
4. Po dokončení změny označ bod `[x]`, doplň „Poznámku po dokončení“ a aktualizuj datum. Neoznačuj bod jako hotový bez ověření.
5. Nový, dosud neuvedený problém přidej jako samostatný bod se správnou prioritou, typem, souborem/funkcí, popisem, konkrétním řešením, ověřením, závislostmi a poznámkou po dokončení. Zachovej stávající body i jejich stav a před přidáním ověř duplicitu.
6. Pokračuj, dokud jsou proveditelné body nebo dokud nenarazíš na úkol vyžadující externí či fyzický zásah.

## 5. Eskalace úkolů, které AI sama nezvládne

Nikdy neskonči pouze větou „to nemůžu“. Pokud je úkol proveditelný v terminálu, vytvoř kompletní samostatný prompt v bloku `### PROMPT PRO CLI AI` až `### KONEC PROMPTU`. Uveď absolutní cestu projektu, kontext, kroky, ověření úspěchu a požadavek zachytit stdout i stderr a vrátit krátké shrnutí.

Pokud úkol vyžaduje GUI, účet, externí službu nebo fyzickou akci, vytvoř začátečnický postup v bloku `### NÁVOD KROK ZA KROKEM` až `### KONEC NÁVODU`. Každý krok musí uvést přesnou akci, očekávaný výsledek, řešení běžné chyby, jasný znak úspěchu a požadavek poslat výsledek zpět.

**Příklad CLI promptu pro tento projekt:**

### PROMPT PRO CLI AI
Pracuj v projektu `/home/cowley/Documents/Github/AInotes`. Ověř a oprav TypeScript chyby uvedené příkazem `npx tsc --noEmit`, aniž bys měnil nesouvisející funkce. Nejprve přečti `opravy-todo.md` a dotčené aktuální soubory; změny omez na odpovídající bod. Po úpravě spusť `npx tsc --noEmit`, `npm test -- --run` a `npm run build`. Zachyť stdout i stderr všech příkazů a vrať krátké shrnutí změněných souborů, výsledků a případných nevyřešených chyb.
### KONEC PROMPTU

**Příklad návodu pro projektové GUI:**

### NÁVOD KROK ZA KROKEM
1. Otevři prohlížeč a přejdi na `http://localhost:3000` po spuštění `npm run dev` v projektu `/home/cowley/Documents/Github/AInotes`. Očekávaný výsledek: zobrazí se aplikace Studio Notes. Pokud stránka nejde otevřít, ověř v terminálu, že Vite běží a nehlásí chybu portu 3000.
2. V levém panelu zvol „Nová Poznámka“, zadej krátký titulek a obsah a ulož změnu. Očekávaný výsledek: poznámka se objeví v seznamu; při obnovení stránky zůstane dostupná z lokálního úložiště stejného prohlížeče.
3. Pokud se výsledek liší, pošli přesné znění chyby z konzole prohlížeče a terminálu. Úspěch potvrzuje zobrazená a po obnovení zachovaná poznámka.
### KONEC NÁVODU

## 6. Rozhodovací tabulka

| Situace | Postup |
| --- | --- |
| Změna kódu, analýza, test nebo konfigurace dostupná lokálně | Zvládneš sám: proveď autonomně a ověř. |
| Příkaz v terminálu, který vyžaduje jiné prostředí nebo nedostupný nástroj | Připrav samostatný prompt pro CLI AI. |
| GUI, fyzická akce, externí služba nebo účet | Připrav návod pro začátečníka; nepředstírej provedení. |

## 7. Komunikační zásady

Nepřidávej nevyžádaná shrnutí práce, omluvy ani průběžné úvahy. Neodhaduj neznámý kontext: nejprve hledej v souborech projektu. Pokud potřebná informace chybí, pokračuj v nezávislé práci a zeptej se pouze na skutečně blokující údaj. Prompty a návody vždy uveď jako samostatný kopírovatelný blok.

## 8. Pravidla kvality

Po každé změně ověř odpovídající chování testem, buildem, typovou kontrolou nebo kontrolou kódu. Neměň nic mimo rozsah řešeného bodu bez záznamu v `opravy-todo.md`. Před rozsáhlou změnou vytvoř Git commit nebo zálohu; nepřepisuj existující uživatelské změny. Ověř současně bezpečnost, chybové stavy a dopad na uložená data. Pokud příkaz selže, uveď skutečný výstup a nepovažuj samotnou přítomnost testu za důkaz funkčnosti.

## 9. Specifika projektu

- Hlavní perzistence je v současném kódu `localStorage`; dokumentace popisující automatickou synchronizaci do Firestore neodpovídá napojení v `hooks/useNotes.ts`. Firebase služba ukládá do cesty `public/shared/...`; před zapojením je nutné řešit autentizaci a pravidla přístupu.
- `services/geminiService.ts` obsahuje Gemini i Ollama logiku. Aktuální volání `getGenerativeModel` neodpovídá balíčku `@google/genai`; Gemini operace mohou selhat a část funkcí přechází na Ollamu. Hlasový přepis vyžaduje Gemini klíč.
- `VITE_GEMINI_API_KEY` je klientská proměnná a její obsah se nesmí považovat za tajný. Nezapisuj skutečné klíče do repozitáře, logů, testů ani dokumentace.
- `components/SimpleMarkdownRenderer.tsx` používá `rehype-raw`; obsah poznámek je nedůvěryhodný vstup. Zachovej bezpečné vykreslování a nepovoluj nebezpečné HTML bez sanitizace.
- Před úpravami ověř sjednocení `Note.type` (`text` nebo `lyric`), protože komponenta NoteView a služby mají historické rozdíly.
- `server_bridge.js` spouští systémové `pkill` a momentálně naslouchá bez omezení rozhraní; nespouštěj jej jako součást běžného ověření.
- Testy používají Vitest, jsdom a React Testing Library. Dokumentace testů obsahuje tvrzení, která je nutné ověřit proti aktuálním souborům.
- Zvláštní priorita podle aktuálního auditu: ověřené typové chyby, bezpečnost rendereru a Gemini klíče, veřejná Firestore cesta, nefunkční AI volání a nefunkční handlery UI. Neprováděj změny mimo explicitní úkol v `opravy-todo.md`.
