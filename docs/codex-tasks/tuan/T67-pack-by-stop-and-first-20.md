# T67: 一站一张装袋单、先画 20 单（升级评审商家 10、11）

**Read first:** `docs/audit/tuan-upgrade-merchant-2026-12-20.md`, section 1, items **10, 11**, the Saturday walk in
section 4, and section 6 (订单页面 and 时间花在哪), with their screenshots in `docs/audit/tuan-upgrade-merchant-2026-12-20/`.
**Files:** `tools/tuan/src/client/ui/MyOffer.tsx` (only the 分拣单 tab and the orders list: leave `Weigh`, `PickSheet`
and the share sheet alone, other cards own them), `src/client/ui/sheets.ts`, `src/engine/summary.ts`,
`src/client/kept.ts`, `src/client/i18n-my.ts`, the matching rules in `src/client/styles.css`, and tests. No migration.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`, and the new spec with
`--project=webkit`.

## What to build

1. **10** 分拣单 becomes one bagging list per stop. At the top, a button per stop with its order count: 松果站 32,
   白桦站 32, 送货 16 (one select on a 320 px screen). Under it, the stop's totals, fixed: 24 盒 · 5 袋. Then each order
   of that stop, big: #65, 饺子 ×1, 葱油饼 ×1, its note, and 装好了 (a 44 px tap that ticks and unticks). At the bottom:
   本机装好 1/16 and 下一袋 (moves focus to the next bag not packed). Under the title: 只记在这台设备.
   - Ticks live only on this phone (`kept.ts`), under the signed-in account, the group buy, the order code and the
     order's version: an order whose goods change loses its tick and says 要重新核对. Nothing kept but those keys and
     the tick: no names, phones or addresses. Ticks clear when the account signs out or switches shop, and 7 days
     after the group buy closes. If the phone won't save, say 仅本次有效 and keep the ticks for this visit.
   - Ticking never changes paid, handed over or stock, and needs no server call.
   - 复制 copies the chosen stop only. Addresses appear only in a delivery stop; a pickup stop shows what it shows
     today minus the address.
   - Motion: the tick and the count fade in with `--dur-enter` and `--ease-out`; a packed row stays where it is,
     dimmed, with its ✓; nothing scrolls by itself.
2. **11** The orders list draws 20 cards first, while filters, counts, search, totals, slot groups and select-all
   still work on every order. The list starts with 显示 1–20，共 500 单 and ends with 再看 20 单, which adds the next 20
   as one block fading in (`--dur-enter`, `--ease-out`), never card by card.
   - Searching #500 or a last four shows that order even when it's past the drawn part. A scan (`?pick=`) or a
     support link (`?issue=`) opens its order whatever is drawn.
   - Select all says 选中符合条件的 500 单 and chooses every match, drawn or not; batches of 200 and retrying only
     the failed keep working.
   - Changing a filter shows its first 20, updates its count at once and keeps focus on the filter button. Opening
     bulk redraws only the drawn part. Going back to the page keeps how many were drawn and where it was scrolled.
   - A new order arriving live updates the counts and appears in place only if it falls within the drawn part.
   - Targets, measured as in section 6 on the 500-order setup (median of 3): 全部 and 批量处理 each under 200 ms
     from tap to the frame after, first screen usable under 2.8 s. Also report when all the data has arrived, so the
     gain isn't only a moved finish line. Put the raw numbers in the PR.

## Tests

A failing test first for each item, in a new `tests/e2e/pack-and-pages.spec.ts` and a new unit test file for the
stop totals in `summary.ts`. 10 with the Saturday 80 orders (three stops of 32, 32 and 16; the table's totals), two
goods with the same name and different options, unticking, a quantity change clearing the tick, reopening offline
with the ticks kept, switching shop and signing out clearing them, a copy of one stop with no other stop in it. 11
with 0, 80 and 501 orders: first 20, 再看 20 单, search #500, a slot and a place filter, 我到了 first, select all
across parts, batches of 200, a live new order, cancelling on the last part, the copy or export holding every order,
screen reader names, and back keeping the drawn count and scroll. Both engines, both languages, 320 and 390. Made-up
data only.

Every item follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion: no
movement, only fades) and every new word exists in Chinese and English in `i18n-my.ts`, never written in a
component. Keep what's there today reachable: move things, don't drop them, unless the item says to.

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. Other cards are
changing `MyOffer.tsx` at the same time (T63 the weighing panel, T66 how `?new`, `?pick` and `?issue` links open): merge the newest main
before opening the PR. The PR says, by number, how each item was done, the result of each command, and which old tests
changed and why.
