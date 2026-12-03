# Review: C35, a count of wrong proofs for each known device (SEC-9)

Pull request #1208, branch `codex/moneylens-c35-known-devices`, written by Codex (ChatGPT) from card C35. Reviewed
3 December 2026 by Claude (Opus 5.5), which wrote the card but none of the code. It closes finding 1 of the independent
review before Phase 3 (`sec15-independent-gemini.md`).

**Verdict: approve, with one change, made in the review commit.**

## Checked

- The token is made only for `vault/unlock`, before the request's transaction (hashing waits), and kept only if the
  proof is right and the request showed no known token. Only its SHA-256 is stored; the answer carries the token once.
  The prepared token is tied to the request's own list of hashes (a `WeakMap` keyed by that list), so it cannot reach
  another request.
- `proofsIn` puts the token's hash after the proofs, `''` for none or an odd one; a missing or odd token never makes a
  request bad. The indexes `act` reads match: unlock and remove at 1, replace and add at 2; `vault/start` gets none.
- `prove` counts and checks only the request's own count; `turnedAwayUntil` takes the latest wait of every count,
  evicted devices' included, so an erasing still waits while anyone is kept out.
- At most sixteen kept, evicting the one seen longest ago (ties by age, then by row), room made before the insert.
- Old databases: the `known` column is added to `tries` where the tables are made, old tries are strangers'.
- `forgetWays` empties `known` with the ways in; a new passphrase or recovery code keeps it. The writes count of
  SEC-15 finding 2 is unchanged.
- The app sends the token with the four requests and keeps a new one per vault, inside `try`/`catch`, checking its
  shape both ways. The browser check allows only that key and shape besides the language.

## Changed in the review

1. **A known device turned away wrote a row on every request.** `countOf` marked the device seen whenever its token
   was shown, before the count was checked. Past its count, every further request with the token wrote one row,
   unbounded by the count or the day's writes, where a stranger turned away writes nothing (assessment 1.9:
   "what is turned away past the count writes nothing"). **Fixed:** a device is marked seen only when its proof is
   right, which is counted among the day's writes; wrong, it writes only its try. Tested in `tests/known.test.ts`
   ("a known device wrong or turned away writes nothing more than its tries"). This change was itself reviewed by
   Codex, which did not write it (SEC-9): pass, posted on the pull request.

## Noted, not changed

- A token taken from the device (a script on the origin, or the device itself) gives one more count of thirty a day,
  and lets its holder fill that device's count. It opens nothing. Written into the assessment (1.9, "Known devices").
- A device that has never opened the vault, or whose storage was emptied, still shares the strangers' count, which
  whoever holds the mailbox can fill (assessment, section 3).

## Tests

After the change: `npm run typecheck` clean, `npm test` 1051 of 1051, `npm run test:server` 21 of 21. Codex ran
`npm run test:app` (91 pictures, axe on each); the change does not touch the app.
