# T16: 示例店: shops the site's owner marks as examples, shown on home with a clear mark, that take no orders

**Files:** `tools/tuan/migrations/0050_demo.sql` (new), `tools/tuan/src/server/schema.ts` (its line in the list),
`tools/tuan/src/engine/types.ts` (`Shop.demo`), `tools/tuan/src/engine/shop.ts` (`readShop`: `demo`),
`tools/tuan/src/engine/view.ts` (the shop's card and home's cards carry `demo`), `tools/tuan/src/server/store.ts`
(read and write `demo`; home lists demo shops after the others), `tools/tuan/src/server/worker.ts` (`makeShop`,
`placeOrder`, the review and question posts, `POST /my/shops/<slug>` for the owner), `tools/tuan/src/api.ts`,
`tools/tuan/src/client/ui/Home.tsx` (`Store`, `Deal`), `tools/tuan/src/client/ui/Shop.tsx`,
`tools/tuan/src/client/ui/Offer.tsx` (the banner and the checkout button only), `tools/tuan/src/client/ui/GoodPage.tsx`
(the banner), `tools/tuan/src/client/ui/ShopEdit.tsx` (one tick row, the owner's only),
`tools/tuan/src/client/ui/Sell.tsx` (one row of links), `tools/tuan/src/client/styles.css` (tokens only),
`tools/tuan/src/client/i18n.ts`, `tools/tuan/src/client/i18n-my.ts`, `tools/tuan/src/client/i18n-sell.ts` (the keys
below), `tools/tuan/tests/api.test.ts`, `tools/tuan/tests/e2e/flow.spec.ts` (one test). Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then
`CI=1 npx playwright test --project=chromium tests/e2e/flow.spec.ts tests/e2e/sell.spec.ts tests/e2e/a11y.spec.ts`.

Why (Steve, 2026-12-13): three example shops, each in its own style, made with the owner's account for new
merchants to look at; "可以放在首页，只是清晰标注示例店方便新商户参考". Buyers must never order from one by mistake.

## 1. The mark

- `0050_demo.sql`: `ALTER TABLE shops ADD COLUMN demo INTEGER NOT NULL DEFAULT 0;` with a comment as the
  others have; its line goes in `MIGRATIONS` in `schema.ts` after the last one there.
- Only the site's owner sets it: `makeShop` (`POST /admin/shops`) reads `demo` (boolean, false when left out);
  `POST /my/shops/<slug>` reads `demo` only when `who.owner`, and ignores it from anyone else.
- `Shop`, the shop's card (`ShopCard`) and home's shop and group buy cards carry `demo: boolean`.

## 2. Taking no orders

- `placeOrder` refuses an order at a demo shop's group buy or store with `demo` (409) before anything else is
  checked. Reviews and questions on a demo shop's goods are refused the same way.
- Its pages still work for its own people as any shop's do (the owner shows merchants the merchant side too).

## 3. Saying so, everywhere a buyer meets one

- Home: a demo shop's card (`Store`) and its group buys' cards (`Deal`) carry a chip `demoChip` beside the name
  (outlined, `--color-gel` border, night text; not a colour that reads as a price or a deal). Home lists demo
  shops after every other shop, and their group buys after every other group buy.
- The shop's page, its group buy's page and a good's page: a banner under the top bar, the room's gel at its
  lightest, `demoBanner` and a link `demoOpenYours` to `/tuan/sell`.
- On a demo shop's group buy the dock's checkout button reads `demoNoOrder` and is disabled; goods can still be
  added, so the page shows how ordering looks.
- Search finds demo shops as any shop, with the chip.

## 4. For merchants

- `ShopEdit.tsx`: for the site's owner only (`home.me.owner`), a tick row `demoTick` with `demoTickHint`.
- `/tuan/sell`: after the films, a row `sellDemos` of the listed demo shops as cards (their cover or first
  picture, name and kind), each a link to its page; nothing when there are none. The page gets them from
  `GET /tuan/api/home` (the shops it already lists, filtered by `demo`).

## 5. The words

`i18n.ts`: `demoChip` 示例店 / Example; `demoBanner` 这是示例店，给想开店的商户看效果，不能真的下单。 / This is an example
shop for merchants to see how it looks. It takes no real orders.; `demoOpenYours` 开一家自己的店 / Open your own shop;
`demoNoOrder` 示例店不能下单 / Example shop: no orders. `i18n-my.ts`: `demoTick` 示例店 / Example shop; `demoTickHint`
首页标「示例店」，不能下单，开店页会展示给新商户看。 / Marked 示例店 on home and takes no orders; the 开店 page shows it to new
merchants. `i18n-sell.ts`: `sellDemos` 看看示例店 / See example shops.

## 6. Tests

- `tests/api.test.ts`: the owner makes a shop with `demo: true`; an order there answers `demo` and nothing is
  kept; a shop's own people can't set `demo` (it stays as it was); home and the shop's card say `demo`, and
  home lists it last.
- `tests/e2e/flow.spec.ts`: a demo shop's group buy shows the banner and the disabled 示例店不能下单 after adding a
  good; home shows the chip on its card; `/tuan/sell` lists it; `fits`.

## Done when

The command passes, and the PR says what changed in two lines, pastes the test output, and has two phone
screenshots (390 wide): home with a demo shop's card, and its group buy with the banner and the dock.
