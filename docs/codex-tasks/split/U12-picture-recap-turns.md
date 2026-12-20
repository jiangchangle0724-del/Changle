# U12: the 结清图, the recap and the page turn, finished to the last detail

**From:** the design audit `docs/codex-tasks/split/U8-look-audit-report.md` (Codex, 2026-12-19), findings #10, #15, #16, #17, #18.
Steve, 2026-12-19: 两清 is to beat every app like it.
**Files:** `site/src/split/split.css` (the page turn's title), `site/src/split/PictureSheet.tsx`, `site/src/split/paint.ts`, `site/src/split/picture.ts`, `site/src/split/SettleView.tsx` (only where the plan names people), `site/src/split/ReviewPage.tsx` and `site/src/split/review.ts`, `site/src/split/words.ts`.
**Command:** `npx tsx tests/split-screens.test.ts`, then everything CI runs (README in this folder).

## What to build

Fix findings #10, #15, #16, #17, #18 of the report, each as its **Fix** says, looking again at its screenshots in
`docs/codex-tasks/split/U8-shots/` before and after. Where a fix in the report would break one of the
rules below, keep the rule and say in the PR what you did instead. Where you find the report wrong (the
screen doesn't do what it says), say so and leave it.

- Starts after U9 is merged (both touch `SettleView.tsx`): start from the latest `origin/main`.

## Rules

- Tokens only, night colours, taps at least 44px (48 where crowded), every word in both languages,
  short and plain; reduced motion: nothing moves; nothing about the arithmetic, what's stored or the
  server changes (AGENTS.md, this folder's README).
- Every finding fixed at 320x568 and 390x664, in Chinese and English.

## When it's done

The command passes and CI is green. The PR shows, for each finding, a before and after picture at the
size the report used, and lists any finding left as it was, with why.
