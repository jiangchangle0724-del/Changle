# C31: a year's report

**Who:** WorkBuddy writes. Claude reviews.
**Where:** a new folder `C:\Users\OWNER\Documents\WorkBuddy\moneylens-c31`, a clone of
`https://github.com/jiangchangle0724-del/Changle.git`, branch `workbuddy/moneylens-year-report` from `origin/main`;
push that branch. No pull request, no merge, never `main`, no deploy, no keys.
**Why:** "Reports and exports" are in scope (`docs/moneylens.md`, `VAULT-1`, `PRIV-6`). At tax time, or at a year's
end, a person wants one page with the year: what came in and went out, by category, month by month.
**Read first:** `AGENTS.md`, `docs/DESIGN.md`, `tools/moneylens/README.md`, section 6.1 of `docs/moneylens.md` (no
advice), and as patterns: `src/app/overview.ts` (`overviewData`, how months are summed), `src/core/analytics.ts`
(`summarize`, read only), `src/app/export.ts` (the CSV and its formula guard), `web/app/ui/Overview.tsx`,
`web/app/ui/Goals.tsx` (a layer, its sync), `docs/moneylens/reviews/budgets-claude.md` and `goals-claude.md`.
**Change only:** new `src/app/report.ts`, `web/app/ui/Report.tsx`, `tests/report.test.ts`; `web/app/ui/App.tsx` and
`Demo.tsx` (a layer `report`, as `goals`), `web/app/ui/Overview.tsx` (a button to it), `web/app/i18n.ts`,
`web/app/styles.css`, `tests/third-import.test.ts` (only as C28 did), `scripts/check-app.ts`.
**Run** in `tools/moneylens` (Node 22): `npm ci`, `npx playwright install chromium`, `npx tsc --noEmit`,
`npx tsx --test tests/*.test.ts`, `npm run test:app`. All pass; look at the new pictures.
**Data:** invented only.

## What it does

- `reportOf(store, year)`: for each currency, for each category (expense and income kinds; transfers and moves left
  out, as the overview leaves them), the amount of each of the year's twelve months and the year's total, from
  `summarize` (split lines by their parts, refunds lowering spending); the uncategorized apart; the year's money in,
  out and left over. The years there are: those with lines, newest first.
- The screen 年度报告 / "Year report": a choice of year; per currency, a table: categories down, months across, the
  total last (the widest table scrolls inside its panel, not the page); in and out first. Words describe; no advice.
- 导出这一年（CSV） / "Export this year (CSV)": the same table as a file `moneylens-report-2026.csv`, the CSV's formula
  guard as `export.ts` has it, amounts as decimals; and its export recorded as C26's are (`recordExport`, kind
  `transactions`).
- Print: the page prints as the table alone (a print stylesheet), in the page's language.
- Reached from the overview (看板) with a button 年度报告.

## Tests

- `tests/report.test.ts`: the totals equal `summarize` for the year and for each month; splits, refunds and moves;
  currencies apart; a closed account's lines left out as the overview leaves them; the years listed; the CSV (its
  header, a formula-looking name guarded, decimals).
- Browser: open the report from the overview, choose a year, the table's words; export; zh and en; pictures
  `report`, `report-en`; axe on each.
- Every rule has a test that fails without it.

## Hand back

Push the branch. Reply with the commit hash, the commands you ran and what they said, and any choice you made.
