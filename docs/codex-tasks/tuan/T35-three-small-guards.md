# T35: 三个安全小修 from R1: one lock for every order lookup, the app clears only its own caches, no phone numbers in addresses or logs

**Files:** `tools/tuan/src/server/worker.ts` (`findMine`, `ordersHeld`, `seeForYou`, `minePush`, the customer note route and
the catch-all error log only), `tools/tuan/src/client/api.ts` (the customer note call only), `tools/tuan/src/client/sw.js` (the
`activate` handler only); tests in `tools/tuan/tests/api.test.ts` and, for the service worker, the e2e test that already
covers it (or a new small one in `tools/tuan/tests/e2e/`). Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

From [R1](../../audit/tuan-codex-review-2026-12-13/README.md) and Codex's second round. Failing test first, then the fix.

1. **B12, 查单保护不一致**: `findMine` counts wrong tries per network and per order and stops an order after too many;
   我的 (`ordersHeld`), 个性推荐 (`seeForYou`) and 我的通知 (`minePush`) count per network only. Use one per-order
   check in all four: an order locked by wrong tries gives no details and gets no subscription from any of them; the
   good orders asked in the same batch still work; every refusal reads the same whether the order exists or not. Keep
   the per-network and batch limits. Tests: a locked order asked through each of the four; a batch with one locked and
   two good orders.
2. **B22, the service worker deletes other apps' caches**: `activate` in `sw.js` deletes every cache that isn't
   tuan's current two, and changle.ca runs other apps on the same origin. Delete only tuan's own older caches (give
   tuan's cache names a prefix if they lack one, and keep the current ones). Test: a cache another app made survives
   tuan's update.
3. **Phone numbers in addresses and logs**: the customer note route takes the buyer's phone number in its path
   (`/api/my/shops/<slug>/customers/<10 digits>`), and the catch-all error log writes `url.pathname`. Send the number
   in the request body instead (keep accepting the old path for app shells still cached on phones, until a later card
   removes it). Every error log in `worker.ts` that writes a path writes the route's shape instead (for example
   `/api/my/shops/:slug/customers`) and the error's kind, never what the buyer or merchant typed. Test: a failing
   customer note logs no digits.

## Done when

The command above passes in full, each fix has the test that failed before it, and nothing outside the files above
changed.
