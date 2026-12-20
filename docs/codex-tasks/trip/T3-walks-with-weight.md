# T3: every walk on the 3D board is a stride, and a traveler has weight

**Files:** `games/been-there/src/client/stride.ts` (new: `stride` moves here from `ui/ridePlan.ts`,
which re-exports it), `games/been-there/src/client/world3d/gait.ts` (new: the arithmetic of section
2, no three.js), `games/been-there/src/client/world3d/main.ts` (the `Traveler` class and the part of
the frame loop that places travelers; nothing else), `games/been-there/src/client/ui/stage3d.ts` (one
new field), `games/been-there/src/client/art/RoundBoard.tsx` (the token-walk effect publishes what it
plays, section 1; no drawing changes), `games/been-there/src/client/ui/World3D.tsx` (hands it on),
`games/been-there/src/client/world3d/sparks.ts` (one new kind of puff, if section 2 needs it),
`games/been-there/tests/gait.test.ts` (new), `games/been-there/tests/ride.test.ts` (the import only),
`games/been-there/tests/e2e/world3d.spec.ts` (one new test), `games/been-there/DESIGN.md` (the
paragraph "A traveler on foot doesn't hop"). Nothing else.
**Command:** in `games/been-there`: `npm ci`, `npx tsc --noEmit -p .`, `npx tsx --test tests/*.test.ts`,
`node scripts/build.mjs`, then
`npx playwright test --project=chromium tests/e2e/world3d.spec.ts tests/e2e/ride.spec.ts tests/e2e/print.spec.ts`.

Why (Steve, 2026-12-19): the picture should move like the game in his video. Measured on his iPhone
on 12-20 the 3D board now runs at 60 frames a second (1 to 2% of frames late), so what is left is
how things move. On a phone's own move a traveler walks in one stride (`stride`, #1679). But most
moves a player watches are another team's: there the 3D traveler follows the 2D token, which hops a
space at a time, so a person still stops and starts at every space. And a person arriving has no
weight: it glides to a halt.

## 1. Every walk is a stride

- `art/RoundBoard.tsx` plays a token's walk in its layout effect (`moves`: `seat`, `from`, `delta`,
  `start`, `per`, `straight`, `fan`, `ring`). It publishes each walk that isn't `straight` in
  `stage.walks` (a `Map` by seat: `{ from, delta, start, per, fan, ring }`, `start` on
  `performance.now()`'s clock) as it starts playing it, and removes it when that token's walk is
  over (and on unmount). The 2D token's own hops don't change.
- `ui/World3D.tsx` hands the map on in `FrameIn`. In `world3d/main.ts`, a traveler whose seat has a
  walk there, and no ride, stands at `angleOf(from + sign(delta) * stride(k, |delta|)) + fan` on the
  ring `ring`, `k = (now - start) / per`, taken onto it and handed back to the token's own place the
  way a ride does it (`RIDE_ONTO`, and the eased follow after). A two-part walk (`via`, then a
  flight) is two entries in turn; a flight stays as it is today (the traveler follows the token,
  lifted).
- `window.__w3d` gives, for a traveler on a walk or a ride, `walk: { k, steps, from, dir }` (null
  otherwise), so a test can say where it should be.

## 2. Weight (`world3d/gait.ts`, used by `Traveler`)

All of it eased, none of it with reduced motion (the 3D board is off then anyway), all of it small:
this is a person on a board, not a cartoon.

- **Into the walk**: the body pitches forward with its speed, up to 7 degrees at a run, and back by
  up to 4 as it brakes, settling in about 0.3 s without swinging past more than once.
- **Round the ring**: it banks toward the middle with its speed, up to 4 degrees.
- **Arriving**: when a walk or a ride of a space or more ends, the body dips (down 5% of its height
  over 90 ms, back up over 220 ms, slightly past and settling), the coloured base under it swells
  to 1.12 and back in 300 ms, and a ring of dust the colour of the board's paper leaves its feet
  (the sparks system, a dozen motes, gone in half a second). Once a walk, on its last space only.
- **On the ground**: a soft dark patch under each traveler (one instanced draw for all of them, a
  radial texture made in code), under the base, a little toward the side away from the lamp. It is
  there at every quality step, also where the shadow map is off; it shrinks and fades as a traveler
  is lifted (a flight, a hop over 30).
- Nothing here may make a traveler's feet come above its hips (`watchFold`, the test "每个旅行者做动作")
  or change where it stands.

## 3. Tests

- `tests/gait.test.ts`: the pitch for a speed and a braking, the settle (never past twice), the
  bank, the arrival's dip and swell as functions of time (start and end at rest, the deepest point
  where it should be), the patch's size and strength for a lift.
- `tests/e2e/world3d.spec.ts`, one test in the demo (`bt.w3d` = "1", `LIGHT`): after the phone's own
  move, a computer team moves. While it does, every frame's `__w3d` entry for that seat has `walk`,
  and its place on the board is where `stride(k, steps)` puts it (within a third of a space, read in
  the same frame), on its ring (within 6 units), never going back; when it is over `walk` is null
  and the traveler stands where its token is. And each traveler arrived exactly once a walk (a
  counter in the debug entry).
- In the PR: two short recordings or four stills each of another team's walk before and after
  (phone size, 393 x 852), and of an arrival.

Done when: the command passes, another team's traveler crosses six spaces without stopping, and an
arrival reads as a person putting their weight down.
