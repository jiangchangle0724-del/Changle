# Review: budgets (card C24)

Card: `docs/codex-tasks/moneylens/C24-budgets.md`. Codex (GPT) started it on 29 November 2026 and ran out of its
quota halfway (it comes back on 4 December): it had written the records (`src/app/budgets.ts`), the usual amounts
(`src/app/insights.ts`), the export, the demo's budgets, the screen (`web/app/ui/Budgets.tsx`), the dashboard's
section and the day-by-day pace, with no tests and no browser steps. Claude reviewed that half and finished the card;
a second model, Sonnet 5.5, reviewed the whole (`budgets-sonnet.md`): APPROVE, seven findings, none blocking. What
was done about each is below.

## Codex's half: what Claude found and changed

1. A budget's time was checked with a pattern that turned every time with milliseconds into a bad one, and
   `toISOString` always writes them: every budget `setBudget` made, and the demo's three, would have been left out.
   A time is now the form `toISOString` writes, with or without milliseconds (tested).
2. Each record was checked by reading the whole book (the categories, the rules sorted) and the accounts again:
   now once for all the records read.
3. A budget's time had no ceiling: after one from a clock at the end of the year 9999, the next would get a time
   this form cannot say, and the budget would vanish. The last time of 9999 is now the latest (tested).
4. The pace line's day-by-day sum moved to `src/app/overview.ts` (`paceOf`), where Node tests reach it; it gives the
   same numbers as summarizing from the 1st to each day (tested with a split, a refund and a move).
5. Layout, after looking at the pictures: on the budgets screen a budget's amount sits on the right of its row (the
   rows were tall cards); on the dashboard the category and "spent, of how much" share a line; the pace mark is 2px.
6. `removeBudget` with nothing to remove says `unknown`.

## The second model's findings

1. The guard that keeps a bad time out of the newest time had no test; without it `setBudget` throws. Tested now.
2. "Usual" is the three whole months' average, not the by-day number the insights compare (only the rounding is
   shared). The card's words were wrong, the code is what the screen says (近三个月平均). The rounding is tested both
   ways now.
3. A three-month sum of one unit rounded to a usual of 0, offered as "use the average, $0.00", which the field
   refuses. A usual that rounds to nothing is no usual now (tested).
4. "All budgets (12)" led to the screen, which shows amounts, not progress: the budgets past the first five were
   nowhere. The button now shows them on the dashboard, under the first five, and back.
5. The screen: the focus is given back to the row when its editor closes (save, remove, cancel); a wrong amount
   moves the focus to its field each time, so it is read again; removing a budget another device had already removed
   counts as done. The browser check looks at the focus.
6. Two devices holding two records for one budget, both setting it at once, could each remove the record the other
   changed. `setBudget` no longer removes the others (they no longer count: the newest does); `removeBudget` still
   removes them all.
7. The export's order did not depend on the language for these ids, but now compares plainly. Times like
   2026-02-31 are accepted as Date reads them: they only order records, so left.

## Tests and checks

- `tests/budgets.test.ts` (15): which records count, the newest of two, `setBudget` and the clock of another
  device (and the year 9999), wrong input writes nothing, `removeBudget`, spent as the ring counts it (a split part,
  a refund, a move), never below 0, expected on the 1st, the 15th, the last day and in February, each state at its
  edge, the order, currencies apart, a closed account's lines out, the usual (months with no lines, rounding, a unit),
  the settings file, the pace line against the old sums.
- Each rule taken out in a scratch copy: 31 tried, 29 caught. The two not caught are the pace line's filters (days
  before the 1st, other currencies): they save work and change no number.
- `npm test`: 876, 875 pass, 1 old todo. `npm run test:server`, `npm run test:page`: ok. `npm run test:app`: ok,
  57 pictures (new: `budget-edit`, `budgets`, `budgets-en`, `home-budgets`; the demo's with its three budgets),
  axe on each; the steps set, change, remove and mistype a budget and check the focus.

Verdict: APPROVE, with the changes above made.
