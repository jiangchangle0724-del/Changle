# T22: 抓得住的面板: a sheet follows the finger from the moment it opens, and never jumps when it goes

**Files:** `tools/tuan/src/client/ui/common.tsx` (only `Sheet`'s pull handlers, lines 502–535 at `a76b7ad8`, and
`sinkAway`, line 592), `tools/tuan/tests/e2e/flow.spec.ts` (new tests at its end). Nothing else: no CSS, no markup,
no new dependency.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: an animation audit (Emil Kowalski's gesture rules: "never use a keyframe animation on anything a gesture can
touch") found three places where a sheet stops following the person. Every sheet in the tool (the cart, an item,
a merchant's forms: 30-odd of them) uses this one component, so the fix is in one place.

How a sheet moves today, and keep all of it: it rises with the keyframes `sheet-up` (`styles.css:498`, 400ms,
`--ease-out`); its top (`.sheet-top`, `touch-action: none`) can be pulled down; let go past a fifth of its height,
or flicked, it closes; short of that it settles back over `--dur-enter` with `--ease-out`. Closing never waits: the
real sheet goes at once and a copy of it sinks away (`sinkAway`, keyframes `sheet-down` with only a `to`, 150ms).
Those decisions stay (the fifth, the copy, the curves, the durations).

## 1. A pull that starts while the sheet is still rising takes it from where it is

Now: `onPullMove` writes `el.style.transform`, but the running `sheet-up` animation overrides inline styles until it
ends, so for up to 400ms the sheet ignores the finger and then snaps to it.

Target: when the pull starts (the moment `now.on` becomes true), read where the sheet is on screen, stop its
animation, and carry on from there:

```ts
// (still rising: it stops where it is and goes with the finger from there)
const matrix = getComputedStyle(el).transform;
now.base = matrix && matrix !== "none" ? new DOMMatrixReadOnly(matrix).m42 : 0;
el.style.animation = "none";
el.style.transition = "none";
```

Add `base: number` to the `pull` ref's type (0 at pointerdown). The sheet's position while pulling is
`place = now.base + raw`, where `raw = event.clientY - now.y`.

## 2. Pulled up past its top, it gives a little instead of stopping dead

Now: `const dy = Math.max(0, event.clientY - now.y)`, so an upward pull hits a wall.

Target: one to one down to the sheet's resting place, a fifth of the distance past it (rubber-banding, `0.2`):

```ts
const raw = event.clientY - now.y;
if (!now.on) {
  if (Math.abs(raw) < 6) return; // (a tap on its close button stays a tap)
  ...
}
const place = now.base + raw;
const shown = place >= 0 ? place : place * 0.2;
el.style.transform = `translateY(${shown}px)`;
```

`now.dy` keeps `Math.max(0, shown)` for the checks on letting go.

## 3. A flick is read over the last tenth of a second

Now: `now.speed` comes from the last single `pointermove` (one sample: noisy, and 0.6 px/ms is a hard flick).

Target: keep the moves of the last 100ms in the ref (`moves: { at: number; y: number }[]`, push
`{ at: event.timeStamp, y: event.clientY }` each move, drop those older than 100ms before the newest). On letting
go, `speed = (last.y - first.y) / Math.max(1, last.at - first.at)` over those moves. It closes when
`now.dy > el.offsetHeight / 5 || (speed >= 0.5 && now.dy > 24)` (0.5 px/ms is 500 px/s, the gesture rules'
flick). A finger that stops before lifting has no speed left, so only the distance counts: right.

## 4. The dark behind it lightens as it's pulled

While pulling, the scrim (`scrim.current`) follows: on the pull's start set its `style.animation = "none"` and
`style.transition = "none"`; on each move `style.opacity = String(Math.max(0, 1 - now.dy / el.offsetHeight))`.
Settling back, it returns with the sheet: `style.transition = "opacity var(--dur-enter) var(--ease-out)"` and
`style.opacity = ""`, set in the same place as the sheet's own settle (`onPullEnd`).

## 5. Closed while still rising (or while pulled), the copy sinks from where the sheet was

Now: `sinkAway` clones the scrim; the copy's sheet runs `sheet-down` from its resting place (its implicit start is
the copy's own style), so a sheet closed 100ms after it opened jumps up to fully open before sinking.

Target, in `sinkAway` before `home.append(ghost)`:

```ts
// (from where it is now, still rising or pulled part way: the copy goes on from there)
const sheet = scrim.querySelector<HTMLElement>(".sheet");
const copied = ghost.querySelector<HTMLElement>(".sheet");
if (sheet && copied) copied.style.transform = getComputedStyle(sheet).transform;
ghost.style.opacity = getComputedStyle(scrim).opacity;
```

`sheet-down` and `fade-out` have only a `to`, so they start from these values. Under reduced motion the copy
fades out (`styles.css:2785`), unchanged.

## 6. Tests (`flow.spec.ts`, at the end)

Use the cart sheet (`dock(page).locator(".dock-cart").click()`, as the tests above do) and pull with
`page.mouse` on `.sheet-top` (the handlers take a mouse's main button). Where a test needs the rise still running,
slow the page's animations to a tenth first (Chromium: a CDP session, `Animation.enable`, then
`Animation.setPlaybackRate` with `playbackRate: 0.1`), so timing never decides the result; skip those tests outside
Chromium.

- **Caught while rising**: click the cart, then at once `mouse.down` on `.sheet-top` and move 120px down in 4
  steps; the sheet's `getComputedStyle(...).transform` reads a translateY of at least 100px while the mouse is
  still down (today it reads the animation's value instead).
- **Gives when pulled up**: after it has risen, pull it 100px up; its translateY is between -25 and -15px; let go,
  and it settles back to 0 within a second.
- **Flick**: pull 60px down within 80ms and let go: the sheet closes. Pull 60px down slowly (over 600ms, pausing
  150ms before letting go): it stays open and settles back.
- **No jump when closed while rising**: click the cart and press Escape at once; sample the copy's (`.scrim-leaving
  .sheet`) translateY every animation frame until it's gone: it never goes down and then back up (each sample is
  at least the one before).
- Existing tests keep passing unchanged.

## Feel check (in the PR, three lines)

Record the cart sheet in Chromium with the CPU slowed 4× (`Emulation.setCPUThrottlingRate`) and say what you saw:
pulled during its rise it moves with the pointer from the first move; pulled up it resists and comes back; closed
during its rise it sinks from where it was, with no flash of the fully open sheet.

## Done when

The command above passes in full, the new tests are in, nothing outside the files above changed, and the PR says
what the feel check showed.
