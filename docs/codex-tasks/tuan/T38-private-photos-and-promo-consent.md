# T38: 售后照片私有、优惠推送另外同意 (R1 B13, B16)

**Files:** `tools/tuan/src/server/worker.ts` (the issue photo routes, `/img` and gift pushes only), `tools/tuan/src/server/photos.ts`,
`tools/tuan/src/server/store.ts` (issue photos and push subscriptions only), `tools/tuan/src/server/push.ts` (gift and coupon
pushes only), `tools/tuan/src/client/ui/Me.tsx`, `tools/tuan/src/client/ui/push.tsx`, the screens that show an order's
problem photos (buyer and merchant), `tools/tuan/src/api.ts` (types), a new migration added to `MIGRATIONS` in
`tools/tuan/src/server/schema.ts`, the words in `tools/tuan/src/client/i18n.ts` and `i18n-my.ts`, `tools/tuan/src/client/ui/Privacy.tsx`;
tests in `tools/tuan/tests/api.test.ts`, `tools/tuan/tests/issue.test.ts`, `tools/tuan/tests/e2e/merchant.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

From [R1](../../audit/tuan-codex-review-2026-12-13/README.md). Failing test first, then the fix. Use made-up pictures.

1. **B13, 售后照片走公开读取路径**: a photo sent with an order's problem is read through the public `/img`, cached
   publicly for a year. New problem photos get their own private keys, tied to the order's problem; only the order's
   buyer (by the order code and last four digits) and the shop's people with the `handle` right can read them, each
   read checked, with `cache-control: private, no-store`, thumbnails too. Existing photos are left where they are and
   keep working: moving or deleting them is Steve's call, so the PR says how many there are and how they would move.
2. **B16, 只开订单通知也收到店券**: a coupon or invite push can reuse a phone's order subscription. Stop that: coupon
   and shop-offer pushes go only to phones whose owner said yes to 「这家店的优惠 / This shop's offers」, asked on its
   own, off until chosen, with when it was said and when it was taken back kept. Order updates, reminders and the
   coupons page keep working for everyone. A taken-back yes that failed to reach the server says 「还没取消成功，再试一次
   / Not turned off yet. Try again」. The privacy page says this in both languages.

## Tests

1: another order's buyer, a signed-out phone, a helper without `handle`: refused; the buyer and the merchant: the
picture, with private headers; an old public photo still loads. 2: a phone with only order updates gets no coupon push;
after saying yes it does; after taking it back it doesn't.

## Done when

The command above passes in full, each fix has the test that failed before it (in describe blocks of their own, placed
before an existing describe in the middle of each file, not at the end), and nothing outside the files above changed.
