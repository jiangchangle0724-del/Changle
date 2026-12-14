# T37: 一次下单只成一单: a lost answer and a reopened checkout don't make a second order

**Files:** `tools/tuan/src/client/ui/Offer.tsx` (the order key only), `tools/tuan/src/client/api.ts` (placing an order only),
`tools/tuan/src/server/worker.ts` (`placeOrder` only), `tools/tuan/src/server/store.ts` (finding an order by its key only), a
new migration only if a column or index is needed (added to `MIGRATIONS` in `tools/tuan/src/server/schema.ts`), the words in
`tools/tuan/src/client/i18n.ts`; tests in `tools/tuan/tests/api.test.ts`, `tools/tuan/tests/e2e/flow.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: [R1](../../audit/tuan-codex-review-2026-12-13/README.md) B18, which Codex's second round put high for WeChat's
browser on a weak network. The order's key is made inside the checkout component, so when the order went in but the
answer was lost and the buyer opens checkout again, a new key makes a second order (stock and a coupon taken twice).
And a checkout that changed its contents but reused an old key could get the old order back.

## What to build

- The phone keeps the key of an order it is waiting to hear about (only the key, a short fingerprint of what was sent,
  and when; never the name, phone or address), for 30 minutes, per group buy, in `localStorage`.
- Reopening checkout with the same contents reuses that key. Changed contents get a new key.
- The server keeps a fingerprint of what each key was sent with. The same key with the same contents answers with the
  order it made (it is not made again). The same key with different contents is refused, and the checkout says
  「刚才那一单可能已经下好了 / Your last order may have gone through」 with a link to look it up before trying again.
- Two submits make one order, take stock once and use a coupon once.

## Tests

`api.test.ts`: the same key twice gives the same order code, stock and coupon uses unchanged by the second; the same
key with other contents is refused; two at once make one. `flow.spec.ts`: the first answer dropped (`page.route`
aborting the response after the server got it), checkout reopened and sent again: one order, and the page shows it.

## Done when

The command above passes in full, the tests above are in (in describe blocks of their own, placed before an existing
describe in the middle of each file, not at the end), and nothing outside the files above changed.
