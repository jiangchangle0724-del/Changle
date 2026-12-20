# U10: every sheet and 记一笔 fit a small phone, with nothing hidden or on top of something else

**From:** the design audit `docs/codex-tasks/split/U8-look-audit-report.md` (Codex, 2026-12-19), findings #4, #5, #7, #20, #21, #22, #23.
Steve, 2026-12-19: 两清 is to beat every app like it.
**Files:** `site/src/split/AddExpense.tsx`, `site/src/split/Join.tsx`, `site/src/split/Sentence.tsx`, `site/src/split/split.css`, `site/src/split/words.ts`.
**Command:** `npx tsx tests/split-screens.test.ts`, then everything CI runs (README in this folder).

## What to build

Fix findings #4, #5, #7, #20, #21, #22, #23 of the report, each as its **Fix** says, looking again at its screenshots in
`docs/codex-tasks/split/U8-shots/` before and after. Where a fix in the report would break one of the
rules below, keep the rule and say in the PR what you did instead. Where you find the report wrong (the
screen doesn't do what it says), say so and leave it.

- Check each at 320x568 and 390x664, Chinese and English, and on the same screens with a long name and a huge amount (`$99,999.00`, `JP¥9,999,999,999`).
- The keypad and its timing (`keys.ts`) stay exactly as they are: finding 21 is about the amount above it, not the keys.

## Rules

- Tokens only, night colours, taps at least 44px (48 where crowded), every word in both languages,
  short and plain; reduced motion: nothing moves; nothing about the arithmetic, what's stored or the
  server changes (AGENTS.md, this folder's README).
- Every finding fixed at 320x568 and 390x664, in Chinese and English.

## When it's done

The command passes and CI is green. The PR shows, for each finding, a before and after picture at the
size the report used, and lists any finding left as it was, with why.
