# T59: 买家的订单页和「我的」（升级评审买家 07、04、05、06、14）

**Read first:** `docs/audit/tuan-upgrade-buyer-2026-12-20.md`, section 1, items **07, 04, 05, 06, 14** (each gives the
screen, its words in Chinese and English, its motion tokens and its tests), and section 2, path C.
**Files:** `tools/tuan/src/client/ui/Order.tsx`, `Here.tsx`, `Me.tsx`, `Stamps.tsx`, `Reviews.tsx`,
`src/client/kept.ts`, `src/client/i18n.ts`, the matching rules in `src/client/styles.css`, and tests. If 05's
"valid for N days" needs the shop's setting, read it where the order page already gets the shop (add to `src/api.ts`
and the server's order projection only what's missing).
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: Steve (owner, 2026-12-19) wants 温村好物 upgraded in every way. A buyer at the pickup point has to scroll past the
order number, payment and contact to show the code; after pickup the review is a screen and a half down.

## What to build

1. **07** The top of an order still to be picked up: where it is now (等商家确认 / 已确认，等到货 / 可以取货了, the same words
   as on 我的), what's due, the place and the booked time together, then the pickup code, white and full size, with
   取货时出示 and the readable order code. 我到了 sits right by the code when it can be used. Payment details and
   contact come after. Cancelled, picked up, delivery and mail orders have no code (as now).
2. **04** An unpaid order whose shop takes cash or transfers: 商家已确认，按店家说明付款, the shop's own words and the
   amount first; 如果转账，请备注订单号 with 复制订单号. Never read the shop's free text to decide what's paid.
3. **05** The invite reward wraps instead of running off the screen (today the English shop page is 403 px wide at
   390), and it says 邀请朋友逛这家店 on a shop that sells any time, 邀请朋友参团 on a group buy. Show how long a coupon
   lasts only when the shop's coupon has a set validity.
4. **06** On 我的 with no order in progress and something kept: 收藏的商品 · N first, then the rest (the install tip after
   the list). With an order in progress, the orders stay first.
5. **14** A picked-up order puts 这一单怎么样？ with five stars and 发表评价 under 已交付; once reviewed, 谢谢你的评价 in the
   same place, with 再来一单 and the invite after. 这一单有问题？ stays visible. Take out the guessed reason under
   things that can't be changed. Rewards never depend on the stars or on reviewing.

## Tests

A failing test first for each item, in a new `tests/e2e/order-upgrade.spec.ts` (unit tests where code picks the
words). In Chromium and WebKit, Chinese and English, at 320 and 390: the code is on the first screen at 390 and one tap
away at 320; no page here scrolls sideways (the document is exactly as wide as the screen). Made-up data only.

Every item follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion: no
movement, only fades) and every new word exists in Chinese and English in the i18n files, never written in a component.
Keep what's there today reachable: move things, don't drop them, unless the item says to.

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. The PR says, by
number, how each item was done, the result of each command, and which old tests changed and why.
