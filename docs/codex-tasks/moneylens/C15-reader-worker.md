# C15: what the review of the fixes found, fixed; and the readers in a worker of the page's own

**When:** now. The pull request from `claude/moneylens-import-fixes` (#907) is merged only when this
is in (SEC-9: the erasing's alarm, the import screen, and a new worker of the page's own).
**Who:** Claude Sonnet 5.5, the reviewer of C13 and C14 (another model than the author's, Claude Opus
5.5; Steve's word of 28 November 2026).
**Files:** a new review, `docs/moneylens/reviews/reader-worker.md`; tests of your own in a new file,
`tools/moneylens/tests/review-reader.test.ts`. Nothing else.
**Commands:** as in C14: in `tools/moneylens`, `npx tsc --noEmit`, `npx tsc --noEmit -p
src/server/tsconfig.json`, `npm test`, and your file alone; not `npm run test:server`, `test:app` or
`test:page` (they pass at this head: 19 platform tests; the browser check, 43 screens; the page
checks), and keep the local runtime's name, and its tool's name followed by "dev", out of your
commands.

## What changed

`git diff 69e78eb1 HEAD -- tools/moneylens docs/moneylens` (`69e78eb1` is the head C14 reviewed).
Assessment 0.25, sections 1.11 and 1.12, says each.

- **C14, finding 1** (`account.ts`, `nextWake`, `wakeErase`; `worker.ts`, `fetch` and `alarm`): the
  object wakes every hour while an erasing is pending, so a gate shut at any hour is seen. A request
  sets the alarm only when none is set or one is set for later. Your tests that pinned the alarm at
  the due time (C14's, and the earlier looks') now pin the hourly wake; your finding 1 test runs the
  platform's alarms hour by hour.
- **C14, finding 2** (`anycsv.ts`, `readCsvAs`): a layout kept before marks, matched by its words, goes
  on with marks.
- **C14, findings 3 and 4** (`src/app/saving.ts`, new; `Import.tsx`, `keep`): what is said after saving
  is one function, which the screen calls and which your tests now call. A sync that threw after the
  server took everything is said as sent; in a window that keeps nothing, what did not reach the
  server is said not to be saved.
- **C14, finding 5** (`pdfload.ts`): an end clears the start under way; a start's own end clears only
  its own.
- **C13, finding 3** (`src/web/readerload.ts`, `web/app/reader.ts`, `src/app/readerjob.ts`, new;
  `scripts/build-app.mjs`; `Import.tsx`): CSV and OFX files, and a PDF's pages, are read in a worker of
  the page's own with a 30-second clock, ended with the screen. The readers are in that worker's script
  alone (`assets/reader-<hash>.js`); the app's script went from 201 KB to 162 KB. What the screen asks
  of the person moved to `src/app/answers.ts`, the marks to `src/core/marks.ts`. The browser check
  waits for animations to end before its accessibility check (a contrast read halfway through a fade
  failed once on CI).

## Look hard at

1. The hourly wake: can an alarm be left unset, or set for later than the hour, while an erasing is
   pending (the request path, the alarm path, a refused or lost alarm, an alarm from before 0.25)? Can
   it ever erase earlier than before? What it costs.
2. The readers' worker: what crosses to it and back, and whether anything of a file can leave by it; a
   worker that never answers, answers late, answers another reading's number, or fails; the clock; the
   end; two screens. Whether the screen could still reach a reader on its own thread.
3. `afterSaving`: every case, against what is true of the server and of this device.
4. The old layouts given marks: anything else that keeps or shows a header's words.

## What to hand back

`reviews/reader-worker.md`: a verdict for the code at the head you reviewed (APPROVE, or CHANGES with
numbered findings and which block the merge), what you ran and could not, and anything new for the next
slices.
