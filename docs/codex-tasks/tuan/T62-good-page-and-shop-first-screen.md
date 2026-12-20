# T62: 商品页不跳、余量写清楚、进店就能加第一件（升级评审买家 02、12、13）

**Read first:** `docs/audit/tuan-upgrade-buyer-2026-12-20.md`, section 1, items **02, 12, 13**, and section 6 (the good
page's CLS of 0.20).
**Files:** `tools/tuan/src/client/ui/Ways.tsx` (`TimedGood`, `pickupText`), `GoodPage.tsx`, `Good.tsx`, `Shop.tsx`,
the group buy page's cover in `Offer.tsx` (13, the cover only), `src/client/i18n.ts`, the matching rules in
`src/client/styles.css`, and tests.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to build

1. **02** Under a good, 周日 11:00 可取 · 还可约 19 单 (还可约 1 单 for one), 取货时间问店家 with no time plan, and the
   order-by time once only, as 下单截止. Today 19 left reads like 19 boxes.
2. **12** The good page doesn't jump when its reviews arrive: price, pack and pickup first, then a row of fixed height
   for 买家评价 (2 条评价 · 已售 7 单, or 还没有评价); a failed load still lets the page be read. The first photo is
   fetched first. Target CLS under 0.05 with a slow reviews answer.
3. **13** A shop's first screen (390) shows the first good with its price and an add button without scrolling: a
   narrower cover, the pickup line as 2 处自提 · 1 区送货, search and filters still there. A group buy whose cover is its
   first good's photo shows the picture once, in the row. The add turns into the stepper with `--dur-emphasis` +
   `--ease-pop` once (no movement with reduced motion).

## Tests

A failing test first for each item, in a new `tests/e2e/good-shop-upgrade.spec.ts`: 02 with 2 boxes in stock and 19
slots, then 1, 0 and unknown; 12 the pickup entry moves at most 1 CSS px when reviews come 1 s late (none, many, timed
out, long English, no photo); 13 adding the first good at 390 without scrolling, a long shop name at 320, no picture,
a weighed good, both languages. Made-up data only.

Every item follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion: no
movement, only fades) and every new word exists in Chinese and English in the i18n files, never written in a component.
Keep what's there today reachable: move things, don't drop them, unless the item says to.

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. The PR says, by
number, how each item was done, the result of each command, and which old tests changed and why.
