# T17: 匿名统计: what buyers do, counted on our own server, for the owner's 增长 page and a 隐私说明

**Files:** `tools/tuan/src/engine/events.ts` (new), `tools/tuan/tests/events.test.ts` (new),
`tools/tuan/migrations/0049_events.sql` (new) and its line in `tools/tuan/src/server/schema.ts`,
`tools/tuan/src/server/store.ts` (writing events, the 增长 counts, the daily clean-up), `tools/tuan/src/server/worker.ts`
(`POST /tuan/api/e`, the owner's growth answer, the cron), `tools/tuan/src/api.ts` (`Growth` only),
`tools/tuan/src/client/track.ts` (new), the buyer pages' moments named below (one call each, in `Home.tsx`,
`Shop.tsx`, `Offer.tsx`, `GoodPage.tsx`, `Order.tsx`, `Sell.tsx`, `main.tsx`), `tools/tuan/src/client/ui/Growth.tsx`,
`tools/tuan/src/client/ui/Privacy.tsx` (new) and its route in `main.tsx`, `tools/tuan/src/client/i18n.ts` and
`tools/tuan/src/client/i18n-my.ts` (the keys below), `tools/tuan/tests/api.test.ts`, `tools/tuan/tests/e2e/flow.spec.ts`
and `tools/tuan/tests/e2e/merchant.spec.ts` (one test each). This card may touch `migrations/`, `src/server/` and
`src/api.ts` as named. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why (Steve, 2026-12-13): "我希望也能收集一些用户信息来帮助我未来做优化和盈利". What helps is how people move, not
who they are: where they come from, where they stop between a group buy and an order, what they search for and
don't find (the shops to bring in next), which shops draw people. Cloudflare's visitor statistics count visits;
orders already keep their way in (`orders.source`).

## 1. What is counted (`events.ts`)

```ts
export const EVENT_KINDS = ["view", "search", "add", "checkout", "order", "keep", "share", "sell"] as const;
export interface NewEvent {
  kind: EventKind;
  page: "home" | "shop" | "buy" | "good" | "order" | "sell" | "privacy" | "other";
  shop?: string;    // slug
  offer?: string;   // group buy id
  item?: string;    // item id
  q?: string;       // search words: trimmed, 40 characters at most, any run of 5 or more digits made "#"
  n?: number;       // search: how many it found; order: its goods in cents, rounded down to $10
  what?: string;    // share: link | poster | xhs; sell: play | open; 20 characters at most
}
export function readEvents(input: unknown): NewEvent[] | null; // 1 to 20 known events, others dropped; null when it isn't a list
```

- `view`: each buyer page as it opens. `search`: home's search, once it settles. `add`: a good into the cart.
  `checkout`: checkout opened. `order`: an order placed (on its page, the first time). `keep`: a shop kept.
  `share`: a link copied, a poster saved, a 小红书 post copied. `sell`: on `/tuan/sell`, a film played or 免费开店.
- Never a name, phone number, email, address, note or order code; no free text but the search words.

## 2. Sending them (`track.ts`)

- `track(event)` queues; the queue goes with `navigator.sendBeacon("/tuan/api/e", body)` at 10 events, on
  `pagehide`, and 5 seconds after the last one. The body carries `{ device, session, lang, source, events }`:
  `device` a random id kept in `localStorage` (`tuan.device`, `d_` and 16 letters, new after 180 days);
  `session` a random id in `sessionStorage`; `source` as `sourceNow` gives it.
- Nothing is sent when `navigator.globalPrivacyControl === true`, `navigator.doNotTrack === "1"`, or
  `navigator.webdriver` (tests and robots); storage that throws sends nothing.
- `track.ts` is small and imported by the buyer's pages only; it never delays a tap.

## 3. Keeping them (`0049_events.sql`, `store.ts`, `worker.ts`)

- Table `events` (`at`, `kind`, `page`, `shop`, `offer`, `item`, `q`, `n`, `what`, `device`, `session`,
  `lang`, `source`, `city`), indexes on `at`, `(kind, at)` and `(shop, at)`. `city`: Cloudflare's
  `request.cf.city` on the server; the address of the request is never kept.
- `POST /tuan/api/e` answers 204 always (nothing to learn from it); it drops the batch when the user agent
  says HeadlessChrome or Playwright or the request comes from `160.79.104.0/21` or `153.61.208.0/20` (as
  AGENTS.md's 'Checking the live site' does for Cloudflare's statistics), when `readEvents` gives null, or
  past 300 events from one device in an hour.
- The daily cron deletes events older than 180 days.

## 4. The owner's 增长 page (`Growth.tsx`, the growth answer)

Over the stretch picked, as the page's other panels are: `growthFunnel` (devices that opened a group buy,
added a good, opened checkout, placed an order: four numbers and the share from each step to the next);
`growthSources` (devices and orders by way in); `growthSearches` (the 20 most searched words, and beside the
ones that found nothing a mark `growthNoFind`: what to bring in next); `growthShops` (the 10 shops most
opened, with adds and orders). Counts only, never one device's path.

## 5. 隐私说明 (`Privacy.tsx`, `/tuan/privacy`)

A page in both languages: what is counted (the moments above, a random id for the phone, the city), what isn't
(names, numbers, addresses, the address of the request), that orders keep what the buyer typed so the shop can
deliver, how long (180 days for counts), that nothing goes to anyone else and nothing is sold, how to stop it
(the browser's privacy setting, Global Privacy Control), and the contact `jiangchangle0724@gmail.com`. Linked from the
foot of home and of checkout (`privacyLink`).

## 6. The words

`i18n.ts`: `privacyLink` 隐私说明 / Privacy; `privacyTitle` 隐私说明 / Privacy; and the page's paragraphs, short,
in both languages. `i18n-my.ts`: `growthFunnel` 从看到下单 / From looking to ordering; `growthFunnelSteps` 看了团 ·
加了购物车 · 去结算 · 下了单 / Saw a group buy · Added · Checkout · Ordered; `growthSources` 从哪来 / Where they come from;
`growthSearches` 大家在搜什么 / What people search for; `growthNoFind` 没搜到 / Nothing found; `growthShops` 最受关注的店 /
Shops people open most.

## 7. Tests

- `tests/events.test.ts`: `readEvents` keeps known kinds, cuts and cleans the search words (a phone number
  in them becomes `#`), drops fields it doesn't know, refuses more than 20.
- `tests/api.test.ts`: a batch is kept with the city and without the address; one marked Playwright is not;
  the 301st event in an hour from one device is not; the owner's growth answer counts the funnel, sources,
  searches (with nothing-found) and shops; events older than 180 days go on the cron.
- `tests/e2e/flow.spec.ts`: with `navigator.webdriver` hidden by an init script, opening a group buy, adding a
  good and opening checkout sends `view`, `add` and `checkout` (catch the beacon with `page.route`); with
  `globalPrivacyControl` true, nothing is sent; `/tuan/privacy` shows and `fits`.
- `tests/e2e/merchant.spec.ts`: the owner's 增长 page shows the four new panels; `fits`.

## Done when

The command passes, and the PR says what changed in two lines, pastes the test output, and has a phone
screenshot (390 wide) of the 增长 page's new panels.
