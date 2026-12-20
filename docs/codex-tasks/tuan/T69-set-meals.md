# T69: 套餐（商家把几样东西配成一份卖）

Steve, 2026-12-20: 商家也可以提供套餐. Today a merchant can only fake it with a good whose 介绍 lists what's inside.
**Files:** `tools/tuan/src/engine/types.ts`, `src/engine/offer.ts` (reading and checking a good), a new
`src/engine/meal.ts`, `src/engine/summary.ts` (备货单 totals), `src/engine/csv.ts`, `src/engine/label.ts`,
`src/server/store.ts`, `src/server/schema.ts` (the migration's line in `MIGRATIONS`), a migration
`migrations/0066_set_meals.sql`, `src/api.ts`, `src/client/ui/Editor.tsx`, the buyer's `Good.tsx`, `GoodPage.tsx`,
`Offer.tsx` (cart and checkout lines), `Order.tsx`, the merchant's `MyOffer.tsx` (orders and 备货单), the i18n files,
`styles.css`, and tests.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to build

1. **The good.** Any good sold by whole things (not by weight) can be a 套餐: under 更多卖法 in the good's editor,
   「这是套餐」 opens up to 8 lines, each a name (at most 30 characters) and a whole amount 1–99 (肉包 × 4, 豆浆 × 1).
   「从店里的商品选」 fills a line's name from a good of the same offer (it copies the words; nothing stays linked, so
   copying a group buy to a new week needs nothing extra). A weighed good can't be one (`meal` error, said in both
   languages). Lines are kept as JSON in `items.meal` (migration 0066, `NOT NULL DEFAULT ''`); an empty list is a plain
   good. Price, 划线价, 限时特价, 多件优惠, 库存, 限购 and 规格 work as for any good; each 规格 has its own lines.
2. **省多少.** When every line was picked from goods with a whole-thing price, the editor offers 原价 as their sum (单买
   共 $15.00，填为划线价), never filled by itself. The buyer sees 省 $3.00 only from the 划线价 the merchant saved.
3. **What the buyer sees.** The good's tile has a 套餐 tag and one clamped line of what's in it (肉包×4 · 豆浆×1). The
   good page has 套餐内容 with each line and its amount, following the chosen 规格. The cart, checkout, the order page
   and the order's email show the lines under the good, small. The shop's own search finds a 套餐 by a line's name.
4. **Orders keep it.** `order_items.meal` (same migration) keeps the lines as they were when ordered, like the name and
   price; editing the 套餐 later doesn't change orders already placed.
5. **What the merchant sees.** Order lists and labels show the lines under the 套餐. The 备货单 gets 套餐拆开: each
   line's name with its total across standing orders (10 份早餐套餐 → 肉包 40、豆浆 10); where a plain good of this
   offer has exactly that name (trimmed, NFKC), one total: 肉包 共 52（单卖 12，套餐里 40）. The CSV gets a 套餐内容
   column.

## Tests

A failing test first for each item: `tests/meal.test.ts` (reading, limits, weighed refused, totals with and without a
same-named good, snapshot kept after an edit) and `tests/e2e/meal.spec.ts` (merchant makes one from two goods, buyer
sees the tag, the lines and 省, orders it, the order and the 备货单 show the lines; 320 px wide; both languages). Made-up
data only.

Every item follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion: no
movement, only fades) and every new word exists in Chinese and English in the i18n files (`i18n.ts` for buyers,
`i18n-my.ts` for merchants), never written in a component, with no curly quotes in English. A screen that changed on
purpose gets new reference screenshots (add the `update-screenshots` label and say which).

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. Open the PR and
don't merge it yourself, even when CI is green: Claude reviews and merges. The PR says, by number, how each item was
done, the result of each command, and which old tests changed and why.
