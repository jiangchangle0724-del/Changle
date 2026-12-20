# grow-C2: 跨年夜 · New Year's Eve page, a countdown for the big screen, and tonight's five games

**Why:** the upgrade plan's first seasonal push (Claude doc "changle.ca 升级方案", roadmap row "跨年大屏和游戏包",
due 2026-12-31). A Xiaohongshu note about New Year's Eve games goes out on 12-26 to 12-28 and points here.
One link that a host opens at a party: a countdown, five games that start in two taps, and a countdown for the TV.

**Files (the only ones to change):**
- `site/src/season/Nye.tsx`, `site/src/season/NyeTv.tsx`, `site/src/season/nye.css`, `site/src/season/nyeText.ts`
  (all new; the strings in Chinese and English in `nyeText.ts`, through the site's `t()`/`ui` pattern so
  long-press 改字 can reach them; look at how `site/src/tools/` pages keep their words).
- `site/src/router.ts`: a route kind `{ kind: "nye"; tv?: boolean }` for `/nye` and `/nye/tv` (plus `toPath`).
- `site/src/App.tsx`: render the two pages, both `lazy()` like the games.
- `site/src/home/PartyTab.tsx`: one small banner at the top of the board, shown only from 12-20 to 01-01
  (device's local date), linking to `/nye`. Keep it to one line of text and an icon; it must not move
  anything else on the board when absent.
- `site/scripts/postbuild.ts`: a static `/nye` page with its own title and description (look at how game
  pages get theirs) and `/nye` in the sitemap.
- `site/src/styles/tokens.css`: one new gel, `--gel-champagne` (a warm gold that reads on night), only if no
  existing gel fits; nothing else in tokens.
- Tests: an e2e or script check like the other page checks in `site/scripts/*_check.py` or `site/tests/`.

Not `games/`, `tools/`, `worker/`, another game's files, or `site/src/home/` beyond the banner.

**Branch:** `codex/grow-c2-nye`, from main. **Command:** in `site/`: `npm ci`, `npx tsc --noEmit`, the tests
`.github/workflows/site.yml` runs, `npm run build`, `npx tsx scripts/budget.ts` (the home page's first download
may grow by the banner only: under 0.3 KB gzip). Read `docs/DESIGN.md` and `site/src/ui/` first.

## `/nye`, the phone page (390x844 first)

Night page, the champagne gel as the room light. From the top:

1. **The countdown.** To 00:00 on 1 January of the next year in the device's own time zone (it's New Year
   wherever you are). Days, hours, minutes, seconds in big tabular digits (`font-variant-numeric: tabular-nums`,
   no layout shift when a digit changes). Each changing digit flips or slides with the token timings; with
   reduced motion it just changes. Under it: 距离 2027 还有 · Until 2027.
   After midnight and until 1 January ends: 新年快乐，2027 · Happy 2027, with a short confetti burst (CSS or
   the browser's own animations, no GSAP; none with reduced motion). Make the "now" injectable
   (`?now=2026-12-31T23:59:50` honoured only in dev builds) so the test can show both states.
2. **今晚玩这 5 个 · Tonight's five.** Cards for 真心话大冒险 (`truth`), 谁是卧底 (`undercover`), 国王游戏 (`king`),
   你画我猜 (`draw`), 我从来没有 (`prompts`): the game's own icon and kind colour from the registry, its name, one
   line of how (its `how` text from the registry, the `howCustom` version when the player set a custom penalty),
   min players, and a 玩 · Play button that opens the game's card on the board (`/g/<slug>`), where
   马上开始 starts it.
3. **带小朋友？· Kids at the party?** A smaller row of three family games: 你画我猜, 额头便利贴 (`postit`),
   一本正经 (`in-all-seriousness`), same buttons.
4. **在电视上倒数 · Count down on the TV.** A wide button to `/nye/tv`, with one line: 电视或电脑浏览器打开
   changle.ca/nye/tv · open changle.ca/nye/tv in the TV's or computer's browser.
5. **跨年海报 · A poster to share.** A button that draws a 1080x1350 image on a canvas: the year, 一起跨年 ·
   Let's see in the new year together, the five games' names, and a QR code to `https://changle.ca/nye?from=poster`
   (reuse the QR maker the site already uses for tables). Then `navigator.share` with the file when the phone
   can, else download. A copy-link button beside it (the site's copy button pattern), the link with `?from=wx`.

Chinese and English follow the site's language rule (the phone's language; WeChat defaults to Chinese).
Tap targets at least 48px. Every colour, size, space, radius and timing from tokens. Built from `site/src/ui/`.

## `/nye/tv`, the big screen

Full screen, no scrolling, inside `.tv-fit` (no pinch zoom: see `tv.css`). Huge countdown digits in the middle;
under them a rotating line every 20 seconds: one of the five games and 用手机扫码，打开今晚的游戏 · Scan with your
phone for tonight's games, with a QR code to `https://changle.ca/nye?from=tv`. In the last 10 seconds the
digits take the whole screen and count down one by one. At midnight: 2027 fills the screen with the confetti
burst, then settles to 新年快乐 · Happy New Year with the QR code. Keep the screen awake (`navigator.wakeLock`
when available, released on leave). A small 全屏 · Full screen button (the Fullscreen API) that hides once used.

## Done when

- In `npm run dev` at 390x844 in Chinese and English: `/nye` shows the countdown, the five cards, the kids row,
  the TV button and the poster button; each Play opens the right game card; the poster downloads or shares and
  its QR code decodes to the `?from=poster` link (decode it in the test, e.g. with the site's own QR reader or
  `jsQR` already in the repo if there is one, otherwise check the encoded string).
- With `?now=` in dev: 23:59:50 shows the last seconds; 00:00:05 shows 新年快乐 and the confetti (screenshot).
- `/nye/tv` at 1920x1080 shows the countdown, the rotating line and the QR code; at 00:00:05, 2027 (screenshot).
- The board's banner shows between 12-20 and 01-01 and is gone outside those dates (test both with `?now=`).
- Reduced motion: nothing flips, slides or bursts.
- Screenshots of all of the above in the PR. Budget output in the PR.
