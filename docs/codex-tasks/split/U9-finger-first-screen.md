# U9: the finger always lands where it means to, and the first screen shows what happened

**From:** the design audit `docs/codex-tasks/split/U8-look-audit-report.md` (Codex, 2026-12-19), findings #1, #2, #3, #6, #8.
Steve, 2026-12-19: 两清 is to beat every app like it.
**Files:** `site/src/split/SettleView.tsx`, `site/src/split/LedgerPage.tsx`, `site/src/split/graph.ts` (only to read sizes), `site/src/split/split.css`, `site/src/split/words.ts` if a word changes, and `site/scripts/split_check.ts` (checks below).
**Command:** `npx tsx tests/split-screens.test.ts`, then everything CI runs (README in this folder).

## What to build

Fix findings #1, #2, #3, #6, #8 of the report, each as its **Fix** says, looking again at its screenshots in
`docs/codex-tasks/split/U8-shots/` before and after. Where a fix in the report would break one of the
rules below, keep the rule and say in the PR what you did instead. Where you find the report wrong (the
screen doesn't do what it says), say so and leave it.

- In `split_check.ts`'s `tick` mode, add: on a 320x568 phone with four transfers, tapping a ring and then the same point again (after the layout settles, and also 80ms later) never marks a second transfer; joining from a link and choosing the last of many names lands at the top of the ledger; with a search typed, the first match is above the dock.
- Finding 1 matters most: a second tap must never mark someone else paid.

## Rules

- Tokens only, night colours, taps at least 44px (48 where crowded), every word in both languages,
  short and plain; reduced motion: nothing moves; nothing about the arithmetic, what's stored or the
  server changes (AGENTS.md, this folder's README).
- Every finding fixed at 320x568 and 390x664, in Chinese and English.

## When it's done

The command passes and CI is green. The PR shows, for each finding, a before and after picture at the
size the report used, and lists any finding left as it was, with why.
