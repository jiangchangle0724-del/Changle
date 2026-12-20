# T32: 搜索词分两张单: 「搜不准」 and 「没人卖」, kept 30 days apart from visits

**Starts after T30 is merged** (it uses T30's `looksPersonal` and its 5-device rule).

**Files:** `tools/tuan/src/client/ui/Home.tsx` (search tracking only), `tools/tuan/src/engine/events.ts`,
`tools/tuan/src/server/store.ts` (saving, expiring and counting searches only), `tools/tuan/src/server/worker.ts` (the beacon
and the daily cron only), a new migration in `tools/tuan/migrations/` added to `MIGRATIONS` in
`tools/tuan/src/server/schema.ts`, `tools/tuan/src/client/ui/Growth.tsx` (the searches panel), `tools/tuan/src/client/ui/Privacy.tsx`
(the sentence about searches), the words in `tools/tuan/src/client/i18n.ts` and `i18n-my.ts`, `tools/tuan/src/api.ts` (the
growth page's types); tests in `tools/tuan/tests/events.test.ts`, `tools/tuan/tests/growth.test.ts`, `tools/tuan/tests/api.test.ts`.
Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: R1 B14 and Codex's second round in the R1 thread. 站长 uses 没搜到 to find shops to invite, but today
`Home.tsx` counts a search before T27's 「也帮你找了」 answer comes back, so "dumplings: 0" is logged even when T27 then
finds 8 水饺, and the words sit in `events` with the device, session and city for 180 days.

## What to build

- **Count once the answer is final**: a home search is counted after T27's answer arrived (or failed, or 3 seconds
  passed), with how many the plain search found and how many it found with T27's words.
- **Words apart from visits**: a new table keeps, per Vancouver day, the tidied word (T30's `looksPersonal` words are
  never kept), the device, and the two counts; one row per device, word and day. It is kept 30 days (the daily cron).
  New search events in `events` keep no words. Rows already in `events` are left as they are: they leave by the
  existing 180-day rule (deleting them sooner is Steve's call).
- **Two lists on 站长 · 增长**, each over the last 30 days, a word only once 5 or more devices searched it, sorted by
  devices: 「搜不准 / Found only with help」 (the plain search found nothing, T27's words found something: rename goods
  or add words) and 「没人卖 / Nobody sells it」 (nothing even with T27's words: shops to invite). No split by city or
  by day that would show fewer than 5 devices.
- The privacy page says, in both languages, that search words are kept 30 days without who searched them being shown
  to anyone, and words that look like a phone number, an email, an address or an order code are never kept.

## Tests

`events.test.ts`: a search counted once per device, word and day; a personal-looking word never kept.
`growth.test.ts`: words with 4 devices hidden, 5 shown; each word in the right list; 31-day-old rows gone.
`api.test.ts`: the beacon saves the counts and no words into `events`.

## Done when

The command above passes in full, the tests above are in, nothing outside the files above changed, and the PR shows
the growth panel with made-up words (a screenshot from the Playwright run is enough).
