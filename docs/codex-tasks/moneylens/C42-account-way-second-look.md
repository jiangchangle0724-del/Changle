# C42: a second look at the account way, server half (after C39)

Written by Claude Code for Codex, 2026-12-12. One branch, one PR: `codex/moneylens-c42-account-way-review`.
Read `AGENTS.md`, `tools/moneylens/README.md`, this folder's `README.md`, `docs/moneylens/account-key.md`, the
security assessment's sections 1.24 and 1.25 (`docs/moneylens/security-assessment.md`), and the two reviews already
done: `docs/moneylens/reviews/c38-account-key-claude.md` and `c39-retire-secrets-claude.md`.

## Why

Since D1′ the server holds every vault's key, sealed with a server key: whoever gets the key reads the person's
finances. The server half was reviewed by Claude (SEC-9), a model of the same family as the one that wrote parts of
it; a second model's review was asked for on 3 December and not yet done. You did not write this code (Codex wrote
C38 and C39 in other runs; review it as if you had never seen it).

## Look at

- **The server key** (`src/server/registry.ts`, `worker.ts`): how it is made, stored and reached. Can a Worker route,
  the `Internal` entrypoint, another account's object or a log reach it?
- **Sealing and opening** (`src/server/ways.ts`): input checks, IV, additional data, zeroing, a corrupt stored blob.
- **Who gets the key** (`src/server/account.ts`, `worker.ts`): `prepareAccountKey` waits on crypto before `act`, and
  `act` checks again without waiting. Look for a race (the session ended, the gate shut, the vault erased or replaced
  during the wait), a key given to the wrong session or account, a key in an error, a log or another response, and
  the counts (`ACTS_A_DAY`, sign-ins).
- **Erasing** (`vault/erase` needs the session to have opened the vault; the pending erasing that stays).
- **What C39 removed**: anything left that grants access, skips a check, or answers differently from an unknown action.

## Write

- `docs/moneylens/reviews/c42-account-way-codex.md`: what you read; findings, each with severity (blocking / should
  fix / note), file and function, the concrete scenario and a fix; a verdict (approve / approve with changes / do not
  approve).
- `tools/moneylens/tests/review-account-way-codex.test.ts`: a test for each property you checked that holds, and for
  each finding a test that shows it, marked `{ todo: "finding N" }` so the suite stays green.
- **Change no other file**, source included: fixes are Claude Code's, after your review.

## Tests

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npx tsx --test tests/review-account-way-codex.test.ts`,
`npm test`. Paste the outputs in the PR. No real data, no keys, no secrets. Don't merge, don't push to `main`.
