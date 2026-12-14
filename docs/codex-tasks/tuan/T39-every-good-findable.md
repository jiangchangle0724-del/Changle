# T39: 货有就找得到: a shop's 49th good, the 61st shop's goods, and a cart that keeps its prices

**Files:** `tools/tuan/src/engine/offer.ts`, `tools/tuan/src/server/store.ts` (the shop page's goods, home search and the
cart's prices only), `tools/tuan/src/server/worker.ts` (those routes only), `tools/tuan/src/api.ts` (types),
`tools/tuan/src/client/api.ts` (those calls only), `tools/tuan/src/client/ui/Shop.tsx`, `tools/tuan/src/client/ui/Home.tsx` (the
kind filter only), the words in `tools/tuan/src/client/i18n.ts`; tests in `tools/tuan/tests/api.test.ts`,
`tools/tuan/tests/e2e/flow.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: [R1](../../audit/tuan-codex-review-2026-12-13/README.md) B9. A shop with 49 goods: `/api/shops/:slug` gives 48
while `/api/offers/:id` gives 49, so the shop page, its search and the cart's subtotal work from a cut list. On the
home page, the kind filter looks shops up among the first 60, so goods of the 61st shop can be found by search and then
filtered away.

## What to build

- **Every good on the shop page**: the shop page shows all of a shop's goods, loading more as the buyer scrolls (a
  cursor, 48 at a time), with the shop's search looking through all of them on the server, not only the loaded ones.
- **The cart prices by ID**: the cart's lines and subtotal come from the goods themselves (asked by their IDs), so a
  good not yet loaded on the page, or one the buyer added from elsewhere, still counts. Changing the filter or going
  back keeps the subtotal.
- **Search results carry their shop's kind**: the home kind filter reads it from each result, not from the first 60
  shops.
- The shop page's first answer is no bigger than it is now (say its size before and after in the PR).

## Tests

`api.test.ts`: a shop with 49 and 200 goods gives all of them across pages, in order, none twice; its search finds the
200th; the cart's prices for IDs on different pages; a 61st shop's good keeps its kind in search results.
`flow.spec.ts`: scrolling to the 49th good and adding it; the subtotal right after filtering and going back.

## Done when

The command above passes in full, the tests above are in (in describe blocks of their own, placed before an existing
describe in the middle of each file, not at the end), and nothing outside the files above changed.
