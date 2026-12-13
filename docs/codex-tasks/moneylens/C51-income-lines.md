# C51: a category's income lines from the overview's "where it came from"

Written by Claude Code for Codex, 2026-12-12. One branch, one PR: `codex/moneylens-c51-income-lines`.
Read `AGENTS.md`, `tools/moneylens/README.md`, `tools/moneylens/DESIGN.md`, this folder's `README.md`, and #1457,
#1478 (C48) and #1490 first: they made a line of "where the money went" open that category's transactions of the
month. The overview's other list, "钱从哪来 / Where it came from" (`Shares` in `web/app/ui/Overview.tsx`, rows from
`c.income`), cannot be opened yet. Make it open the same way.

## What to build

1. **Counting**: next to `spentOn` (`src/core/analytics.ts`), what one entry adds to an income category, and to money
   that came in unsorted (`category` null: `unsortedIn`), exactly as `summarize` counts it (split parts, moves count
   for nothing). Keep `spentOn` as it is; one function with the kind as an argument is fine if `spentOn` stays a
   name for the spending case.
2. **Listing**: `SharePick` (`src/app/transactions.ts`) gets an optional `kind: "income"` (absent: spending, as
   now). `listed` with an income share lists the lines behind that figure and adds them up (`spent` holds the total
   either way; say so in its comment). `keep` works the same.
3. **Overview**: each line of "where it came from" with an amount above zero becomes a button with the chevron of
   C48 (`.spend-go` or the overview's `.share-go`, always shown), one press opening its lines of the month shown. The
   overview keeps its month as it does for spending (`pin`). A screen reader is told it opens them.
4. **Ledger**: the head of the lines says the category, month and total as it does for spending; nothing else
   changes. **App**: `shareIn` accepts `kind: "income"` and nothing else, so a reload keeps it.

## Don't

- Don't change what `summarize`, `spentOn` or the spending ring count, `src/vault/`, the server or `legal/`.
- Colours, sizes, spacing and timings only from `web/app/tokens.css`; every new word in Chinese and English.

## Tests

Unit (invented data): every income line of `overviewOf` adds up to its figure through `listed`, unsorted money in
included; a refund filed under an expense category is not income; a paired move counts for neither; `keep` stays in its
month. `scripts/check-app.ts`: open one income category from the overview, check the head and the count, go back to
the same month. In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`,
`npx tsx --test tests/design.test.ts`, `SHOTS=<a folder outside the repo> npm run test:app`. Paste the outputs in the
PR. Don't merge, don't push to `main`, don't deploy.
