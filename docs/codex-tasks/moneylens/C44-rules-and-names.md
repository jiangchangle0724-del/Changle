# C44: the rules and merchant names the person has, seen and changed

Written by Claude Code for Codex, 2026-12-12. One branch, one PR: `codex/moneylens-c44-rules-and-names`.
Read `AGENTS.md`, `docs/DESIGN.md`, `tools/moneylens/README.md`, this folder's `README.md` and `docs/moneylens.md`
(CLS-1, CLS-2) first.

## Why

Since 10 December choosing a category for a line also makes a rule for its merchant when nothing covers it yet
(`chooseAndLearn`, `src/app/transactions.ts`), and the person names merchants (`src/app/merchants.ts`). A rule or a
name can be taken back only right after it is made (the undo on the transactions and sorting screens). After that it
is invisible: the privacy page only counts the rules. A rule learned wrong ("AMAZON" as groceries) files every later
line wrong, and the person can't find it.

## Do

- **A screen "规则和商家名" / "Rules and merchant names"**, reached from the "更多" page (`web/app/ui/Nav.tsx`, `More`)
  as the other places there are, a step of the browser's history like them (`LAID` in `App.tsx`, `useBackCloses` for a
  sheet), built from `web/app/ui/` parts and `var(--…)` tokens only (`docs/DESIGN.md`).
- **Rules**, newest first (the order `bookOf` uses): the words, the account if one is named, money in or out and the
  amounts if set, the category (`categoryText`), and how many lines it files now (lines whose `classify` source is this
  rule). For each: change the category (the lines follow), or remove it (the lines go back to what files them without
  it). Each change is undone by the screen's undo, as on the transactions screen.
- **Merchant names** (aliases), by name: the name, the words, the category if one, how many lines it names. Remove one,
  with undo (`removeName`, `undoName` exist).
- Empty states in both languages; every word a person reads in Chinese and English (`web/app/i18n.ts`); tap targets
  44px (48 close together); no transition without a reduced-motion entry (`tests/design.test.ts`).
- The logic in `src/app/` (a function for the list with counts, and for changing a rule's category), tested in a new
  `tests/rules-names.test.ts`; existing functions reused where they fit (`takeBack`, `makeRule`, `removeName`,
  `undoName`, `previewRule`).

## Don't

- Don't change how a line is classified (`src/core/classify.ts`), `src/vault/`, the server, `legal/`, or any other
  screen beyond the link from "更多".
- No stored field renamed or removed.

## Tests

- `tests/rules-names.test.ts`: counts are right; changing a rule's category moves exactly its lines; removing a rule
  and undoing it gives back the same rule and the same filing; a merchant name removed and undone.
- The browser check (`scripts/check-app.ts`): one step that opens the screen from "更多", changes a rule's category,
  undoes it, removes a merchant name; a picture of the screen in each language.

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`, `npx tsx --test tests/design.test.ts`, and
`SHOTS=<a folder outside the repo> npm run test:app`. Paste the outputs in the PR. Invented data only (SEC-12). Don't
merge, don't push to `main`, don't deploy.
