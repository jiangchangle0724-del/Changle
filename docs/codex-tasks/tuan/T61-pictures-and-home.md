# T61: 图片加一档中等尺寸，首页更快（Claude 实测 + 升级评审买家 09、03）

**Read first:** `docs/audit/tuan-upgrade-buyer-2026-12-20.md`, section 1, items **09** and **03**, and section 6.
**Files:** `tools/tuan/src/client/ui/photos.ts`, `src/client/pictures.ts`, `src/client/api.ts` (the upload),
`src/server/photos.ts`, the picture routes and the owner's routes in `src/server/worker.ts`, `src/server/store.ts` (the
`photos` table), `src/api.ts`, a migration `migrations/0063_photo_medium.sql` (with its line in `MIGRATIONS` in
`src/server/schema.ts`), the components that show pictures as cards or tiles (`Home.tsx`, `Shop.tsx`, `Good.tsx`, the
group buy covers), the owner panel (`Owner.tsx`) for the backfill row, the i18n files, `styles.css`, and tests.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: a cold home page on a slow phone moves 1.3 MB on the live site; three shop and group buy covers below the first
screen are 150–425 KB each, because every card loads the 1,200 px copy. Claude measured this live (2026-12-20); the
review measured 62.6% of the home page's bytes in three pictures nobody sees yet.

## What to build

1. **A third copy.** The phone makes a medium copy with the two it makes now: at most **800 px** across, the whole
   picture (not a square), WebP where it can and JPEG where it can't, at most 140 KB. The upload sends all three; the
   server keeps it at `p/<id>/m` with its type and still takes two from an old page. Every picture that goes through
   `readyPhoto` gets it.
2. **Serving it.** `GET /tuan/img/<id>/m` gives the medium copy with the same headers and caching as now. When a
   picture has none yet, it answers with the large copy's bytes, **not** put in Cloudflare's cache and with
   `cache-control: public, max-age=300`, so the real copy takes over once it exists.
3. **Using it.** Cards and tiles (home's 好物, 小店 and 正在团购, a shop's cover and its goods, group buy covers and goods
   rows larger than the small square) show the medium copy; the good page's own photos and the full-screen viewer keep
   the large copy, and the small square stays where it is. Below the first screen, pictures load lazily; the first
   picture someone sees on a page gets `fetchpriority="high"`. Item 09's placeholders and fade-in as the report says.
4. **The pictures there already.** The `photos` table gets `medium INTEGER NOT NULL DEFAULT 0` (0063), set when a medium
   copy is kept. Owner only: `GET /tuan/api/owner/photos/medium` lists up to 50 ids still without one; `POST
   /tuan/api/owner/photos/<id>/medium` takes one (a picture by its first bytes, at most 140 KB, smaller than the large
   copy). The owner panel shows 中等尺寸图片 · 还差 N 张 with 补上: the owner's phone fetches each large copy, draws the
   medium one with the upload's own code, sends it, and shows 12/48 as it goes. Leaving stops it; it can run again.
5. **03** With something typed in the home search, the hero title and its words step aside (search box, area, kinds and
   清除 stay); clearing brings them back.

## Tests

A failing test first for each item: the upload and serving in the API tests (three copies kept, two still taken, the
fallback not cached and short-lived, the owner routes refuse anyone else); `tests/e2e/pictures.spec.ts` or a new spec:
on a cold home page no card picture below the first screen is requested before scrolling, cards ask for `/m`, the good
page asks for the large copy; the backfill row on made-up pictures; 03 in both languages. Made-up data only.

Every item follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion: no
movement, only fades) and every new word exists in Chinese and English in the i18n files, never written in a component.
Keep what's there today reachable: move things, don't drop them, unless the item says to.

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. The PR gives the home
page's bytes and LCP before and after on a production build (CPU 4×, slow 4G), says by number how each item was done,
the result of each command, and which old tests changed and why.
