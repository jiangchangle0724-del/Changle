# T56: 买家店铺、商品、搜索和其他页面的 bug（QA 报告 B06–B08、V06、R03、R10）

**Read first:** `docs/audit/tuan-qa-2026-12-15.md`, items **B06, B07, B08, V06, R03, R10**.
**Files:** `tools/tuan/src/client/ui/Shop.tsx` and `Good.tsx` (from-prices), `GoodPage.tsx` (keeping a good),
`Home.tsx` (search states), `Ways.tsx` (the filter line, item 7), `Order.tsx` (issue photos), the merchant intro page with the videos (`Sell.tsx` or the
component behind `/tuan/sell`), the server's from-price in `tools/tuan/src/server/store.ts` if it's computed there,
`i18n.ts` for new words, the matching rules in `styles.css`, and tests. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to fix

1. **B06** A "from" price is the lowest price of a variant that can be bought, shown with that variant's own unit.
2. **B07** The heart and the "cheaper than when you kept it" note follow the variant on screen.
3. **B08** Home search shows 搜索中 while the whole-site search runs, and on failure says it failed with a retry; 没有找到
   only when the search really found nothing.
4. **V06** An issue photo that fails to load shows a retry (tap to load again), never an empty square.
5. **R03** With reduced motion, the keep heart doesn't beat (only its state changes).
6. **R10** A video that failed to start tries again when 播放 is tapped after the network is back.
7. **A shop's filters offer only what the shop has** (a design fix, not in the report). Today a shop's page puts
   three chips (任何一天, 任何区域, 自提或送货) above its own search, and each lists every choice on the site: all 8 days,
   all 11 areas, both ways. A small shop with one pickup point and no time plan gets a row of choices that can only
   hide its goods. On a shop's page:
   - The filter line sits under the shop's own search (the home page's order: search, then chips), or under the
     title when the shop has no search.
   - `PickupLine` takes an optional `choices` (`{ days?: string[]; areas?: string[]; methods?: ("pickup" | "delivery")[] }`).
     `Shop.tsx` works it out from `page.windows` (its own offers only): the days in `pickupDays(now)` on which some
     offer has a free time (`times`; an offer with `times: null` takes any day, so it adds no day of its own), the
     areas of its pickup points (`other` included), and `pickup`/`delivery` when some offer has points/`delivery`.
   - A chip with fewer than two choices is left out, unless the remembered filter already holds a value for it (set
     on the home page): then that chip shows, pressed, so the buyer sees what's hiding goods and can clear it. With
     no chip left (and nothing set), the line isn't there at all.
   - The home page and the good page keep every choice, as now.

## Tests

A failing test first for each item (for 7: a made-up shop with one pickup point in one area and no time plan shows
no filter line; the same shop with an area remembered from home shows that one chip, pressed, and 清除; a shop with
pickup and delivery shows only the 自提或送货 chip), in a new `tests/e2e/buyer-qa.spec.ts` (and an engine or API test for B06 if the
price is computed on the server). Made-up data only.

## Done when

The command above passes in full, each item has its test, and nothing outside the files above changed.
