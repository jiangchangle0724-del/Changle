# T65: 订单页首屏直接开工、钱和货分开、群消息先看再复制（升级评审商家 06、07、09）

**Read first:** `docs/audit/tuan-upgrade-merchant-2026-12-20.md`, section 1, items **06, 07, 09**, section 3, and the
Saturday walk in section 4.
**Files:** `tools/tuan/src/client/ui/MyOffer.tsx`, `src/client/ui/sheets.ts`, `Payments.tsx`,
`src/engine/reconcile.ts`, `src/engine/chain.ts`, `src/client/i18n-my.ts`, the matching rules in
`src/client/styles.css`, and tests.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to build

1. **06** With orders, a group buy's first screen is the work: 待确认 80, 查取货码 and 更多工具 under the title, then the
   search, the places and the first order. 待确认 then 确认这 80 单 at the bottom (it names its scope: 全部地点 · 80 单,
   白桦站 · 32 单), the second tap sends, and only the orders and versions shown are sent (new ones wait for the next
   batch). 已确认 79 单，1 单要再看 in place. No action shown with nothing to do; confirming never marks paid or handed.
2. **07** The pickup sheet keeps money and goods apart: #33 · 白桦站 · 尾号 0133, the goods and the due, big; 记为已收 $18
   first, then ✓ 已收 $18 and 交给顾客 (标记已送达 for local delivery, its own word for mail); 先交货，稍后收款 allowed;
   先称重 when weighing is due. Undo, cancel and details go under 更多. Several orders with the same last four: choose
   first, never picked for the merchant. Reconciling keeps exact matches only: 22 单同价，请核对订单号, nothing ticked.
3. **09** After opening a group buy, the share sheet shows the WeChat message before copying: name and price, order-by,
   where and when (取货时间问店家 when none; 3 个取货点，点链接选 for several), then the link; 复制到微信群 copies all of
   it and says 复制好了，去群里粘贴. No empty 接龙 list with no orders. No address, phone or private note in it.

## Tests

A failing test first for each item, in a new `tests/e2e/orders-upgrade.spec.ts` (and `tests/reconcile.test.ts`, a
chain test for 09's text): 06 with 80, 201 and 500 orders (two taps to confirm, a helper without the right, a filter
change clearing the choice, batches of 200, retrying only the failed); 07 cash in two steps, prepaid hand-over only,
the same last four, a price change conflict, a helper seeing only last fours, 22 equal amounts matched to none; 09 with
the clipboard read back. Both engines, both languages, 320 and 390. Made-up data only.

Every item follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion: no
movement, only fades) and every new word exists in Chinese and English in the i18n files, never written in a component.
Keep what's there today reachable: move things, don't drop them, unless the item says to.

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. The PR says, by
number, how each item was done, the result of each command, and which old tests changed and why.
