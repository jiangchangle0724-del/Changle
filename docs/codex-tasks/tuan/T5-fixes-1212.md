# T5: seven fixes from the review of 卖出第一单, 开团三步 and 对上收款

**Files:** `tools/tuan/src/client/ui/Payments.tsx`, `tools/tuan/src/client/ui/Editor.tsx`,
`tools/tuan/src/client/ui/My.tsx`, `tools/tuan/src/server/store.ts`, `tools/tuan/src/server/worker.ts`,
`tools/tuan/src/client/i18n-my.ts` (only the keys named below), `tools/tuan/tests/api.test.ts`,
`tools/tuan/tests/e2e/merchant.spec.ts`, `tools/tuan/tests/e2e/editor.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then the browser tests you touched:
`CI=1 npx playwright test --project=chromium tests/e2e/editor.spec.ts tests/e2e/merchant.spec.ts`
(read `tools/tuan/README.md`, "Run it", for what they need).

Your own read-only review (2026-12-12, ChatGPT) found these; Claude checked each. Fix them as written
here, one commit each, and add the test named in each. Words a merchant reads are in Chinese and
English, in `i18n-my.ts`, next to the keys around them.

## 1. 收款对账: never mark an order paid whose amount changed since it was matched

`Payments.tsx`. Today the ticks are only order codes: after 对一对, a buyer can change their order
(say $45 to $65) and 标记已收款 still marks it paid.

- At 对一对, keep what each ticked order came to then (`code → due`).
- 标记已收款 first reads the orders again (`getMyPayments`). An order whose `due` or state changed since
  it was matched is left out (unticked, not sent), and its row says `reconChanged`: zh 「金额或状态变了，请重新对一对」,
  en "Its amount or state changed: match again". The toast after says how many were left out:
  `reconLeftOut`: zh 「{n} 单变了，没有标」, en "{n} changed and weren't marked".
- The same check runs when the page reads the orders again on its own (`load()` on return).
- Test (`merchant.spec.ts`, beside the 收款对账 test): match, change that order's lines through the API
  so it comes to more, tap 标记已收款: it isn't paid, its row and the toast say so.

## 2. 再开一团 never overwrites a draft still being written, and a reload keeps what was changed

`Editor.tsx`. Opening `/tuan/my/new/<shop>?from=<id>` loads that group buy and the autosave then
overwrites the shop's draft (`tuan.new.<slug>`); a reload loads `from` again over the changes.

- Once a `from` group buy is loaded, the address loses `?from=` (`history.replaceState`), so a reload
  restores the draft as it was kept.
- When the phone already kept a draft for that shop (`kept(slug)` not null) and `from` is set, load
  `from` as today but keep the old draft aside, and show above the steps: `editOtherDraft`: zh
  「你还有一个没写完的团「{title}」」, en "You have another one half-written, “{title}”", with a
  button `editOtherDraftBack`: zh 「换回那个」, en "Back to that one", which puts it back (and drops
  what came from `from`). `{title}`: its title, or `wizNoTitle` when it has none.
- Test (`editor.spec.ts`): write a draft for a shop (a title and a good), open 再开一团 on another of
  its group buys, change its title, reload: the change is there; tap 换回那个: the first draft is back.

## 3. Nothing can change while a new group buy is being put up

`Editor.tsx`. While `busy` (the save under way), the step bar, 上一步, the phone's back button handler
(`onBack`) and every field and sheet button do nothing: give the steps' part of the page the `inert`
attribute while busy, disable the step bar's buttons and 上一步, and have `onBack` ignore a step back
while busy. After a refused save everything works again.

- Test (`editor.spec.ts`): delay the save's request (`page.route` on the POST that starts a group buy,
  then continue it), tap 开始接单, try 商品 in the step bar and typing in a field: neither happens;
  then the page goes to the new group buy.

## 4. A shop's first order is kept in the same step as the order itself

`store.ts`, `worker.ts`. `markFirstOrder` runs after the order is in, so two first orders at once
can both find two orders and the shop's first is never kept.

- Put the update into `insertOrder`'s own `db.batch`, right after the `INSERT INTO orders`, with the
  same conditions as `markFirstOrder` today (`first_order_at IS NULL` and the shop has exactly one
  order). `insertOrder` returns whether this order was the shop's first as well as whether it went
  in; `tellMerchants` takes it instead of calling `markFirstOrder` (remove `markFirstOrder` if
  nothing else uses it).
- Keep every other behavior: a shop that sold before this was kept stays null; the first order's
  push and home cheer as today.
- Test (`api.test.ts`, describe 卖出第一单): two orders for a new shop placed together
  (`Promise.all`): the shop's `firstAt` is set, and exactly one merchant push says 卖出第一单啦.

## 5. A shop let in while its home is open still waits for its first order

`My.tsx`. The cheer's effect in `ShopPanel` runs only when `shop.firstAt` changes, so a shop that was
pending when the page opened (and is let in while it stays open) never gets noted as waiting.

- Its dependencies: `shop.firstAt`, `shop.status`, `shop.role`, `shop.slug` and `owner`.

## 6. Every part of a new group buy that was written is kept on the phone

`Editor.tsx`. `written()` counts only the name, the note, goods, pickup points and delivery, so a
draft with only an opening time, 预约时间, deals or who's in changed isn't kept, nor restored.

- `written()` also counts: an opening time (`opens`), `slotsOn`, any deal, and `roster` other than
  `"names"`. (Not the closing time: its default moves with the day.)
- Test (`editor.spec.ts`): on a new one, go to the last step, open 更多设置, choose a roster, reload:
  it's kept.

## 7. A cleared or changed paste doesn't ring

`Payments.tsx`. The till's ring is set for after the ticks; changing the pasted text or 重新来 clears
the matches but not the ring.

- One `resetMatches()` that clears the ring's timer, `found`, `chosen`, `marked` and `popped`;
  changing the text and 重新来 call it.

## Done when

- The command passes; the PR pastes the output and lists the seven fixes with their tests.
- No other behavior changes; nothing a buyer sees changes.
