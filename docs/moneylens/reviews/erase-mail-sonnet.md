# SEC-9 review: letters about an erasing (item 6) — Claude Sonnet

2 December 2026. The non-author review (SEC-9) of the letters MoneyLens asks the accounts service to send
when an erasing is asked for and when it is done (`mailErase`; `accounts-requests.md`, item 6). The
reviewer read commit bd929519 (`mail.ts`, the changes to `account.ts` and `worker.ts`, `tests/mail.test.ts`,
the "item 6" tests in `tests/second-erase.test.ts`), with `erase.ts` and the assessment's 1.11. They ran the
mail, erasing and shell tests (81 of 81) and the typecheck.

**Verdict: approve with changes.** Checked with no issue:
- A letter carries only the times and the device's label (`labelOf`'s fixed words), from the session or
  from the events log. Nothing from the request or the vault goes in.
- A letter about an erasing is never sent about the wrong one: it goes only while that erasing is the one
  pending. The "erased" letter carries the time it was really done.
- Reading never makes a table, so an emptied database stays empty.
- With the gate keeping the account out, the alarm still sends. After an alarm is lost, the next request sets
  one again.
- Sending never throws, and logs only an error's name.

## Findings, and what was done

1. **Should fix: the erasing's alarm was set after the call to the service, and the call had no time limit.**
   - A service that hangs would hold back the request's answer and the alarm. A request cut off mid-call
     would leave the hourly alarm that keeps the seven days unset.
   - **Done.** The alarm is now set first, in the request and in the alarm, and the letter is sent after it.
   - The call has five seconds (`MAIL_WAIT`). An answer later than that counts as "not taken" and is tried
     within the hour. A letter taken twice is mailed once.
   - Tested: a service that never answers holds the request back five seconds. The erasing's alarm was set
     before the letter went. The letter is sent by the alarm an hour on.

2. **Should fix (low probability): a letter in flight while the erasing is called off.**
   - While the call is awaited, another request can call the erasing off or put it off. The owner then gets
     "will be erased on" for an erasing they just called off.
   - **Accepted, no change.** Calling off needs a way in, so it is the owner, and the letter says that
     opening the vault calls it off. Checking again just before sending would narrow the window, not close it.

3. **Should fix: a letter that cannot be queued would roll back the erasing.**
   - Queueing ran inside the transaction that erases, so a failure there would undo the erasing on every try.
   - **Done.** The letter is queued in a `try` inside that transaction. A letter is no reason to keep a vault.
   - In `vault/erase-later` a failure still fails the request, which is the safe way to fail.

4. **Should fix: how many letters can be sent was bounded only by the service.**
   - Someone with a way in could ask, call off and ask again. Each round queues a letter with a new time,
     up to the service's ten a day, which also uses up the quota that a real "erased" letter needs.
   - **Done.** At most three "asked" letters are queued in any 24 hours (`ASKED_A_DAY`). They are counted in
     a table of their own, so sending a letter does not forget it, and erasing the vault does not reset it.
     A letter that an erasing was done is never held back. Tested.

5. **Nit: a new letter waited for the alarm when an older one was still waiting.** **Done.** The request
   compares how many letters wait before and after, so a letter it queued goes at once.

6. **Nit: the device comes from the events log.** If that line has aged out, the letter just leaves out the
   device; the service accepts an empty label. **No change.** Only one erasing is pending at a time, and
   the log keeps 500 lines of that kind.

7. **Nit: a later hold does not correct an "asked" letter already sent.** The service mails each once.
   **No change.** The "erased" letter carries the real time. An immediate erasing by a session that has the
   vault open sends no letter, which matches the contract.

Tests: 1032 on Node (`npm test`), 21 against the real worker (`npm run test:server`), typecheck clean.
