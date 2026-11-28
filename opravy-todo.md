# Opravy a plán vývoje – AInotes
Poslední aktualizace: 2026-11-28 (bod 1–16 hotovo; bod 17 rozpracován)  
Legenda: [ ] nehotovo | [~] rozpracováno | [x] hotovo  
Priority: P1 kritické pro funkční a bezpečný základ | P2 důležité | P3 následná vylepšení

## Cíl a rozsah

AInotes bude bezplatný osobní zápisník informací pro jednotlivé projekty. U projektu bude možné ukládat běžné údaje, API klíče, cesty ke složkám, webové adresy, GitHub repozitáře, poznámky a plány. Hodnoty půjde pohodlně zkopírovat, webové odkazy otevřít jedním kliknutím. Aplikace zachová ukládání textů písní a současný pracovní postup pro výběr a zobrazení více textů vedle sebe.

Základní práce nesmí vyžadovat placenou službu, účet AI ani síťové připojení. Data zůstávají lokálně v zařízení a uživatel je může zálohovat a obnovit. Gemini API ani Gemini SDK se používat nebudou. AI je volitelný doplněk; pokud se přidá, použije se Groq po výslovném nastavení uživatelem a aplikace musí plně fungovat i bez něj. Rozsáhlejší rozvoj psaní písní, analýzy rýmů a AI skladatelských funkcí je pozastaven; běžná správa a porovnávání uložených textů písní zůstává součástí cíle.

## Souhrn

Současná aplikace již má poznámky ukládané v prohlížeči a studio umí pracovat s více texty, ale chybí jí model samostatných projektů, bezpečný trezor pro tajné údaje a export/import dat. Stávající AI integrace obsahuje Gemini i Ollamu; Gemini volání neodpovídají nainstalovanému SDK a některé části UI jsou nefunkční. Plán níže je závazný aktivní rozsah; původní audit je zachován v archivu na konci souboru a jeho staré priority nejsou automatickým plánem práce.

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

### 1. [x] Odstranit Gemini a definovat volitelný bezplatný režim (P1, typ: vylepšení)
- Soubor/funkce: `package.json`, `package-lock.json`, `services/geminiService.ts`, `vite.config.ts`, `.env.example`, AI volání v `hooks/` a `components/`
- Popis problému: aplikace inicializuje Gemini z `VITE_GEMINI_API_KEY`, ale uživatel nechce Gemini API; SDK volání navíc nyní selhávají. AI není podmínkou pro základní zápisník.
- Navržené řešení: odstranit Gemini SDK, Gemini klíč z konfigurace a Gemini-specific fallback. Základní funkce nesmí při chybějícím AI nastavení padat ani zobrazovat nefunkční ovládání. Nechat Groq jako samostatný volitelný pozdější bod č. 13; nevolat žádné AI automaticky.
- Ověření: `rg` nenajde aktivní Gemini importy, klíče ani volání; build a testy fungují bez `.env` a bez síťových AI služeb.
- Závislosti: žádné
- Poznámka po dokončení: 2026-11-28 – Ověřeno nad aktuálním kódem: `rg -i gemini` v services/hooks/components/App.tsx/types.ts/package.json/.env.example nenajde žádné Gemini importy, klíče ani volání (zůstává jen historický název souboru geminiService.ts s čistě Ollama logikou). `npm install` bez `.env`, `npx tsc --noEmit`, `npm run lint` (0 chyb), `npm test -- --run` (43 testů ok) i `npm run build` proběhly úspěšně.

### 2. [x] Stabilizovat typy a ověřovací příkazy projektu (P1, typ: chyba kódu)
- Soubor/funkce: `tsconfig.json`, `package.json`, `firebaseConfig.ts`, `components/NoteView.tsx`, `App.tsx`, dotčené testy
- Popis problému: audit 2026-11-28 zjistil 21 chyb `npx tsc --noEmit`; současný `npm run build` typovou kontrolu neprovádí, takže build může projít s chybami. Základní ověření musí fungovat bez konfigurace Firebase/Gemini.
- Navržené řešení: opravit typy skutečně používaného kódu, zrušit nebo izolovat nepoužívanou Firebase konfiguraci dle bodu 3, upravit build/CI tak, aby typová kontrola proběhla před Vite buildem. Sjednotit typy záznamů a komponent s novým datovým modelem.
- Ověření: `npx tsc --noEmit`, `npm run lint`, `npm test -- --run` a `npm run build` úspěšně v čisté instalaci bez tajných proměnných.
- Závislosti: 1, 3
- Poznámka po dokončení: 2026-11-28 – Opraveny všechny typové chyby (App.tsx: onAnalyzeRhyme bez argumentu s výchozím modelem v useMusicStudio; NoteView.tsx: nahrazeno `setEditingContent(prev => …)` hodnotou z props, porovnání s `'music'` sjednoceno na `'lyric'`; tests/geminiService.test.ts: doplněno categoryId a opraven tvar RhymeAnalysis). Vite build nyní spouští `tsc --noEmit` (`build`: `tsc --noEmit && vite build`, přidán skript `typecheck`). Všechny čtyři příkazy proběhly úspěšně bez tajných proměnných.

### 3. [x] Zavést lokální datový model projektů a migraci stávajících záznamů (P1, typ: chybějící funkce)
- Soubor/funkce: `types.ts`, `hooks/useNotes.ts`, `hooks/useMusicStudio.ts`, nový úložný modul, případně `services/firebaseService.ts`
- Popis problému: aktuální model obsahuje poznámky a kategorie, nikoli projekty s vlastními poli; záznamy se ukládají do `localStorage`. Firebase service zapisuje do sdílené cesty a není vhodným výchozím úložištěm pro soukromé projektové údaje.
- Navržené řešení: zavést typy `Project` a `ProjectEntry` s identitou, projektem, štítkem, typem a hodnotou; oddělit tajné hodnoty od běžných polí. Použít lokální úložiště bez povinné služby. Přidat verzovanou, opakovatelnou migraci současných poznámek a lyrics do výchozího projektu tak, aby žádný obsah nezmizel. Odstranit Firebase závislost a mrtvý cloudový kód, pokud není potřeba pro lokální model.
- Ověření: migrační testy ověří, že existující poznámky, historie, kategorie a texty písní přejdou do výchozího projektu beze změny a migrace se při opakovaném startu neduplikuje.
- Závislosti: žádné
- Poznámka po dokončení: 2026-11-28 – Nové typy `Project`, `ProjectEntry`, `WorkspaceData` v types.ts; Note má volitelné `projectId`. Nový modul services/workspaceStorage.ts: verzovaný klíč `ainotes_workspace_v1`, idempotentní migrace legacy `ainotes_notes` do výchozího projektu (projektId se doplní zpět do uložených poznámek), oprava poškozeného/validního workspace. Firebase odstraněn z kódu i z package.json (smazány firebaseConfig.ts, services/firebaseService.ts, tests/firebaseService.test.ts, vyčištěno .env.example). Migrační testy v tests/projectStorage.test.ts (5 testů) ověřují migraci bez ztráty dat, neduplikaci, corrupt vstup i zachování dat při save/load.

### 4. [x] Přidat správu projektů a přehled projektu (P1, typ: chybějící funkce)
- Soubor/funkce: `App.tsx`, nové komponenty `components/ProjectList.tsx` a `components/ProjectView.tsx`, `hooks/`
- Popis problému: aplikace nerozděluje údaje podle samostatných pracovních projektů.
- Navržené řešení: umožnit vytvořit, vybrat, upravit, přejmenovat a smazat projekt; zobrazit jeho zdroje, poznámky a plány. Při mazání projektu nabídnout jasné potvrzení a upozornit na odstraněný obsah. Zajistit použitelný layout na mobilu i desktopu.
- Ověření: UI testy pokryjí vytvoření, přepnutí, úpravu a smazání; po obnovení zůstane vybraný projekt i jeho data konzistentní.
- Závislosti: 3
- Poznámka po dokončení: 2026-11-28 – Nový hook hooks/useProjects.ts (výběr, vytvoření, přejmenování, smazání s ochranou posledního projektu, trvalé uložení) a komponenty components/ProjectList.tsx (postranní seznam s vytvořením/přejmenováním/smazáním přes confirm) a components/ProjectView.tsx (přehled údajů, formulář, poznámky projektu). App.tsx má novou sekci „Projekty“, nové poznámky se váží na aktivní projekt a seznam poznámek filtruje podle něj. UI testy v tests/ProjectComponents.test.tsx a persistenční test v tests/useProjects.test.ts.

### 5. [x] Přidat typované projektové údaje a vlastní položky (P1, typ: chybějící funkce)
- Soubor/funkce: `types.ts`, projektové formuláře a komponenty v `components/`, úložiště
- Popis problému: uživatel potřebuje ukládat API klíče, cesty ke složkám, webové adresy, GitHub repozitáře a další údaje; současný volný text neposkytuje jejich rychlé akce.
- Navržené řešení: u každé položky uchovávat popisek, typ a hodnotu. Připravit typy text, tajný údaj, cesta a URL; dovolit také uživatelské položky. GitHub URL může být běžná HTTPS adresa. Formulář validuje typ, ale neomezuje vlastní poznámky.
- Ověření: testy CRUD pro každý typ a vlastní položky; data jsou vázána na správný projekt i po obnovení.
- Závislosti: 3, 4
- Poznámka po dokončení: 2026-11-28 – Typy položek `text`, `secret`, `path`, `url`, `custom` s volitelným názvem vlastního typu; CRUD v useProjects s validací (povinný popisek/hodnota, vlastní typ vyžaduje název, URL jen http/https). Testy pokrývají CRUD všech typů, vlastní položky, zamítnutí neplatného vstupu a zachování dat po obnovení (tests/useProjects.test.ts). Tajné hodnoty se ve výchozím stavu maskují; plné šifrování zůstává v bodě 6.

### 6. [x] Zabezpečit trezor pro API klíče a citlivé hodnoty (P1, typ: bezpečnost)
- Soubor/funkce: nový modul trezoru, projektové formuláře, úložiště a nastavení
- Popis problému: prosté uložení klíčů do `localStorage` nebo do běžného exportu je vystaví skriptům stejného původu či náhodnému sdílení zálohy.
- Navržené řešení: tajné hodnoty ukládat šifrovaně pomocí Web Crypto API (AES-GCM) s klíčem odvozeným z uživatelského hlavního hesla; heslo ani odemčený klíč neukládat trvale. Ve výchozím stavu hodnotu maskovat. Popsat, že šifrování chrání uložená data v klidu, ne před škodlivým kódem v odemčeném prohlížeči. Export tajných údajů musí být zvlášť chráněn heslem a nesmí se tiše vytvořit v otevřeném textu.
- Ověření: testy ověří šifrování/dešifrování, chybné heslo, zamknutí po obnovení či odhlášení a že uložený záznam neobsahuje čitelný klíč.
- Závislosti: 3, 5
- Poznámka po dokončení: 2026-11-28 – Nový modul services/vault.ts (AES-GCM přes Web Crypto, klíč z hlavního hesla PBKDF2-SHA-256, 150 000 iterací; heslo ani klíč se nikdy neukládají) a hook hooks/useVault.ts (nastavení, odemčení s kontrolním záznamem canary, zamčení, šifrování/dešifrování/mazání). Tajné položky přidané při odemčeném trezoru se ukládají jen jako šifrované reference `vault:<id>` v workspace; při odemčení se stávající otevřené tajné údaje automaticky zašifrují (migrateSecretsToVault). ProjectView má panel trezoru (nastavit/odemknout/zamknout), maskování, odemknutí zobrazení a kopírování jen přes dešifrování. Testy v tests/vault.test.ts (round-trip, chybné heslo, zamčení po reloadu, žádný otevřený text v úložišti) a v tests/useProjects.test.ts. Export celého workspace včetně ochrany tajných údajů heslem zůstává v bodě 10; v současnosti žádná cesta exportu neexistuje, takže se otevřený text tiše neexportuje.

### 7. [x] Implementovat kopírování a bezpečné otevírání URL jedním kliknutím (P1, typ: chybějící funkce)
- Soubor/funkce: komponenty projektových údajů
- Popis problému: hlavní pracovní účel vyžaduje okamžitý přenos hodnoty do schránky a otevření uložených webových adres.
- Navržené řešení: přidat akci kopírování pro text i odemčený tajný údaj, oznámit úspěch/chybu a řešit odmítnuté oprávnění schránky. U URL povolit pouze `https:` a `http:`, otevírat novou kartu s `noopener,noreferrer`; lokální cesty nekonvertovat na URL a předat je ke kopírování.
- Ověření: testy ověří kopírovaný přesný obsah, chybu clipboard API, validní URL a odmítnutí `javascript:`/jiných protokolů; ruční kontrola potvrdí otevření nové karty.
- Závislosti: 5, 6
- Poznámka po dokončení: 2026-11-28 – Nový modul services/entryActions.ts: `copyText` (clipboard API s execCommand fallbackem), `isSafeUrl` (jen http/https) a `openExternalUrl` (window.open s noopener,noreferrer). ProjectView přidal akce kopírování, zobrazení tajného údaje a otevření URL se zpětnou vazbou. Testy v tests/entryActions.test.ts a tests/ProjectComponents.test.tsx ověřují přesný kopírovaný obsah, chybové stavy schránky a odmítnutí `javascript:` a dalších protokolů.

### 8. [x] Zachovat poznámky, plány a texty písní jako obsah projektu (P1, typ: chybějící funkce)
- Soubor/funkce: `types.ts`, `components/NoteView.tsx`, `hooks/useNotes.ts`, projektový přehled
- Popis problému: zápisník musí podporovat volné poznámky, pracovní plány a uložené texty písní; odkládá se jejich AI analýza, nikoli jejich psaní nebo ukládání.
- Navržené řešení: zachovat Markdown editor, historii verzí a typ `lyric`; umožnit každý text a poznámku přiřadit k projektu, vytvořit, upravit, hledat a smazat s potvrzením. Nevyžadovat Gemini ani Groq pro editaci či uložení.
- Ověření: testy ověří vytvoření/editaci/obnovení textu a poznámky, historii a jejich přiřazení k projektu.
- Závislosti: 3, 4
- Poznámka po dokončení: 2026-11-28 – Markdown editor, historie verzí i typ `lyric` zachovány; nová funkce assignNoteToProject v hooks/useNotes.ts a výběr projektu v hlavičce components/NoteView.tsx (přiřazení i odebrání z projektu). Nové poznámky i texty se vytvářejí s projectId aktivního projektu, mazání zůstává s potvrzením. Seznam poznámek, sekce Studia i přehled projektu filtrují podle aktivního projektu. Testy v hooks/useNotes.test.ts ověřují vytvoření s projektem, editaci s historií verzí i přiřazení/odebrání projektu.

### 9. [x] Zachovat a zprovoznit současné zobrazení více textů písní (P1, typ: chyba funkce)
- Soubor/funkce: `App.tsx`, `components/SongwriterStudio.tsx`, `hooks/useMusicStudio.ts`
- Popis problému: uživatel chce vybírat a sledovat více uložených textů souběžně, jako v současném Studiu. Tento požadavek zůstává v rozsahu, i když se pozastavuje vývoj skládání a AI analýzy. Existující výběr ukládá oddělený stav do `localStorage` a může odkazovat na smazané či nepřítomné poznámky.
- Navržené řešení: ponechat výběr více lyric položek a jejich souběžné panely/porovnání; napojit výběr na aktivní projekt a robustní úložiště. Ošetřit prázdné/odstraněné položky, limity layoutu, synchronizované scrollování a zachování editace. Odstranit či skrýt ovládání analýzy rýmů a kompozice, které nejsou v aktivním rozsahu, ale nemazat uložené texty.
- Ověření: UI/integration test vybere alespoň dva texty v jednom projektu, zobrazí je současně, obnoví stránku a ověří stejné přiřazení; smazaný text nezpůsobí pád.
- Závislosti: 3, 4, 8
- Poznámka po dokončení: 2026-11-28 – Výběr textů pro studio je nyní uložený per projekt (klíč `ainotes_selected_songwriter_notes_<projectId>` v localStorage) s migrací starého sdíleného klíče; useMusicStudio přijímá aktivní projekt a selekci automaticky vyprázdní u smazaných textů (pruneNotes volané z App.tsx). SongwriterStudio zobrazuje souběžné panely se synchronizovaným scrollováním; u odstraněného textu se zobrazí placeholder s odebráním místo pádu. Ovládání AI analýzy rýmů, AI modelu a finální kompozice bylo ze Studia odstraněno (uložený obsah kompozice v localStorage zůstává netknut); texty zůstávají čitelné i kopírovatelné. Testy v hooks/useMusicStudio.test.ts a tests/SongwriterStudio.test.tsx.

### 10. [x] Zajistit spolehlivé lokální ukládání a zálohu/obnovu (P1, typ: chyba kódu)
- Soubor/funkce: úložný modul, `hooks/useNotes.ts`, `hooks/useChat.ts`, `hooks/useMusicStudio.ts`
- Popis problému: současné zápisy do `localStorage` mohou selhat kvůli kvótě/zakázanému úložišti; rozdělení dat napříč několika klíči komplikuje konzistenci a přenos mezi zařízeními.
- Navržené řešení: použít vhodné lokální úložiště pro celý workspace, transakční zápis a verzované schéma. Přidat export/import kompletního workspace včetně textů, historií a šifrovaných tajných údajů. Při chybě zachovat data, zobrazit jasnou hlášku a nikdy tiše nepřepsat existující workspace při importu.
- Ověření: testy round-trip export/import, poškozeného souboru, duplicitního importu a kvóty; ručně ověřit restart aplikace. Záloha s trezorem se obnoví pouze s heslem.
- Závislosti: 3, 6, 8, 9
- Poznámka po dokončení: 2026-11-28 – Přidán `services/backup.ts`: export/import kompletní zálohy (`ainotes-backup` v1) všech dat aplikace (workspace s projekty a tajnými údaji, poznámky, kategorie, chat, texty písní, kompozice, obsah zdrojů, trezor), bez klíče motivu. Export před stažením upozorní, pokud záloha obsahuje tajné údaje v otevřeném textu (trezor nenastaven/odemčený); šifrované tajné údaje se exportují výhradně jako `vault:` reference a po obnově zůstává trezor uzamčený (nutné hlavní heslo). Import validuje soubor (JSON, formát, verze ≤ 1, struktura), před přepsáním vyžaduje explicitní potvrzení (nikdy netiše nepřepíše) a při selhání zápisu (kvóta) obnoví snapshot původních dat. Ukládání workspace převedeno na atomický zápis `writeJsonAtomic` (dočasný klíč + přesun, původní data zůstávají při chybě zachována) a persistenční efekt poznámek/kategorií ošetřuje kvótu hláškou bez ztráty dat v aplikaci. Ověřeno: 6 nových testů (`tests/backup.test.ts` – round-trip export/import, poškozený soubor, idempotentní duplicitní import, kvóta s rollbackem, šifrované tajné údaje v exportu, detekce otevřených tajných údajů), celkem 95 testů prochází, `tsc --noEmit` bez chyb, ESLint 0 chyb, produkční build úspěšný.

### 11. [x] Opravit bezpečnost vykreslování poznámek a odkazů (P1, typ: bezpečnost)
- Soubor/funkce: `components/SimpleMarkdownRenderer.tsx`
- Popis problému: renderer používá `rehype-raw` bez sanitizace a vykresluje uživatelský obsah poznámek.
- Navržené řešení: odstranit raw HTML nebo přidat a správně nakonfigurovat sanitizaci; zachovat interní odkazy poznámek a bezpečné běžné Markdown odkazy.
- Ověření: testy ověří, že HTML event handlery a `javascript:` URL nevykonají/nevykreslí aktivní skript, a že interní odkazy stále fungují.
- Závislosti: žádné
- Poznámka po dokončení: 2026-11-28 – Přidána sanitizace raw HTML v `components/SimpleMarkdownRenderer.tsx`: za `rehype-raw` následuje `rehype-sanitize` (nová závislost) s výchozím GitHub schématem. Ověřeno empiricky i testy: `javascript:` URL se z odkazů odstraní (odkaz zůstane jako text bez href), `<script>` a `<iframe>` se nevykreslí, HTML event handlery (`onerror`, `onclick`) se odstraní. Zachováno: interní odkazy poznámek (`[[id|Titul]]` i raw `<a href="#id">`) nadále přepínají poznámky přes `onLinkClick`, bezpečné `http(s)` Markdown odkazy se otevírají externě s `rel="noopener noreferrer"`, GFM tabulky, kód a běžné formátování fungují dál. Nové testy: 4 v `tests/SimpleMarkdownRenderer.test.tsx` (javascript: URL, skripty/event handlery, externí odkaz s noopener, interní raw odkaz), celkem 99 testů prochází, `tsc --noEmit` bez chyb, ESLint 0 chyb, produkční build úspěšný.

### 12. [x] Dokončit funkční ověření a kritické testy uživatelských cest (P1, typ: vylepšení)
- Soubor/funkce: `tests/`, `hooks/*.test.ts`, `package.json`, CI konfigurace
- Popis problému: současný build prošel, ale typová kontrola selhala a chybí UI pokrytí klíčových toků. Předání aplikace jako hotové musí být podloženo opakovatelnou kontrolou.
- Navržené řešení: přidat testy projektového CRUD, textových/secret/url položek, kopírování, odkazů, zamčení trezoru, export/import, migrace a souběžného zobrazení lyric textů. Nastavit lokální/CI příkaz tak, aby testy, lint, typy a build běžely bez externích API. Nepoužívat skutečné klíče ani produkční Firebase.
- Ověření: všechny existující a nové testy projdou; `npx tsc --noEmit`, `npm run lint`, `npm test -- --run`, `npm run build` mají exit code 0.
- Závislosti: 1–11
- Poznámka po dokončení: 2026-11-28 – Pokrytí kritických cest zkontrolováno a doplněno v předchozích bodech: projektový CRUD (`useProjects.test.ts`, `projectStorage.test.ts`), textové/secret/url položky včetně validace a maskování (`useProjects`, `ProjectComponents`), kopírování a bezpečné odkazy (`entryActions.test.ts`, `ProjectComponents`), zamykání trezoru a dešifrování jen po odemčení (`vault.test.ts`, `ProjectComponents`), export/import zálohy s validací a rollbackem (`backup.test.ts`), migrace legacy dat (`projectStorage`, `useProjects`), souběžné zobrazení textů (`SongwriterStudio.test.tsx`), poznámky/chat/studio/UI (`hooks/*.test.ts`). Přidán sjednocený příkaz `npm run verify` (`typecheck && lint && test --run && build`), vše běží lokálně bez externích API, žádné reálné klíče ani Firebase. Přidán CI workflow `.github/workflows/ci.yml` (Node 20, `npm ci` + `npm run verify` na push do main a PR). Ověřeno: `npm run verify` exit code 0, 99/99 testů (16 souborů), `tsc --noEmit` bez chyb, ESLint 0 chyb (13 varování), produkční build úspěšný.

### 13. [x] Přidat Groq pouze jako volitelný AI doplněk (P2, typ: chybějící funkce)
- Soubor/funkce: `services/` nový provider, nastavení aplikace, `.env.example`, dokumentace
- Popis problému: uživatel nechce Gemini; případná AI má využívat Groq, ale aplikace musí zůstat použitelná bez AI účtu/klíče a nesmí klíč vystavit v produkčním bundle.
- Navržené řešení: až po dokončení offline základů přidat explicitně zapínatelný Groq provider přes bezpečný proxy/serverový způsob nebo lokální vývojovou konfiguraci. Nepředstírat, že libovolný osobní účet/API volání je bez omezení bezplatné; zobrazit uživateli případné limity a nabídnout vypnutí. Klíč nikdy nevkládat do klientského JS; pokud se používá osobní klíč z trezoru, vyžádat potvrzení před odesláním obsahu externímu poskytovateli.
- Ověření: provider je testován mocky, bez klíče se AI tlačítka nezobrazují/nejsou aktivní a vše ostatní funguje; síťový požadavek odešle obsah jen po explicitní akci uživatele.
- Závislosti: 1, 6, 12
- Poznámka po dokončení: 2026-11-28 – Přidán volitelný Groq provider. Nový `services/groqService.ts`: klient Groq API (OpenAI-kompatibilní chat completions), ověření klíče, sestavení promptů pro rychlé akce, reorganizaci, doplnění textu, analýzu textů a chat s kontextem poznámek; výchozí model `llama-3.3-70b-versatile` a konstanta s upozorněním na externí službu a limity tarifu. Nový `hooks/useAI.ts`: explicitní zapínání/vypínání (výchozí „Bez AI“), nastavení se ukládá do `ainotes_ai_v1`, API klíč se nikdy neukládá v otevřeném textu – s odemčeným trezorem se ukládá zašifrovaně (záznam `ai-groq-key`) a po odemčení se automaticky načte, bez trezoru zůstává jen v paměti do restartu. Před každým odesláním obsahu externí službě se zobrazí potvrzení s informací o odesílání a limitech. UI: panel „AI asistent (volitelné)“ v ProjectView (provider, model, klíč), AI prvky v NoteView (rychlé akce, AI Reorganizace, Smart Append, Deep Lyric Scan) se bez aktivního AI zobrazují jen pasivně/skryté a nyní jsou skutečně funkční přes Groq; chat podporuje Groq i dál lokální Ollamu. `.env.example` varuje před vkládáním klíčů přes VITE_* (skončily by v bundle). Ověřeno: 9 testů `hooks/useAI.test.ts` + 7 testů `tests/groqService.test.ts` (mockovaný fetch, bez reálných klíčů) + 3 nové UI testy AI panelu, celkem 118/118 testů, `npm run verify` exit code 0 (tsc, ESLint 0 chyb, testy, build).

### 14. [x] Přidat hledání a navigaci napříč projekty (P2, typ: vylepšení)
- Soubor/funkce: `App.tsx`, projektové a poznámkové seznamy, `services/utils.ts`
- Popis problému: při více projektech a záznamech je nutné rychle najít hodnotu bez ručního otevírání všech sekcí.
- Navržené řešení: přidat hledání přes názvy projektů, popisky, běžné texty, poznámky a plány. Tajné hodnoty nezařazovat do výsledků ani indexu vyhledávání. Přidat filtrování typů a snadný návrat k naposledy otevřenému projektu.
- Ověření: testy hledání české diakritiky, filtru projektu/typu a potvrzení, že hledání nevrací obsah tajemství.
- Závislosti: 4, 5, 8, 10
- Poznámka po dokončení: 2026-11-28 – Nový `services/globalSearch.ts`: jednotné výsledky hledání (projekty, položky, poznámky) s Fuse.js v7 a `ignoreDiacritics: true` (odpouští českou diakritiku), limit 20 výsledků. Tajné hodnoty se do indexu nikdy nedostanou – u secret položek se indexuje jen popisek a typ (detail „Tajný údaj“), ověřeno testem proti serializovanému indexu i výsledkům včetně `vault:` referencí. Nový `components/GlobalSearchPanel.tsx` v bočním panelu sekce Projekty: fulltext přes názvy projektů, popisky, položky i poznámky napříč projekty, filtr typu (Vše/Projekty/Poznámky/Položky), klik na výsledek otevře projekt nebo poznámku, tlačítko „Zpět: <projekt>“ se vrací k naposledy otevřenému projektu (App sleduje předchozí aktivní projekt). Ověřeno: 7 testů `tests/globalSearch.test.ts` (diakritika, filtr typu, tajné hodnoty v indexu i výsledcích, vault reference, prázdný dotaz, vlastní typ položky) + 4 testy `tests/GlobalSearchPanel.test.tsx` (navigace, nezobrazení tajné hodnoty, filtr, návrat), celkem 129/129 testů, `npm run verify` exit code 0.

### 15. [x] Uvést dokumentaci a aplikaci do souladu s cílovým použitím (P2, typ: vylepšení)
- Soubor/funkce: `README.md`, `DOKUMENTACE_FUNKCI.md`, `DOKUMENTACE_TESTU.md`, `GEMINI.md`, `.env.example`
- Popis problému: stávající dokumentace popisuje Gemini, automatickou Firebase synchronizaci a skladatelské AI funkce, které nejsou cílovým základním chováním; README uvádí `npm start`, který v `package.json` neexistuje.
- Navržené řešení: popsat projekty, typované údaje, trezor, kopírování/otevírání, poznámky, plány, texty písní, Studio pro více textů, lokální uložení a zálohu. Uvést skutečné příkazy z manifestu. Groq označit jako volitelný rozšiřující modul, ne nutnou podmínku.
- Ověření: projít návody podle čisté instalace a potvrdit, že popsané funkce a příkazy existují.
- Závislosti: 1–14
- Poznámka po dokončení: 2026-11-28 – Přepsány dokumenty podle skutečného stavu aplikace: `README.md` (lokální poznámková aplikace bez účtů/klíčů; projekty, typované údaje, trezor, studio, globální hledání, záloha; skutečné příkazy `npm run dev` / `npm run verify`, strukturɑ localStorage; Groq i Ollama jen jako volitelné AI, Gemini a Firebase zmíněny nikde), `DOKUMENTACE_FUNKCI.md` (kompletní přehled stávajících funkcí včetně bezpečnostních detailů), `DOKUMENTACE_TESTU.md` (aktuální seznam 18 testovacích souborů, `npm run verify`, mockování Groq/Ollama bez reálných klíčů). Smazán `GEMINI.md` (popisoval odstraněnou Gemini integraci), odstraněny odkazy na něj v `AI-INSTRUKCE.md` a `.github/copilot-instructions.md`. `.env.example` již varuje před vkládáním klíčů přes VITE_*. Ověřeno: všechny odkazy a příkazy v dokumentech existují v manifestu, `npm run verify` exit code 0.

### 16. [x] Omezit zbytkové rozhraní pozastaveného skladatelského vývoje (P3, typ: vylepšení)
- Soubor/funkce: `components/SongwriterStudio.tsx`, `components/NoteView.tsx`, `App.tsx`, `services/geminiService.ts`
- Popis problému: ovládací prvky pro analýzu rýmů, generování AI a skládání mohou slibovat funkce, které nejsou součástí nynějšího cíle; zároveň je třeba zachovat hodnotu textů a zobrazení více lyric záznamů.
- Navržené řešení: odstranit Gemini/AI ovládání, které nebude nahrazeno volitelným Groq bodem 13; ponechat editor, historii, výběr více textů a jejich souběžné čtení. Neodstraňovat `lyric` záznamy ani jejich obsah.
- Ověření: ručně projít vytvoření, úpravu, uložení, obnovení a výběr více textů; žádná hlavní akce nevede na nefunkční handler.
- Závislosti: 1, 8, 9, 13
- Poznámka po dokončení: 2026-11-28 – Odstraněny zbytky pozastaveného skladatelského AI vývoje: z `hooks/useMusicStudio.ts` odebrána vnitřní rhyme analýza (`handleAnalyzeRhyme`, `showRhymeAnalyzer`, `rhymeAnalysis`, `isAnalyzingRhyme`) a importy `analyzeLyricsRhymeAndMeter`, z `services/geminiService.ts` odebrány `analyzeLyricsRhymeAndMeter` i `deepLyricScan` (nahrazen volitelným Groq Deep Lyric Scanem z bodu 13) a z `types.ts` nepoužívané typy `RhymeAnalysis`, `AiMode`, `AnalysisResult`, `SmartSuggestion`, `Variant`, `LyricSegment`. Z `NoteView.tsx` odstraněn falešný badge „Tempo (BPM) 128 / AI SYNC“, který sliboval nefunkční funkci. Zachováno: editor, historie verzí, výběr více textů a jejich souběžné čtení, Meta Tags editor, `lyric` záznamy i jejich obsah; funkční AI prvky (Deep Lyric Scan, rychlé akce) zůstávají jen přes volitelný Groq. Testy: odebrány 2 zastaralé testy odstraněných funkcí, zbývající 127/127 prochází, `npm run verify` exit code 0.

### 17. [~] Nahradit Tailwind CDN lokální instalací (P1, typ: chyba kódu)
- Soubor/funkce: `index.html`, `index.tsx`, nový `index.css`, `vite.config.ts`, `package.json`
- Popis problému: Tailwind utility tříd se načítají skriptem z `https://cdn.tailwindcss.com`, takže základní vzhled i použitelnost závisí na síťovém připojení, což odporuje cíli „základ nesmí vyžadovat síťové připojení“; CDN skript také není určen pro produkci a zpomaluje start.
- Navržené řešení: nainstalovat `tailwindcss` + `@tailwindcss/vite` (v4, zdarma), přidat `index.css` s `@import "tailwindcss"`, importovat jej v `index.tsx`, zapojit plugin do `vite.config.ts` a odstranit CDN skript z `index.html`. Obsah detekuje v4 automaticky; žádné tailwind.config není nutné.
- Ověření: `npm install`, `npm run verify` (tsc, lint, testy, build) exit code 0; v sestaveném CSS jsou použité utility třídy; ruční kontrola, že aplikace na `http://localhost:3000` vypadá a chová se stejně i při vypnutém internetu (vyvíjející se drobné vizuální rozdíly v4 proti CDN oznámit).
- Závislosti: žádné
- Poznámka po dokončení: nevyplněno


---

## Archiv původního auditu (historický, neaktivní backlog)

Původní audit zachováváme kvůli historii a stavům bodů. Jeho doporučení pro Gemini, Firebase/cloudovou synchronizaci a AI vývoj skladatelských funkcí nejsou aktuálním zadáním. Nepokračuj podle nich automaticky. Pokud se starý nález týká nové aplikace, znovu ho ověř a převeď do aktivního plánu pouze tehdy, když podporuje níže uvedený cíl.

# Audit a plán oprav projektu AInotes (Studio Notes)

Tento seznam vznikl na základě kompletního auditu kódu, konfigurace, závislostí, buildu (`npm run build`), typové kontroly (`npx tsc --noEmit`), linteru (`npm run lint`) a testů (`npx vitest run`).

---

## P0 - Kritické

- [ ] **Opravit 21 TypeScript chyb bránících typové kontrole (`npx tsc --noEmit`)** (soubory: `App.tsx:293`, `components/NoteView.tsx:92,142,143,265,300`, `firebaseConfig.ts:10-16`, `services/geminiService.ts:11,61,196,296`, `tests/geminiService.test.ts:144,176,177,196`) — `npm run build` používá esbuild bez `tsc`, takže typové chyby tiše procházejí do produkčního bundle; opravit signatury props, typy `ImportMeta.env`, volání Gemini SDK a mocky v testech a upravit skript v `package.json` na `"build": "tsc --noEmit && vite build"`. #audit
- [ ] **Přepsat nefunkční volání Gemini SDK `@google/genai`** (soubor: `services/geminiService.ts:13,61,196,296`) — kód volá `client.getGenerativeModel(...)` ze starého balíčku `@google/generative-ai`, ale v `package.json` je `@google/genai@^1.29.1` (kde se používá `client.models.generateContent(...)` a `client.chats.create(...)`). V runtime Gemini API vždy padá s `TypeError: client.getGenerativeModel is not a function` a hlasové poznámky (`createNoteFromAudio`) bez fallbacku selhávají úplně; přepsat na `@google/genai` API a aktualizovat `GEMINI_MODEL` z `gemini-1.5-flash` na aktuální free-tier model (např. `gemini-2.5-flash`). #audit #free-tier
- [ ] **Odstranit XSS zranitelnost v Markdown rendereru** (soubor: `components/SimpleMarkdownRenderer.tsx:26`) — `rehypePlugins={[rehypeRaw]}` vykresluje surové HTML z poznámek i AI odpovědí bez sanitizace (možnost spuštění škodlivého JS přes `<img onerror=...>` apod.). Přidat `rehype-sanitize` (zdarma open-source balíček) za `rehypeRaw`, nebo `rehypeRaw` odstranit. #audit
- [ ] **Zavést Firebase Authentication a vytvořit `firestore.rules` místo veřejné kolekce** (soubory: `services/firebaseService.ts:7,12,20,26,37,41,49`, chybí `firestore.rules`) — veškerá data jsou pod veřejnou cestou `public/shared/notes` a `public/shared/categories` bez přihlášení a bezpečnostních pravidel; kdokoli může číst, měnit či mazat cizí poznámky a vyčerpat free-tier kvótu. Přidat Firebase Auth (např. Anonymous/Google Sign-In zdarma), ukládat data pod `users/{uid}/...` a přidat `firestore.rules` s kontrolou `request.auth.uid == userId`. #audit #free-tier
- [ ] **Odstranit únik Gemini API klíče do klientského bundle** (soubory: `services/geminiService.ts:11`, `vite.config.ts:13-16`) — `VITE_GEMINI_API_KEY` (a `process.env.GEMINI_API_KEY` ve `vite.config.ts`) se vkládá přímo do veřejného JS bundle, odkud jej může kdokoliv zneužít. Pro lokální provoz umožnit zadání klíče uživatelem v UI (uložení jen lokálně) nebo preferovat lokální Ollama; pro produkční web použít bezplatnou serverless proxy (např. Cloudflare Workers free tier: 100k req/den) s rate-limitingem. #audit #free-tier
- [ ] **Zabezpečit lokální shutdown server proti neoprávněnému volání z cizích webů** (soubor: `server_bridge.js:8,18-45`) — endpoint `POST /shutdown` na portu `3005` má `Access-Control-Allow-Origin: *` a bez autentizace spouští `pkill -f "ollama serve"` a `pkill -f vite`, což umožňuje jakémukoli webu v prohlížeči shodit lokální služby uživatele. Omezit CORS pouze na `http://localhost:3000` a vyžadovat sdílený lokální token v hlavičce. #audit
- [ ] **Zapojit prázdné no-op handlery v `App.tsx` pro `NoteView`** (soubor: `App.tsx:342-346`) — `handleMouseUp`, `handleCopyText`, `handleAIAction`, `handleAIProcess`, `handleAIAppend` a `setTextToAppend` jsou předány jako prázdné funkce `() => {}` a `textToAppend=""`. Plovoucí AI toolbar (shrnutí, oprava gramatiky, překlad, kopírování), "AI Reorganizace" i "Smart Append" v UI vůbec nefungují. Implementovat tyto akce v `useNotes.ts` nad `geminiService.ts` a předat je v `App.tsx`. #audit
- [ ] **Předat chybějící prop `removeNoteFromStudio` do `SongwriterStudio`** (soubory: `App.tsx:285-310`, `components/SongwriterStudio.tsx:33,268`) — `SongwriterStudio` vyžaduje `removeNoteFromStudio`, ale `App.tsx` ji nepředává; kliknutí na odebrání poznámky ve studiu způsobí pád `TypeError: removeNoteFromStudio is not a function`. Předat `removeNoteFromStudio={musicHook.removeNoteFromStudio}`. #audit
- [ ] **Sjednotit `Note.type` (`'lyric'` vs `'music'`) v `NoteView` a `geminiService`** (soubory: `components/NoteView.tsx:142,143,265`, `services/geminiService.ts:86`, `types.ts:13`) — `types.ts` definuje `type?: 'text' | 'lyric'`, ale `NoteView` kontroluje `selectedNote.type === 'music'`, takže hudební poznámky nikdy nezobrazí `Deep Lyric Scan`, `Meta Tags Editor` ani štítek `Music Project`. Opravit podmínky v `NoteView.tsx` na `'lyric'` a sjednotit výstup `processNoteWithAI`. #audit
- [ ] **Opravit předání `MouseEvent` místo `creativeModel` při analýze rýmů** (soubory: `App.tsx:293`, `components/SongwriterStudio.tsx:16,126`, `hooks/useMusicStudio.ts:100`) — `onClick={onAnalyzeRhyme}` předává `handleAnalyzeRhyme` objekt `MouseEvent` jako `creativeModel`. Upravit v `SongwriterStudio.tsx` na `onClick={() => onAnalyzeRhyme(creativeModel)}` a opravit typ `onAnalyzeRhyme: (creativeModel: string) => void`. #audit
- [ ] **Synchronizovat editační stav při výběru poznámky** (soubor: `hooks/useNotes.ts:204-207`) — `handleSetSelectedNote` mění jen `selectedNoteId` a `isEditing`, ale neaktualizuje `editingTitle`, `editingContent` a `editingTags`. Při přepnutí na jinou poznámku a kliknutí na "Upravit" zůstávají v editoru data předchozí poznámky a auto-save ji může přepsat. Při výběru poznámky (nebo v `useEffect` nad `selectedNote`) vždy naplnit `editingTitle`, `editingContent` a `editingTags`. #audit
- [ ] **Doplnit chybějící Playwright E2E testy** (soubory: `package.json`, `MCP_PLAYWRIGHT_SETUP.md`) — v repozitáři nejsou žádné Playwright testy (`*.spec.ts`) ani `playwright.config.ts` a `@playwright/test` chybí v `devDependencies`. Přidat `@playwright/test` (zdarma, lokální běh) a pokrýt klíčové scénáře (vytvoření/editace poznámky, vyhledávání, Studio, chat). #audit

---

## P1 - Vysoká priorita

- [ ] **Napojit `firebaseService.ts` do `useNotes.ts` s optimalizací pro Spark free-tier** (soubory: `services/firebaseService.ts`, `hooks/useNotes.ts`) — `firebaseService.ts` je nyní mrtvý kód, žádná cloudová synchronizace neprobíhá. Přidat načtení poznámek a kategorií po přihlášení a debounced inkrementální ukládání (`saveNoteToFirestore`) místo hromadného `saveDataToFirestore` při každé změně, aby se nepřekročil free-tier limit (50k čtení / 20k zápisů denně). #audit #free-tier
- [ ] **Doplnit JSON schéma do promptu funkce `analyzeLyricsRhymeAndMeter`** (soubor: `services/geminiService.ts:307-315`) — `systemPrompt` obsahuje jen neúplný text `` `Jsi expert na českou poezii...` `` bez popisu struktury `RhymeAnalysis` (`rhymes`, `meter`, `stats`), což vede k pádu `SongwriterStudio.tsx:172-225` na `undefined` vlastnostech. Doplnit přesné JSON schéma a validaci odpovědi. #audit
- [ ] **Ošetřit `JSON.parse` v `geminiService.ts` pomocí `try/catch`** (soubor: `services/geminiService.ts:108,117,150,304`) — `processNoteWithAI`, `formatAndAppendTextWithAI`, `deepLyricScan` a `createNoteFromAudio` parsují výstup AI bez ošetření výjimky; malé modely (`qwen2.5-coder:0.5b`) často vrací nevalidní JSON a shodí UI. Přidat bezpečný parser s čitelnou chybovou hláškou. #audit
- [ ] **Opravit NDJSON bufferování při streamování z Ollama** (soubor: `services/geminiService.ts:249-262`) — streamování parsuje jednotlivé TCP/fetch chunky přímo přes `chunk.split('\n')`; pokud je JSON objekt rozdělen mezi dva chunky, `JSON.parse` selže a `catch (_e) {}` data tiše zahodí. Použít akumulační `buffer` pro nekompletní řádky a bezpečné čtení `json?.message?.content ?? ''`. #audit
- [ ] **Přidat `try/catch` kolem `JSON.parse(localStorage.getItem(...))` při startu** (soubory: `hooks/useNotes.ts:176,179`, `hooks/useChat.ts:14`) — poškozená data v `localStorage` způsobí pád celé aplikace při načtení. Obalit `try/catch` s fallbackem na prázdné pole/výchozí hodnoty (stejně jako v `useMusicStudio.ts:27`). #audit
- [ ] **Opravit asynchronní stav `mimeType` a ošetření chyb v `useAudioRecorder`** (soubor: `hooks/useAudioRecorder.ts:24-39,49-52`) — `setMimeType` a `setAudioBase64` jsou volány odděleně v `FileReader.onloadend`, chybí `reader.onerror` a používá se blokující `alert()`. Sloučit `audioBase64` a `mimeType` do jednoho objektu stavu, přidat `reader.onerror` a chybu vracet přes stav do toastu místo `alert()`. #audit
- [ ] **Vykreslit toast notifikace z `useNotes` v `App.tsx`** (soubory: `hooks/useNotes.ts:17`, `App.tsx`) — `notesHook.toast` se nastavuje při akcích i chybách, ale v UI se nikde nezobrazuje a automaticky nemizí. Přidat toast komponentu v `App.tsx` s časovačem automatického skrytí. #audit
- [ ] **Ošetřit 500-operací limit `writeBatch`, přidat `deleteCategoryFromFirestore` a validaci dat z Firestore** (soubor: `services/firebaseService.ts:16-51`) — `saveDataToFirestore` selže při > 500 položkách, chybí mazání kategorií a `loadDataFromFirestore` slepě přetypovává `doc.data() as Note` bez validace polí. Rozdělit batch po max 450 operacích, přidat `deleteCategoryFromFirestore` a validovat načtená data. #audit
- [ ] **Zprovoznit výběr AI modelu v `SongwriterStudio`** (soubory: `App.tsx:308-309`, `components/SongwriterStudio.tsx:78-87`) — `App.tsx` předává `setCreativeModel={() => {}}` a výchozí hodnotu `""`, takže změna modelu v `<select>` nic nedělá a posílá se prázdný název modelu. Přidat stav `creativeModel` (s výchozím `CREATIVE_OLLAMA_MODEL` a perzistencí v `localStorage`). #audit
- [ ] **Opravit přepínání a resetování filtru tagů a kategorií** (soubor: `App.tsx:74-80,141,155-157`) — kliknutí na již vybraný tag jej nezruší a výběr kategorie nebo "Všechny poznámky" nevynuluje `selectedTag`, takže po kliknutí na tag nelze zobrazit poznámky bez filtru tagu. Upravit na toggle `setSelectedTag(prev => prev === tag ? null : tag)` a při výběru kategorie volat `setSelectedTag(null)`. #audit
- [ ] **Zobrazit výsledky `Deep Lyric Scan` v UI `NoteView` místo `console.log` a `alert()`** (soubor: `components/NoteView.tsx:69-80`) — uživatel po analýze textu nevidí navržené segmenty ani varianty z `AnalysisResult`. Uložit výsledek do stavu a vykreslit jej v pravém panelu `NoteView`. #audit
- [ ] **Nahradit problematický `contentEditable` v `SongwriterStudio` za `<textarea>`** (soubor: `components/SongwriterStudio.tsx:327-338`) — vkládání `{compositionContent}` jako React child do `contentEditable` při `onInput` způsobuje skákání kurzoru na začátek při psaní. Použít řízený `<textarea>` (nebo neřízený element s `useRef`). #audit
- [ ] **Opravit duplicitní `restoreVersion` v `NoteView.tsx`** (soubory: `components/NoteView.tsx:95-98,358-361`, `hooks/useNotes.ts:242-258`) — lokální `restoreVersion` v `NoteView` neaktualizuje `notes` ani `history` a v režimu čtení není změna vidět. Odstranit lokální funkci a předat `restoreVersion` z `useNotes.ts` jako prop. #audit
- [ ] **Přidat mobilní navigaci / drawer pro skrytý sidebar** (soubor: `App.tsx:95`) — `<aside className="... hidden lg:flex">` zcela skrývá přepínání Notes/Studio, vytváření poznámek, hlasový záznamník i kategorie na menších obrazovkách. Přidat tlačítko pro otevření mobilního menu a responzivní drawer. #audit
- [ ] **Odstranit zbytečnou smyčku auto-save a nečištěný `setTimeout` v `useNotes.ts`** (soubory: `hooks/useNotes.ts:36-42,150-157`) — změna `selectedNote` (nový `updatedAt`) po uložení znovu spouští `useEffect` pro auto-save, čímž se každé 2 sekundy duplikuje historie verzí; navíc `try/catch` v `handleSaveNote` nemá žádný `await` a `setTimeout` nemá cleanup. Omezit `useEffect` na změny oproti `selectedNote` a uklízet časovač. #audit
- [ ] **Opravit dělení nulou a nefunkční režimy v `handleSyncScroll`** (soubor: `hooks/useMusicStudio.ts:87-98`) — pokud obsah nepřetéká (`scrollHeight === clientHeight`), vzniká `NaN`; režimy `paragraph` a `line` nejsou implementovány (chovají se stejně jako `percentage`). Přidat kontrolu `maxScroll > 0` a implementovat přepočet pro odstavce/řádky. #audit
- [ ] **Opravit `autoLink` regex (diakritika a vícenásobné nahrazení)** (soubor: `hooks/useNotes.ts:132-139`) — flag `'gi'` v `RegExp` nahradí všechny výskyty navzdory komentáři o prvním výskytu a `\w` v JS nezahrnuje českou diakritiku (`á, č, ř, ž...`), takže může rozbít slova uprostřed. Použít Unicode hranice slov (`\p{L}`) a nahrazovat pouze první výskyt. #audit

---

## P2 - Střední priorita

- [ ] **Snížit velikost produkčního JS bundle pod 500 kB (aktuálně `660.84 kB`)** (soubory: `vite.config.ts`, `App.tsx`) — rozdělit `SongwriterStudio` a `ChatView` pomocí `React.lazy` + `Suspense` a nastavit `manualChunks` pro `firebase` a `react-markdown` ve `vite.config.ts`. #audit
- [ ] **Nahradit Tailwind CDN lokální instalací Tailwind CSS** (soubory: `index.html:8`, `package.json`) — `<script src="https://cdn.tailwindcss.com"></script>` zpomaluje načítání, nefunguje offline a odporuje `GEMINI.md` (Tailwind v4). Nainstalovat `tailwindcss` + `@tailwindcss/vite` (zdarma) a odstranit CDN skript. #audit #free-tier
- [ ] **Vyčistit nebo zapojit mrtvý kód (`CommandPalette`, `useStatus`, `utils.ts`)** (soubory: `components/CommandPalette.tsx`, `hooks/useStatus.ts`, `services/utils.ts:13-34`) — tyto moduly nejsou v aplikaci nikde importovány ani využity. Buď je zapojit (např. klávesová zkratka `Ctrl+K` pro `CommandPalette`, status Ollamy v UI přes `useStatus`), nebo nepoužívaný kód odstranit. #audit
- [ ] **Optimalizovat závislosti `useEffect` pro přepis audia v `App.tsx`** (soubor: `App.tsx:26-43`) — v poli závislostí jsou celé objekty `notesHook` a `audioHook`, které se mění při každém renderu. Nahradit stabilními funkcemi (`handleAudioTranscription`, `setToast`, `resetAudio`). #audit
- [ ] **Přidat timeout (`AbortController`) a klientskou cache pro AI požadavky** (soubor: `services/geminiService.ts:19,57-79`) — `fetch` na Ollama nemá timeout (může viset donekonečna) a opakované dotazy nemají cache/debounce, což zbytečně čerpá free-tier kvótu Gemini API (15 RPM / 1500 RPD). Přidat `AbortController` s timeoutem (např. 30 s) a jednoduchou paměťovou cache. #audit #free-tier
- [ ] **Aktualizovat kontext poznámek v aktivní `AISession` po změně poznámek** (soubory: `services/geminiService.ts:180-206`, `hooks/useChat.ts:32-34`) — `aiSessionRef` drží původní seznam poznámek z první zprávy a nevidí nově vytvořené či upravené poznámky. Přidat metodu `updateNotes(allNotes)` a volat ji před odesláním dotazu. #audit
- [ ] **Opravit zdroj textu při exportu Markdownu v `NoteView`** (soubor: `components/NoteView.tsx:114-124`) — `handleExportMarkdown` vždy exportuje `editingContent` a `editingTitle`, které mohou být v režimu čtení prázdné/neaktuální. Použít `isEditing ? editingContent : selectedNote.content` (a obdobně pro titulek). #audit
- [ ] **Importovat `print.css` pro správný tisk / export do PDF** (soubory: `print.css`, `index.tsx`, `components/NoteView.tsx:126-128`) — `window.print()` nyní tiskne celé tmavé UI včetně postranních panelů, protože `print.css` není nikde importován. Přidat `import './print.css';` do `index.tsx`. #audit
- [ ] **Ošetřit indexování barev a layoutu v `SongwriterStudio` pro více než 4 poznámky** (soubor: `components/SongwriterStudio.tsx:36,236,242`) — při `index >= 4` je `songwriterColors[index]` `undefined` a `grid-rows-2` omezuje zobrazení. Použít `songwriterColors[index % songwriterColors.length]` a `auto-rows-fr`. #audit
- [ ] **Vylepšit `SlashCommandMenu` (pozice kurzoru, smazání `/`, zavření na `Escape`)** (soubory: `components/NoteView.tsx:84-93`, `components/SlashCommandMenu.tsx:18-32`) — menu má pevně zadanou pozici `{ top: 300, left: 400 }`, nezavírá se při stisku `Escape` ani kliknutí mimo a po výběru neodstraní napsané `/`. #audit
- [ ] **Zapnout `"strict": true` v `tsconfig.json`** (soubor: `tsconfig.json`) — přísná typová kontrola odhalí skryté `null`/`undefined` a implicitní `any` chyby již při vývoji. #audit
- [ ] **Opravit `eslint.config.js` a skript `lint` v `package.json`** (soubory: `package.json:11`, `eslint.config.js:1,36`) — skript `eslint . --ext .ts,.tsx` používá zastaralý flag `--ext` nekompatibilní s ESLint 9 flat configem, v `devDependencies` chybí balíček `globals` a pravidlo `@typescript-eslint/no-explicit-any` je vypnuté. Opravit skript na `eslint .`, doplnit `globals` a zapnout `no-explicit-any: "warn"`. #audit

---

## P3 - Nízká priorita

- [ ] **Nahradit `any` typy konkrétními rozhraními a doplnit `LinkSuggestion` do `types.ts`** (soubory: `types.ts`, `services/geminiService.ts:181,271`, `hooks/useNotes.ts:79,96`, `components/SimpleMarkdownRenderer.tsx:55`) — definovat `LinkSuggestion`, použít typovaný `Chat` z `@google/genai` a správné typy pro `ProcessedNote` a komponenty `react-markdown`. #audit
- [ ] **Povolit funkční updater v typu `setEditingContent` v `NoteViewProps`** (soubor: `components/NoteView.tsx:20`) — změnit typ z `(val: string) => void` na `React.Dispatch<React.SetStateAction<string>>`. #audit
- [ ] **Opravit přeskočený test a nekonzistentní mocky v `geminiService.test.ts`** (soubor: `tests/geminiService.test.ts:137,152-180`) — odskipovat test `should initialize chat session with notes` (mockovat `@google/genai`), opravit `type: 'note'` na `'text'`, doplnit `categoryId` a sladit mock `RhymeAnalysis` s `types.ts`. #audit
- [ ] **Vyčistit 9 ESLint varování (nepoužité importy a proměnné)** (soubory: `components/NoteView.tsx:12,75`, `components/VersionHistoryPanel.tsx:2`, `hooks/useNotes.ts:40`, `hooks/useStatus.ts:11`, `services/geminiService.ts:260,286,313`, `hooks/useNotes.test.ts:4`, `eslint.config.js:38`) — odstranit nepoužité importy `formatDate` a `geminiService` a v `eslint.config.js` přidat `"caughtErrorsIgnorePattern": "^_"` k `@typescript-eslint/no-unused-vars`. #audit
- [ ] **Aktualizovat dokumentaci a nepoužívaná pole v `types.ts`** (soubory: `types.ts:10,14,15`, `README.md:33`, `GEMINI.md`) — `README.md` uvádí neexistující `npm start` místo `npm run dev`, `GEMINI.md` odkazuje na neexistující `hooks/useAppLogic.ts` a pole `order`, `userNotes`, `musicDescription` v `Note` nejsou v UI využita. #audit
- [ ] **Doplnit unit/integrační testy pro hlavní UI komponenty** (složka: `tests/`) — `App.tsx`, `NoteView.tsx`, `SongwriterStudio.tsx` a `ChatView.tsx` nemají žádné testy. #audit

---

## P4 - Nepodstatné

- [ ] **Odstranit nebo zprovoznit statické Tempo (BPM) `128` se štítkem `AI SYNC`** (soubor: `components/NoteView.tsx:284-290`) — zobrazená hodnota `128` je natvrdo zapsaný text bez logiky; buď ji umožnit editovat a ukládat k poznámce, nebo prvek skrýt. #audit
- [ ] **Přidat přepínač světlého/tmavého motivu do UI nebo sjednotit téma** (soubory: `hooks/useUI.ts:7-14`, `index.html:58`) — `useUI` uchovává `theme` v `localStorage`, ale v rozhraní není žádný přepínač a všechny třídy jsou natvrdo tmavé. #audit
- [ ] **Nahradit nativní `window.confirm` a `alert` vlastními dialogy** (soubory: `components/NoteView.tsx:74,76,175`, `hooks/useAudioRecorder.ts:51`) — sjednotit vzhled potvrzení smazání a chybových hlášek se zbytkem tmavého rozhraní. #audit
- [ ] **Přidat správu kategorií (vytvoření, přejmenování, smazání) v UI** (soubory: `App.tsx`, `components/CategoryTree.tsx`, `hooks/useNotes.ts`) — uživatel je nyní omezen pouze na výchozí kategorie definované v kódu. #audit
- [ ] **Zobrazit indikátor dostupnosti lokální AI (Ollama online/offline)** (soubory: `hooks/useStatus.ts`, `App.tsx`) — využít existující hook `useStatus` k zobrazení nenápadného stavového indikátoru v postranním panelu. #audit

---

## Návrhy na vylepšení

- **Interaktivní checklisty / správa úkolů (`- [ ]`) v poznámkách** — *Zdarma (vlastní rozšíření `SimpleMarkdownRenderer`)*: možnost odškrtávat úkoly přímo v režimu čtení s automatickým zápisem do Markdownu (plně podporuje účel aplikace pro poznámky a úkoly).
- **Klientské šifrování citlivých poznámek pomocí Web Crypto API** — *Zdarma (nativní API prohlížeče)*: šifrování vybraných poznámek heslem (AES-GCM) před uložením do Firestore/`localStorage`.
- **Offline-first PWA režim (`vite-plugin-pwa`)** — *Zdarma (open-source balíček)*: instalovatelná aplikace na mobil i desktop s plným fungováním bez internetu.
- **Lokální sémantické vyhledávání (RAG) pomocí Ollama `/api/embeddings` nebo Transformers.js** — *Zdarma (100% lokálně bez API poplatků)*: přesnější vyhledávání kontextu pro `ChatView` než současné hledání podřetězců v `findRelevantNotes`.
- **Export a import celé zálohy dat (JSON / ZIP)** — *Zdarma (nativní JS / `jszip`)*: snadné zálohování a přenos poznámek mimo prohlížeč i při dosažení limitů Firestore Spark plánu.
- **Algoritmická analýza českých slabik a rýmů jako offline fallback** — *Zdarma (čistý TypeScript bez AI)*: základní počítání slabik a koncových rýmů přímo v prohlížeči pro případ, že není dostupná Ollama ani Gemini API.

---

## Doplnění auditu 2026-11-28

Následující body byly ověřeny nad aktuální pracovní kopií. Předchozí části souboru zůstávají zachovány beze změny.

### 1. [x] Ošetřit překročení kvóty při zápisu do localStorage (P2, typ: chyba kódu)
- Soubor/funkce: `hooks/useNotes.ts` – efekt zapisující `ainotes_notes` a `ainotes_categories`; `hooks/useChat.ts` – efekt zapisující `ainotes_chat`
- Popis problému: zápisy přes `localStorage.setItem` nejsou obalené ošetřením chyb. Při zaplnění kvóty nebo zakázaném úložišti prohlížeče mohou vyhodit výjimku při renderování/aktualizaci stavu a přerušit běžnou práci aplikace. Stávající ochrana při načítání JSON řeší jiný případ.
- Navržené řešení: sjednotit zápisy do malé persistence funkce, zachytit `QuotaExceededError` a `SecurityError`, ponechat stav v paměti a zobrazit uživateli srozumitelné upozornění s možností exportu nebo uvolnění místa. Neodstraňovat data automaticky.
- Ověření: unit testy se stubem `Storage.prototype.setItem`, který vyhodí `QuotaExceededError` a `SecurityError`; potvrdit, že aplikace nespadne a vrátí chybový stav/notifikaci.
- Závislosti: žádné
- Poznámka po dokončení: 2026-11-28 – Ošetřeno v rámci bodu 10 a dokončeno u chatu: persistenční efekt `hooks/useNotes.ts` (klíče `ainotes_notes`, `ainotes_categories`) zachytává selhání zápisu (kvóta/zakázané úložiště), nastaví chybový stav a zobrazí hlášku, data zůstávají v aplikaci; `hooks/useChat.ts` zápis `ainotes_chat` obalen try/catch s konzolovou chybou bez pádu aplikace. Nový test kvóty v `hooks/useChat.test.ts` (setItem vyhodí QuotaExceededError, hook nespadne), celkem 128/128 testů, `npm run verify` exit code 0.
