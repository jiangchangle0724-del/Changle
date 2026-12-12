# Task card C10 · 一起跳: the share card (战报卡), and a way in from an ended room's link

**For**: Codex　**Reviewed by**: Claude Code (the 一起跳 chat)　**Branch**: `codex/dance-c10-share-card`

## What it's for

The upgrade plan Steve approved on 2026-12-12 (`claude/changle-roadmap-2026-12.md` in the Project):
every result, poster and invitation carries changle.ca and a QR code, so whoever sees one can start the
next game. In 一起跳 (`games/party-server`, the phone page `/party/join`) each player's results get a
button that makes a picture of their dance (their stars, score, team result) with a QR code to
一起跳's page on changle.ca, ready to save or send in WeChat, Messages or 小红书. And a phone that opens
an old room's link (the room is over, or the code is wrong) gets a way to start its own.

## Read first

- `AGENTS.md` (Design: night colours, 44 px targets, Chinese and English for everything a player reads).
- `games/party-server/README.md`, the first 130 lines.
- `games/party-server/src/client/join.ts`: `myResults()` (the player's results) and the `fatal` screen in
  `render()`; the host's sheet (`danceSheet`, `openSheet`, `closeSheet`, the `popstate` listener) for how a
  sheet opens and closes on the phone's back button.
- `games/party-server/src/client/screen.ts` `joinCard()`: how the TV draws a QR code (`qrcode-generator`,
  already a dependency).
- `games/party-server/src/client/words.ts`: `danceName`, `difficultyName`, `awardName`, `teamName`,
  `teamOutcome`, `teamPoints`. `src/shared/stars.ts`: `starsOf`.

## Only these files

- `games/party-server/src/shared/card.ts` (new): the card's words, pure (no DOM: the tests' tsconfig has
  none). Takes the language as a flag.
- `games/party-server/src/client/share.ts` (new): drawing the card on a canvas, and the sheet that shows it.
- `games/party-server/src/client/join.ts`: two places only: one call in `myResults()`, and the link on the
  `fatal` screen.
- `games/party-server/src/client/party.css`: one new section, added just before the last block of the file
  (the `@media ... (max-height: 820px)` block that says it's last in the file); no existing rule changed.
- `games/party-server/tests/card.test.ts` (new).
- `games/party-server/README.md`: one bullet after the 分两队比赛 one.

## 1. The words (`src/shared/card.ts`)

```ts
// 一起跳's share card (战报卡): the words on the picture a player saves after a dance. Pure: the page
// localizes the dance's own names (words.ts) and passes the language; this decides the rest.

/** Where the card's QR code goes: 一起跳's page on changle.ca, marked as coming from a poster. */
export const CARD_QR_URL = "https://changle.ca/g/dance-along?from=poster";

export interface CardInput {
  zh: boolean;
  /** the dance's name and difficulty as the phone shows them (words.ts danceName, difficultyName) */
  dance: string;
  difficulty: string;
  /** easy: the score reads as the share of beats moved; otherwise as points */
  easy: boolean;
  name: string;
  /** 0 to 100: PlayerResult.participation */
  score: number;
  bestStreak: number;
  gold: number;
  golds: number;
  /** the awards this player won, already localized (words.ts awardName) */
  awards: string[];
  /** 分两队比赛, when it was on: the outcome and score already localized (words.ts teamOutcome and
   * teamPoints), and this player's team's name (null: they weren't on one) */
  team: { outcome: string; score: string; mine: string | null } | null;
  /** the phone's date, YYYY-MM-DD */
  date: string;
}

export interface CardText {
  brand: string;
  date: string;
  dance: string;
  name: string;
  stars: number;
  superstar: string | null;
  score: string;
  caption: string;
  lines: string[];
  team: { outcome: string; score: string; mine: string | null } | null;
  cta: string;
  site: string;
  qr: string;
}

export function cardText(input: CardInput): CardText;
```

The rules (Chinese, then English):

- `brand`: 「一起跳」 / "Dance Along". `site`: "changle.ca". `qr`: `CARD_QR_URL`.
- `dance`: `` `${dance} · ${difficulty}` ``; just `dance` when the difficulty is empty.
- `name`: trimmed; more than 16 characters (count `Array.from(name)`, so an emoji is one): the first 15 and
  「…」. Empty: 「玩家」 / "Player".
- `stars`, `superstar`: from `starsOf(score)`; `superstar` is 「超级巨星」 / "SUPERSTAR" or null.
- `score`: easy: 「跟上了 ${score}% 的拍子」 / "Moved on ${score}% of the beats"; else 「得分 ${score}」 / "Score ${score}".
  Round the score; clamp to 0 to 100.
- `caption`, by the score:
  - superstar (95 and up): 「舞王本王，全场为你尖叫」 / "Dance royalty: the whole room's cheering"
  - 5 stars: 「这一首，你就是领舞」 / "On this one, you led the floor"
  - 4 stars: 「节奏感拉满，再来一首」 / "Rhythm on point. One more?"
  - 3 stars: 「越跳越上头」 / "Getting hooked"
  - 2 stars: 「热身完毕，下一首见真章」 / "Warmed up: the next one's the real thing"
  - 1 star: 「动起来就是赢」 / "Moving is winning"
  - 0 stars: 「重在参与，笑得最开心的就是你」 / "It's the taking part, and you had the most fun"
- `lines`, in this order, at most 3:
  1. awards, when any: 「拿到：${awards.join(" · ")}」 / "Won: ${awards.join(" · ")}"
  2. the best streak, when it's 4 or more: 「连续踩准 ${n} 拍」 / "${n} beats in a row on the beat"
  3. gold moves, when the dance has any: 「金色动作 ${gold} / ${golds}」 / "Gold moves: ${gold} of ${golds}"
- `team`: as given.
- `cta`: 「扫码，下一局你来开」 / "Scan to start your own".
- `date`: as given.

## 2. The picture (`src/client/share.ts`)

`export function drawCard(t: CardText): HTMLCanvasElement` draws on a 1080 × 1440 canvas (3:4, for WeChat
and 小红书), in the night colours of `party.css` (`--bg` #0e0c22, `--panel` #18153a, `--line` #2f2a5c, `--ink`
#f5f4fd, `--muted` #b6b4d0, `--accent` #ff7aa8, `--beat` #7ad7ff, `--gold` #ffd84a, `--team0` #ff6170, `--team1`
#7ad7ff). A canvas can't read CSS variables reliably, so name these once at the top of the file, with a
comment that they're party.css's. Font stack for every text: `"PingFang SC", "Hiragino Sans GB",
"Noto Sans SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif`. Every text shrinks to fit its
width (measure, step the size down, then cut with 「…」), never past the card's edges.

Layout (x from 84 to 996; y is the text's baseline unless it says otherwise):

- Background: a vertical gradient #1b1446 to #0e0c22; a soft pink glow (radial, #ff7aa8 at 25% alpha) around
  (900, 120) and a cyan one (#7ad7ff at 18%) around (160, 1300), radius about 520; an inner rounded border
  (2 px, `--line`) inset 36 px, corner radius 48.
- y 110: `brand` (34 px, 800, `--ink`) left; `date` (30 px, `--muted`) right-aligned at 996.
- y 220: `dance` (44 px, 700, `--beat`).
- y 360: `name` (96 px, 900, `--ink`), shrinking down to 56 px before it cuts.
- Stars, centred at y 510: five star shapes (draw them: a five-pointed star path, not a font glyph), each 120
  px across, 24 px apart. Earned: `--gold` with a gold glow (shadow blur 30); not earned: `--line`.
- y 650: `superstar`, when there is one, centred in a pill (3 px `--gold` border, 40 px 900 `--gold` text,
  padding 14 px by 36 px).
- y 740: `score` (56 px, 800, `--ink`), centred.
- y 820: `caption` (44 px, 700, `--accent`), centred; two lines if it doesn't fit one at 36 px.
- y 900, 950, 1000: `lines` (34 px, `--muted`), centred.
- The team, when there is one: a rounded panel from y 1030 to 1130 (fill `--panel`, 3 px border in the
  winner's colour: `--team0` when `outcome` names Red, `--team1` for Blue, `--line` otherwise; pass the
  winner in instead of reading the words, e.g. `drawCard(t, { winner: 0 | 1 | null })`), with `outcome`
  (40 px, 900, in the winner's colour) and `score` (34 px, `--ink`) on one line, centred at y 1092; and
  `mine` under the panel at y 1170 (28 px, `--muted`): 「我在${mine}」 / "I was on ${mine}" — put these two
  short phrases in `card.ts` too (`teamMine` in `CardText`), not in share.ts.
- The footer, from y 1190: the QR code (`qrcode-generator`, error level "M", `t.qr`) drawn as squares on a
  white rounded square 230 × 230 at (84, 1170), with a 14 px quiet zone; to its right, `cta` (44 px, 800,
  `--ink`) at (350, 1255), `site` (38 px, 700, `--beat`) at (350, 1320).

`export function shareButton(input: CardInput, winner: 0 | 1 | null): HTMLButtonElement` returns a
`btn` button 「保存战报」 / "Save my card" (the page's `tr()` from `common.ts` for the page's own words is
fine here). Tapping it:

1. draws the card and turns it into a PNG data URL (`canvas.toDataURL("image/png")`: WeChat's browser can
   save a data URL's picture on a long press, not a blob URL's);
2. opens a sheet over the page, appended to `document.body` (not inside `#app`: the page redraws `#app` on
   every message from the room): a backdrop and a box with the picture (`<img>`, its `alt` the dance and the
   name), the hint 「长按图片可以保存，或者发给朋友」 / "Long-press the picture to save it or send it to
   someone", a 「分享」 / "Share" button when `navigator.canShare?.({ files: [file] })` says yes (the PNG as a
   `File` named `dance-along.png`; `navigator.share({ files: [file] })`; a cancelled share is not an error),
   and a 「关闭」 / "Close" button;
3. the sheet closes on 关闭, on the backdrop, on Escape, and on the phone's back button (push a history entry
   when it opens and close on `popstate`, as `openSheet`/`closeSheet` do; going back when 关闭 is tapped). It's
   `role="dialog"`, `aria-modal="true"`, labelled, and puts the focus on 关闭 when it opens. With reduced
   motion it doesn't slide.

Nothing on the phone can be selected or long-pressed except text fields, so the picture needs its own rule:
`-webkit-touch-callout: default; -webkit-user-select: auto; user-select: auto;` on the `<img>` only.

## 3. The page (`src/client/join.ts`)

- In `myResults(r)`, when the player has a result (`me`), after the gold-moves line: build the `CardInput`
  from `r`, `me`, the room's teams result (`r.teams`: `outcome` from `teamOutcome`, `score` as
  `` `${teamName(0)} ${teamPoints(scores[0])} : ${teamPoints(scores[1])} ${teamName(1)}` ``, `mine` from
  `teamName(r.teams.of[myId])` when they were on a team), the language (`getLang() === "zh"`) and today's
  date on the phone; append `shareButton(input, r.teams?.winner ?? null)`.
- On the `fatal` screen, for `ended` and `noRoom` only: after the existing button, a link styled as a button
  (`<a class="btn">`) 「自己开一局一起跳」 / "Start your own Dance Along" to `/g/dance-along?from=qr` (same site:
  a relative link).

## 4. Styles (`src/client/party.css`)

The share sheet: fixed over the page with a backdrop (like `.sheet-wrap`, `.sheet-backdrop`, `.sheet`; reuse
them if they fit), the picture at most the box's width and 66vh high, keeping its shape, rounded 16 px; the
buttons 48 px at least. Colours, sizes and corners as the rest of party.css does.

## Tests (`tests/card.test.ts`, at least these)

- The QR goes to `https://changle.ca/g/dance-along?from=poster`.
- The score: easy as a share of beats, otherwise points; rounded and clamped.
- The caption at the scores 0, 15, 35, 55, 75, 90 and 95, in both languages; `superstar` only from 95.
- The lines: awards first; the streak only from 4; gold moves only when the dance has any; never more than 3.
- The name: trimmed; 20 characters become 15 and 「…」; an emoji counts as one character; empty becomes 玩家 / Player.
- The team: null without teams; `teamMine` null when they weren't on a team, the phrase when they were.

## Done when

In `games/party-server` (Node 22): `npm ci`, then `npx tsx --test tests/card.test.ts`, `npm run typecheck`,
`npm test` and `npm run build` all pass. Paste the output into the PR.

If you can run a browser (Playwright), put a screenshot of the card (Chinese, 5 stars and SUPERSTAR, with a
team) in the PR; if you can't, say so: the 一起跳 chat checks it in a browser before merging.

## Don't touch

Anything else: `session.ts`, `tally.ts`, `protocol.ts`, `screen.ts`, `words.ts` (use what's there), the
coach, `party-base`, configs, secrets.
