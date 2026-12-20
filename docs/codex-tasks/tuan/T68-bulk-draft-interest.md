# T68: 一次写 10 件商品的付费意向，只登记兴趣、不扣钱（升级评审商家 12 的收入试探，Steve 12-19 同意）

**Start after T64 is merged**: this goes in the AI draft card T64 built in the editor.
**Read first:** `docs/audit/tuan-upgrade-merchant-2026-12-20.md`, item **12** in section 1 and the last paragraph of
section 5 (收入试探), then the merged T64 code for the draft card in `Editor.tsx`.
**Files:** `tools/tuan/src/client/ui/Editor.tsx` (only the AI draft card and the save call that follows a draft),
`src/client/ui/Growth.tsx` (one new block), one new route in `src/server/worker.ts`, `src/server/store.ts`,
`src/api.ts`, `src/server/schema.ts` with `migrations/0065_ai_bulk_interest.sql`, `src/client/i18n-my.ts`, the
matching rules in `src/client/styles.css`, and tests.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`, and the new spec with
`--project=webkit`.

## What to build

1. **The question, once per shop.** After a shop has used an AI draft (用这句 or 只填空白) on two different items, the
   draft card shows once, under the preview: 想一次写 10 件商品吗？预计每月 CA$5，只登记兴趣，不扣款 / Draft 10
   listings at once? CA$5/month proposed. Interest only, no charge. Then 我有兴趣 / I'm interested and 先不用 / Not
   now (44 px taps). Either one turns the line into 已记下 / Noted in place, with the draft card's own fade
   (`--dur-enter`, `--ease-out`; reduced motion: the fade only).
   - It is asked once per shop, on any phone: the shop's answer is kept on its row (migration 0065:
     `shops.ai_drafts` how many drafts were used, up to 2; `shops.ai_bulk` `yes` or `no`; `shops.ai_bulk_at`). The
     first answer stands. Only the shop's owner sees it: never a helper (店员), never a demo shop, never the site
     owner looking at someone else's shop.
   - One route, `POST /tuan/api/my/shops/<shop>/ai-bulk` with `{ "event": "used" | "shown" | "yes" | "no" | "saved" }`,
     answers `{ "ask": boolean }`. `used` counts a draft used (on a different item from the last), `shown` is
     counted once per shop, `saved` is an item saved after a draft filled it. Owner of the shop only (403 for a
     helper, 404 for another shop).
2. **What Steve reads.** Daily totals only, by Vancouver day, in their own table (not the buyers' events): shown,
   interested, not now, drafts used, items saved after a draft. In 站长 · 增长 a block 一次写 10 件 · 意向 / Bulk drafts ·
   interest for the chosen period: shown, interested (and its share of shown), not now, drafts used, items saved after
   a draft, and the names of the shops that said yes, so he can tell them when it's ready. There are too few shops
   for two groups to mean anything yet: no A/B split; the drafts used and items saved per day show a drop if the
   question puts people off. Say that in the PR.
3. **Nothing else changes.** No payment request, no subscription, no email, no push, no price anywhere else. The free
   AI drafts and their daily limits (40 a shop, 400 across the site) stay as they are; the question never blocks,
   delays or changes saving an item, and a failed call to the route is ignored (the editor goes on as if nothing
   happened).

## Tests

A failing test first for each item, in a new `tests/e2e/bulk-interest.spec.ts` and new describes in `tests/api.test.ts`
(or a new `tests/ai-bulk.test.ts`): the route (owner only, a helper refused, another shop refused, a demo shop never
asked; used twice on two items asks, twice on the same item doesn't; shown counted once; the first answer stands;
daily totals on Vancouver days; totals hold no shop or person); the editor (the second draft used shows the question,
either answer shows 已记下, reloading and a second browser context never show it again, a helper never sees it, saving
works when the route fails); 增长 shows the counts and the shops that said yes. A route spy shows no request to any
payment, email or push path. Both languages, 320 and 390. Made-up data only.

Every item follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion: no
movement, only fades) and every new word exists in Chinese and English in `i18n-my.ts`, never written in a component.

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. Merge the newest main
before opening the PR, and don't merge the PR yourself: Claude reviews and merges it. The PR says, by number, how each
item was done, the result of each command, and which old tests changed and why.
