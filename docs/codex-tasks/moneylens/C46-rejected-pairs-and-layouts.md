# C46: "no" rejects one pair, and a join keeps every CSV layout (C43 findings 7 and 8)

Written by Claude Code for Codex, 2026-12-12. One branch, one PR: `codex/moneylens-c46-rejected-pairs-and-layouts`.
Read `AGENTS.md`, `tools/moneylens/README.md`, this folder's `README.md`, `docs/moneylens.md` (ACC-4, CLS-1), the
review `docs/moneylens/reviews/c43-accounts-moves-codex.md` (findings 7 and 8) and the C45 card first. The targets are
the two `todo` tests in `tools/moneylens/tests/review-accounts-moves-codex.test.ts` ("rejecting one candidate leaves a
later true match eligible", "a second CSV layout stays recognisable"). C45 left them `todo`; now they are fixed.

## Fix

7. **"No" means "not these two", not "never".** Today `answerMove(…, false)` and `setUnpaired(…, true)`
   (`src/app/transactions.ts`) set `unpaired: true` on both lines, so neither can ever pair with anything.
   - New optional field on `Txn` (`src/core/model.ts`): `notWith?: string[]`, the ids of lines the person said are not
     its other half. Saying no to A–B (in either function) adds B to A's `notWith` and A to B's, sorted, no duplicates;
     undoing (`setUnpaired(…, false)`, the ledger's undo) takes them out again (an empty list is stored as `undefined`).
     Nothing writes `unpaired` any more.
   - `pairMoves` (`src/core/transfers.ts`) skips a candidate when either line lists the other in `notWith`; `Leg` gets
     the field. `unsureMoves` then offers A with a later true partner C, and `pairSavedMoves` pairs A–C at C's import
     when both are worded like a move (that is the test).
   - A line with `unpaired: true` (written by an older version) stays out of pairing exactly as now: old vaults read
     as before.
   - Two devices each saying no to a different pair for the same line can each replace `notWith`; one id may be lost
     on one side. Because both lines record it, the pair stays rejected as long as either side still has it. Say this
     in a comment; no merge logic for it.
8. **A join keeps every CSV layout.** Today `moveInto` keeps the survivor's `layout` and drops the others, so a CSV in
   the other account's layout (no account number in it) is no longer recognised.
   - New optional field on `Account`: `layouts?: CsvLayout[]`, the layouts of accounts put into it that differ from its
     own `layout` (compare with `sameLayout` in `src/app/whose.ts`; keep the first of equal ones).
   - `moveInto` adds them. The reconciling pass (`src/app/relationships.ts`) recomputes the survivor's `layouts` from
     its merged records' `layout` and `layouts`, the same way it recomputes `also`, and writes only when it differs.
   - `whose` matches a CSV against `layout` or any of `layouts`, still "one open match only": two open accounts that
     both match is no match.

Make both tests real (remove `todo`) and add, in the same file: no with A–B, then undo, then A–B offered again; a
line rejected with B but `unpaired: true` from an old vault is still never offered; after two devices join different
accounts into one survivor and sync, the survivor knows all three layouts.

## Don't

- Don't change `src/vault/`, the server, `legal/`, or anything a person sees.
- No stored field renamed or removed; `notWith` and `layouts` are new and optional.
- Same pairs as before for every existing test.

## Tests

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`, `npx tsx --test tests/design.test.ts`,
`SHOTS=<a folder outside the repo> npm run test:app`. Paste the outputs in the PR. Invented data only. Don't merge,
don't push to `main`.
