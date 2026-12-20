# T70: 店铺介绍在第一屏（关于我们、相册、营业时间、联系和付款）

Steve, 2026-12-20, on 菲沙河谷小农场: 相册、营业时间、关于我们、联系付款都在最底下，翻完所有商品才看到. Moving the
whole sections up would push the goods below the first screen, so the first screen gets a summary and the rest is one
tap away (like Uber Eats' store info). The sections at the bottom stay, in the order the merchant chose (`look.parts`).
**Files:** `tools/tuan/src/client/ui/Shop.tsx`, `src/client/ui/common.tsx` (only if a shared sheet needs a small
option), `src/client/i18n.ts`, `src/client/styles.css`, and tests.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to build

1. **The row.** In `shop-head`, after the kind chip and permits and before the deal chips, one 店铺介绍 row, shown
   only when at least one of about, gallery, hours and contact has something and comes after `goods` in `look.parts`
   (a merchant who put them first already shows them; a shop without goods shows its parts as today). It holds what
   there is, in this order: the first line of 营业时间 with the clock icon (one line, clamped); the start of 关于我们
   (two lines, clamped); up to three of the gallery's pictures as small squares on the right, the last with +N when
   there are more; a chevron. It's one button (at least 48 px tall) with an accessible name like 店铺介绍：营业时间、
   关于我们、6 张照片.
2. **The sheet.** Tapping it opens a sheet titled 店铺介绍 with, in the merchant's `look.parts` order: 关于我们 (the
   whole text), 相册 (a grid; a picture opens the shop's existing photo viewer at that picture), 营业时间, 联系和付款
   (the same `Reach` and `PayHow` as the section, copy buttons included). It closes on the back button and swipe back
   like the other sheets (`useBackCloses`), and puts focus back on the row.
3. **The pictures.** A thumbnail in the row opens the photo viewer at that picture straight away, not the sheet.
   Thumbnails use the small picture (`photoUrl(photo, true)`), lazy and async, and take their space before they load
   (no layout shift).
4. **Language and length.** Long one-line hours, a single 80-character word in 关于我们 and 20 pictures stay inside
   320 px; both languages.

## Tests

A failing test first for each item in `tests/e2e/shop-intro.spec.ts`: the row shows what the shop has and nothing it
lacks; a shop with about first in `look.parts` has no row; the sheet's parts and order; back closes it; a thumbnail
opens the viewer at its picture; 320 px; no layout shift while thumbnails load. Made-up data only.

Every item follows `docs/DESIGN.md` (tokens only, 跟一单's bright colors, taps of 44 px or more, reduced motion: no
movement, only fades) and every new word exists in Chinese and English in `i18n.ts`, never written in a component,
with no curly quotes in English. The shop page's reference screenshots change on purpose: add the
`update-screenshots` label and say which.

## Done when

The command passes in full, each item has its test, and nothing outside the files above changed. Open the PR and
don't merge it yourself, even when CI is green: Claude reviews and merges. The PR says, by number, how each item was
done, the result of each command, and which old tests changed and why.
