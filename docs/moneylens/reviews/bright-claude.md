# C23: bright, a dashboard with charts, insights into the person's own spending (review by Claude)

**Author:** Codex (GPT), from card C23. **Reviewer:** Claude Opus 5.5, a model other than the author's.

## Verdict

**APPROVE**, with the reviewer's changes below.

## What was checked

- `web/app/styles.css`: paper and ink on `:root`, as 跟一单; text at least 4.5:1 (axe on every picture).
- `web/app/ui/charts.tsx`: `Ring`, `Bars`, `Pace` in SVG; their figures also in words (lists and tables), an
  `aria-label` each, no motion with reduced motion.
- `web/app/ui/Dashboard.tsx`: one home screen for the app and the demo: this month (money out, in, left over, the
  pace against last month), up to four insights, where it went, the last six months, the accounts and the buttons.
- `src/app/insights.ts`: from the person's own lines only (as the overview reads them); each kind, its thresholds,
  the by-day comparison; the words describe and never advise (no "should", nothing about investing).
- Run here: `npm test` (861: 860 pass, 1 old `todo`), `npm run test:app` (53 pictures, looked at).

## Changed by the reviewer

1. The ring drew no colours: its SVG attributes were written in camel case (`strokeWidth`, `strokeDasharray`), which
   Preact passes on unchanged and SVG ignores; they are written as SVG names them now (`stroke-width` …), as the app's
   icons already were.
2. The category colours were mixed 45% toward ink, which made the charts dark; 70% now, bright but still deep on
   paper (the figures are in words beside them).
3. The month-by-month table broke amounts and month names across lines; they stay on one line now.
4. The bars have a legend (收入, 支出) beside their colours.
5. The currency is named on the dashboard only when the vault has more than one.

## Findings (none blocking)

1. The pace line sums the month again for each day (a month's days times the lines of fifteen months): quick for a
   year of a person's lines, slower for many years. Summing once, day by day, would do.
2. The browser check once found the focus not yet on a new screen's heading (`先定一个口令`); it passed on the next two
   runs. A timing to watch.
