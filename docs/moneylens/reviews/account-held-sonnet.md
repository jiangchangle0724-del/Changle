# SEC-9 review: accountHeld (PR #1034) — Claude Sonnet

30 November 2026. The non-author review (SEC-9) of `Internal.accountHeld` and `heldElsewhere`: the main
site's holds now put an erasing off (`accounts-requests.md`, item 5). The reviewer read commit d8874fb9 with
`erase.ts`, `account.ts` and `worker.ts`, and ran `tests/erase.test.ts` and `tests/second-erase.test.ts`.

**Verdict: approve with changes.** No blocking defect. The change can only move an erasing's due time later,
and it is reachable only through the service binding.

## Findings, and what was done

1. **Should fix: a due time that cannot be read back was still possible.**
   - `heldElsewhere` checked `until`, `now` and `now + HELD_MOST`. But `holdErase` writes
     `min(until, now + HELD_MOST) + ERASE_DELAY`, and checked only `until`.
   - With a clock within nine days of `Number.MAX_SAFE_INTEGER`, the stored due time would be unsafe, and
     `pendingErase` would then throw on every later request.
   - **Done.** `holdErase` now throws unless `until + ERASE_DELAY` is a time, leaving the row untouched. This
     also covers its other callers (wrong proofs, sign-ins, sessions pushed out). There is a test with a clock
     at `MAX_SAFE_INTEGER - DAY`.

2. **Should fix (docs): "a hold that comes late does no harm" was overstated.**
   - A late notice can never bring an erasing sooner. But one that arrives after the erasing was done is too
     late.
   - **Done.** The assessment (1.11) now says the protection is as quick as the notice. The reply to the
     accounts chat asks them to keep sending the notice at once. A test shows that a hold arriving after the
     erasing does nothing.

3. **Nit (docs): the trade-off.**
   - The stall also holds back a genuine reset by someone who has lost both secrets.
   - The person who asked sees the due date move with no reason given.
   - **Done.** The assessment says both. Saying why in the app is listed as a follow-up.
   - The root fix (codes that a stranger cannot use up) stays recorded at the main site.

4. **Nit: validation is duplicated, consistently.** `Internal` rejects early; `heldElsewhere` remains the
   authority. **No change.**

5. **Nit: test gaps.** Added:
   - The alarm set for the old due time wakes, erases nothing, and is set again within the hour.
   - The bound `until = now + HELD_MOST` is taken at its word, and a millisecond more is two days.
   - `/Internal/accountHeld`, `/api/accountHeld` and `/api/hold` answer 404.

   Not added: the gate-shut case (`wakeErase` holds hourly; both only push `due` later, so they cannot
   conflict) and the "dropped" path (`settleErase` lets go of an erasing for a vault no longer held, whatever
   its due time).

## The reviewer's answers to the questions put

- **Sooner, cancel, erase, other changes:** none. `holdErase` only raises `due`. No events, sessions or vault
  are touched, and the tests assert the counts are unchanged. Bad types are rejected before any write, and a
  throw inside `transactionSync` rolls back.
- **Reachability:** `accountHeld` is an entrypoint method with no route. The Durable Object's `hold()` is
  reachable only through the `VAULTS` binding, which only this Worker holds. No new public path.
- **Unknown accounts:** `isSetUp` only reads `sqlite_master`. No table and no registry entry are made, and
  not making a registry entry is correct, since a hold does not mean the account signed in.
- **Races:** a hold opens and closes no session, so it rightly stays out of the `noticed` counter and the
  registry stamp.
- **Clamp:** sound. Two days against the main site's longest hold of a day leaves headroom. Because it is
  relative to `now`, a delayed retry cannot extend itself.
- **A mitigation MoneyLens could adopt:** cap the deferral that comes from the main site's holds alone, for
  example at 14 to 30 days beyond the original due date.
  - Acceptable only once item 6 (mail to the account's addresses when an erasing is asked for) exists, so that
    the owner learns within hours.
  - Until then, uncapped is the conservative choice. Recorded as a follow-up in the assessment (1.11).
