# T56: 买家店铺、商品、搜索和其他页面的 bug（QA 报告 B06–B08、V06、R03、R10）

**Read first:** `docs/audit/tuan-qa-2026-12-15.md`, items **B06, B07, B08, V06, R03, R10**.
**Files:** `tools/tuan/src/client/ui/Shop.tsx` and `Good.tsx` (from-prices), `GoodPage.tsx` (keeping a good),
`Home.tsx` (search states), `Order.tsx` (issue photos), the merchant intro page with the videos (`Sell.tsx` or the
component behind `/tuan/sell`), the server's from-price in `tools/tuan/src/server/store.ts` if it's computed there,
`i18n.ts` for new words, the matching rules in `styles.css`, and tests. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to fix

1. **B06** A "from" price is the lowest price of a variant that can be bought, shown with that variant's own unit.
2. **B07** The heart and the "cheaper than when you kept it" note follow the variant on screen.
3. **B08** Home search shows 搜索中 while the whole-site search runs, and on failure says it failed with a retry; 没有找到
   only when the search really found nothing.
4. **V06** An issue photo that fails to load shows a retry (tap to load again), never an empty square.
5. **R03** With reduced motion, the keep heart doesn't beat (only its state changes).
6. **R10** A video that failed to start tries again when 播放 is tapped after the network is back.

## Tests

A failing test first for each item, in a new `tests/e2e/buyer-qa.spec.ts` (and an engine or API test for B06 if the
price is computed on the server). Made-up data only.

## Done when

The command above passes in full, each item has its test, and nothing outside the files above changed.
