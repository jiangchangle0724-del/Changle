# U11: the list, the receipts and the people say the right thing in the right place

**From:** the design audit `docs/codex-tasks/split/U8-look-audit-report.md` (Codex, 2026-12-19), findings #9, #11, #12, #13, #14, #19, #24.
Steve, 2026-12-19: 两清 is to beat every app like it.
**Files:** `site/src/split/Ledgers.tsx`, the start sheet (`Sheets.tsx` or where `开一个账本` lives), `site/src/split/Receipts.tsx`, `site/src/split/Claim.tsx` and the items view, `site/src/split/LedgerPage.tsx` only for the row's receipt mark, the people sheet, `site/src/split/StorageSheet.tsx`, `site/src/split/split.css`, `site/src/split/words.ts`.
**Command:** `npx tsx tests/split-screens.test.ts`, then everything CI runs (README in this folder).

## What to build

Fix findings #9, #11, #12, #13, #14, #19, #24 of the report, each as its **Fix** says, looking again at its screenshots in
`docs/codex-tasks/split/U8-shots/` before and after. Where a fix in the report would break one of the
rules below, keep the rule and say in the PR what you did instead. Where you find the report wrong (the
screen doesn't do what it says), say so and leave it.

- Another Codex task does U9 (SettleView.tsx, LedgerPage.tsx's header) and U10 (AddExpense.tsx, Join.tsx) at the same time: keep to your findings' places.

## Rules

- Tokens only, night colours, taps at least 44px (48 where crowded), every word in both languages,
  short and plain; reduced motion: nothing moves; nothing about the arithmetic, what's stored or the
  server changes (AGENTS.md, this folder's README).
- Every finding fixed at 320x568 and 390x664, in Chinese and English.

## When it's done

The command passes and CI is green. The PR shows, for each finding, a before and after picture at the
size the report used, and lists any finding left as it was, with why.
