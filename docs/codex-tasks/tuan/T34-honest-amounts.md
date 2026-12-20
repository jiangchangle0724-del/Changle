# T34: 收款金额诚实: what the merchant checked is what gets marked, and weighed orders don't pretend

**Starts after T31 is merged** (same reconcile and payments code).

**Files:** `tools/tuan/src/client/ui/Payments.tsx`, `tools/tuan/src/client/api.ts` (the paid and reconcile calls only),
`tools/tuan/src/server/worker.ts` (bulk moves, marking paid and answering issues only), `tools/tuan/src/server/store.ts`
(marking paid, `answerIssue`, the report's sums only), `tools/tuan/src/engine/summary.ts`, `tools/tuan/src/engine/push.ts`
(payment reminders only), `tools/tuan/src/client/ui/MyOffer.tsx` and `tools/tuan/src/client/ui/Order.tsx` (the amount-changed and
weighing words only), the report screen, `tools/tuan/src/api.ts` (types), the words in `tools/tuan/src/client/i18n.ts` and
`i18n-my.ts`; tests in `tools/tuan/tests/api.test.ts`, `tools/tuan/tests/engine.test.ts`, `tools/tuan/tests/e2e/merchant.spec.ts`.
Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: R1 B5 and B6, and Codex's second round ("B6 must ship with B5"). Checked by Claude: `answerIssue`
(`server/store.ts`) changes an order's refund without changing its `rev`, and the bulk move in `server/worker.ts`
reads the order again and retries when it changed on the way, so the amount marked paid can differ from the one the
merchant looked at. And a weighed order marked paid at its estimate shows the weighed amount as received.

## What to build

- **B6, the amount checked is the amount marked**: each row the merchant marks paid (one by one, in bulk, or from
  对账) carries the `rev` and the amount due it showed. The write checks the order's status, `rev` and amount due in
  the same statement. A refund or a weighing changes `rev`. When anything changed, that row isn't marked: it comes back
  as 「金额变了，再核一下 / The amount changed, check again」 with the old and new amounts, and nothing retries it with
  the new amount by itself. When one payment covers several orders and one of them changed, none of them is marked.
- **B5, weighing is honest** (the small version; the money ledger comes later, when 10 shops reconcile):
  - An order waiting to be weighed gets no payment reminder and is never ticked as paid by 对账.
  - An order marked paid that is then weighed to a different amount shows 「金额已变，待核对 / Amount changed, to
    check」 on the merchant's order list and on 收款, until the merchant marks it again. Nothing guesses what was
    received.
  - The report calls its paid total 「已标收订单的应收 / Due on orders marked paid」 in both languages.

## Tests

`api.test.ts`: a refund between reading and marking makes the mark refused with both amounts; a weighing likewise;
two orders paid together, one changed: neither marked; the bulk move no longer retries a changed amount; a weighed order
gets no reminder. `engine.test.ts`: the report's sums for estimated, weighed and marked orders. `merchant.spec.ts`: the
amount-changed line appears after weighing a paid order and goes after marking it again.

## Done when

The command above passes in full, the tests above are in, nothing outside the files above changed, and the PR lists
every place a merchant now sees 「金额变了」 or 「金额已变，待核对」.
