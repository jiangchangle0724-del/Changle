# C77: how much is left this month, and a calendar of what's coming

## Why

The question people check a money app for is "how much can I still spend this month?". Copilot and Monarch answer it with budgets the person has to set up first. MoneyLens knows the person's recurring pay and bills (`findRecurring`), their goals and what they have spent, so it can answer without any setup.

## When

After C69 (insights, the month-end forecast and "bill before money") and C72 (colours).

## Before you start

Read `AGENTS.md`, `docs/DESIGN.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first.

One PR on branch `codex/moneylens-c77-left-to-spend`.

## 1. The figure (`src/app/left.ts`, new, pure)

`leftToSpend(store, today)` works per currency:
- **Income.** This month's income so far, plus recurring income still expected this month.
- **Minus:**
  - recurring bills still to come this month;
  - this month's goal contributions still to make (from goals with a date);
  - spending so far.
- **Result:** "这个月还能花 $X / $X left this month" and "每天约 $Y / about $Y a day" for the days left.
- **Breakdown.** Every part is listed, so the person can check it.
- **Not enough to go on.** No recurring income found, or under two months of history: no figure. Say what is missing instead.

## 2. The calendar (`web/app/ui/Coming.tsx`, new; the home's "接下来 7 天" card opens it)

- **The grid.** A month grid:
  - pay days as jade dots;
  - bills as amber dots;
  - today ringed.

  Tapping a day lists what lands on it.
- **Projected balance.**
  - Line: for an account with a known balance (C63), its expected balance across the month, as a thin line under the grid.
  - Warning: days where it would go below zero are marked in the warning colour, with the same words as C69's "bill before money".
- **Getting around.** The next and previous months are a swipe or arrows away. Back closes, as every screen does.

## 3. On the home

A "还能花 / Left to spend" figure joins the wallet card's first face (C68), with an ⓘ that shows the breakdown. Without enough to go on, it isn't shown.

zh and en, tokens, 48px, reduced motion.

## Tests (invented data only)

- **The figure.** Each part on crafted ledgers. Pay twice a month, pay on the 31st, a bill already paid early, a goal without a date and two currencies.
- **When it hides.** No figure without recurring income.
- **The calendar.** Its dots match `findRecurring`, and the projected balance matches C63's balance plus the charges.
- **Browser walk.** In the demo: see the figure, open the breakdown, open the calendar, tap a bill day.
- **Checks.** The usual ones and the budget.
- **Records.** Leave the brief, status and card index to Claude.
