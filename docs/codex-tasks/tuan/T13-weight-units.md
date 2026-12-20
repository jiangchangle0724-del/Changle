# T13: 按重量卖: grams, kilograms, pounds and ounces, not only pounds

**Files:** `tools/tuan/src/engine/types.ts`, `tools/tuan/src/engine/offer.ts`, `tools/tuan/src/engine/chain.ts`,
`tools/tuan/src/engine/notice.ts`, `tools/tuan/src/engine/push.ts`, `tools/tuan/src/engine/summary.ts`,
`tools/tuan/src/engine/report.ts`, `tools/tuan/src/engine/csv.ts`, `tools/tuan/src/client/ui/common.tsx`
(`qtyText` and the price words only), `tools/tuan/src/client/ui/Editor.tsx` (the item sheet only),
`tools/tuan/src/client/ui/MyOffer.tsx` (weighing only), `tools/tuan/src/client/ui/sheets.ts`,
`tools/tuan/src/client/ui/Report.tsx`, and wherever else the client writes "lb" or 磅 for an amount or a
price (`grep -rn '"lb"\|/lb\|磅' src`), `tools/tuan/src/client/i18n.ts` and `tools/tuan/src/client/i18n-my.ts`
(the keys below, next to the existing `lb` key in each), their tests (`tests/offer.test.ts`,
`tests/chain.test.ts`, `tests/notice.test.ts`, `tests/push.test.ts`, `tests/summary.test.ts`,
`tests/report.test.ts`, `tests/csv.test.ts` where they exist), `tests/e2e/editor.spec.ts` and
`tests/e2e/flow.spec.ts` (one new test each). No migration: `items.unit` is text already. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then
`CI=1 npx playwright test --project=chromium tests/e2e/editor.spec.ts tests/e2e/flow.spec.ts`.

Why (Steve, 2026-12-13, with a screenshot of 怎么卖): "这应该还有按重量，里面有g，kg，lb，ounce". Today the
only weighed unit is the pound (`unit: "lb"`, `weighed(unit)` in `types.ts`).

## 1. The units (`types.ts`, `offer.ts`)

- `UNITS` becomes `["each", "box", "bag", "pack", "portion", "lb", "kg", "g", "oz"]`. `weighed(unit)` is
  true for `lb`, `kg`, `g` and `oz`. Every rule that holds for `lb` today (an estimate until weighed,
  the merchant types the weight, 多退少补, counts as one piece, no 多件优惠) holds for all four.
- The price is per **price unit**: 1 lb, 1 kg, **100 g**, 1 oz. Amounts stay whole thousandths of the
  price unit (as `README.md` says for the pound), so cents are still `price × qty / 1000` as now and
  nothing in `money.ts` changes. For `g`, 1000 is 100 g: 2500 is 250 g.
- `WEIGHED_STEPS` becomes a table by unit (thousandths of the price unit), the first named is the default:
  `lb` [500, 250, 1000] (½, ¼, 1 lb); `kg` [500, 100, 250, 1000]; `g` [1000, 500, 2500, 5000]
  (100, 50, 250, 500 g); `oz` [1000, 500, 2000, 4000]. `readItem` takes a step only from its unit's
  list (so the `whole(step, 1, MILLI)` cap goes for weighed units), and `least` stays a whole number of
  steps as now. Items already saved with `lb` read exactly as before.
- One table in `types.ts` says, for each weighed unit, its symbol (`lb`, `kg`, `g`, `oz`, the same in
  both languages) and how an amount reads: `lb`, `kg`, `oz` as `qty / 1000` with up to three decimals
  ("1.5 kg"); `g` as whole grams, `qty / 10` ("250 g"). And how typed weight becomes an amount: `lb`,
  `kg`, `oz` `Math.round(x × 1000)`; `g` `Math.round(grams × 10)`. Engine and client both use it.

## 2. Writing amounts and prices

- An amount: the symbol after the number everywhere a weighed amount is written (orders, 接龙 text,
  notices, push, summaries, the report and its CSV, the sheets), as `qtyText` does for `lb` today.
  Where Chinese text writes the word today (`磅` in `chain.ts`, `notice.ts`, `push.ts`), use `磅`, `公斤`,
  `克`, `盎司`.
- A price: `$4.50/lb`, `/kg`, `/100 g`, `/oz` (Chinese text that writes `/磅` today: `/磅`, `/公斤`,
  `/100克`, `/盎司`).

## 3. The item sheet (`Editor.tsx`)

- In 怎么卖 the option `lb` (按磅卖（称重）) becomes `weight` 按重量卖（称重）. Picking it shows, under the
  select, a row of four radios (`fieldset.choices`, `label.choice`, as the sheet's other radios):
  磅 lb, 公斤 kg, 克 g, 盎司 oz; the pound is picked first. An item saved in any weighed unit opens on
  `weight` with its unit picked.
- The price's label names the price unit (`pricePer`), the step select lists that unit's steps as
  amounts ("50 g", "0.5 kg"), and 最少买几 says the unit (`editLeast`). Changing the unit puts the step
  back to the unit's default and clears `least`.

## 4. Weighing (`MyOffer.tsx`)

The weight box's placeholder is the line's symbol, `weighHint` names it, and what is typed is read with
the table (grams for `g`). Wrong input stays wrong as now.

## 5. The words, zh / en

`i18n-my.ts`, next to `lb`: `weight` 按重量卖（称重） / By weight (weighed); `weightUnit` 单位 / Unit;
`unitLb` 磅 lb / Pounds (lb); `unitKg` 公斤 kg / Kilograms (kg); `unitG` 克 g（按每 100 克定价） / Grams (g,
priced per 100 g); `unitOz` 盎司 oz / Ounces (oz); `pricePer` 价格（每{per}） / Price (per {per}), with
`per` 磅 / lb, 公斤 / kg, 100 克 / 100 g, 盎司 / oz; `editLeast` 最少买多少（{unit}） / Least per order
({unit}); `weighHint` 填秤上的重量（{unit}）。留空表示还没称。 / Enter what the scale says, in {unit}. Leave it
empty if it isn't weighed yet. Remove `lb` from `i18n-my.ts` if nothing uses it any more.
`i18n.ts`: next to `lb`, `kg` 公斤 / kg, `g` 克 / g, `oz` 盎司 / oz; `byWeight` 按重量称重，下单是预估，
称重后多退少补。 / Sold by weight. The order is an estimate; you pay what the scale says.; `weighNote`
按重量卖的商品称重后多退少补。 / Anything sold by weight is settled once it's weighed.; `payWait` 有按重量卖的商品：
等商家称重后告诉你实际金额再付。 / Something here is sold by weight: wait for the merchant to weigh it and tell you
the amount.

## 6. Tests

- `tests/offer.test.ts`: each unit's steps are taken and others refused (`g` with 1000, `oz` with
  4000 taken; `kg` with 2500 refused); `least` a whole number of steps; an old `lb` item reads as before.
- The engine tests that write amounts: one line each for `kg` ("1.5 kg"), `g` ("250 g", "/100 g") and
  `oz`, beside the `lb` ones.
- `tests/e2e/editor.spec.ts`: a new test: add an item 按重量卖 in 克 at $4.50 per 100 g, step 50 g, least
  100 g; it saves; reopened, 克 is picked and the step reads 50 g; `fits`.
- `tests/e2e/flow.spec.ts`: a new test: a buyer orders 250 g of it (the page says `$4.50/100 g` and
  `250 g`, about `$11.25`); the merchant weighs 263 (grams); the order says `263 g` and `$11.84`.

## Done when

The command passes, and the PR says what changed in two lines, pastes the test output, and has two
phone screenshots (390 wide): the item sheet with 克 picked, and the buyer's line of 250 g.
