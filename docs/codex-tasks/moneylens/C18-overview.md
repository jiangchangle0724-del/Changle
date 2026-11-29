# C18: the overview (看板); and the transactions screen's speed (C17's review findings)

**Who:** Codex (GPT) writes this slice. Claude (another model) reviews it and runs the browser checks (SEC-9).
**Where:** the folder `work-c18` beside the instruction file you were given: a plain copy of `main` (no git; do not
run git). Its packages are in `work-c18/tools/moneylens/node_modules`; install nothing, use no network.
**Read first:** `work-c18/AGENTS.md` (design rules: `var(--…)` tokens only, night colours, tap targets 44px, 48 where
several sit close; every word a person reads in Chinese and English), `work-c18/docs/DESIGN.md`,
`work-c18/tools/moneylens/README.md`, the review of the last slice (`work-c18/docs/moneylens/reviews/ledger-edit-claude.md`),
and the code you build on: `src/core/analytics.ts` (`summarize`, `monthly`), `src/core/recurring.ts` (`findRecurring`),
`src/core/classify.ts` (`classify`, `guessMerchant`), `src/app/ledger.ts`, `src/app/transactions.ts`,
`web/app/ui/Ledger.tsx` (how a screen opens the vault: `openRoom`, `keep`, `SyncLine`, `Shell`, `todayHere`),
`web/app/ui/App.tsx` (how the home screen opens the transactions screen: `lay("ledger")`, `LAID`), `web/app/ui/common.tsx`
(`moneyText`), `web/app/i18n.ts`, and `tests/transactions.test.ts` (how a test builds a vault).
**Change only:** a new `src/app/overview.ts`, `src/app/transactions.ts` (part 3 only), a new `web/app/ui/Overview.tsx`,
`web/app/ui/Ledger.tsx` (part 3; and moving `SyncLine`, `Shell` and `todayHere` to `common.tsx` if you share them),
`web/app/ui/common.tsx` (only to receive those), `web/app/ui/App.tsx` (only: the button on the home screen, the
`overview` entry in `LAID`, opening and closing the screen, as for `ledger`), `web/app/i18n.ts`, `web/app/styles.css`,
`scripts/check-app.ts` (new steps only), a new `tests/overview.test.ts`, `tests/ledger-edit.test.ts` (part 3's answers
only), and a new `work-c18/CHANGES.md`. Nothing in `src/server`, `src/vault`, `src/web`, `src/core`, the readers or
`tests/golden.ts`.
**Run** in `work-c18/tools/moneylens`: `npx tsc --noEmit`, `npx tsc --noEmit -p src/server/tsconfig.json`,
`npx tsx --test tests/*.test.ts`. Not `npm run test:server`, `test:app` or `test:page`: they need a runtime that is not
here. The reviewer runs the browser check, so write its steps carefully.
**Data:** invented only (SEC-12): no real accounts, statements, names, keys or tokens.

## 1. The numbers (`src/app/overview.ts`)

Nothing here touches the page or the network. Describe the person's own past; nothing forecasts or advises.

```ts
export type Share = { category: string | null; amount: number };
export type Flow = { month: string; income: number; spending: number; net: number };
export type CurrencyView = {
  currency: string;
  /** The chosen month's totals: `summarize` over its lines. */
  totals: Totals;
  /** The month's spending by expense category, and null for lines with no category (`unsortedOut`); largest first. */
  spending: Share[];
  /** The month's income by income category, and null for `unsortedIn`; largest first. */
  income: Share[];
  /** Each month from the chosen one less five (not before this currency's first month with lines) to the chosen one, oldest first. */
  flow: Flow[];
  /** Charges that come back (`findRecurring`), still going (`active`) as of `asOf`; largest `yearly` first, then merchant. */
  recurring: Recurring[];
  /** The sum of their `yearly`. */
  recurringYearly: number;
};
export type Overview = {
  /** Months ("YYYY-MM") with at least one line, newest first. */
  months: string[];
  /** The month asked for when it is in `months`, else the newest; null when there are no lines. */
  month: string | null;
  /** The chosen month's last day, or `today` when that is earlier; null with no month. */
  asOf: Day | null;
  currencies: CurrencyView[];
};
export function overviewOf(store: Store, o: { month?: string; today: Day }): Overview;
```

- Lines: the transactions of accounts that are not `closed` (closed ones are "left out of every total": `model.ts`),
  each in its account's currency. Totals are never converted between currencies (ACC-6).
- Classify (`classify(txn, bookOf(store))`) only the lines posted from the first day of the chosen month less 14
  months to the chosen month's last day: a vault of years must not classify every line. `months` needs no classifying.
- An entry for `summarize` is `{ posted, amount, currency, category: classified.category, pair, splits }` (a split
  line counts part by part; a paired line or a category of kind `transfer` is a move, not spending or income: ACC-4).
- `spending` and `income` come from `byCategory` (split by the category's kind) plus `unsortedOut`/`unsortedIn` as
  null; leave out zeros. A category whose refunds were more than its spending has a negative amount: it comes last.
- `flow` fills a month with no lines with zeros.
- Charges for `findRecurring`: lines posted no later than `asOf` in the classified window, money out (`amount < 0`),
  not paired, not in a `transfer` category; `merchant` is `classified.merchant`, else `guessMerchant(description)`; a
  split line counts whole. Group what it finds by currency.
- `currencies`: those with lines in the classified window, the one with most lines in the chosen month first, then
  by code.

## 2. The screen (`web/app/ui/Overview.tsx`)

- Opened from the home screen of an open vault by a button "看板 · Overview" beside 流水 (`ledgerLink`), and closed by
  the phone's back button, exactly as the transactions screen is (`App.tsx`). It opens the vault the same way
  (`openRoom`, `keep`, the sync line) and changes nothing in it.
- Top to bottom: the title; the sync line; a month `<select>` ("月份 · Month", options the `months`, written for the
  language with `Intl.DateTimeFormat`, `timeZone: "UTC"`: "2026年11月" / "November 2026"); then for each currency
  (headed by its code when there is more than one):
  - money in, money out, left over (收入 · 支出 · 结余; left over can be below zero);
  - where the money went (花在哪): one row per `spending` share: the category's name (null: 未分类), the amount, its
    share of the month's spending in whole per cent ("<1%" above 0 and under 1), and a bar whose length is its amount
    over the largest. A negative one shows its amount and no bar. The bar is never the only carrier: the words are
    there. Then where it came from (钱从哪来), the same for `income`;
  - when anything moved between the person's own accounts, one line saying how much went out and came in, and that it
    is not counted as income or spending;
  - month by month (这几个月): a table (`<caption>`, `<th scope>`) of `flow`: month, in, out, left over;
  - charges that come back (定期扣的钱): merchant, how often (每周、每两周、每月、每季度、每年), the usual amount
    ("约" / "about" before it when `varies`), the day the pattern points to next, and a year of it; then the total a
    year. Say they were found in the person's own transactions (same merchant, about the same amount, a steady gap) and
    that the next day is only where the pattern points. Nothing says what to cancel.
- No lines: one line saying there are none yet and that importing a statement brings them.
- Every word in Chinese and English (`i18n.ts`, keys starting `overview`). Amounts with `moneyText`. Words a statement
  brought (merchants) are written as text, never as HTML. No horizontal scrolling at 390px wide. Tokens only, night
  colours; the bars in the tools' amber. Nothing moves with reduced motion.

## 3. The transactions screen's speed (C17's review findings 1 to 3)

1. The screen must not classify every line to find the duplicates in sight. Export from `transactions.ts`
   `matchesSearch(txn: Txn, search: string): boolean` (the test `listed` already uses, case and accents aside) and use
   it in `listed`. `Ledger.tsx` works out `twice(store, filter || undefined)` once per change, not at every keystroke:
   `useMemo` keyed on the account filter and a counter that every change made on this screen and every sync bump
   (the screen's `setVersion` counter, turned into a value). Then it keeps those whose line `matchesSearch`. No
   `listed(…, most: Infinity)` anywhere.
2. After a line is entered by hand, `most` stays as it was. The entered line is drawn open at the top of the list,
   above the months, while it is not among the lines drawn; once it is among them, only there.
3. `removeTwice` and `putBack` answer `full` only when the vault refused a change for lack of room, and `invalid`
   for every other refusal (a line that is not one, a count that would go below zero).

## Tests

- `tests/overview.test.ts` (new), on Node, with a `Store` and `MemoryCache` as `tests/transactions.test.ts` does: each
  rule of part 1 (currencies apart; closed accounts left out; moves and transfer categories not spending; a refund
  lowers its category, and one below zero comes last; split parts by category; unsorted lines as null; the month
  asked for, a month not there, no lines; `asOf`; `flow` from the first month and with a gap month; a monthly
  subscription found and a weekly grocery shop at varying amounts not; a paired line never a charge; an alias's name
  as the merchant), and that a line posted before the classified window is not classified (a rule's `text` that
  only that old line matches must not change any answer, and `classify` is not called for it: count the calls with a
  wrapper only if you can do so without changing `src/core`).
- `matchesSearch`: the same answers `listed` gave before (case, accents, words in any order, the note).
- Every rule must have a test that fails without it.
- `scripts/check-app.ts`: at the end of the transactions part, just before it locks the vault: open 看板, read the
  month shown and one category's amount for a month the earlier steps put lines in, see the month-by-month table,
  take a picture `overview`, go back. Work the figures out from the lines the earlier steps saved.

## Hand back

`work-c18/CHANGES.md`: the files you changed, the choices you made that this card left open, the commands you ran and
what they said, and anything you could not do. Then reply with one line.
