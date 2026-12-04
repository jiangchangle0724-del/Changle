# C37: English that counts right, and a sorting counter that says what was skipped

Written by Claude Code for Codex, 2026-12-03. One branch, one PR: `codex/moneylens-c37-english-counts`.
Read `docs/codex-tasks/moneylens/README.md` and `AGENTS.md` first. Words and one counter only.

## Why

An outside design review (Antigravity, 2026-12-03) found English that reads wrong when a count is 1: "1 lines aren't
filed yet", "1 lines are here twice", "1 transactions", "The 1 skipped are still unfiled". And in 分一分 (sorting),
after skipping one line and filing the other of two, the counter says "0 left to file" with nothing about the skipped
one.

## What

1. **Plural picks in English** (`web/app/i18n.ts`, `t`): an English string may hold `{name:one|other}`. When the value
   of `name` is 1 it becomes `one`, and any other value gives `other` (`"{n} {n:transaction|transactions}"`, `"The {n} skipped
   {n:line is|lines are} still unfiled."`). Picks are resolved before the plain `{name}` values. Chinese strings don't
   use picks.
2. **Every English string with a count reads right for 1 and for many.** Go through every string in `STRINGS` whose
   values include a count (`{n}`, `{added}`, `{skipped}`, `{rules}`, `{lines}`, `{days}`, `{count}`, and any other
   count you find), and use a pick where the English changes with the count. Leave the Chinese as it is. Don't
   change what a string says otherwise.
3. **The design rule** in `tests/design.test.ts` ("every word a person reads is there in both languages") compares
   placeholders. Make it ignore picks when it compares, and add a check that every pick's name is a placeholder of
   the same string in Chinese.
4. **Sorting's counter** (`web/app/ui/Sort.tsx`, and `src/app/sorting.ts` if the count lives there): while any line
   of this pass has been skipped, the counter says both numbers: zh `还剩 {n} 笔，跳过了 {skipped} 笔`, en
   `{n} left, {skipped} skipped` (with picks where needed). Without skips, it stays as it is. The end screen's line
   about skipped lines uses the new pick.

## Only these files

`web/app/i18n.ts`, `web/app/ui/Sort.tsx`, `src/app/sorting.ts` (only if needed), `tests/design.test.ts`, a new
`tests/counts.test.ts` (or tests added to an existing test of `t`), `scripts/check-app.ts` only where a waited-for
English text changes (say which), this card and its row in the README's table. Not `styles.css`: another change is
editing it at the same time.

## Tests

- `t` with picks: 1 and 0, 2 and 21 for `n`; two different picks in one string; a pick and the plain value together.
- For every English string with a pick: the result with 1 and with 2 has no "{" left, and the same placeholders are
  filled as in Chinese.
- The sorting counter, with and without skipped lines (in the browser check, or a unit test of what it shows).

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`, and `SHOTS=<a folder> npm run test:app`.
Paste the outputs in the PR. No real financial data anywhere. Don't merge, don't push to `main`, don't deploy.
