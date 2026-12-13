# T23: 动效收尾: toasts that fade away, a quicker count, folds that open with a rise

**Files:** `tools/tuan/src/client/ui/common.tsx` (only `Toast`, line 811 at `a76b7ad8`), `tools/tuan/src/client/main.tsx`
(one listener), `tools/tuan/src/client/styles.css` (the rules named below; tokens only),
`tools/tuan/tests/e2e/merchant.spec.ts` (new tests at its end). Nothing else: no new dependency, no new token.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: an animation audit (Emil Kowalski's rules) found the tool's motion mostly right: token curves everywhere,
presses at 0.97, staggers of 50ms, reduced motion turning moves into fades. Four small seams are left. Keep every
other animation as it is.

## 1. A toast fades away instead of vanishing

Now (`styles.css:610`): `.toast { …; animation: rise var(--dur-enter) var(--ease-out); }`, and `Toast` renders
`{text && <div class="toast">…}`: when the caller clears `text` (most do after 3.5s), it disappears in one frame.

Target CSS (keep the rule's other lines):

```css
.toast {
  /* …the rule as it is… */
  animation: rise var(--dur-enter) var(--ease-out);
  transition: opacity var(--dur-exit) var(--ease-out), transform var(--dur-exit) var(--ease-out);
}
/* going: it fades and drops back the way it came (with reduced motion --motion-shift is 0, so only the fade) */
.toast[data-leaving] {
  opacity: 0;
  transform: translateY(var(--motion-shift));
}
.toast[data-leaving] .toast-act {
  pointer-events: none;
}
```

Target behaviour of `Toast` (same props, so none of its 12 callers change):

- While `text` is set it shows as now. When `text` goes from a string to `null`, it keeps showing the last
  text and action with `data-leaving` on `.toast`, and unmounts on the `.toast`'s own `transitionend` for
  `opacity`, or after 1000ms at the latest (a page in the background runs no transitions).
- A new `text` arriving while it's leaving drops `data-leaving` at once (the transition turns back: no restart).
- While leaving, its button has `tabIndex={-1}`.
- Keep the last text in a ref written during render (`if (text) last.current = { text, action, onAction }`) and one
  piece of state for "gone"; no effect may set state on every render.

## 2. A count's changed digits roll in at the speed of a tap

Now (`styles.css:1571`): `.roll { …; animation: roll-in var(--dur-emphasis) var(--ease-out); }`: 400ms on every
+/− in the cart and the dock's total, tapped tens of times an order (the audit's budget for that is under 300ms).

Target: `animation: roll-in var(--dur-enter) var(--ease-out);` (200ms). The reduced-motion rule for `.roll`
(`animation-name: fade`, line 2773) stays and takes the same duration.

## 3. A fold the person opens shows what it holds with a short rise

Now: the `<details>` folds (装修店铺's seven sections `.shop-section`, the 选填 folds `.wiz-more`, `.pay-example`,
开店's questions `.sell-q`) show their content in one frame.

Target, `main.tsx`, next to the picture listener (both are caught on the way down):

```ts
// A fold opened by a tap shows what it holds with a short rise (styles.css); one open from the start holds still.
document.addEventListener(
  "click",
  (event) => {
    const summary = event.target instanceof Element ? event.target.closest("summary") : null;
    const fold = summary?.parentElement;
    if (fold instanceof HTMLDetailsElement && fold.firstElementChild === summary) fold.dataset.opened = "";
  },
  true,
);
```

and `styles.css`, beside the sheets' keyframes `rise` (line 570):

```css
/* a fold the person opened (main.tsx marks it): what it holds rises into place; one open from the start holds still */
details[data-opened][open] > :not(summary) {
  animation: rise var(--dur-enter) var(--ease-out);
}
```

`rise` moves by `--motion-shift`, which is 0 with reduced motion: there it's a fade.

## 4. 装修店铺's chevrons turn, as 开店's questions' do

Now (`styles.css:7679`): `.shop-section > summary svg { flex-shrink: 0; }` and `[open]` rotates it 180deg in one
frame, while `.sell-q summary svg` (line 7610) turns with `transition: transform var(--dur-enter) var(--ease-out);`.

Target: add that same `transition` line to `.shop-section > summary svg`.

## 5. Tests (`merchant.spec.ts`, at the end)

- **A toast fades away**: in 装修店铺 change the shop's line and save; when the 已保存 toast's time is up,
  `.toast[data-leaving]` is there first, then `.toast` has count 0 within a second.
- **A tapped fold rises**: on 装修店铺, the section open from the start has no `data-opened` and its content has no
  running animation; tap a closed section's summary: that `details` gets `data-opened`, and its content's
  `getAnimations()` includes one whose `animationName` is `rise`.
- The two existing `toHaveCount(0)` checks on `.toast` (lines 383 and 1390) keep passing as they are.

## Feel check (in the PR, two lines)

Slow the page to a tenth (CDP `Animation.setPlaybackRate`, `0.1`) and say what you saw: the toast fades and sinks a
little, never blinks out; a tapped section's content rises 12px into place while the section open from the start
never moved.

## Done when

The command above passes in full, the new tests are in, nothing outside the files above changed, and the PR says
what the feel check showed.
