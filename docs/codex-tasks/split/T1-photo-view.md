# T1: a receipt's photo, seen whole: pinch, pan, double tap, swipe away

**Files:** `site/src/split/zoom.ts` (new), `site/src/split/PhotoView.tsx` (new),
`site/tests/split-zoom.test.ts` (new), `site/src/split/Photos.tsx`, one block of rules in
`site/src/split/split.css`, a block of words in `site/src/split/words.ts`, and one line in
`.github/workflows/site.yml` (run the new test, after `tests/split-gesture.test.ts`).
**Command:** `npx tsx tests/split-zoom.test.ts`, then `npx tsx tests/split-screens.test.ts`, then
everything CI runs (README).
**Starts from:** `site/src/split/gesture.ts` and `site/src/split/move.ts`. Read both first and use
them; don't change them and don't write the same arithmetic again.

## What there is today

On 记一笔, the photo button opens the photos sheet (`PhotosSheet` in `Photos.tsx`): the expense's
photos as tiles. Tapping a tile swaps the sheet's inside for that photo as wide as the sheet
(`Whole`), the title says 第 2 张，共 3 张, and the footer has 删除这张. To read a receipt's small
print, people zoom the whole page with two fingers. That is the part to replace.

## What to build

Tapping a tile opens the photo over the whole screen, and it behaves like a phone's own photo
viewer. The sheet underneath keeps showing the tiles; `Whole` and the sheet's "seen whole" state go.

`PhotoView` is a `<dialog>` of 两清's own (class `split-view`), opened with `showModal()` and
rendered through `createPortal(…, document.body)`, so it sits above the sheet. Night colours: the
backdrop is `var(--color-bg)`. On an iPhone it is kept on the screen with
`useScreenAnchor(ref, open)` from `../ui/screenAnchor` (the default: it covers the screen). The
phone's back button closes it (`useBackCloses`, as `PhotosSheet` does today for the photo seen
whole), and so does Esc. When it closes, focus goes back to the photo's tile.

On it, top to bottom:

- A bar: a close button (lucide `X`) at the start, `2 / 3` in the middle when there is more than one
  photo, 删除这张 as an icon button (lucide `Trash2`, same action as today's footer button) at the
  end. Use `Button tone="icon"` from `../ui/Button` for both buttons.
- The frame: the rest of the screen. The photo is fitted inside it (`object-fit: contain` is not
  enough once it moves: size the `<img>` to the fitted size and move it with `transform`).
  `touch-action: none` on the frame, so the page never zooms or scrolls under the fingers.
- A PDF has no picture to zoom: it keeps today's button that opens it in the phone's own viewer
  (`photoOpen`), centred in the frame. A photo still loading shows the loading tile; a missing one,
  the `photoMissing` line, as today.

### What the fingers do

`scale` 1 is the photo fitted to the frame. All of this is pointer events (`pointerdown`,
`pointermove`, `pointerup`, `pointercancel`, with `setPointerCapture`), for touch, mouse and pen.

| Fingers | When | What happens |
| --- | --- | --- |
| Two | always | Pinch. The point under the middle of the two fingers stays under it, and the photo moves with them. While held, `scale` may go a little under 1 and over `MAX` (4) with the rubber band; let go, it springs to between 1 and `MAX`, and to within its bounds. |
| One, dragging | `scale` > 1 | Pan. Past an edge it rubber-bands (`banded`). Let go, it carries on by its `coast` and springs to rest inside its bounds. |
| One, dragging down | `scale` is 1 | The photo follows the finger down and shrinks a little (to 0.85 at half the frame's height), and the backdrop fades with it. Let go: `leaves(dy, speedY, frameHeight / 2)` closes the viewer (the photo goes on down, `leave`); otherwise it springs back (`settle`). Up is rubber only. |
| One, dragging across | `scale` is 1, more than one photo | The photo follows the finger. Let go: `leaves(|dx|, speed that way, frameWidth / 2)` shows the next photo (dragged toward the start) or the previous one (toward the end), which comes in from that side over `--dur-enter`; otherwise it springs back. At the first and last photo that way is rubber only. |
| One, double tap | always | Two taps within 300 ms and 24 px of each other. Fitted: zoom to `DOUBLE` (2.5) with the tapped point staying under the finger (then within bounds). Zoomed: back to fitted. Animated with `settle`. |
| Mouse | always | Wheel with Ctrl (and a trackpad's pinch, which arrives as that): zoom about the pointer. Drag pans when zoomed. Double click as double tap. |

Which way a one-finger drag at `scale` 1 goes is decided once, by `axis(dx, dy)`, and kept until
the finger lifts.

Keys, with the viewer focused: `+` and `-` zoom about the centre, `0` fits, arrow left and right
show the previous and next photo, Esc closes.

With 减弱动态效果 on (`reduced()` from `../lib/motion`): everything still follows the fingers, and
nothing travels after they lift; `settle` and `leave` already do that.

## The arithmetic: `zoom.ts`

Plain numbers, no page, like `gesture.ts`. Places are pixels from the frame's centre.

```ts
/** How a photo is shown: its size (1: fitted to the frame) and how far its centre is from the frame's. */
export type View = { scale: number; x: number; y: number };
export const FIT: View = { scale: 1, x: 0, y: 0 };
export const MAX = 4;
export const DOUBLE = 2.5;

/** The frame's size, and the photo's when fitted (scale 1). */
export type Box = { fw: number; fh: number; pw: number; ph: number };

/** The photo's size when fitted to a frame: as big as goes in whole, its shape kept. */
export function fitted(naturalW: number, naturalH: number, fw: number, fh: number): { pw: number; ph: number };

/** Two fingers: their middle and how far apart they are. */
export type Grip = { x: number; y: number; d: number };

/** The view after two fingers went from `from` to `to`: the point of the photo that was under their middle still is. Not limited: `shown` and `settled` do that. */
export function pinch(v: View, from: Grip, to: Grip): View;

/** How far the photo's centre may be from the frame's at this scale, each way: its edges never come inside the frame's, and a side shorter than the frame stays centred (0). */
export function bounds(scale: number, box: Box): { x: number; y: number };

/** The view as drawn while fingers hold it: scale and place rubber-banded past their limits (`banded`), never jumping at a limit. */
export function shown(v: View, box: Box): View;

/** Where a let-go view comes to rest: scale between 1 and MAX (about the frame point `about`, so the photo doesn't slide as it shrinks back), place within bounds. */
export function settled(v: View, box: Box, about?: { x: number; y: number }): View;

/** A double tap at `at`: from fitted, DOUBLE with that point of the photo staying put, then within bounds; from anything else, FIT. */
export function doubleTap(v: View, at: { x: number; y: number }, box: Box): View;
```

Add what else you need (zoom about a point for the wheel and the keys, for one).

## Words

Both languages, in a block of their own at the end of `W` in `words.ts`, short and plain. At least:
the viewer's name for a screen reader (`photoViewLabel`: 照片 / Photo), the close button
(`photoViewClose`), previous and next photo for a screen reader's rotor if you add buttons for
them, and a line read out when the photo changes (reuse `photoNth`). Every word must be used, and
its two languages must differ (`tests/split-screens.test.ts`).

## The tests: `tests/split-zoom.test.ts`

Plain tsx like `tests/split-gesture.test.ts` (`ok` lines, exit 1 on a failure). At least:

- `pinch`: fingers apart twice as far about the frame's centre doubles `scale` and leaves x, y at 0;
  about any other point, that point of the photo stays under the fingers' middle (check with 1,000
  random views and grips: map the middle back through the old view and forward through the new
  one, and it is where `to` is); moving both fingers without changing their distance only moves it.
- `bounds`: a photo narrower than the frame can't move sideways at scale 1; at scale 2 it can, by
  half of what sticks out; never negative.
- `shown`: inside the limits it is the view itself; past them it is closer to the limit than the
  view is; it never jumps as the view crosses a limit (step across in 0.01s).
- `settled`: always within 1..MAX and within `bounds`; a view already there is unchanged; shrinking
  back from under 1 lands on `FIT` exactly.
- `doubleTap`: from `FIT` at the centre gives DOUBLE at 0, 0; at a corner the tapped point stays
  put unless `bounds` says otherwise, and then the result is within `bounds`; from a zoomed view,
  `FIT`.
- `fitted`: a tall photo in a wide frame touches top and bottom; a wide one, the sides; shape kept.

## Rules the screens check (`npx tsx tests/split-screens.test.ts`)

- No Chinese in code outside `words.ts` (comments may have it). No colours and no `style={…}` in
  `.tsx`: what follows a finger is set from code (`el.style.transform = …`), everything else is a
  class.
- `split.css`: lengths, timings and font sizes are tokens (`var(--…)` from
  `src/styles/tokens.css`); class names are `split-…`, `is-…` or `ui-…`; a rule under
  `@media (prefers-reduced-motion: reduce)` for anything of yours that animates by CSS.
- Every button is at least `--tap` each way.

## Done when

- The command passes, with the test's output in the PR, and so does everything CI runs.
- `Whole` is gone, `PhotosSheet` no longer has a "seen whole" state, and nothing else in
  `Photos.tsx` changed its behaviour (tiles, adding, signing in, the notes in the footer).
- The PR says, in a few lines, what each gesture does and anything on this card you did
  differently and why. Claude Code checks it in a browser with made-up touches before merging; you
  don't need to.
