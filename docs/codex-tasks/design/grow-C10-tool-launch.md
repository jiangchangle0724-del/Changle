# grow-C10: tools open at once: a launch animation on tap, prefetching, and page-to-page transitions

**Why:** Steve (2026-12-20): every tool takes ages to open; he wants a smooth, high-end animation. Measured
from a phone-sized browser on a fast 4G profile, cold: /eat 0.7 s, /when 0.6 s, /go 1.0 s (3.4 MB),
/tuan/ 1.2 s (0.9 MB), /split 0.5 s, /tools/currency 0.5 s; slower on real phones. 随便, 约时间, 玩什么
and 跟一单 are other Workers, so opening one is a whole new page: the tools tab just sits there, with no
sign the tap landed, until the new page paints. Caching differs per app (/when and /tuan assets are
immutable, /go's script 5 minutes, /eat's HTML revalidates).

**Files:**
- `site/src/lib/launch.ts` (new): the launch helper; `site/src/lib/launch.css` (new).
- `site/src/tools/ToolsTab.tsx` and the tool cards it renders (`When.tsx`, `Suibian.tsx` and the
  WhatsOn, Tuan, Split, Finance cards in `site/src/tools/`): call the helper on tap. Nothing else in them.
- `site/src/styles/global.css`: the page-transition opt-in (below).
- Each same-origin tool app's own global stylesheet, the opt-in lines only: `tools/suibian/src/client/styles.css`,
  `tools/when/src/client/styles.css`, `tools/tuan/src/client/styles.css`, and 玩什么's page CSS in
  `tools/events/src/page.ts`. Not MoneyLens (another origin). Nothing else in those apps.
- `site/tests/launch.test.ts` (new, in `.github/workflows/site.yml`).

Not the home page's first download (load `launch.ts` with the tools tab), the worker, other screens.

**Branch:** `codex/grow-c10-tool-launch`, from main. **Command:** in `site/`: `npm ci`, `npx tsc --noEmit`,
the new test, every test `site.yml` runs, `npm run build`, `npx tsx scripts/budget.ts` (home unchanged);
in each tool app you touch, its own build and tests per its README. Paste the output into the PR.

## 1. The tap answers at once (`launch.ts`)

On a tool card's tap (pointer up on the card, keyboard Enter too): a panel appears over the page, starting
at the card's own rectangle and growing to fill the screen in 280 ms (`--ease-out`, browser animations via
`lib/motion.ts`), in the tool's own first-paint colors, with its icon and name centered and a thin
shimmer line under the name. Start the navigation in the same tap (`location.assign` for the other
Workers; the router for in-site pages), so the animation plays while the next page loads, not before it.
- Colors per tool (a small map in `launch.ts`): the background and text each app paints first (read them
  from each app's stylesheet: 随便, 跟一单 and 心里有数 are bright since Steve's calls, see AGENTS.md; the
  others night). The panel must look like the app's first frame, so the switch is seamless.
- In-site pages (/split, /tools/<id>, /tools/finance): fade the panel out once the page has rendered.
- Coming back (the phone's back, bfcache): remove the panel on `pageshow` (persisted), so the tools tab is
  never stuck behind it. A second tap while launching does nothing.
- Reduced motion: no growing; the panel fades in over `--dur-enter`.

## 1b. The loading page (Steve, 2026-12-20: 可以做一个加载页面)

The launch panel is a proper loading page, the same in every tool:
- 骰子团子 in the middle (`site/src/home/Mascot.tsx`), hopping: up 10px and down every 640 ms,
  squashing a little (scaleY 0.92) as it lands. Under it the tool's icon in a rounded square and
  `正在打开{tool}… · Opening {tool}…` (the tool's name in the page's language), then a thin indeterminate
  bar sliding along. After 3 seconds a line: `网有点慢，马上就好 · Slow connection, nearly there`.
- Colors: the tool's first-paint background and text, as in 1; the mascot keeps its own colors.
- Reduced motion: the mascot stands still and the bar is a static thin line.
- **Direct visits too:** each same-origin tool app (the four in Files) shows the same page before its
  script runs: inline HTML and CSS in its `index.html` (no script, under 3 KB, id `boot`), removed by
  the app right after its first render (`document.getElementById("boot")?.remove()` in its entry file).
  So a QR scan or a shared link also gets the loading page instead of a blank screen. Those two files
  per app join the Files above.

## 2. The next page arrives faster

- When the tools tab shows, add speculation rules (`<script type="speculationrules">`) to **prefetch** (not
  prerender: a prerendered page would count a visit) /eat, /when, /go and /tuan/ with `"eagerness":
  "moderate"`. Browsers without it ignore it.
- After the tab is idle (`requestIdleCallback`, else 1.5 s), `import()` the chunks of the in-site tool
  pages (ToolPage, 两清, the finance page) so they open without a wait.

## 3. Page-to-page transition (Chrome 126+, Safari 18.2+; others just navigate)

In `global.css` and each app's stylesheet above:

```
@view-transition { navigation: auto; }
::view-transition-old(root) { animation: var(--vt-out, 160ms) ease-out both fade-out; }
::view-transition-new(root) { animation: var(--vt-in, 240ms) cubic-bezier(0.16, 1, 0.3, 1) both rise-in; }
@keyframes fade-out { to { opacity: 0 } }
@keyframes rise-in { from { opacity: 0; transform: translateY(12px) } }
@media (prefers-reduced-motion: reduce) { ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important } }
```

(In the main site use the token names for the timings and easing; the apps without tokens keep the
literal values above.) Check that coming back to the tools tab also animates and that nothing flashes.

## Tests (`site/tests/launch.test.ts`) and measurements

The color map has every tool on the tab; the speculation rules list only same-origin tool pages and use
prefetch; a second tap is ignored; `pageshow` with `persisted` removes the panel; reduced motion skips the
growing. In the PR: before and after, from a phone-sized browser (390x844, the fast 4G profile, blocking
`static.cloudflareinsights.com` and `/cdn-cgi/rum`), the time from tap to the first change on screen
(target under 100 ms) and to the tool's first paint, for each tool; and a short screen recording or frames
of the launch on a phone size.

## Done when

The launch shows within 100 ms of a tap for every tool, the transitions work in Chromium, nothing changes
on the home page or its budget, CI green, each touched app builds and passes its tests. Don't merge, don't
push to main, don't deploy. No keys or secrets anywhere.
