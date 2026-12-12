# C43: a second look at renaming and merging accounts, and the question about unsure moves

Written by Claude Code for Codex, 2026-12-12. One branch, one PR: `codex/moneylens-c43-accounts-moves-review`.
Read `AGENTS.md`, `tools/moneylens/README.md`, this folder's `README.md`, `docs/moneylens.md` (ACC-4, CLS-1) and the
brief's "现在" section (`docs/briefs/moneylens.md`), then PR #1403 and PR #1406, both written by Claude Code and merged
on 12 December 2026 without a second model's review.

## Look at

- **#1403** (`src/app/transactions.ts`: `renameAccount`, `joinable`, `joinAccounts`, `moveInto`; `src/app/whose.ts`;
  `src/core/model.ts` `also`; `web/app/ui/Ledger.tsx` `AccountTools`). Can a merge lose or misplace anything that
  belongs to the account taken out (lines, imports, goals, rules, merchant names, notes, splits, pairs, budgets, the
  CSV layout, the numbers it goes by)? Is it all or nothing when a write fails half way? Two devices merging or
  importing at once? Can a statement end up in a closed account, or in the wrong one, through `also`?
- **#1406** (`src/app/ledger.ts`: `movable`, `unsureMoves`, `pairSavedMoves`; `src/app/transactions.ts`:
  `answerMove`; `web/app/ui/App.tsx` `UnsureMoves`). Can a line be asked about that the person filed (CLS-1)? Can a
  line be in two pairs, or paired across currencies or within one account? What does "not the same" (`unpaired`) cost
  a line that later meets its real other half? How slow is `unsureMoves` on a vault of 20,000 lines (it runs at each
  render of the home)? Measure with invented lines and say what you found.

## Write

- `docs/moneylens/reviews/c43-accounts-moves-codex.md`: findings with severity (blocking / should fix / note), file
  and function, scenario, fix; a verdict.
- `tools/moneylens/tests/review-accounts-moves-codex.test.ts`: tests for what holds, and for each finding a test that
  shows it, marked `{ todo: "finding N" }`.
- **Change no other file.** Fixes are Claude Code's.

## Tests

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`,
`npx tsx --test tests/review-accounts-moves-codex.test.ts`, `npm test`. Paste the outputs. Invented data only. Don't
merge, don't push to `main`.
