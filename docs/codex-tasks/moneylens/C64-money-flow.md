# C64: where the money came from and where it went (a flow chart)

The overview has a donut of spending and a list of income. A flow chart says it in one picture: each month's income sources on the left, flowing into spending categories on the right, with what was saved (or drawn from savings) as its own band. Copilot Money and Monarch both have one.

Read `AGENTS.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first. Four other cards (C62 to C66) run at the same time: put new i18n keys next to the related keys and new CSS next to the related rules, never at the end of `i18n.ts` or `styles.css`, and merge `origin/main` before opening the PR. One PR on branch `codex/moneylens-c64-money-flow`.

## 1. The chart (`web/app/ui/charts.tsx`)

- **Data.** For the month shown in Overview and each currency: income by category (`receivedFrom`) on the left, spending by category (`spentOn`) on the right, from the same `summarize` figures the page already uses. Moves between the person's own accounts are left out, as everywhere.
- **Balance band.**
  - Income above spending: the difference is a "存下 / Kept" band on the right.
  - Spending above income: a "动用存款 / From savings" band on the left.
- **Drawing.** SVG, one column per side, bands proportional to amounts.
  - The six largest on each side; the rest join "其他 / Other".
  - Category colours from `category.ts`; tokens for everything else.
  - Labels never overlap: small bands get their label in a list under the chart.
  - It fits 390px wide; wider screens get more room, not a bigger font.
- **Tapping.** A band or a label opens its lines, through the same drill-down the donut uses (`LinePick`), including "Kept" (the month's income lines) and "Other".
- **Motion.** Bands grow in with the token easing; with reduced motion they appear at once.
- **Accessibility.** The SVG has a title, and a text table of the same flows sits behind a "看数字 / See the numbers" disclosure for screen readers and checking.

## 2. Where (`web/app/ui/Overview.tsx`)

- A section "钱的流向 / Where the money went", below the spending donut.
- Shown only when the month has both income and spending. Otherwise one line says why there is nothing to draw.

zh and en, tokens, 48px for tap targets (labels and the disclosure).

## Tests (invented data only)

- **Data.**
  - The flows add up: left equals right.
  - "Kept" and "From savings" appear only when they should.
  - Moves are excluded; currencies are separate; "Other" gathers past six.
- **Drawing.** It is stable for a fixed input (snapshot the SVG geometry numbers, not pixels); labels don't overlap at 390px.
- **Tapping.** A band opens the right lines.
- **Browser walk.** `scripts/check-app.ts` opens Overview in the demo, sees the chart, taps a band and comes back, in zh and en.
- **Checks.** The usual ones in `tools/moneylens`.
- **Records.** Brief, status and this card index. Not SEC-9; Claude reviews.
