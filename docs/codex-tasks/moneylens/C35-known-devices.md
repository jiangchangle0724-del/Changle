# C35: a device that has opened the vault before has its own count of wrong proofs

Written by Claude Code for Codex, 2026-12-03. One branch, one PR: `codex/moneylens-c35-known-devices`.
Read `docs/codex-tasks/moneylens/README.md` and `AGENTS.md` first. This changes sign-in and authorization code, so
Claude reviews it before it is merged (SEC-9): keep the change to what this card says.

## Why

Wrong proofs are counted for the whole account (`tools/moneylens/src/server/ways.ts`: `TRIES_PER_HOUR` 10,
`TRIES_PER_DAY` 30, `prove`, `waitOf`). Whoever holds the owner's mailbox can sign in and guess wrong on purpose, and
then the owner's own right proof is turned away too ("too-many") until the count empties. The independent review before
Phase 3 asks for a second count (`docs/moneylens/reviews/sec15-independent-gemini.md`, finding 1; the assessment,
section 3, "Limiting unlock attempts"): a device that has opened the vault before keeps out of the stranger's count.

## What

**Server** (`src/server/ways.ts`, `src/server/account.ts`):
1. A device that shows a right proof through `vault/unlock` without a known-device token gets one: 32 random bytes
   (`crypto.getRandomValues`), base64url, returned once in that answer as `known`. Only its SHA-256 is kept, in a new
   table `known (hash TEXT PRIMARY KEY, made INTEGER NOT NULL, seen INTEGER NOT NULL)`, at most 16 per account (the one
   seen longest ago goes). A request that shows a valid token updates its `seen` and gets no new one.
2. `vault/unlock`, `vault/replace`, `vault/add` and `vault/remove` may carry `known` in the body. It is hashed where the
   proofs are: `proofsIn` puts its hash after the proofs in the list it returns (`''` when there is none, or it is not 43
   base64url characters; a missing or odd token never makes the request a bad one), so that `worker.ts` passes it on
   unchanged and `act` only ever sees hashes. It names the request's count: the hash when it is in `known`, otherwise
   the strangers' count (`''`).
3. `tries` gets a column `known TEXT NOT NULL DEFAULT ''` (the count the try was made in). Databases made before have no
   such column: add it where the table is made (`ALTER TABLE tries ADD COLUMN ...` when `pragma table_info` lacks it),
   so an old database's tries are strangers' tries.
4. `prove` checks and counts only the tries of the request's own count, with the same limits (10 an hour, 30 a day).
   So the strangers together have 30 a day, and each known device 30 of its own.
5. `turnedAwayUntil` (which holds an erasing while someone is kept out, `erase.ts`, `holdErase`) is the latest of the
   counts' waits: someone kept out in any count still holds an erasing.
6. Erasing the vault forgets the known devices (with the ways in: `forgetWays`). Changing the passphrase or the
   recovery code does not.
7. The answers do not change otherwise. Passkeys too: a passkey's proof is a proof like the others here. The day's
   count of writes in `act` (`COUNTED`, `ACTS_A_DAY`, SEC-15 finding 2) stays as it is: a known device's right proof
   counts there like anyone's.

**App** (`src/app/door.ts`, `showProof`):
8. Send the token kept for this vault with the four requests above, and keep the one a `vault/unlock` answer returns:
   in `localStorage`, under `moneylens.known.<vault id>`, inside `try`/`catch` (storage can throw or be empty; then it is
   a stranger's request, as now). Nothing else of the app changes. The demo has no server and is untouched.

## Only these files

`src/server/ways.ts`, `src/server/account.ts`, `src/app/door.ts`, a new `tests/known.test.ts`, and existing tests only
where an answer now carries `known` (say which in the PR). This card and its row in the README's table. Nothing under
`src/vault/`, no `tests/golden.ts`, no new dependency.

## Tests (`tests/known.test.ts`, with `tests/sqlremote.ts` like the other server tests)

- A stranger's ten wrong proofs in an hour: another stranger is turned away ("too-many"), a known device's right proof
  opens the vault, and its wrong proofs count in its own count (ten of its own, then "too-many" for it alone).
- The token: returned once, on a right proof without one; never stored as it is (only its hash in `known`); a request
  with a token that is not known is a stranger's; at most 16 kept, the one seen longest ago going.
- An erasing asked for is held while any count is full (`turnedAwayUntil`).
- Erasing the vault forgets them; a new passphrase does not.
- An old database whose `tries` has no `known` column: its tries are the strangers', and the column is added.
- `door.ts`: the token kept and sent (with a stand-in `localStorage`), and a throwing `localStorage` changes nothing.

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`, `npm run test:server`, and
`SHOTS=<a folder> npm run test:app` (nothing on the screens changes; it must still pass). Paste the outputs in the PR.
No real financial data anywhere. Don't merge, don't push to `main`, don't deploy.