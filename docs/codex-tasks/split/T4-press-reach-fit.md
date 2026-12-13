# T4: what's pressed answers, what's close is apart, what's read fits

**From:** the T3 report, `docs/codex-tasks/split/T3-touch-audit-report.md`: items A1–A5, B1–B3,
W1, W2 and M1. Its line numbers are from `940e8aa7`; find the places again on main.
**Files:** `site/src/split/split.css`; `site/src/split/PaymentCode.tsx` (W2); `site/src/split/Claim.tsx`
(M1, only if CSS alone can't keep the room); `site/src/split/words.ts` only if a word is added or
stops being used. Nothing in `site/src/ui/`, `site/src/styles/` or `site/src/components/`: those are
the whole site's. Where a shared component should look different in 两清, override it from
`split.css`, scoped to 两清. Sheets are portaled to `<body>` (`ui/Sheet.tsx`), so a rule under
`.split` doesn't reach inside a sheet: find what a 两清 sheet's dialog carries that tells it apart and
scope to that; if nothing does, leave that part and say so in the PR.
**Command:** `npx tsx tests/split-screens.test.ts`, then everything CI runs (README in this folder).
**Leave out:** the language buttons in the site's top bar (`.lang-tab`, `styles/global.css`): not 两清's.

## What to do

1. **A1** `button.split-field` (谁付的, 分给谁, 详情, a menu's rows): pressed, the whole row shows it,
   `:active:not(:disabled)` with `background: var(--color-raised)` and a token transition. Not
   `label.split-field` (those hold inputs).
2. **A2** `button.split-person` (who you are, who paid, the members): the same, with its corners;
   `aria-checked` keeps its chosen look.
3. **A3** In 两清, `.ui-tab` and `.ui-pill-toggle` show a press (background or an inset border), the
   chosen one too.
4. **A4** The members' faces button (not `.is-still`), the search's clear button, the camera button at
   the foot of 详情: a press that reaches their edges.
5. **A5** In 两清, with less motion (`prefers-reduced-motion: reduce`) a `.ui-button` press no longer
   scales (global.css does that), so `:active:not(:disabled)` gets a look that doesn't move there: an
   inset ring or a background change. Where motion is allowed the scale stays.
6. **B1** In 两清, `.ui-tab` at least `var(--tap-crowded)` tall (账目/结清, 分账方式).
7. **B2** Editing an expense, the currency button and the bin in the top bar's right corner are
   `var(--space-2)` apart; the title still shortens with an ellipsis and neither button shrinks.
8. **B3** New ledger, the names' chips: `.split-chips` row-gap `var(--space-2)`.
9. **W1** 分账方式 with four tabs on a 320px-wide phone: each tab's words on one line, both languages
   (there only: `var(--text-sm)`, side padding `var(--space-1)`), each still at least 48px tall.
10. **W2** The payment code's invite button says the short word `codeAdd`; the sentence it says now
    (zh starts 放上你的收款码) moves out of the button, into a `.split-note` beside it.
11. **M1** The first claim on a receipt's line doesn't make the card grow: every line that can be
    claimed keeps room for the who-area (`--tap-crowded`) and the counter from the start; only the
    counter fades in (a token duration; with less motion, at once).

Every look: colours, sizes and timings from tokens (`split.css`'s own rules, README); nothing moves
with less motion; contrast stays AA.

## When it's done

The command passes and CI is green. The PR says, item by item, what changed (or why one was left),
and which screens look different on purpose (Claude adds the `update-screenshots` label).
