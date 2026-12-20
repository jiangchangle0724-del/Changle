# C75: each screen brings its own styles

## Why

C65 split the scripts. Each screen's script loads when the screen does, and the first download has a CI budget (`scripts/budget.mjs`). The stylesheet is still one file of about 94 KB raw (16.8 KB gzip), and the phone downloads all of it before the first paint, even the rules for the annual report, the owner page, the survey and the research consent.

On 2026-12-20, Claude re-measured the CSS budget at 18,478 bytes gzip to give round 4 room. This card is the structural fix: a screen's own rules load with that screen.

## When

After round 4 (C67 to C71) is merged and before round 5's C72. It moves rules between files, so nothing else should be changing `styles.css` while it runs.

## Before you start

Read `AGENTS.md`, `docs/DESIGN.md`, `docs/briefs/moneylens.md`, `tools/moneylens/README.md`, `scripts/build-app.mjs`, `scripts/budget.mjs` and `web/app/ui/screen.tsx` first.

One PR on branch `codex/moneylens-c75-css-split`.

## 1. What stays in the first stylesheet

`styles.css` keeps only what the first screen a person can land on needs:
- tokens;
- the page, the bar and the tabs;
- buttons, fields, lists, sheets, notices and the sync chip;
- the signed-out page and consent;
- the home: the wallet, the month line, insights, net worth, coming up and the change cards.

## 2. Screen stylesheets

Every screen that `screen()` loads lazily gets its own stylesheet, with the rules only it uses:
- Overview and the flow chart;
- the report and the month review;
- budgets and goals;
- Transactions;
- 分一分 / Sort;
- import;
- devices, privacy, erase and closing;
- the survey, research, feedback and owner pages.

How they load:
- The screen's loader waits for its stylesheet as well as its script, so a screen never paints unstyled.
- The idle prefetch (C65) fetches the stylesheets too.
- Built names carry a content hash, like the scripts, and are served with the same caching and CSP (`style-src 'self'`, no inline styles).

A rule used by two or more screens stays in the first stylesheet, or goes in a shared screen stylesheet. Never copy a rule into two files.

## 3. Budget

- **Measure.** After the move, measure the first CSS.
- **Set.** Set the CSS budget to 10% above it, with a dated comment, as the JS budget is set.
- **Report.** The PR reports before and after, both raw and gzipped.

## Tests

- **No orphans.** A check in `npm test` that every class used in a lazily loaded screen's TSX is styled in the first stylesheet or that screen's stylesheet (a simple static scan is enough), so no rule is orphaned.
- **Browser walk.** `scripts/check-app.ts` still passes everywhere. Add one step that opens a lazy screen on a throttled connection and checks that its heading has its final computed font size on first paint.
- **Visual.** The CI screenshots must not change. If any does, the move lost a rule; fix it rather than updating the references.
- **Records.** Leave the brief, status and card index to Claude.
