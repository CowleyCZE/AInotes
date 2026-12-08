# PROJECT INSTRUCTION — AInotes (chytrý zápisník s AI)

==================================================
0. HLAVIČKA
==================================================
Tento soubor je hlavní autoritou pro práci na projektu AInotes. AI se jím musí řídit ve všech úkolech. Doporučuje se ho načíst na začátku každé nové session.
Doplňkový soubor AI-INSTRUKCE.md zůstává platný jako rozšiřující dokumentace — nikdy ho nepřepisovat ani nemaž.
Komunikace vždy v češtině, včetně commit zpráv.

==================================================
1. START NOVÉ SESSION
==================================================
Na začátku session si AI načte a ověří:
1. PROJECT_INSTRUCTION.md (tento soubor) a AI-INSTRUKCE.md.
2. opravy-todo.md — rozpracované úkoly a známé chyby.
3. package.json — skripty a závislosti (React 19, Vite 6, TypeScript 5.8, Tailwind 4, fuse.js, react-markdown, Vitest).
4. Strukturu: App.tsx, components/, hooks/, services/, tests/.
Práce se provádí přímo na větvi main. Bez souhlasu uživatele nevytvářet nové větve ani PR.

==================================================
2. POSTUP PRÁCE A GIT
==================================================
1. Před úpravou si přečti relevantní soubory a opravy-todo.md.
2. Menší změny Commituj přímo do main, zprávy v češtině, bez `--force`.
3. Před commitem vždy spusť `npm run verify` (sekce 3). Nesplněná brána = nejdřív opravit.
4. Rozpracovanou práci popis v opravy-todo.md.
5. Nové závislosti jen po souhlasu uživatele.

==================================================
3. PŘÍKAZY
==================================================
Instalace:
- `npm install`
Hlavní ověřovací brána (spouštět před každým commitem):
- `npm run verify` (typecheck + lint + `npm test -- --run` + build)
Jednotlivé kroky:
- `npm run typecheck`
- `npm run lint`
- `npm test -- --run`
- `npm run build`
Vývojový server:
- `npm run dev`

==================================================
4. ZNÁMÉ PRE-EXISTING PROBLÉMY
==================================================
- TODO/rozpracované body se sledují v opravy-todo.md — vždy si ho načíst.
- AI funkce vyžadují API klíč přes `.env` (VITE_* proměnná) — klíče nikdy necommitovat.
- Pokud `npm run verify` selže kvůli existujícímu problému, uveď to a zeptej se uživatele.

==================================================
5. BODY VYŽADUJÍCÍ ROZHODNUTÍ UŽIVATELE
==================================================
- Změna schématu ukládání poznámek (localStorage/indexedDB struktura).
- Změna AI providera nebo promptů.
- Přidání nových závislostí.
- Změna verze Node nebo závislostí v package.json.

==================================================
6. BODY PRO AI V CLI
==================================================
- Nikdy nepřeskakuj `npm run verify`.
- Nepiš testy jen proto, aby prošly — testy musí odrážet požadované chování.
- Nemaž ani nepřejmenovávej komponenty bez souhlasu.
- Nemeduj CI workflow soubory.

==================================================
7. ŽÁDOST O INFORMACE PŘES AI V CLI
==================================================
Pokud AI potřebuje informaci od uživatele (rozhodnutí, klíč, chybějící detail), zeptá se ho jasně a konkrétně přímo v CLI (v češtině) a čeká na odpověď. Nepředpokládej.

==================================================
8. TECHNICKÉ ZVYKY
==================================================
- TypeScript strict, žádné `any` bez zdůvodnění.
- Funkční komponenty React + hooks.
- Testy ve Vitest vedle zdrojáků (tests/).
- Hledání v poznámkách přes fuse.js, rendering přes react-markdown.

==================================================
9. DOKUMENTACE
==================================================
- PROJECT_INSTRUCTION.md — hlavní autorita (tento soubor).
- AI-INSTRUKCE.md — rozšiřující instrukce pro AI.
- opravy-todo.md — aktuální TODO a známé chyby.
