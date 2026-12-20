# T33: 常开店过了 500 单: bulk moves in chunks, every arrival notice sent

**Starts after T28 is merged** (T28 lets a store go past 500 orders).

**Files:** `tools/tuan/src/server/worker.ts` (bulk moves and arrival notices only), `tools/tuan/src/server/push.ts`,
`tools/tuan/src/engine/push.ts`, `tools/tuan/src/client/ui/MyOffer.tsx` (selecting and bulk moves only), `tools/tuan/src/client/api.ts`
(the bulk call only), the words in `tools/tuan/src/client/i18n-my.ts`, a new migration only if the notices need one (added to
`MIGRATIONS` in `tools/tuan/src/server/schema.ts`); tests in `tools/tuan/tests/api.test.ts`, `tools/tuan/tests/e2e/merchant.spec.ts`.
Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: R1 B20, which Codex's second round tied to T28. With 500 gone, a store's order page still reads all its
orders, a bulk move of more than `BULK_MAX` (200) is refused whole, and 到货提醒 stops at 90 orders and 40 phones with
nothing sent after.

## What to build

- **Bulk moves in chunks**: when more than 200 are selected, the page sends them 200 at a time, one after another. It
  then says how many were done, skipped (already so, or cancelled) and failed, and offers to try only the failed ones
  again. A failed chunk doesn't undo the others; trying again doesn't move an order twice.
- **Every arrival notice sent**: 到货提醒 reaches every waiting order's phones, in batches, until all are sent. One
  notice per order, phone and arrival, even if the sending runs twice. A phone that is gone for good (404, 410) is
  removed; one that failed for now is tried again later. Keep the existing limits on how fast pushes go out.
- The order page of a store with 501 orders still opens and works. Paging that list is a later card: if the page's
  download is large, say how large in the PR.

## Tests

`api.test.ts`: 91 and 201 waiting orders each get exactly one arrival notice; a second run sends none; a 410 phone is
dropped. `merchant.spec.ts`: a store with 501 orders opens; selecting 201 and confirming them all reports 201 done in
two chunks; with one chunk made to fail, only its rows are offered again.

## Done when

The command above passes in full, the tests above are in, and nothing outside the files above changed.
