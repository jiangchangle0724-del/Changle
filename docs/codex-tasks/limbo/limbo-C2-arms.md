# limbo-C2: 一排人张开的手臂不再穿过旁边的人 — arms stop going through the neighbours

**When:** now. Independent of limbo-C1 (no file in common).
**Files:** `site/src/party/limbo/scene3d/figure.ts`, `site/src/party/limbo/scene3d/world.ts`,
`site/tests/limbo-figure.test.ts`, and at the end `docs/briefs/limbo.md` and `docs/status/limbo.md`.
Nothing else: not `measure.ts`, `parts.tsx`, `Stage.tsx`, `Scene3D.tsx`, the pages, the engine.
**Branch:** `codex/limbo-c2-arms`, from main, one PR.
**Command:** in `site/`: `npm ci`, `npx tsc --noEmit`, `npx tsx tests/limbo-figure.test.ts`,
`FULL=1 npx tsx tests/limbo-figure.test.ts` (slow: every place and every way under; paste its summary
lines), `npx tsx tests/engine.test.ts`, `npm run build`, `npx tsx scripts/budget.ts`. If you can run both
local servers and Chromium (HANDOFF.md), also `python3 scripts/limbo3d_check.py online`; if not, say so in
the PR (Claude runs it before merging).
Read `AGENTS.md`, `docs/briefs/limbo.md` (「定过的事」 on the 3D stage) and `docs/status/limbo.md` first.

## Why

On the 3D stage everyone in the game stands in one row under the bar (`placesFor(n)`: 0.9 m apart for
two, 0.5 m for three, 0.42 m for four, 0.31 m for five; six and more in two rows, the odd places
`ROW_BACK` behind). In the lean pose the arms go out for balance, `24 + 58 * k` degrees from the body
(`leanPose`, k = lean / 90), so neighbours' arms go through each other's chest, neck and head. Measured
on main with the test's own sample points (every 4 cm), everyone in the lean pose at the same lean,
closest point of one figure to a neighbour:

- two: 60° 0.8 cm (a left hand in the other's chest), 75° 0.4 cm (in the head), 90° 0.2 cm;
- three: every lean 0.3 to 0.8 cm (a hand or forearm in the neighbour's chest or neck);
- four: 0.1 to 0.3 cm;
- five: also feet and thighs, 0.1 to 0.3 cm (the row is that tight; not this card's to fix).

## The rule

An arm that faces a neighbour in the same row comes in, the way `planPass` already brings in the arm
next to a stand: as far as it takes and no further. Every point of that arm (upper arm, forearm, hand)
stays at least `ARM_CLEAR = 0.02` m short of the midline between the two figures' places (world x,
halfway between the two slots). The row's end figures keep their outer arm out (the stands are handled
as now). An arm that isn't clear even all the way in (tuck 1) stays all the way in; with five or more in
a row bodies touch anyway, and that stays as it is (say so in the brief).

## What to do

1. `figure.ts`: a table built once, lazily (like `measured()`): for every whole degree of lean 0 to 90
   and tuck 0, 0.25, 0.5, 0.75 and 1, how far each arm reaches sideways: world x relative to the
   figure's own x, the figure turned `FACE` as the stage turns it, from the parts the stage draws.
   A helper `tuckFor(deg, side, room)` gives `[left, right]` tucks that keep each arm within
   `room[i] - ARM_CLEAR` (`room[0]` on the left, `room[1]` on the right, `Infinity` for no neighbour),
   interpolating the table, never less than what `leanPose` already tucks for a tilt (`lying`).
2. The figure's room, `[left, right]` in metres from its slot to the midline on each side, worked out in
   `world.ts` `reslot()` from the places: neighbours in the same row only (for n > 5 the front row is the
   even places and the back row the odd ones, and a row's neighbours are the next ones in it). Pass it to
   `targetFor` and `planPass` (a new argument, or on `FigureState`: your choice, keep it small).
3. `targetFor` "lean": `leaning(st.lean, st.side, 0, tuckFor(st.lean, st.side, room))`. `planPass`: the
   arm toward a neighbour comes in at least as far as `tuckFor` says as well as for a stand (the larger).
4. "idle", "pass" (arms up after going under), "fail" (sitting) and "fall" (on the back): measure them in
   the test (below); change one only if an arm goes into a neighbour, and then the same way.
5. Nothing searched per frame: the table is built once, and a frame only looks it up.

## Tests (`limbo-figure.test.ts`, a new section)

- For n = 2, 3 and 4 (with `FULL=1`: 2 to 6, and 15), every lean 0 to 90 in steps of 5 (`FULL=1`: every
  degree), everyone in the lean pose at that lean with their room: the closest point of any arm of one
  figure to any point of a same-row neighbour is at least 1 cm. For n ≥ 5 print the closest and don't fail.
- A pass under bars at 40° and 75° next to a neighbour standing in the lean pose, frame by frame as
  `goUnder` does: never closer than 1 cm.
- "idle", "pass", "fail" and "fall" next to a neighbour in the same pose: at least 1 cm for n ≤ 4.
- Every existing section still passes (bar, stands, floor, falls).

## Check

Three phones at 40° and at 80° (`limbo3d_check.py` pictures, or the page with `window.__limboGl = true`):
the inner arms come in, the end figures' outer arms stay out. Put the pictures in the PR.

## Done when

The commands pass and their output is in the PR, and `docs/briefs/limbo.md` (「定过的事」: the arms rule
and why; 「还剩什么」 and 「没管的」: take out 一排人张开的手臂互相穿过, keep a line that five or more
still touch) and `docs/status/limbo.md` (one line) are updated.

## Clarification (2026-12-12, after the first run stopped)

All the way in (tuck 1) still touches for three and four in a row: the figures face 24° off the row
(`FACE`), so leaning back moves a body toward its right-hand neighbour, and 0.5 m apart or less a tucked
hand or forearm grazes the neighbour's hip or chest (measured: 0.2 to 0.7 cm at every lean for three,
0.1 to 0.4 cm for four; for two, 15.5 cm or more). That is accepted: the spacing and the row stay as they
are, and grazing is far better than an arm through a head. So:

- Measure each arm's room across the figures' own sideways axis (perpendicular to `FACE`), not along
  world x: side by side, two figures are about 0.91 times the slot gap apart that way.
- Tests: n = 2: at least 1 cm at every lean and every frame of a pass, as written above. n = 3 and 4: at
  each lean print the closest, no failure, but every arm that faces a neighbour there must be all the way
  in (tuck 1, the most it can do). n ≥ 5: print only.
- The rest as written above; say in the brief that three or more still graze.
