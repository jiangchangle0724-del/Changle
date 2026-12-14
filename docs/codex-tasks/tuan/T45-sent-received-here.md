# T45: 寄出、签收、到店分清楚: mailing in one step, received kept apart, and "I'm here" says whether the shop saw it

**Files:** `tools/tuan/src/client/ui/MyOffer.tsx` (mailing and handover only), `tools/tuan/src/client/ui/Here.tsx`,
`tools/tuan/src/client/ui/Order.tsx` (the order's state lines only), `tools/tuan/src/engine/issue.ts`, `tools/tuan/src/engine/push.ts`
(review asks only), `tools/tuan/src/server/worker.ts` (the track, picked and here routes only), `tools/tuan/src/server/store.ts`
(those writes only), `tools/tuan/src/api.ts` (types), a new migration added to `MIGRATIONS` in `tools/tuan/src/server/schema.ts`,
the words in `tools/tuan/src/client/i18n.ts` and `i18n-my.ts`; tests in `tools/tuan/tests/api.test.ts`, `tools/tuan/tests/here.test.ts`,
`tools/tuan/tests/issue.test.ts`, `tools/tuan/tests/e2e/merchant.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: [R1](../../audit/tuan-codex-review-2026-12-13/README.md) B21. Mailing is two writes (the tracking number, then
handed over), so a failed second step leaves it half done. 「已寄出」 starts the 14-day problem window and can ask for a
review before the parcel arrives. And 「我到了」 tells the buyer the shop knows as soon as it's saved, with no sign that
anyone saw it.

## What to build

- **Mailing in one step**: the tracking number and 「已寄出 / Sent」 go in one write; trying again doesn't send twice.
- **Received is its own state**: a mailed order can be marked 「已签收 / Delivered」 by the merchant (or the buyer
  tapping 「收到了 / Got it」 on the order page). The 14-day window and the review ask count from received, or from
  14 days after sent when nobody marks it. Pickup and local delivery keep counting from handover.
- **「我到了」 in three steps**: 「已告诉店家 / Shop told」, 「店家看到了 / Shop has seen it」 (when one of the shop's
  people opens the order or the notification), 「已交付 / Handed over」, shown to the buyer without needing a push.
- Existing orders keep what they have; nothing is deleted.

## Tests

`api.test.ts`: a failing second write leaves nothing half done; the same mailing sent twice makes one; received by the
merchant and by the buyer; the window and the review ask from received, and from sent plus 14 days. `here.test.ts`:
the three steps. `issue.test.ts`: the window rules. `merchant.spec.ts`: mailing with a tracking number in one tap.

## Done when

The command above passes in full, the tests above are in (in describe blocks of their own, placed before an existing
describe in the middle of each file, not at the end), and nothing outside the files above changed.
