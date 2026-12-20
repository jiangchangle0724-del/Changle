# T1: the 3D layer draws the board's face itself (behind a flag)

**Files:** `games/been-there/src/client/world3d/print.ts` (new), `games/been-there/src/client/world3d/main.ts`
(the board's `face`, what a frame is given, the frame loop's use of them, the debug hooks; not the
travelers, the town, the dice, the cards, the room), `games/been-there/src/client/ui/World3D.tsx` (what
it hands the layer), `games/been-there/src/client/ui/stage3d.ts` (new fields only),
`games/been-there/src/client/art/RoundBoard.tsx` (only what section 4 needs: no drawing changes),
`games/been-there/src/client/ui/Ride.tsx` (only the calls section 4 names),
`games/been-there/src/client/styles.css` (rules under `.boardwrap.w3d.printed` only, next to the
`.boardwrap.w3d` rules), `games/been-there/tests/print.test.ts` (new),
`games/been-there/tests/e2e/print.spec.ts` (new), `games/been-there/DESIGN.md` (a paragraph in its 3D
part). Nothing else.
**Command:** in `games/been-there`: `npm ci`, `npx tsc --noEmit -p .`, `npx tsx --test tests/*.test.ts`,
`node scripts/build.mjs`, then
`npx playwright test --project=chromium tests/e2e/print.spec.ts tests/e2e/world3d.spec.ts tests/e2e/ride.spec.ts tests/e2e/board.spec.ts`.

Why (Steve, 2026-12-19): on his iPhone in Safari the 3D board lags all game and more during moves,
and it doesn't yet look like the living 3D board he asked for. Today the board's face is the page's
own SVG under a transparent WebGL canvas (433 nodes, city names as glyph outlines). Whenever anything
in that SVG changes, the browser paints all of it again, in WebKit on the CPU at three pixels to
one: during a move, 100 repaints in 48 frames (measured 12-10). And a face the page draws can't be
lit, can't take a shadow properly and ties the camera to what CSS transforms can do. So the 3D
layer draws the face itself. This card is the first stage, behind a flag, so it can be merged and
looked at on real phones before it becomes what players get.

## 1. The flag

`localStorage["bt.w3d.print"] === "1"` turns it on; anything else is today's picture, byte for byte.
`ui/World3D.tsx` reads it once as the layer mounts, passes `print: true` to `mountWorld`, and adds
the class `printed` to `.boardwrap` while the 3D picture shows (beside `w3d`, removed with it). When
the bake fails (section 2) the class never goes on and the layer carries on as today.

## 2. The print: baked once from the board's own SVG (`world3d/print.ts`)

The board's SVG stays the only drawing of the board there is. The print is that drawing as a
picture, made in the page once the 3D layer is up:

- Clone the `.roundboard` SVG. In the clone: the table at rotation 0 (the turning group's own
  `rotate` removed, every label and mark standing as it does at rotation 0), no token, no building,
  no owner's mark (`.om`), no `active`, `mort`, aim or pressed state, no route map or satellite map,
  no `board-shadow` or `board-edge`, and **no label** (section 3 draws those): what is left is the
  printed board, which never changes during a game. Write each remaining node's computed
  presentation onto it (fill, stroke, stroke-width, opacity, font and text properties where there
  are any, gradients kept as `url(#id)` into the clone's own `<defs>`), give the root explicit
  `width`, `height`, `viewBox` and `xmlns`, serialize, load it as an image from a blob URL, draw it
  on a 2048 x 2048 canvas, revoke the URL. (Tried on 12-10 in Chromium and WebKit: 0.2 to 0.4 s,
  the same picture as the page. City names are paths already: no font is needed.)
- The picture covers the board's face exactly: `face` is a disc of radius 498.6 board units, the
  SVG's `viewBox` is -500 to 500 and its rim's radius 498; map the UVs so that a point of the SVG lands on the same board point the
  page's own drawing puts it (check with the travelers' ring, `TOKEN_R`, and the wedges' edges).
- `CanvasTexture`, sRGB, mipmaps, trilinear, anisotropy `min(4, max)`. `face` gets a
  `MeshBasicMaterial({ map, toneMapped: false })` first (the room's light wash and the shadow
  catcher already lie over the board: lighting the print as well darkens it twice). Keep
  `renderOrder` and the depth write, so nothing under the board shows through.
- Never baked again because of what happens in a game (a purchase, a house, a mortgage, a turn).
  Baked again only when the language changes (the labels' atlas, section 3) or the WebGL context
  comes back. The bake runs before the travelers show, in steps that give the page its frames
  (styles, then the image's load, then the draw, then the upload: each in its own task).
- Fails soft: any step throwing, the image not loading in 4 s, or a canvas that reads back empty
  in its middle, and the layer keeps today's transparent face (`printed` never set). Say in the
  debug hook why.

## 3. What isn't print: drawn by the layer, from data

Everything on the board that changes, turns upright or lights up is drawn over the print by the
layer, a few units above the face, depth-tested, not depth-written:

- **Labels** (each space's name, its airport code, its price where the SVG shows one): one atlas
  (1024 x 1024 to start with, padded cells), drawn with Canvas2D from the same outlines the SVG
  uses (`art/boardType.ts`: `ZH_PATH`, `CODE_PATH`, …, with the stroke `art/art.css` gives Chinese
  names), one `InstancedBufferGeometry` of quads: centre on the board, size, atlas rectangle, colour,
  opacity. They stand upright the way the 2D board's do: today `Rig.turn` and `Rig.upright` in
  `art/RoundBoard.tsx` decide which labels stand up and at what angle (all of them at rest, only the
  ones near the camera on a ride); the layer must end up with the same angles for the same camera.
  Pass what it needs through `stage3d.ts` (the table's angle as drawn, and the `near` window when a
  ride sets one); a uniform turns them, not forty matrices.
- **Owners' marks, mortgages**: the layer already has a pin in every owned place, lying flat when
  mortgaged (`world3d/pins.ts`). If the SVG's `.om` mark or `mort` tint shows anything a player
  needs that the pins don't, draw it as instanced quads from `FrameIn.owners`; if not, say so in the
  PR with a picture of each.
- **What lights up**: the space the team on turn stands on (`.sp.active`), the spaces a question is about
  (`aim-glow`, gold, with its flash), a space pressed under a landing step (`pressSpace`): wedge
  shapes with their own opacity, from data handed over in `stage3d.ts` or `FrameIn`, timed as the
  2D ones are.
- **Anything else the SVG shows in 3D mode today** (news marks, a set's glow, …): find them all
  (everything under `.roundboard` that `.boardwrap.w3d` doesn't already hide), and for each either
  draw it or keep its DOM element visible above the print. Put the list in the PR as a table:
  what, where it's drawn now, where with the flag on.

## 4. The page stops painting the board

With `printed` on:

- `.boardwrap.w3d.printed .roundboard` paints nothing: its drawn children `visibility: hidden`
  (taps on spaces must still land: `pointer-events: all` on the wedges, or pick the space from the
  tap's place on the board by arithmetic; either way `board.spec.ts`'s taps pass in 3D mode with
  the flag on). The SVG stays in the page: the layer and the tests still read it.
- The writes into it that only served the eye stop: with the flag on, `Rig.upright` and the
  per-label part of `Rig.turn` do nothing (the layer turns its own labels), and Ride's calls to
  them cost nothing. What positions the layer still reads from the DOM stays correct.
- The canvas stays transparent in this card (the room's far wall and the sky are still the
  page's). An opaque canvas is a later card.

## 5. Tests

- `tests/print.test.ts` (no browser): the UV mapping (four known board points land where the SVG
  has them), the label angles for a given table angle and `near` window against the 2D rule, the
  atlas layout (no two cells overlap, each padded).
- `tests/e2e/print.spec.ts` (Chromium; skip without WebGL): with the flag on and `bt.w3d` = "1",
  (a) `.boardwrap` gets `printed`, the SVG's wedges are not visible, the debug hook reports the bake
  done and how long each step took; (b) the picture at the middle of six named wedges (two of each
  kind of space) has that wedge's colour within a tolerance, read with the layer's existing
  `__w3dLook`/`__w3dSeen` probes, at two table angles; (c) a label's quad stands upright at rest and
  the ones away from the camera lie with the table on a ride; (d) during a whole ride, attribute
  writes under `.roundboard` are counted with a `MutationObserver`: none of them is a label's or a
  space's transform; (e) tapping a space opens its sheet; (f) with the flag off, none of this
  happens and `world3d.spec.ts` passes untouched.
- In the PR: phone-sized pictures (393 x 852) of the board at rest and in the middle of a ride,
  flag off and on, side by side; the bake's times; what the card adds to `world3d.js`.

Done when: the command passes, the flag off changes nothing, and with the flag on a ride plays with
the page painting nothing of the board.
