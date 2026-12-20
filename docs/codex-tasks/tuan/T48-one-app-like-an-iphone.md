# T48: 买家这边变成一个 App: every tap moves at once, and pages push and pop like an iPhone

**Files:** `tools/tuan/src/client/nav.ts`, `tools/tuan/src/client/main.tsx`, a new `tools/tuan/src/client/turn.ts` (pure,
no browser globals), `tools/tuan/src/client/api.ts` (the buyer pages' reads only: home, shop, offer, good, order, cart and
我的), and in `tools/tuan/src/client/ui/`: `Home.tsx`, `Shop.tsx`, `Offer.tsx`, `GoodPage.tsx`, `Good.tsx`, `Order.tsx`,
`Me.tsx`, `Tabs.tsx`, `common.tsx`, only where a page reads its address when the script starts, fetches its own answer,
moves to another buyer page with `location.*`, or keeps a timer or listener running; the page-motion section of
`tools/tuan/src/client/styles.css` ("from page to page", about line 5404, and the good picture rules after it); one line in
`docs/DESIGN.md` (below); tests in a new `tools/tuan/tests/turn.test.ts` and a new `tools/tuan/tests/e2e/nav.spec.ts`, and
existing e2e tests only where one relied on a full page load between two buyer pages (list each in the PR). Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: Steve (owner, 2026-12-13): switching between screens still feels like a web page; he wants Apple-style, silky
moves. Two causes, both in the code:

1. Every buyer page (`main.tsx`: `/tuan/`, `/tuan/cart`, `/tuan/me`, `/tuan/privacy`, `/tuan/t/<offer>`,
   `/tuan/t/<offer>/<good>`, `/tuan/o/<code>`, `/tuan/s/<shop>`) is a separate page load. A tap waits for the network,
   then the cross-document view transition fades, then the content pops in after its fetch. Most buyers open links in
   WeChat's browser, where some phones show no transition at all. The merchant pages already move inside one page
   (`nav.ts`): pointer-down warms the next answer, a push or pop view transition, scroll kept, focus on the title.
2. Whole pages move on `--ease-out` (`cubic-bezier(0.16, 1, 0.3, 1)`): a full-width push covers 23% of the screen in the
   first frame and 58% by 50 ms, so it reads as a jump and a crawl. iOS starts softer.

## What to build

### One app for the buyer pages

- Generalise `nav.ts` so the same loop serves both apps: `navigate(show, inApp, warm)`, where `inApp(path)` says which
  addresses this app draws itself. Merchant pages keep exactly what they do now. The buyer app's `inApp` is the eight
  routes above. Anything else (`/tuan/my…`, `/tuan/sell`, other sites, `target`, `download`, `mailto:`, `tel:`, `sms:`,
  a link whose only change is the `#hash`) stays a normal navigation, and moving between the buyer app and the merchant
  app stays a full page load.
- `main.tsx`: `Page` takes the path and query as props instead of the module-level `parts` and `query`; the root keeps
  the shown address in state and redraws on each move. A page component is keyed by its path, so moving between two
  goods or two shops starts the page fresh.
- Per move, not per load: the view tracking now in `main.tsx` (`track({ kind: "view", … })`) runs for each page shown,
  including back. `noteEntry` stays once per load (it records the way in). The pages that track themselves on mount
  (`GoodPage.tsx`, `Offer.tsx`) keep doing so. `document.title` is right after every move.
- Buyer moves done in code go through the router: export `go(url, { replace })` from `nav.ts` and use it in place of
  `location.assign` / `location.replace` / `location.href =` wherever a buyer page sends the buyer to another buyer page
  (for example `Home.tsx` looking up an order code, `Offer.tsx` after placing or changing an order, `Order.tsx`'s 再来一单).
  `assign` becomes a push and `replace` a replace, so Back goes where it goes today.
- Everything a page reads from its address keeps working when the address changes in place: `?change=`, `?new=1`,
  `?review=1`, `?go=again`, `?preview`, `?from=`, `#…`. Read them from the route's URL, not from `location` at load.
- Leaving a page stops what it started: polling on the order page, intervals, `popstate`, `visibilitychange` and
  `scroll` listeners. Check every effect in the files above has its cleanup.
- Sheets and checkout keep their own history steps (`common.tsx` `step`, `Offer.tsx` `checkout`): Back closes an open
  sheet or the checkout first and never changes page while one is open. `nav.ts` already ignores a `popstate` that
  doesn't change the address; keep that.
- A page's back link (`.bar-back`, or any in-app link with `data-back`): when the history step before this one is that
  address, it does `history.back()` (so the earlier page comes back with its scroll); otherwise it pushes the address but
  moves as a pop. Keep the address of the step before in `history.state` when pushing.
- Tapping the tab you're already on scrolls that page to the top (smooth; instant under reduced motion), as on iPhone.

### The next page arrives with its content

- Buyer reads share one request between pointer-down and mount, as `merchant()` does in `api.ts`: `getHome`, `getShop`,
  `getOffer`, `getGood`, `getOrder` and whatever `Carts` and `Me` load. Keep the last answer of each in memory for this
  tab only (never `sessionStorage` or `localStorage`: orders carry names and phones).
- A page whose answer is kept draws it in its first render (`useState(() => kept)`), so a revisit or Back is complete at
  once, then refreshes in place. With nothing kept it shows its placeholder as now.
- `warm(url)` for the buyer app: pointer-down on an in-app link starts the read the page will need (a shop page also its
  first goods page if it loads one). Errors are left to the page.
- `nav.ts` already holds the old picture until the new page's `h1` or its placeholder is in, at most 180 ms. Keep that.

### Moves like an iPhone

Put a pure `turnOf(from, to, { back, uaDidIt, reduced })` in `turn.ts` that returns `"push" | "pop" | "tab" | "fade" | "none"`,
and use it for every move:

- `"none"`: same path (only the query or hash changed), or Back when the browser already animated it (`popstate` with
  `event.hasUAVisualTransition === true`: Safari and WeChat on iOS 18+ when the buyer swipes from the left edge). Draw at
  once, with no view transition, so the page doesn't slide twice.
- `"tab"`: between home, cart and 我的 (the tabs in `Tabs.tsx`), either way.
- `"fade"`: any move when `prefers-reduced-motion: reduce`.
- `"pop"`: Back, the forward button after Back, and back links as above.
- `"push"`: everything else.

`nav.ts` sets `document.documentElement.dataset.flip` to the result for the length of the transition, as it does now.

In `styles.css`, the page-motion section only:

- Add, with a comment that it's 跟一单's own (Steve 2026-12-13, Apple-like page moves):
  `--ease-page: cubic-bezier(0.32, 0.72, 0, 1);` and `--dur-page: calc(var(--dur-emphasis) * 1.25);` on `:root`
  (500 ms; `tokens.css` must stay the site's copy, and durations stay token-based so the design test passes).
- push: the new page from `translateX(100%)` to `0`; the old page from `0` to `translateX(-30%)` with
  `filter: brightness(0.92)`. No opacity change on either. pop: the leaving page on top (`z-index: 1`) from `0` to
  `translateX(100%)`; the page coming back from `translateX(-30%)` and `brightness(0.92)` to `0` and `brightness(1)`.
  Both on `--dur-page` and `--ease-page`.
- tab: old fades out on `--dur-exit`, new fades in on `--dur-enter`, `--ease-out`, no movement.
- fade (reduced motion): the same as tab. Under reduced motion nothing slides, anywhere in this section.
- The tab bar keeps its `view-transition-name` (it holds still) only when the page left and the page reached both show
  it; otherwise it moves with its page.
- The checkout inside a group buy (`Offer.tsx`, its own push and pop) and the merchant pages use these same rules, so
  they get the new curve too. Remove the old `flip-*` keyframes the new rules replace.
- The good picture (`good-pic`): tapping a good's tile names that tile's picture before the transition starts and the
  good page's `.detail-media` has the name, so the picture grows from the tile into the page; going back, the picture
  of the tile of the same good on the page returned to gets the name inside the update, so it lands back in its tile
  (what `main.tsx` does now with `pageswap`/`pagereveal`, now within one document). Its group runs on `--dur-page` and
  `--ease-page`. If that tile isn't on screen, no name: the page just pops.
- A move started while one is running ends the running one (`skipTransition()`) and starts at once; a fast double tap
  makes one push.
- Horizontal rows that the buyer scrolls sideways (home's 好物 and 新开的店 rows, a shop's category row) keep their
  sideways scroll when you come back to the page: keep each row's `scrollLeft` in `history.state` by a stable name.

In `docs/DESIGN.md`, after the line `缓动只用 --ease-out；…`, add one line: 跟一单（tools/tuan）整页推进推出用它自己的
`--ease-page`（苹果那种起步柔和的曲线，Steve 2026-12-13），定义在它的 styles.css；别的地方还是只用 `--ease-out`。

## Tests

`turn.test.ts` (vitest): every row of the rules above, including `hasUAVisualTransition`, reduced motion, tabs both
ways, same path with a new query, a back link.

`nav.spec.ts` (Playwright, both languages where words are checked, made-up data and the existing sample shops):
- From home, a shop, then a good, then Back twice: a `window` marker set on the first page is still there (no reload),
  each address is right, and home's scroll comes back within 2 px.
- Pointer-down on a shop link starts its read; after the click, the shop's title is shown and no second read of it is
  made.
- `dataset.flip` is `push` going in, `pop` going back, `tab` between the tabs, and with `reducedMotion: "reduce"` it is
  `fade` and nothing has a transform animation.
- A link to `/tuan/my` and one to `/tuan/sell` load a new page.
- One view event per page shown, Back included (read the batched events request).
- After leaving an order page, no more requests for that order within 3 seconds.
- Placing an order still lands on the order page with `?new=1`, and Back from there goes where it does today.

## In the PR

What changed, each command's result, the existing tests you changed and why, and two screen recordings at 390×844
(Playwright `recordVideo`, Chromium): home → a shop → a good → Back → Back → the cart tab → the home tab; and the same with
reduced motion.

## Done when

The command above passes in full, the tests above are in (new files, so no clash at the end of existing ones), merchant
pages behave exactly as before apart from the new curve, and nothing outside the files above changed.
