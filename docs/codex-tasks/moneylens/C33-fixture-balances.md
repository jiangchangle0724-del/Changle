# C33: invented CSV copies whose balances follow from their amounts (IMP-9, the fixture tool's next step)

**Who:** WorkBuddy writes. Claude reviews.
**Where:** a new folder `C:\Users\OWNER\Documents\WorkBuddy\moneylens-c33`, a clone of
`https://github.com/jiangchangle0724-del/Changle.git`, branch `workbuddy/moneylens-fixture-balances` from `origin/main`;
push that branch. No pull request, no merge, never `main`, no deploy, no keys.
**Why:** the statement check (`dist/moneylens-check.html`) turns a real statement into an invented copy the operator can
share (`tools/moneylens/README.md`, "The statement check, and fixtures from real statements"). Its numbers are invented
one by one, so a copy's balances no longer follow from its amounts and the reader leaves them out: an invented copy
cannot test reconciliation (ACC-2), which is what a fixture most needs to test.
**Read first:** `AGENTS.md`, `tools/moneylens/README.md` (the section above and "A statement in CSV"), `src/fixture/csv.ts`,
`src/fixture/invent.ts`, `src/core/anycsv.ts` (`readAnyCsv`: how it works out the amount and balance columns, the sign,
the order of the lines, and reconciles), `tests/fixture.test.ts`, `tests/invent.test.ts`, `tests/samples.ts`.
**Change only:** `src/fixture/csv.ts`, `src/fixture/invent.ts`, `tests/fixture.test.ts` (or a new
`tests/fixture-balances.test.ts`), `web/check/main.ts` (only its words about balances, zh and en), the README section.
**Run** in `tools/moneylens` (Node 22): `npm ci`, `npx tsc --noEmit`, `npx tsx --test tests/*.test.ts`, `npm run test:page`.
All pass.
**Data:** invented only (SEC-12): the samples in `tests/samples.ts` and new ones you invent.

## What it does

- When `readAnyCsv` understood the file's layout and it has a column of balances, the invented copy's balances follow
  from its invented amounts: the first line's balance invented, each next one the one before plus that line's amount,
  in the order the reader read them (oldest first or newest first) and with its sign (one amount column, or money out
  and money in apart; a credit card's balance owed). Each balance is written as the original column wrote its
  numbers: the same decimal mark, grouping, sign or parentheses, currency sign and its place, and quotes.
- The amounts stay invented as now (digit for digit). A copy read back by `readAnyCsv` reconciles, as the original did.
  An original that did not reconcile gives a copy that does not either, by the same difference.
- Everything else as now: a file whose layout the reader did not settle, or with no balances, is invented one number at
  a time; no number of the original appears in the copy (the tests that check this keep passing).

## Tests

- For each sample with balances (one amount column, debit and credit apart, newest first, a card, negative balances,
  thousands grouping, a currency sign), the copy is read back with the same layout and reconciles, and no amount or
  balance of the original is in it.
- An original that is off by some amount gives a copy off by the same amount.
- Without balances, or with a layout unclear, the copy is as before.
- Every rule has a test that fails without it.

## Hand back

Push the branch. Reply with the commit hash, the commands you ran and what they said, and any choice you made.
