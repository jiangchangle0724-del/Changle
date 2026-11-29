# C23: bright and plain, a dashboard with charts, and insights into the person's own spending

**Who:** Codex (GPT) writes this slice. Claude (another model) reviews it and runs the browser checks.
**Where:** the folder `work-c23` beside the instruction file you were given: a plain copy of the card's branch (no
git; do not run git). Its packages are in `work-c23/tools/moneylens/node_modules`; install nothing, use no network.
**Why:** Steve (the owner), 2026-11-29: he wants more to see (charts), insights into what came in and went out, and a
plain, bright design. Bright is his call for this tool, as it was for 跟一单 (`tools/tuan`, since 2026-11-26): read
`work-c23/tools/tuan/README.md` ("The pages") and the top of `work-c23/tools/tuan/src/client/styles.css` (`:root`:
paper and ink), included in this copy for reference only (change nothing there). Two open-source apps were studied for ideas
(not code; one is AGPL): Sure's dashboard (cards: spending this month against last month as two running lines; where
it went as a ring with the total in its middle and a table of categories with amount and share) and ezBookkeeping's
phone screens (a big number for the month at the top; today, this week, this month, this year in short rows; a
colour per category).
**Read first:** `work-c23/AGENTS.md`, `work-c23/docs/DESIGN.md` (its tokens, tap targets, motion, two languages),
the securities-law row of section 6.1 in `work-c23/docs/moneylens.md` (no personalised investment advice, no
"advisor" or "planner"; insights describe the person's own past spending), and the code: `web/app/styles.css`,
`web/app/tokens.css`, `web/app/ui/App.tsx` (`Home`), `web/app/ui/Demo.tsx` (its copy of the home screen),
`web/app/ui/Overview.tsx`, `web/app/ui/common.tsx` (`moneyText`, `amountText`), `src/app/overview.ts`,
`src/core/analytics.ts`, `src/core/recurring.ts`, `src/app/demo.ts`, `scripts/check-app.ts`.
**Change only:** `web/app/styles.css`; new `web/app/ui/charts.tsx`; new `web/app/ui/Dashboard.tsx`;
`web/app/ui/App.tsx` (`Home` only) and `web/app/ui/Demo.tsx` (both show `Dashboard`); `web/app/ui/Overview.tsx`; new
`src/app/insights.ts`; `src/app/overview.ts` (only to share what both need); `web/app/i18n.ts`;
`tests/design.test.ts` (only where bright changes a rule it checks, and say so); new `tests/insights.test.ts`;
`scripts/check-app.ts` (new steps, and existing ones only where the home screen's words moved); and a new
`work-c23/CHANGES.md`. Nothing in `src/server`, `src/vault`, `src/web`, `src/core`, the readers, the sign-in, unlock,
erase or import code, or `tests/golden.ts`.
**Run** in `work-c23/tools/moneylens`: `npx tsc --noEmit`, `npx tsc --noEmit -p src/server/tsconfig.json`,
`npx tsx --test tests/*.test.ts` (all must pass). The reviewer runs the browser check and looks at every picture.
**Data:** invented only (SEC-12).

## 1. Bright (`web/app/styles.css`)

- On `:root`, as 跟一单 does: the page and sheets paper (`--color-paper`); cards, chips and fields greys mixed from
  paper and ink (`color-mix(in oklab, var(--night) 4% / 8%, var(--color-paper))`); text ink (`--night`), the second
  line and the second language a 64% mix; lines a 12% mix; the thing to press ink, with paper on it; the tools' amber
  only where something wants noticing, and as text in a deeper mix that reads on paper (`--gel-ink`; the same for
  success and danger). Headings in the text face. Every screen, the demo's too.
- Contrast: every text at least 4.5:1 on what it sits on (axe checks it in the browser).

## 2. Charts (`web/app/ui/charts.tsx`)

Hand-made SVG, no chart library; each with its numbers in words beside it (a chart is never the only carrier: a
caption or a table says the same), `role="img"` and an `aria-label` that says what it shows; no motion with reduced
motion; tokens only (a colour per category from the site's gels, mixed toward ink as 跟一单 does so they read on
paper; money in and money out in the success and danger inks).

- `Ring`: parts of a whole (where the money went this month), the total in the middle, then a list: colour, name,
  amount, share.
- `Bars`: months side by side, money in and money out for each, the month under them.
- `Pace`: spending so far this month day by day, and last month's line behind it, the two totals named above it.

## 3. The dashboard (`web/app/ui/Dashboard.tsx`)

The open vault's home screen (and the demo's: one component for both), top to bottom, at 390px first:

- This month: money out so far in large type, money in and left over under it, and `Pace`.
- Insights (part 4): up to four short cards.
- Where it went this month: `Ring`.
- The last six months: `Bars`.
- The accounts, as now, then the buttons as now (导入账单 first; 流水, 看板, 隐私和数据).
- With no lines yet: only the accounts and the buttons, and one line saying the charts come with the first import.

## 4. Insights (`src/app/insights.ts`, tested on Node)

```ts
export type Insight =
  | { kind: "over"; month: string; currency: string; by: number }                 // spent more than came in
  | { kind: "under"; month: string; currency: string; by: number }                // came in more than was spent
  | { kind: "rise"; category: string; currency: string; now: number; usual: number } // a category well above its usual
  | { kind: "fall"; category: string; currency: string; now: number; usual: number }
  | { kind: "kept"; currency: string; share: number; months: number }             // share of money in kept, last 3 months
  | { kind: "recurring"; currency: string; yearly: number; count: number };       // the charges that come back
export function insightsOf(store: Store, today: Day): Insight[];
```

- From the person's own lines only (as `overviewOf` reads them: kept accounts, each currency apart, moves not
  spending). "Usual" is the average of the three whole months before this one; "well above" is at least 25% and at
  least $50 more (in the currency's smallest unit, scaled by its decimals); at most two `rise`/`fall`, largest first.
  This month so far is compared by day: today's day of the month against the same days of the usual months.
- Words (zh and en) describe and do not advise: 「外食这个月 $412，比前三个月平均（$290）多 42%。」, 「这个月花的比进的多
  $320。」, 「最近三个月存下了收入的 18%。」, 「定期扣的钱一年约 $1,230，共 7 项。」. No "should", no "advisor", nothing
  about investing.

## Tests

- `tests/insights.test.ts` (new): each kind, its thresholds and edges (exactly 25%, $49.99), by-day comparison early in
  a month, currencies apart, closed accounts out, moves out, no lines, the order and the limit of two.
- `tests/design.test.ts` stays green: only the tokens, never written-out colours.
- Every rule must have a test that fails without it.
- `scripts/check-app.ts`: the home screen's dashboard with invented lines (its figures, one insight, the ring's list),
  in both languages; pictures `home-dashboard` and `demo` (the demo's home shows the dashboard too); every existing
  picture still taken, now bright.

## Hand back

`work-c23/CHANGES.md`: the files you changed, the choices you made that this card left open, the commands you ran and
what they said, and anything you could not do. Then reply with one line.
