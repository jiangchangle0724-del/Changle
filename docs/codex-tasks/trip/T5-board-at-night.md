# T5: the board at night

**Files:** `games/been-there/src/client/world3d/night.ts` (new: the street lamps and their pools of
light), `games/been-there/src/client/world3d/town.ts` (the windows' glow), `games/been-there/src/client/world3d/pins.ts`
(the heads' glow), `games/been-there/src/client/world3d/main.ts` (only: making the lamps, and handing
the three of them how dark it is each frame, next to where `room.update` is called),
`games/been-there/tests/night3d.test.ts` (new), `games/been-there/tests/town3d.test.ts` and
`tests/pins3d.test.ts` (their new cases), `games/been-there/tests/e2e/world3d.spec.ts` (one new test),
`games/been-there/DESIGN.md` (a paragraph in its 3D part). Nothing else.
**Command:** in `games/been-there`: `npm ci`, `npx tsc --noEmit -p .`, `npx tsx --test tests/*.test.ts`,
`node scripts/build.mjs`, then
`npx playwright test --project=chromium tests/e2e/world3d.spec.ts tests/e2e/print.spec.ts`.

Why (Steve, 2026-12-19 and 12-20): the board should feel like a living miniature world, as in his
video. The room already goes from afternoon to night to morning over a game's 24 minutes
(`world3d/room.ts`: `lamp` is 0 by day and 1 under the lamp at night), but on the board nothing
answers it: at night it is the same board in dimmer light. A miniature city at night is its lights.
Measured on his iPhone on 12-20 the 3D board runs at 60 frames a second with room to spare (script
3 ms a frame), and since #1736 a phone looks at the table from 38 degrees, so small things on the
board have sides and can be seen.

All of it is glow, none of it a light: no new light sources, no new shadow casters, no new pass
over the whole picture. Emissive colour and a few additive quads. Two instanced draws at most for
section 1, none added by sections 2 and 3.

## 1. Street lamps round the ring (`world3d/night.ts`)

- Forty small lamps, one on each line between two spaces, standing just inside the spaces' inner
  edge (`RI` in `art/RoundBoard.tsx` is 342; the travelers' ring is 294: keep clear of both, about
  336), a post and a head, the post the colour of the board's brass rim, no taller than a house
  (`world3d/town.ts`). One `InstancedMesh`. They are there by day too, unlit: part of the board.
- As the room's lamp comes on (`lamp` rising through about 0.2 to 0.6) they light one after another
  round the ring, from the Departure space onward, the whole ring in two seconds; in the morning
  they go out the same way. Lit, a head glows warm (emissive, the lamp's own colour from the room's
  palette) and lays a soft pool of light on the board under it (one instanced additive quad with a
  radial texture made in code, about a space wide, faint: the names stay readable under it).
- Nothing is sent to the graphics card while nothing changes (count what is sent, as
  `world3d/pins.ts` does with `sent`): by day and by full night the lamps cost their two draws and
  no uploads.

## 2. Windows (`world3d/town.ts`)

The houses' and hotels' windows glow with the night: dark by day, warm at night, each building
coming on at its own moment across the dusk (from its place round the ring, so a street lights up
along itself), a hotel's windows a little after its sign. The glow is already an attribute of the
merged geometry (`finish`): scale it with the night in the shader (one uniform), not per instance.

## 3. Pins (`world3d/pins.ts`)

At night a pin's head glows faintly in its owner's colour (emissive, about a third of its colour at
full night; a mortgaged pin, lying flat and grey, doesn't): who owns what stays readable in the
dark.

## 4. Tests

- `tests/night3d.test.ts` (no browser): where the forty lamps stand (on the lines between spaces,
  at their radius); which are lit for a given `lamp` and time (none by day, all at night, the wave
  in order and over in two seconds, the same going out); nothing sent while nothing changes.
- `tests/town3d.test.ts`, `tests/pins3d.test.ts`: the glow for a given night (0 by day; a mortgaged
  pin never).
- `tests/e2e/world3d.spec.ts`, one test (`bt.w3d` = "1", `LIGHT`, the day set with
  `window.__w3dDay` as the room test does): by day no lamp is lit and the picture at a lamp's pool
  is the board's own colour; at night all forty are lit (a debug field) and that spot is brighter
  and warmer than by day; no drawing program is made after the layer is up (the test "开场不卡" still
  passes: everything new is in the scene when the programs are asked for).
- In the PR: phone-sized pictures (393 x 852) of the board with three houses and a hotel on it at
  noon, at dusk with the wave half way round, and at night; the frame's draw calls before and after.

Done when: the command passes, and at night the board reads as a small town with its lights on.
