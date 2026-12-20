# M1: play every one-phone game for a few turns in CI, and fail on errors or a broken phone layout

**Why** (Muse, 2026-12-17, OpenGame's QA loop; the decision is in `docs/muse/log.md`): CI compares 40
screenshots and runs axe, but nothing plays a game. A change can break a game's second screen, throw in
the console or push a button off a phone screen and still go green. This card adds a headless
playthrough at phone size, the part of OpenGame's loop that fits us. We take the idea only, none of its
code.

**Files (the only ones to change):**
- `site/tests/visual/playthrough.spec.ts` (new)
- `site/tests/visual/playthrough-known.ts` (new, only if needed): console messages we accept, each with
  one line saying why

Nothing else: not the games, not `fixtures.ts`, not the workflow (the `site / visual` job already runs
every spec in `tests/visual`), no new packages. If a game needs a change to be testable (a missing role
or label), don't make it: skip that game with `test.fixme(...)` and a one-line reason, and list it in the
PR.

**Read first:** AGENTS.md, `site/README.md` (how the visual suite runs), `site/playwright.config.ts`,
`site/tests/visual/fixtures.ts`, `site/tests/visual/family.spec.ts` (how a test opens the board with saved
settings), `site/src/games/registry.ts`, `site/src/home/GameSheet.tsx` (马上开始 · quick start) and
`site/src/games/GameShell.tsx` (the bottom buttons the one-phone games share).

**What to build:**
1. Which games: `GAMES` with `ready && !hidden` that play on this one phone inside the site build: no
   `stage` that sends the phone to another Worker, nothing that needs the rooms server, a camera or the
   motion sensors. Derive the list from the registry in the test (don't hard-code it) and print it.
   Print the skipped ones with the reason too.
2. For each game, with the saved `lang` setting as `family.spec.ts` does, at the config's 390×844: open
   `/`, open the game's sheet, tap 马上开始 · Quick start, then play: up to 12 turns of tapping the shell's
   main bottom button (or the game's own main button when the shell shows none), waiting for each screen
   to settle. Wait on what the page shows; no fixed sleeps over 300 ms. Chinese for every game; English
   too while the time limit below allows.
3. Fail the game's test on any of: an uncaught page error (`pageerror`); a `console.error` not in
   `playthrough-known.ts`; a request to our own origin that fails or answers 4xx/5xx; a page wider than
   the screen (`document.documentElement.scrollWidth > innerWidth + 1`); the main button, when shown,
   outside the screen or smaller than 44×44 px.
4. Once per game, also turn the phone sideways (844×390) on the first playing screen and run the same
   layout checks.
5. Block Cloudflare's statistics script as AGENTS.md says ("Checking the live site"), in case anything
   loads it.

**Time:** the visual job has 8 minutes in all. Keep the new spec under 90 seconds on CI with the config's
2 workers. If it's over, drop the English pass for games whose screens don't change with the language,
and say which in the PR.

**Done when:**
- `cd site && npm ci && npm run build && npx playwright test tests/visual/playthrough.spec.ts` passes;
  paste the output, with the printed game lists, into the PR.
- The whole `npx playwright test` still passes with no screenshot changes. This card changes no screen:
  no `update-screenshots` label.
- `npx tsc --noEmit` passes.
- It catches a real break: on a scratch change you don't commit, throw an error in one game's main
  button handler and show that game's test failing; say in the PR which game you tried.
- The PR lists the games played, the games skipped and why, any game you had to `fixme` and what broke,
  and the spec's time on CI.

**Branch:** `codex/muse-m1-playthrough`, one PR. Don't merge.
