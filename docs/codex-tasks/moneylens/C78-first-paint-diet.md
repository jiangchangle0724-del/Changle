# C78: a lighter first download (scripts)

## Why

After round 4, the home's first download is **154,142** bytes gzip of the **155,556** budget (`scripts/budget.mjs`). Round 5 (C72 to C74) and round 6 (C76, C77) still have to fit, and a phone on a slow connection pays for every byte before the first paint.

Two things grew it:
- the insights engine (C69), which reaches the first download through `src/app/budgets.ts` (`usualOf` and `usualAmount` live in `src/app/insights.ts`);
- the motion coordinator (C67, `web/app/ui/motion.ts`, about 500 lines), most of which only matters after the first tap.

## Before you start

Read `AGENTS.md`, `docs/briefs/moneylens.md`, `tools/moneylens/README.md`, `scripts/budget.mjs`, `web/app/ui/screen.tsx` and C65's card first.

C75 (stylesheets) runs at the same time. Keep to scripts, merge `origin/main` before the PR, and if both change `budget.mjs`, keep both numbers right.

One PR on branch `codex/moneylens-c78-first-paint-diet`.

## 1. Insights after the first paint

- Move `usualOf` and `usualAmount` (and anything else `budgets.ts` needs) into a small module, so `budgets.ts` no longer imports `insights.ts`.
- The home's "MoneyLens noticed" section loads the engine with `import()` after the first paint, warmed at idle like the tabs (C65).
- Until the engine arrives, the section keeps its place with a quiet skeleton of the right height, so nothing below it jumps.
- Dismissing and muting work exactly as before.

## 2. Motion in two parts

The first paint needs only:
- press feedback;
- tab fades;
- the push and pop of a tap.

Load the rest at idle, or at the first touch that needs it:
- the edge-swipe preview layers (standalone only);
- sheet dragging;
- the count-up observer;
- the wallet's swipe physics (C68).

A gesture that starts before its part has loaded must still work. Either the part is fetched on `pointerdown` and the gesture picks up from there, or the plain behaviour happens (Back, a tap) with no half-state.

## 3. Find the rest

List the 15 largest modules in the first download (esbuild's metafile: `firstScripts` and their inputs) in the PR, with each one's gzip share. Move anything that the first screen a person can land on doesn't draw, behind `import()` with idle warming.

Candidates:
- the report-only helpers;
- the survey and research client code;
- dictionaries used only by import or sorting;
- PDF and reader glue.

Never move anything the signed-out page, consent, or the home's first view needs.

## 4. Budget

- **Target.** At least 15% less first JS than 154,142.
- **Re-set.** Set the JS budget to 10% above the result, with a dated comment.
- **Report.** The PR reports before and after.

## Tests

- **Unit.** `budgets.ts` and the home render the same figures. The insights section shows its skeleton, then the same findings.
- **Browser walk.** `scripts/check-app.ts`:
  - with idle callbacks disabled, the home paints and the first tap on a tab, a sheet pull and an edge swipe (standalone) all still work while their parts load on demand;
  - throttled to a slow 3G profile, the first paint needs no lazily loaded part.
- **Checks.** The usual ones; the CI screenshots must not change.
- **Records.** Leave the brief, status and card index to Claude.
