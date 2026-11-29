# Second model's review: budgets (card C24), by Sonnet 5.5

Kept as written. What was done about each finding: `budgets-claude.md`.

Verdict: APPROVE

Second review of C24 (budgets). I read budgets.ts, Budgets.tsx, the Dashboard, insights, overview, export, demo and
the tests in full, and ran tests/budgets.test.ts and tests/export.test.ts (29 pass). I found no blocking defect.
The findings below are all non-blocking.

## Areas of the request

1. budgets.ts records (what counts, newest wins, setBudget/removeBudget, throwing input): nothing blocking.
   A budget counts only with an expense category, an open account's currency, an `isMinor` amount above 0 and a
   well-formed time. The newest wins, then the smaller id. setBudget takes max(now, newest + 1) from every record of the
   pair, so a device whose clock is behind still wins. It is capped at LATEST, which cannot throw in toISOString.
   Wrong input writes nothing. Only finding 1 (a test gap) and finding 6 (a rare race) touch this area.
2. progressOf: nothing found. `expected` is right on the 1st (amount/days floored), on the last day (= amount) and in
   February; the tests cover these. The largest amount is 1e13, so amount*31 and (spent-expected)*10 stay below 2^53.
   There is no division by zero (amount > 0, days >= 28). The states and their order are right, and "exactly a tenth"
   and "exactly the amount" are tested at their edges. The share sort uses correctly rounded divisions, so equal shares
   tie exactly.
3. usualOf and paceOf: paceOf matches the old per-day summarize (summarize counts each entry alone, and the test
   compares the two for CAD, USD and EUR with a split, a refund and a move). usualOf has a real difference from
   insights, see finding 2.
4. Screens: no wrong or lost amount found; see findings 3 to 5 for smaller points.
5. Advice and missing words: nothing found. Every key exists in zh and en, and the words only describe the person's
   numbers. No "should", "try" or 建议.
6. Tests: see findings 1 and 2.

## Findings

1. Not blocking. src/app/budgets.ts:69 and tests/budgets.test.ts.
   `.filter((at) => !Number.isNaN(at))` in setBudget has no test that fails without it. No test calls setBudget on a pair
   that holds a record with a bad time (the "made: yesterday" records are in `transport`, which setBudget is never
   called on).
   Scenario: a record from another app version has made "n/a". Without the filter, newest is NaN, `new Date(NaN)
   .toISOString()` throws a RangeError, and setBudget throws on Save.
   Why it matters: the card says every rule needs a test that fails without it, and this guards an input that throws.
   Fix: add `record({ made: "n/a", amount: 100 })` before a setBudget on the same pair and assert ok and one record left.

2. Not blocking. src/app/insights.ts:10-19 and tests/budgets.test.ts (usual test).
   The card says "usual" is the same number insights.ts uses, and the test list asks for "usual equal to insights'".
   Only the rounding (`usualAmount`) is shared. insightsOf's `usual` is `usualAmount(sum)` where `sum` adds the first N
   days of each of the three prior months (the `previous` ranges stop at today's day of the month). usualOf adds
   whole months. Both are correct for their own words, but they give different numbers.
   Scenario: on 15 November, with 600.00 dining spread evenly over each of the prior months, the insight says usual
   about 300.00 and the budgets screen says "Last three months: $600.00 a month".
   The test does not compare with insights, and the "rounded to the nearest unit" check (90001/3 = 30000.33) would
   also pass with floor.
   Fix: say in CHANGES.md that the numbers differ by design (or make the card's premise true). Add a rounding-up case
   (90002 gives 30001).

3. Not blocking. src/app/insights.ts:10,19.
   `usualOf` keeps a category when `sum > 0`, but `Math.round(sum/3)` is 0 for a sum of 1 or 2 minor units.
   Scenario: 0.02 spent in a category over three months gives usual 0. The row says "Last three months: $0.00 a
   month", and the button "Use the average, $0.00" fills 0.00, which the editor rejects with "above 0".
   Fix: filter on `usualAmount(sum) > 0`.

4. Not blocking. web/app/ui/Dashboard.tsx:100 and Budgets.tsx.
   "All budgets (12)" opens a screen that lists amounts only, not how much each has used. With more than five budgets,
   the progress of the rest is shown nowhere. The label promises more than the screen shows.
   Fix: say so in CHANGES.md, or show `progressOf` words on the budgets screen rows.

5. Not blocking, accessibility. web/app/ui/Budgets.tsx:115-130.
   (a) After Save, Remove or Cancel, the editor unmounts and focus falls to the page body, so a keyboard or
   screen-reader user loses their place. Focus should return to the row's button.
   (b) A wrong amount is announced once through role="alert", but focus stays on Save. A second submit with the same
   wrong text sets invalid to true again, so nothing changes and nothing is announced.
   (c) removeBudget returns "unknown" when another device already removed the budget. The screen then says "没存上"
   although the budget is gone.
   Fix: focus the row button on close and the field on invalid, and treat "unknown" on remove as done.
   Ledger.tsx follows the same pattern, so this may be accepted as the house style.

6. Not blocking, rare. src/app/budgets.ts:76.
   Two devices that both hold two records for one pair and both run setBudget at the same moment each remove the
   record the other changed. If a removal beats a concurrent change in the merge, the budget disappears.
   Fix: none needed now. If wanted, remove only records that are not the newest and leave removal of old duplicates to
   a later pass.

7. Not blocking, nit. src/app/budgets.ts:34 and src/app/export.ts:51.
   (a) The time pattern accepts "2026-02-31T…" (Date.parse gives 3 March) and "T24:00:00Z". Such a time counts
   and sorts as a real one.
   (b) settingsJson sorts with `localeCompare`, so the order of the exported file depends on the ICU locale, while
   budgets.ts sorts with its own `compare`.
   Fix: use `compare` in export.ts. For (a), no action is needed.
