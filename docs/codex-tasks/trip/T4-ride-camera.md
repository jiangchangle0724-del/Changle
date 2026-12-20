# T4: the move's camera looks where the traveler is going, and feels the landing

**Files:** `games/been-there/src/client/ui/Ride.tsx` (the camera of a first-person move, `cam ===
"fp"`, and the big screen's, `cam === "tv"`: the poses and how they blend; not the beats, the dice,
the departures board, the stamp), `games/been-there/src/client/ui/rideCam.ts` (new: the arithmetic
below as pure functions), `games/been-there/tests/rideCam.test.ts` (new),
`games/been-there/tests/e2e/ride.spec.ts` (only if a camera number a test reads has to follow, with
the reason in the PR), `games/been-there/DESIGN.md` (the paragraph on the move's camera). Nothing else.
**Command:** in `games/been-there`: `npm ci`, `npx tsc --noEmit -p .`, `npx tsx --test tests/*.test.ts`,
`node scripts/build.mjs`, then
`npx playwright test --project=chromium tests/e2e/ride.spec.ts tests/e2e/world3d.spec.ts tests/e2e/print.spec.ts`.

Why (Steve, 2026-12-19): the picture should move like the game in his video: a camera that takes
part in the move. Today the move's camera pushes in, holds one pose while the table turns under the
traveler, and pulls out. It never looks ahead, and the landing, the moment of a move, passes
without it.

The beats don't change: `BEAT` and `timesFor` in `ui/ridePlan.ts` say when everything happens, the
tests in `tests/ride.test.ts` and `tests/e2e/ride.spec.ts` hold them, and every screen plays a move
on the same clock. This card changes only where the camera is at each moment. One camera movement
at a time, as DESIGN.md says. With reduced motion a move has no camera at all, as now.

## 1. Looking ahead

On the walk the table's angle follows a point ahead of the traveler instead of the traveler: 0.6 of
a space ahead while it walks, easing from 0 over the walk's first space and back to 0 over its
last, so it sets off from, and lands at, the middle of the picture as today. The 3D traveler walks
by `stride` (`ui/ridePlan.ts`); the camera's point is `lin` plus the lead. A walk of one space has
no lead. The turn still never exceeds the 60 degrees a second the tests allow.

## 2. Arriving

- Over the walk's last space and a half the camera comes 6% closer and 3 degrees lower, and is
  there, still, when the traveler lands: the stamp comes down in a picture that isn't moving.
- As the stamp lands (`T.land`) the picture takes the knock: down 3 CSS px and back in 160 ms, once
  (a phone's buzz and the stamp's sound are at the same moment already).
- The pull-out that follows starts from that closer pose, takes the time it takes today, and ends
  where it ends today.

## 3. The big screen

The same looking ahead and the same arrival, at half the amounts (a room watches it from across
the table).

## 4. Tests

- `tests/rideCam.test.ts`: the lead as a function of where the walk is (0 at both ends, 0.6 in the
  middle of a long walk, none on one space, the sign following the direction walked), the arrival's
  closeness and lowering (0 before, full at the landing, monotonic), the knock (0 outside its 160 ms,
  3 px at most, back to 0).
- `tests/e2e/ride.spec.ts` and `world3d.spec.ts` pass as they are: when the decision comes back,
  where the token is when the move is over, the table's angle at rest afterwards.
- In the PR: stills of a six-space move at five moments (the push, a third of the way, the last
  space, the landing, pulled out), phone size, before and after.

Done when: the command passes, and on a six-space move the traveler is seen walking toward the
part of the board it is going to, and the landing is the stillest, closest picture of the move.
