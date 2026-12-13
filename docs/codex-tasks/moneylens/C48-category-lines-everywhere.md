# C48: a category's lines from the home, a month's review and the budgets

Written by Claude Code for Codex, 2026-12-12. One branch, one PR: `codex/moneylens-c48-category-lines-everywhere`.
Read `AGENTS.md`, `tools/moneylens/README.md`, `tools/moneylens/DESIGN.md`, this folder's `README.md` and #1457 first.

Steve asked (2026-12-12) that pressing a line of the overview's "where the money went" a second time open that
category's transactions of the month, where each can be filed again. #1457 did that for the overview: `SharePick`
and `listed`'s `share` and `keep` (`src/app/transactions.ts`), `spentOn` (`src/core/analytics.ts`), the ledger's
`share` (`web/app/ui/Ledger.tsx`), the ring's `open` (`web/app/ui/charts.tsx`) and `ledgerShare` in `App.tsx`. The
same figures are shown in three more places; make each open the same screen:

1. **The home's "这个月钱花在哪"** (`Spend` in `charts.tsx`, used by `Dashboard.tsx`). There is no ring to light
   there, so one press opens it: each line with an amount above zero becomes a button (at least 44px tall, as the
   overview's `.share-pick`), with the chevron of #1457 always shown at its end, opening this month's lines of that
   category in that currency. A screen reader is told it opens them (a new key, in Chinese and English).
2. **A month's review** (`Review.tsx`, its `Spend`): the same, for the month the review tells.
3. **The budgets** (`Budgets.tsx`). A category's line already opens its budget to change; in that open part add a
   quiet button, "看这个月的每一笔" / "See this month's transactions", opening the lines of the month the screen shows.

One function in `App.tsx` opens the ledger for all four places (the overview's `spent`); the ledger is laid over the
screen it was opened from, and "back" returns there, as it does from the overview. The total at the top of the lines
equals the figure on the line pressed: if budgets count a category's spending differently from `spentOn`, say how in
the PR and add a unit test that shows it.

## Don't

- Don't change `src/vault/`, the server, `legal/`, what `listed` or `spentOn` count, or the overview's two presses.
- Colours, sizes, spacing and timings only from `web/app/tokens.css`; nothing slides with reduced motion.

## Files

`web/app/ui/charts.tsx`, `web/app/ui/Dashboard.tsx`, `web/app/ui/Review.tsx`, `web/app/ui/Budgets.tsx`,
`web/app/ui/App.tsx`, `web/app/i18n.ts`, `web/app/styles.css`, `scripts/check-app.ts`, and a new test in `tests/`
only if budgets count differently.

## Tests

`scripts/check-app.ts`: from the home, the review and a budget, open one category's lines, check the total and the
count, go back. In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`,
`npx tsx --test tests/design.test.ts`, `SHOTS=<a folder outside the repo> npm run test:app`. Paste the outputs in the
PR. Invented data only. Don't merge, don't push to `main`.
