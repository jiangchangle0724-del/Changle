# grow-C9: 春节年夜饭游戏包: /cny on a phone, /cny/tv on the big screen, a poster, a home button

**Why:** the upgrade plan's Lunar New Year push (2027: 除夕 Friday Feb 5, 春节 Saturday Feb 6, the Year of
the Goat 羊年, 元宵 Saturday Feb 20). Family dinners need games grandparents and kids can play. Built
like 跨年夜 (grow-C2, `site/src/season/Nye.tsx`, `NyeTv.tsx`, `nye.css`, `nyeText.ts`, `tests/nye.test.ts`):
reuse its structure, poster and TV code. The look is direction B 剪纸灯笼 (Steve let Claude pick on
2026-12-19: B is the Lunar New Year skin): deep ink night, lacquer red and gold, paper-cut edges,
lanterns, a serif display face (Noto Serif SC), no glow and no blur.

**Files (the only ones to change):**
- `site/src/season/Cny.tsx`, `CnyTv.tsx`, `cny.css`, `cnyText.ts` (new). Share code with the Nye files by
  moving a shared part into `site/src/season/shared.ts(x)` if that keeps both smaller; Nye must look and
  behave exactly as today.
- `site/src/styles/tokens.css`: a short seasonal block: `--cny-red: #b52f24`, `--cny-red-deep: #8e2219`,
  `--cny-gold: #f0c05a`, `--cny-ink: #13182d`, `--cny-paper: #f6ecd9`.
- `site/src/router.ts` (`/cny`, `/cny/tv`), `site/src/App.tsx` (two lazy lines, the TV page full screen like
  `/nye/tv`), `site/src/home/PartyTab.tsx` (the button), `site/scripts/postbuild.ts` (static page + sitemap).
- `site/tests/cny-dates.test.ts` (new, in CI: add it to `.github/workflows/site.yml`) and
  `site/tests/cny.test.ts` (new, a browser test like nye.test.ts, run locally).

**Branch:** `codex/grow-c9-cny`, from main. **Command:** in `site/`: `npm ci`, `npx tsc --noEmit`, the new
tests, every test `site.yml` runs, `npm run build`, `npx tsx scripts/budget.ts` (the home page may grow by
0.3 KB at most). Paste the output and screenshots (phone zh and en, TV, the poster) into the PR.

## /cny (phone)

1. Top: a row of three small paper-cut lanterns (inline SVG, they sway 3° unless reduced motion), the
   title `年夜饭游戏包 · Lunar New Year games`, and a countdown to Feb 6 2027 00:00 on the phone's clock:
   `距离羊年春节还有 · Until the Year of the Goat` with days, hours, minutes, seconds in the serif face.
   From then until Feb 20: `新春快乐 · 羊年大吉 · Happy Lunar New Year`. After Feb 20: `明年再一起过年 ·
   See you next new year` and the games stay.
2. `年夜饭玩这几个 · Games for the family dinner`: the ready, not hidden games among draw, undercover,
   postit, straightface, tune and freeze that grow-C3 marks `family`, as cards like /nye's (kind colors,
   players, a 玩 · Play button opening `/g/<slug>`).
3. A line: `从这里开的游戏会打开全家模式（设置里可以关） · Games opened here turn on Family mode (you can turn
   it off in Settings)`; opening one calls `setFamily(true)` first.
4. `在电视上倒数 · Count down on the TV` (to `/cny/tv`, with `电视或电脑浏览器打开 changle.ca/cny/tv`), then
   `春节海报 · New Year poster` and `复制链接 · Copy link` (`https://changle.ca/cny?from=wx`), as /nye.
5. The page's light: `--cny-red`; cards and buttons on `--cny-ink` surfaces with a gold hairline; buttons
   red with paper-colored text, or gold with ink-colored text; a scalloped paper-cut edge under the header
   (an SVG path, not an image).

## /cny/tv

Like `/nye/tv` (`Fit`, wake lock, full-screen button, QR `https://changle.ca/cny?from=tv`, a line every 20
seconds naming tonight's games), in the B look: a red lacquer round "table" in the middle holding the
countdown, lanterns at the top corners, `年夜饭游戏包` and the QR at the side. Last 10 seconds: one big gold
number. At midnight: `新春快乐 · 羊年大吉` and red and gold paper pieces falling (the Nye confetti code, new
colors; none with reduced motion).

## Poster (1080x1350, like Nye's)

Ink background with a scalloped red-and-gold border, three lanterns, `年夜饭游戏包 · Lunar New Year games`,
`2027 羊年`, the games' names in both languages, the QR for `https://changle.ca/cny?from=poster`, `扫码一起玩 ·
Scan to play` and `changle.ca`.

## Home button

On the party tab where the 跨年夜 button sits (that one ends Jan 1): from Jan 20 to Feb 20 (phone's date),
a red button with a gold hairline, `春节游戏包 · Lunar New Year`, linking `/cny`. Use the same date helper
as the 跨年夜 button (`nyeNow` in dev with `?now=` for checking).

## Tests

`cny-dates.test.ts` (CI): the countdown target is Feb 6 2027 00:00 local; the phases switch at that
moment and at Feb 20 00:00; the home button shows Jan 20 to Feb 20 inclusive and not on Jan 19 or Feb 21;
the game list holds only family, ready, not hidden games. `cny.test.ts` (local, needs `npm run dev`): both
languages, the family switch turned on by a game opened from the page, the poster's size and QR, the TV
page at 1920x1080 with the last ten seconds and midnight, reduced motion.

## Done when

The above works in both languages on a phone (390x844) and a TV (1920x1080); /nye unchanged; tests and CI
green (visual screenshots run on Nov 1, so none should change); budget within +0.3 KB. Don't merge, don't
push to main, don't deploy. No keys or secrets anywhere.
