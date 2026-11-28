VERDICT: APPROVE for merging f63ce4b4 (pull request #906). No finding blocks the merge. Findings 1, 3, 5 and 8 are small and should be fixed soon, and all eight before anyone but the owner is let in. The page keeps the file on the device and keeps nothing of it in the clear; the policy holds; the saving is whole or nothing and goes into the chosen account only.

**Independence.** The author is Claude Opus 5.5. I am Claude Sonnet 5.5 (`claude-sonnet-5-5`), a different model, on Steve's word of 28 November 2026 that another model may review. The card names Claude Fable 5.2; its usage limit was reached before it could start, so the review is mine. That meets SEC-9's "a second model". It is not a person: a person's independent review of the import and erasing paths is still owed before anyone but the owner is let in (SEC-15). I wrote the review and the tests; I did not write or change any code under review.

# C13: the import page, and a third look at erasing a vault

- **Reviewed:** commit `f63ce4b4` (branch `claude/moneylens-import`), in a clean copy, against `f1c9c23c` (main with the erasing merged), on 28 November 2026. I read `git diff f1c9c23c HEAD -- tools/moneylens docs/moneylens` whole, and the code it leans on (the readers in `src/core`, `ledger.ts`, the store's `flush`, the server's file serving). The erasing is in `reviews/erase.md`, third look.
- **Tests of mine:** `tools/moneylens/tests/third-import.test.ts` (22 tests: 15 pass, 7 `todo`, one for each of findings 1, 3, 4, 5, 6, 7 and 8) and `tests/third-erase.test.ts`. A `todo` test fails while its finding stands. Four of them read the screens' source instead of running it (marked in their names): the screens are Preact components that Node cannot draw, and the browser check is not mine to run.
- **Taking checks out:** in a copy under `/tmp` I took out `worker-src 'self'` from the policy, the rollback in `save`, the loader's end-of-worker line and the loader's ending of a worker that never comes up. Each made a test of mine fail (tests 1, 17 and 8). The files under review were not touched.

## Verdict

**APPROVE.** What I checked and found right, each with a test of mine or a quoted line:

- **Nothing of a file leaves the device or is kept in the clear.**
  - A scan of the code of the import (`Import.tsx`, `room.ts`, `importing.ts`, `ledger.ts`, `pdf.ts`, `pdfload.ts`, `pdfjs.ts`, comments left out) finds no `localStorage`, `sessionStorage`, `indexedDB`, cookie, `fetch`, beacon, socket, `console`, markup setter, `href`, blob, `createObjectURL`, `importScripts` or `data:` URL. The file's name and type are never read.
  - The screen's one way to the server is `HttpRemote`, twice (`store.sync`), which sends sealed chunks.
  - Reading, previewing, saving and flushing a statement with `localStorage`, `sessionStorage`, `indexedDB` and `fetch` all trapped touched none of them.
  - The page's own storage holds `moneylens.lang` and nothing else (`i18n.ts`). No error report, no log line and no URL carries anything of a file: the only history entry is `{ moneylens: "import" }`.
  - Chunks carry the group (`t/<account id>`) inside the sealed content; the server sees chunk ids and sizes, as before.
- **What the vault keeps.** After saving a statement with a full account number (`CHEQUING_NUMBER`), the account, line and import records hold the last four digits and nothing before them; a card number written into a line's own words is cut as well. The one exception is finding 7.
- **Nothing a file writes becomes markup or a link.**
  - `Import.tsx` writes every cell, description, column name and account name as a Preact text child or an `<option>` text. No `dangerouslySetInnerHTML`, no `href` from data.
  - A description with `<img onerror>` and `<a href="javascript:">` comes out of the reader as those literal characters.
  - Words around a file's text are filled in once: `{name}`, `$&` and `$1` in a file's text are not expanded again by `t()`.
- **The page's policy holds.**
  - `worker-src 'self'` is the one addition. Every source in every directive is `'self'` or `'none'`; there is no `blob:`, `data:`, `unsafe-*`, wildcard, `child-src`, `frame-src`, `object-src` or `media-src`.
  - PDF.js's script and worker are served under the names the build gives them (`/assets/pdf-<hash>.js`, `/assets/pdf-worker-<hash>.js`) with `default-src 'none'`, `nosniff`, same-origin resource policy and a year's keeping. So the worker, once running, can fetch, import and evaluate nothing. Names the build does not make (a folder in a folder, `..`, a space) are 404 without asking the store.
  - The author's blob-worker refusal in the browser check I did not run; the policy it relies on I read and tested.
- **PDF.js's loading.**
  - The loader makes one `<script>` (`src = PDF_SCRIPT`) and one `new Worker(PDF_WORKER)`, both paths written into the app by the build. Nothing a page or a file can write reaches either.
  - A script that does not load can be tried again. A worker that says nothing for fifteen seconds, or fails, is ended and refused. A browser that refuses workers (the constructor throws) is a refusal, not a crash. A message other than the build's "up" word is ignored. The screen's end ends the worker and lets go of the port.
  - With PDF.js's own worker code on a message channel (a stand-in for the browser's `Worker`), one worker read a card statement, then a file that is no PDF, then the statement again: a destroyed document does not leave the worker unusable, so a second PDF in one visit works.
  - The statement reader on PDFs: a hundred pages of the card sample (500 lines) read in 37 ms; hostile layouts of 200,000 runs were refused in under 400 ms. I did not find a slow PDF layout, but I did not search exhaustively.
- **Saving.**
  - Whole or nothing: a store that refuses the third record takes the first two back, the new account with them, and leaves nothing pending. Retried, one account is made, once.
  - Into the chosen account only: a preview made for account A does not save into B, nor into a new account; a preview for no account does not save into a held one; a currency that is not the account's is refused. Nothing is written.
  - Lines not twice: a file of two identical purchases saves both; the same file again saves none; a file that overlaps an account holding one of them saves exactly the one it lacks. A line the person calls new is saved, the rest not.
  - The layout kept is the one confirmed, replaced in the same save and kept when none is given.
- **The idle lock** covers the screen, by the way it is built: the fifteen minutes run in `App` over it, and `Import` is drawn only while the view is `open`. When it locks, the screen unmounts and takes the file's text and statement with it. One limit is finding 2.
- **A write that comes back 423 or a vault that is gone** is said, and the lines stay in the device's copy to be sent at the next opening (read in `keep`; the author's browser check covers it, which I did not run). Today's writes used up, and the carry from a vault erased today, are said (`savedQuota`, and 1.11's carry).

## The reviews' obligations for this page

| Obligation | Met? |
|---|---|
| The page's policy holds, with `worker-src 'self'` and nothing else | **Met** (test 1, 2) |
| Parsed statement text is written as text only | **Met** (the scan; test 6) |
| Nothing parsed goes into `localStorage` | **Met** (scan; trapped run) |
| The idle lock covers the import screens, a long parse included | **Met**, with finding 3 (a long parse blocks the timer until it ends) |
| A lock from another tab covers them | **Not met as 1.12 says it**: finding 2 |
| A write that comes back 423, or a vault that is gone, is asked about again, and what was not stored is said | **Met** (by reading) |
| Today's writes used up are said, the carry from a vault erased today included | **Met** (by reading) |

## Findings

### 1. The import screen is not one of the page's own screens as far as the browser's history goes (does not block the merge; fix soon)

**Where:** `web/app/ui/App.tsx`: `LAID` lists `import`, but `laidOf` still reads `said === "devices" || said === "erase" || said === "reset"`.

**What goes wrong:**
- `lay("import")` pushes a history step `{ moneylens: "import" }`. The screen's own "back" and "done" call `unlay`, which goes back a step only `if (laidOf(history.state))`. For the import step that is `null`, so it only sets the screen off. The step stays.
- The person is back on the open vault with one extra step behind them: the phone's back button seems to do nothing the first time. The same happens when the vault locks under the screen.
- A page loaded again on that step does not show the screen, which the comment above `laidOf` says it should. AGENTS.md: "A sheet closes on the phone's back button; a page keeps its address."
- The browser check asserts the step is there on opening (`history.state?.moneylens === "import"`), and not that it is gone after "好了".

**Test:** `finding 1 (reads the source)` (todo).

**Fix:** add `said === "import"` to `laidOf`, and a check in the browser check that `history.state === null` after leaving.

### 2. 1.12 says another tab's lock takes the screen away. It does not (does not block; make the words true)

**Where:** assessment 1.12, "The idle lock": "When it locks, or another tab locks it, the screen goes"; `Import.tsx`.

**What goes wrong:** the screen looks at the server twice: when it comes up, and when saving. Between them nothing asks. Another tab of the same browser that locks the vault sends `vault/lock` for the shared session; this tab still holds the key, shows the preview, and finds out at "save". The save is then sealed into the device's copy and says it is waiting for the next opening, which is safe: nothing is lost and nothing is sent in the clear. This is `devices.md` finding 1 again, for a new screen. Test 22 pins that the screen syncs exactly twice.

**Fix:** say so in 1.12 (the fifteen minutes and the save are what end it), or have the screen ask where things stand now and then. The first is enough while a second tab cannot hold the copy (`cacheTaken`): the other tab cannot have the screen open.

### 3. A file inside the size limit can keep the page from answering for several seconds, and nothing can cancel it (does not block; fix before real statements of unknown origin)

**Where:** `importing.ts`, `readFile` and `reread`; `core/anycsv.ts`, `csv.ts`. IMP-4 says 30 seconds per parse; only the PDF has a clock.

**What goes wrong:** the CSV and OFX readers run on the page's own thread. A file that is a legal statement to the sniffer but made to be slow cost, on this machine: 5.1 s for 50,000 rows of a hundred date-like cells (10 MB); 5.5 s for 9,000 lines of 1,000-character descriptions (9 MB); 4.2 s for the same with mask characters. An ordinary 49,000-line statement took 0.7 s. A phone is several times slower, so a crafted file could freeze the tab for tens of seconds. Nothing runs or leaves; the idle lock fires when the page is free again (`look` reads both clocks), and the file has to be chosen by the person.

**Test:** `finding 3` (todo, time-based: it fails at about 4 s here and would pass on a machine twice as fast).

**Fix, either:**
- read CSV and OFX in the same worker arrangement as the PDF, with the same limit and end; or
- cut the work: stop at the first of 5,000 cells examined for the layout, and a smaller `MAX_LINES` for rows past which the layout search does not look again.

The first fixes what the author may meet on a real 3 MB export on a phone, too.

### 4. A worker that comes up after its screen has gone is left running, and the file is parsed anyway (does not block)

**Where:** `pdfload.ts`, `endPdfReader`: `if (!loaded) return`; `Import.tsx`, `choose`: `lib = await pdfReader()`.

**What goes wrong:** the vault locks, or the person leaves, while the script is loading or the worker is starting (up to fifteen seconds). The screen's cleanup calls `endPdfReader()`, which does nothing yet. The worker then comes up, becomes `loaded`, and `choose` goes on to hand it the file; the result is thrown away because `alive` is false. 1.12's "a PDF still being read goes with its worker" is not true for that window. The file's bytes stay in the worker's memory until the page goes.

**Test:** `finding 4` (todo; it runs the loader with stand-ins for the browser).

**Fix:** after `await pdfReader()` in `choose`, `if (!alive.current) return endPdfReader()`; or give `endPdfReader` a flag that ends a worker as soon as it is up.

### 5. A file is read whole into memory before its size is looked at (does not block)

**Where:** `Import.tsx`, `choose`: `new Uint8Array(await file.arrayBuffer())`, then `readFile`, whose `sniff` refuses past 10 MB.

**What goes wrong:** `accept=` is a hint; a person can pick any file. A video of several gigabytes is read to memory first. A phone browser can end the page then, and the vault, being open in it, is simply locked by the page's end. No data leaves. The 10 MB check is the right one, just late.

**Test:** `finding 5 (reads the source)` (todo).

**Fix:** `if (file.size > MAX_FILE_BYTES) return went(target, { is: "refused", why: "too-big" })` before reading.

### 6. The preview can write an amount differently from how it was read and will be saved, for 17 currencies (does not block)

**Where:** `web/app/ui/common.tsx`, `moneyText`: it divides by the number of decimals the browser's `Intl` gives; `core/money.ts`, `exponentOf`, which the readers count by.

**What goes wrong:** for AFN, ALL, COP, HUF, IDR, IQD, IRR, KPW, LAK, LBP, MGA, MMK, PKR, SLL, SOS, SYP and YER, `Intl` says 0 (or, for IQD, 0 against the reader's 3) while the reader keeps two (three). An OFX statement in HUF with `-1250.50` is read as `-125050` and shown as 125,050 forints. What is saved is right; what the person confirms is not. The file chooses the currency of a new account (`CURDEF`), so a statement in such a currency can be saved after a preview that shows 100 times the amount.

**Test:** `finding 6` (todo; it lists them).

**Fix:** `moneyText` takes the divisor and the digits from `exponentOf`, not from `Intl`.

### 7. A header cell's words are kept in the vault, with whatever they say (does not block; IMP-6 as written)

**Where:** `core/anycsv.ts`, `layoutOf`/`shown(name, 40)`; `ledger.ts`, `save` (`layout` with `names`). 1.12 says so openly: "the layout's column names, as the file had them".

**What goes wrong:** the names are the file's first row of words, cut to 40 characters with long numbers masked. They are meant to be "Date", "Amount". A file whose header carries a name (`Description for Jordan Q Example`) has it saved in the account's layout and kept, sealed. IMP-6: "the holder's name and address are dropped". It is rare, and sealed, and never shown; but "no name" is not true of it.

**Test:** `finding 7` (todo).

**Fix:** keep a name only where the reader recognised its role (`roleOf`) and store the role word; the match with the next file can go by roles and width.

### 8. A write the browser refuses, or a copy that cannot be opened, ends in a screen that never says so (does not block)

**Where:** `Import.tsx`: `keep` (`await store.flush()` inside `void keep(step)`, no `try`); the opening effect (`openRoom`, `store.sync` with no `catch`).

**What goes wrong:** `flush` rejects when the cache cannot be written (a full disk, a browser that refuses). Nothing catches it: the screen shows "saving" for good, and the person cannot tell whether the lines were kept. They were not flushed. The same on opening: a copy that cannot be read leaves "working" and no message. Only "back" gets out.

**Test:** `finding 8` (todo; it shows that `flush` rejects and that `keep` has no `catch`).

**Fix:** catch both and say it (`savedNot`), asking the person to try again.

### Smaller notes, no change asked

- **No check of the file against the account chosen.** The file's last four digits and kind are not compared with the account's; a statement of another card of the same currency goes into the chosen account. The preview shows `Into: <name>` and the person decides, as ACC-3 and IMP-6 ask. A warning when the last four differ is cheap.
- **A CSV with two accounts and a question asked** goes through "which?" again after each answer (the reread returns several statements). It is awkward, not wrong.
- **`mayImport`** asks nothing today. When it asks the server, the `alive` check must come before `save` (now it is after), or a lock during the wait writes into a released copy.
- **Two files at once.** Pressing "other account" while a file is being read lets the older result arrive on the newer screen; the step carries its own target and statement, so what is shown is what is saved.
- **Chinese PDFs.** PDF.js has no `cMapUrl` here, so a PDF that needs a predefined character map is "malformed". Only a function limit.
- **ACC-2.** For a CSV file with no balances the requirement says the user enters the closing balance shown by the bank. The page shows "can't check" and saves with the `unchecked` mark. That is allowed by ACC-2's last sentence, but the entering is not there.

## Tests

**Author's:** `tests/importing.test.ts` (5 tests), the browser check's 33 to 42 screens, `tests/pages.test.ts` and the platform test's policy line. I read them; the first runs in `npm test`. The author's record of checks taken out in turn (17 of 17 on Node, 16 of 16 in the browser) I did not repeat; mine above is a separate small exercise.

**Mine, `tests/third-import.test.ts`:** 22 tests, 15 passing and 7 `todo`: policy and served assets; source scan; storage and network trapped; what the vault keeps; markup in lines and braces in words; the PDF loader with stand-ins (retry, one script, one worker, wrong first words, silent worker, failing worker, no workers, end); PDF.js's own worker on a message channel read three files; ten megabytes refused; three that read more than they should (findings 3 and 5 to 8); lines that look alike; whole or nothing; the chosen account only; the layout kept; the server is looked at twice.

## What was run

In `tools/moneylens` of the clean copy at `f63ce4b4`, Node 22, with my two test files in place:

| Command | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npx tsc --noEmit -p src/server/tsconfig.json` | clean |
| `npx tsx --test tests/third-import.test.ts` | 22 tests: 15 pass, 0 fail, 7 todo |
| `npx tsx --test tests/third-erase.test.ts` | 6 tests: 4 pass, 0 fail, 2 todo |
| `npm test` | 598 tests: 588 pass, 0 fail, 0 skipped, 10 todo (one more `todo` than mine: the earlier review's finding 4) |

Scratch scripts for timings and PDF.js's port are in `/tmp/c13-scratch`; the copy with checks taken out is `/tmp/c13-mut`.

**Not run:** `npm run test:server`, `npm run test:app`, `npm run test:page`, the local runtime and any browser, as the card asks. The author reports that they pass at this head (19 platform tests; the browser check with 42 screens; the page checks); I did not see those runs. I did not run the build, so I did not see the two PDF.js files as built: what I know of them is from `build-app.mjs` and from the policy test. No network was used, nothing was committed, and only my four files were written.

## Only a deployment or a phone can show

- **The build's output:** that `pdf-<hash>.js` puts `MoneyLensPdf` on the global and the worker really is a classic script that says the "up" word last; that no part of either calls `fetch`, `import()` or `eval` in a way the `default-src 'none'` of their own answer would refuse and PDF.js would then fall back from. The author's browser check read a card through it; a bank's real PDF, with fonts and character maps, only a phone and a real statement show.
- **Safari (iPhone):** workers from `worker-src 'self'`; a 10 MB `arrayBuffer`; the time finding 3 takes there.
- **Web Locks** with the screen over the open vault (`cacheTaken`), as `devices.md` named.
- **The cost of the extra chunks** an import writes: a statement of 500 lines is a handful of chunks; the daily writes (LIM-1) per import, and the vault's bytes, against the Free plan, are to measure at the first deployment.
- **BAK-3:** 1.12 says rows deleted from an object's database can be restored within 30 days; that is Cloudflare's document, not something tried. Whether an object emptied with `deleteAll()` can be is not said, as 1.12 admits.

## Obligations on the next slices

**The transactions and categories screens:**
- Show every line's text as text, as now. Never build a link, a style or a class name from it.
- Editing a line or a category must not write the old words anywhere but the vault; a rule built from a line's words (CLS rules) is user data and must be bounded in time (a rule's pattern run over 50,000 lines is the next reader that can hang the page; use plain phrases, not patterns).
- A line removed or changed after an import must keep the import record's counts honest (`lines`, `duplicates`).
- Import counts on two devices that import the same file before either syncs will save its lines twice; the transactions screen needs a way to see and remove exact duplicates.

**The dashboard:**
- Everything it adds up comes from the vault on the device. No total, category or merchant is sent to anything, including an analytics tag, a font, or a chart script from elsewhere: the policy forbids it, and a chart library must come as a script of the app's own, with its own review.
- Amounts through the same `moneyText`, once finding 6 is fixed.

**Export:**
- A file made on the device by `Blob` needs `blob:` somewhere in the policy for a download (`img-src`/`connect-src` do not allow it; an `<a download>` of a data or blob URL is not covered by `script-src`). Say which directive, and if one is added, add it to this review's policy test and keep `worker-src` as it is (a blob worker is exactly what the test refuses).
- VAULT-5's "it prompts for an export" before erasing is owed once export exists.
- An exported file is the one place that statement text leaves the vault in the clear; it must say so, and name no account number past its last four digits.

**Whatever reads files next (a second import path, a bank-specific parser):** run it where the PDF runs, in a worker with a clock, and ask `file.size` first.

**Before anyone but the owner is let in:** findings 1 to 8; the main site's limits and deleting the account (the erasing review); BAK-3's `deleteAll` question; a person's review of the import and erasing paths.

No real account, statement, key or token is in this review or in my tests. Every value is invented.
