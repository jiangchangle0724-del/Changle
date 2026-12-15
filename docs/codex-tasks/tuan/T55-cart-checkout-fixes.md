# T55: 买家购物车和结算的 bug（QA 报告 B01–B05、V05、R01、R02）

**Read first:** `docs/audit/tuan-qa-2026-12-15.md`, items **B01, B02, B03, B04, B05, V05, R01, R02**.
**Files:** `tools/tuan/src/client/ui/Offer.tsx` (the group buy page and checkout), the cart page (`Carts` in
`tools/tuan/src/client/ui/Me.tsx`), `tools/tuan/src/client/api.ts` (cart keeping only), `tools/tuan/src/engine/order.ts`
and `tools/tuan/src/engine/` pricing only where the cart's total is computed, `tools/tuan/src/server/worker.ts` only for
the error code of B01, `tools/tuan/src/client/i18n.ts` for new words (Chinese and English), the dock and cart rules in
`styles.css`, and tests. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to fix

1. **B01** A cart can't hold more kinds of goods than an order takes (`LINES_MAX`): the 61st kind isn't added and a
   toast says the most one order can hold; the server's refusal of too many lines has its own error code and words.
2. **B02** When a placed order's answer comes back late, only the lines that were sent leave the cart; anything added
   meanwhile stays. (Or the cart is locked while the order is on its way; pick one and say which in the PR.)
3. **B03** The cart page's total is the same as the group buy page's and checkout's: spend deals applied, and an
   estimate marked as one when a good is priced by weight. One pricing function for all three.
4. **B04** On the cart page a network failure says so and offers 重试; only a group buy the server says is gone says
   it's gone. A failed card never offers only 清空.
5. **B05** A demo shop's card on the cart page says it's an example and has no 去结算.
6. **V05** The dock's estimate is never covered by 加入: at $14,995.00 on 320 and 390, both languages.
7. **R01** Opening 隐私说明 from checkout and coming back keeps what was typed (this visit only; the phone number
   isn't kept longer than it is now).
8. **R02** Checkout's top bar has the language switch, and switching keeps what was typed.

## Tests

A failing test first for each item, in a new `tests/e2e/cart-qa.spec.ts` and API or engine tests where the fix is on
the server or in pricing. Made-up data only.

## Done when

The command above passes in full, each item has its test, and nothing outside the files above changed.
