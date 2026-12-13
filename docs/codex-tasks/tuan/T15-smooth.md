# T15: 丝滑: the merchant's pages move without a white screen, answers come back at once, and taps answer at once

**Files:** `tools/tuan/src/client/my.tsx`, `tools/tuan/src/client/main.tsx` (only the `/tuan/my` line),
`tools/tuan/src/client/nav.ts` (new: the in-page moves), `tools/tuan/src/client/kept.ts` (new: answers kept
for the tab), `tools/tuan/src/client/api.ts` (the merchant's GETs and the writes that change what they gave),
`tools/tuan/src/client/ui/common.tsx` (`Skeleton`, new; `Toast` unchanged), every merchant page in
`tools/tuan/src/client/ui/` that shows `t("loading")` today (`My.tsx`, `MyOffer.tsx`, `ShopEdit.tsx`,
`Customers.tsx`, `Report.tsx`, `Payments.tsx`, `Growth.tsx`, `Weekly.tsx`, `Editor.tsx`, `Apply.tsx`: their loading
and saved-message parts only), `tools/tuan/src/client/styles.css` (tokens only), `tools/tuan/tests/kept.test.ts`
(new), `tools/tuan/tests/e2e/merchant.spec.ts` and `tools/tuan/tests/e2e/a11y.spec.ts` (one new test each, and
any test this changes on purpose). Nothing in `src/server/`, `src/engine/`, `migrations/` or the buyer's pages.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why (Steve, 2026-12-13): "操作起来感觉不够丝滑，交互动画效果等还需要很大的提升". Filmed on a phone-sized page with the
CPU slowed 4x: going from 我的团 to 装修店铺, the old page fades, then a white page that says 正在打开 stays for
about 400ms before the new page pops in; after 保存, a line 存好了。 is put in above the button and the page jumps
down a line; a tick row changes with no motion at all. The buyer's pages already come up with their content
(the server sends it); the merchant's pages each load their script, then ask for their data, then draw.

The rules below come from Emil Kowalski's animation guidance (github.com/emilkowalski/skills: improve-animations,
gestures, mobile-native). Use the repo's tokens (`--dur-enter` 200ms, `--dur-exit` 150ms, `--dur-emphasis` 400ms,
`--ease-out`, `--ease-pop` in `src/client/tokens.css`); add `--dur-press: 120ms` there if it isn't one.

## 1. Moving between the merchant's pages without leaving the page (`nav.ts`, `my.tsx`, `main.tsx`)

- `my.tsx` exports `MyApp`, which keeps the address (`parts`, `query`) in state and renders `MyPage` keyed by the
  address, so each page mounts fresh as on a full load. `main.tsx` renders `MyApp` where it renders `MyPage`.
- `nav.ts`: one `click` listener on `document` (capture: false) takes a click on an `a[href]` whose URL is this
  origin and starts with `/tuan/my` (both the page it's on and where it goes), with no modifier key, no
  `target`, no `download`, and `event.defaultPrevented` false. It calls `preventDefault`, saves `scrollY` into
  the current `history.state` (`{ ...history.state, y }` with `replaceState`), `pushState`s the new address and
  tells `MyApp`. Links anywhere else (a buyer's page, the site) stay full loads.
- `popstate`: only when `location.pathname + location.search` differs from what `MyApp` shows (a sheet's or
  the editor's own history steps keep the address: they must not move the page). Then `MyApp` shows the
  address and puts the saved `y` back once the page has drawn.
- The swap runs in `document.startViewTransition` when it exists and motion isn't reduced, with
  `document.documentElement.dataset.flip` set to `push` (a click) or `pop` (back), as `Offer.tsx` does for
  checkout, so the existing `html[data-flip]` rules animate it; the attribute comes off when the transition's
  `finished` settles. A push scrolls to the top; the page's `useTitle` sets the title as now.
- Focus goes to the new page's `h1` (`tabIndex = -1`, no outline on that focus) so a screen reader hears it.

## 2. Answers kept for the tab (`kept.ts`, `api.ts`)

- `kept.ts`: `keep(key, value)`, `kept<T>(key): T | null` (memory first, then `sessionStorage` under
  `tuan.kept.` + key, at most 30 keys, oldest out, wrapped in try/catch: storage can throw), and `forget(prefix)`.
- In `api.ts`, the merchant's GETs (`/my`, `/my/shops/<slug>`, `/my/offers/<id>`, `/my/shops/<slug>/customers`,
  `/my/shops/<slug>/report?by=…`, `/my/shops/<slug>/payments`, `/owner/growth?by=…`) keep each answer by its
  path. A write that changes what one of them gave (saving a shop, an order's move, a helper, a coupon) calls
  `forget` for the paths it touches, so nothing shows old words after a change of one's own.
- A hook `useKept<T>(key, load)` in `common.tsx` (or `kept.ts`): its first value is `kept(key)` (so a page
  drawn again shows its last answer on the first frame), then it loads and replaces it without the page
  blinking or jumping (keep the scroll; no loading state when there was a kept answer). Each merchant page
  that loads its data on mount uses it.
- `pointerdown` on a link `nav.ts` would take starts that page's GET (when it has one) so its answer is
  often kept before the click lands.

## 3. While nothing is kept yet: a skeleton, late (`Skeleton`)

`Skeleton` replaces `<p class="loading">{t("loading")}</p>` on the merchant's pages: a title bar and three
card shapes in `--color-raised`, the page's own widths, `aria-busy="true"` with `t("loading")` for screen
readers only. It appears only after 150ms (a quick answer never flashes it), and breathes (opacity 0.6 to 1,
1.2s ease-in-out, alternate); with reduced motion it stays still.

## 4. Taps answer at once, nothing jumps

- 保存 and the like: the saved or failed words go into the page's `Toast` (as `Customers.tsx` uses it), not a
  line put in above the button; the button keeps its width while busy (its words stay, `aria-busy`, a small
  spinner beside them).
- Tick rows (`label.choice.choice-tick`) and toggle chips (`button.tab[aria-pressed]`): the tick scales in from
  0.6 with opacity (`--dur-enter`, `--ease-pop`), the row's border and background ease over 150ms.
- Press: every `.btn`, `.act`, `.tab`, `.choice`, `.how-chip` and tappable card scales to 0.97 on `:active`
  over `--dur-press` with `--ease-out` (keep the ones already there; add where missing; never `transition:
  all`). No `:hover` styles (there are none today; keep it so).
- Pictures on the merchant's pages fade in over `--dur-enter` once loaded, over their place's own grey; one
  already loaded when drawn shows at once.
- Everything moving honours `prefers-reduced-motion` (fade only, no scale or slide), as the sheet does.

## 5. Tests

- `tests/kept.test.ts` (with a fake `sessionStorage`): kept answers come back, the oldest of 31 goes, `forget`
  takes a prefix, a throwing storage doesn't break `kept`.
- `tests/e2e/merchant.spec.ts`, a new test: from 我的团 a click on the shop's 装修店铺 tile changes the address
  without a new document (`performance.getEntriesByType("navigation").length` stays 1, and a `window.marker`
  set before the click is still there), the page's `h1` shows; back goes to 我的团 with its scroll where it
  was; going to the shop again shows its name on the first frame (kept), and 保存 shows its toast while the
  button's box doesn't move (its `boundingBox` before and after).
- `tests/e2e/a11y.spec.ts`: the skeleton has no serious finding (hold the shop's GET with `page.route` to see it).
- The whole suite passes: tests that click a merchant link and wait for the new page keep working, since the
  address still changes.

## Done when

The command passes, and the PR says what changed in two lines, pastes the test output, and has a short phone
recording (390 wide, a GIF or a strip of frames) of 我的团 to 装修店铺 and back.
