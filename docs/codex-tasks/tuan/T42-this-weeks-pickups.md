# T42: 先回答「这周在哪能拿到什么」: find goods by area, day and pickup or delivery

**Starts after T36 and T39 are merged** (it builds on the order's kept place and time, and on every good being findable).

**Files:** `tools/tuan/src/client/ui/Home.tsx`, `tools/tuan/src/client/ui/Shop.tsx`, `tools/tuan/src/client/ui/GoodPage.tsx`,
`tools/tuan/src/client/ui/Ways.tsx`, `tools/tuan/src/client/ui/Editor.tsx` (a pickup place's area only), `tools/tuan/src/engine/slots.ts`,
a new `tools/tuan/src/engine/areas.ts`, `tools/tuan/src/server/store.ts` and `tools/tuan/src/server/worker.ts` (home, search and
the shop page only), `tools/tuan/src/api.ts` (types), a new migration added to `MIGRATIONS` in `tools/tuan/src/server/schema.ts`,
the words in `tools/tuan/src/client/i18n.ts` and `i18n-my.ts`; tests in `tools/tuan/tests/api.test.ts`, `tools/tuan/tests/engine.test.ts`,
`tools/tuan/tests/e2e/flow.spec.ts`, `tools/tuan/tests/e2e/editor.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: Steve decided on 2026-12-13 (R1 decision 1) to win Greater Vancouver's weekly repeat buying, pickup and 接龙 first.
[R1](../../audit/tuan-codex-review-2026-12-13/README.md) proposal 7: turn the shop directory into "what can I get, where
and when", like Uber Eats and 饭团 show what's available first, while keeping the shortest path (a group chat link
straight to ordering) exactly as it is.

## What to build (first step: areas, days, pickup or delivery)

- **Areas**: a fixed list of Greater Vancouver areas in `engine/areas.ts` (Vancouver West, Vancouver East, Downtown,
  Burnaby, Richmond, North Shore, Coquitlam and Tri-Cities, Surrey and Delta, Langley, New Westminster, and Other), both
  languages. A pickup place gets one area, chosen by the merchant in the editor (existing places start with none and
  show under 「其他 / Other」 until set). Delivery rules keep their areas as they are; matching them is a later step.
- **One question on top**: home, a shop's page and a good's page get a skippable line, 「周六 · 本拿比 · 自提
  [换] / Saturday · Burnaby · Pickup [Change]」: a day (today and the next 7, or any day), an area (or any), and pickup
  or delivery (or either). Remembered on the phone; never asked before ordering from a group chat link.
- **Answers from the same rules as ordering**: what shows is what could really be ordered for that day and area: open
  for orders, not past its cutoff, in stock, with a pickup place in that area (or delivery to it), and with room in a
  slot that day when the shop uses slots (`engine/slots.ts`'s lead time, caps and dates). A good shows its nearest
  time: 「周五 20:00 截单 · 周六 11:00–11:30 还有 2 个位 / Order by Fri 8 pm · Sat 11:00–11:30, 2 spots left」. A shop
  with no set times says 「时间问店家 / Ask the shop for times」; free text is never parsed to guess.
- No GPS, no addresses on public cards, nothing that slows the WeChat direct path.

## Tests

`engine.test.ts`: the matching rules for day, area, pickup or delivery, cutoffs, stock and slots across Vancouver
midnight. `api.test.ts`: home and search with each filter; a place without an area under Other. `flow.spec.ts`: choosing
Saturday · Burnaby · Pickup shows only what can be had then, and ordering one keeps that slot; skipping the question
shows everything as now. `editor.spec.ts`: setting a pickup place's area.

## Done when

The command above passes in full, the tests above are in (in describe blocks of their own, placed before an existing
describe in the middle of each file, not at the end), nothing outside the files above changed, and the PR has
screenshots of home with the line in both languages.
