# C55: where the money went by merchant, and what is coming up

Written by Claude Code for Codex, 2026-12-13. Start from `main` after C54 merged. One branch, one PR:
`codex/moneylens-c55-merchants-coming-up`. Read `AGENTS.md`, `tools/moneylens/README.md`, `tools/moneylens/DESIGN.md`,
this folder's `README.md`, `docs/moneylens/improvement-plan-2026-12.md`, and C52 and C53 first (`MerchantPick`,
`lineMerchant`, `listed`).

The best finance apps answer two more questions at a glance: where did my money go by shop, and what is about to be
charged. Both describe; nothing advises.

## 1. Top merchants of the month (overview)

- **Counting** (`src/app/overview.ts`): for the month and currency shown, the merchants with the most money out less
  money back, from the same lines a merchant's lines are (`lineMerchant`; not a move, not a transfer category, open
  accounts), at most 5, largest first; each with its sum and how many lines. A merchant whose lines net to zero or
  less is left out. Unit tests with invented data (a refund lowering a merchant, a move left out, another currency
  left out, ties ordered by name).
- **Opening**: `MerchantPick` gains an optional `month`; with it, `listed` keeps only that month's lines and the
  ledger head names the month as a category's does. Each top-merchant line opens its month's lines (C48's chevron,
  one press, a hint for screen readers). `shareIn` accepts the month.
- **Screen** (`web/app/ui/Overview.tsx`): a section "这个月花得最多的几家 / Where it went, by merchant" after "花在哪";
  nothing when there are none.

## 2. Coming up (home)

- From the recurring charges that are still active (`findRecurring`, `src/core/recurring.ts`), those whose next day
  falls from today to 7 days later: merchant, the usual amount ("约 / about" when it varies, as the overview says it),
  and the day ("明天 / tomorrow", "周五 / Friday", or a date).
- **Screen** (`web/app/ui/Dashboard.tsx`): a short card "接下来 7 天 / The next 7 days" after the month card, only when
  there is at least one; each line opens that merchant's lines (all months). The demo shows it too when its data has
  one (`fillDemo` may gain one recurring charge due in the next days if none is).

## Don't

- Don't change what `findRecurring`, `summarize` or the overview's other figures count, `src/vault/`, the server or
  `legal/`. Nothing says what to cancel or cut.
- Colours, sizes, spacing and timings only from `web/app/tokens.css`; tap targets at least 44px; every new word in
  Chinese and English.

## Tests

Unit tests as above. `scripts/check-app.ts`: the overview's top merchants for a month (amounts and order), one opens
its month's lines and Back returns to the same month; the home's coming-up card on a day with a charge due, one opens
its lines; the demo's home. In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`,
`npx tsx --test tests/design.test.ts`, `SHOTS=<a folder outside the repo> npm run test:app`. Look at the new pictures.
Paste the outputs in the PR (Chinese and English). Don't merge, don't push to `main`.
