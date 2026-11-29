# C18: the overview, and the transactions screen's speed (review by Claude)

**Author:** Codex (GPT), from card C18, in a plain copy of the branch on Steve's computer (`work-c18/CHANGES.md`, not
kept).
**Reviewer:** Claude Opus 5.5, a model other than the author's (SEC-9).

## Verdict

**APPROVE**, with the reviewer's changes below made before the merge.

## What was checked

- `src/app/overview.ts`, `overviewOf`: only accounts still tracked; each currency apart (ACC-6); `summarize` and
  `monthly` from the core for the totals, so moves, transfer categories, refunds and split parts count as they do
  everywhere (ACC-4); classification only from the first day of the chosen month less 14 months to its last day; the
  chosen month when it has lines, else the newest; `asOf` no later than today; shares by kind, zeros out, largest
  first; the months before it from the currency's first month, gaps as zeros, six at most; the charges that come back
  from money out, not paired, not a transfer, up to `asOf`, merchant from the person's alias or the dictionary, else
  the guess; only those still going.
- `web/app/ui/Overview.tsx`: opens the vault as the transactions screen does and changes nothing (the browser check
  counts the pushes); words from statements written as text; a table with a caption and header cells; bars hidden from
  screen readers, the amount and share written beside them; both languages.
- `src/app/transactions.ts` and `web/app/ui/Ledger.tsx` (C17's findings): the duplicates are worked out once per
  change (every change on the screen goes through `did` and `keep`, which move the counter; a sync moves it too) and
  only their words are searched; no line is classified for it. The line entered by hand is shown open above the list
  while it is not among the lines drawn. `full` only for a refusal for room.
- Each rule taken out in turn, in a copy: 20 of 20 fail a test, after the test added below.
- Run here: `npm test` (736: 735 pass, 1 old `todo`), `npm run test:server` (19), `npm run test:page`, and
  `npm run test:app` (47 screens, the overview's included, in both languages, with axe and the 390px check).

## Changed by the reviewer

1. Amounts that say how much (money in and out, a category's share, a charge, a year of it) were written with a plus
   sign (`moneyText` signs every amount), so spending read like money coming in. `amountText` in `common.tsx` writes
   them without; "left over" keeps its sign.
2. `listed` worked out the search words once for every line, and read every line's words even with no search, since
   `matchesSearch` took the search as a string. Now the words are worked out once, and with none no line is read.
3. The line entered by hand, shown above the list, could not be closed: its header now takes it away.
4. The total a year of the charges that come back is not shown when none were found.
5. Plainer words: the button and title are 看板 / Overview, as 流水 / Transactions is; the charges' lines and notes.
6. A test the missed rule needed: a paired line the person put under an expense category by hand is still a move,
   never a charge that comes back.
7. `tests/third-import.test.ts`: the screens laid over another now include the overview (Codex left it, as the card
   asked).

## Findings (none blocking)

1. The overview works its figures out again whenever the vault changes, by reading every line once for the months;
   that is quick, but a vault of tens of thousands of lines reads them all. Fine for now.
2. A share's per cent is rounded, so "100%" can stand beside a smaller category's "<1%".
