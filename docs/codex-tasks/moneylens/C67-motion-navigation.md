# C67: move like a native app (screen transitions, swipe back, sheets, numbers)

Steve wants MoneyLens to feel better than Copilot Money, Monarch and the rest. Today, screens swap instantly and nothing carries the eye from where you tapped to where you land. This card gives the app one motion language and applies it everywhere.

Read `AGENTS.md`, `docs/DESIGN.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first, and look at what `web/app/ui/screen.tsx` (C65) and the sheets already do. Build on them. Other cards (C68 to C71) run at the same time:
- keep to the files named here;
- put new i18n keys and CSS next to the related ones, not at the end;
- merge `origin/main` before opening the PR.

One PR on branch `codex/moneylens-c67-motion`.

## 1. Motion tokens

In `web/app/tokens.css`, define the language once:
- a push/pop pair (about 320ms with a decelerating curve, the previous screen moving a third of the distance and dimming slightly);
- a fade for tab switches (about 180ms, no movement);
- a spring-like curve for things that settle (sheets, cards);
- a quick press (about 90ms, scale 0.97).

Everything uses these tokens. Reduced motion keeps the cross-fades and drops all movement and scaling.

## 2. Screen transitions

- **Going deeper** (a home card opening its screen, a row opening its lines) pushes in from the right. **Back** pops. Switching tabs fades. Use the View Transitions API where the browser has it (Safari 18+, Chrome), with the same timing as a CSS fallback elsewhere.
- **Morph.** Where a card opens its own screen, morph the card's title into the screen's header (`view-transition-name`, one per pair, removed afterwards):
  - home "这个月钱花在哪" row → category lines;
  - "你有多少" → the accounts screen;
  - the wallet card → Overview.
- **Nothing in the way.** Inputs stay usable, the tab bar doesn't move, and scroll positions come back on Back exactly as today.

## 3. Swipe back (installed app only)

When the app runs standalone (C62's `standalone()`), there is no browser back. A swipe from the left edge (the first 24px) goes back:
- the screen follows the finger 1:1, with the previous one under it;
- it completes past a third of the width or on a fast flick, and otherwise springs back;
- it can be caught mid-way;
- vertical scrolling never triggers it.

In a browser tab, leave the browser's own gesture alone.

## 4. Sheets

Every bottom sheet can be dragged down by its handle or its top edge to close:
- 1:1, with rubber-banding when pulled up;
- closing past 30% of its height or on a flick.

Opening and closing use the spring curve. `useBackCloses` keeps working.

## 5. Presses and numbers

- **Presses.** Buttons, rows and cards press with the quick-press token. No press state sticks on touch.
- **Big amounts** (the wallet, Overview's total, "你有多少", budgets' remaining) count from their old value to the new one in about 400ms when the value changes. They don't count on first paint, or when they pass under 1% of the value. Use `tabular-nums` so nothing jitters, and announce only the final value to screen readers.

## Files

`tokens.css`, `styles.css` (motion and press rules), `web/app/ui/screen.tsx`, `App.tsx` (wiring only), `Nav.tsx`, the sheet component and a new `web/app/ui/motion.ts`. Don't restyle screens: a later card does looks, after Claude reviews screenshots of this round.

## Tests

- **Unit.** The swipe-back threshold maths, and the count-up stepping and reduced-motion paths.
- **Browser walk.** `scripts/check-app.ts`:
  - push and pop between home and a category: the transition class is applied and removed, focus lands on the new heading, and Back restores the scroll position;
  - a sheet dragged down past the threshold closes, and one dragged a little springs back;
  - standalone emulation: an edge swipe goes back, and a vertical scroll at the edge doesn't;
  - reduced motion: no transforms.
- **Checks.** The usual ones in `tools/moneylens`, plus the size budget. If screens changed on purpose, label `update-screenshots`.
- **Records.** Brief, status and the card index. Not SEC-9; Claude reviews.
