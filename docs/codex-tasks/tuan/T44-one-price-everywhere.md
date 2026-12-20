# T44: 从货架到群海报只报一种价, and a second phone can't undo a price change

**Files:** `tools/tuan/src/engine/sale.ts`, `tools/tuan/src/engine/chain.ts`, `tools/tuan/src/engine/edit.ts`, a new
`tools/tuan/src/engine/label.ts` for the shared price label, `tools/tuan/src/server/worker.ts` (share metadata, structured data,
the offer document routes only), `tools/tuan/src/server/store.ts` (saving the offer document only), `tools/tuan/src/client/ui/MyOffer.tsx`,
`tools/tuan/src/client/ui/ShopPoster.tsx`, `tools/tuan/src/client/ui/Weekly.tsx`, `tools/tuan/src/client/ui/Editor.tsx` (saving only),
`tools/tuan/src/api.ts` (types), a new migration added to `MIGRATIONS` in `tools/tuan/src/server/schema.ts` if the offer needs a
revision column, the words in `tools/tuan/src/client/i18n.ts` and `i18n-my.ts`; tests in `tools/tuan/tests/api.test.ts`,
`tools/tuan/tests/sale.test.ts`, `tools/tuan/tests/engine.test.ts`, `tools/tuan/tests/e2e/editor.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: [R1](../../audit/tuan-codex-review-2026-12-13/README.md) B3 and B26 (proposal 3). A store selling per 100 g at
$4, on sale for $3: the item page's share card says $4/lb, the structured data says $3 per `LBR`, the group buy
poster takes the old price per gram, and the weekly and the shop poster can show the quantity unit as the price unit.
And two phones editing one group buy: the second, saving an old form, puts back the price the first changed.

## What to build

- **One label**: `engine/label.ts` gives, for a good at a moment, its price, its price unit (each, box, per 100 g, per
  kg, per lb, per oz) and, on sale, the old price and when the sale ends, in both languages. The item and shop pages,
  share metadata, structured data (grams as `value=100, unitCode=GRM`; leave a unit out rather than guess), the order
  list's chain text, the shop poster, the group buy poster and the weekly all use it. Posters say the day they were
  made and when a sale ends. Orders keep the price they were made at.
- **A revision on the offer document**: `/api/my/offers/:id/doc` returns the document's revision; saving sends it
  back; a save from an older revision is refused with what changed since, and the editor shows it and lets the
  merchant apply only their own changes again (a title change from an old form doesn't put back an old price, and
  stock sold isn't overwritten by a draft).

## Tests

`sale.test.ts`/`engine.test.ts`: the label for g, kg, lb, oz and each, before, during and after a sale, in both
languages ("$3 / 100 克，500 克预估 $15" and its English as the golden sample). `api.test.ts`: share metadata and
structured data match the page; a save from an old revision is refused with the differences. `editor.spec.ts`: two
pages open, one changes the price, the other changes the title: the price stays.

## Done when

The command above passes in full, the tests above are in (in describe blocks of their own, placed before an existing
describe in the middle of each file, not at the end), and nothing outside the files above changed.
