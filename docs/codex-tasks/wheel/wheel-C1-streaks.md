# wheel-C1: 运气连击 — a line under the result when the wheel is being funny tonight

**Done by the wheel chat on 2026-12-21, another way: don't start it.** The line is on the penalty's stamp instead of under
the wheel, on every phone and the big screen (`withLuck` in `site/src/data/wheel.ts`, tests in `site/tests/wheel.test.ts`).

**When:** after the wheel's deep pass is on main (`site/src/games/wheelUi.tsx` has `WheelStats`, `countLanding`, `WheelRecap`).
**Files:** `site/src/games/WheelOfFate.tsx`, `site/src/games/wheelUi.tsx`, `site/src/games/wheel.css`,
`site/src/online/games/NetWheel.tsx` and screenshots in `site/local-shots/wheel/streaks/`. Nothing else: not the
rules (`site/src/shared/engine/games/wheel.ts`, `protocol.ts`), not `GameShell`, `Resume`, `useTurntable`,
`useNetSpin`, the TV, other games, or the shared styles.
**Branch:** `codex/wheel-c1-streaks`, from main, one PR.
**Command:** in `site/`: `npx tsc --noEmit`, `npx tsx tests/engine.test.ts`, `npx tsx tests/tokens.test.ts`,
`npm run build`, `npx tsx scripts/budget.ts`, then `python3 scripts/net_test.py wheel` with both local servers
running (HANDOFF.md), and the checks below in `npm run dev` at 390×844, in Chinese and in English, with no
console errors. Read `docs/briefs/wheel.md` and `AGENTS.md` first.

The wheel keeps a tally of tonight's landings per person (`WheelStats`, one phone, kept across a reload by
`useKeepProgress`). The result line under the wheel says only the slice. When the wheel is being funny, one
quiet line under it should say so. Nothing else on the screen changes, the stamp stays the loudest moment.

## What to do

1. In `wheelUi.tsx`, a pure function `streakLine(stats: WheelStats, name: string, slice: WheelSliceLike, lang: Lang): string | null`
   with these cases, first match wins, and `null` otherwise (most landings say nothing):
   - the same person's third or later 免罪 tonight (`kind === "safe"`, count ≥ 3): 「{name} 今晚第 {n} 次免罪」/ "{name}'s {n}th Safe tonight" (2nd, 3rd, 4th… in English);
   - the same person's third or later drink in a row (their last three landings all `drink`, by a small `last: string[]` you add to each person's stats, newest last, at most 5 kept): 「{name} 连着第 {n} 把喝」/ "{name} drinks {n} spins in a row";
   - the table's first 全桌喝 tonight: 「今晚第一次全桌喝」/ "First Everyone of the night";
   - the same slice as the previous spin (any spinner), not 再转一次 and not 免罪: 「又是{slice}」/ "{slice} again".
   Count the person's own landings only; a 指定一人喝 counts for the spinner, not the one picked. `countLanding`
   keeps the extra `last` list; `WheelRecap` ignores it.
2. One phone (`WheelOfFate.tsx`): when a spin lands (where `land()` sets the result), work the line out from
   the stats *before* this landing is added, then add it. Show it under the result line as
   `<p className="hint wheel-streak">`, inside the same `motion.div` as the result, with `role="status"`.
   It leaves with the result. With reduced motion nothing new moves.
3. Online (`NetWheel.tsx`): the same line, from a per-phone tally each phone keeps in a `useRef` as it sees
   results arrive (`v.phase` becomes `result`/`pick`/`prompt` with a new `v.result` and `v.turn`): count the
   landing once per `${v.turn}:${v.result}:${revealAt}`; nothing is sent to the table.
4. `wheel.css`: `.wheel-streak { margin-top: calc(-1 * var(--space-1)); }` and nothing that isn't a token.
5. Both languages, every string in `streakLine` in zh and en.

## Check

1. One phone, a wheel of only 免罪 and 喝一口 (write it in 改转盘): spin three times as the same person
   (re-add the others later): the third 免罪 says 今晚第 3 次免罪; the third 喝一口 in a row says 连着第 3 把喝.
2. 全桌喝 the first time says 今晚第一次全桌喝, the second time says nothing.
3. Two 大冒险 in a row (any spinners) say 又是大冒险 the second time. 再转一次 twice says nothing.
4. Reload mid-game: the counts survive (the third Safe after a reload still counts as the third).
5. Online, three phones, the same wheel: the line shows on every phone, the same words.
6. Screenshots of each line, zh and en, in `site/local-shots/wheel/streaks/`.

When it's done: the PR says what it did and which checks it ran; update `docs/briefs/wheel.md` (what was
done and decided) and `docs/status/wheel.md` (one line).
