VERDICT: CHANGES for 69e78eb1 (pull request #907). One finding blocks the merge: finding 1, the gate. The fix of the third look's finding 1 is real for a gate that is shut at the due time, and not for a gate that was shut earlier in the seven days and is open again at the due time. The assessment says the second holds too (1.11, "seven days, less an hour at most, after the gate last kept the account out"). It does not. The other four findings (2 to 5) do not block. Everything else the card asks about holds.

**Independence.** The author is Claude Opus 5.5. I am Claude Sonnet 5.5 (`claude-sonnet-5-5`), a different model, on Steve's word of 28 November 2026 that another model may review. I am another instance of the reviewer of C13 and I did not write or change any code under review. That meets SEC-9's "a second model". It is not a person: a person's review of the import and erasing paths is still owed before anyone but the owner is let in.

# C14: the fixes for the import page's review and the third look at erasing

- **Reviewed:** commit `69e78eb1`, in a clean copy, as `git diff 04f62550 HEAD -- tools/moneylens docs/moneylens`, and the code it leans on (`erase.ts`, `ways.ts`, `gate.ts`, the store's `seal`, `save` and `run` in `vault/sync.ts`, the worker's alarm and its setting of it, `Import.tsx` whole in the parts that changed).
- **Tests of mine:** `tools/moneylens/tests/review-fixes.test.ts`: 25 tests, 20 pass, 5 `todo` (a `todo` test fails while its finding stands: findings 1 to 5). Two of them read a screen's source (marked), since Node cannot draw a Preact screen. Every id, name, number and proof is invented.
- **Taking checks out:** I did not repeat the author's exercise, and I did not take lines out of a copy this time. My tests of the right-proof rule and of `wakeErase` are written from the rules, not from the author's tests.

## The earlier findings: does each fix hold?

| Finding | Holds? |
|---|---|
| Erasing 1: the gate keeps the account out | **Partly.** A gate shut at the due time is handled. One shut earlier and open by then is not seen (finding 1 below). |
| Erasing 2: the address change | **Holds.** `signEveryoneOut` holds the erasing when it ends sessions, only then, never brings one nearer or makes one (test 10). |
| Import 1: the history step | **Holds**, by reading: `laidOf` is `Object.hasOwn(LAID, said)`, and the browser check now asserts `history.state === null` after "back" and after the phone's back. I did not see that check run. |
| Import 3: CSV and OFX on the page's thread | Left, as the card says. |
| Import 4: a worker that comes up after its screen | **Holds** for the order the finding was about; a neighbouring order is finding 5 below. |
| Import 5: the size before the read | **Holds**: `file.size > MAX_FILE_BYTES` comes before `arrayBuffer()`, and a read that throws is "malformed". |
| Import 6: amounts in 17 currencies | **Holds.** `moneyText` takes its digits from `exponentOf`, the same table the readers count by, with minimum and maximum equal, so `Intl` cannot disagree or throw on that. |
| Import 7: header words kept | **Holds for new layouts**; a layout kept before marks keeps its words (finding 2). |
| Import 8: a copy that cannot be written | **Holds for the case the finding named** (test 18); two edges are findings 3 and 4. |
| Import 2: another tab's lock | Said, not changed, as before. |

## The right proof first (card, point 1): holds

`act` skips the due-erasing step only for `vault/unlock`; there, a right proof calls the erasing off, and any other outcome runs the same step (`settleDue`) before the answer. What I tried, at five seconds past the due time, with the alarm lost (tests 1 to 4):

- A right proof of the passphrase or of the recovery code calls it off; the vault and its three chunks stay and no erasing is pending.
- A wrong proof for a real way, a right proof sent against the other way's id, a proof for a way that is not there, an id that is not an id, a locked session's press on "call it off", another signed-in session reading the vault, and another asking again: each finds the vault gone, with its chunks.
- Order: a right proof first, then a wrong one: called off, the wrong one counts as a wrong try and nothing more. A wrong one first, then the right one: erased by the first, the second finds no vault.
- Turned-away proofs: ten wrong proofs from a stranger just before the due time fill the count and push the due time past the hour, and a holder's right proof inside that hour is turned away (429) with the vault still there; an hour on, it calls the erasing off. So the count cannot be used to erase, and does not save a vault either.
- A proof is the one thing that gets in first, and it needs a way's proof, the same thing that opens the vault. Whoever holds only the mailbox gains nothing: before the due time a right proof called it off, and a guess is counted as before (ten an hour, thirty a day). Nothing leaves a due vault that a stranger could keep, and no right proof erases one.
- A note, not a defect: a session that has the vault open and presses "call it off" after the due time finds it gone. I could not build a case where this matters: a session lives 12 hours, and a press needs the session unlocked before the erasing was asked.
- A smaller note: the app's first request after the gate opens is a read of the vault, not the proof (the person types the proof after seeing the screen). So the right-proof rule helps only when no alarm and no other request got there first. With `wakeErase`, that window is now small. It is a safe rule, but a weaker one in practice than its comment suggests.
- After a right proof, the alarm set for the old due time wakes, finds nothing pending, and sets nothing (test 4).

## `wakeErase` (card, point 2)

What holds:

- **Every way the gate keeps the account out** is the same as the door's. For seven settings and account states (closed, owner and not the owner's, owner mode with the account not listed, list with and without the account, no setting to read) the alarm keeps the account out exactly where a request would get 403 (test 5). `admits` includes the closed gate, so `wakeErase` needs no separate test for it.
- **Cost:** while it keeps out, each hour is one update of the erasing row and one alarm set; no line is written to the events log (48 hours checked, test 6).
- **An alarm never set again:** once nothing is pending it returns null; after a right proof it returns null. **Set too often:** at most once an hour while the gate is shut; once the gate is open the next alarm returns to the due time, and a read of the vault sets the alarm only if it differs (test 8).
- **The account's own row missing** counts as kept out: the alarm wakes every hour for good and the vault is never erased (test 7). Nothing in the code deletes that row; it can only come from a damaged database. Noted, not a finding.
- Clocks: `wakeErase` returns null for a time that is not one; `holdErase` only ever moves the due time later.

### 1. The gate is looked at only at the due time, not while it is shut (blocks the merge)

**Where:** `account.ts`, `wakeErase`; `worker.ts`, `alarm()`; the setting of the alarm to the due time (`wake: erasing.due`).

**What goes wrong:** the alarm is set for the due time and nothing runs before it. A gate shut an hour after the erasing was asked for and opened half an hour before the due time is never seen. At the due time the alarm finds the gate open and erases. The holder, kept out by the gate for nearly all of the seven days, had thirty minutes. That is exactly the case the third look described ("it needs the operator to shut the gate for most of seven days"); the fix covers it only if the gate is also shut at the due time. The comment on `wakeErase` and 1.11 ("falls due seven days, less an hour at most, after the gate last kept the account out") say more than the code does. No other request reaches the vault while the gate is shut, so only an alarm can see it.

**Test:** `finding 1` (todo) in the object with the setting changed as the operator would: it asks for the erasing, shuts the gate an hour on, opens it before the due time, fires the alarm at the due time, and finds the vault gone.

**Fix, either:**
- while an erasing is pending, wake every hour (or every day, and say "less a day"), `min(due, now + HOUR)`, in `alarm()` and in the `wake` that requests set, and keep the rest as it is; a pending erasing then costs one alarm an hour for seven days. Or:
- keep the code, and say in 1.11 and in the comment what is true: the seven days are held only by a gate that is shut at the due time or after it. This is the smaller change, and a weaker promise. It blocks as written because a claim in the assessment is not true.

## The marks (card, point 3): holds, with one gap

- A kept layout holds `~` and sixteen hex digits for each column, and none of the header's words: a header `Description for Jordan Q Example` leaves nothing of "Jordan", "Example" or "Description" in the layout (test 11).
- What a mark matches (test 12): the same name in any case, spacing and punctuation ("Posting Date" and "posting-date"; "Amount (CAD)" and "amount  cad"); not "Date" and "Dates", not "Debit" and "Credit", not "Amount" and "Amount CAD"; names in other scripts told apart; an empty name has a mark like any other. Past 40 characters the name is cut first, so two headers that differ only after the fortieth match, as they did before marks; a long number inside a name is cut to its last four digits first. Neither is new.
- A file of the same bank reads with the layout kept for it, in any case; a file with a different name in one column, or the columns in another order, does not (test 13).
- A layout kept before marks still matches by its words, and a wrong word does not match (test 14).
- Nothing else keeps a header's words in the vault: the account, line and import records have no `names` field (test 16). The words are shown in the column-picking screen from the page's memory, cut to 40 characters with long numbers masked, as before.
- The mark is not a way to keep a name secret from someone who can guess it: it is a 64-bit non-cryptographic hash of plain words, so a short guessed name can be confirmed. The vault is sealed and the layout is inside it; the claim "nothing to read the words back from" in the code's comment is a little too strong, and "not the words" is what is true.
- A layout kept before marks whose first name starts with `~` is read as a mark and matches nothing: the file is worked out afresh. Safe; rare.

### 2. A layout kept before marks is never rewritten as marks (does not block)

**Where:** `anycsv.ts`, `readCsvAs` hands back the layout it was given; `Import.tsx`, `show(...)` keeps `reading.layout`; `ledger.ts`, `save` (`store.change(account.id, { layout })`).

**What goes wrong:** a file that matches an old layout reads with it, and the screen saves that same layout again, words included. A header that named its holder stays in the vault for as long as the account lives, though 1.12 says only that old layouts "still match by their words". It is sealed and never shown, and the page has been in use for a day, so there are few.

**Test:** `finding 2` (todo).

**Fix:** when `readCsvAs` matches a layout whose names are not marks, return the layout with marks (`names.map(headerMark)` from the table's own names) so that the next save upgrades it.

## Saving when the copy cannot be written (card, point 4): holds; two edges

The decision after `save(...)` is as the source says (test 17 checks it against the screen's text) and I ran it against a store and a server with a cache that refuses:

- A copy that cannot be written at all: `flush` rejects, `sync` rejects before anything leaves (the copy is on record first), the screen says "it may not be saved", the server holds nothing, and a later opening of the copy finds no record (test 18).
- A copy that refuses once and then writes: if the sync sends everything, "sent" is said, and it is true: the server has the chunks and the copy has the four lines (test 19).
- A copy that writes, with the server out of reach: never "sent"; the lines are in the copy and are found there after (test 20).
- So "sent" is never said of lines that are not on the server. After "may not be saved", the page's memory holds the lines until the screen goes; the copy holds nothing of them, and the screen says how to tell and that a file imported again is not saved twice.

### 3. "May not be saved" can be said of lines that are on the server and on the device (does not block)

**Where:** `Import.tsx`, `keep`: a `sync` that throws makes `synced = null`, which is always "unsure".

**What goes wrong:** `sync` writes the copy before a push and again after the server took the chunk (`run`, `await this.seal()`). If the second write refuses, the push has happened and the first write holds the lines, and `sync` rejects. The screen says "may not be saved" and "import again" of lines that are saved on both. The words are hedged ("may"), the import is not doubled, and what it costs is a person who imports a file again into a new account and gets a second account. It needs a cache that refuses only on the second write.

**Test:** `finding 3` (todo): saves 1 and 2 succeed, 3 and later refuse; the server has the chunks, the copy has four records, and the screen says unsure.

**Fix:** after a `sync` that throws, if `flush` had succeeded, say what is known: "saved on this device; whether it reached the server is not known", and ask the same question of the server as the open vault does. Or leave it and say in 1.12 that the words can be too careful.

### 4. In a window that keeps nothing, "saved on this device" is not so (does not block; it is older than this change)

**Where:** `Import.tsx` never reads `room.cache` (test 22, reads the source). `room.ts` opens a `MemoryCache` where the browser keeps nothing; `savedPending`, `savedLocked`, `savedQuota` and `savedFull` all say "saved on this device ... goes to the server next time".

**What goes wrong:** in a private window, with the server out of reach (or locked, or the day's writes used up), the statement is in the page's memory and nothing else; leaving the screen releases it (test 23: a new opening starts empty). The Home screen says `cacheNone`; the import screen says nothing. The lines can be imported again from the file.

**Fix:** when `room.cache === "none"`, show the "this window keeps nothing" line on the import screen, and say "not saved" (not "saved on this device") in those four messages.

## The loader (card, point 5): holds for every order of start, end and "up"; one neighbouring order does not

Tested with a stand-in for the browser's document and Worker, on fresh copies of the module (tests 24 and 25):

- Two starts at once: one script tag, one worker, the same PDF.js.
- Start, up, end: the worker is ended and the port let go. Start, end while it comes up, "up" late: ended at once, refused, the late word changes nothing, nothing loaded. End with nothing started, twice: nothing. Start, end before the script is up: no worker is ever made.
- A message other than the build's word is ignored; a worker that says nothing for fifteen seconds, or fails, is ended and refused (the author's tests; I read them and the code).

### 5. A screen that starts just after another's end, before the script is up, is refused (does not block)

**Where:** `pdfload.ts`, `pdfReader`: `coming ??= start(ends)`.

**What goes wrong:** the first screen's start was begun before the end, so its answer is a refusal. A second screen that asks before the script is up joins that same start and is refused too, with "this browser cannot read PDFs", though nobody ended its own. Closing and opening the import screen during the script's load (a few seconds on a slow network, a hundred and more kilobytes of PDF.js) does it; asking once more works.

**Test:** `finding 5` (todo).

**Fix:** in `endPdfReader`, set `coming = null` as well, so a start that comes after the end begins its own (the old one's `finally` then must not clear the new one: compare before clearing).

## Also new in this change

- "The preview says when the file's account number is not the account's": read, and in the browser check's script, which I did not run. The comparison skips when either number is missing, which is right.
- "A lock while `mayImport` is asked writes nothing": `alive` is looked at before `save`, not after it. Right.
- The `Home` screen's try/catch around opening the copy shows `roomBroken`; same words as the import screen. Reads right.

## Tests

**Mine, `tests/review-fixes.test.ts`:** 25 tests, 20 pass, 5 `todo` (findings 1 to 5). Right proof first, in nine kinds of request, two orders, the turned-away hour, and the alarm after a right proof; `wakeErase` against the door for seven settings, its cost and its end, the missing row, the early alarm, `signEveryoneOut`; the marks; saving with four kinds of cache; the loader.

**Author's:** I read the changes to `erase.test.ts`, `third-erase.test.ts` (the due-time test, restated to the new rule: right proof at the due time calls it off, a wrong proof and another request find it gone; my own earlier test is correctly changed), `third-import.test.ts`, `importing.test.ts`, `pdfload.test.ts`, `anycsv.test.ts` and `fixture.test.ts`. The one that is the author's weakest is the alarm's: it calls `wakeErase` at chosen times and so cannot see finding 1, which is about the alarm not being there.

## What was run

In `tools/moneylens` of the clean copy at `69e78eb1`, Node 22:

| Command | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npx tsc --noEmit -p src/server/tsconfig.json` | clean |
| `npx tsx --test tests/review-fixes.test.ts` | 25 tests: 20 pass, 0 fail, 5 todo |
| `npm test` | 628 tests: 621 pass, 0 fail, 0 skipped, 7 todo (my five and two earlier) |

**Not run:** `npm run test:server`, `npm run test:app`, `npm run test:page`, the local runtime and any browser, as the card asks. The author reports they pass at this head (19 platform tests; the browser check with 43 screens; the page checks); I did not see those runs. I did not build the app. I did not take lines out of a copy this time. Nothing was committed, no network was used, and only my two files were written.

## Only a deployment or a phone can show

- That the platform fires the alarm hourly while the gate is shut, and what an alarm set an hour costs on the Free plan (the fix for finding 1 relies on it).
- The history step and the "back" button of the import screen on a phone; the screen after a real quota refusal in Safari (the browser check refuses every write; Safari refuses differently).
- Real statements in PDF with fonts and character maps (unchanged).

## Obligations on the next slices

- **Before anyone but the owner is let in:** finding 1; findings 2 to 4; the mail for an erasing asked; a person's review of the erasing and import paths.
- **Anything that adds a way to keep the owner out of MoneyLens** (a maintenance mode, a kill switch) must either hold an erasing the way a sign-out does or be seen by an alarm that runs while it lasts.
- **The CSV and OFX reader in a worker** (import finding 3): ask `file.size` first, give it the same clock and the same end as the PDF, and keep it out of the first download.
- Anything that reads a layout kept with an account must go through `headerMark` or `sameName`; none may compare or keep a header's words.

No real account, statement, key or token is in this review or in my tests. Every value is invented.
