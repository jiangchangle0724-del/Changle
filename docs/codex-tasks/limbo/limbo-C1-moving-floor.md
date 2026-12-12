# limbo-C1: 跟着动的杆到底了也分出输赢 — on the floor, the loosest follower of a moving bar is out

**When:** now (main has #1396, the fall and standing rules).
**Files:** `site/src/party/limbo/parts.tsx` (only `useFollow`), `site/src/party/limbo/measure.ts` (only a new
pure helper, if you add one), `site/src/party/limbo/Limbo.tsx`, `site/src/party/limbo/NetLimbo.tsx`,
`site/src/party/limbo/TvLimbo.tsx` (only the result headline), `site/src/shared/engine/games/limbo.ts`,
`site/src/shared/protocol.ts` (one optional field on `LimboView`), `site/tests/engine.test.ts`,
`site/tests/limbo-measure.test.ts`, and at the end `docs/briefs/limbo.md` and `docs/status/limbo.md`.
Nothing else: not `scene3d/`, `Stage.tsx`, `coach.ts`, `hype.ts`, `party.css`, `site/worker/`, other games.
**Branch:** `codex/limbo-c1-moving-floor`, from main, one PR.
**Command:** in `site/`: `npm ci`, `npx tsc --noEmit`, `npx tsx tests/engine.test.ts`,
`npx tsx tests/limbo-measure.test.ts`, `npx tsx tests/tokens.test.ts`, `npm run build`,
`npx tsx scripts/budget.ts`. If you can run both local servers (HANDOFF.md), also
`python3 scripts/party_test.py limbo limbo-variants`; if not, say so in the PR (Claude runs them before merging).
Read `AGENTS.md`, `docs/briefs/limbo.md` and `docs/status/limbo.md` first.

## Why

On the floor (the game's lowest bar, `atFloor(level, mode)`), when everyone gets under, the slowest is out
(engine `settle`; one phone, `Limbo.tsx` with `took`). A moving bar (跟着动的杆, `kind === "moving"`) is
skipped: everyone's result comes in together when it stops, so nobody is slowest. In the 跟着动的杆 mode a
table that keeps up never finishes: the bar sweeps 70° to 90° forever. Steve asked on 2026-12-04 that a
game with nobody out keeps going until someone is.

## The rule

On a moving bar at the floor, when everyone kept up, the one who followed it **loosest** is out: the
largest average distance, in degrees, between their lean and the bar, weighted by time, from the moment
the bar starts moving (`MOVE_LEAD_MS` after it opens) until it stops (`moveMs`). Only readings count (a
moment with no reading yet is skipped, not a lean of 0°). Round it to 0.1°.

- Several share the largest gap: all of them are out, unless that is everyone; then nobody is out and the
  game goes on with the next bar (as blind lean does when everyone is equally far off).
- A phone that sent no gap (an older page still open): nobody is out on that bar, as now.
- Not for a real bar (真杆子) or one person alone, as the slowest rule.

## What to do

1. `useFollow` (`parts.tsx`): in `tick`, for every tick with a reading and `ms >= MOVE_LEAD_MS`, add
   `|lean - at| * dt` and `dt` (dt from the previous tick, the interval is 50 ms but don't assume it).
   When the bar stops and they kept up, `onEnd(true, best, gap)` with `gap` the time-weighted mean
   rounded to 0.1 (undefined if no tick counted). The type becomes
   `onEnd: (kept: boolean, deg: number, gap?: number) => void`. If you put the averaging in a small pure
   helper, put it in `measure.ts` and test it in `limbo-measure.test.ts`.
2. Engine (`limbo.ts`): `S` gets `gap?: Record<string, number>`, reset to `{}` wherever `best` is reset
   (`init`, `startLevel`, `again`). In `"pass"`, on a moving bar, when `g.gap` is a finite number ≥ 0,
   `s.gap[pid] = Math.round(g.gap * 10) / 10`. In `settle`, beside the floor branch for the other bars:
   on a moving bar at the floor, with nobody failed, more than one alive and a gap from each of them,
   take everyone with the largest gap; if that isn't everyone, they are out (`s.out`, `api.fx("out", …)`,
   penalty `sip` with
   「林波舞：杆子到底了，跟得最松（平均差 X°）的出局」 / "Limbo: the bar's on the floor, the loosest follower is out (X° off on average)",
   delay 600 like the others); otherwise `api.fx("level")`. Then the game ends or goes on exactly as after
   the slowest rule. `view` returns `gap: s.gap ?? {}`.
3. `protocol.ts`: `LimboView` gets `gap?: Record<string, number>` (optional: a rooms server from before
   this change sends none).
4. Online phone (`NetLimbo.tsx`): the follow callback sends `{ deg, gap }` with a pass. In the list, the
   one out by this rule (passed and out, on a moving bar) reads 「跟得最松，出局」 / "Loosest, out"
   (the others still read 「最慢，出局」 / "Slowest, out"). The floor note under the list, on a moving bar:
   「杆子到底了：都跟住的话，跟得最松的出局……」 / "The bar's on the floor: if everyone keeps up, the loosest follower is out…".
   The rules text: where it says the bar stops at 90° and the slowest is out, add that on a moving bar
   it's whoever followed it loosest, in both languages.
5. One phone (`Limbo.tsx`): keep each person's gap from `useFollow`'s `onEnd` beside `took`. At the floor
   on a moving bar, everyone kept up, not a real bar and not alone: the largest gap is out, ties as above.
   The note: 「杆子到底了，都跟住了：{name} 平均差 {x}°，跟得最松，出局」 /
   "The bar's on the floor and everyone kept up: {name} was {x}° off on average, the loosest, and is out"
   (several names joined as the file already joins names). The rules text as in step 4.
6. TV (`TvLimbo.tsx`, the 大屏 chat's file: mark your edit `// (林波舞对话 via Codex, 2026-12-12)`): the
   result headline that says 「全都过了！{names} 最慢，出局」 says on a moving bar
   「全都跟住了！{names} 跟得最松，出局」 / "Everyone kept up! {names} followed it loosest: out".
   (At `result`, `v.bar` is still the bar just played.)
7. Everything a player reads in Chinese and English; no new colours or sizes.

## Tests

`engine.test.ts`, next to `limbo: the bar goes down to the floor…`: in 跟着动的杆 mode at the floor,
three players all pass with gaps 1.2, 3.4 and 2.0: the 3.4 one is out and the penalty line says 3.4°;
all three 2.0: nobody out, the game goes on; one of them sends no gap: nobody out. Party mode at the floor
on a moving bar works the same. A gap sent with a pass on a non-moving bar is ignored.
`limbo-measure.test.ts` for the helper, if you made one (uneven tick lengths, no-reading ticks skipped).

## Done when

The commands pass, the PR says what it did and pastes their output, and `docs/briefs/limbo.md`
(「定过的事」: the rule and why; remove the 「还剩什么」 bullet about 纯「跟着动的杆」) and
`docs/status/limbo.md` (one line) are updated.
