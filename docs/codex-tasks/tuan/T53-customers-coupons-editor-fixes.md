# T53: 顾客、发券、开团改团、店铺资料的 bug（QA 报告 M01–M09）

**Read first:** `docs/audit/tuan-qa-2026-12-15.md`, items **M01–M09**.
**Files:** the customers page and its coupon sending (`tools/tuan/src/client/ui/Customers.tsx` and what only it uses),
the group-buy editor and its draft (`tools/tuan/src/client/ui/Editor.tsx`, `Shelf*`/price tools it uses), the shop
dressing page (the component behind `/tuan/my/s/<shop>`), the matching server handlers in
`tools/tuan/src/server/worker.ts` and `store.ts` (gifts, starting a group buy, updating a shop, customer notes and tags),
a migration if a key needs a column (use the next free number after the last one in `MIGRATIONS`), and tests.
Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to fix

1. **M01** Sending coupons is idempotent: the phone sends a key with the request (kept until the answer comes, like
   T37's order key); the same key again returns the first result and sends nothing more.
2. **M05** Starting a group buy is idempotent the same way, for the merchant's 开始接单 and the owner's 建店并开团 and
   仅重试开团: a retry lands on the group buy already made.
3. **M06** Saving the shop's details changes only what this page changed (or checks a revision and says the shop
   changed meanwhile): a notice published from another page stays.
4. **M02** Removing the last customer with a tag keeps the list usable: the tag filter clears and 全部 shows everyone.
5. **M03** While a note saves, what's typed after stays; the save that comes back doesn't overwrite newer text.
6. **M04** The coupon sending words agree with the server: only buyers who allowed 本店优惠 get a push; plurals right
   in English ("1 buyer", "1 more sending").
7. **M07** The editor's list shows stock and case size of a weight-priced good in its unit (共 500 g · 一箱 250 g).
8. **M08** 一起改价钱和库存 that drops the price under a live sale price ends the sale or says so before saving.
9. **M09** Clearing the only field typed makes the draft empty: a reload doesn't offer the old title back.

## Tests

A failing test first for each item (API tests for M01, M05, M06; e2e in a new `tests/e2e/merchant-qa.spec.ts` for the
rest). Made-up data only.

## Done when

The command above passes in full, each item has its test, and nothing outside the files above changed.
