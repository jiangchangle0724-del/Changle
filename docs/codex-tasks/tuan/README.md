# Task cards for Codex: 跟一单 · Count Me In (`tools/tuan`)

One card, one branch, one PR. Each card names the only files to change, what the function takes
and gives back, the test file, the command and when it's done. The plan behind the tool is
`docs/tuan.md`; where it stands is `docs/briefs/tuan.md`. You need neither for a card.

Before any card: read `tools/tuan/README.md` (the sections "Numbers" and "Who may see and do
what") and `tools/tuan/src/engine/types.ts`.

Always:
- Node 22, in `tools/tuan`: `npm ci`, then `npx vitest run <your test file>`, then
  `npm run typecheck` and `npm test` (everything) before the PR. Paste the test output into the PR.
- Money is whole cents. Amounts of goods are whole thousandths of the item's unit (1500 is 1.5 lb,
  2000 is 2 bags). Never a fraction of a cent, never a float that is rounded later.
- `src/engine/` is plain rules: no browser, no Cloudflare, no clock of its own (the time comes in
  as a number), nothing imported from `src/client/` or `src/server/`.
- Vancouver time is UTC-7 all year (B.C. stopped changing its clocks on 8 March 2026). The offset
  is in `src/engine/time.ts`, once: use it, don't write another.
- Don't touch `wrangler.jsonc`, `migrations/`, `src/server/`, `src/api.ts`, `package.json`, the
  lockfile, or another card's files. If a card seems to need one of them, say so in the PR.
- What a buyer typed (a name, a note, an address) is never trusted: it is data, wherever it ends up.
- Tests never use the network.

| Card | What | Files | When |
| --- | --- | --- | --- |
| [T1](T1-orders-csv.md) | A group buy's orders as a CSV file's text | `src/engine/csv.ts` (new), `tests/csv.test.ts` (new) | sent 2026-11-14 (branch `codex/tuan-t1-orders-csv`) |
| [T2](T2-reconcile.md) | 收款对账: bank notices read out of pasted text and matched to orders | `src/engine/reconcile.ts` (new), `tests/reconcile.test.ts` (new) | sent 2026-12-12 |
| [T3](T3-report.md) | 销售报表: a shop's days added up into a report by day, week and month, and its two CSV files | `src/engine/report.ts` (new), `tests/report.test.ts` (new) | sent 2026-12-12 |
| [T4](T4-reconcile-safe.md) | 收款对账 never ticks a payment for the wrong order: dates, balances and fees aren't money received, emails run together are split, money going out and references with dashes give no code, mixed notices are `look` | `src/engine/reconcile.ts`, `tests/reconcile.test.ts`, one key in `src/client/i18n-my.ts`, `whyOf` in `src/client/ui/Payments.tsx` | sent 2026-12-12 |
| [T5](T5-fixes-1212.md) | Seven fixes from the review of 卖出第一单, 开团三步 and 对上收款: amounts changed after matching, 再开一团 over a draft, nothing changes while putting one up, the first order kept with the order, a shop let in while its home is open, every written part kept, a cleared paste doesn't ring | `Payments.tsx`, `Editor.tsx`, `My.tsx`, `store.ts`, `worker.ts`, keys in `i18n-my.ts`, their tests | sent 2026-12-12 |
| [T6](T6-new-shops.md) | 新开的店 on home: the shops of the last 30 days in a row of their own (when most shops aren't new) and 新店 on their cards | `HomeShop.since` in `src/api.ts` and `homeBook`, `Home.tsx`, `styles.css`, two keys in `i18n.ts`, their tests | sent 2026-12-12, merged #1516 |
| [T7](T7-owner-growth.md) | 站长 · 增长: the whole tool's shops, orders, buyers (new, came back) and where the orders came from, a week or a month at a time, for the site's owner; counts only | `src/engine/growth.ts` (new), `ui/Growth.tsx` (new), `growthRowsOf`, one route, exports in `Report.tsx`, a link in `Owner.tsx`, keys in `i18n-my.ts`, their tests | sent 2026-12-12, merged #1525 |
| [T8](T8-new-shop-strip.md) | 新店 on the merchant's home: a strip saying home marks the shop new and for how many days, with its poster to send (or where to turn 上首页 on) | `MyShop.since` and `.listed`, `ShopPanel` in `My.tsx`, `.boost` styles, keys in `i18n-my.ts`, their tests | sent 2026-12-12, merged #1524 |
| [T9](T9-xhs-post.md) | 发小红书: a group buy or a shop as a Xiaohongshu post: a 3:4 picture with no code, a title that fits and the text with its tags, all to copy; `?from=xhs` counted | `src/engine/xhs.ts` (new), `ui/XhsSheet.tsx` (new), the poster's foot, the acts in `MyOffer.tsx` and `My.tsx`, `sourceNow`, keys in `i18n-my.ts`, their tests | sent 2026-12-13, merged #1533 |
| [T10](T10-weekly-roundup.md) | 每周好物合集: the week's group buys and new shops as one Xiaohongshu post for the site's owner: a cover, a picture each, the title and the text | `src/engine/weekly.ts` (new), `ui/Weekly.tsx` (new), `drawCover` in `poster.ts`, its route and link, keys in `i18n-my.ts`, their tests | sent 2026-12-13, merged #1543 |
| [T11](T11-open-funnel.md) | 开店漏斗: in 站长 · 增长, shops that asked, were let in and sold a first order, a week or a month at a time, and how many wait for an answer | `growth.ts`, `growthRowsOf`, `Growth.tsx`, keys in `i18n-my.ts`, their tests | sent 2026-12-13, merged #1542 |
| [T12](T12-helper-rights.md) | 店员权限: eight rights per helper, ticked one by one; 店员 and 经理 to start from; every merchant route asks for its right | `helpers.ts`, `0046_rights.sql`, the 店员 parts of `store.ts` and `worker.ts`, `ShopEdit.tsx`, `My.tsx`, `MyOffer.tsx`, keys in `i18n-my.ts`, their tests | sent 2026-12-13, merged #1552 |
| [T13](T13-weight-units.md) | 按重量卖: grams (per 100 g), kilograms, pounds and ounces, each with its steps, everywhere an amount or a price is written | `types.ts`, `offer.ts`, the engine's writers, `Editor.tsx`, `MyOffer.tsx` weighing, keys in both word lists, their tests | sent 2026-12-13, merged #1560 |
| [T14](T14-shop-facts.md) | 店铺资料: email beside WeChat and phone; ways to pay ticked (e-Transfer email, card fee); BC and Canada permits ticked, their numbers, and a statement the shop vouches with | `pay.ts`, `permits.ts`, `0047_shop_facts.sql`, `ShopFacts.tsx`, `ShopEdit.tsx`, `Apply.tsx`, the buyer pages' blocks, keys in both word lists, their tests | sent 2026-12-13, merged #1554 |
| [T15](T15-smooth.md) | 丝滑: the merchant's pages move without a white screen (in-page moves with the push/pop transition), answers kept for the tab and shown at once, a late skeleton, toasts that don't shift the page, ticks and presses that answer at once | `my.tsx`, `nav.ts`, `kept.ts`, `api.ts`, the merchant pages' loading and saved parts, `styles.css`, their tests | written 2026-12-13, merged #1566 |
| [T16](T16-demo-shops.md) | 示例店: the owner marks shops as examples; home shows them last with a 示例店 chip, their pages say so, they take no orders, the 开店 page lists them | `0050_demo.sql`, `schema.ts`, `store.ts`, `worker.ts`, `Home.tsx`, `Shop.tsx`, `Offer.tsx`, `GoodPage.tsx`, `ShopEdit.tsx`, `Sell.tsx`, keys, their tests | written 2026-12-13, merged #1564 |
| [T17](T17-events.md) | 匿名统计: buyers' moments counted on our own server (no names, numbers or addresses; GPC and robots skipped; 180 days), four new panels on 增长, and a 隐私说明 page | `events.ts`, `0049_events.sql`, `track.ts`, `POST /tuan/api/e`, `Growth.tsx`, `Privacy.tsx`, one call on each buyer page, their tests | sent 2026-12-13, merged #1569 |
| [T18](T18-demo-photos.md) | 示例店的照片: 27 imagegen pictures for three example shops, served from `/tuan/demo/` | `src/client/demo/`, `scripts/build.mjs` | sent 2026-12-13, merged #1565 |
| [T19](T19-flow-audit.md) | 流程体检: six main flows (buyer by link, buyer from home, asking for a shop, first group buy, running orders, dressing the shop) photographed step by step on a phone, counted and timed, with the ten things most worth simplifying | `tests/e2e/audit.spec.ts` (AUDIT=1 only), `docs/audit/tuan-2026-12-13/` | sent 2026-12-13, merged #1561 |
| [T20](T20-buyer-fewer-steps.md) | 买家少走几步: 立即购买 on a good's page; checkout folds the other points once one is chosen and brings the name field into view; a single point is chosen already | `GoodPage.tsx`, `Offer.tsx` (checkout), keys in `i18n.ts`, flow tests | written 2026-12-13, merged #1568 |
| [T21](T21-merchant-fewer-steps.md) | 商家少走几步: 保存，再加一个; the first pickup point inline; 装修店铺 in sections with a save bar; apply suggests a link and has three steps; bulk moves keep their orders | `Editor.tsx`, `ShopEdit.tsx`, `Apply.tsx`, `MyOffer.tsx` (bulk), `slug.ts`, keys in `i18n-my.ts`, their tests | written 2026-12-13, merged #1571 |
| [T22](T22-sheets-you-can-catch.md) | 抓得住的面板: a sheet pulled while still rising follows the finger from where it is; pulled up it gives (0.2) instead of stopping dead; a flick is read over the last 100ms (0.5 px/ms); the scrim lightens with the pull; closed while rising, its sinking copy starts where it was | `common.tsx` (`Sheet`'s pull handlers, `sinkAway`), flow tests | written 2026-12-13, merged #1578 |
| [T23](T23-motion-finishing.md) | 动效收尾: toasts fade away (transitions, interruptible); a count's digits roll in over `--dur-enter`; a fold the person opens shows its content with a rise; 装修店铺's chevrons turn | `common.tsx` (`Toast`), `main.tsx` (one listener), `styles.css`, merchant tests | written 2026-12-13, merged #1577 |
| [T24](T24-ai-writes-the-item.md) | AI 帮我写: one tap on a good's photo writes its name (both languages) and a line about it with Claude Haiku; on only when `ANTHROPIC_API_KEY` is in Cloudflare; 40 a day per shop, 400 for the tool; 站长 sees the month's count | `server/claude.ts` (new), one route, `0051_ai_uses`, item sheet, growth line, tests | written 2026-12-13, merged #1588 |
| [T25](T25-worst-case-data.md) | 最坏的数据也不走样: every main buyer and merchant screen at 390 and 320px with the longest names, no photos, huge prices and counts, emoji; no sideways scroll, nothing spilling, buttons whole; fixes in CSS | `worst.spec.ts` (new), `styles.css` | written 2026-12-13, merged #1586 |
| [T26](T26-ai-xiaohongshu-post.md) | AI 写小红书: in 发小红书, one tap has Claude write the post from the sheet's own facts (no invented facts, contact details stripped, the address line kept), back to the template with one tap; shares 写商品's 40 a day | `claude.ts`, one route, `XhsSheet.tsx`, tests | written 2026-12-13 |
| [T27](T27-smart-search.md) | 聪明搜索: when home's search finds under 3 goods, Claude gives the other words a listing might use (Chinese for English and back), cached 30 days, 20 a day a network and 300 for the tool; results under "也帮你找了" | `claude.ts`, `/search/also`, `0052_search_terms`, `Home.tsx`, tests | written 2026-12-13 |
| [R1](R1-industry-review.md) | 行业对标审查 (read-only): GPT-6.3 Astra at Ultra reads the whole tool and proposes how to make it the best in its class (against Uber Eats, Shopify, Taobao/Pinduoduo, Weee!, HungryPanda, Fantuan…), bugs first; Claude reviews and turns the agreed ones into cards | `docs/audit/tuan-codex-review-2026-12-13/README.md` only | written 2026-12-13, merged #1602 (the proposals: docs/audit/tuan-codex-review-2026-12-13/, Claude's review beside them) |
| [T28](T28-store-keeps-taking-orders.md) | 常开店一直接单 (R1 B1): a store's limits count only standing orders; no 500 ceiling for stores; per-buyer per Vancouver day; group buys unchanged; races still make one order | `engine/order.ts`, `server/store.ts`, `server/worker.ts`, tests | sent to Codex 2026-12-13 |
| [T29](T29-four-small-fixes.md) | 四个小修 (R1 B2, B8, B23, B25): grams in bulk edit, the 101st shop on home, two merchant deep links, helpers may apply | `Editor.tsx` bulk form, home query, page routes, `Apply.tsx`/`My.tsx`, tests | sent to Codex 2026-12-13 |
| [T30](T30-privacy-small-fixes.md) | 隐私小修 (R1 B11, B15, B14 changed, B17; T27's question): rights checked on notification actions, quiet lock screens, personal-looking searches not kept or sent to Claude, the apply draft per account | `push.ts`, `sw.js`, `events.ts`, new `engine/personal.ts`, `Privacy.tsx`, apply draft, tests | sent to Codex 2026-12-13 |
| [T31](T31-payments-and-owner-guards.md) | 收款和站长误操作 (R1 B4, B10): only clear deposits are ticked; creating and changing a shop are separate, re-saving changes only what was sent | `engine/reconcile.ts`, `Payments.tsx`, `Owner.tsx`, `/api/admin/shops`, tests | sent to Codex 2026-12-13 |
| [T32](T32-search-words-two-lists.md) | 搜索词分两张单 (R1 B14, Codex round 2): counted after T27 answers; words kept 30 days apart from visits; 站长 sees 「搜不准」 and 「没人卖」 | `Home.tsx` tracking, `events.ts`, a new table, `Growth.tsx`, `Privacy.tsx`, tests | written 2026-12-13; starts after T30 |
| [T33](T33-stores-past-500-orders.md) | 常开店过了 500 单 (R1 B20): bulk moves 200 at a time with retry of the failed ones; every arrival notice sent | bulk moves, arrival notices, `MyOffer.tsx` selecting, tests | written 2026-12-13; starts after T28 |
| [T34](T34-honest-amounts.md) | 收款金额诚实 (R1 B6 + B5 small): marks carry the amount checked; refunds and weighing change `rev`; weighed orders get no reminder and show 「金额已变，待核对」 | `Payments.tsx`, marking paid, `answerIssue`, report sums, tests | written 2026-12-13; starts after T31 |
| [T35](T35-three-small-guards.md) | 三个安全小修 (R1 B12, B22, phone in path): one lock for every order lookup; the service worker clears only its own caches; no phone numbers in addresses or logs | `findMine`/`ordersHeld`/`seeForYou`/`minePush`, `sw.js` activate, customer note route, error logs, tests | written 2026-12-13 |
| [T36](T36-what-the-buyer-agreed-to.md) | 下单凭据 (R1 B7 + B19): the whole quote goes with the order and a difference is shown before writing; the order keeps its place and time as agreed | checkout, `placeOrder`/`changeOrder`, order snapshot, slot reminders, tests | written 2026-12-13; starts after T34 |
| [T37](T37-one-order-per-tap.md) | 一次下单只成一单 (R1 B18): the phone keeps a pending order's key 30 minutes; same key and contents give the same order | order key in `Offer.tsx`, `placeOrder`, tests | written 2026-12-13 |
| [T38](T38-private-photos-and-promo-consent.md) | 售后照片私有、优惠推送另外同意 (R1 B13 + B16): new problem photos private with checked reads; coupon pushes only after a separate yes | issue photos, `/img`, gift pushes, `Me.tsx`, privacy page, tests | written 2026-12-13; starts after T33 |

What to send Codex, one card at a time:

```
按 docs/codex-tasks/tuan/T1-orders-csv.md 做。先读 docs/codex-tasks/tuan/README.md、tools/tuan/README.md 的 Numbers 一节和 tools/tuan/src/engine/types.ts。
只改卡上写的文件，跑卡上的命令通过后再开 PR，PR 描述里贴测试输出。
```
