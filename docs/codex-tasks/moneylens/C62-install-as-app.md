# C62: install MoneyLens as an app on the phone

Steve uses MoneyLens in iPhone Safari, with the address bar and browser buttons around it. "Add to Home Screen" today gives a screenshot for an icon and opens Safari again. Make it install like an app: its own icon and name, full screen, the right status bar, and a way to get a new version (an installed app has no reload button).

Read `AGENTS.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first. Four other cards (C62 to C66) run at the same time: put new i18n keys next to the related keys and new CSS next to the related rules, never at the end of `i18n.ts` or `styles.css`, and merge `origin/main` before opening the PR. One PR on branch `codex/moneylens-c62-install`.

## 1. Installable

- **Manifest.** Add `web/app/manifest.webmanifest` (served from `dist/app` like the other files, with `Content-Type: application/manifest+json`):
  - `name` "心里有数 MoneyLens", `short_name` "心里有数", `start_url` "/", `scope` "/", `display` "standalone";
  - `background_color` and `theme_color` from the bright theme's page colour in `tokens.css` (today `#f4f4f6`);
  - icons drawn from `web/app/icon.svg`: 192 and 512 PNG (`any`), a 512 `maskable` one with the safe-zone padding, and a 180 `apple-touch-icon.png`.
  - Generate the PNGs at build time in `scripts/build-app.mjs` (sharp or resvg-js, whichever installs cleanly), or commit them with the script that made them. No hand-made pixels.
- **Page head.** `web/app/index.html` gets `<link rel="manifest">`, `<link rel="apple-touch-icon">`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style` "default" and `apple-mobile-web-app-title` "心里有数".
- **CSP.** `PAGE_POLICY` in `src/server/worker.ts` must allow the manifest (`manifest-src 'self'`). Change nothing else in it.

## 2. Standalone

- Check every screen at 390×844 in `display-mode: standalone`, with safe areas (`viewport-fit=cover` is already set): the header, the tab bar and the sheets must keep clear of the notch and the home bar.
- A page's own back buttons must be enough, because there is no browser back button.
- Sign-in happens on changle.ca, which is outside the app's scope. Make sure an installed app with no session still gets to sign in and comes back signed in. If iOS's separate storage for Home Screen apps can't carry the session, say so in the PR and show a plain line instead: "在 Safari 里登录后再打开 / Sign in in Safari, then open the app again". Never a loop.

## 3. New versions

When the page comes back to the front (`visibilitychange`), compare the running build with the deployed one:
- use a small `/version` reply, or the `app-*.js` name in `/`;
- at most once every 10 minutes, and never while a sheet or a form is open.

If they differ, show one line at the top: "有新版本 · 点一下更新 / A new version is ready · Tap to update". Tapping saves nothing half-done; it waits for the sync to finish, then reloads. No service worker.

## 4. The install hint

In iPhone Safari, when the page isn't standalone, show a one-time card on the home after the person has opened the app on three different days:
- "把心里有数加到主屏幕：点分享按钮，再点「添加到主屏幕」/ Add MoneyLens to your Home Screen: tap Share, then Add to Home Screen";
- it can be closed, and closing it is remembered on that device;
- on Android Chrome, use `beforeinstallprompt` with its own button;
- nowhere else.

zh and en, tokens only, 48px taps.

## Tests (invented data only)

- **Manifest.** It parses, its icons exist with the right sizes (maskable included), and the page links it. The platform test sees `manifest-src 'self'` in the CSP.
- **Version line.** A newer build makes the line appear (mocked `/version`), nothing appears within 10 minutes of the last check, and tapping reloads after sync.
- **Install hint.** It appears on the third day in iPhone Safari (user agent), never in standalone, and stays closed once closed.
- **Browser walk.** `scripts/check-app.ts` emulates standalone (`display-mode` media) and walks the home and a sheet.
- **Checks.** The usual ones in `tools/moneylens`: `npm ci`, `npm run typecheck`, `npm test`, `npm run test:server`, `npx tsx --test tests/design.test.ts`, `npm run test:app`.
- **Records.** Brief, status and this card index. Not SEC-9; Claude reviews.
