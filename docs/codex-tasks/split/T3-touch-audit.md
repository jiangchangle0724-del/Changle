# T3: every screen of 两清, read for how it feels under a finger

**Files:** `docs/codex-tasks/split/T3-touch-audit-report.md` (new). Nothing else: this card changes
no code.
**Command:** none to pass. Before the PR, check every line you report against the file and line
you name: open it again and make sure it says what you say it does.

两清 (`site/src/split/`, about 17,000 lines: `*.tsx`, `split.css`, `words.ts`) is used on phones,
mostly opened from a link in WeChat, on iPhones and Android phones. Read all of it, and the shared
components it uses (`site/src/ui/`: `Sheet`, `Button`, `Tabs`, `Pill`, `Toast`, `EmptyState`), and
report what makes it feel less than a well-made phone app under a finger. Claude Code fixes what
you find; a finding it can't locate or reproduce is worth nothing, so be exact and leave out
anything you aren't sure of.

Already being built, so don't report these: sheets that follow the finger, an expense's row
sliding aside, the receipt photo's zoom, a touch on iPhones when a key is pressed, keys held down
repeating, pages sliding in and out.

## What to look for

1. **Things that are pressed and don't answer.** A `<button>`, a link or anything with `onClick`
   that has no `:active` look in `split.css` (or whose `:active` look is too faint to see under a
   thumb: a colour change on a part the thumb covers).
2. **Things too small or too close.** Anything pressable whose box can be under `--tap` (44px)
   either way, or pressable things closer together than `--space-2` with boxes under
   `--tap-crowded` (48px). Work it out from `split.css` and the shared components' CSS: say which
   rule gives the size.
3. **Taps that take two.** Places where the person must confirm something that could simply be
   undone (a sheet or a second button asking 确定吗 where a toast with 撤销 would do), or open a
   sheet to change one thing that could be changed where it stands.
4. **Typing.** Every `<input>` and `<textarea>`: the keyboard it asks for (`inputMode`, `type`),
   `enterKeyHint`, `autoComplete`, `autoCapitalize`, `maxLength`, whether Enter does the obvious
   thing, and whether the field is still in sight when the keyboard is up (a sheet's footer over
   it, a fixed dock over it).
5. **Scrolling.** Scroll containers inside a sheet or a page without `overscroll-behavior` that
   would drag the page behind them; lists that jump when something above them changes size; a
   place that loses its scroll position when a sheet closes or a page comes back.
6. **Waiting.** Anything that waits on the network with no sign (no `aria-busy`, no skeleton, no
   words), or that blocks the screen while it does when it needn't.
7. **Motion.** A CSS animation or transition in `split.css` that is not switched off or shortened
   under `@media (prefers-reduced-motion: reduce)`; a duration or easing that isn't a token; a
   thing that appears or disappears with no motion at all where its neighbours have one.
8. **Words under a thumb.** A button whose label can wrap to two lines at 320px wide in either
   language (look at the longest of `zh` and `en` in `words.ts` for it), or is cut off.
9. **Anything else** that an iPhone's or Android's own apps do and this doesn't, where the
   difference would be felt in the first minute of use. At most ten of these: the ten that matter
   most.

## The report

`docs/codex-tasks/split/T3-touch-audit-report.md`: one table per heading above, most felt first.

| Where | What | Why it's felt | The fix | Size |
| --- | --- | --- | --- | --- |
| `site/src/split/AddExpense.tsx:532`, `split.css:1204` | one line, exact | one line | one line, concrete: which rule or prop, to what | S, M or L |

S is a line or two of CSS or a prop; M a component's worth; L more. End with a list of the ten
findings you would fix first, across all headings, and one paragraph on what you looked for and
did not find (so it's known to have been checked).

## Done when

- The report is in the PR, every row names a file and a line that says what the row says, and
  nothing else in the repository changed.
