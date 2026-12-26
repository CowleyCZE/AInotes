# AGENTS.md – AInotes

Pokyny pro AI agenty (Muse/Gitta i ostatní) pracující v tomto repozitáři.
Podrobnější vývojový systém je v `PROJECT_INSTRUCTION.md` a `AI-INSTRUKCE.md`;
backlog v `opravy-todo.md`. Tenhle soubor je stručný strojově čitelný souhrn.

## Co to je

React + TypeScript (Vite) osobní zápisník: projekty s typovanými údaji,
poznámky (vč. textů písní), kategorie, trezor na tajemství, volitelné AI
(Groq). Data žijí lokálně v prohlížeči (localStorage), bez účtu a bez sítě
musí aplikace fungovat plně.

## Příkazy

```bash
npm install
npm run dev        # vývojový server (Vite)
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
npm test -- --run  # vitest jednorázově
npm run build      # typecheck + produkční build
npm run verify     # typecheck + lint + testy + build (před commitem)
```

## Datový model

Typy jsou v `types.ts`: `Note`, `Category`, `Project`, `ProjectEntry`,
`WorkspaceData`. Uložení: `ainotes_workspace_v1` (projekty),
`ainotes_notes`, `ainotes_categories`, `ainotes_vault_v1` (trezor).

### Typované údaje projektu

`ProjectEntry.type` je jeden z `text | secret | path | url | custom`
(`custom` vyžaduje `customTypeName`, `url` musí být http/https).
Strojový kontrakt: `schemas/project-entry.schema.json`.
Každý zápis/import údaje ověřuj přes `validateProjectEntry`
v `services/validation.ts` – neplatný zápis odmítni a chybu ukaž
uživateli tak, jak ji validátor vrátí (česky, s cestou k poli).
Při změně tvaru údaje uprav společně: `types.ts`, schéma, validátor a testy.

### Tajemství

Hodnota `secret` údaje smí být v datech jen odkaz `vault:…`.
Plaintext tajemství nikdy nepiš do exportu, logu, commitu ani testovacích dat.

## Export / import

- Otevřený formát (projekty + poznámky + kategorie): `services/exportImport.ts`,
  schéma `schemas/ainotes-export.schema.json`, Markdown přes `exportToMarkdown`.
  Import (`parseImport`) neplatný dokument odmítne celý, bez částečného zápisu.
- Syrová záloha localStorage: `services/backup.ts` (formát `ainotes-backup`) –
  to není otevřený export, jen obnova téhož zařízení.

## Pravidla

- Nová logika do `services/` nebo `hooks/` s testy v `tests/` (vitest).
- Žádné placené API ani povinná síť pro základní funkce; AI je volitelný doplněk.
- Před commitem `npm run verify` musí projít.
