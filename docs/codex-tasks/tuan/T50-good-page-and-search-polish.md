# T50: 商品页先看见价钱，「时间问店家」不再到处出现，搜「饺子」找得到水饺

**Files:** in `tools/tuan/src/client/ui/`: `GoodPage.tsx`, `Shop.tsx`, `Home.tsx`, `Ways.tsx`; `tools/tuan/src/server/store.ts`
(`findGoods` and whatever builds its words; nothing else there); the matching rules in `tools/tuan/src/client/styles.css` only
if a move needs one; tests in `tools/tuan/tests/engine.test.ts` or `tools/tuan/tests/api.test.ts` (a new describe in the
middle of the file, not at its end) and a new `tools/tuan/tests/e2e/polish.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why (Claude's review of the live site at 390×844, 2026-12-14, after T42):

1. **The good page hides its price.** Between the picture and the good's name the page now shows T42's three pickup
   chips and a line 「时间问店家 / Ask the shop for times」. On a 390×844 phone that pushes the price line
   (`.detail-price`) under the floating 加入 dock, so the first screen shows a name and no price. The chips filter
   lists; a good's page isn't a list.
2. **「时间问店家」 everywhere.** `TimedGood` (Ways.tsx) adds that line under every tile whose group buy has no pickup
   times, even when the buyer filtered nothing: every tile of a 随时下单 shop says it. It's noise unless the buyer asked
   for a day, an area or a way.
3. **The shop page's chips sit between the shop's name and its words**, so the shop's own introduction drops a row. They
   filter the shop's goods, so they belong with the goods.
4. **Searching 「饺子」 finds no goods** on the live site although 阿婆私房菜 sells 「手工猪肉白菜水饺」: Chinese names
   drop the noun suffix 子/儿 (饺子 → 水饺, 包子 → 鲜肉包, 粽子 → 肉粽).

## What to build

- Good page: no `PickupLine` and no pickup hint at the top of `.detail-info`. When a pickup filter is active (the
  buyer chose a day, an area or a way on another page), one quiet line under the price says whether this good matches
  it (`pickupText(match)` or `noPickupMatch`), as now, and nothing at all when no filter is active. Check at 390×844 and
  320×568, in both languages, that the name and the price line are above the dock on the first screen of a good with
  a picture (the demo shop's 手工猪肉白菜水饺 is a good example).
- Tiles (`TimedGood`): the time line only when the tile has a real slot (day and time) or a filter is active; with no
  slot and no filter, no line. The 24-hour deadline line stays as it is.
- Shop page: the `PickupLine` moves from the shop's head to the top of its goods section, just above the in-shop search
  (or above the shelves when there's no search). Nothing else in the head moves.
- Search: for a query that is Chinese and ends in 子 or 儿 after trimming (at least two characters), also match goods
  and shops on the query without that last character (「饺子」 also finds 「水饺」, 「包子」 finds 「鲜肉包」). Exact matches
  rank first. English and mixed queries don't change. Keep `findGoods`'s limits and the D1 parameter limit in mind.

## Tests

- Engine or API test: 「饺子」 finds a good named 「手工猪肉白菜水饺」 and ranks a good named 「韭菜饺子」 above it;
  「包子」 finds 「鲜肉包」; 「子」 alone and 「dumplings」 behave as before.
- `polish.spec.ts` (made-up shop and goods, both languages): a good's page shows its price above the dock on a 390×844
  phone and has no pickup chips; a standing shop's tiles have no time line with no filter, and one after choosing a day;
  the shop page's chips sit inside its goods section.

## Done when

The command above passes in full, the tests above are in, and nothing outside the files above changed.
