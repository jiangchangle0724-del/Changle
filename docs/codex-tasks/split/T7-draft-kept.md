# T7: what was typed in 记一笔 isn't lost to a stray back

**From:** the T3 report, `docs/codex-tasks/split/T3-touch-audit-report.md`, item O1 (its first priority).
**Files:** `site/src/split/LedgerPage.tsx`, `site/src/split/AddExpense.tsx`, `site/src/split/draft.ts`
(only for a pure helper, with its test in `site/tests/` and its line in `.github/workflows/site.yml`),
`site/src/split/words.ts` (the two words below), `site/src/split/split.css` (only if a rule is needed).
**Command:** `npx tsx tests/split-screens.test.ts`, then everything CI runs (README in this folder).

## What there is today

记一笔 (`AddExpense`) keeps everything typed (the amount, who paid, how it's shared, the details,
a receipt's lines) in its own state. Closed without saving (✕, the phone's back, Esc), it unmounts,
and opened again it starts from a blank draft (a new expense) or from the expense as saved (one being
changed). Photos sent while it was open and never saved are taken off the server as it closes; that
stays as it is.

## What to build

1. Closed without saving after something was changed, 记一笔's draft is kept, in memory on the ledger
   page (`LedgerPage`), one for each thing that can be open: a new expense, a new one like another
   (`like`), and each expense being changed. Photos added in that opening are not kept (they leave
   the server as today): the kept draft has only the photos it started with.
2. Opened again for the same thing within 10 minutes (the same page, not reloaded), it starts from
   the kept draft, and says so under the amount: `draftBack` (zh 接着刚才没记完的, en Picking up where
   you left off) with a quiet small button `draftFresh` (zh 重新来, en Start over) that drops it and
   starts as it would today.
3. Saving, or deleting, drops the kept draft. So does the expense being changed by someone else in
   the meantime (it no longer is what the draft started from): then it starts from the expense as
   saved now.
4. Nothing is kept when nothing was changed, and nothing goes to localStorage or the server.

## When it's done

The command passes and CI is green; the reply says how a draft is told to be "changed", how a changed
expense is noticed, and what was left out.
