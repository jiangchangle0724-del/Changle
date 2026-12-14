# T47: 增长页的数对得上: a funnel that never goes over 100%, and the numbers 站长 should follow

**Files:** `tools/tuan/src/client/track.ts`, `tools/tuan/src/engine/events.ts`, `tools/tuan/src/engine/growth.ts`,
`tools/tuan/src/engine/report.ts`, `tools/tuan/src/server/store.ts` (the growth and report queries only), `tools/tuan/src/client/ui/Growth.tsx`,
`tools/tuan/src/client/ui/Report.tsx`, `tools/tuan/src/api.ts` (types), a new migration added to `MIGRATIONS` in
`tools/tuan/src/server/schema.ts` if events need an order-within-batch column, the words in `tools/tuan/src/client/i18n-my.ts`;
tests in `tools/tuan/tests/growth.test.ts`, `tools/tuan/tests/events.test.ts`, `tools/tuan/tests/api.test.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: [R1](../../audit/tuan-codex-review-2026-12-13/README.md) B27 and proposal 9's table. The funnel divides devices
that added to a cart anywhere by devices that viewed a group buy's page, so it can go past 100% (two phones adding
straight from a good's page). Each step must be the same people, in the same session and group buy, in order.

## What to build

- **The funnel**: within one session and one group buy, in order: viewed → added → checkout → ordered. Adding from a
  good's or shop's page is its own entry (「从商品页直接加 / Added from a good's page」), not mixed in. A later step is
  never bigger than the one before. Events sent in one batch keep their order.
- **The numbers to follow**, each with its numerator, denominator and period on hover or below it:
  - this week's shops with at least one handed-over order (real shops, not examples or the test shop), and how many of
    them also handed over last week;
  - new shops by approval week: listed within 7 days, first handover within 14, a second order on another day within
    28 (only cohorts whose window is over);
  - repeat buyers: per shop, phones with another handover 1 to 30 days after their first, over phones whose 30 days
    are over (counted in the database by `phone_key`, only totals leave it).
- Periods older than 180 days, or not whole, say 「没有数据 / No data」; small numbers aren't ranked.

## Tests

`growth.test.ts`: the funnel never exceeds 100% with direct adds; the three numbers on made-up orders with known
answers across Vancouver days, two shops sharing a phone, refunds and examples left out. `events.test.ts`: batch order
kept. `api.test.ts`: the growth answer has no phone keys.

## Done when

The command above passes in full, the tests above are in (in describe blocks of their own, placed before an existing
describe in the middle of each file, not at the end), and nothing outside the files above changed.
