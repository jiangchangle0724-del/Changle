# T2: houses and hotels as instances, one dust pool

**Files:** `games/been-there/src/client/world3d/town.ts` (new: the `Town` class and what builds a
house, a hotel and their dust move here from `main.ts`), `games/been-there/src/client/world3d/main.ts`
(only the lines that made and used them: an import and the calls), `games/been-there/tests/town3d.test.ts`
(new), `games/been-there/tests/e2e/world3d.spec.ts` (only if a debug field's name has to follow; the
tests' meaning stays), `games/been-there/DESIGN.md` (the sentence about buildings in its 3D part).
Nothing else.
**Command:** in `games/been-there`: `npm ci`, `npx tsc --noEmit -p .`, `npx tsx --test tests/*.test.ts`,
`node scripts/build.mjs`, then
`npx playwright test --project=chromium tests/e2e/world3d.spec.ts -g "房子"`.

Why: every house is four meshes (walls, roof, door, window) and a hotel three (a body with six
materials, a top, a sign), each drawn twice a frame (the picture, and the lamp's shadow map). Twenty
houses are 80 draw calls and 80 more for shadows, on a phone that has 285 in all with an empty
board. And every puff of building dust is ten meshes with ten cloned materials, made as it starts.
A developed board should cost what an empty one does.

## 1. One geometry a kind, instanced

- A whole house is one `BufferGeometry` (walls, roof, door, window merged, their colours as vertex
  colours or one small atlas; the lit window keeps its glow: an emissive vertex colour or a second
  tiny instanced mesh of windows, whichever keeps the look). All houses on the board are one
  `InstancedMesh`. Hotels the same: one geometry (the body's six faces, top, sign), one
  `InstancedMesh`; the owner's colour on the sign and awning comes from `instanceColor` (or an
  instanced attribute) instead of a material per hotel.
- `count` is how many stand; capacity for a full board (four houses on every city, a hotel on
  every city), made once. `instanceMatrix.needsUpdate` only in a frame where one of them moved
  (the 450 ms overshoot as a house arrives, staggered; the bounce when rent is paid; a house
  leaving): a town at rest sends nothing to the graphics card (count what is sent, as
  `world3d/pins.ts` does with `sent`).
- They cast and receive shadows as now. The arriving and leaving animations, the stagger, the rent
  bounce, where each house of a lot stands and how a hotel replaces four houses stay exactly as
  they are: move the arithmetic, don't redo it.
- The dust: one pool for all puffs (a `Points` cloud or one `InstancedMesh` of ten-times-a-few
  motes), made once with one material; a puff takes motes from the pool and gives them back.
  Nothing is allocated when a house goes up.
- The debug hook `window.__w3dTown` keeps its shape (`at`, `n`, `standing` for each lot):
  `world3d.spec.ts` reads it.

## 2. Tests

- `tests/town3d.test.ts` (no browser, like `tests/pins3d.test.ts`): a lot of three houses puts three
  instances where the old code put three groups (compare positions and scales after the arrival has
  played out, to a hundredth of a unit); a hotel replaces four houses; a house sold leaves; nothing
  is sent while nothing moves and something is sent in every frame of an arrival; the dust pool
  never grows.
- In the PR: a picture of Cairo with three houses, Cape Town with two and Mexico City with a hotel
  (the `world3d.spec.ts` test "立体棋盘上的房子" sets that board up), before and after, and the frame's
  draw calls (`renderer.info.render.calls`) on that board, before and after.

Done when: the command passes, the pictures match, and that board's draw calls fall by what the
buildings cost before: about 40 (five houses and a hotel are 23 draws, twice over with the shadow
map; after, a draw for the houses and one for the hotels, twice over).
