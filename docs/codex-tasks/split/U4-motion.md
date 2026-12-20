# U4: 动起来: the settle picture draws itself, things that change say so, nothing waits

**From:** Steve, 2026-12-19: the motion can be much better; 两清 is to beat every app like it. Motion
here is for what changed and where it went, never decoration, and a finger never waits for it.
**Files:** `site/src/split/SettleView.tsx` (`SettleGraph` and the transfer rows), `site/src/split/Ledgers.tsx`,
`site/src/split/LedgerPage.tsx` (the faces, the next-payer card, the hero's words),
`site/src/split/parts.tsx` (`FacePile`), `site/src/split/split.css`, and a small helper of your own
next to `move.ts` if several of these share one (`move.ts` and `gesture.ts` themselves stay as they are).
**Command:** `npx tsx tests/split-screens.test.ts`, then everything CI runs (README in this folder).
If your machine can, also `npx tsx scripts/split_check.ts motion` against a local server
(`site/README.md`); Claude runs it on Linux either way.

## What there is today

Pages turn (`turns.ts`), sheets follow the finger (`sheetdrag.ts`), the hero counts (U1), a saved row
glows (U1), a ticked ring pops (`.split-due-ring.is-fresh`). The 结清 graph (`SettleGraph`) and
everything else simply appears.

## What to build

1. **The 结清 graph draws itself**, the first time it shows in a page's life (opening the tab, or the
   page opening on it): the people's circles fade and grow from 85% (`--dur-enter`, `--ease-out`),
   payers first, then payees, 40ms apart; then each arrow draws from payer to payee
   (`stroke-dashoffset`, `--dur-emphasis`, `--ease-out`), 90ms apart, its amount label popping in
   (`--ease-pop`) as its arrow arrives. More than six arrows: the rest arrive with the sixth. The whole
   thing is under 1.2 seconds, and a tap anywhere (or switching tab) finishes it at once.
2. **A transfer marked paid leaves the graph on its way out**: its arrow retracts toward the payer and
   its label fades (`--dur-exit`), and the payee's circle gives one soft pulse in `--color-success`.
   Undo brings it back drawing in. When it was the last one, the 两清 moment that exists today plays
   after the arrow is gone, not over it.
3. **The ledger list arrives once**: the first time it shows after the page loads, the cards rise 12px
   and fade in, 50ms apart, the first six only. Coming back to it from a ledger: no entrance (the page
   turn is enough).
4. **Someone new joins while you're looking**: their face pops into the faces (`--ease-pop`, from 60%).
   Not when the page opens.
5. **Who pays next changes while you're looking**: the old name and face go up 6px and fade, the new
   come from 6px below (`--dur-enter`). The hero's words (你该收, 你欠, 你两清了) change the same way
   when the sign flips.

## Rules

- Only transform, opacity, `clip-path` and `stroke-dashoffset` move; nothing moves the layout. Use the
  browser's own animations (`el.animate`), token durations and easings read from the page as the
  existing helpers do. Every one of them can be interrupted: a tap lands where the finger is, as the
  touch round made sure (`docs/briefs/split.md`, 定过的事); a second change mid-animation starts from
  where the first one is, never from the start.
- Reduced motion: nothing draws, rises, pops or slides; everything is simply where it ends.
- Nothing about the arithmetic, what's stored, or the words changes. Tokens only; no `style={…}`.
- The speed check (`split_check.ts speed`, on the built site) stays under 200ms for every tap.

## When it's done

The command passes and CI is green. The PR has a short screen recording or a strip of frames of 1 and
2 at 390x664, and says how each animation is interrupted.
