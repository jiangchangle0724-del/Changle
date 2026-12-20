# T28: 常开店一直接单: a regular's sixth order and a store's 501st go through

**Files:** `tools/tuan/src/engine/order.ts`, `tools/tuan/src/server/store.ts`, `tools/tuan/src/server/worker.ts`, the
words for any new refusal in `tools/tuan/src/client/i18n.ts` (both languages); tests in `tools/tuan/tests/api.test.ts`,
`tools/tuan/tests/engine.test.ts` and, if a buyer screen changes, `tools/tuan/tests/e2e/flow.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: [R1](../../audit/tuan-codex-review-2026-12-13/README.md) B1, checked by Claude in the code. An always-open
store (`offers.kind = 'store'`) applies a group buy's lifetime limits: `ORDERS_PER_PHONE` counts every order of that
phone that wasn't cancelled, delivered ones too (`engine/order.ts:189`, `server/store.ts:362`), so a regular's sixth
order is refused (`409 many`); and `MAX(seq) < ORDERS_MAX` (`server/store.ts:843`) stops the store at its 500th
order for good. Follow R1 item 1's 「先做」 and 「同批防回归」 parts; its 「接着做」 (paging the merchant's order list)
is not in this card.

## The rules (group buys keep theirs exactly)

- **Store, orders a phone may have at once**: `ORDERS_PER_PHONE` (5) counts only that phone's orders in the store that
  are neither cancelled nor handed over (picked up, delivered or posted). Delivered ones are history.
- **Store, `seq`**: still `MAX(seq) + 1`, never reused, and no ceiling; `ORDERS_MAX` applies to group buys only.
- **Store, 每人限购 (`items.per_buyer`)**: counted per Vancouver day (`vancouverDay`, as the tool's other daily
  counts): what this phone ordered of that good today, cancelled ones aside. Say so where the buyer reads the limit
  ("每人每天最多 N / N per person a day"), both languages. Steve may change the period later; keep it in one place.
- **Unchanged everywhere**: stock, a coupon once per phone, stamp cards, invite rewards, deals, slots, the demo-shop
  refusal, and every group buy rule (5 a phone, 500 an offer, per-buyer for the whole group buy).
- The check before writing (`before`, `takeOrder`) and the conditional `INSERT` must agree, so two phones racing for
  the last one, or one phone sending twice, still make exactly one order; changing an order (`except`) keeps working.

## Tests

- `api.test.ts`: a store, one phone: five orders delivered, the sixth goes through; five standing (new or
  confirmed) and the sixth is refused `many`; a store at `seq` 500 takes the 501st; a group buy still refuses its
  sixth from one phone and its 501st. Per-buyer: 2 a day, two today then a third refused, the next Vancouver day
  allowed (mock `Date.now`). Races: two orders for the last unit at once, one succeeds; the same coupon twice from one
  phone at once, one succeeds.
- `engine.test.ts`: the rule functions for store and group buy side by side.

Other cards (T28–T31) run beside this one and add tests to the same files: put yours in `describe` blocks of their own
at the end of each file, with their own small helpers if needed, and touch no one else's.

## Done when

The command above passes in full, the tests above are in, nothing outside the files above changed, and the PR says
which messages buyers now see for the store's limits (both languages).
