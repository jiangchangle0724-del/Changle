# T46: 站长每天先看哪几件事: what is waiting, oldest first, each with a way in

**Files:** `tools/tuan/src/client/ui/Owner.tsx`, `tools/tuan/src/server/store.ts` (a new owner tasks query only),
`tools/tuan/src/server/worker.ts` (a new `GET /api/owner/tasks` only), `tools/tuan/src/api.ts` (types), `tools/tuan/src/client/api.ts`
(that call only), the words in `tools/tuan/src/client/i18n-my.ts`; tests in `tools/tuan/tests/api.test.ts`,
`tools/tuan/tests/e2e/merchant.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: [R1](../../audit/tuan-codex-review-2026-12-13/README.md) proposal 9. 站长 is one person; the owner page lists new
shops and activity, not what is waiting on someone. Like a DoorDash merchant's to-do, show the oldest open things first,
each with the next step.

## What to build

- `GET /tuan/api/owner/tasks` (owner only): open things straight from the tables, oldest first, paged with a cursor:
  shop applications waiting for review; order problems with no reply from the shop after 24 hours; questions about
  goods with no answer after 48 hours; shops open 7 days with nothing listed; shops whose last order is waiting to be
  confirmed for more than a day. Each has its age and a link to where it's handled.
- The owner page starts with these counts and the oldest few of each, then everything else as now. A 51st shop's or a
  31st group buy's old problem is still found.
- Read-only: nothing here changes a shop or an order. No buyer's name or phone on this page (orders by number).

## Tests

`api.test.ts`: each kind found, oldest first, paging past 50, refused for non-owners, no names or phones in the
answer. `merchant.spec.ts`: the owner sees the counts and opens the oldest waiting application from it.

## Done when

The command above passes in full, the tests above are in (in describe blocks of their own, placed before an existing
describe in the middle of each file, not at the end), and nothing outside the files above changed.
