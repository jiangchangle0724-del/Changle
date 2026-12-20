# T14: 店铺资料: an email beside WeChat and phone, ways to pay ticked, permits ticked and vouched for

**Files:** `tools/tuan/src/engine/pay.ts` (new), `tools/tuan/src/engine/permits.ts` (new), their tests
(`tests/pay.test.ts`, `tests/permits.test.ts`, new), `tools/tuan/src/engine/shop.ts`,
`tools/tuan/src/engine/look.ts` (`email`), `tools/tuan/src/engine/apply.ts`, `tools/tuan/src/engine/types.ts`
(`Shop`), `tools/tuan/src/engine/view.ts`, `tools/tuan/migrations/0047_shop_facts.sql` (new),
`tools/tuan/src/server/store.ts` and `tools/tuan/src/server/worker.ts` (reading and writing shops, the
apply and shop-save routes, `cardOf`), `tools/tuan/src/api.ts` (the shop's card, the order's shop, the
application), `tools/tuan/src/client/ui/ShopFacts.tsx` (new: the fields both forms share),
`tools/tuan/src/client/ui/ShopEdit.tsx`, `tools/tuan/src/client/ui/Apply.tsx`,
`tools/tuan/src/client/ui/Review.tsx`, `tools/tuan/src/client/ui/common.tsx` (three new parts for buyers),
`tools/tuan/src/client/ui/Shop.tsx`, `tools/tuan/src/client/ui/Offer.tsx`, `tools/tuan/src/client/ui/Order.tsx`
(their contact, pay and permit blocks only), `tools/tuan/src/client/styles.css` (only if the parts need a
class the sheet hasn't got; tokens only), `tools/tuan/src/client/i18n-my.ts` (keys after `shopPermitHint`),
`tools/tuan/src/client/i18n.ts` (keys after `copyPay`), `tools/tuan/tests/api.test.ts` (the shop-save and
apply tests), `tools/tuan/tests/e2e/merchant.spec.ts` (the shop edit and apply tests),
`tools/tuan/tests/e2e/flow.spec.ts` (one test), `tools/tuan/tests/e2e/a11y.spec.ts` (the scans already
there keep passing). This card may touch `migrations/`, `src/server/` and `src/api.ts` as named. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then
`CI=1 npx playwright test --project=chromium tests/e2e/merchant.spec.ts tests/e2e/flow.spec.ts tests/e2e/a11y.spec.ts`.

Why (Steve, 2026-12-13, with a screenshot of the shop's words): "联系方式我觉得可以去掉有点多余，因为上面已经有微信 ins
电话了，上面可以再加一个email。付款说明改成选择题 cash，etransfer 的邮箱，微信，支付宝，刷卡（后面可能接入stripe，可能显示要
手续费），许可那里也是选择题，列出一系列加拿大和BC省的证的选项，并且在下面可以填写许可号，并且商家在这一栏有个同意选项比如所填信息
真实无误，否则自己承担法律责任与本站无关等的免责条例".

## 1. Email (`look.ts`)

`ShopLook` gains `email` ("" when none): trimmed, lower case, at most 80, an address as `readEmail` in
`shop.ts` reads one, else the look is refused as a bad phone is. In `ShopEdit.tsx` it comes after 电话
(`lookEmail`, `type="email"`, `autocomplete="off"`), and on the shop's page it is one more button among
the reach buttons, `mailto:`.

## 2. Ways to pay (`pay.ts`)

```ts
export const PAY_WAYS = ["cash", "etransfer", "wechat", "alipay", "card"] as const;
export type PayWay = (typeof PAY_WAYS)[number];
export interface PayWays {
  ways: PayWay[];   // each once, in PAY_WAYS order
  email: string;    // e-Transfer's email, lower case; "" unless etransfer is one of the ways
  cardFee: number;  // 刷卡 adds this, in hundredths of a percent (300 is 3%), 0 to 1000; 0 unless card
}
export const NO_PAY: PayWays;
export function readPayWays(input: unknown): PayWays | "bad" | "payemail"; // etransfer without a good email: "payemail"
```

Kept as JSON in `shops.pays` (`TEXT NOT NULL DEFAULT ''`, "" is `NO_PAY`). The old `pay` words stay: they
are now the note under the ways (付款备注), shown as before when there are no ways.

## 3. Permits (`permits.ts`)

```ts
export const PERMITS = ["health", "market", "foodsafe", "sfc", "farmgate", "smalllot", "bees", "organic", "business", "cosmetic", "other"] as const;
export const PERMIT_GROUPS = { food: ["health", "market", "foodsafe", "sfc"], farm: ["farmgate", "smalllot", "bees", "organic"], other: ["business", "cosmetic", "other"] };
export interface Permits { kinds: Permit[]; at: number } // at: when the shop's people last vouched for them (ms); 0 never
export function readPermitKinds(input: unknown): Permit[] | null;
```

Kept as JSON in `shops.permits` (`TEXT NOT NULL DEFAULT ''`). The old `permit` line (200) is now the
permit numbers. When the kinds or the numbers sent differ from what is kept, the request must carry
`vouch: true` or it is refused with `vouch` (400); then `at` becomes now. Unchanged, `at` stays. Nothing
ticked and no numbers needs no vouch. Selling without a permit is still not blocked (Steve, 2026-12-12).

## 4. The forms (`ShopFacts.tsx`, `ShopEdit.tsx`, `Apply.tsx`)

`ShopFacts.tsx` holds what both forms show:
- `PayFields`: the five ways as tick rows (`label.choice.choice-tick`, as 每日小结邮件). Ticking
  e-Transfer shows its email field right under it; ticking 刷卡 shows the fee field (`inputMode="decimal"`,
  "3" or "3.5", empty is 0). Then 付款备注 (the old `pay`, `rows={2}`).
- `PermitFields`: the eleven kinds as toggle chips (`button.tab` with `aria-pressed`, wrapping, as the
  tags in `Customers.tsx`), under three small headings (food, farm, other); then 许可号; then the vouch
  tick row, required as §3 says, unticked again when a kind or the number changes.

`ShopEdit.tsx`: email as §1; 联系方式 only shows while the shop still has old words in it (label
`ownerContactOld`, hint `ownerContactOldHint`); `PayFields` in place of 付款说明; `PermitFields` in place of
许可. `Apply.tsx`, step 3: 微信号, 电话, 邮箱 (into the shop's look, as `ShopEdit` keeps them) in place of
联系方式, then `PayFields`, then 介绍; step 4: `PermitFields` in place of 许可号 (the 我确认 declaration stays).
The apply request carries `reach: { wechat, phone, email }`, `pays`, `permits` and `vouch`; `contact` is
still read when an old page sends it.

## 5. What buyers see (`common.tsx`, `Shop.tsx`, `Offer.tsx`, `Order.tsx`, `Review.tsx`)

Three parts in `common.tsx`, used where `contact`, `pay` and `permit` are shown today:
- `Reach`: the WeChat (copy), phone (call), email (write) and Instagram (open) buttons the shop's page has
  today, and the old contact words below them if the shop still has some. The order's view of the shop
  (`view.ts`) gains the look's four reach fields for this.
- `PayHow`: the ways as chips in one row; e-Transfer's email with a copy button (`copyEtransfer`); 刷卡
  with its fee when there is one (`payCardFee`); the note under them.
- `PermitsLine`: the kinds' names joined, the numbers, and `permitsNote` in a hint.
On the order page, `PayHow` is where 怎么付款 is now.

## 6. The words

`i18n-my.ts`, after `shopPermitHint`: `lookEmail` 邮箱 / Email; `ownerContactOld` 其他联系方式（买家看得到） /
Other contact details (buyers see them); `ownerContactOldHint` 以后写在上面的微信、电话、邮箱里。这里清空就不再显示。 /
Use WeChat, phone and email above from now on. Clear this and it's gone.; `shopPayWays` 收款方式（买家看得到） /
How you take payment (buyers see it); `shopPayEmail` e-Transfer 收款邮箱 / e-Transfer email; `shopPayCardFee`
刷卡手续费（%，选填） / Card fee (%, optional); `shopPayCardFeeHint` 刷卡要加钱就填上，买家下单前就知道。 / If paying by
card costs more, say how much so buyers know before they order.; `shopPayNote` 付款备注（选填） / Payment note
(optional); `shopPayNoteHint` 比如：取货时付；下单后 24 小时内转账。 / e.g. pay at pickup; send it within a day of
ordering.; `shopErrPayEmail` 选了 e-Transfer，要填收款邮箱。 / With e-Transfer, add the email to send it to.;
`shopPermits` 许可和证书（选填，买家看得到） / Permits and certificates (optional, buyers see them); `shopPermitsHint`
有哪些点哪些，没有可以不点。 / Tap the ones you hold; none is fine.; `permitGroupFood` 食品 / Food; `permitGroupFarm`
农场 / Farm; `permitGroupOther` 其他 / Other; `shopPermitNumbers` 许可号（选填） / Permit numbers (optional);
`shopPermitNumbersHint` 有几个写几个，比如：卫生局 12345；FOODSAFE 67890。 / List each, e.g. Health 12345; FOODSAFE
67890.; `shopVouch` 我确认以上许可信息真实有效。如有不实，由我自己承担全部法律责任，与温村好物和 changle.ca 无关。 / I confirm the
permit details above are true and current. If anything is untrue, I alone am legally responsible, not Van Finds or
changle.ca.; `shopErrVouch` 填了许可，要勾上声明才能保存。 / To save permits, tick the statement.

`i18n.ts`, after `copyPay` (buyers and merchants both read these): `payCash` 现金 / Cash; `payEtransfer`
e-Transfer / e-Transfer; `payWechat` 微信支付 / WeChat Pay; `payAlipay` 支付宝 / Alipay; `payCard` 刷卡 / Card;
`payCardFee` 刷卡另收 {fee}% / Card adds {fee}%; `copyEtransfer` 复制收款邮箱 / Copy the e-Transfer email;
`writeEmail` 发邮件 / Email; `permitsNote` 店家自己填写，温村好物没有核实。 / As the shop states them; Van Finds hasn't
checked them.; and the kinds: `permitHealth` 卫生局营业许可 / Health operating permit; `permitMarket` 市集或活动食品许可 /
Market or event food permit; `permitFoodsafe` FOODSAFE 食品安全证书 / FOODSAFE certificate; `permitSfc` 联邦 SFC 食品许可
（CFIA） / Safe Food for Canadians licence (CFIA); `permitFarmgate` 农场屠宰许可（Farmgate / Farmgate Plus） / Farmgate or
Farmgate Plus licence; `permitSmalllot` 鸡蛋或鸡肉小批量许可（BC Egg / BC Chicken） / BC Egg or BC Chicken small lot
permit; `permitBees` 养蜂登记（BC） / BC beekeeper registration; `permitOrganic` 有机认证 / Certified organic;
`permitBusiness` 市政府营业执照 / City business licence; `permitCosmetic` 化妆品通报（加拿大卫生部） / Health Canada
cosmetic notification; `permitOther` 其他 / Other.

## 7. Tests

- `tests/pay.test.ts`, `tests/permits.test.ts`: each way and kind once and in order, unknown ones
  refused, e-Transfer without an email is `payemail`, the fee only with 刷卡 and within 0 to 1000.
- `tests/api.test.ts`: saving ways with e-Transfer and no email answers `payemail`; a permit kind without
  `vouch` answers `vouch`, with it `at` is set, saved again unchanged `at` stays and no vouch is needed;
  the buyer's shop card and the order's shop carry ways, permits and reach; an application with all three
  lands on the pending shop.
- `tests/e2e/merchant.spec.ts`: in the shop's words, tick 现金 and e-Transfer (its email), 刷卡 with 3;
  tap 卫生局营业许可 and FOODSAFE, type a number, save without the statement (`shopErrVouch` shows), tick
  it, save; the shop's page shows the chips, the email's copy button, 刷卡另收 3%, the permits and
  `permitsNote`; `fits` on both. The apply test fills steps 3 and 4 the new way.
- `tests/e2e/flow.spec.ts`: a buyer's order page shows `PayHow` and copies the e-Transfer email.

## Done when

The command passes, and the PR says what changed in two lines, pastes the test output, and has three
phone screenshots (390 wide): the shop's words with both groups filled, the shop's page, and the order page.
