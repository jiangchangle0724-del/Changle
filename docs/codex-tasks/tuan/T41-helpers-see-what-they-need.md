# T41: 店员只看需要的顾客资料: packing sees the number, handover the last four digits, delivery the address

**Files:** `tools/tuan/src/engine/helpers.ts`, `tools/tuan/src/server/worker.ts` (the merchant's order answers and exports only),
`tools/tuan/src/server/store.ts` (only if a query must change), `tools/tuan/src/api.ts` (types), `tools/tuan/src/client/ui/MyOffer.tsx`
and the merchant's order, packing and helper-rights screens (showing what is there, explaining the right), the words in
`tools/tuan/src/client/i18n-my.ts`; tests in `tools/tuan/tests/api.test.ts`, `tools/tuan/tests/helpers.test.ts`,
`tools/tuan/tests/e2e/merchant.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: Steve decided on 2026-12-13 (R1 decision 3, Claude's recommendation): a helper sees only the customer details the
job needs. Today `engine/helpers.ts` says "helpers always see orders and buyer contact details" (T12), so anyone helping
to pack sees every buyer's name, phone, WeChat and address.

## The rule

- The shop's own people (`full`) and helpers with the `customers` right see everything, as now.
- Other helpers see, on every order: its number (`#seq`), goods and quantities, pickup place or delivery area, slot,
  status and money due, the buyer's note, and the phone's **last four digits** (to check at handover). Not the name,
  full phone, WeChat or address.
- On a **delivery** order (not pickup, not mail) they also see the address and the full phone, so they can deliver and
  call. A mail order's address is for the people with `customers`.
- The server leaves the fields out of the answer and out of exports (CSV and the packing and sorting sheets); the page
  never receives what it doesn't show. Searching orders by name or full phone is for those who can see them; by number
  or last four digits for everyone.
- The helper-rights screen says what 「顾客资料 / Customer details」 now covers, in both languages, and the order screens
  for a helper read well with the fields missing (no empty labels).

## Tests

`helpers.test.ts`: what each kind of person sees on a pickup, delivery and mail order. `api.test.ts`: a helper with
`handle` only gets no names, full phones, WeChat or addresses from the order list, one order, the packing and sorting
sheets and the CSV, except a delivery order's address and phone; with `customers` they get everything; a full member
everything. `merchant.spec.ts`: a helper's order page shows #seq and the last four digits, no name, and the delivery
order's address.

## Done when

The command above passes in full, the tests above are in (in describe blocks of their own, placed before an existing
describe in the middle of each file, not at the end), and nothing outside the files above changed.
