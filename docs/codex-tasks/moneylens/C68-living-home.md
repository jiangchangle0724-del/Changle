# C68: a home that feels alive (the wallet, the month line, meters)

Read `AGENTS.md`, `docs/DESIGN.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first, and see what `Wallet.tsx`, `pace.tsx` (`MonthLine`, `Rhythm`) and `meters.tsx` already do. Build on them.

Other cards (C67, C69 to C71) run at the same time:
- keep to the files named here;
- don't touch `Overview.tsx` or `charts.tsx` (C64 is changing them);
- put new i18n keys and CSS next to the related ones;
- merge `origin/main` before opening the PR.

One PR on branch `codex/moneylens-c68-living-home`.

## 1. The wallet

- **Swipe.** The account cards swipe sideways, one card per swipe with the next one peeking. The amount and the month line change with the card. Swipes follow the finger and can be caught.
- **Totals card.** The first card stays the all-accounts total.
- **Dots.** A row of small dots shows where you are. Tapping a dot moves there.
- **What stays.** The expanded list ("展开 3 个账户") still works, and the keyboard and screen readers get previous/next buttons.

## 2. The month line

- **Press and drag** along the line (or move a finger on it) to see each day:
  - this month's total to that day;
  - last month's total to the same day;
  - the difference, as "比上个月这时少花 $X / $X less than this time last month".
- **Cursor.** A thin cursor and a dot follow the finger. Letting go returns to today.
- **Drawing.** On first view, the line draws in left to right (about 600ms, reduced motion: at once). If `MonthLine` already scrubs, keep its behaviour and add what's missing.

## 3. Meters and bars

- **Grow in.** Category bars, budget meters and goal rings grow in when they first scroll into view (once, `IntersectionObserver`), in order, about 40ms apart.
- **Colour.** A budget over its limit turns the warning colour with a short settle, not a flash.

## 4. Pull to refresh (installed app)

On the home, in standalone mode only, pulling down at the top shows the sync state and starts a sync. Let go past the threshold, see the same "已同步" tick the header shows, and it springs back. In a browser tab, nothing changes.

## Files

`Wallet.tsx`, `pace.tsx`, `meters.tsx`, `figure.tsx`, `Dashboard.tsx` (wiring only), their CSS and i18n.

zh and en, tokens, 48px.

## Tests

- **Unit.** Wallet index maths, scrub day from x position (both ends and short months) and the difference text.
- **Browser walk.** `scripts/check-app.ts` in the demo:
  - swipe the wallet to the second card and see its amount;
  - scrub the line to day 10 and read the three numbers;
  - meters have grown after a scroll;
  - pull to refresh in standalone emulation;
  - reduced motion: no draw-in.
- **Checks.** The usual ones plus the size budget. Label `update-screenshots` if screens changed on purpose.
- **Records.** Brief, status and the card index. Not SEC-9; Claude reviews.
