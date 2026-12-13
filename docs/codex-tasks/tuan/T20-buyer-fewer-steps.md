# T20: 买家少走几步: buy one good at once, and checkout that keeps the next field in view

**Files:** `tools/tuan/src/client/ui/GoodPage.tsx`, `tools/tuan/src/client/ui/Offer.tsx` (checkout's place and
contact parts, and the step into checkout), `tools/tuan/src/client/styles.css` (tokens only),
`tools/tuan/src/client/i18n.ts` (the keys below), `tools/tuan/tests/e2e/flow.spec.ts` (new tests; existing ones
changed only where a step changed on purpose), `tools/tuan/tests/e2e/a11y.spec.ts` (keeps passing). Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: the flow audit (`docs/audit/tuan-2026-12-13/README.md`, T19) counted 7 taps from a group buy's link to an
order and 9 from home's search. Its suggestions 6 and 7 are buyer steps that can go.

## 1. 立即购买 on a good's page (`GoodPage.tsx`)

Beside 加入购物车, a second button `buyNow` (the primary one when the cart is empty, the quiet one when it
isn't): it puts this good in the cart with the amount picked (a weighed good: its least) and goes straight to
that group buy's checkout, as 去结算 does. The cart keeps anything already in it. Not shown when the good can't
be ordered (closed, sold out, a demo shop's).

## 2. Checkout keeps the next thing in view (`Offer.tsx`)

- When a pickup point is chosen, the other points fold away into one row `changePoint` (「换一个自提点」) with the
  chosen point's name, and the page scrolls (smoothly, `scroll-margin-top` for the top bar) so the name field is in
  view and gets focus. The same for a delivery area. Tapping the row unfolds them again.
- With a single pickup point and no delivery, it is chosen already and only its name shows.
- A buyer who has ordered on this phone before gets their name and phone filled in, as today; then the place
  button is the next thing in view instead of the fields.

## 3. The words (`i18n.ts`)

`buyNow` 立即购买 / Buy now; `changePoint` 换一个 / Change.

## 4. Tests

`tests/e2e/flow.spec.ts`: from a good's page, 立即购买 reaches checkout with one line in it (6 taps from home's
search to an order, down from 9); choosing a point folds the rest and focuses the name; a single point is
chosen already; `fits` on each. Existing tests change only where they pressed a point that is now chosen.

## Done when

The command passes, and the PR says what changed in two lines, pastes the test output, and has two phone
screenshots (390 wide): a good's page with 立即购买, and checkout after choosing a point.
