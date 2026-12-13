# C47: a second look at the evening's three changes (#1457, #1458, #1459)

Written by Claude Code for Codex, 2026-12-12. One branch, one PR: `codex/moneylens-c47-evening-second-look`.
Read `AGENTS.md`, `tools/moneylens/README.md`, this folder's `README.md`, `docs/moneylens.md` (ACC-4, CLS-1) and the
three PRs first. Like C43: you did not write these; read the code on `main`, try to break it with tests on invented
data, and say what you find. This is the review by someone who did not write the change (Claude did).

## What to look at

1. **#1457, a category's lines from the overview.** `spentOn` (`src/core/analytics.ts`), `listed`'s `share` and
   `keep` (`src/app/transactions.ts`), the ledger's `share` (`web/app/ui/Ledger.tsx`), the ring's `open`
   (`web/app/ui/charts.tsx`), the overview's `at` and `chosen`, and `App.tsx`. Do the lines always add up to the
   overview's figure: a split with parts in two categories, a split line that is also paired, refunds larger than the
   spending, unsorted money in and out, a closed account, the second currency, lines dated after today? Can `keep`
   list a line of another month or currency? Is the total right after a sync brings changes while the screen is open?
   Back, forward and reload on the ledger's step; the month the overview comes back to.
2. **#1458, which pairs are made without asking.** `src/core/transfers.ts`: a payment's words make a pair sure only
   into a card; between other accounts both lines must read like a transfer (or the bank's type XFER); money out of a
   card is a transfer. Try: a card payment worded only on one side, an Interac e-Transfer between the person's own
   accounts at two banks, a line of credit kept as a credit account, French wording, OFX types.
3. **#1459 (C46), `notWith` and `layouts`.** Answers on two devices, undo after a sync, a chain of merges, a survivor
   that already has the same layout, two open accounts keeping the same layout (that must be no match), an old vault
   with `unpaired`, and whether the reconciling pass ever writes on every sync without end.

## Write only these

- `docs/moneylens/reviews/c47-evening-codex.md`: numbered findings, each with its severity, the test that shows it
  and a suggested fix; what held; a verdict (approve / request changes).
- `tools/moneylens/tests/review-evening-codex.test.ts`: one test or more per finding; a test that fails today is
  `todo` with the finding's number as its reason. Tests that pass and pin down what held are welcome.

Don't change any other file: Claude fixes what you find. Invented data only (SEC-12). In `tools/moneylens` (Node 22):
`npm ci`, `npm run typecheck`, `npm test`; paste the outputs in the PR. Don't merge, don't push to `main`.
