# T12: 店员权限: what each helper may do, ticked one by one by the shop's people

**Files:** `tools/tuan/src/engine/helpers.ts`, `tools/tuan/tests/helpers.test.ts` (new if missing),
`tools/tuan/migrations/0046_rights.sql` (new), `tools/tuan/src/server/store.ts` (the 店员账号 part and
`memberRole`), `tools/tuan/src/server/worker.ts` (the checks named below and `moveHelper`),
`tools/tuan/src/api.ts` (`MyShop`, `MyOfferPage`, `MyShopPage`, `HelpersPage`, `Helper` only),
`tools/tuan/src/client/api.ts` (the helpers call), `tools/tuan/src/client/ui/ShopEdit.tsx` (the helpers
panel), `tools/tuan/src/client/ui/My.tsx`, `tools/tuan/src/client/ui/MyOffer.tsx`,
`tools/tuan/src/client/ui/Cheer.tsx` and any other `src/client/ui` file that checks `role` (only those
checks), `tools/tuan/src/client/i18n-my.ts` (the keys below, right after `helperHome`),
`tools/tuan/tests/api.test.ts` (the 店员账号 tests), `tools/tuan/tests/e2e/merchant.spec.ts` (the 店员 tests).
This card may touch `migrations/`, `src/server/` and `src/api.ts` as named. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then
`CI=1 npx playwright test --project=chromium tests/e2e/merchant.spec.ts tests/e2e/a11y.spec.ts`.

Why (Steve, 2026-12-13, with a screenshot of the 店员 panel): "作为店主可以在后台给每个不同员工一系列不同的权限，
可以一个一个勾选，比如经理就能有所有的权限，这些老板在后台都可以调整". Today a helper (`role = 'helper'`) can do
one fixed set of things (`HELPER_MOVES`); everyone else who runs the shop (`role = 'full'`) can do all.

## 1. The rights (`helpers.ts`)

```ts
export const RIGHTS = ["handle", "cancel", "goods", "page", "customers", "talk", "numbers", "people"] as const;
export type Right = (typeof RIGHTS)[number];
export const CLERK: readonly Right[] = ["handle"];   // 店员: what a helper may do today
export const MANAGER: readonly Right[] = RIGHTS;     // 经理: everything a helper can be given
/** Rights as sent: known ones, each once, in RIGHTS order; null when it isn't a list of rights. */
export function readRights(input: unknown): Right[] | null;
/** May an account with these rights make this move on an order? */
export function rightForMove(move: string): Right | null; // confirm, paid, picked, weigh, track: handle; cancel: cancel
```

- `handle`: confirm, mark paid and handed over, weigh, give a tracking number, the 订单批量操作 moves,
  收款对账 (`payments`). What a helper may do today.
- `cancel`: cancel an order, answer 订单有问题 (with a refund or not).
- `goods`: the shop's goods (`store`, `photos`), start a group buy, change one (`doc`), open, close, say
  the goods are in, 定时开团; see a group buy still being written.
- `page`: `GET` and `POST /my/shops/<slug>` (what the shop says, its look, listed, the daily email,
  集点卡, 邀请有礼, 公告).
- `customers`: 顾客名单 and its notes and tags, 商家发券.
- `talk`: reviews and 商品问答, to answer and hide.
- `numbers`: 销售报表.
- `people`: the helpers panel: add, take out, and set rights (but never the accounts that run the shop).

Everyone in a shop sees its orders, with the buyers' names, numbers and addresses, as helpers do today.
An account that runs the shop (`full`) and the site's owner have every right, always. A helper may have
none of them: then they only see orders.

## 2. Keeping them

- `0046_rights.sql`: `ALTER TABLE shop_members ADD COLUMN rights TEXT NOT NULL DEFAULT '["handle"]';`
  with a comment as the other migrations have. Every helper there is now keeps what they may do.
  `full` rows ignore it.
- `store.ts`: `memberRole` gives `{ role, rights }` (`full`: all of `RIGHTS`; a helper: its `rights`, read
  with `readRights`, `CLERK` when unreadable); `helpersOf` gives each helper's rights; a way to set them.

## 3. Holding each request to them (`worker.ts`)

Replace `runs(...)` and the `role === "helper"` checks with one `may(db, who, shopId, right)` (true for
`full` and the owner) on every route the list above names, and `rightForMove` for `POST
/my/orders/<code>` and the batch moves. A route not in the list keeps what it does today. A refused
request answers `forbidden` as now. `POST /my/shops/<slug>/helpers` takes `{ do: "add", email, rights? }`
(rights left out: `CLERK`), `{ do: "remove", email }` and `{ do: "rights", email, rights }`, with `people`;
an email that isn't one of its helpers answers `notfound`. `GET /my` gives each shop's `rights`, and the
group buy's page (`MyOfferPage`) gives the account's `rights`, beside `role`.

## 4. The pages

- Every place a page checks `role` today asks for the right instead (a small `can(rights, right)` in
  `My.tsx` or `common.tsx`): a tile, button or panel shows only with its right. A helper with `CLERK` (or
  nothing) sees exactly today's helper view.
- The helpers panel in `ShopEdit.tsx` (shown with `people`): adding one has two radios, 店员 and 经理,
  店员 picked first. Each helper's row says 店员, 经理 or 自定义 (from their rights) and has a 权限 button
  that opens a `Sheet`: two buttons on top, 店员 and 经理, that tick their set; the eight rights as tick
  rows (`label.choice.choice-tick`, as 每日小结邮件), each with its hint; 保存. Saved, the row updates and
  a toast says so. The sheet closes on the phone's back button (`useBackCloses`).

## 5. The words (`i18n-my.ts`), zh / en

`helperRights` 权限 / What they can do; `helperRightsHint` 每个人可以不一样，随时改，从他下一步操作开始生效。所有店员都能看到
订单和买家的联系方式。 / Each person can differ. Changes apply from their next step. Every helper sees orders and
the buyers' contact details.; `presetClerk` 店员 / Helper; `presetManager` 经理 / Manager; `presetCustom`
自定义 / Custom; `presetClerkHint` 处理订单 / Handles orders; `presetManagerHint` 全部权限 / Everything;
`rightsSave` 保存权限 / Save; `rightsSaved` 改好了 / Saved;
`rightHandle` 处理订单 / Handle orders, hint 确认、收款、交货、称重、填单号、对账 / Confirm, mark paid and handed over, weigh,
tracking numbers, match payments; `rightCancel` 取消和退款 / Cancel and refund, hint 取消订单，处理订单问题和退款 /
Cancel orders, answer problems and refund; `rightGoods` 商品和开团 / Goods and group buys, hint 加商品、改价格、开团、结团 /
Add goods, change prices, start and close group buys; `rightPage` 店铺设置 / Shop settings, hint 店铺资料、装修、集点卡、
公告 / What the shop says, its look, stamp card, notices; `rightCustomers` 顾客和发券 / Customers and coupons, hint
顾客名单、备注、给顾客发券 / The customer list, notes, sending coupons; `rightTalk` 评价和问答 / Reviews and questions,
hint 回复和隐藏 / Answer and hide; `rightNumbers` 销售报表 / Sales reports, hint 看收入和卖了什么 / Takings and what sold;
`rightPeople` 管理店员 / Manage helpers, hint 加店员、改权限 / Add helpers and set what they can do.

## 6. Tests

- `tests/helpers.test.ts`: `readRights` keeps known rights once in order and refuses what isn't a list
  of strings; `rightForMove`.
- `tests/api.test.ts`: a helper added with no rights given has `["handle"]`; set to `MANAGER`, it can
  change the shop's page and start a group buy; set back to `CLERK`, both answer `forbidden` while
  confirming an order still works; with `cancel` it can cancel; a helper with `people` can set another
  helper's rights; a helper without it gets `forbidden`; `GET /my` gives the rights.
- `tests/e2e/merchant.spec.ts`: the shop's people add a helper as 经理, open 权限, untick 商品和开团, save
  (the row says 自定义); the helper's home then shows the shop's page tiles but not 开团; `fits`.
  `tests/e2e/a11y.spec.ts` keeps passing with the sheet open in the helpers test if it has one.

## Done when

The command passes, and the PR lists every route with the right it now asks for, pastes the test
output, and has one phone screenshot (390 wide) of the 权限 sheet.
