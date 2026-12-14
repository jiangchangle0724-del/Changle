# T49: 照片跟着页面一起到: no blank frame, no fade for a picture this phone already has

**Files:** a new `tools/tuan/src/client/pictures.ts`, `tools/tuan/src/client/main.tsx` (the picture `load` listener, the
`MutationObserver` that marks pictures in, and the buyer `warm`), `tools/tuan/src/client/nav.ts` (the buyer hold before the
snapshot only), in `tools/tuan/src/client/ui/`: `GoodPage.tsx`, `Offer.tsx` (the cover and the item's look frame only),
`Shop.tsx` (cover and logo only), `Home.tsx` (only if a card needs a data attribute); the picture rules in
`tools/tuan/src/client/styles.css` (`img:not([data-in])`, `.look-frame`, the covers); tests in a new
`tools/tuan/tests/e2e/pictures.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: after T48 the pages slide in like an iPhone's, but a film of the live site (390×844, a phone connection) shows the
pictures still arrive late. A shop's cover is blank for about 300 ms after the slide although home showed the very same
picture (`photoUrl(cover, false)` on both); its logo shows the placeholder circle; a good's page shows a blur of the
small picture, then the large one pops in. The `img:not([data-in])` rule hides every new `<img>` until its `load` event,
so even a picture the phone already holds blinks and fades. Apple's apps never show an empty frame for a picture you
just saw.

## What to build

- `pictures.ts`: the set of picture addresses this document has shown (fed by the `load` listener in `main.tsx`, and
  by pictures found complete), `seen(url)`, and `preload(url)`: `new Image()`, `decoding = "async"`, its `decode()`,
  at most 6 at once, each address once. Buyer pages only.
- A picture already seen shows at once: the observer in `main.tsx` marks an inserted `<img>` in straight away when its
  address was seen, not only when `complete` is already true. Only a picture new to this document fades in.
- Small first: where a page shows a large picture (`photoUrl(id, false)`) and the small one of the same id
  (`photoUrl(id, true)`) was seen, the small one is drawn sharp underneath at the same box and fit, and the large one
  fades in over it once it has loaded. The good page and the item's look frame keep their blur of the picture behind;
  the frame is never empty. The same for a shop's cover and logo.
- Warm the pictures too, on pointer-down of a buyer link: a good tile, its large picture; a shop card, its cover and
  logo at the sizes the shop page uses; then, when the destination's read (already started by `warm`) answers, the
  pictures its first screen shows (a shop: cover, logo and the first 6 goods' small pictures; a good: its first large
  picture; a group buy: its cover and the first 6 items' small pictures).
- In `nav.ts`, a buyer push already holds the old picture until the new page's `h1` or placeholder is in, 180 ms at
  most. Within the same 180 ms, also wait for the new page's first picture (the cover, or the good's `.detail-media`
  picture) to be in. Never longer than 180 ms in all.
- The good picture's grow (T48's `good-pic`) lands on the small picture in the frame, so it never grows into a blur.
- Under reduced motion nothing here moves; pictures still never show an empty frame when the small one was seen.

## Tests

`pictures.spec.ts` (made-up shops, goods and pictures from the test fixtures, large pictures held back 600 ms with
`page.route`): a shop's cover seen on home shows on the shop page with no fade and no blank frame; a good tile's
small picture is drawn in the good page's frame before its large one, which then gets `data-in`; pointer-down on a good
tile asks for its large picture before the click; a picture not seen before still fades in; the merchant app preloads
nothing.

## Done when

The command above passes in full, the tests above are in, and nothing outside the files above changed.
