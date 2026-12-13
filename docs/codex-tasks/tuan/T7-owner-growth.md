# T7: 站长 · 增长: the whole tool's growth, a week or a month at a time, for the site's owner

**Files:** `tools/tuan/src/engine/growth.ts` (new), `tools/tuan/tests/growth.test.ts` (new),
`tools/tuan/src/api.ts` (the new `GrowthPage` and its parts only), `tools/tuan/src/server/store.ts`
(one new function, `growthRowsOf`), `tools/tuan/src/server/worker.ts` (one route, its line in the
routes comment at the top, its handler), `tools/tuan/src/client/api.ts` (`getGrowth` only),
`tools/tuan/src/client/my.tsx` (one route), `tools/tuan/src/client/ui/Growth.tsx` (new),
`tools/tuan/src/client/ui/Report.tsx` (only `export` in front of `Chart`, `Change` and `Sources`,
nothing else), `tools/tuan/src/client/ui/Owner.tsx` (one link), `tools/tuan/src/client/i18n-my.ts`
(only the keys named below, after `srcNone`), `tools/tuan/tests/api.test.ts` (one `describe`),
`tools/tuan/tests/e2e/merchant.spec.ts` (one test). `tools/tuan/src/client/styles.css` only if a
class the page needs has no rules yet (add them after the `.rep-good-bar` rules). Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then
`CI=1 npx playwright test --project=chromium tests/e2e/merchant.spec.ts`.

Why (Steve, 2026-12-12): to see the tool grow week by week: shops, orders, buyers, and where the
orders come from. When to start selling home's featured spots depends on it. Read
`src/engine/report.ts` and `ui/Report.tsx` first: this is the same kind of page, for the whole tool.

## 1. What's counted (`growthRowsOf` in `store.ts`, SQL; then `growthOf` in `engine/growth.ts`)

- Shops that have been let in (`shops.status != 'pending'`), all of them (listed or not, live or
  paused); their orders that stand (`orders.status != 'cancelled'`). What an order came to as
  销售报表 counts it: `MAX(0, COALESCE(final, goods + fee) - off - refunded)`.
- Vancouver days (UTC-7, `src/engine/time.ts`), into 12 weeks from Monday or 12 months, the one
  now last: use `periodOf`, `reportFrom` and the way `reportOf` lays periods out (export from
  `report.ts` what you need; don't change what it does).
- Each period: `orders`, `sales`, `buyers` (different phone numbers that ordered in it:
  `orders.phone_key`, not empty), `newBuyers` (of those, the ones whose first standing order on the
  whole tool was in it), `shops` (shops let in whose `created_at` is in it).
- The 12 periods together (`total`): the same five, `buyers` counted once across them, and `again`:
  the buyers who ordered on two or more different days in them.
- `now`: shops live now (`status = 'live'`), of those listed on home (`listed = 1`), and shops that
  have ever sold (`first_order_at IS NOT NULL`).
- `sources`: the orders of the 12 periods by `orders.source`, as `reportSourcesOf` does for one shop
  (same shape, `ReportSource[]`), for every shop let in.
- Phone numbers never leave the server: `growthRowsOf` may read `phone_key` to count, the page gets
  counts only. No names, no phone numbers, no shop's own numbers in the answer.

`growthOf(rows, by, now)` is plain rules (no database, no clock of its own): the SQL hands it rows
(days with orders and sales; distinct day and phone-key pairs, each with that key's first order
time; the shops' days), it gives back `{ by, periods, total, now: { live, listed, sold } }`.

## 2. The route

`GET /tuan/api/owner/growth?by=week|month` (no `by`: week; another: `400 bad`). Not signed in:
`401 signin`; signed in but not the site's owner (`who.owner`): `403 forbidden`. Answer:
`GrowthPage { growth: Growth; sources: ReportSource[]; now: number }`.

## 3. The page (`/tuan/my/owner/growth`, `ui/Growth.tsx`)

Like `Report.tsx`: the bar with the way back to `/tuan/my`, `useTitle`, the hero, the 按周 / 按月
segment, loading, the trouble panel when it fails, `onReturn` to read again.

- Hero: `growthTitle`; lead `growthLead`.
- First panel: this period (the last one): `orders` large, and beside it `buyers`, `newBuyers`,
  `shops`, each with its word; `Change` against the period before for `sales`. Then `Chart` of the 12
  periods (it shows sales and says orders in its caption).
- Panel `growthTotalTitle` (这 12 周 / 这 12 个月 by `by`): orders, sales, buyers, new buyers,
  `again`, new shops.
- Panel `growthShopsTitle`: live, listed, ever sold.
- `Sources` (from `Report.tsx`) with `sources`.
- Words (`i18n-my.ts`, Chinese and English; no stylized punctuation or dashes in English):
  `growthTitle` 「站长 · 增长」 / "Owner: growth"; `growthLead` 「全站的店、订单和买家，一周一周或一个月一个月地看。只有数字，没有谁是谁。」 /
  "The whole tool's shops, orders and buyers, a week or a month at a time. Numbers only, no one by
  name."; `growthBuyers` 买家 / Buyers; `growthNewBuyers` 新买家 / New buyers; `growthShops` 新店 /
  New shops; `growthAgain` 回头客 / Came back; `growthTotalWeek` 「这 12 周」 / "These 12 weeks";
  `growthTotalMonth` 「这 12 个月」 / "These 12 months"; `growthShopsTitle` 店 / Shops; `growthLive`
  开着的店 / Open; `growthListed` 上首页的 / On home; `growthSold` 卖出过的 / Have sold;
  `growthLink` 「看全站增长」 / "Growth of the whole tool". Reuse existing keys where one fits
  (`reportOrders`, `reportByWeek`, `reportByMonth`, `pulseOrders`); add no key a page doesn't use.
- `Owner.tsx`: a link `growthLink` to `/tuan/my/owner/growth` at the top of the owner panel
  (`class="btn btn-quiet"`).

## 4. Tests

- `tests/growth.test.ts`: by week and by month: periods laid out and labelled as the report's;
  buyers counted once in a period and once in the total; a buyer new in the period of their first
  order only; `again`; shops by period; nothing at all.
- `tests/api.test.ts`, one `describe("站长 · 增长", …)`: 401, 403 (the leader), 400 (`by=year`); the
  owner's answer counts two shops' orders (a cancelled one not, one at a shop still pending not), the
  buyers, `sources`; and has no `phone`, `name` or `phone_key` anywhere in its JSON.
- `tests/e2e/merchant.spec.ts`: the owner's home has the link; the page shows the numbers and the
  sources panel; `fits(page, …)`.

## Done when

The command passes, and the PR says what changed in two lines, pastes the test output and has one
phone screenshot (390 wide) of the page.
