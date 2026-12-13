# T6: waiting is seen
**From:** the T3 report, `docs/codex-tasks/split/T3-touch-audit-report.md`: items N1–N4 and K4.
**Files:** `site/src/split/Sheets.tsx` (N3, N4), `site/src/split/Receipts.tsx` (N2, K4),
`site/src/split/Ledgers.tsx`, `site/src/split/syncing.ts` and `site/src/split/SplitApp.tsx` (N1),
`site/src/split/split.css`, and new words in `site/src/split/words.ts` (zh and en, different).
**Command:** `npx tsx tests/split-screens.test.ts`, then everything CI runs (README in this folder).
## What to do
1. **N3** Locking and unlocking a ledger: while it waits, its row says 正在锁上… / 正在打开…
(Locking… / Unlocking…) with a still busy mark, is `aria-busy`, and looks disabled.
2. **N4** Removing a member, and deleting a ledger for good: the confirm buttons get `busy` (the
shared Button's), not only `disabled`. The confirmations themselves stay.
3. **N2** A receipt still sending or being read gets 跳过 (Skip): it leaves the batch, and the ready
ones can be saved without it. A late answer for a skipped one is dropped, and its photo is
cleaned up the way a closed batch's is today.
4. **K4** Receipts' amounts: Enter closes the keyboard (ignored while an input method is composing);
`inputMode="numeric"` for a currency without decimals, `decimal` otherwise.
5. **N1** A phone just signed in, with no ledgers of its own yet: while the account's ledgers are
read, the list shows it's looking (skeleton rows and 正在找你的账本 / Finding your ledgers); if
the read fails, that it couldn't, with 重试 (Try again). With ledgers on the phone, they show at
once, as now. `syncMine` tells its state; what it syncs doesn't change.
## When it's done
The command passes, CI is green, and the PR shows (screens or words) each waiting state.
