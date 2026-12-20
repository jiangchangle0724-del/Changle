# T25: 最坏的数据也不走样: long names, no photos, huge numbers and emoji on every main screen

**Files:** a new `tools/tuan/tests/e2e/worst.spec.ts`; `tools/tuan/src/client/styles.css` (tokens only); and, only
where CSS alone can't reach an element, a class added in the component that draws it (no other markup or logic).
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: real merchants will type what our test shops never do. Every screen was built and checked with tidy data;
this is the "try to break it" pass (Emil Kowalski's break-ui): feed each main screen the worst data the forms
allow, find what overflows, clips, wraps badly or pushes a button off screen, and fix the cause in CSS.

## 1. The worst data (make it through the same API the e2e helpers in `tests/e2e/help.ts` use)

Use each field's real maximum from the code (the editors' `maxLength`s and the engine's limits), not a guess:

- **Shop**: the longest name allowed, made of one unbroken English word (`Supercalifragilisticexpialidocious…`
  repeated to the limit); a second shop whose name is one character (`米`); a notice at its longest; the longest
  intro; no logo, no cover.
- **Goods**: a name at its 60-character limit in Chinese, another in unbroken English, another of emoji only
  (`🥟🥟🥟🥟🥟`); a variant at its limit; a detail at its 300-character limit with no spaces; a section name at its
  limit; one good with no photo, one with five photos; a price of the most the field allows (`99999.99`), a
  compare-at price above it if allowed, a price of 0.01; stock 0 (sold out) and stock 9999; by weight in grams.
- **Group buy**: the longest title, 30+ goods, the longest pickup point name and address, two pickup points.
- **Orders** (merchant side): a buyer name at its limit, the longest note, 40+ of one good in a single order, 50+
  orders on the day.

## 2. The screens, each at 390×844 and at 320×640 (Chromium, touch)

Buyer: home (the shop's card, 好物 cards), the shop's page, the group buy, a good's page (the 5-photo one and the
no-photo one), the cart with the long goods, checkout, the order page. Merchant: 我的团 home, the orders list and
an order card, the group buy editor with its item list, 装修店铺's 门面 preview.

On each, assert (write the checks as a helper in the spec):

- **No sideways scroll**: `document.documentElement.scrollWidth <= innerWidth`.
- **Nothing spills out of its box**: for every visible element in the screen's cards, list rows, buttons, chips, the
  dock and the bar, `scrollWidth <= clientWidth + 1`, unless its computed `text-overflow` is `ellipsis` or it is
  meant to scroll sideways (the rows with `overflow-x: auto`).
- **Every button stays whole and tappable**: its box at least 44px high, inside the viewport, its label not cut
  (same check), not covered by another element at its centre (`document.elementFromPoint`).
- **The price and the total are never cut or wrapped mid-number** (`white-space: nowrap` on prices is fine).

## 3. Fix what breaks, at the cause

Usual causes and their fixes: a flex child without `min-width: 0` (add it); unbroken words without
`overflow-wrap: anywhere` (add it to running text and names, never to prices); titles that can be long without a
line clamp (clamp card titles to 2 lines with `-webkit-line-clamp: 2` and `overflow: hidden`, but never clamp what the
buyer must read in full: a good's page title, a detail, a note, an address); numbers that change width (add
`font-variant-numeric: tabular-nums` where they sit in columns or update). Keep the look of tidy data unchanged:
put a phone screenshot of the shop page and the group buy with tidy data, before and after, in the PR.

## 4. Tests

`worst.spec.ts` runs every screen above at both sizes with the helper's checks, in Chromium and WebKit, and attaches
a full-page screenshot of each 320px screen to its report. Its data is made fresh in each run, like the other specs.

## Done when

The command above passes in full, `worst.spec.ts` is in and green, nothing outside the files above changed, and the
PR lists each break found (screen, what broke, the fix) with three of the 320px screenshots.
