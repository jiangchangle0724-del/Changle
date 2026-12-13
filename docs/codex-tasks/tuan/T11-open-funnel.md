# T11: 开店漏斗: in 站长 · 增长, how many asked to open a shop, opened, and made a first sale

**Files:** `tools/tuan/src/engine/growth.ts`, `tools/tuan/tests/growth.test.ts`,
`tools/tuan/src/server/store.ts` (`growthRowsOf` only), `tools/tuan/src/client/ui/Growth.tsx`,
`tools/tuan/src/client/i18n-my.ts` (only the keys named below, after `growthLink`),
`tools/tuan/tests/api.test.ts` (the owner growth test only), `tools/tuan/tests/e2e/merchant.spec.ts`
(the owner growth test only). Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then
`CI=1 npx playwright test --project=chromium tests/e2e/merchant.spec.ts`.

Why (Steve, 2026-12-13): the new 开店 page (`/tuan/sell`) asks merchants in. The owner should see
what comes of it, a week or a month at a time: how many asked, how many were let in, how many sold
their first order, and how many wait for the owner's answer now.

## 1. The counts (`growthRowsOf`, `growthOf`)

Over the same stretches as the rest of the page (`since` to `now`), a Vancouver day at a time as now:

- `applied`: shops that asked (a row in `applications`), by the shop's `created_at` (when it first
  asked; a shop asking again isn't counted again).
- `opened`: shops let in: an `accepted` application by its `decided_at`; a shop with no application
  (made by the owner) and not `pending`, by its `created_at`.
- `sold`: shops not `pending`, by `first_order_at`.
- Now: `waiting`: applications in the `waiting` state.

`GrowthRows` gains `applied`, `opened` and `sold` (each `{ day: string; n: number }[]`) and
`now.waiting`. In `Growth`, each stretch gains `applied`, `opened` and `sold`, `total` gains the same
(added over the 12 stretches), and `now` gains `waiting`. Each stretch's `shops` (新店) becomes its
`opened`, so the two numbers on the page never disagree. Counts only: no names, no emails.

## 2. The page (`Growth.tsx`)

After the totals panel, a panel titled `growthFunnelTitle`: for the stretch picked on the bars, three
stats as the panels above have them, `growthApplied`, `growthOpened`, `growthSold`; under them,
`growthFunnelWeek` or `growthFunnelMonth` with the 12 stretches' totals; when `now.waiting` is more
than 0, a link `growthWaiting` (`btn btn-quiet`) to `${BASE}/my`, where the owner answers them; and
`growthFunnelHint` as a hint. No new classes.

## 3. The words (`i18n-my.ts`), zh / en

`growthFunnelTitle` 开店 / Opening shops; `growthApplied` 申请 / Applied; `growthOpened` 开了店 / Opened;
`growthSold` 卖出第一单 / First sale; `growthFunnelWeek` 这 12 周：申请 {a} 家，开了 {o} 家，卖出第一单 {s} 家 /
These 12 weeks: {a} applied, {o} opened, {s} made a first sale; `growthFunnelMonth` 这 12 个月：申请 {a}
家，开了 {o} 家，卖出第一单 {s} 家 / These 12 months: {a} applied, {o} opened, {s} made a first sale;
`growthWaiting` 等你审核：{n} 家 / Waiting for you: {n}; `growthFunnelHint` 开店页（changle.ca/tuan/sell）有
多少人看，在 Cloudflare 的访客统计里看。 / How many people see the 开店 page (changle.ca/tuan/sell) is in
Cloudflare's visitor statistics.

## 4. Tests

- `tests/growth.test.ts`: the three counts land in their stretches and add up in `total`; `shops`
  equals `opened` in every stretch; a day after `now` or before the first stretch counts nowhere.
- `tests/api.test.ts`, the owner growth test: an application sent (as the apply tests send one) counts
  in `applied` this week and in `now.waiting`; once the owner lets it in, in `opened` (and `waiting`
  goes down); its first order, in `sold`. The answer still holds no email.
- `tests/e2e/merchant.spec.ts`, the owner growth test: the 「开店」 panel with 申请, 开了店 and 卖出第一单, and
  its line for the 12 weeks; `fits`.

## Done when

The command passes, and the PR says what changed in two lines, pastes the test output, and has one
phone screenshot (390 wide) of the 开店 panel.
