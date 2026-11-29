# C17: the transactions screen, part two: a line split, a line entered by hand, the same line twice; and C16's finding 3

**Who:** Codex (GPT) writes this slice. Claude (another model) reviews it and runs the browser checks (SEC-9).
**Where:** the folder `work-c17` beside the instruction file you were given: a plain copy of `main` (no git; do not
run git). Its packages are in `work-c17/tools/moneylens/node_modules`; install nothing, use no network.
**Read first:** `work-c17/AGENTS.md` (design rules: `var(--…)` tokens only, night colours, tap targets 44px, 48 where
several sit close; every word a person reads in Chinese and English), `work-c17/tools/moneylens/README.md`, assessment
section 1.13 (`work-c17/docs/moneylens/security-assessment.md`), and the code of the transactions screen:
`src/app/transactions.ts`, `src/app/ledger.ts`, `web/app/ui/Ledger.tsx`, `web/app/i18n.ts`, and its tests
(`tests/transactions.test.ts`, `tests/review-ledger-codex.test.ts`).
**Change only:** `src/app/transactions.ts`, `src/app/ledger.ts` (`madeAt` only), `web/app/ui/Ledger.tsx`,
`web/app/i18n.ts`, `web/app/styles.css`, `scripts/check-app.ts` (new steps only), `tests/review-ledger-codex.test.ts`
(take `todo` off finding 3 only), a new `tests/ledger-edit.test.ts`, and a new `work-c17/CHANGES.md`. Nothing in
`src/server`, `src/vault`, `src/web`, the readers or `tests/golden.ts`.
**Run** in `work-c17/tools/moneylens`: `npx tsc --noEmit`, `npx tsc --noEmit -p src/server/tsconfig.json`,
`npx tsx --test tests/*.test.ts`. Not `npm run test:server`, `test:app` or `test:page`: they need a runtime that is not
here. The reviewer runs the browser check, so write its steps carefully.
**Data:** invented only (SEC-12): no real accounts, statements, names, keys or tokens.

## 1. A line split (`splitLine`)

In `src/app/transactions.ts`:

```ts
export type Part = { category: string | null; amount: number; note?: string };
/** Splits a line into parts (the person's own, CLS-1), or takes its split away (null). */
export function splitLine(store: Store, id: string, parts: readonly Part[] | null): Changed;
```

- `unknown`: the vault holds no such line. `invalid`: fewer than 2 or more than 12 parts; an amount that is not a safe
  integer, is zero, or has the other sign from the line's; parts that do not add up to the line's amount exactly
  (`total` in `src/core/money.ts`); a category that is not null and not one the book knows; a line that is one half of
  a pair (`pair` set). A part's note is tidied (`tidy`, at most `NOTE_MAX`); an empty one is left out.
- Stored as the line's `splits` (`src/core/model.ts`); nothing else of the line changes. Null takes `splits` out.
- The screen: in an open line's editor, "Split" shows one row per part (an amount and a category), starting with two
  (the whole amount, and an empty one), what is left to place, a way to add a part, and save. The person types amounts
  as money is written ("40", "40.5", "40.50"), read with `parseAmount` in the line's currency, and given the line's
  sign. A split line shows its parts in its second line instead of one category, its category chips are not shown, its
  sentence says the person split it, and "Don't split" takes the split away. What goes wrong is said by the rows.

## 2. A line entered by hand (`addLine`, `removeLine`)

```ts
export type Entered = { account: string; posted: Day; amount: number; description: string; category?: string | null; note?: string };
export function addLine(store: Store, line: Entered, today: Day): { ok: true; id: string } | { ok: false; why: "unknown" | "invalid" | "full" };
/** Removes a line entered by hand. A line that came with an import is not removed this way. */
export function removeLine(store: Store, id: string): { ok: true; removed: Txn } | { ok: false; why: "unknown" | "invalid" };
```

- `unknown`: the account is not held. `invalid`: the account is closed; `posted` is not a day, is after `today`, or is
  before 1900-01-01; the amount is zero, not a safe integer, or past `MAX_MINOR`; the description, tidied, is empty or
  longer than 200; a category that is not null and not known.
- Stored with `store.add("txn", groupOf(account), …)`: a new id, no `importId`, no `parser` (a line with no `importId` is
  one entered by hand: `model.ts`). Category and note as for a line imported.
- `removeLine` refuses a line with an `importId` (`invalid`). Any line whose `pair` is the removed line's id has its
  `pair` taken out in the same go. What it returns is enough to put the line back (undo: `store.add` again).
- The screen: "Enter a line" on the transactions screen (not in a line) opens a form: the account (the filter's
  account first, else the first kept), the day (`type="date"`, today by default, no later than today), money out or
  in, the amount, the description, a category (optional) and a note (optional). Saved, the line is in the list, with
  undo. Its sentence says the person entered it, and its editor offers "Remove this line", with undo. "Today" is the
  device's own day.
- The import screen already counts held lines when it checks for duplicates (`preview` in `ledger.ts`): show in a test
  that a statement holding a line entered by hand shows it as "maybe already there" (`likely`).

## 3. The same line twice (`twice`, `removeTwice`, `putBack`)

When the same statement is imported on two devices before either has sent it, its lines are in the vault twice, from
two imports (the import page's review, obligations; C16's review, next slices).

```ts
/** The lines that are another import's copy of a line the vault holds, newest first; `keeps`: the line that stays. */
export function twice(store: Store, account?: string): { txn: Txn; account: Account; keeps: string }[];
export function removeTwice(store: Store, ids: readonly string[]): { ok: true; removed: Txn[]; records: ImportRecord[] } | { ok: false; why: "invalid" | "full" };
/** Undo: the lines and the import records as they were. */
export function putBack(store: Store, removed: readonly Txn[], records: readonly ImportRecord[]): Changed;
```

- Alike: same account; both have an `importId`, and they are different; the same `posted`, `amount`, `description`,
  `memo` and `ref` (an absent one counts as ""). Lines alike within one import are separate purchases: never "twice".
  Lines entered by hand are never "twice".
- For each set of alike lines in an account: the import with the most of them keeps all of its own (a tie: the import
  whose record's `at` is earliest; no record: last; then the smaller id). Every alike line of every other import is
  "twice". `keeps` is one of the keeper's lines (the smallest id).
- `removeTwice` removes only ids that `twice` lists at that moment (any other: `invalid`, nothing removed), and changes
  each import record concerned: `lines` less, and `duplicates` more, by the number removed from that import, so that
  `lines + duplicates` stays what the statement held. Whole or not at all: if a step fails, what was done is undone,
  as `save` in `ledger.ts` does. A pair pointing at a removed line is cleared, as in `removeLine`.
- The screen: when the lines shown hold lines twice, a note above them says how many, with a way to see them (day,
  words, amount) and one press to remove them all, then undo.

## 4. C16's finding 3

`madeAt` in `src/app/ledger.ts`: a time later than 8.64e15 − 86 400 000 (a day before the latest a Date can hold)
counts as no time, so it comes last; a new rule can then always be given a later time than every other. Take `todo`
off finding 3 in `tests/review-ledger-codex.test.ts`; it must pass.

## Tests

- `tests/ledger-edit.test.ts` (new), on Node, with a `Store` and `MemoryCache` as `tests/transactions.test.ts` does:
  every rule above, each refusal with its `why`; whole or not at all (a store whose `add` or `change` refuses part-way,
  as `tests/review-ledger-codex.test.ts` does for a cache); undo puts everything back as it was; other accounts and
  lines untouched; the import records' counts; a line entered by hand seen as `likely` by the import preview; a pair
  cleared; a split line's parts counted by `summarize` (`src/core/analytics.ts`).
- Every rule must have a test that fails without it.
- `scripts/check-app.ts`: in the transactions part, before its last "back": split a line into two parts and see the
  parts, take the split away; enter a line by hand, find it by searching its words, remove it, undo, remove it again.
  The same line twice the reviewer adds (it takes two devices).

## Hand back

`work-c17/CHANGES.md`: the files you changed, the choices you made that this card left open, the commands you ran and
what they said, and anything you could not do. Then reply with one line.
