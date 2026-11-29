VERDICT: CHANGES

Review SEC-9 of PR #976 (branch claude/moneylens-change-secrets-2, head 66eeac2f), "a new passphrase, a new recovery code" (VAULT-7, T-25). Reviewer: Claude Sonnet 5.5, a separate agent from the author, the same model family as the author's, so independence is limited.

## Commands run and results
- Detached worktree at 66eeac2f, `npm ci` in tools/moneylens. (npm audit warnings only.)
- `npx tsc --noEmit`: exit 0, no output.
- `npm test` (full): 951 tests, 951 pass, 0 fail.
- Mutation runs: `npx tsx --test tests/replace.test.ts tests/door-replace.test.ts tests/devices.test.ts tests/shell.test.ts tests/ways.test.ts tests/door.test.ts` (57 tests, all green unmutated) against 88 applied one-at-a-time mutants in scratch copies (/tmp/mutw0..3, node_modules symlinked). Tally below.
- I did not run `npm run test:app` or the browser steps in `scripts/check-app.ts` (told not to). So the screen `Secrets.tsx` has no test of mine behind it. I read it.
- Everything is invented data. Nothing was pushed, committed or commented on. The worktree is removed.

## Summary
The server side is careful and I found no hole in it. Authorization, the order (way checked before the proof), the count, the one transaction, the marks and the erasing interplay all hold, and I could not break them by reading. The app side has one real bug: the passphrase screen never keeps the replacement for a retry, so the "send the same one again and it settles" promise is not true for a new passphrase (finding 1). The tests miss several properties the earlier reviews required (finding 2). Those two are why this is CHANGES and not APPROVE. The either-secret departure is sound enough. The fingerprint deferral is acceptable for now.

## Findings

### MEDIUM 1. The passphrase screen never keeps the replacement for a retry (web/app/ui/Secrets.tsx:101-104)
`start()` does `setTyped("")`, then for a passphrase `return void send(prepared.replacement)`. `setMade(prepared.replacement)` runs only for the recovery code (line 104). `made` is set nowhere else (grep: lines 55, 65 reset it, line 104 sets it). So for a passphrase change:
- `waiting` (line 158) is never true, the line-80 branch `if (made && what === "passphrase") return void send(made)` is dead code, and the same replacement is never sent again.
- After "offline", "server", "unknown" or "busy", the screen says "try again" (and for "unknown": "Trying again settles it: a change already made isn't made twice"). But the current-passphrase box was cleared, so the button is disabled until the person types it again. Then `prepareReplace` runs afresh: a new wrapper, a new id, a new proof.
- Failure scenario: the first send was done but its answer was lost ("unknown"). The person types the OLD passphrase again. `showProof` fetches the proof parameters of the passphrase way, which is now the NEW one, and shows the old passphrase's proof against the new verifier. The server counts a wrong try, writes an `unlock-failed` line, and may hold an erasing back. The screen says "That's not the passphrase." The change had in fact been made. The text of `secretsUnknown` is false for this path, and the settle logic in `replace()` (which is correct, see below) is never reached from the screen.
- Fix: call `setMade(prepared.replacement)` before `send(...)` for both kinds (the recovery branch already does). Then `waiting` works and the next press resends the same one. Add a component-level test (the screen has none; only the browser script covers the happy path).

### MEDIUM 2. Required properties are not pinned by the tests (mutants that survived)
These are test gaps, not code bugs. The code is right as written, but the earlier reviews required each of these and a regression would pass CI:
a. A right proof in `replaceWay` costing a try. A mutant that inserts into `tries` after a right proof survived. The door review: "a right proof leaves the count untouched". `tests/replace.test.ts` never checks the count after a right replacement.
b. A wrong proof holding a waiting erasing back (`holdErase(db, now + done.held)` removed in `vault/replace`). Survived. The brief for this review names it.
c. The two new kinds dropped from `SHOWN_APART`. Survived. The devices review: "its own line, shown apart like a wrong proof, so no run of other lines pushes it out". Nothing pins that.
d. `opened_before` filled only from `unlocked` (the insert from `opened` removed). Survived. A session that opened the vault, then locked, would not be marked "before". The test only has a session that is still unlocked at the change.
e. `openedBeforeSessions` ignoring `opened` (only `unlocked` excluded). Survived. A device that opened the vault AGAIN after the change and then locked would be marked "before" wrongly. The test checks "opened again" only while it is unlocked.
f. Dropping `passphrase-changed` and `recovery-changed` from `KINDS` in devices.ts. Survived. Both lines would then show as "other" instead of "Changed the passphrase".
g. The server's `again` on a 429 and the `vault/replace` entry in `ACTIONS` (worker.ts routes by it). Both survived; only the browser script would notice the second.
- Fix: add one test for each of a-f in replace.test.ts / devices.test.ts (a few lines each).

### LOW 3. `replace()` can say "nothing was replaced" when it was (src/app/door.ts:288-296; web/app/ui/Secrets.tsx:65-70)
The settle question ("which way of that kind is in place?") is asked only after 404 (no-way), 400, 5xx, no answer. A 423 (locked) is returned at once as "locked", then the screen says "nothing was changed" (`secretsLocked`) and, for a new code, "the new recovery code shown here did not take effect: you can cross out the one you wrote down" (`secretsCodeVoid`).
- Scenario: device A sends a recovery-code replacement, it is done, the answer is lost. Device B (its unlocking ended by A's change) opens the vault again and replaces the passphrase, which ends A's unlocking. A's resend is answered 423 before the way checks. A is told the code is void and the person crosses out a code that is valid. Two devices and a lost answer are needed, so LOW. The reverse (saying "done" when not done) cannot happen: the test is the new way's random id.
- The same holds for 401/403 (signed-out). Nothing can be asked then, so leave it.
- Fix: on 423, ask `vault/way` (it needs no unlocking) and settle first. If the new id is in place, return ok; otherwise "locked".

### LOW 4. A detached doc comment (web/app/ui/common.tsx:~304)
`WEAK` was put between `/** What to say when a vault did not open... */` and `sayOf`, so the comment now sits above the wrong thing and `WEAK` has two comments. Move the first comment down.

### LOW 5. `prepareReplace` throws if the new proof cannot be made (src/app/door.ts, `throw new Error("door: a new way in's proof could not be made")`)
`Secrets.start` has no try/catch, so `busy` stays true and the screen freezes with an unhandled rejection. It cannot happen with a code or passphrase this code made (the passphrase is checked as weak/not weak first), so unreachable in practice. Return `{ ok:false, why:"server" }` or catch it in `start` for safety.

### LOW 6. The brief is not updated
AGENTS.md says each chat updates `docs/briefs/` before it finishes. `git diff origin/main...66eeac2f --stat` shows no change under `docs/briefs/` (`moneylens.md` is there). Add what was done, what was deferred (the fingerprint) and what another chat should do.

### INFO 7. Things that are fine, or only worth knowing
- `showProof` is `vault/unlock`. So the app's "held open" check is satisfied by the proof it shows first, and every replacement writes an `unlocked` line and calls off a waiting erasing there first. The 423 test on the server then matters only for other clients. That is fine, but the doc (1.20) reads as if the session being open were a second condition. It is mostly not.
- `dueErase` runs before `vault/replace` (account.ts, `asked.action !== "vault/unlock"`), so for a direct API caller a due erasing wins over a right proof. The app cannot hit this (it unlocks first). Mutant "skip dueErase for replace" survived: no test. Harmless; only note it.
- `ways.ts` `opened_before` rows for ended sessions linger until the next erase, because `tidyUnlocked` runs only on unlock and sign-out of others. They are never shown (the list takes sessions that exist). Growth is at most the sessions present at each replacement. Mutant survived; equivalent in behaviour.
- A replacement storm by a holder of a secret writes up to 500 lines of each new kind and can push sign-in lines out of the newest-50. They remain in the kinds shown apart. The holder can erase anyway. No fix needed.
- The server cannot see into a wrapper (stated in 1.20). `wrapUnder` unwraps the new key again with the new key-encrypting key before it is sent, so the app sends only wrappers that open. Good.
- Fresh salts: the wrapper's salt (`wrapUnder`) and the proof's salt (`newProof`) are drawn at random per call. The server stores only the hash. Good.

## Check list against the brief
1. Authorization (account.ts `vault/replace`): 400 for a missing or malformed body or vault id (and `proofsIn` gives 400 first when a proof is missing or not 43 base64url characters); 404 no vault; 409 another vault; 423 locked; 404 no-way for an id that does not exist; 400 bad-way for a way of another vault, wrong kind, too long, or an id already taken. All of these are tested (mutants on each were caught) except the malformed vault id, which gets 409 instead of 400 if the `isId` test goes (equivalent, survived). OK.
2. Proofs and counting: wrong proof counted, noted as `unlock-failed`, `left` reported, `held` passed to `holdErase` (the hold itself is untested: finding 2b). A right one is not counted (untested: 2a). Past the count nothing is looked at (`prove`, shared with unlocking, with its own tests). The new way is checked before the proof; tests catch the order flip. Only hashes are stored: `proofsIn` hashes both proofs before `act`, the second goes in as the verifier, and the shown one is only compared. OK.
3. Transaction: `DELETE ... WHERE kind = ?` then INSERT of the new one, the other kind untouched (mutant "delete all" caught). Other sessions' unlocking ended and `opened` cleared (caught). `opened_before` filled from `opened` and `unlocked` (the latter for sessions that unlocked before the `opened` table existed); the `NOT IN (opened UNION unlocked)` clause drops those who opened since (see 2d, 2e: right in the code, thin in the tests). The asker stays unlocked (it was unlocked as a precondition). Everything is in `db.atomically`; the no-atomic mutant was caught, and a failed check returns before any write, so nothing is half done.
4. Erasing: right proof calls it off and says so (caught); `forgetWays` clears `opened_before` (caught); `tidyUnlocked`'s clearing is hygiene only.
5. App: weak passphrase refused before any request (caught, and caught if moved after the proof); wrapper of another vault: guard exists (mutant survived, but the server's `fits` also refuses it, so LOW defense in depth); new wrapper proven (see INFO 7); fresh salts; the code shown before it is sent and the old code works until then (tested in door-replace); `replace()` settle logic: correct for the cases it handles. With the same kind, the resend finds the old way gone (404 no-way) and asks; with the other kind, the resend finds the new id taken (400) and asks; no answer or 5xx asks; "done" only if the vault's way of that kind has the new random id, so it cannot say "done" when it was not. It can say "not done" when it was in the 423 case (finding 3). Screen: finding 1.
6. Devices `before`: strict. Not a boolean is refused; `before` together with `opened` (and so `unlocked`) is refused; missing is read as false (an old server). All six mutants on this were caught.
7. Mutation tally: below.
8. `tsc` and `npm test`: green (above).
9. Chinese and English: every new key in i18n.ts has both `zh` and `en` (the type is a record of both; I read the 30 new lines). Wording is good. One text claim is untrue on the passphrase path (finding 1) and one in a rare case (finding 3).

## Judgment: either secret may prove for a replacement of either kind
Sound enough to accept, with the cost named. What the narrow rule closed: a thief who holds only the passphrase (and a signed-in session) could replace only the passphrase, so the paper recovery code stayed out of his reach and the owner kept a way in. With either-secret he can replace the passphrase with the passphrase, then replace the recovery code with the NEW passphrase, and the owner is locked out for good. So one secret plus a session becomes exclusive control, not only reading.
Why I still accept it:
- That thief can already open the vault and erase it at once (1.11), which hurts the owner at least as much, and the code does nothing to hide it: a line shown apart, devices marked "before", every other session ended.
- The narrow rule made the recovery code unable to recover: someone who forgot the passphrase could open with the code and never set a new passphrase (VAULT-5 breaks). It also left a thief's passphrase working after the owner recovered.
- It is a single-owner app.
Conditions I would write down: (1) say in the assessment's Limits that one secret plus a session can take both, as it does now for "erase", and that the owner's remedy is the record line, a new key (export, erase, import), and the mail below; (2) the mail on a replacement stays on the list of what is left (the doc says so: "Nothing is sent to the owner's mailbox"). When the mail exists, a replacement of the other kind than the proof's is the one to alert hardest. No code change needed for this PR.

## Judgment: the fingerprint on the device is deferred, the "before" marks are shown instead
Acceptable for now. The app has one user, the owner, who sees the line and the marks when he opens the devices screen. The gap: a device that is not looked at does not notice a replacement behind its back. When the owner opens the vault there with the old secret, he gets "That's not the passphrase" and a counted wrong try, with no hint that the way was changed. The fingerprint would turn that into "a way in was changed since you last opened here". I would put it on the brief as the next item, and give the unlock screen a hint pointing to the record in the meantime (small). Not a blocker.

## Mutation tally (88 mutants applied: 61 caught, 27 survived)
Run against the six test files. CAUGHT = a test failed (or the file no longer ran).

ways.ts `replaceWay` and helpers
- prove skipped: CAUGHT. Proof result ignored: CAUGHT. Id-taken check dropped: CAUGHT. New way checked after the proof (costs a try): CAUGHT.
- Delete both kinds: CAUGHT. Old way not deleted: CAUGHT. Delete by shown id: CAUGHT. Shown proof stored as new verifier: CAUGHT.
- `opened_before` from `opened` dropped: SURVIVED (real test gap, 2d). From `unlocked` dropped: SURVIVED (equivalent today except legacy sessions from before the `opened` table; untested).
- Asker marked "before": SURVIVED (equivalent: the asker is then unlocked, so the NOT IN clause hides it). ON CONFLICT updates `at`: SURVIVED (equivalent: `at` is never read).
- Other sessions' `opened` not cleared: CAUGHT. Asker's `opened` cleared too: SURVIVED (equivalent: `unlockSession` writes it again). Other sessions' unlocking not ended: CAUGHT. All unlocking ended then the asker's written: SURVIVED (equivalent).
- Asker not re-unlocked afterwards: SURVIVED (equivalent: it was unlocked as a precondition).
- Returns the wrong kind: CAUGHT. `no-way` check loosened (`isKind`/`isHash` dropped): SURVIVED (equivalent: the table only holds good rows).
- `openedBeforeSessions`: NOT IN dropped: CAUGHT; ignores `unlocked`: SURVIVED (equivalent except legacy sessions); ignores `opened`: SURVIVED (real test gap, 2e).
- `forgetWays` keeps `opened_before`: CAUGHT. `tidyUnlocked` keeps it: SURVIVED (equivalent for the screen; storage only, INFO 7).

account.ts `vault/replace`, `proofsIn`, `sessions`
- `isId(body.vault)` dropped: SURVIVED (equivalent in effect: a non-id is refused 409 instead of 400). No-vault check dropped: CAUGHT. Another-vault check dropped: CAUGHT. Unlocked check dropped: CAUGHT.
- Event kind always passphrase: CAUGHT. Event not noted: CAUGHT.
- Erasing not called off: CAUGHT. `erase-cancelled` line not noted: CAUGHT. "called-off" not said: CAUGHT.
- 429 status changed: CAUGHT. `again` dropped: SURVIVED (test gap, 2g).
- Wrong proof not noted: CAUGHT. Wrong proof not holding the erasing: SURVIVED (test gap, 2b). `left` dropped: CAUGHT.
- Right proof counted as a try (in `replaceWay`): SURVIVED (test gap, 2a).
- Proofs swapped: CAUGHT. New verifier = shown proof: CAUGHT. 404 to 400 and 400 to 404 (no-way, bad-way): both CAUGHT.
- `db.atomically` removed: CAUGHT. `before` always false: CAUGHT; `before` = not opened: CAUGHT.
- New kinds out of `SHOWN_APART`: SURVIVED (test gap, 2c). `proofsIn` replace branch removed / second proof dropped / first proof twice / wrong field: all four CAUGHT.
- `vault/replace` out of `ACTIONS`: SURVIVED (test gap 2g; the browser script covers it).
- Skip `dueErase` for replace: SURVIVED (INFO 7).

door.ts `prepareReplace` and `replace`
- Weak passphrase not refused: CAUGHT. Refused only after the proof is shown: CAUGHT.
- Wrapper of another vault accepted: SURVIVED (defense in depth; the server's `fits` refuses it; LOW test gap).
- rewrap failure mapped all to "changed" / `wrong-secret` mapped to `unsupported`: both SURVIVED (LOW test gap; needs a rewrap that fails after the server took the proof).
- Recovery code not returned: CAUGHT. Proof made for the old secret: CAUGHT. No vault sent: CAUGHT.
- 200 answer without `ok === true` accepted: SURVIVED (the server never sends such an answer; LOW).
- "called-off" ignored: CAUGHT. 401/403 not signed-out: CAUGHT. `left` dropped: CAUGHT. slow-down not busy: CAUGHT. `again` default `>= 0`: SURVIVED (equivalent). 423, 409, 404 no-vault: each CAUGHT.
- Settle asks the other kind: CAUGHT. Settle ignores the status: SURVIVED (equivalent: `vault/way` gives an `id` only with 200). Settle always true: CAUGHT. Settle compares with the shown id: CAUGHT.
- Unsettled says "offline" not "unknown": CAUGHT. Lost answer always "unknown": CAUGHT. 5xx not "server": SURVIVED (equivalent: it falls to "server" anyway). 404 mapped to "server" / always "changed": both CAUGHT.

devices.ts `before` parsing
- Type not checked: CAUGHT. Missing read as true / as an error: both CAUGHT. `before` with `opened` allowed: CAUGHT. Checked against `unlocked` only: CAUGHT. `unlocked` without `opened` allowed: CAUGHT. `before` not carried: CAUGHT.
- `passphrase-changed` out of `KINDS`: SURVIVED. `recovery-changed` out of `KINDS`: SURVIVED (test gap 2f).

Totals: CAUGHT 61, SURVIVED 27 (one first-pass mutant did not apply and was re-run with more context). Of the survivors:
- Real test gaps (add a test): right proof counted (2a), erasing hold (2b), `SHOWN_APART` (2c), `opened_before` from `opened` (2d), `openedBeforeSessions` ignoring `opened` (2e), `KINDS` x2 (2f), `again` (2g), `ACTIONS` (2g), `shown.wrapper.vault` guard, rewrap error mapping x2, `200` without `ok`.
- Equivalent or hygiene only: about 12 of them (asker marked, `at` update, asker's `opened` cleared, all unlocking ended then asker's written, asker not re-unlocked, `no-way` check loosened, `unlocked`-only filter (legacy), `tidyUnlocked`, `isId(body.vault)` order, `again >= 0`, settle ignores status, 5xx).
- No survivor shows a hole in the code. The one product bug I found (finding 1) is in the screen, which the unit tests do not cover at all.

## What was done about it (Claude, 2026-11-29)

- **1 (MEDIUM), the passphrase screen kept nothing for a retry.** Fixed: the new way in is kept for both kinds
  (`Secrets.tsx`, `start`), so after an answer that did not come the fields stay as they were, the button says "try
  again", and pressing it sends the same replacement, which the question afterwards settles. A browser step: the change
  and the question after it get no answer; the screen says it does not know, keeps its fields as they were, and sends
  the same change again, which is done (`scripts/check-app.ts`). A change done before whose answer was lost is settled
  the same way (`tests/door-replace.test.ts`).
- **2 (MEDIUM), properties not pinned.** A test for each: a right proof leaves the count as it was; wrong proofs that
  fill the count hold a waiting erasing back; both lines stay in the record behind sixty newer sign-ins; a session
  that opened the vault and locked it is marked "before", and one that opened it again since is not, locked or not;
  the 429's `again`; `vault/replace` among the routed actions (`tests/replace.test.ts`); both kinds known to the app
  (`tests/devices.test.ts`). Each was run against its mutant in a scratch copy and fails it.
- **3 (LOW), a locked answer that hid a replacement done before.** Fixed: on 423 the app asks which way in is in place
  first; its own, and it is done; another, and it is "locked"; no answer, and "not known" (sending again settles it).
  Three rows added to the answers table (`tests/door-replace.test.ts`).
- **4 (LOW), the detached comment.** Moved to `sayOf`.
- **5 (LOW), a throw.** `prepareReplace` answers "server" instead; nothing has been sent at that point.
- **6 (LOW), the brief.** It was updated in the pull request's second commit, after the commit reviewed.
- **INFO 7.** The assessment (1.20) now says the app's first proof is itself an opening, so the server's "held open"
  matters for other clients.
- **The judgments.** Either secret: accepted with its cost written into 1.20's limits, and the note for the mail.
  The fingerprint: stays deferred; the next item in the brief, with the reviewer's smaller step first (the opening
  screen pointing to the record after a wrong passphrase, when a way in was changed since this device last opened).
