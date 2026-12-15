# T52: 商家订单页的 bug（QA 报告 O01–O06、V01、V02、R04、R05）

**Read first:** `docs/audit/tuan-qa-2026-12-15.md`, items **O01, O02, O03, O04, O05, O06, V01, V02, R04, R05** (each has its
steps, what was expected and what happened, with screenshots).
**Files:** the merchant's group-buy page and what only it uses (`tools/tuan/src/client/ui/MyOffer.tsx` and the
components it renders for orders, batch work, the 备货单/分拣单 sheets, weighing, pickup check and order timeline), the
server functions behind them in `tools/tuan/src/server/store.ts` and `worker.ts` (the order summary, the batch moves,
the order search), `tools/tuan/src/engine/` only where the summary or weighing is computed, the matching rules in
`tools/tuan/src/client/styles.css`, and tests. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to fix (in this order)

1. **O01** Batch: after 确认 on a mixed selection, 已收款 on the same selection marks every order whose amount didn't
   change. The selection carries each order's latest revision and amount from the confirm answer (T34's checks stay).
2. **O02** 备货单, 分拣单, their copied text and `summary.items` count each line by what was ordered: an item whose
   variant or name changed after some orders were placed is counted once per ordered variant, under the words the
   buyer ordered.
3. **O03** A search that starts with `#` (or is just a number with `#`) matches the order number exactly, nothing else.
4. **O04** 复制寄出通知 only while the order is sent; it disappears (or says the right thing) after 寄出 is undone.
5. **O05** With some lines weighed and others not, the estimate adds weighed lines at their weight and the rest at
   their estimate, so the lines and the total agree.
6. **O06** When a pickup filter leaves no orders (the last one there was cancelled), the filter goes back to 全部地点
   and 全部 shows every order again; no reload needed.
7. **V01** A sheet opened from the pickup check (称重, 订单动态) comes on top, takes the input, and Back closes it first.
8. **V02** The paid and picked-up counts never overlap, at 500/500 and 0/500, on 320 and 390.
9. **R04** The grams field's message says what it accepts (its real range and one decimal), and its check matches it.
10. **R05** Tapping 去看看 on the new-order toast from 备货单 or 分拣单 switches to 订单 and scrolls to the new order.

## Tests

A failing test first for each item, in new describes placed in the middle of existing spec files or in a new
`tests/e2e/orders-qa.spec.ts`; API or engine tests where the fix is on the server. Made-up data only.

## Done when

The command above passes in full, each item has its test, and nothing outside the files above changed.
