# C52: open a recurring charge's lines, and the annual report's months by category

Written by Claude Code for Codex, 2026-12-12. Start from `main` after C51 merged. One branch, one PR:
`codex/moneylens-c52-recurring-lines`. Read `AGENTS.md`, `tools/moneylens/README.md`, `tools/moneylens/DESIGN.md`, this
folder's `README.md`, and #1457, C48 (#1478), #1490 and C51 first: a line of "where the money went" or "where it came
from" opens that category's lines of the month, kept in the app's history so a reload stays there.

Steve asked to tap a figure and see the lines behind it, and to re-sort them there. Two lists still can't be opened:

## 1. "Charges that come back" on the overview

`c.recurring` in `web/app/ui/Overview.tsx` (found by `findRecurring`, `src/core/recurring.ts`) names a merchant that
charges again and again, its rhythm, usual amount and yearly cost.

- **Listing**: `listed` (`src/app/transactions.ts`) also takes a merchant: the lines `overviewData`
  (`src/app/overview.ts`) gives `findRecurring` as that merchant's charges (its `merchant`: the person's name for it or
  the dictionary's, else `guessMerchant`; compared folded, as `findRecurring` groups them), money out, that currency,
  every month, newest first, and their sum. One filter type for a share or a merchant, so the ledger, `keep` and the
  history handle both the same way.
- **Overview**: each line becomes a button with C48's chevron; one press opens it; a screen reader hears that it opens
  the lines.
- **Ledger head**: the merchant's name as the overview shows it (`shownName`), how many charges, their sum, and
  "看全部流水 / All transactions". A line re-sorted or renamed there stays in view until the person leaves, as with a
  category.

## 2. The annual report's cells

In `web/app/ui/Report.tsx`, a non-zero month of a category row (spending, income, and the two unsorted rows) opens that
category's lines of that month: the share #1457 and C51 already list, so what it lists adds up to the cell. The three
sum rows at the top stay plain. Print shows plain figures, as the month headings do (`report-month-print`). Going back
returns to the report, same year, scrolled where it was.

## Don't

- Don't change what `findRecurring`, `summarize`, `spentOn` or the report count. Nothing in `src/vault/`, the server
  or `legal/`.
- Nothing here advises what to cancel (`recurring.ts`'s rule): show the lines, nothing more.
- Colours, sizes, spacing and timings only from `web/app/tokens.css`; tap targets at least 44px; every new word in
  Chinese and English.

## Tests

Unit (invented data): a merchant's lines are exactly the charges `findRecurring` grouped for it (a person's name, a
dictionary name, a guessed name; another currency and money in left out), newest first, with their sum; a report cell's
lines add up to the cell for a spending, an income and an unsorted row. `scripts/check-app.ts`: open a recurring
merchant from the overview and a report cell, check the head, go back. In `tools/moneylens` (Node 22): `npm ci`,
`npm run typecheck`, `npm test`, `npx tsx --test tests/design.test.ts`, `SHOTS=<a folder outside the repo> npm run
test:app`. Paste the outputs in the PR. Don't merge, don't push to `main`.
