# T2: an expense's row slides aside: 再记一笔 and 删除 behind it

**Files:** `site/src/split/swipe.ts` (new), `site/src/split/SwipeRow.tsx` (new),
`site/tests/split-swipe.test.ts` (new), `site/src/split/LedgerPage.tsx` (`ExpenseList` and what
`LedgerPage` passes it), `site/src/split/AddExpense.tsx` (a `like` prop, and one button),
`site/src/split/draft.ts` (`draftLike`), one block of rules in `site/src/split/split.css`, a block
of words in `site/src/split/words.ts`, and one line in `.github/workflows/site.yml` (run the new
test, after `tests/split-gesture.test.ts`).
**Command:** `npx tsx tests/split-swipe.test.ts`, then `npx tsx tests/split-screens.test.ts`, then
everything CI runs (README).
**Starts from:** `site/src/split/gesture.ts` and `site/src/split/move.ts`. Read both first and use
them; don't change them and don't write the same arithmetic again.

## What there is today

A ledger's page lists its expenses by day (`ExpenseList` in `LedgerPage.tsx`). Each row is a button
that opens the expense in 记一笔 (`AddExpense`, `editing`). Deleting one is a button at the foot of
that screen; `LedgerPage`'s `onDeleted` then shows a toast (`expenseDeleted`) with 撤销 (`undo`,
which records `{ do: "back", entry }`). Recording the same thing again (breakfast every day of a
trip) means typing it all again.

## What to build

**1. A row slides to the start** (left, in both of the site's languages) under a finger, and two
buttons are behind it at the end: 再记一笔 (lucide `CopyPlus`) and 删除 (lucide `Trash2`).

- Only where a row can be opened: a locked ledger's rows (`onOpen` undefined, `.split-row.is-still`)
  don't slide. A search's results slide like any others.
- The row follows the finger. Which way the drag goes is decided once by `axis(dx, dy)`: `"y"` is
  the page scrolling and the row never moves; `"x"` is the row's, and the pointer is captured.
  CSS on the row: `touch-action: pan-y pinch-zoom`, so the browser scrolls up and down itself and
  leaves across to us. Pointer events, for touch, mouse and pen (primary button only).
- Where it's shown: `banded(offset, -W, 0, W)` where `W` is the two buttons' width: past the
  buttons, and toward the end from closed, it's rubber.
- Let go: `leaves(-offset, -speedX, W)` opens it (it rests at `-W`), otherwise it closes (rests
  at 0). Either way it gets there with `settle`, at the finger's speed. Dragging an open row works
  the same from where it stands. `pointercancel` (the browser took the drag for a scroll) puts it
  back where it was.
- **It never deletes by itself**, however far or fast it's dragged: only a tap on 删除 does.
- A drag is not a tap: the row doesn't open 记一笔 when the finger lifts after sliding it. A tap on
  an open row closes it (and doesn't open 记一笔).
- One open row at a time. It closes when: another row starts to slide, the page scrolls, a finger
  goes down anywhere else, Esc, the list changes under it (a search typed, an expense arriving from
  another phone), or the view changes to 结清.
- The buttons behind a closed row are out of reach: `inert` while closed (and `aria-hidden`),
  reachable once open. Each says what it does and to what, for a screen reader: 删除「晚饭」.
  Each is at least `--tap` wide and as tall as the row. 删除 is the danger colour
  (`background: var(--color-danger); color: var(--color-on-danger)`, as `ui-button-danger` is),
  再记一笔 the quiet one (`background: var(--color-raised); color: var(--color-text)`).
- With 减弱动态效果 on (`reduced()` from `../lib/motion`) the row still follows the finger and is
  simply open or closed when it lifts; `settle` already does that.

**2. 删除** records what the button in 记一笔 records (`record(ledger.id, { do: "out", entry: id,
at: Date.now() })`) and shows the same toast with 撤销. Move what `onDeleted` does in `LedgerPage`
into one function both use. The row is gone at once (the list is drawn from the ledger).

**3. 再记一笔** opens 记一笔 for a new expense like that one: `AddExpense` gets a prop
`like?: Expense`, and starts from `draftLike(like, ledger, now)` in `draft.ts`:
`draftOf(like, ledger)` with today's date, and none of its photos. Everything else as the copied
expense has it (who paid, how much, the currency and its rate, how it's shared, its items, tip
and tax, what it was for, its kind). It is not `editing`: 完成 records a new expense with a new id,
and the title and the button say what a new expense's say. Nothing is recorded until 完成.

**4. The same two without sliding** (a keyboard, a screen reader, anyone who never finds the
gesture): in 记一笔 while `editing`, a quiet button 再记一笔 next to the existing delete button,
which closes this screen and opens the new one `like` this expense. Delete is already there.

**5. Once, the first row shows it can move.** The first time a phone shows a ledger's list with at
least one row that can slide, the top row slides a quarter of `W` aside and back (`--dur-emphasis`
there, then `settle` home), half a second after the list appears. Kept in `localStorage`
(`split.swipeHint` = `"1"`, inside try/catch: storage can throw), so it happens once per phone, and
not at all with 减弱动态效果 on, or if the person has already slid a row.

## The arithmetic: `swipe.ts`

Plain numbers, no page. What `SwipeRow` needs to decide where a row is shown and where it rests,
so it's tested without a browser:

```ts
/** Where a row dragged to `offset` (0 closed, -width open) is shown: rubber past either end. */
export function shownAt(offset: number, width: number): number;
/** Let go at `offset` going `speed` (pixels a millisecond, toward the end above zero): where it rests, 0 or -width. */
export function restAt(offset: number, speed: number, width: number): number;
```

## Words

Both languages, in a block of their own at the end of `W` in `words.ts`: 再记一笔 / Record again
(`again`), its screen-reader line with the expense's name (`againFor`: 再记一笔「{what}」), delete's
(`deleteFor`: 删除「{what}」); reuse `deleteExpense`, `expenseDeleted`, `undo`, `noNote`. Every word
must be used, and its two languages must differ (`tests/split-screens.test.ts`).

## The tests: `tests/split-swipe.test.ts`

Plain tsx like `tests/split-gesture.test.ts`. At least: `shownAt` is the offset itself between
`-width` and 0, closer to the end than the offset past either, and never jumps; `restAt` opens on a
throw toward the start from anywhere, closes on a throw back from anywhere, and put down goes to
the nearer end; a width of 0 always rests at 0. And `draftLike`: for the expenses of 200 made-up
ledgers (`randomLedger(seed)` in `tests/split/ledgers.ts`), `saying(draftLike(e, l, now), l)` says
the same expense as `saying(draftOf(e, l), l)` but for its day (today) and with no photos; and
what `draftOf(e, l)` gives is left untouched.

## Rules the screens check (`npx tsx tests/split-screens.test.ts`)

- No Chinese in code outside `words.ts` (comments may have it). No colours and no `style={…}` in
  `.tsx`: what follows a finger is set from code (`el.style.transform = …`), everything else is a
  class.
- `split.css`: lengths, timings and font sizes are tokens (`var(--…)` from
  `src/styles/tokens.css`); class names are `split-…`, `is-…` or `ui-…`; a rule under
  `@media (prefers-reduced-motion: reduce)` for anything of yours that animates by CSS.

## Done when

- The command passes, with the test's output in the PR, and so does everything CI runs.
- A locked ledger, the read-only page a 查看链接 opens (`ViewLink.tsx`) and the history sheet are
  untouched: their rows don't slide.
- The PR says, in a few lines, what you built and anything on this card you did differently and
  why. Claude Code checks it in a browser with made-up touches before merging; you don't need to.
