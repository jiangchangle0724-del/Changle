# C28: savings goals

**Who:** WorkBuddy writes. Claude reviews, and runs the browser checks.
**Where:** a clone of `https://github.com/jiangchangle0724-del/Changle.git` in its own new folder (not one another
task uses). Start from the branch `claude/moneylens-next` (it has this card); make the branch
`workbuddy/moneylens-goals`; commit; push that branch. No pull request, no merge, never `main`, no deploy, no keys
anywhere. If you cannot push, write `git diff origin/claude/moneylens-next` to
`C:\Users\OWNER\Documents\Codex\2026-11-25\new-chat\Changle-moneylens-c4-isolated\reviews-in\c28.patch`.
**Why:** "Budgets and savings goals" are in scope (`docs/moneylens.md`, `VAULT-1`); budgets went live on
2026-11-29 (card C24). This card adds goals: an amount to reach in one account, by a date or not, and how far the
account has come.
**Read first:** `AGENTS.md`, `docs/DESIGN.md`, `tools/moneylens/README.md`, section 6.1 of `docs/moneylens.md`
(describe the person's own numbers; no advice), and C24 as the pattern to follow: `src/app/budgets.ts`,
`tests/budgets.test.ts`, `web/app/ui/Budgets.tsx`, the budgets section of `web/app/ui/Dashboard.tsx`, the C24
steps in `scripts/check-app.ts`, `docs/moneylens/reviews/budgets-claude.md` (what went wrong the first time: read it).
Also `src/app/ledger.ts` (accounts, and the import records' `account`, `closing`, `to`).
**Change only:** new `src/app/goals.ts`, `web/app/ui/Goals.tsx`, `tests/goals.test.ts`; `src/app/export.ts`;
`src/app/demo.ts`; `web/app/ui/Dashboard.tsx`, `App.tsx` (a new layer `goals`, as `budgets`), `Demo.tsx`;
`web/app/i18n.ts`; `web/app/styles.css`; `tests/export.test.ts` and `tests/third-import.test.ts` only as C24 did;
`scripts/check-app.ts` (new steps). Nothing in `src/server`, `src/vault`, `src/core`, sign-in, unlock or import.
**Run** in `tools/moneylens` (Node 22): `npm ci`, `npx playwright install chromium`, `npx tsc --noEmit`,
`npx tsc --noEmit -p src/server/tsconfig.json`, `npx tsx --test tests/*.test.ts`, `npm run test:app`. All pass.
**Data:** invented only.

## 1. The records (`src/app/goals.ts`)

- Kind `goal` in the book's group: `{ id, name, target, account, by?, made }`. `name`: the person's words, 1 to 60
  characters after trimming. `target`: whole, above 0, `isMinor`. `account`: an account that is not closed and not a
  credit card; the goal's currency is that account's. `by`: a day (`YYYY-MM-DD`), optional. `made`: as budgets.
- `goalsOf(store)`: the ones that fit, checked each time they are read (any other is left out, not trusted), in the
  order they were made. `setGoal(store, goal)` adds one, or changes the one with that id; `removeGoal(store, id)`.
  Wrong input: `{ ok: false, why: "invalid" }`, nothing written.
- `progressOf(goal, store, today)`: `saved`: the account's balance at the end of its latest statement that states one
  (the import record with the latest `to` among those with a `closing`); `asOf`: that `to`; none: no balance yet.
  `left = target - saved` (0 when reached). With `by` after `asOf`: the months from `asOf` to `by` (a part month
  counts as one), and `perMonth = ceil(left / months)`; `by` on or before `asOf` and not reached: past.

## 2. The goals screen (`web/app/ui/Goals.tsx`) and the dashboard

- A layer `goals` reached from the dashboard. It lists the goals; each opens an editor under it (as budgets do):
  name, amount, account (only the accounts a goal can be in), the day (optional), 「保存」, 「删掉这个目标」, 「取消」;
  a button 「新目标」 / "New goal" opens an empty one. Wrong input says why in words beside its field.
- The dashboard: a section 「目标」 / "Goals" after budgets, with lines in the vault and at least one account a goal
  can be in. Each goal: its name; 「存了 $12,000.00，目标 $15,000.00」; a bar; 「截至 11 月 20 日的账单」;
  with `by`: 「到 2027 年 6 月 30 日还差 $3,000.00，每月约 $430.00」, past: 「已过 2027 年 6 月 30 日，还差 …」,
  reached: 「到了」. No balance yet: 「这个账户还没有带余额的账单」. None: 「还没有目标。」 and 「定目标」.
- Words in zh and en; they describe the arithmetic and advise nothing (no "should", no 「建议」).

## 3. Export and demo

- `settingsJson`: `goals: [{ name, currency, target, account, by }]`, `target` as a decimal string, in the order
  made. The Privacy page's export button says it holds goals too.
- The demo: one goal on its savings account (「应急备用金」 / "Emergency fund", a target above its balance, a day
  next year).

## Tests

- `tests/goals.test.ts`: records that do not fit (each rule); add, change, remove; wrong input writes nothing; the
  balance from the latest statement with one; months and `perMonth` (a part month, the last day, February, `by`
  passed, reached); currencies; the export.
- `scripts/check-app.ts`: set a goal, change it, a wrong amount and a wrong name, remove it; the dashboard's words;
  zh and en; pictures `goals`, `goal-edit`, `home-goals`, and the demo with its goal; axe on each.
- Every rule has a test that fails without it.

## Hand back

Push the branch. Reply with the commit hash, the commands you ran and what they said, and any choice you made that
this card left open.
