# Review of C33 (WorkBuddy): invented CSV copies whose balances follow from their amounts

Branch: origin/workbuddy/moneylens-fixture-balances, commit 9f46e22d. Reviewed in a detached worktree (/tmp/rv-c33) and a scratch copy (/tmp/mut-c33); no tracked file touched.

VERDICT: CHANGES (small). The behaviour is right and the privacy property holds in everything I threw at it. But the card's rule "every rule has a test that fails without it" is not met for two of the privacy guards (finding 1 and 2), and those are exactly the rules the card says matter most. Add two tests and it is an APPROVE.

## Commands run (tools/moneylens, Node 22) and results
- `npm ci`: ok.
- `npx tsc --noEmit`: exit 0, no errors.
- `npx tsx --test tests/*.test.ts`: 948 tests, 948 pass, 0 fail (137 s).
- `npm run test:page` (builds the check page and app, then checks it): "statement check page: ok", "cache in the browser: ok".
- `git diff --stat origin/main...HEAD`: 6 files, all inside the card's "Change only" list (README.md, src/fixture/csv.ts, src/fixture/invent.ts, tests/fixture-balances.test.ts (new), tests/fixture.test.ts, web/check/main.ts). Nothing else touched. The web/check change is only the balance wording, zh and en.
- Did not run `npm run test:app`.

## The card, rule by rule
- Balances follow from invented amounts, first balance invented, each next = previous + that line's amount, in the reader's order, with its sign (one column, out/in apart, card balance owed): done (`followed`, csv.ts); tests for one column, split, newest first, card.
- Written as the original wrote them (decimal mark, grouping, sign/parentheses, currency sign and place, quotes): done (`numberLike`, `numberStyle`, `join`); tested by seven sample layouts plus a unit test of numberLike. It also keeps CR/DR (extra, fine).
- Amounts stay invented digit for digit as before: tested with pinned before/after strings; passes.
- Reconciles when the original did; off by the same difference at the same step when it did not: done and tested (single column, split).
- Layout not settled or no balances: as before; tested with pinned strings.
- Copy is read back and falls back to one-by-one invention unless the layout and the sums match the original: done (last lines of `followed`).
- No amount or balance of the original in the copy: guard `leaks()` (exact cell core, plus any 6+ digit core as a substring). Held in all my checks below, but see findings 1 and 2.

## Privacy property: my own checks (scratch copy only, invented data)
- 15 hand-made edge files x 60 seeds, and a generator of 150 random reconciling files (4 to 11 lines, ungrouped amounts, quoted comma-grouped balances, negative balances) x 5 seeds = 750 copies.
- In the 750 copies: 750 followed (read back with a balance column and reconciled), 0 fell back, 0 copies not reconciling, 0 copy balances numerically equal to any original amount or balance (compared as numbers, not strings, so a formatting difference could not hide a match).
- One copy AMOUNT (not balance) equalled an original amount or balance numerically (1 in about 4,000 values). Amounts are invented independently as before, and the card keeps that unchanged, so this is pre-existing and by chance (finding 5).
- Edge files, all followed 60/60 and reconciling, balances never equal to an original number: decimal comma with dot grouping ("1.234,56"), debit/credit apart with parenthesised balances, newest-first with debit/credit apart, card newest-first with owed balances, card with negative balances, "CAD 2500.00" prefix, trailing minus ("14.95-"), zero balances and zero amounts, quoted descriptions with commas and doubled quotes, thousands grouping to 1,234,567.89, tab delimiter, tiny values (1.00 to 5.00) where coincidences are likely, an off-balance original newest-first (copy reproduced "mismatch -450" exactly). Multi-account file with numeric account numbers: 60/60 followed with both accounts reconciling.
- The first invented balance: drawn digit-for-digit from the original's first balance (`Inventor.text`), or, on a card, placed so balances keep the side of zero; passes through the same leak guard; mutating it to use the original's own first balance is caught (mutant 11).
- Constant-0.5 source of digits (the card's own trick): copy balance 11.10 would equal original amount 11.10; the real code refuses it and falls back (balances then 5.55 / 55.55 / 55.55, invented one by one). Correct.

## Mutation tally (scratch copy /tmp/mut-c33; each mutant applied alone to src/fixture/csv.ts or invent.ts; run: fixture-balances, fixture, invent tests, plus tsc)
RESULT: 31 of 40 applied mutants are caught by at least one test. 9 survive. (41 were written; one, "force decimal mark to '.'", did not apply because its text did not match, so it is not counted. I did not retry it. Decimal comma is covered by a real sample, the French sample, so I expect it to be caught.)

Caught (31): amounts sign flipped; off-by difference dropped; card sign (rho) fixed at 1; off-step sign flipped; leak guard removed entirely; leak guard exact-cell part removed; leak guard ignoring the original's balance column; first balance = the original's own; same-side-of-zero draw removed; score ignoring sign agreement; read-back guard removed; read-back layout check removed; balance-only row not given a zero amount; quotes of the original not kept; CR/DR never turned; CR/DR mark ignored on reading; header row not skipped; grouping not applied; grouping not taken from the neighbouring columns; parentheses negatives dropped; trailing minus dropped; inner minus ("$-4.50") dropped; signs not removed when a negative becomes positive; "wanted negative" ignored; currency sign and its place dropped; cents padding dropped; lossy cents truncation allowed; plus sign handling dropped; negative style not taken from neighbouring columns; the whole follow step disabled; order of the lines reversed.

SURVIVED, no test catches (9):
1. Leak guard: the original's AMOUNT columns left out of the secrets (`[column, ...money]` -> `[column]`). I confirmed this is a real hole, not an equivalent mutant: with the constant-0.5 source and an original with amounts 0.50, 9.99, 11.10 and balances 1.12, 11.11, 22.21, the mutant writes a balance of 11.10, an original amount. The existing "would be one of the original's" test (test 7) only uses a balance, never an amount.
2. Leak guard: the long (6+ digit) substring check removed. No test makes a copy balance contain a long original number inside a longer cell.
3. Read-back sums check removed (layout check is still tested; the "same sums as the original" comparison is not independently tested).
4. Row-fit filter (`fits`) removed (rows with a different field count than the layout).
5. `(layout.header && header < 0)` guard.
6. `was.statements.length !== read.statements.length` guard.
7. "every statement line has a tag and a copied amount" guard.
8. "the reader's balance equals the printed balance (turned or not)" consistency guard.
9. Card kind: `credit` forced false. I tried a card whose balances carry "DR" marks; copies were identical, so this is probably equivalent or only matters for CR/DR cards on a card account (untested combination). Treat as "unproven", not a hole.
Items 3 to 8 are defensive "give up and fall back" guards: removing them can only make the tool write a copy it should have refused, which is the safe direction to fail in a test-less way, but the card says every rule needs a failing test.

## Findings by severity
1. MEDIUM (tests): no test that an original AMOUNT cannot come out as a copy balance. File tests/fixture-balances.test.ts, test "a balance that would come out as a number of the original is not used" (about line 160): it only uses original balances 1.11 and 11.10. Add a case with the constant-0.5 source where the colliding number is an original amount (my file above). Mutant 1 shows nothing catches it today. The main loop test checks amounts and balances against the original with `secrets`, but only for 25 seeds of seven samples and only by exact string, so it cannot see a rare collision.
2. MEDIUM (tests): no test for the 6+ digit substring rule (csv.ts line with `long.some`). Add a case where a copy balance in a grouped cell would contain a long original number.
3. LOW (tests): defensive guards 3 to 8 above are unexercised. Cheap to cover with a file whose rows have extra fields, a headerless file, and two accounts where the copy's account count would change.
4. LOW (behaviour): a CSV whose amounts and balances are written with no cents ("2500", "3495") follows in only 23 of 60 seeds, and falls back to one-by-one balances the rest (numberLike returns null when the copy needs cents the cell does not show). Safe, and the card allows the fallback, but the README says nothing about it. One sentence in the README would do.
5. LOW (privacy, pre-existing): amounts are still invented independently, so a copy amount can equal an original amount by chance (1 in the 750 copies). The card keeps amounts "as now", so not this PR's fault; the operator's look-over (IMP-9) is the guard. Consider noting it in the README.
6. LOW (speed): `followed` reads the file three times and loops up to 24 times per statement. Measured in tsx: 500 lines 0.4 s, 1000 lines 0.6 s, 2000 lines 1.6 s, 5000 lines 9.9 s (roughly quadratic). Fine for a statement; a very long export could freeze the page for several seconds. Not a blocker.
7. INFO: when the original is off, the copy is off by the same difference at the same step, which discloses that difference; the card asks for this, and the README says so.
8. INFO: README and web text were updated and are accurate to the code. `Not yet:` now says PDF only; correct.

Edge cases the card names, my result: newest-first (ok), debit and credit apart (ok), card's balance owed (ok, including negative-owed and newest-first cards), negative balances (ok), parentheses (ok), currency signs before/after/code (ok), thousands grouping (comma, space, dot; ok), decimal comma (ok), quotes and doubled quotes (ok). No failure found.

## What was done about it (Claude, 2026-11-29)

- Findings 1 and 2: two tests in `tests/fixture-balances.test.ts`. One: with every digit as 5, the
  balances that would follow are 11.10 (the original's last amount) or 11.11 (its second balance),
  and neither is used. Two: with every digit as 1, the first balance that would follow is
  12,223.34, which holds the original's last amount 2,223.34, and it is not used (the copy still
  reconciles). Each was checked against its mutant: leaving the amounts out of the secrets fails
  both; taking the long-substring rule out fails the second.
- Findings 4 and 5: the README says that a file written without cents often falls back to
  balances invented one by one, and that an amount can still be one of the original's by chance
  (the operator's look over the copy, IMP-9, catches that).
- Finding 3 (the defensive guards, mutants 3 to 8): not covered. Each can only make the tool
  refuse a copy and fall back to the old way, which is the safe direction. Left for when the tool
  is next changed.
- Finding 6 (speed on very long files): noted; a statement is far shorter.
