# T60: 买家结算更顺（升级评审买家 01、10、11）

**Read first:** `docs/audit/tuan-upgrade-buyer-2026-12-20.md`, section 1, items **01, 10, 11**, and section 6 (speed).
**Files:** `tools/tuan/src/client/ui/Offer.tsx`, `src/client/nav.ts` (11, only if needed), the 再来一单 entry in
`src/client/ui/Order.tsx` (10, that button only), `src/client/i18n.ts`, the matching rules in `src/client/styles.css`,
and tests.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to build

1. **01** After choosing a pickup place, 选取货时间 and its first row show whole and focus goes to the first free time
   (nothing chosen for the buyer); after a time, focus goes on to the name, or the remembered contact card. No times:
   as now. A full day: 这天约满了，换一天.
2. **10** 再来一单: once the preview is confirmed and everything can be bought, 加入并去结算 · $12.00 takes the buyer
   straight to checkout (with 撤销), not back to the list. An old cart: 合并 or 替换购物车, as now. Changed prices: 价格变了，
   请再看一眼. The buyer still places the order.
3. **11** Opening a group buy at `?go=checkout` draws the checkout from the start: no list, no list pictures (today
   236,806 bytes of pictures load that the form never shows). Until the data comes: the title 确认订单 and steady
   placeholders. An empty cart: 购物车还是空的 with 挑商品. Back goes back once.

## Tests

A failing test first for each item, in a new `tests/e2e/checkout-upgrade.spec.ts`: 01 a frame after choosing a place
shows the first time whole and unchosen; 10 from an old order to a placed new one in one tap fewer, with undo, a sold-out
line and a 409 re-check; 11 no catalog picture requested on a direct checkout (under 180 KiB in all), refresh, empty
cart, a change order and 立即购买. Made-up data only.

Every item follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion: no
movement, only fades) and every new word exists in Chinese and English in the i18n files, never written in a component.
Keep what's there today reachable: move things, don't drop them, unless the item says to.

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. The PR says, by
number, how each item was done, the result of each command, and which old tests changed and why.
