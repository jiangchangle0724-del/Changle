# T63: 商家首页一个应收、新店一个起点、许可分组、站长先做最老的事（升级评审商家 01、02、04、05）

**Read first:** `docs/audit/tuan-upgrade-merchant-2026-12-20.md`, section 1, items **01, 02, 04, 05**, section 2 and
section 3.
**Files:** `tools/tuan/src/client/ui/My.tsx`, `Apply.tsx`, `ShopFacts.tsx`, `src/engine/permits.ts`, `Owner.tsx`,
`Review.tsx`, the group buy sums in `src/server/store.ts`, `src/engine/summary.ts`, `src/api.ts`,
`src/client/i18n-my.ts`, the matching rules in `src/client/styles.css`, and tests.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to build

1. **01 first (it's wrong data):** after weighing, every place shows one due. Today the merchant's home says $26 for
   the day and $24 for the group buy, because the group buy row adds `goods + fee - off - refunded` and ignores the
   weights. Use the same sum as the order's own due (`dueOf`: the final amount when all is weighed, else each line's
   weight or quantity), plus the fee, less what deals took off and what was refunded, never below zero, cancelled
   orders left out. The weighing sheet shows 下单估价 $24.00 and 实称应收 $26.00（+$2.00）; a group buy with lines still
   to weigh says 预估. Don't make the home page ask once per group buy.
2. **02** A new shop gets one starting point: waiting for approval, 可以先存草稿，审核通过后才能卖 with 先写草稿; approved,
   周末卖一批 with 每天都卖 beside it (接着写 when a draft exists); 装修和更多工具 folded; the poster stands out only once
   something can be shared. Opening a shop stays free, and says so.
3. **04** Applying, a home kitchen sees 食品许可和证书 first and 其他许可（N） folded (what's chosen always shows);
   买家看得到 or 只给站长看 by each field. The declarations, the number rules and both ticks stay as they are, never
   ticked for the merchant. What's sent is exactly what's sent today.
4. **05** The owner's first thing: the oldest task, 先看这家 · 等了 2 小时. On an application, 通过 and 请店主补资料 side by
   side, 拒绝申请 on its own line (the confirmation stays). Nothing left: 今天处理完了 with 看增长 and 做本周合集. Creating a
   shop, importing and the JSON stay in the admin area.

## Tests

A failing test first for each item, in a new `tests/e2e/merchant-upgrade.spec.ts` (and `tests/summary.test.ts` or the
API tests for 01: one shop, one group buy, one day: 24 before weighing, 26 after, 24 after refunding 2; half weighed;
several group buys across days; a cancelled order). Both engines, both languages, 320 and 390. Made-up data only.

Every item follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion: no
movement, only fades) and every new word exists in Chinese and English in the i18n files, never written in a component.
Keep what's there today reachable: move things, don't drop them, unless the item says to.

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. The PR says, by
number, how each item was done, the result of each command, and which old tests changed and why.
