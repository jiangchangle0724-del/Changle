# C53: every line of a merchant, from any transaction; and the "more than usual" cards open their category

Written by Claude Code for Codex, 2026-12-13. Start from `main`. One branch, one PR: `codex/moneylens-c53-merchant-lines`.
Read `AGENTS.md`, `tools/moneylens/README.md`, `tools/moneylens/DESIGN.md`, this folder's `README.md`, and C52 (#1529)
and #1532 first: a figure opens the lines behind it (`LinePick`, `listed`), kept with the app's history.

Steve asked to tap into a figure, see the transactions behind it and re-sort them there. Two places still stop short.

## 1. A merchant's lines from any transaction

Today only a recurring merchant opens its lines (C52), and only its charges. "How much did I spend at this shop?"
starts from a transaction.

- **Listing**: a `MerchantPick` lists every line the overview would name that merchant (the person's name for it, the
  dictionary's, else `guessMerchant`, compared folded, as C52 does), money out and money back, that are not a move
  (`pair`, or a `transfer` category), in open accounts of that currency, every month, newest first. The sum is what
  went out less what came back. The recurring lines of C52 follow the same rule (a refund from that merchant now shows
  and lowers the sum). Share one way of naming a line's merchant between `overviewData` and `listed`; don't change
  what `findRecurring` finds or what the overview counts.
- **Ledger**: an opened line that is not a move offers a quiet button, "这家的每一笔 / Every line from {merchant}" (the
  name as shown, `shownName`), that opens those lines as a new step: Back returns to the lines the person came from,
  with the same line open. Not offered when the ledger already shows that merchant. Going from the ledger to the
  ledger must show each step's own lines (for example key the screen by its pick); `shareIn` already reads the step.
- **Head**: as C52's (name, how many, sum); the count says "笔" for both directions now (not "笔扣款").

## 2. "More / less than usual" opens that category

The home's insight cards of kind `rise` and `fall` (`src/app/insights.ts`, `web/app/ui/Dashboard.tsx`) and the monthly
review's changes (`ChangeTold`, `web/app/ui/Review.tsx`) name a category and a month: each opens that category's lines
of that month (the #1457 share), one press, with C48's chevron and a hint for screen readers.

## Everywhere

- The demo (`Demo.tsx`) gets the same: it passes `spent` already.
- Colours, sizes, spacing and timings only from `web/app/tokens.css`; tap targets at least 44px; every new word in
  Chinese and English. Nothing advises what to cut back on.
- Don't touch `src/vault/`, the server or `legal/`.

## Tests

Unit (invented data): a merchant's lines are exactly its lines in and out, a move and another currency left out, newest
first, the sum out less back, for a name the person gave, a dictionary name and a guessed one; C52's recurring merchant
now shows its refund. `scripts/check-app.ts`: open a line, then "every line from" it, check the head, Back to the same
open line; a home card and a review change open their category; the demo's too. In `tools/moneylens` (Node 22):
`npm ci`, `npm run typecheck`, `npm test`, `npx tsx --test tests/design.test.ts`, `SHOTS=<a folder outside the repo>
npm run test:app`. Look at the new pictures. Paste the outputs in the PR. Don't merge, don't push to `main`.
