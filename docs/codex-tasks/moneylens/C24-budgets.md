# C24: budgets, a monthly amount per category, and how much of it is used

**Who:** Codex (GPT) writes this slice. Claude (another model) reviews it and runs the browser checks.
**Where:** the folder `work-c24` beside the instruction file you were given: a plain copy of the card's branch (no
git; do not run git). Its packages are in `work-c24/tools/moneylens/node_modules`; install nothing, use no network.
**Why:** Steve (the owner), 2026-11-29: after the dashboard (C23), the next of the designs he asked for: an amount
for each category for a month, and on the home screen how much of it is used. Budgets are in scope ("Budgets and
savings goals", `VAULT-1`, `BAK-2` in `work-c24/docs/moneylens.md`); goals are not part of this card.
**Read first:** `work-c24/AGENTS.md`, `work-c24/docs/DESIGN.md` (tokens, tap targets, motion, two languages), the
securities-law row of section 6.1 in `work-c24/docs/moneylens.md` (describe the person's own numbers; no advice), and
the code: `src/app/ledger.ts` (how a record kind is read and checked: `read`, `BOOK`, `bookOf`),
`src/app/transactions.ts` (`makeRule`, `firstTime`, `takeBack`, `Changed`, `outcome`), `src/vault/sync.ts` (`add`,
`change`, `remove`, `list`; read only), `src/core/money.ts` (`parseAmount`, `isMinor`, `toDecimalString`),
`src/core/analytics.ts` (`summarize`; read only), `src/app/insights.ts` ("usual"), `src/app/export.ts`,
`src/app/demo.ts`, `web/app/ui/Dashboard.tsx`, `web/app/ui/charts.tsx` (`categoryClass`), `web/app/ui/Ledger.tsx`
(its editor under a row, its amount field, how a change is saved and synced), `web/app/ui/App.tsx` (`LAID`, `Home`),
`web/app/ui/Demo.tsx`, `web/app/ui/Privacy.tsx`, `scripts/check-app.ts`.
**Change only:** new `src/app/budgets.ts`; `src/app/insights.ts` (only to share "usual" with budgets.ts);
`src/app/export.ts` (`settingsJson`); `src/app/demo.ts` (its budgets); new `web/app/ui/Budgets.tsx`;
`web/app/ui/Dashboard.tsx`; `web/app/ui/App.tsx` (the new layer and `Home`'s props only); `web/app/ui/Demo.tsx` (the
same); `web/app/ui/Privacy.tsx` (only the words on what the settings file holds); `web/app/i18n.ts`;
`web/app/styles.css`; new `tests/budgets.test.ts`; `tests/export.test.ts` (only for the new field);
`tests/third-import.test.ts` (only if its list of layers must name the new one); `scripts/check-app.ts` (new steps);
and a new `work-c24/CHANGES.md`. Nothing in `src/server`, `src/vault`, `src/web`, `src/core`, the readers, the
sign-in, unlock, erase or import code, or `tests/golden.ts`.
**Run** in `work-c24/tools/moneylens`: `npx tsc --noEmit`, `npx tsc --noEmit -p src/server/tsconfig.json`,
`npx tsx --test tests/*.test.ts` (all must pass). The reviewer runs the browser check and looks at every picture.
**Data:** invented only (SEC-12).

## 1. The records (`src/app/budgets.ts`, tested on Node)

```ts
export type Budget = { id: string; category: string; currency: string; amount: number; made: string };
export function budgetsOf(store: Store): Budget[];               // the ones that count
export function setBudget(store: Store, b: { category: string; currency: string; amount: number }): Changed;
export function removeBudget(store: Store, category: string, currency: string): Changed;
export type Progress = { category: string; currency: string; amount: number; spent: number; left: number;
  expected: number; state: "within" | "ahead" | "over" };
export function progressOf(budgets: readonly Budget[], totals: Readonly<Record<string, Totals>>, today: Day): Progress[];
```

- Kind `"budget"`, group `BOOK`. Fields: `category`, `currency`, `amount` (the currency's smallest unit, a whole
  number above 0 that `isMinor` accepts), `made` (an ISO time).
- One counts only when its category is an expense category of `bookOf(store)` (built-in or the person's own), its
  currency is the currency of one of the person's accounts that are not closed, and its amount and time fit. Any
  other is left out, not trusted (as ledger.ts does); it stays in the store.
- One per category and currency. When two devices each made one, the newest `made` counts (the same time: the
  smaller id). `setBudget` changes the one that counts (`store.change`) and removes the others for that category and
  currency; with none, it adds one. Its `made` is now, or just after the newest budget for that pair, whichever is
  later (as `firstTime` does for rules, so a device whose clock is behind still wins with the newest change).
  `removeBudget` removes every one for that pair. Wrong input (a category that is not an expense category, a
  currency no open account has, an amount of 0 or below, not whole, or too large): `{ ok: false, why: "invalid" }`
  and nothing written.
- `progressOf`, for this month (the one `today` is in), from the dashboard's month totals (`summarize` from the first
  of the month to `today`, as `Dashboard.tsx` makes them):
  - `spent`: the category's spending in that currency exactly as `summarize` counts it (the amount the ring shows for
    it: splits, refunds and moves as there), never below 0 (a month whose refunds are larger used none of it).
  - `left`: `amount - spent` (below 0 when over). `expected`: the part of the amount for the days gone,
    `floor(amount * day of the month / days in the month)`.
  - `state`: `over` when `spent > amount`; else `ahead` when `spent - expected >= amount / 10`; else `within`.
  - A budget whose category has no spending this month still shows (spent 0). Order: over, then ahead, then within;
    in each the largest share used first; then by category id, then currency.
- "Usual" for the screen in part 2: the average a month of the three whole months before this one, per currency and
  expense category, the same number `insights.ts` uses (share it, do not write it twice). A category with no
  spending in those months has none.

## 2. The budgets screen (`web/app/ui/Budgets.tsx`)

A new layer `budgets` over the open vault (in `LAID` as `["open"]`, known to the page's history as the other layers
are; the demo has it too), reached from the dashboard (part 3).

- Heading 「预算」 / "Budgets"; one line: 「每类每月一个额度，从每月 1 号算起。」 / "An amount for each category for a
  month, counted from the 1st."
- With accounts in more than one currency: a choice of currency at the top (each a button, at least 48px); with one,
  nothing.
- The expense categories as rows (at least 48px each): those with a budget first (largest first), then those with a
  usual (largest first), then a button 「显示其他类别」 / "Show the other categories" that shows the rest (by name in
  the page's language). A row: the category's colour dot (`categoryClass`, so it matches the ring), its name, 「每月
  $400」 or 「未定」 / "$400 a month" or "Not set", and 「近三个月平均 $290」 / "Last three months: $290 a month" when
  there is a usual.
- Tapping a row opens an editor under it, as the ledger's does (one open at a time): an amount field (its label the
  category's name and 「每月预算」; `inputmode="decimal"`; read with `parseAmount` in that currency as the ledger's
  hand-entered amount is), a button 「用平均值 $290」 / "Use the average, $290" that fills the field when there is a
  usual, 「保存」, 「删掉这个预算」 / "Remove this budget" when one is set, and 「取消」. A wrong amount says why in
  words beside the field (「金额要大于 0，比如 400 或 400.50」 / "The amount has to be above 0, like 400 or 400.50").
- A change is saved and synced as the ledger's changes are (its sync line too).

## 3. The dashboard (`web/app/ui/Dashboard.tsx`)

- A section 「预算」 / "Budgets" after the insights and before the ring, when the vault has lines: up to five budgets
  for this month (part 1's order), then 「全部预算（12）」 / "All budgets (12)" when there are more, and a quiet button
  「改预算」 / "Change budgets" to the screen.
- Each: the colour dot and name, 「花了 $230，预算 $400」 / "$230 of $400", a bar of the share used (full when over),
  with a thin mark where `expected` is, and words that carry everything the bar shows: within 「还剩 $170」 / "$170
  left"; ahead 「还剩 $170，比按日子算的多花了 $90」 / "$170 left, $90 more than the days so far"; over 「超出 $35」 /
  "$35 over". The bar's colour by state (`--success-ink`, `--color-warning`, `--danger-ink`); the words, not the colour, carry it.
  The bar is `aria-hidden`; the words are read.
- With lines and no budgets: 「还没有预算。」 / "No budgets yet." and a button 「定预算」 / "Set budgets" to the screen.
- With no lines: no section.
- The pace line (C23's review, finding 1): `pace` sums all of the fifteen months' entries again for each day. Give
  `summarize` only the entries of the days it needs, or add up day by day once; the numbers stay exactly the same (a
  test shows it for a month with a split line, a refund and a move).

## 4. Export, demo and words

- `settingsJson` (`src/app/export.ts`): adds `budgets`, the ones that count: `[{ category, currency, amount }]`,
  `amount` as a decimal string (`toDecimalString`), sorted by category, then currency. `version` stays 1 (only added).
  The privacy screen's button and its words say the file holds budgets too (「导出分类、规则和预算（JSON）」).
- The demo (`src/app/demo.ts`): three budgets from its own lines: about 80% of one category's usual, about 100% of a
  second, about 120% of a third (rounded to whole dollars, never 0), so most days show more than one state.
- Every word in zh and en. They describe the person's own numbers and advise nothing: no "should", no "try", no 「建议」.
- Motion: the bar may grow with the tokens' duration and easing; with reduced motion it does not move.

## Tests

- `tests/budgets.test.ts` (new): records that do not count (an unknown category, an income or a transfer category,
  a currency no open account has, a closed account's currency, 0, below 0, not whole, too large, wrong types); the
  newest of two counts, the same time by the smaller id; `setBudget` adds, then changes the same record and removes
  the others; its time after a newer one from a device ahead; `removeBudget`; wrong input writes nothing;
  `progressOf`: `spent` equal to the ring's amount for that category with a split line, a refund and a move; never
  below 0; `expected` on the 1st, the 15th and the last day, rounded down, in February too; each state and its edge
  (exactly a tenth ahead; exactly the amount is not over); the order; currencies apart; "usual" equal to insights';
  `settingsJson` with budgets.
- The pace test of part 3.
- Every rule must have a test that fails without it. `tests/design.test.ts` stays green.
- `scripts/check-app.ts`: set 外食 to 400 by typing and another by the average button, see the dashboard's section with
  its words, change one, remove one; a wrong amount's words; in zh and en; pictures `budgets`, `budget-edit`,
  `home-budgets`, and `demo` (now with its budgets); every existing picture still taken; axe on each.

## Hand back

`work-c24/CHANGES.md`: the files you changed, the choices you made that this card left open, the commands you ran and
what they said, and anything you could not do. Then reply with one line.
