# C66: small things that look wrong on a phone

Found by looking at every screen of the browser walk at 390px (2026-12-19).

Read `AGENTS.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first. Four other cards (C62 to C66) run at the same time: put new i18n keys next to the related keys and new CSS next to the related rules, never at the end of `i18n.ts` or `styles.css`, and merge `origin/main` before opening the PR. One PR on branch `codex/moneylens-c66-polish`.

## 1. The annual report's table cuts numbers

`web/app/ui/Report.tsx` (screenshot `53-report`): with amounts of eight digits or more, the first amount column loses its left part (`2,533.83` without `$` and the first digits).
- Digits must never be cut.
- The table scrolls sideways inside its card, with the row names fixed at the left, or the columns narrow by dropping the cents above $10,000.
- `font-variant-numeric: tabular-nums` everywhere in it.
- Check at 360px too.

## 2. Budgets lists every category

`web/app/ui/Budgets.tsx` (screenshot `38-budgets`): about 20 rows of "定预算", most of them categories the person never spends in.
- Show categories with a budget, or with spending in the last three months, first.
- Gather the rest under "还有 {n} 类近三个月没花钱 / {n} more with no spending in three months", collapsed and opened on a tap.

## 3. The same name twice on a line

In Transactions, a line shows the merchant name and then the bank's wording, even when the wording only repeats the name in capitals ("Tim Hortons" over "TIM HORTONS #1234"). When the folded wording, with store numbers (`#1234`) and trailing city or province tails removed, equals the folded name, show the wording only when the line is opened. Searching still matches it.

## 4. Look again

Walk every screen of `scripts/check-app.ts`'s pictures at 390 and 360px.
- Fix anything else that is cut, overlaps, wraps a single character onto its own line, or puts a button under the tab bar. List each fix in the PR.
- Change no wording and no behaviour beyond the fixes.

zh and en, tokens, 48px.

## Tests

- **Report table.** The browser walk asserts its cells aren't clipped (`scrollWidth <= clientWidth` per cell, or the scroller exists) with an invented year of large amounts.
- **Budgets.** Collapsed categories open, and a category with a budget is never hidden.
- **Wording.** A unit test covers the folding rule: it is hidden only when equal, and search still finds it.
- **Checks.** The usual ones in `tools/moneylens`. If screens changed on purpose, add the `update-screenshots` label as `site/README.md` says.
- **Records.** Brief, status and this card index. Not SEC-9; Claude reviews.
