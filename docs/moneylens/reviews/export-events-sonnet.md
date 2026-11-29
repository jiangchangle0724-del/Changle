# SEC-9 review: C30 exports in the security record (`vault/exported`)

Reviewer: Claude Sonnet 5.5. Branch claude/moneylens-export-events (d3f8d761, 13efe1e4).

**VERDICT: APPROVE** (three findings, none blocks).

## Findings

1. **No per-session or per-day bound on `vault/exported`** (account.ts:517-526). Scenario: a session with the vault open loops the call. The per-address limiter allows 300 a minute (wrangler.jsonc ASKS). Each call is one insert into `events` plus its three indexes. Once the kind holds 500 lines, it also deletes the oldest. That is roughly 4 to 8 rows written per call, so a few thousand calls (about 15 minutes at 300 a minute) approach LIM-1's 100,000 rows-written-a-day budget shared across changle.ca. `sync/push` is capped by `writesPerDay`; this action is not. It is not new in kind, since a vault-open session can already loop `vault/lock` and `vault/unlock` and write a line each time. It also needs a vault-open session, which already holds all the data. Severity: does not block. Fix: write nothing when this session's newest line of the same kind is under about 5 seconds old, still answering 200. Or cap it to N a day per session. The server cannot tell two real exports from a loop, but a real person never exports twice in 5 seconds.

2. **Flooding hides unrelated lines from the newest-50 window** (account.ts:136, SHOWN_APART). `exported-*` lines enter the "newest 50 of all kinds" window. A vault-open session can push other people's `sign-in`, `sign-out` and `session-ended` lines out of the owner's view with about 50 calls. Those three kinds are not shown apart, and they were previously hard to flood. The critical kinds (`unlocked` by others, wrong proofs, erase lines) stay visible, and the flooder's own lines stay visible in its name. So it hides nothing a person must not miss, but it weakens "recent activity". Severity: does not block. The fix in finding 1 also limits this.

3. **A failed notice is lost silently, and the assessment does not say so** (Privacy.tsx:30, Report.tsx:29; assessment section 1.15). `askOver` returns null or non-200 (offline, 429, 423, the page closed). The export file is made, but no line is written and nothing retries or tells the person. Section 1.15 states honestly that the record is "the page's word" and that someone with the vault open can make a file without the app's buttons. It does not state that an export made through the app can also be missing from the record. Severity: does not block. Fix: add one sentence to 1.15 saying a failed notice is not retried. Optionally keep it in memory and retry once.

Nits (not findings):
- `LINES_MOST` 400 to 500 was not needed. The server's maximum is 50 + 30 + 240 + 7*10 = 390 (TRIES_PER_DAY is 30), which fits 400. The doc comment in devices.ts says "seven kinds", which is right. 500 is harmless but looser than necessary. The test pins the constant (500 accepted, 501 refused), not "the server's maximum is at most LINES_MOST". Consider asserting 50 + TRIES_PER_DAY + 240 + 10 * SHOWN_APART.length <= LINES_MOST.
- check-app: the report's export already writes an `exported-transactions` line before the Privacy steps. So the wait for "导出了交易（CSV）" would pass even if Privacy's transactions export did not tell the server. The settings line is only covered by Privacy, so that half is real. The `times("vault/exported")` check covers the report only.
- The review file the assessment names (`reviews/export-events-sonnet.md`) should be this file, committed under that name.

## Checked and right

- **Authorization.** `isUnlocked` is the same check `sync/pull`, `sync/push` and `vault/erase` use (account.ts:477, 509, 520, 529, 535).
  - `forgetWays` deletes every `unlocked` row on erase (ways.ts:224), and `lock` and `session/end` delete the session's row. So a locked, ended or erased vault gets 423 and writes nothing.
  - No session gets 401 (tested; the worker also answers 401 before reaching the object).
  - `session` comes from the cookie's hash, never from the body, so a line cannot be written in another session's name.
  - `what` is checked against two literals, so the stored `kind` is one of two constants. No attacker text is stored.
- **Body parsing.** `said()` rejects empty or over 4096 bytes, non-UTF-8, invalid JSON, arrays, null and primitives. The extra-keys check and `Object.keys(...).length !== 1` leave exactly `{what}`. The tested bodies are `{}`, `{what:"other"}`, `{what:123}`, extra keys, `[]`, `null` and a string. A `__proto__` key would still show as an extra key.
- **Worker routing.** `vault/exported` is in `ACTIONS` (account.ts:306), so the worker routes it. It is not `sync/push`, so `unfit(request, JSON_TYPE, SMALL=4096)` applies, and the DO re-checks `body.length <= SMALL`. A JSON content type is required, the origin is checked, the gate is checked, and `ASKS` counts it.
- **Hiding.** Another session cannot remove or alter a line. It can only add lines (finding 2). Each kind is held to 500, and the ten newest of each are shown whatever came after. The attacker's lines carry its own device label, and no other session can write in the owner's name.
- **App side.** `readLines` maps unknown kinds to "other", so Gemini's undeployed `exported` reads as "other" (tested). `HAPPENED: Record<Kind, Key>` is exhaustive, and `tsc` passes on both projects. Words exist in zh and en. All three export paths (Privacy, Erase through `makeExport`, and Report) call it after the file is made and before nothing blocks. `isDemo()` skips the call. `void askOver()(...)` never throws, and a failure stops nothing (the file and `recordExport` come first).
- **Assessment.** The record being "the page's word" is stated honestly (1.15), apart from finding 3. The 1.8 numbers match the code.

## Commands and mutations

Run in a scratch copy (/tmp/rv30, /tmp/rv30m). /tmp/wt-c30 was not touched.

- `npx tsc --noEmit` and `npx tsc --noEmit -p src/server/tsconfig.json`: both clean.
- `npx tsx --test tests/*.test.ts`: 938 tests, 937 pass, 0 fail (one skipped).
- `npx tsx --test tests/devices.test.ts tests/openings.test.ts`: 16 of 16 pass.

Mutations, each run against `tests/devices.test.ts` and `tests/openings.test.ts`. Each was detected (15 of 16 pass, so one test fails), except M7, where two fail:

| Mutation | Result |
|---|---|
| M1 drop the `isUnlocked` check | detected |
| M2 accept extra keys | detected |
| M3 both files as one kind | detected |
| M4 export kinds not in `SHOWN_APART` | detected |
| M5 `LINES_MOST` back to 400 | detected |
| M6 `what` not validated | detected |
| M7 app `KINDS` without the two kinds | detected (2 fail) |
| M8 the 500 hold lifted to 5000 for export kinds | detected |
| M9 line written with no session name | detected |

Not run, as asked: `npm run test:app` and `npm run test:server`.

## After the review (Claude Opus 5.5)

- Findings 1 and 2: the two export kinds join the openings in `ONE_EACH` (account.ts): a session has one line of each
  file, at its latest, so a session telling the server over and over replaces its own line and moves no other out of
  sight but, at most, the one line its own takes the place of in the newest fifty (tested in `tests/devices.test.ts`).
  The writes each notice costs stay, as a right proof's do: added to the assessment's open point on them (section 3).
- Finding 3: the assessment (1.15) now says that a notice that does not reach the server is lost.
- Nits: `LINES_MOST` stays at 500 (headroom over the 390 the server can send; a new kind shown apart costs ten). The
  browser check now counts the `vault/exported` requests of each export (the Privacy page's two, the erase screen's,
  the year report's), so no step passes on another's line. This review is kept under the name the assessment gives.
