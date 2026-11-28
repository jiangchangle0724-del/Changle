# C13: the import page, and a third look at erasing a vault

**When:** now. The pull request from `claude/moneylens-import` is merged only when this is in
(SEC-9: the import page writes into the vault and sends it; it changes the page's policy).
**Who:** Claude Sonnet 5.5. The author of both is Claude Opus 5.5, another model, so this review
is the "second model" SEC-9 asks for (Steve's word of 28 November 2026: another model may
review). Claude Fable 5.2 was asked first; its usage limit was reached before it began (until
2 December). The erasing path was
reviewed twice before, by a separate agent of the author's own model; that is why it is in this
card too.
**Files:** a new review, `docs/moneylens/reviews/import.md`; a third-look section at the end of
`docs/moneylens/reviews/erase.md` (leave what is there as it is); tests of your own in new files,
`tools/moneylens/tests/third-import.test.ts` and `tools/moneylens/tests/third-erase.test.ts`.
Nothing else.
**Commands:** in `tools/moneylens`: `npx tsc --noEmit`, `npx tsc --noEmit -p
src/server/tsconfig.json`, `npm test`, and your files alone. Not `npm run test:server`, `npm run
test:app` or `npm run test:page`: the author's checks use the local runtime and a browser on this
machine. They pass at this head (19 platform tests; the browser check, 42 screens, with every
import below; the page checks). Say that you did not run them. Keep the local runtime's name,
and the name of the tool that starts it followed by "dev", out of your shell commands: the
author's checks end stray ones by name.

## The import page

`git diff f1c9c23c HEAD -- tools/moneylens docs/moneylens` (`f1c9c23c` is main with the erasing
merged). Read the assessment's new 1.12 first; it says what each obligation below is answered by.

- `src/app/importing.ts` (new): reading a file by what it is; the two questions a CSV file can
  leave open, and their answers as layouts; the person's columns for a table two readings fit;
  the membership hook.
- `web/app/ui/Import.tsx` (new), `web/app/ui/room.ts` (new), `App.tsx`: the screen laid over the
  open vault, its steps, saving and sending, and what is said when sending fails; the open vault
  now lists its accounts.
- `src/web/pdfload.ts` (new), `web/app/pdfjs.ts` (new), `scripts/build-app.mjs`: PDF.js and its
  worker as two scripts of the app's own, loaded only when a PDF is chosen.
- `src/server/worker.ts`: `worker-src 'self'` in the page's policy.

The reviews' obligations for this page (`reviews/devices.md`, `reviews/door.md`, `reviews/erase.md`):
the page's policy holds, with `worker-src 'self'` and nothing else; parsed statement text is
written as text only; nothing parsed goes into `localStorage`; the idle lock covers the import
screens, a long parse included, and so does a lock from another tab; a write that comes back 423,
or a vault that is gone, is asked about again and what was not stored is said; today's writes
used up are said, including those carried from a vault erased today. Is each met?

And look hard at:

1. **What leaves the device, and what is kept.** Can any of the file reach the server, the
   page's plain storage, the cache in the clear, a log, an error report, a URL? What does the
   vault keep of it (IMP-6: no account number past its last four digits, no name or address),
   the layout's column names included?
2. **What the file can do to the page.** A file is the attacker's input here: a CSV or OFX
   crafted to break the reader, a PDF crafted for PDF.js. Can it run anything, load anything,
   make markup or a link, hang the page past the worker's limits, or make the preview say
   something that is not what will be saved?
3. **Saving.** Whole or not at all; into the account the person chose and no other; a new
   account made once; lines the account holds not saved again, lines the person said are new
   saved; the layout kept is the one confirmed. The steps' state across answers and re-reads.
4. **PDF.js's loading.** The script is added to the page by `pdfload.ts`; the worker started
   from the app's own path. Anything a crafted page or file could swap? A worker that comes up
   wrong, or never?
5. **The tests.** Whether each can fail; the author's record of checks taken out in turn is in
   the brief and the pull request.

## A third look at erasing a vault

Merged in #899 (`7c95bc18`); `docs/moneylens/reviews/erase.md` has both earlier looks, and
`git diff be4b03f8 7c95bc18 -- tools/moneylens` is the code. Assessment 1.11, and section 3's
points on it. Since then: the owner chose (28 November 2026) that deleting the changle.ca
account waits seven days and can be called off (`docs/moneylens/accounts-requests.md`, item 4),
for the accounts chat to make before the `MONEY` binding is added.

Look as someone who did not write it and has not seen it reviewed: can a vault be erased that
its holder could have saved? Every route: the seven days and what puts them off (are there ways
to keep someone out that put nothing off?), calling off (a right proof, the press), the alarm,
the order of the answers, a vault started again, another vault, clocks; and anything of a vault
that outlives it. And whether 1.11's limits say all that cannot be helped.

## What to hand back

`reviews/import.md`: a verdict for the code at the head you reviewed (APPROVE, or CHANGES with
numbered findings), what you ran and could not, what only a deployment or a phone can show, and
the obligations you would put on the next slices (the transactions and categories screens, the
dashboard, export). For erasing, a third-look section in `reviews/erase.md` with its own verdict.
