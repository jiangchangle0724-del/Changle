# T64: 先选怎么卖再标价、写明份量、发布前看见取货时间、一张图只选一次（升级评审商家 03、08、12，买家 08）

**Read first:** `docs/audit/tuan-upgrade-merchant-2026-12-20.md`, section 1, items **03, 08, 12** and section 5;
`docs/audit/tuan-upgrade-buyer-2026-12-20.md`, section 1, item **08**.
**Files:** `tools/tuan/src/client/ui/Editor.tsx`, `ShopEdit.tsx`, `src/engine/slots.ts`, `src/engine/label.ts`,
`src/engine/money.ts`, `src/client/api.ts`, the AI item route in `src/server/worker.ts`, `src/server/claude.ts`,
`src/server/store.ts`, `src/api.ts`, a migration `migrations/0064_item_pack.sql` (with its line in `MIGRATIONS`), the
buyer's `Good.tsx` and `GoodPage.tsx` (the pack line only), the i18n files, `styles.css`, and tests.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to build

1. **03** The last step before publishing shows where and when: 周五 20:00 截单 and 枫叶站 · 周六 10–11 点取; a missing
   time says 还没写几点取 with 补时间 (back to that stop) and 照常发布 still allowed; slots say 顾客选时段; several stops
   show the first and 另有 2 个地点. Never use the order-by time as a pickup time.
2. **08** Adding a good asks 按什么卖？ first (盒 / 重量 / 其他), then the price with its unit (每磅多少钱？, 每 100 克), and a
   worked example (1.5 磅约 $24，称完再算). Allergens stay in sight; was-price, sale, variants, limits and cases go
   under 更多卖法, opened by themselves when they hold something or have an error. An order already placed never
   unlocks a good's unit.
3. **Pack (buyer 08)** A good gets an optional short 份量 the merchant writes (at most 20 characters, like 4 个装 or
   Box of 4; migration 0064). The buyer sees it next to the price: $12.00 / 盒 · 4 个装 on the good page and its tile,
   following the chosen variant. Nothing is guessed from photos or text; an empty pack shows nothing.
4. **12** A good's photo can be 用店铺封面 (this shop's pictures only). 看图写介绍 shows 我写的 and 建议 side by side:
   只填空白 by default, 用这句 per field, 撤销填入; nothing published by itself; 暂时写不了，可自己填 when it fails. Price
   and allergens are never touched by it. Leave out the report's paid-interest prompt (Steve hasn't decided on prices).

## Tests

A failing test first for each item, in a new `tests/e2e/editor-upgrade.spec.ts` and `tests/ai.test.ts` (made-up
answers: success, late, photo changed, typed by hand, undo, another shop's photo refused, 422, 429, timeout, no key).
The pack in the API and on the buyer's pages, both languages. Made-up data only.

Every item follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion: no
movement, only fades) and every new word exists in Chinese and English in the i18n files, never written in a component.
Keep what's there today reachable: move things, don't drop them, unless the item says to.

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. The PR says, by
number, how each item was done, the result of each command, and which old tests changed and why.
