# C65: open faster on a phone

The first download is too heavy for a phone app opened many times a day. `app-*.js` is about 600 KB (181 KB gzipped) and the CSS 88 KB. Most of it is screens people open rarely:

- the annual report;
- the survey, research and feedback screens;
- the owner page;
- devices, erase and closing;
- rules and names;
- goals and review.

Read `AGENTS.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first. Four other cards (C62 to C66) run at the same time: put new i18n keys next to the related keys and new CSS next to the related rules, never at the end of `i18n.ts` or `styles.css`, and merge `origin/main` before opening the PR. One PR on branch `codex/moneylens-c65-speed`.

## 1. Split

- In `web/app/ui/App.tsx`, load every screen except the home (Dashboard), Transactions (Ledger), the tab bar and the vault-opening flow with a dynamic `import()`. esbuild already splits (`scripts/build-app.mjs`), so check the chunks actually separate.
- **While a chunk loads,** show the screen's own header and a calm placeholder of the same height: no layout jump, no spinner flash under 300ms.
- **After the first screen has painted,** in idle time, fetch the chunks for the tab bar's other tabs (Import, Budgets, More), so a tab is instant.
- **If a chunk fails to load** (offline, or a new deploy removed it), show one line: "这一页没打开，可能是网络或刚更新 · 再试一次 / This page didn't open: the network, or a new version · Try again". Trying again reloads that chunk, and the whole page if the build changed.

## 2. Weigh

- Add a budget like the site's (`site/scripts/budget.ts`) for MoneyLens: the first page's JS and CSS gzipped, checked in CI (`npm test` or its own script in the CI job).
- Set the limit at the new size plus 10%, and print the numbers.
- Find what else is heavy in the first chunk (esbuild `metafile`) and move it out if it isn't needed for the first screen, such as parsers only Import uses. Record the before and after in the PR.

## 3. Fonts and the first paint

- Check the `@font-face` rules: `font-display: swap`, and preload only the face the first screen uses.
- Make sure nothing on the opening screen waits for a font, an image or a second request it doesn't need.

Behaviour, words and looks stay the same. No new screens.

## Tests

- **Budget.** The budget check passes and fails at the right sizes (a test with a fake metafile).
- **Browser walk.** It still passes. Add a step that opens each lazily loaded screen from a cold page, and one that makes a chunk fail (route abort), then sees the line and retries.
- **Checks.** The usual ones in `tools/moneylens`.
- **Records.** The before and after sizes go in the PR and in `tools/moneylens/README.md`. Brief, status and this card index. Not SEC-9; Claude reviews.
