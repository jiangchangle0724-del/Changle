VERDICT: APPROVE for 92c0b3b2 (pull request #907). Two findings, neither blocking; both are small and can go in the next slice. The five findings of the earlier review (`import-fixes.md`) are fixed, finding 1 (the one that blocked) included, and finding 3 of the import page's review (the readers on the page's thread) is fixed.

**Independence.** The author is Claude Opus 5.5. I am Claude Sonnet 5.5 (`claude-sonnet-5-5`), a different model, on Steve's word of 28 November 2026 that another model may review. I am another instance of the reviewer of C13 and C14, and I did not write or change any code under review. That meets SEC-9's "a second model". It is not a person: a person's review of the import and erasing paths is still owed before anyone but the owner is let in.

# C15: the hourly wake, the readers' worker, what is said after saving, the old layouts

- **Reviewed:** commit `92c0b3b2`, in a clean copy, as `git diff 69e78eb1 HEAD -- tools/moneylens docs/moneylens`, and what it leans on (`erase.ts`, `gate.ts`, `vault/sync.ts` for `status().pending`, the worker's asset route and its headers, `Import.tsx` whole in the parts that changed).
- **Tests of mine:** `tools/moneylens/tests/review-reader.test.ts`: 16 tests, 14 pass, 2 `todo` (a `todo` test fails while its finding stands: findings 1 and 2). Every id, name, number and proof is invented. Two tests read source (marked): the screen is a Preact component that Node cannot draw.
- **Taking checks out:** I took two lines out, one at a time, in a scratch copy under /tmp (since removed): `nextWake` changed back to the due time alone (4 of my tests fail, besides my two `todo`), and `afterSaving`'s first line changed so that a sync that threw is not "sent" (1 fails). The files in the worktree were not changed.
- **Written from the rules, not from the author's tests.** The model of "kept out" in my first test is my own, apart from the code's.

## The earlier review's five findings: does each fix hold?

| Finding | Holds? |
|---|---|
| 1. The gate looked at only at the due time (blocking) | **Holds.** See the hourly wake below. A gate shut at any hour of the seven days is seen. |
| 2. A layout kept before marks never rewritten as marks | **Holds.** `readCsvAs` hands back marks. Tried on ten awkward headers (a long one, digits, a masked card number, Greek, Chinese, accents, runs of spaces): the marks it makes from the old words are exactly the marks the reader makes from the same header, so what is saved matches the next file (test 15). |
| 3. "May not be saved" said of lines on the server and the device | **Holds** for the case named: a sync that throws after the server took everything, with nothing left to send, is "sent". See finding 2 below for a neighbouring case. |
| 4. "Saved on this device" in a window that keeps nothing | **Holds.** `keeps: room.cache === "ok"` is read; `savedNowhere` is said. `room.cache` has only two values (`ok`, `none`). |
| 5. A start just after an end joined the start given up | **Holds**, by reading and by the author's new test: `endPdfReader` clears `coming`, and a start clears it only if it is still its own. I did not re-run the loader in a browser. |

**Finding 3 of the import page's review (the readers on the page's thread): fixed.** CSV and OFX files, and a PDF's pages, are read in a worker with a 30-second clock; the screen has no call to a reader of its own (its source holds four `readIn` calls and no `readFile`, `reread` and so on: test 12). I followed the imports file by file (test 6): the app's entry reaches no reader by value; the worker's reaches no screen, no vault code, no `src/web`, no server code. I also built the app (`node scripts/build-app.mjs`: script 162 KB, the readers 41 KB): `BANKTRANLIST`, `CCSTMTRS`, `STMTTRN` and `titulaire` are in the readers' script and not in the app's; `%PDF` and `OFXHEADER` likewise. The code that moved to `answers.ts` is identical to what it was (I compared the text).

## The hourly wake (card, point 1): holds

What holds, and what I tried:

- **Never erased early, never late.** A model apart from the code: an erasing asked for, a gate that runs shut and open at random for 20 days (a closed gate, and a list without the account), then open. 60 random runs (test 1): the vault is erased at exactly seven days after the last wake that found the gate keeping the account out, never before and never after, and the object never sleeps more than an hour while one is pending. Nothing in the wake moves a due time earlier: `holdErase` only moves it later, and `settleErase` erases only when `now >= due`.
- **The request path.** A request sets the alarm only if none is set or one is set for later. A read after a lost alarm sets one; a read after an alarm set for the due time (as 0.24 left them) brings it to within the hour (test 3). Reading again and again sets nothing more.
- **The alarm path.** If setting the next alarm is refused inside `alarm()`, the handler throws, so the platform runs it again; in a request the same refusal is only logged, as before (test 4). A wake with the gate shut commits its hold in one transaction before it asks for the next alarm.
- **Cost.** With the gate open, a pending erasing costs 168 wakes in seven days (169 with the one that erases) and writes nothing: the erasing row is unchanged between wakes and the events log gets only the line that says it was erased (test 2). With the gate shut, one small write an hour, as before.

Left as they are, said plainly (they are not findings):

- **An alarm from before 0.25.** An erasing asked for under 0.24 has its alarm at the due time. The first read of the vault by any signed-in session brings it to within the hour (tested); with no read, the old gap stays until the due time, and a gate shut for days and open at the due time is not seen (tested, test 3: it is erased at the due time, as 0.24 did). Only erasings pending at the deploy are affected, and MoneyLens is open to the owner alone. Before anyone else is let in, or if an erasing is pending when this is deployed, open the app once from a device.
- **A lost alarm with the gate shut.** If the platform loses the alarm (not the same as a refusal, which is retried) and the gate is shut for most of the seven days, nothing looks at the gate, and the first request after it opens finds the vault due and erased (test 5, pinned). It needs a platform that loses an alarm, which Cloudflare says it does not.
- **A session's idle limit.** A request from a session that has been idle a while is refused (401) before the due check, so only a live session or the alarm erases. Not new.
- **What it costs at scale.** One alarm an hour for each account with an erasing pending. Alarms are requests to the platform. With the owner alone it is nothing. When MoneyLens opens to everyone, anyone can start a vault and ask for it to be erased, so the count of accounts with an erasing pending is no longer small; look at the platform's daily limits for requests and rows written then (I could not see what a Free-plan alarm counts as; that is for the deployment).

## The readers' worker (card, point 2): holds, with one edge

What crosses to it: the file's bytes (or a CSV's text, or a PDF's pages as PDF.js took them out), the hints (kind, currency, today's date, a kept layout), a number. Back: a `Reading`. Everything is data; I ran every kind of file (CSV, OFX, a PDF's first bytes, junk) through `answer` and structured cloning and got the same reading back (test 8). No account number comes back raw (IMP-6).

Whether anything of a file can leave by it: the worker's files (the closure of `web/app/reader.ts`) hold no `fetch`, XHR, WebSocket, `sendBeacon`, `importScripts`, storage, nested worker or dynamic import, and the one place that posts is `reader.ts` (test 7, over the source of every file and over the built script). Beyond the code, the script is served under `/assets/` with `reply`, which puts `default-src 'none'` on every answer except the page's own, so the browser keeps the worker from fetching or connecting even if the code were changed. I could not see a browser enforce that here.

The cases the card names (tests 9 and 10, with a stand-in for the browser's `Worker` of my own):

- **Never answers.** The page's timer gives it up at 30 seconds from the call (the worker's start is counted), refuses `too-slow`, ends the worker, and the next file gets a new one. The page's timer is what ends it, so a loop in the worker cannot stop it.
- **Answers late.** After the clock the worker is ended and its number is no longer waited for; a stray late message is ignored. Numbers only go up and are never reused, so a late answer cannot be taken for a later reading's.
- **Answers another reading's number, a number nobody asked for, or answers twice.** Each reading gets its own answer once; the stray ones change nothing.
- **Fails.** A worker that cannot start, or cannot run, refuses what waits `no-reader`. The reader code catches what a reader throws and answers `malformed`.
- **The end.** The screen's end ends the worker and refuses what waits; each of the four readings checks `alive` before it is used (test 12). The browser check, which I did not run, looks that the worker is ended.
- **Two screens.** One module, one worker; a screen going ends it and the next starts its own. Preact runs the old screen's cleanup before the new one's effects, so the new screen's worker is not ended by the old one.
- **The page's thread.** Not reachable: see above.

### 1. Two readings at once share one worker and one fate (does not block)

**Where:** `readerload.ts`, `readIn`/`endReader`; `Import.tsx`, the `reading` step, which still shows the link "import into another account".

**What goes wrong:** the screen cannot start a second reading by choosing a file (the picker is hidden while it reads), but the link to another account is still there. A person who follows it, picks an account and a file while a slow file is still in the worker starts a second reading in the same worker. When the first one's 30 seconds run out, `endReader` ends the worker and refuses every reading waiting with `no-reader`, so the second is told "Statement files can't be read in this browser. Try another browser", ten seconds into its own thirty. The first's `too-slow` also arrives and `went` puts the screen back on the first account's file step, over what the person was doing. Nothing is saved or shown wrongly: each preview names its account and saving is by press. It is a confusing message for a file made to be slow, and a screen that jumps. (The same jump already existed for a slow PDF.)

**Test:** `finding 1` (todo): the second reading is refused `no-reader` ten seconds into its own.

**Fix, either:** hide the "another account" link while reading (the smaller one); or give `readIn` a number per screen's step and ignore a reading whose step has changed; and have a clock that ends only the reading that ran over (and the worker, but refuse the others with `too-slow`'s neighbour, not "no reader", or run them again on the next worker).

### 2. A file whose lines were all saved before is said to be waiting to be sent (does not block)

**Where:** `saving.ts`, `afterSaving`, when `pending === 0` and the sync did not succeed.

**What goes wrong:** when every line of a file is already in the vault (the screen says 0 added, N skipped) and the server cannot be reached, nothing is left to send, but the sync's failure is still said: "saved on this device, not yet on the server (offline)". In a window that keeps nothing it says "not saved", of lines that were saved and sent earlier. Harmless, since a second import is skipped anyway, but untrue. The first rule of the table is right for the cases it names; it does not cover "nothing to send, sync failed".

**Test:** `finding 2` (todo), with a real store.

**Fix:** when `pending === 0` and the sync did not say the vault is gone, say "sent" (or a plainer "nothing new to send"); the server already has it, and the sync's own failure is about reading, not writing.

## `afterSaving` (card, point 3): holds

I checked every combination of its inputs (seven syncs, kept or not, pending 0/1/5, locked or not, keeps or not) against two facts worked out apart from it: whether the lines are on the server (nothing left to send, and the sync either succeeded or threw) and whether they are on this device (the copy took them, and the device keeps anything) (test 13).

- "Sent" is never said of lines not on the server; and it is always said of lines that are. `pending` counts a chunk whose records differ from the server's copy or that is sent and not acknowledged (`Store.status`), not only sealed ones, so a sync that threw before sealing cannot make it zero.
- "Saved on this device" (pending, locked, quota, full) is said only when the copy took it and the device keeps something.
- "Not saved" (gone, nowhere) is said only of a vault the server no longer has, or of a device that keeps nothing with the server not having it. "Gone" is first, so a device that keeps nothing still hears that the vault is gone.
- "May not be saved" is said only where the copy refused or the sync threw before the server took it all, and the device keeps something. The author's cases against a real store (a cache that refuses on its first, on its third write) are in `review-fixes.test.ts` and now pass, no longer `todo`.
- All eight messages exist in Chinese and English (`savedNowhere` is new).

## Old layouts given marks (card, point 4): holds

- An old layout goes on with marks and is saved again with marks (above). A header that names a holder leaves nothing of the holder in the layout, the statement or its lines, read three ways (test 16).
- Nothing else keeps a header's words: the account, line and import records have no `names`; the unclear table (`Reading` `unclear`) holds names cut to 40 characters with long numbers masked, in the page's memory only, and the column screen shows them. The layout the person's picks make (`layoutOf`) is marked from those cut names, and `headerMark` of a cut name equals `headerMark` of the full one (`shown` is idempotent here: tested in test 16 and by the ten headers).
- An account whose next file is not a CSV (OFX, PDF) keeps its old layout with its words until a CSV is imported into it. That is inherent, and few.
- As in the earlier review, the mark is a 64-bit hash of plain words: it is not a way to keep a short guessed name secret, and "nothing to read the words back from" in the comment is a little too strong.

## Also read

- The assessment's 0.25 text (1.11, 1.12): true to the code, with one word more to add: an alarm set under 0.24 stays at its due time until a read of the vault (the author says so: "as an object set it, before 0.25").
- The build: `READER_WORKER` is defined by the build and its hash is in the app script; the served name matches the asset route's pattern; `worker-src 'self'` allows it and nothing else.
- `check-app.ts`: the animation wait before the accessibility check; the worker's start and end checks. Read, not run.
- The changes to `second-erase.test.ts`, `erase.test.ts` and `pdfload.test.ts` restate the alarm to the hourly wake, correctly; none loosens a check. The earlier reviewer's `review-fixes.test.ts` has its `todo`s made into real tests by the author for the five findings; the cases are the ones I read.

## Tests

**Mine, `tests/review-reader.test.ts`:** 16 tests, 14 pass, 2 `todo` (findings 1 and 2). The model of the erasing over 60 gates, its cost, the alarm under 0.24 and the lost alarm, a refused alarm, the import graph, the worker's source and built script, the cloned readings, the loader's late, stray and doubled answers and its clock, `afterSaving`'s table, the old layouts' marks.

**Author's:** read.

## What was run

In `tools/moneylens` of the clean copy at `92c0b3b2`, Node 22.23:

| Command | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npx tsc --noEmit -p src/server/tsconfig.json` | clean |
| `npx tsx --test tests/review-reader.test.ts` | 16 tests: 14 pass, 0 fail, 2 todo |
| `npm test` | 651 tests: 648 pass, 0 fail, 0 skipped, 3 todo (my two and one earlier) |
| `node scripts/build-app.mjs` | built: app script 162 KB, readers 41 KB; searched for what each holds |

**Not run:** `npm run test:server`, `npm run test:app` and `npm run test:page`, as the card asks, and no browser and no local runtime. The author reports they pass at this head (19 platform tests; the browser check with 43 screens; the page checks); I did not see those runs. Nothing was committed, nothing was changed on GitHub or Cloudflare, no network was used, and only my two files were written (the build wrote to `dist/`, which is not under review).

## Only a deployment or a phone can show

- That the platform fires the hourly alarm and what it counts as on the Free plan.
- That a browser applies `default-src 'none'` to the readers' worker and ends it at the clock; Safari's own handling of `terminate()` during a long synchronous loop.
- The screen's jump in finding 1 on a phone.
- Real statements in PDF with fonts and character maps (unchanged).

## Obligations on the next slices

- **Before anyone but the owner is let in:** a person's review of the erasing and import paths; the mail for an erasing asked; look at the cost of an alarm an hour for every account with an erasing pending; findings 1 and 2.
- **If an erasing is pending when 0.25 is deployed:** open the app once from a device so that the alarm moves to within the hour.
- **Anything that adds a way to keep the owner out of MoneyLens** (a maintenance mode, a kill switch) must hold an erasing as a sign-out does, or be seen by the hourly wake.
- Anything that reads a layout kept with an account must go through `headerMark` or `sameName`; none may compare or keep a header's words.
- A new reader must go in the readers' worker, not the app: the check of the built scripts is what keeps it so.

No real account, statement, key or token is in this review or in my tests. Every value is invented.
