# Non-author review: openings kept by label (erase.md finding 4), commit 5597ded9

Verdict: CHANGES NEEDED (one finding blocks; the rest do not)

## Findings

1. **A session can push another device's opening out of sight in under a minute.** (src/server/account.ts:127, `OPENED_SHOWN` query; `unlock` at :436). Severity: **blocks**, or the finding's own claim must be narrowed.
   Every right proof writes an "unlocked" line, even from a session that already has the vault open. I ran it (scratch copy): "Chrome on Windows" opens the vault once. "Safari on iPhone" re-shows the passphrase 241 times, which is 241 requests, under the 300/min rate limit. A third device then reads: `openedBy` = `[["Safari on iPhone", 240]]`. The Chrome opening is gone from the screen, though still in the log. Someone holding the passphrase can bury a first opening by one kind of device this way. They can also spoof the owner's own User-Agent so the burying lines look like the owner's. The finding promised the intruder's opening "stays in sight"; this only holds against the owner's ordinary use.
   Fix: do not write a new "unlocked" line when the same session already holds the vault open. Or show per session the newest and the first opening, not per line. Or select per `label` (min, max, count) and show those instead of the raw 240 lines.

2. **Per-write cost for openings rose about 6x.** (account.ts:99, `mostOf`). Severity: does not block; measure before others are let in.
   The prune subquery (`ORDER BY n DESC LIMIT 1 OFFSET 2928`) walks 2,929 covering-index entries (EXPLAIN: `COVERING INDEX events_by_kind`) on every opening once the log is full, against 501 before. A passphrase holder at 300/min is about 880k rows/min, against about 150k before. Other kinds still cost about 501.
   Fix: prune only when the count is over. For example, run the OFFSET delete only when `n % 64 = 0`, which allows a small overshoot. Or keep a count.

3. **Events read is heavier for a holder, and `eventShape` adds a schema scan to every read and write.** (account.ts:109-113, :127). Severity: does not block.
   - `SELECT sql FROM sqlite_master WHERE ...` is a `SCAN sqlite_master`. That is 14 rows now, more later, and it runs on every `note` and every `events` request. `CREATE INDEX IF NOT EXISTS` was free by comparison. If Cloudflare bills schema rows (to be confirmed), this is a fixed extra per write.
   - The openings query skips the asker's own lines, by index entry plus table lookup. A session with 2,928 own openings (the same flood as finding 1) makes each `events` request read about 6.5k rows, against about 1.2k for a session without the vault. At 300/min that is about 2M rows/min.
   Fix: check the column with `pragma_table_info('events')` once per object instance (module-level flag, reset when the object restarts). Or catch the "no such column" error once. Drop the asker's own lines in the index, for example by indexing `(kind, session, n)`. Finding 1's fix also bounds this.

4. **The regex is safe today but fragile.** (account.ts:113). Severity: does not block.
   `\blabel\b` against the CREATE text cannot misfire for the old text (n, at, kind, session). SQLite rewrites the text on ADD COLUMN (`, label TEXT`), and `label_x` does not match because `\b` treats `_` as a word character. A future column or comment containing the word "label" would silently skip the migration. Fix: use `pragma_table_info`.

5. **Accepting a missing `label` is a small softening of "whole or nothing".** (src/app/devices.ts:78-80). Severity: does not block.
   A newer server that drops the field on some lines reads as "device not known", not as trouble. The same goes for `""`, which would render an empty heading. This is the price of working with an older server and is reasonable. Fix (optional): require the field on lines when the server also sends it on any other line, or reject `""`.

## Checked and right

- Migration paths. `note` and `shownEvents` both call `eventShape` first. The only other writer is `vault-erased` (:157), which goes through `note`. `signIn` creates the table with the column on a new account, or ALTERs on an old one. The transaction path was exercised in tests/openings.test.ts using DROP COLUMN to simulate an old database. If `events` does not exist, `made` is undefined and ALTER is skipped; the INSERT then fails exactly as before. The ALTER is idempotent and re-run after it is a no-op.
- Label coverage. All 10 session-bound `note` calls pass `session`. `session-ended` and `sessions-ended` record the label of the actor, as the id already did. `vault-erased` by the delay and `email-changed` write null, because they have no session (tested).
- Privacy. `labelOf` returns only fixed words ("Chrome on Windows", "Browser"). The only caller is worker.ts:256, from the User-Agent. `openSession`'s `isLabel` rejects control characters and anything over 60 characters. Nothing new about the person is stored. The new column duplicates what the session row already holds.
- App side. `LINES_MOST` of 400 covers the server's maximum of 50 + 30 (`TRIES_PER_DAY`) + 240 + 5x10 = 370, after de-duplication by `n`. `openedBy` ordering is deterministic: newest time, then null last, then label compared as strings. Times are sorted newest first. The group key `null` is one group.
- Tests. No test was weakened. Changed expectations either track the new 8*366 limit (second-door, ways) or the new `label` field (shell, platform, devices). The finding-4 todo is now a plain test. The old 201-line case is now 401, and `label: 7` and a 121-character label are rejected.
- Mutations in a scratch copy (running openings, second-erase and devices tests; base is 25 pass):

| Mutation | Result |
|---|---|
| `OPENINGS_MOST` back to 500 | 1 fail |
| `OPENED_SHOWN` back to 10 | 2 fail |
| label not written | 4 fail |
| ALTER removed | 1 fail |
| sign-out without label | 1 fail |
| own openings included in the shown set | 1 fail |

  Every mutation is caught. There is no test for finding 1's scenario (many re-unlocks by one session); add one with whichever fix is chosen.

## Commands run

- `npx tsc --noEmit`: 0 errors.
- `npx tsc --noEmit -p src/server/tsconfig.json`: 0 errors.
- `npx tsx --test tests/*.test.ts` (copy): 925 tests, 925 pass, 0 fail, 0 todo.
- Six mutation runs of the three test files, as in the table above.
- A scratch crowd-out test (deleted afterwards): `[["Safari on iPhone",240]]`, 242 "unlocked" lines kept.
- EXPLAIN QUERY PLAN on the prune, openings, count and schema queries.

## Second look (commit 2cb14ca0)

Verdict: APPROVE (nothing blocks; two small residuals below)

Findings 1 to 5 are addressed.
- **1 (crowd-out):** `note` replaces a session's "unlocked" line (account.ts, `ONE_EACH`). A flood by one session is now one line. Burying another's opening takes 240 distinct sessions, which at 12 sign-ins an hour (`SIGN_INS_PER_HOUR`) is about 20 hours of account access plus the passphrase. The new test covers my scenario.
- **2 and 3 (cost):** a replaced line leaves the count unchanged, so the OFFSET prune is skipped. The asker's own line is at most one, so the openings query skips at most one. `pragma_table_info` replaces the `sqlite_master` scan, and the regex is gone. Rows per column check are the table's columns (5).
- **5:** `""` is read like no label.

Can replacing lose anything?
- **Vault A erased, then the same session opens vault B:** its one line moves to B's opening. What is lost is that session's earlier opening time, not the fact that the session had the key. The "vault-erased" line is a separate kind and stays. I judge this acceptable.
- **Other effects of replacing:** the first-opening time is dropped (the screen no longer shows "first"). An old database may have many lines for one session, and its first new opening collapses them into one. Replacement is only by the same session and the same kind. Mutation M7 below shows nothing else is dropped.

Residuals, none blocking:
- A first-ever migration builds `events_by_session` over up to about 5,500 rows. This is a one-time write cost and should be noted in the deployment checklist.
- Cost mutation M6 (always prune) is not caught by any test, because behaviour is identical. Only the row counts differ. Optionally assert it with a statement counter.
- The 20-hour burying route above remains by design. The 8*30 window still bounds what is shown.

Mutations (openings, second-erase and devices tests; base 26 pass):

| Mutation | Result |
|---|---|
| `ONE_EACH` emptied | 2 fail |
| `OPENINGS_MOST` 500 | 1 fail |
| `OPENED_SHOWN` 10 | 2 fail |
| label unwritten | 5 fail |
| ALTER removed | 1 fail |
| always prune (M6) | 0 fail, as expected |
| replace deletes every kind of the session's lines (M7) | 4 fail |

Commands (in a /tmp copy of 2cb14ca0):
- `npx tsc --noEmit`: 0 errors.
- `npx tsc --noEmit -p src/server/tsconfig.json`: 0 errors.
- `npx tsx --test tests/*.test.ts`: 926 tests, 926 pass, 0 fail, 0 todo.
- Browser check not run, as instructed.
