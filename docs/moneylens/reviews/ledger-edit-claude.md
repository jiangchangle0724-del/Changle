# C17: a line split, a line entered by hand, the same line twice (review by Claude)

**Author:** Codex (GPT), from card C17, in a plain copy of `main` on Steve's computer (`work-c17/CHANGES.md`, not kept).
**Reviewer:** Claude Opus 5.5, a model other than the author's (SEC-9). Claude also changed three words' wording
(`ledgerTwice`, `ledgerBadAmount`, `ledgerRemoveTwice`) and added the browser check's two-device steps; nothing in the
code Codex wrote.

## Verdict

**APPROVE.** Nothing blocks the merge.

## What was checked

- `src/app/transactions.ts`: `splitLine` (2 to 12 parts, each of the line's sign and not zero, adding up exactly with
  `total`, categories known, no split of a paired line, notes tidied); `addLine` (an account in the vault and not closed; a day no later
  than today, and 1900 to 2199 by `isDay`; an amount within `MAX_MINOR` and not zero; words tidied, 1 to 200; stored
  with no `importId`); `removeLine` (only a line entered by hand; pairs pointing at it cleared in the same go);
  `twice` (alike lines from two imports, the import with the most keeping all of its own, ties to the earliest
  record, then the id; lines of one import and lines entered by hand never "twice"); `removeTwice` (only ids `twice`
  lists; import records' `lines` less and `duplicates` more by the same number; whole or nothing, undone in reverse);
  `putBack` (the lines and the whole records as they were, pairs restored where nothing has paired them since).
  Undo of cleared pairs keeps the lines it cleared in a `WeakMap` keyed by the returned objects, in memory only: the
  screen hands those same objects back, as it does.
- `src/app/ledger.ts` `madeAt`: a time later than a day before the Date ceiling counts as no time, so a new rule can
  always be put first (C16's finding 3; its test passes, no longer `todo`).
- `web/app/ui/Ledger.tsx`: every word a file or a person brought is written as text; amounts are read with
  `parseAmount` in the line's currency and given the line's sign or the direction chosen; "today" is the device's
  own day; undo for each of the new changes.
- Each rule was taken out in turn, in a copy: 18 of 18 fail a test (`tests/ledger-edit.test.ts`, 59 tests by Codex,
  and the earlier files).
- Run here: `npm test` (720: 719 pass, 1 old `todo`), `npm run test:server` (19), `npm run test:page`, and
  `npm run test:app` (46 screens: a split made, its parts seen, taken away; a line entered, found, removed, put back,
  removed again; and the same statement imported on two devices, one of them cut off from the server meanwhile, its
  copies said, seen, removed, put back and removed again, the two alike purchases of the one file kept two).

## Findings (none blocking; for the next slice)

1. The screen works out which lines are shown, with every line classified, and `twice` over the vault, at every
   drawing, each keystroke of a search included (`Ledger.tsx`, `visibleIds`): quick for hundreds of lines, slow for
   tens of thousands. Work out the visible ids without classifying, once per change.
2. After a line is entered, the screen draws every line of its account (`setMost` to the total) so that the new one
   is in sight. Better: show the entered line on its own, or open the list at its month.
3. `removeTwice` and `putBack` answer `full` for a refusal that is not fullness (an import record whose count would
   go below zero; a line that is not one). Only the words would differ.
