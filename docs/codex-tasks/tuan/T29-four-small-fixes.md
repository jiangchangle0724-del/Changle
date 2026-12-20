# T29: 四个小修 from R1: grams in bulk edit, the 101st shop, two deep links, helpers applying

**Files:** `tools/tuan/src/client/ui/Editor.tsx` (the bulk price and stock form only), `tools/tuan/src/server/store.ts`
(the home query only), `tools/tuan/src/server/worker.ts` (page routes only), `tools/tuan/src/client/my.tsx` (routes
only), `tools/tuan/src/client/ui/Apply.tsx` and `tools/tuan/src/client/ui/My.tsx` (who may apply only), the words in
`tools/tuan/src/client/i18n-my.ts`; tests in `tools/tuan/tests/api.test.ts`, `tools/tuan/tests/e2e/editor.spec.ts`,
`tools/tuan/tests/e2e/merchant.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Each is in [R1](../../audit/tuan-codex-review-2026-12-13/README.md) with its evidence; write the failing test first,
then the fix.

1. **B2, 批量改克重放大百倍**: the bulk form (`Editor.tsx:283–297,315`) reads and writes stock and price with a fixed
   thousandths scale, so 600 g typed is stored as 60,000 g. Use the item's own unit conversions from `engine/types.ts`
   (`quantity`, `weightOf`, `priceUnit`, the `WEIGHTS` scale) exactly as the single-item sheet does; label the fields
   "克 / g" and "每 100 克 / per 100 g" for grams (and the right words for kg, lb, oz, each). Test: 600 g typed in bulk
   is stored as 6000 and shows 600 in both forms, for g, kg, lb, oz and each; an empty stock stays unlimited. Do not
   change stored data.
2. **B8, 第 101 家常开店令首页 500**: `server/store.ts:1100–1106` binds every listed store's id (D1 allows 100
   parameters a query). Ask only for the shops on the home cards, or pass the ids as one JSON parameter and read them
   with `json_each`. Test in `api.test.ts`: 101 and 150 listed stores, `GET /tuan/api/home` is 200 and each card has
   its ways to get the goods.
3. **B23, 两个商家深链 404**: opening `/tuan/my/s/<slug>/pay` or `/tuan/my/s/<slug>/report` directly gives 404 while
   the page works when reached by tapping. Make the Worker's merchant page routes and `client/my.tsx`'s use one list;
   test every merchant deep link (signed in) answers 200 on a direct load and a wrong path 404.
4. **B25, 只在别店帮工的人申请不了开店**: `Apply.tsx:234` and `My.tsx:784` block anyone with any shop row, though
   the server (`server/store.ts:1490–1492`) lets a helper-only person apply. Gate on what the server allows (an owner
   of a shop, or someone with an application pending, can't apply again). Test: a helper of another shop applies.

Other cards (T28–T31) run beside this one and add tests to the same files: put yours in `describe` blocks of their own
at the end of each file, with their own small helpers if needed, and touch no one else's.

## Done when

The command above passes in full, each fix has the test that failed before it, and nothing outside the files above
changed.
