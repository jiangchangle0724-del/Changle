# C45: fix what the second look at accounts and moves found (C43)

Written by Claude Code for Codex, 2026-12-12. One branch, one PR: `codex/moneylens-c45-fix-accounts-moves`.
Read `AGENTS.md`, `tools/moneylens/README.md`, this folder's `README.md`, `docs/moneylens.md` (ACC-4, CLS-1), the
review `docs/moneylens/reviews/c43-accounts-moves-codex.md` and Claude's answer on PR #1423 first. The targets are the
`todo` tests in `tools/moneylens/tests/review-accounts-moves-codex.test.ts`.

## Fix (the review's numbers)

1. **A merged account is never removed.** `moveInto` (`src/app/transactions.ts`) keeps the record and marks it
   `mergedInto: <survivor id>`. Every reader of accounts (`accounts` in `src/app/ledger.ts`, `whose.ts`, the screens,
   export) leaves such records out. After each sync and when the vault opens, a reconciling pass (idempotent, writes
   only what differs) re-points every line, import, goal and rule that names a merged account to its survivor,
   following chains; a cycle resolves to one deterministic survivor (say the smallest id); the survivor's `also` is
   recomputed as the union of every number it absorbed, so two devices replacing the array lose nothing. Make the
   finding-1 tests pass and keep them.
2. **Only a reciprocal pair is a move.** A line counts as paired (in `classify`, in the overview's totals, in
   `unsureMoves`, and in the ledger) only if its partner names it back. The reconciling pass clears a link that is not
   returned, deterministically, so competing answers from two devices end in reciprocal pairs only. Finding-2 tests.
3. **Decided otherwise: keep.** After a merge a pair whose two lines are now in one account still counts as a move;
   the two cancel, which is the right total. Turn the finding-3 test into one that asserts that: no income or
   spending from the pair, both lines still paired.
4. **No merge across two named banks.** `joinable` leaves out an account whose bank and this one's are both named and
   differ (compared as `whose` compares them). Finding-4 test.
5. **`save` checks its destination again.** An existing account chosen in a preview that has since been closed,
   merged or changed kind or currency is refused with a reason the import screen says, and the preview is made
   again. Finding-5 test.
6. **Of the person's own filings, only the two pairing categories can be paired or asked about** (`transfer`,
   `card-payment`; not `investing` or any other). `movable` in `src/app/ledger.ts`. Finding-6 test.
9. **Fast enough at 20,000 lines.** `unsureMoves` is computed once per change of the vault, not at each render of the
   home (`App.tsx`, `UnsureMoves`) or again in `answerMove`; `pairMoves` (`src/core/transfers.ts`) visits only the
   incoming lines within the window of each outgoing one (sort each currency-amount bucket by day, search into it).
   Same pairs as before for every existing test. Finding-9 test, with a time bound that holds on CI's machines.

**7 and 8 stay as they are** (accepted): leave their tests `todo` with the reason "accepted, C45".

## Don't

- Don't change `src/vault/`, the server, `legal/`, or what a person sees beyond the import screen's new reason (in
  both languages).
- No stored field renamed or removed; `mergedInto` is new and optional, and a vault without it reads as before.

## Tests

The review's tests above, real (not `todo`) except 7 and 8; every other test as it is. In `tools/moneylens`
(Node 22): `npm ci`, `npm run typecheck`, `npm test`, `npx tsx --test tests/design.test.ts`,
`SHOTS=<a folder outside the repo> npm run test:app`. Paste the outputs in the PR. Invented data only. Don't merge,
don't push to `main`.
