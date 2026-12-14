# T40: 再来一单是加进去，不是换掉: the cart a buyer has stays, and what can't be had is said

**Files:** `tools/tuan/src/client/ui/Order.tsx` (再来一单 only), `tools/tuan/src/client/ui/Offer.tsx` (restoring a cart only),
`tools/tuan/src/client/api.ts` (the kept cart only), the words in `tools/tuan/src/client/i18n.ts`; tests in
`tools/tuan/tests/e2e/flow.spec.ts` and, for pure helpers, `tools/tuan/tests/kept.test.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: [R1](../../audit/tuan-codex-review-2026-12-13/README.md) B24. A buyer puts bread in a store's cart, then taps
再来一单 on an old order from the same store for jam: the bread can be replaced, and lines sold out or gone are cut
silently when the cart is restored.

## What to build

- 再来一单 opens a short preview first: each old line as 「可以加 / Can add」, 「变价了 / Price changed」 (old and new
  price) or 「没货了 / Not available」.
- The default is to add to what is in the cart (same good: quantities added, up to what's left and the per-buyer
  limit). Replacing the cart is a separate, explicit choice. Both can be undone once from the toast.
- After adding, quantities and prices are checked again against the store as it is now. Closing the preview leaves
  the cart exactly as it was.
- Tap targets and motion follow docs/DESIGN.md; both languages.

## Tests

`flow.spec.ts`: bread in the cart, 再来一单 for jam: both in the cart; a sold-out line shown and not added; a changed
price shown with both prices; replace chosen: only the old order's lines, and undo brings the bread back; preview
closed: cart unchanged. `kept.test.ts`: the merge rules (quantities, limits, left).

## Done when

The command above passes in full, the tests above are in (in describe blocks of their own, placed before an existing
describe in the middle of each file, not at the end), and nothing outside the files above changed.
