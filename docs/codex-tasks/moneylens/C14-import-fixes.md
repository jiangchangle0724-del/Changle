# C14: what the import page's review and the third look at erasing found, fixed

**When:** now. The pull request from `claude/moneylens-import-fixes` is merged only when this is in
(SEC-9: it changes the erasing on the server, the sign-out of every device, and the import screen).
**Who:** Claude Sonnet 5.5, the reviewer of C13 (another model than the author's, Claude Opus 5.5;
Steve's word of 28 November 2026). Claude Fable 5.2's limit runs until 2 December.
**Files:** a new review, `docs/moneylens/reviews/import-fixes.md`; tests of your own in a new file,
`tools/moneylens/tests/review-fixes.test.ts`. Nothing else.
**Commands:** as in C13: in `tools/moneylens`, `npx tsc --noEmit`, `npx tsc --noEmit -p
src/server/tsconfig.json`, `npm test`, and your file alone; not `npm run test:server`, `test:app` or
`test:page` (they pass at this head: 19 platform tests; the browser check, 43 screens; the page
checks), and keep the local runtime's name, and its tool's name followed by "dev", out of your
commands.

## What changed

`git diff 04f62550 HEAD -- tools/moneylens docs/moneylens` (`04f62550` is the head C13 reviewed, with
your files). Assessment 0.24, sections 1.11 and 1.12, says each.

- **Erasing, finding 1** (`src/server/account.ts`, `wakeErase`; `worker.ts`, `alarm`): while the gate
  does not let the account in (shut, the account off the list, no setting to read), the alarm puts the
  erasing off as any keeping out does and wakes within the hour. And `act` looks at a proof before an
  erasing that is due is done: a right one calls it off even after the seven days, while the erasing is
  not yet done; anything else, a wrong proof included, finds the vault erased. Your test of the due time
  to the millisecond said the opposite for a right proof at the due time; it is changed to the new rule,
  and adds a wrong proof and another request at that time. Is the new rule safe?
- **Erasing, finding 2** (`signEveryoneOut`): holds an erasing when it signs sessions out.
- **Import, findings 1, 4, 5, 6, 7, 8**: `laidOf` knows every laid screen; the PDF.js loader gives up a
  start that an end overtook, and two starts at once share one worker; a file's size is looked at before
  it is read; `moneyText` writes amounts with the readers' decimals; a layout keeps a mark of each column
  name (`headerMark` in `src/core/anycsv.ts`), not the words, and a layout kept before still matches by
  its words; a copy that cannot be written ends in "it may not be saved", and a copy that cannot be opened
  is said on the import screen and the open vault. Your `todo` tests for them are no longer `todo`; the
  one that read `laidOf`'s source accepts `Object.hasOwn(LAID, said)`.
- **Also:** the preview says when the file's account number is not the account's; a lock while
  `mayImport` is asked writes nothing.
- **Left:** finding 3 (CSV and OFX read on the page's thread) is the next slice: a reader in a worker of
  the page's own, with a clock, which also takes the readers out of the app's first download (UX-7).

## Look hard at

1. The right proof first: can anyone but a holder of a way in use it to keep a vault an erasing was due
   for? Can a wrong proof, a proof for no way, a turned-away proof, a locked or another vault's session,
   or the order of two requests now leave a due vault in place, or erase one that should not be?
2. `wakeErase`: every way the gate can keep the account out; the account's own row missing; clocks; what
   it costs (a write an hour while the gate is shut and an erasing is pending); an alarm that is never set
   again, or set too often.
3. The marks: can a kept layout match a file it should not, or fail one it should (case, spaces, masked
   numbers, a 40-character cut)? Does anything still keep or show a header's words where 1.12 says not?
4. Saving when the copy cannot be written: can the screen say "sent" of lines that are not on the server,
   or "may not be saved" of lines that are? What is left in the page's memory and the copy afterwards?
5. The loader: one worker, ended with the screen, whatever the order of start, end and "up".

## What to hand back

`reviews/import-fixes.md`: a verdict for the code at the head you reviewed (APPROVE, or CHANGES with
numbered findings and which block the merge), what you ran and could not, and anything new for the next
slices.
