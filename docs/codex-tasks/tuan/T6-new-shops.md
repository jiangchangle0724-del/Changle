# T6: 新开的店 on home: the new shops in a row of their own, and 新店 on their cards

**Files:** `tools/tuan/src/api.ts` (`HomeShop` only), `tools/tuan/src/server/store.ts` (`homeBook`
only), `tools/tuan/src/client/ui/Home.tsx`, `tools/tuan/src/client/styles.css`,
`tools/tuan/src/client/i18n.ts` (only the two keys named below), `tools/tuan/tests/api.test.ts`,
`tools/tuan/tests/e2e/flow.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then
`CI=1 npx playwright test --project=chromium tests/e2e/flow.spec.ts` (read `tools/tuan/README.md`,
"Run it", for what the browser tests need).

Why (Steve, 2026-12-12): a new shop needs its first orders most. For its first 30 days home gives it
more of the light: a row of its own near the top, and a tag on its card.

## 1. The server says when each shop came

- `HomeShop.since: number`: when the shop came (`shops.created_at`, ms). With a doc comment like the
  fields around it. `homeBook`'s query of the shops selects `created_at`; nothing else changes there.
- `tests/api.test.ts`, "the tool's home": the test that checks a shop's whole shape with `toEqual`
  gets `since: expect.any(Number)`. One new `it` beside it: a shop made by `start()` has a `since`
  between a time taken just before `start()` and one just after.

## 2. Home: the tag and the row

All in `Home.tsx`; the words in `i18n.ts`, next to `homeForYou`:
`homeNew`: zh 「新开的店」, en "New shops"; `homeNewTag`: zh 「新店」, en "New".

- A shop is new while `page.now - shop.since < 30 days` (`NEW_SHOP_DAYS = 30`, a named constant with
  a comment saying why). Use `page.now` (the server's time), not `Date.now()`.
- **The tag:** a new shop's large card (`Store`) wears `homeNewTag` on its cover's top-left corner
  (`<span class="store-new">`), inside the card's link, before the cover's pictures. Not on the small
  `Kept` cards. The heart (`.keep-cover`) stays on the top-right, as it is.
- **The row:** a `home-block` section titled `homeNew` (`aria-labelledby`, as the others), placed
  after 为你推荐 and before the goods (`home-goods`). It holds the new shops among the shops shown
  (the kind chosen in the kind tabs applies), newest first, as `Store` cards in
  `<ul class="stores stores-row">`. It shows only when nothing is searched (`!q`), at least one shown
  shop is new, and at least three shown shops are not new: when nearly every shop is new, the list
  below already is that row, and the tag says it.
- A shop in the row is also in the list below, as today. Its heart works in both (one `kept` state).

## 3. Styles (`styles.css`): tokens only

Read `docs/DESIGN.md` and the rules at the top of `styles.css` first. Every color, size, space,
corner, shadow and timing is a `var(--…)`. This tool is bright: text on a dark fill is `--on-press`
on `--press`.

- `.store-new`: absolute on the cover's top-left (`.store-cover` is `position: relative`), at
  `var(--space-3)` from both edges, `z-index: 1`, padding `var(--space-1) var(--space-2)`,
  `border-radius: var(--r-pill)`, `background: var(--press)`, `color: var(--on-press)`,
  `font-size: var(--text-xs)`, `font-weight: 700`, `line-height: 1`, `pointer-events: none`.
- `.stores-row`: the same sideways scroll as `.goods-row` (see its rules: no scrollbar, snap,
  `scroll-padding-inline: var(--side)`, the negative side margins and the side padding), as a flex
  row with `gap: var(--space-3)`; each `li` is `flex: 0 0 82%` and snaps at its start. The cards keep
  their entrance (`--at`) as in `.stores`.
- With reduced motion nothing new moves (add to the reduced-motion block if anything animates).
- `tests/design.test.mjs` must pass: every class used has rules and every rule is used, every word
  in both languages, no word left over.

## 4. Test (`tests/e2e/flow.spec.ts`)

The browser tests' shops are all made minutes ago, so all are new: one test, beside the home tests,
that a shop just made (`start()`) wears 「新店」 on its card on home (`a.store[href$="/s/<slug>"]
.store-new`), and that there's no 「新开的店」 section (every shown shop is new). Then `fits(page, …)`
as the home tests do.

## Done when

The command passes, the PR says what changed in two lines and pastes the test output, and the PR's
description has one screenshot of home on a phone (390 wide) with a 新店 tag.
