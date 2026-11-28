# MoneyLens C16: Codex second look

Commit reviewed: **a2cdf973**, supplied as the plain `review-c16b` copy.

Verdict: **APPROVE. Zero findings block the merge.** One low-priority boundary case remains, numbered 3 below.

Reviewed the complete `c16b-slice.diff` from 5afc90e6 and the second-look changes in `c16b-fixes.diff`, with the implementation and relevant callers, store queue, classification, cache, and tests. No git, network, installation, platform server, or browser commands were used. Only this review and `tools/moneylens/tests/review-ledger-codex.test.ts` were written.

## First-look findings

### 1. Preview and saved rule precedence

**Original location:** `src/app/transactions.ts`, `offerRule` / `makeRule`; `src/app/ledger.ts`, `bookOf`.

**Second-look result:** the fix holds for ordinary clock skew, including an existing rule dated ahead of this device and a still-later rule arriving between the offer and its acceptance. `firstTime` advances past the newest parsed rule time at both steps, and `bookOf` sorts by that same parsed time. Missing or invalid times sort last. A person's individual category still wins. The independent regression test verifies classifications, cross-account effects, the saved rule's precedence, and undo against the state immediately before making it.

The original practical blocker is resolved. The fix's claim to work for every timestamp has one extreme boundary exception, described separately as nonblocking finding 3.

### 2. Leaving during sync could discard an accepted edit

**Original location:** `web/app/ui/Ledger.tsx`, `keep` and effect cleanup.

**Second-look result:** fixed. `web/app/ui/room.ts:21` now queues a final store flush and supplies its promise to the cache hold's release. `src/web/idbcache.ts:145,168-175` keeps the connection and lock until that promise settles and makes the next room wait before acquiring the copy. The final flush runs behind the store's existing work, including a queued edit flush.

The independent regression test runs the real `openRoom`, `holdCache`, and `Store` code with stand-ins for browser locks, database connection lifecycle, and disk storage. It pauses the initial pull, accepts a category and note, queues their flush, releases the room, and immediately opens another. It verifies that neither closure nor reopening happens early. The pull then fails offline, so preservation cannot be attributed to a successful server push; the next room reads both accepted edits from the sealed local copy. Browser IndexedDB transaction behavior is not simulated by this test.

## New findings

### 3. P3: the maximum Date value leaves precedence dependent on the ID

**Where:** `src/app/transactions.ts:114-117`, `firstTime`, and `src/app/ledger.ts:62`, `bookOf`.

**What and why:** if an existing matching rule has `made = "+275760-09-13T00:00:00.000Z"` (8.64e15 milliseconds), `firstTime` clamps every new rule to that same time. The preview still puts the offered rule first, but the saved ordering breaks ties by ascending ID. An older rule with an earlier-sorting ID therefore keeps winning after `makeRule` returns success. This is a valid Date string accepted from the vault, rather than an invalid date handled by `madeAt`.

**Reproduction:** the independent test inserts that old rule with a deterministic earlier ID and offers a new category. All three invented transactions appear in the preview, but after saving they retain the old category. The test asserts the desired new category and fails under `{ todo: "finding 3" }`.

**Fix:** provide a strict ordering independent of Date's ceiling, such as a logical priority with a deterministic tie-break shared by preview and saved classification. Alternatively, explicitly reject an unrepresentable priority increase before offering a successful preview, with a recoverable UI outcome. Clamping while reporting success does not enforce first place.

**Blocks the merge: no.** This requires an extreme timestamp already in the vault; normal clock skew and the ordinary UI path are covered by passing regression tests. No data leaves the vault or is removed by this case. Treat this as boundary hardening of finding 1.

## Rest of the slice

- Category changes and notes target a validated transaction ID. Unknown IDs and IDs belonging to accounts are refused without mutation; taking back a rule refuses account and transaction IDs. Store updates keep unrelated fields and records. Rules change classification without writing categories into transactions, so removing one restores the current underlying classification.
- The ledger renders file wording, account names, notes, and rule wording as Preact text children. The new code creates no markup, URL, CSS, or regular expression from those words. Rule matching uses normalized literal phrases; search is bounded at the input and compares strings. An invented markup/URL/pattern-like note remains data in the independent tests.
- Search stays in component memory. Notes and rules follow the existing encrypted store/cache/sync path. Independent tests reopen the cache and sync a separate device, verify the saved choices, and check that cache/server bytes do not contain the invented note or merchant phrase.
- The ledger is included in the existing overlay history rules. The app's idle/page-hide lock applies while the vault is open; unmount invalidates the ledger's callbacks. Sync results check sign-out, server lock, and a wrong vault before updating success state. Cache locking still excludes a second tab, and the new release barrier protects same-page screen handoff.
- C15's reader jobs now queue with separate timers and an end generation; leaving cancels active and queued readings. The import screen hides the alternate-account action during a read. `afterSaving` recognizes zero pending chunks after checking for a wrong vault. The existing worker, import, and saving regression tests pass.

## Validation

All commands ran in `review-c16b/tools/moneylens`, using installed dependencies:

| Command | Result |
| --- | --- |
| `npx tsc --noEmit` | Passed; rerun after adding the independent tests, passed. |
| `npx tsc --noEmit -p src/server/tsconfig.json` | Passed. |
| `npx tsx --test tests/*.test.ts` | Exit 0: 657 tests, 655 passed, 0 unmarked failures, 1 skipped, 1 existing TODO. Run before adding the independent test file. |
| `npx tsx --test tests/review-ledger-codex.test.ts` | Exit 0: 4 tests, 3 passed, 0 unmarked failures, 1 TODO reproducing finding 3. |

The existing TODO is `tests/second-erase.test.ts`, finding 4 about which other-device openings stay visible. It is outside this slice and is not counted as a new C16 merge blocker. A TODO reports its assertion failure while intentionally keeping the command's exit status zero.

The supplied card exempts the platform and browser checks; they were not rerun. Browser conclusions above combine source inspection with the Node regression tests and should not be read as a fresh end-to-end browser run. All test data is invented.

## Next slices

Exact duplicates imported concurrently on different devices remain a documented follow-up for the transaction screen. Splitting lines, adding transactions by hand, and removing duplicates are still absent. Their implementations should preserve import provenance/counts, protect unrelated accounts, and retain atomic encrypted persistence and sync. None is newly required for this second-look approval.
