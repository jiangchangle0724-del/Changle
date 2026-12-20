# grow-C7: the new home page top (direction A): a turntable of five picks and one 现在开局 button

**Why:** the upgrade plan wants a child to start a game in one tap with no reading. Steve let Claude pick
the look on 2026-12-19: direction A 霓虹夜宴 (tonight's night colors, brighter and tidier) with the mascot
骰子团子. Mockup: Claude design canvas "开席视觉方向：三选一", board "A 首页" (the picture is described
below; you don't need to open it). This card changes only the top of the 聚会 tab; the filters, the game
board, the tabs and the other screens stay as they are.

**Files (the only ones to change):**
- `site/src/home/PartyTab.tsx`: the `now` section becomes the turntable; the `tonight` section moves under
  it and gets smaller (below).
- `site/src/home/Turntable.tsx` and `site/src/home/turntable.css` (new), `site/src/home/Mascot.tsx` (new).
- `site/src/i18n.ts`: the new words, both languages.
- `site/scripts/budget.ts`: only if needed, at most +1 KB, with a dated line saying why.
- New reference screenshots through the `update-screenshots` label (home screens only; say which in the PR).

Not `App.tsx`, `router.ts`, `GameSheet.tsx`, the tabs, the board's tiles, `games/`, `tools/`, the worker.

**Branch:** `codex/grow-c7-home-turntable`, from main. **Command:** in `site/`: `npm ci`,
`npx tsc --noEmit`, every test `.github/workflows/site.yml` runs, `npm run build`,
`npx tsx scripts/budget.ts`. Paste the output and phone screenshots (390x844, zh and en, family mode on
and off) into the PR.

## What the top of the 聚会 tab shows, in order

1. The 跨年夜 button as today (Dec 20 to Jan 1).
2. **How many tonight**, only while no names are written (`players.length < 2`): three chips in one row,
   `2–4 人 · 2–4`, `5–8 人 · 5–8`, `9 人以上 · 9+`, the first chosen by default; they set `n` for the picks
   (4, 6, 10). With names written, `n` is the number of names, as today.
3. **The turntable** (`Turntable.tsx`), about 300px across on a phone, centered:
   - a round plate in the raised night surface color with a thin ring and a dotted inner ring (tokens),
   - the five picks from `suggestions(n, played, ready)` (the same list `现在玩这个` uses today) as round
     dishes, 60px, evenly around the plate starting at the top: each the game's icon on its kind color
     (`category`, as the tiles), the name under it in 12px or more; a dish is a button that opens that
     game's card (what tapping its tile does today);
   - the dish at the top is tonight's pick and has a soft ring around it;
   - in the middle a 124px round button in `--gel-pink` with night-colored text: `现在开局 · Start now` big,
     and the top pick's name small under it. One tap starts that game the way the card's 马上开始 does
     (`fillSeats(quickSeats(game))`, then play), so no card opens;
   - `换一个 · Another` under the plate turns the plate one dish on (the next pick comes to the top), as
     `换一个` changes the pick today.
   - 骰子团子 sits at the plate's top right, partly over its edge (`Mascot.tsx`, decorative, `aria-hidden`).
4. One hint line: `转盘上是为 {n} 个人挑的 5 个游戏，点一个也能开 · Five picks for {n} of you. Tap any to
   open it.` (with names: their number).
5. **Three doors** in one row, each a 96px-tall card that is a link: `玩游戏 · Games` (pink edge; scrolls to
   the game board), `约个局 · Meet up` (amber, tools; `/when`, line `约时间 · Find a time`), `分个账 · Split`
   (amber; `/split`, line `拍小票就算好 · Snap the receipt`).
6. The `tonight` section as today but quieter: the roster or `加上今晚的人`, and the online row (联机开一桌,
   key, scan) unchanged.

On a wide screen (the two-column layout) all of this stays in the left column; the board is unchanged.

## Motion (browser animations through `site/src/lib/motion.ts`; no GSAP on the home page)

- `换一个`: the plate turns 72° to the next dish in `--dur-emphasis` with `--ease-out`; the dishes'
  labels stay upright (counter-rotate them). The center button's small name changes when the turn ends.
- The center button breathes: a thin ring grows from its edge and fades, every 2.4 s. No glow, no blur.
- A dish pressed shrinks to 0.94 for `--dur-exit`.
- Reduced motion: no turning (the next pick just appears at the top), no ring.

## 骰子团子 (`Mascot.tsx`)

A 58x58 SVG; colors by CSS classes using tokens (the page's text color for the body, `--gel-pink` for
the pip, the night background for eyes and mouth, `--gel-rose` for the cheeks):

```
<svg viewBox="0 0 58 58" width="58" height="58" aria-hidden="true">
  <rect x="6" y="10" width="44" height="42" rx="15" class="m-body"/>
  <circle cx="28" cy="18" r="3" class="m-pip"/>
  <circle cx="20" cy="31" r="2.6" class="m-eye"/><circle cx="36" cy="31" r="2.6" class="m-eye"/>
  <path d="M24 38q4 3 8 0" class="m-mouth"/>
  <ellipse cx="14" cy="37" rx="4" ry="2.4" class="m-cheek"/><ellipse cx="42" cy="37" rx="4" ry="2.4" class="m-cheek"/>
  <path d="M50 30q6-4 4-10" class="m-arm"/>
</svg>
```

(`m-mouth` and `m-arm` are strokes, no fill; mouth stroke 2, arm stroke 4, round caps.) It waves its arm
once when the page opens (rotate the arm 20° and back, `--dur-emphasis`, `--ease-pop`); not with reduced motion.

## Rules that apply (docs/DESIGN.md)

Tokens only; text on pink and the kind colors is night-colored; tap targets 48px or more; every word in
both languages; screen readers get the dishes as a list of buttons ("真心话大冒险，打开游戏卡"), the center
button as "现在开局：真心话大冒险"; family mode (grow-C3) leaves the drinking games out of the picks as it
does today.

## Done when

- One tap on 现在开局 from a fresh phone starts a game with numbered seats (no card, no names);
- the five dishes open their cards; 换一个 turns the plate; reduced motion has no movement;
- CI green with the new home screenshots (label added, screens listed); budget within +1 KB with a
  dated reason, or unchanged;
- screenshots in the PR as above. Don't merge, don't push to main, don't deploy. No keys or secrets.
