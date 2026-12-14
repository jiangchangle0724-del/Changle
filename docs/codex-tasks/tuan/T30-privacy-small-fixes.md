# T30: 隐私小修 from R1: rights on notifications, quiet lock screens, search words, the apply draft, and T27's question

**Files:** `tools/tuan/src/server/push.ts`, `tools/tuan/src/engine/push.ts`, `tools/tuan/src/client/sw.js`,
`tools/tuan/src/server/worker.ts` (`tellMerchants`, `/api/push/act` and `/api/search/also` only), `tools/tuan/src/client/ui/Home.tsx` (item 3's address and recent searches only), `tools/tuan/src/engine/events.ts`,
`tools/tuan/src/server/store.ts` (the growth searches query only), `tools/tuan/src/client/ui/Privacy.tsx`,
`tools/tuan/src/client/api.ts` and `tools/tuan/src/client/ui/Apply.tsx` (the apply draft only), the words in
`tools/tuan/src/client/i18n.ts` and `i18n-my.ts`; tests in `tools/tuan/tests/api.test.ts`, `tools/tuan/tests/events.test.ts`,
`tools/tuan/tests/ai.test.ts`, `tools/tuan/tests/e2e/merchant.spec.ts`. A new `tools/tuan/src/engine/personal.ts` for the
shared check. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

All from [R1](../../audit/tuan-codex-review-2026-12-13/README.md) with Claude's changes in
[claude-review.md](../../audit/tuan-codex-review-2026-12-13/claude-review.md). Failing test first, then the fix.

1. **B11, 通知里的确认不看权限**: `/tuan/api/push/act` only checks the person is still on the shop. Check the same
   right the order page needs for that action (`handle` to confirm, as `may()` does), at the moment it's tapped; send
   the action buttons only to people who have it (they are made in `tellMerchants`, with `actPass`). Tests: a helper whose `handle` was untied, a helper taken out of the
   shop, another shop's helper, an order already cancelled: each refused, nothing written.
2. **B15, 锁屏带出姓名和原话**: push bodies (`engine/push.ts:191–232,246–255`) carry buyers' names and their own words
   (我到了's note, a question, an issue, a reply). Lock screens show them. Keep each notification to what happened and
   the order's number ("新订单 #12 / New order #12", "12 号到了 / #12 is here"); the words are read after opening. Both
   languages; a test for each kind asserts no name or typed text is in the body.
3. **B14 (changed), 搜索词**: keep counting what people search for (站长 uses 没搜到 to find merchants), but a new
   `engine/personal.ts` `looksPersonal(text)` (NFKC first) says no to: 4 or more digits in a row once spaces, hyphens,
   dots and brackets between digits are dropped (604-555-0101, (604) 555 0101); a Canadian postal code (V6B 1A1,
   v6b1a1); an `@`; a link (http, www., a domain such as .com or .ca); an order code's shape (`ORDER_RE`) only when it
   has a digit, because CHEESE and BUTTER fit the pattern too (test that they stay). Such a search is counted with no
   words, and `Home.tsx` doesn't put it in the address (`?q=`) or in recent searches. 站长 · 增长 lists a word only
   once 5 or more devices searched it. Update the privacy page's sentence about searches, both languages. Tests in
   `events.test.ts` and `api.test.ts`.
4. **T27's question to Claude**: `/api/search/also` runs `looksPersonal` before reading the cache and before calling
   Claude; a personal-looking search gets the empty answer with no Claude call and nothing cached. Test in `ai.test.ts`.
5. **B17, 共用手机串申请草稿**: `tuan.apply` in `client/api.ts:218–223,320–335` is one draft for the whole browser. Key it
   by the signed-in account, never keep the contact and payment fields in it, and drop it when that account signs out.
   Test: account A types and leaves, account B on the same browser starts empty.

Other cards (T28–T31) run beside this one and add tests to the same files: put yours in `describe` blocks of their own
at the end of each file, with their own small helpers if needed, and touch no one else's.

## Done when

The command above passes in full, each fix has the test that failed before it, the PR lists what a lock screen now
shows for each kind of notification, and nothing outside the files above changed.
