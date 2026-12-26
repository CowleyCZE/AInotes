# Opravy a plán vývoje – AInotes
Poslední aktualizace: 2026-12-26 (body 1–16 hotovo a přesunuty do archivu; bod 17 rozpracován)  
Legenda: [ ] nehotovo | [~] rozpracováno | [x] hotovo  
Priority: P1 kritické pro funkční a bezpečný základ | P2 důležité | P3 následná vylepšení

## Cíl a rozsah

AInotes bude bezplatný osobní zápisník informací pro jednotlivé projekty. U projektu bude možné ukládat běžné údaje, API klíče, cesty ke složkám, webové adresy, GitHub repozitáře, poznámky a plány. Hodnoty půjde pohodlně zkopírovat, webové odkazy otevřít jedním kliknutím. Aplikace zachová ukládání textů písní a současný pracovní postup pro výběr a zobrazení více textů vedle sebe.

Základní práce nesmí vyžadovat placenou službu, účet AI ani síťové připojení. Data zůstávají lokálně v zařízení a uživatel je může zálohovat a obnovit. Gemini API ani Gemini SDK se používat nebudou. AI je volitelný doplněk; pokud se přidá, použije se Groq po výslovném nastavení uživatelem a aplikace musí plně fungovat i bez něj. Rozsáhlejší rozvoj psaní písní, analýzy rýmů a AI skladatelských funkcí je pozastaven; běžná správa a porovnávání uložených textů písní zůstává součástí cíle.

## Souhrn

Současná aplikace již má poznámky ukládané v prohlížeči a studio umí pracovat s více texty, ale chybí jí model samostatných projektů, bezpečný trezor pro tajné údaje a export/import dat. Stávající AI integrace obsahuje Gemini i Ollamu; Gemini volání neodpovídají nainstalovanému SDK a některé části UI jsou nefunkční. Plán níže je závazný aktivní rozsah; původní audit je zachován v opravy-archiv.md a jeho staré priority nejsou automatickým plánem práce.

## Akceptační podmínky dokončení

- [ ] Lze vytvořit, upravit, přejmenovat a smazat projekt a v přehledu mezi projekty přepínat.
- [ ] Každý projekt umí uchovat pojmenované údaje různých typů: běžný text, tajný údaj/API klíč, cesta, URL/GitHub adresa; uživatel může přidat vlastní údaje.
- [ ] Běžný údaj lze zkopírovat jedním kliknutím; tajný údaj je ve výchozím stavu skrytý, lze jej po odemčení zobrazit či zkopírovat a aplikace zobrazí srozumitelnou zpětnou vazbu.
- [ ] Bezpečná HTTP/HTTPS adresa jde otevřít jedním kliknutím. Neplatné nebo nebezpečné protokoly se neotevírají.
- [ ] V projektu lze vytvářet a upravovat poznámky a plány včetně textů písní.
- [ ] Lze vybrat a současně zobrazit/porovnat více uložených textů písní v existujícím Studiu; při návratu zůstávají texty i jejich obsah zachované.
- [ ] Data přežijí obnovení aplikace; uživatel může vytvořit zálohu a obnovit ji bez ztráty projektů a záznamů.
- [ ] Aplikace se nespolehne na Firebase, Gemini ani placené API pro základní funkce; bez Groq klíče nejsou základní obrazovky blokované.
- [ ] Produkční build, typová kontrola, lint a testy projdou. Kritické scénáře projektů, kopírování/otevírání, trezoru, zálohy a více textů mají ověřovací testy.
- [ ] Návod popisuje instalaci/spuštění, lokální uložení, zálohování a omezení: data se bez exportu automaticky nesynchronizují mezi zařízeními.

## Aktivní body

> Hotové body a historický audit jsou archivované v [opravy-archiv.md](opravy-archiv.md). V tomto souboru zůstávají jen otevřené položky s prioritou a stavem; novou položku přidej jako `### N. [ ] Název (P1–P3, typ: …)` se stavem [ ]/[~]/[x] a po dokončení ji přesuň do archivu s datem dokončení.

### 17. [~] Nahradit Tailwind CDN lokální instalací (P1, typ: chyba kódu)
- Soubor/funkce: `index.html`, `index.tsx`, nový `index.css`, `vite.config.ts`, `package.json`
- Popis problému: Tailwind utility tříd se načítají skriptem z `https://cdn.tailwindcss.com`, takže základní vzhled i použitelnost závisí na síťovém připojení, což odporuje cíli „základ nesmí vyžadovat síťové připojení“; CDN skript také není určen pro produkci a zpomaluje start.
- Navržené řešení: nainstalovat `tailwindcss` + `@tailwindcss/vite` (v4, zdarma), přidat `index.css` s `@import "tailwindcss"`, importovat jej v `index.tsx`, zapojit plugin do `vite.config.ts` a odstranit CDN skript z `index.html`. Obsah detekuje v4 automaticky; žádné tailwind.config není nutné.
- Ověření: `npm install`, `npm run verify` (tsc, lint, testy, build) exit code 0; v sestaveném CSS jsou použité utility třídy; ruční kontrola, že aplikace na `http://localhost:3000` vypadá a chová se stejně i při vypnutém internetu (vyvíjející se drobné vizuální rozdíly v4 proti CDN oznámit).
- Závislosti: žádné
- Poznámka po dokončení: nevyplněno
