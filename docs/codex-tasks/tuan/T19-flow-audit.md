# T19: 流程体检: every step of the main flows, on a phone, photographed, counted and timed

**Files:** `tools/tuan/tests/e2e/audit.spec.ts` (new; skipped unless `AUDIT=1`), `docs/audit/tuan-2026-12-13/`
(new: one contact sheet per flow and `README.md`). Nothing else: no change to the app.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run build`, then
`AUDIT=1 CI=1 npx playwright test --project=chromium tests/e2e/audit.spec.ts`, and the usual `npm test` still passes.

Why (Steve, 2026-12-13): "对整个站进行深度的检查和优化，看看有没有哪些步骤可以简化，以及功能设计可以优化，要做的 user
friendly". Before changing flows we need the facts: every screen and tap of each main flow as a person does it.

## The flows (happy path, as a first-time person; the test accounts and helpers in `tests/e2e/help.ts`)

1. **Buyer from a link**: open a group buy's link (as from WeChat) → add two goods → checkout → pick up at a
   point → name and phone → place the order → the order page.
2. **Buyer from home**: `/tuan` → search a good → its page → add → the cart → checkout → place → the order page.
3. **Asking for a shop**: `/tuan/sell` → 免费开店 → sign in (the stand-in's code) → each step → sent.
4. **First group buy**: a new shop's 我的团 → 开团 → the editor's steps (two goods with photos, a pickup
   point, when it closes) → open it → share its link.
5. **Running orders**: a group buy with three orders → confirm one → mark it paid → hand it over → the
   bulk moves on the other two.
6. **Dressing the shop**: 装修店铺 → style, colour, cover, logo, words, 收款方式, save → the shop's page.

## For each step

- A screenshot at 390 × 844 (JPEG quality 60), the moment the step's screen has settled.
- What the person did: taps, fields typed (and how many characters), choices made, pages scrolled.
- How long the screen took to settle after the tap (from the tap to the last layout shift or response).
- A note when something is in the way: a word that may not be understood, a field that could be guessed or
  remembered, a step that could be skipped or merged, a wait without a sign, a jump, a dead end.

## What to hand in

- `docs/audit/tuan-2026-12-13/<flow>.jpg`: one contact sheet per flow, its screenshots in order, each with its
  step number, at most 2400 px tall (two or three rows), under 600 KB.
- `docs/audit/tuan-2026-12-13/README.md`: per flow, a table (step, screen, what was done, taps, characters
  typed, settle ms, note) and its totals (taps, characters, screens, seconds of waiting); then, across flows,
  the ten things most worth simplifying, each with the step it's at and what a simpler version would be.
  Facts first; suggestions marked as suggestions.

## Done when

The audit command produces the six sheets and the README; `npm test` passes; the PR shows the six sheets in its
description.
