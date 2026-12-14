# T36: 下单凭据: the total, the place and the time a buyer agreed to are what the order keeps

**Starts after T34 is merged** (both change how orders are written).

**Files:** `tools/tuan/src/client/ui/Offer.tsx` (checkout and changing an order only), `tools/tuan/src/api.ts` (the order
input and answer types), `tools/tuan/src/client/api.ts` (placing and changing an order only), `tools/tuan/src/engine/order.ts`,
`tools/tuan/src/engine/slots.ts`, `tools/tuan/src/server/worker.ts` (`placeOrder` and `changeOrder` only),
`tools/tuan/src/server/store.ts` (writing orders and the slot reminders only), a new migration added to `MIGRATIONS` in
`tools/tuan/src/server/schema.ts` if the order needs new columns, the words in `tools/tuan/src/client/i18n.ts`; tests in
`tools/tuan/tests/api.test.ts`, `tools/tuan/tests/engine.test.ts`, `tools/tuan/tests/e2e/flow.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: [R1](../../audit/tuan-codex-review-2026-12-13/README.md) B7 and B19, which Codex's second round asked to do
together ("共用履约约定快照"). B7: the checkout sends the goods but not the whole quote, so a 满减 taken away or a
delivery fee changed in between goes through silently (a $25 order became $36 in Codex's test). B19: an order keeps
only a pointer to its pickup place and slot, so a buyer changing only the note can lose or reshape a booked slot when
the shop changed its slot plan, and an old 「快到时间了」 flag can swallow the new reminder.

## What to build

- **The quote goes with the order**: placing and changing an order send what the buyer saw: each line's price, the
  deals and their amounts, the fee, the total, the place or delivery area, and the slot. The server prices it again;
  if anything differs (even with the same total, such as another pickup place), nothing is written and the answer
  carries the old and new lines. The checkout keeps everything the buyer typed and shows 「价钱或取货有变，请再看一眼
  / Something changed. Please look again」 with the differences, and one tap confirms the new quote.
- **The order keeps what was agreed**: the order stores the pickup place's name and address (or the delivery area),
  and the slot's start, end and words, as they were when it was placed. Changing only the note, the name or the
  quantities leaves them as they are, even if the shop changed its places or slot plan since. Only a buyer choosing
  another place or time checks it again (room in the slot, the place still offered) and resets the reminder.
- What the merchant's pages show for an order is its kept place and time.
- Existing orders: fill the kept place and time from what they point to now, once, in the migration. Nothing is
  deleted.

## Tests

`engine.test.ts`: the quote comparison, including the same total with another place. `api.test.ts`: a 满减 taken away
between quote and submit is refused with both quotes, and goes through once confirmed; a note-only change after the shop
moved its slots keeps the booked slot and its reminder; choosing another slot resets the reminder; a slot across
midnight in Vancouver (UTC-7 and UTC-8) with the phone in another time zone. `flow.spec.ts`: the buyer sees the
difference, confirms, and the order shows the new total.

## Done when

The command above passes in full, the tests above are in (in describe blocks of their own, placed before an existing
describe in the middle of each file, not at the end), and nothing outside the files above changed.
