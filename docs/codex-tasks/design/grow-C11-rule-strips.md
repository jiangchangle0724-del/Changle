# grow-C11: 看图就会: every game's rules as three pictures

> **Done by Claude (2026-12-20)**: Codex was out of usage until 12-26 and WorkBuddy's model key failed.
> As built: the strip is its own chunk, loaded from GameModes (`React.lazy`), so the home page's list of
> later files doesn't grow; the mascot is `PoseMascot` in `kit.tsx` (its own class names, so the home
> turntable's styles can't reach it) and `home/Mascot.tsx` is unchanged; the props are lucide icons no
> other part of the site uses (a shared icon becomes its own file, which the home page would list) plus
> five drawn ones (`ask`, `bottle`, `card`, `slip`, `bar`); poses add `lean`; mascots can `wear` a crown or a
> note and `flip`. 真心话大冒险's third frame says 认罚 like its `how`, so it has no drinking version.

**Why:** the upgrade plan's standard (approved 2026-12-12): a primary-school kid starts a game in 10
seconds without reading. Kids skip paragraphs, and sound gets blocked, so every rule needs a picture.
Today the game card shows `how`: two or three long lines. Replace that paragraph on the card with three
frames, each a small picture and a caption of at most 20 characters, that step through once by themselves.
Teaching during the first round comes later, not in this card.

**Files (the only ones to change):**
- `site/src/games/rules/frames.ts` (new): the frames of the 22 games on the board (`ready`, not `hidden`), data only.
- `site/src/games/rules/kit.tsx` (new): the picture pieces. `site/src/games/rules/RuleStrip.tsx` and `rules.css` (new).
- `site/src/home/GameSheet.tsx` and `site/src/home/GameModes.tsx`: the strip takes the place of
  `.game-card-how` in the card. Render it from the GameModes chunk (already loaded on demand), so the
  home page's first download doesn't grow. `npx tsx scripts/budget.ts` must pass with the budget as it is
  (115 KB, and the home page is at it): no budget change.
- `site/src/home/Mascot.tsx`: poses for 骰子团子 (below), same component, the home turntable unchanged.
- `site/tests/rules.test.ts` (new), one line for it in the check job of `.github/workflows/site.yml`, and
  `site/tests/visual/screens.spec.ts` (the game card's ready selector, below).

Not `how` and `howCustom` in `registry.ts` (the /g pages, collections and search still use them), not the
games, PartyTab's lists, the worker. No pictures as files (PNG, JPG, WebP), no new dependency.

**Branch:** `codex/grow-c11-rule-strips`, from main. **Command:** in `site/`: `npm ci`, `npx tsc --noEmit`,
the new test, every test `site.yml` runs, `npm run build`, `npx tsx scripts/budget.ts`. Follow
`docs/DESIGN.md`: night colors only, sizes, colors and timings from `src/styles/tokens.css`, text on gels
night-colored, tap targets 48px where several sit together.

## The data (`frames.ts`)

```ts
export type Pose = "idle" | "point" | "cheer" | "think" | "shy" | "drink" | "dizzy" | "dance" | "hide";
export type Motion = "spin" | "flip" | "bounce" | "shake" | "pop" | "sway" | "pulse";
export type Mark = "?" | "!" | "check" | "cross" | "star" | "note" | number;
export type Actor =
  | { mascot: Pose; tint?: 0 | 1 | 2 | 3; mark?: Mark; motion?: Motion }
  | { prop: Prop; label?: string; mark?: Mark; motion?: Motion }; // label: a number or a card's letter, at most 2 characters
export type Scene = { left?: Actor; center?: Actor; right?: Actor; players?: 2 | 3 | 4 | 5 | 6 };
export type RuleFrame = { say: T; scene: Scene; custom?: { say: T; scene?: Scene } };
export const FRAMES: Partial<Record<GameId, [RuleFrame, RuleFrame, RuleFrame]>>;
```

- `Prop` is a fixed list in `kit.tsx`: lucide-react icons (already used on the site), at most 30, plus at
  most 4 drawn ones for what lucide lacks (a spinning bottle, a forehead note).
- One idea per frame: at most three actors, plus `players`, a row of small mascots along the bottom (the
  table).
- Frame 1: the goal or the setup. Frame 2: what you do on your turn. Frame 3: how it ends: who wins, who
  takes the penalty.
- Captions: Chinese at most 20 characters (every character counts, punctuation too), English at most 48.
  Use the words the game's own buttons use, and only rules the game really has: read each game's code,
  not just `how`.
- Drinking: a frame whose words or picture drink (the word 喝 or drink, pose `drink`, a glass) has
  `custom`, with 受罚 / take the penalty and a picture without a drink. The strip shows `custom` when
  `usePenaltyText().isCustom` (the table's own penalty, and 全家模式).

Final words for three games, to set the tone:

| game | frame 1 | frame 2 | frame 3 |
|---|---|---|---|
| truth | 转瓶子，停在谁面前就是谁 · Spin the bottle. It picks someone. | 选真心话，或者大冒险 · Pick truth or dare. | 都不想做？就认罚 · Won't do either? Take the penalty. |
| undercover | 每人一个词，卧底的不一样 · Everyone gets a word. The spy's is different. | 轮流说一句，别直接说出来 · Take turns describing it. Don't say it. | 投票，把卧底找出来 · Vote out the spy. |
| postit | 额头贴一个词，只有自己看不到 · A word on your forehead. Only you can't see it. | 轮流问是非题，猜自己是什么 · Ask yes-or-no questions to guess it. | 最后猜出来的喝一杯 · Last one to guess drinks. (custom: 最后猜出来的受罚 · Last one to guess takes the penalty.) |

## The strip

- A stage the card's width, `calc(3 * var(--space-12))` high, corners `--r-panel`, background
  `--color-surface`, with the game's own gel (`--gel`) as a flat ellipse of light on the floor (no blur, no
  glow filter). Three slots at a quarter, half and three quarters of the width.
- 骰子团子 (`Mascot`) is the actor: poses move its arm, eyes and mouth only; body `--color-text`, or with
  `tint` one of `--gel-pink`, `--gel-cyan`, `--gel-amber`, `--gel-mint` (the players in a row use these in
  turn). Props are icons at `--icon-lg`, stroke in `--color-text`. A mark is a small round badge at the
  actor's top right: gel background, night-colored symbol.
- Below the stage: the caption in the page's language (`tr`), `--text-md`, `--leading`; then three step
  buttons, 48px each, `aria-label` 第 1 步，共 3 步 / Step 1 of 3, `aria-current` on the one showing.
- Stepping: frame 1 shows when the card opens, then 2, then 3, `STEP_MS = 2600` each, once; it rests on 3.
  A tap on the stage goes to the next frame (3 goes to 1), a sideways swipe goes either way, a step button
  jumps; any of them stops the stepping for good. It pauses while the page is hidden and restarts at 1
  when the card opens again.
- Motion: the new picture slides in a short way and the caption cross-fades (`--dur-enter`, `--ease-out`).
  An actor's motion loops gently while its frame shows, timed in multiples of `--dur-emphasis`. With
  reduced motion: no stepping by itself, no actor motion, no slide; taps, swipes and step buttons still work.
- Screen readers: the stage's picture is `aria-hidden`; a visually hidden ordered list holds all three
  captions; the visible caption doesn't announce itself as it changes.
- Loading: while the GameModes chunk downloads, the card keeps its current loading look; the stage keeps
  its height so nothing jumps.

## Tests

- `site/tests/rules.test.ts`: every game on the board has exactly three frames, no other game has any;
  caption lengths (say and custom) within the limits; every drinking frame (words or picture) has `custom`
  and its picture has no drink; every prop, pose, mark and motion is from the lists; `how` and `howCustom`
  unchanged from main.
- `screens.spec.ts`: the game card screens (`game-card-zh`, `game-card-en`) wait for the strip instead of
  `.game-card-how`, with reduced motion so they rest on frame 1. Those two reference screenshots change:
  say so in the PR (Claude adds the `update-screenshots` label).
- In the visual job, as PR evidence only (not references): 390x844, zh and en, the 真心话大冒险 card on
  each of its three frames, and frame 1 of 谁是卧底, 额头便利贴, 国王游戏, 尤克牌 and 藏在人群里; and one
  with 全家模式 on, showing truth's frame 3 without a drink.

## Done when

All 22 games have their three frames, check and visual are green, the budget is unchanged, and the PR
shows the screenshots above and lists the reference screenshots that changed. Don't merge.
