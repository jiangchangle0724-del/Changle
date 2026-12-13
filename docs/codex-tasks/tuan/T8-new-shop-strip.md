# T8: 新店 on the merchant's home: a strip saying home marks the shop new, and how long for

**Files:** `tools/tuan/src/api.ts` (`MyShop.since` and `MyShop.listed` only),
`tools/tuan/src/server/store.ts` (`SHOP_APPLIED` and where a `MyShop` is made from it, only),
`tools/tuan/src/client/ui/My.tsx` (`ShopPanel` and one new small component), 
`tools/tuan/src/client/i18n-my.ts` (only the keys named below, after `firstOrderLine`),
`tools/tuan/src/client/styles.css` (rules for `.boost` and its parts, after the `.setup` rules),
`tools/tuan/tests/api.test.ts`, `tools/tuan/tests/e2e/merchant.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then
`CI=1 npx playwright test --project=chromium tests/e2e/merchant.spec.ts`.

Why (Steve, 2026-12-12): home marks a shop 新店 for its first 30 days (#1516, `NEW_SHOP_DAYS` in
`Home.tsx`). Its merchant should know, and use the time: send the shop's poster round.

## 1. The server

- `MyShop.since: number`: when the shop came (`shops.created_at`, ms). `MyShop.listed: boolean`:
  shown on home (`shops.listed = 1`). Doc comments like the fields around them. Both for helpers too.
- `tests/api.test.ts`: where a merchant's home (`GET /my`) is checked, its shop has `since` (between
  times taken before and after `start()`) and `listed: true`; after the shop keeps off home
  (`POST /my/shops/<slug>` with `listed: false`), `listed: false`.

## 2. The strip (`My.tsx`)

In `ShopPanel`, just above `FirstSteps`, for a live shop (`status === "live"`), for those who run it
(`role === "full"`), not when the site's owner is looking after someone else's shop (`owner`), while
`now - shop.since < 30 days` (`NEW_SHOP_DAYS = 30`, a named constant, with a comment pointing at
`Home.tsx`; `now` is the home's, the server's time):

- `<div class="boost">`: the tag `boostTag` (zh 「新店」, en "New") as a small pill
  (`class="boost-tag"`), then a line, then one button or link.
- Listed: the line `boostListed` (zh 「首页上挂着「新店」，还有 {n} 天」, en "Marked New on the home page
  for {n} more days"), and a button `boostShare` (zh 「发海报」, en "Share poster") that opens the
  shop's poster, as `FirstSteps`' share step does (`setPoster(true)`).
- Not listed: the line `boostUnlisted` (zh 「没上首页，顾客看不到「新店」」, en "Not on the home page, so
  buyers don't see New"), and a link `boostOpen` (zh 「去打开」, en "Turn it on") to the shop's details
  (`${BASE}/my/s/<slug>`), where 上首页 is.
- `n`: the whole days left, rounded up, at least 1.

## 3. Styles (`styles.css`): tokens only

Read `docs/DESIGN.md` first. This tool is bright: text on a dark fill is `--on-press` on `--press`.
`.boost`: a row (`display: flex`, `align-items: center`, `gap: var(--space-2)`, wraps), padding
`var(--space-2) var(--space-3)`, `border-radius: var(--r-panel)`, the background and line of a quiet
panel inside a panel (look at `.setup` and use what it uses), `margin-bottom: var(--space-3)`.
`.boost-tag`: as `.store-new` in the same file (pill, `--press` / `--on-press`, `--text-xs`, 700).
The line takes the room left (`flex: 1`, `min-width: 0`, `color: var(--color-text-2)`). The button
is `btn btn-quiet btn-sm` (tap targets stay at least 44px). Nothing moves.
`tests/design.test.mjs` must pass.

## 4. Test (`tests/e2e/merchant.spec.ts`)

A shop made with `shopOnly(request)` and opened (a group buy put up through the API, as the other
tests do), on the leader's home: its panel has 「新店」 and 「首页上挂着「新店」，还有 30 天」; 「发海报」
opens the poster (a dialog with 「分享海报」). Then the shop keeps off home (through the API) and, after
a reload, the strip says 「没上首页，顾客看不到「新店」」 with a link 「去打开」 to its details. `fits`.

## Done when

The command passes, and the PR says what changed in two lines, pastes the test output and has one
phone screenshot (390 wide) of a shop's panel with the strip.
