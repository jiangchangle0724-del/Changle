# T71: 示例店不过期（团购、即将开团和限时特价自己续上）

Steve, 2026-12-20: the three 示例店 (`demo-granny`, `demo-cloud-bakery`, `demo-green-farm`) should show everything the
site can do. Their group buys close within 90 days and their 限时特价 within 31, after which the shops look empty; Steve
shouldn't have to renew them by hand.
**Files:** a new `tools/tuan/src/server/demo.ts`, the `scheduled` handler in `src/server/worker.ts`, the reminder
functions it calls (only to leave demo shops out, if one doesn't already), `src/server/store.ts` if a query is needed,
and tests.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to build

1. **Once a day,** in the run that already does the daily cleanup, and only for shops with `demo = 1`:
   - an open group buy that closes within 21 days moves forward by whole weeks until it closes 35 to 41 days ahead;
     every dated time it holds (closing, opening, any dated pickup time) moves by the same weeks, so its weekdays and
     hours stay as the merchant set them;
   - a group buy put up ahead (定时开团) that opens within 2 days moves forward by whole weeks until it opens 7 to 13
     days ahead, so it always shows 即将开团 and never opens;
   - a good's 限时特价 that ends within 7 days, or has ended, gets the same price again from now until 28 days ahead.
   Nothing else changes: not the goods, prices, deals, stamps, photos or words, and never a shop without `demo = 1`.
2. **Quiet.** Nothing about a demo shop reaches anyone: no 开团提醒, 上新提醒, 收藏提醒 (比收藏时便宜), 发券 or 评价提醒,
   whether from this or from a merchant's edit. Check each reminder in the scheduled run and leave demo shops out where
   one doesn't already.
3. **Safe.** It runs at most once a day (a second run the same day changes nothing), a failure is logged in one line
   and doesn't stop the rest of the run, and it makes at most a handful of D1 statements per shop.

## Tests

A failing test first: `tests/demo-fresh.test.ts` with a made-up demo shop and a made-up ordinary shop (a group buy
closing in 3 days, one closed, one opening tomorrow, a sale ending tomorrow, one ended): after a run, the demo one's
times moved by whole weeks with weekdays kept, the 定时开团 still ahead, the sales renewed; the ordinary shop untouched;
a second run the same day changes nothing; no reminder rows or pushes for the demo shop. Made-up data only.

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. Open the PR and
don't merge it yourself, even when CI is green: Claude reviews and merges. The PR says, by number, how each item was
done, the result of each command, and which old tests changed and why.
