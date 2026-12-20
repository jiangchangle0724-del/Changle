# grow-C4: make the home page's first download at least 8 KB smaller, with nothing on screen changing

**Why:** the home page's first download is 124.7 KB gzip against a budget of 125 (`site/scripts/budget.ts`,
2026-12-19). The next steps of the upgrade plan (Claude doc "changle.ca 升级方案", Steve approved 2026-12-12)
all add to the home page: the 跨年 banner, family mode, then a new home once Steve picks a look. With 0.3 KB
of room each of them would have to raise the budget. This card makes room: code that doesn't have to be
there before the home page first shows moves behind a lazy import. Aim for 10 KB; 8 KB is the minimum.

**Files:** only files under `site/src/` that are in the home page's first download, to move code behind a
dynamic `import()` / `lazy()` or to remove what nothing uses; new files next to them for the parts that
move; `site/scripts/budget.ts` (lower the budget, below). Not `site/worker/`, `wrangler.jsonc`, `games/`,
`tools/`, `site/src/router.ts`'s paths, any game's own files beyond an import line, and nothing that
changes what a screen shows or says.

**Branch:** `codex/grow-c4-home-diet`, from main.

**Command:** in `site/`: `npm ci`, `npx tsc --noEmit`, every test `.github/workflows/site.yml` runs,
`npm run build`, `npx tsx scripts/budget.ts`. Paste the budget output from before and after into the PR.

## Find what's there

Build with source maps (for example `npx vite build --sourcemap --outDir /tmp/dist-map`, then
`npx source-map-explorer` on the entry script that `dist/index.html` loads and the modules it preloads)
and list in the PR the 20 biggest modules of the first download with their sizes. React itself is about
60 KB and stays. Measured on 2026-12-19, gzip of the source files alone: `src/games/registry.ts` 11.2 KB,
`src/i18n.ts` 5.8 KB, `src/App.tsx` 5.1 KB, `src/store.tsx` 2.3 KB.

## What can move (check each; move only what the first paint of the home page doesn't use)

- **The game registry:** the home page's cards need each game's name, icon, kind, players and the short
  line on the card. Anything else per game (rules, long descriptions, how to play, settings words, tips)
  can live in a second file that the game sheet and the game load. Keep `GAME_BY_ID` and the card fields
  where they are, so every other import keeps working; give the rest a lazy getter.
- **Words (`src/i18n.ts`):** words that only other screens use (sign-in, account, settings, the member
  page, the back office, the tools page) can move into those screens' own files or a lazy module.
- **Sheets and screens the home page only opens on a tap:** sign-in and account sheets, settings, the
  scan-to-join camera, the copy editor that the master account opens with a long press (but not the
  part that applies the master's changed words: visitors must see those on the first paint), the
  music player's own code (but see "Keep").
- **Dead code:** exports nothing imports, helpers that only a lazy screen uses.

## Keep in the first download

- `site/src/main.tsx`'s click listener on `<html>` and `touch-action` (iPhone Safari needs them near a
  listener), and anything the first paint draws.
- Sound that has to start inside a tap: the few lines that wake the audio must run in the tap itself, so
  they can't wait for a download (see the 2026-11-11 lines in `scripts/budget.ts`).
- Applying the master account's changed words (`src/shared/copy.ts`): only the editor may move.
- Home motion stays on the browser's own animations (`src/lib/motion.ts`); GSAP stays out.

## Nothing changes on screen

Same words, layout, motion and timing. A lazy part may take a moment to load on first open: show what
the screen shows today while it loads (most sheets already have a loading state; use `site/src/ui/`).
The visual check (`site / visual`, 40 screenshots) must pass **without** new reference screenshots: do not
add the `update-screenshots` label.

## Lower the budget

As `scripts/budget.ts` says: lower `JS` to just above the new size (round up to the next 0.5 KB) and add
a dated line saying what moved out. The CSS budget stays or goes down.

## Done when

- `npx tsx scripts/budget.ts` shows home js at least 8 KB smaller than 124.7 (aim 10), css not bigger;
- `npx tsc --noEmit` and every site test pass; CI is green, `site / visual` included, with no screenshot
  updates;
- the PR lists the 20 biggest modules before, what moved where, and the sizes before and after.
- Don't merge, don't push to main, don't deploy. No keys or secrets anywhere.
