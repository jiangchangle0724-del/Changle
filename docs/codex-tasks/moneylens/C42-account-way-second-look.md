# C42: a second look at the account way, server half (after C39)

Written by Claude Code for Codex, 2026-12-12. One branch, one PR: `codex/moneylens-c42-account-way-review`.
Read `AGENTS.md`, `tools/moneylens/README.md`, this folder's `README.md`, `docs/moneylens/account-key.md`, the
security assessment's sections 1.24 and 1.25 (`docs/moneylens/security-assessment.md`), and the two reviews already
done: `docs/moneylens/reviews/c38-account-key-claude.md` and `c39-retire-secrets-claude.md`.

## What this is

A design-conformance review of this repository's own code, done by reading it and running its unit tests on your
machine: nothing is sent to any running service, and no live system is touched (MoneyLens's gate lets in only its
owner, and the tests use invented accounts in memory). The design is `docs/moneylens/account-key.md` and the security
assessment's sections 1.24 and 1.25. The code was written in other runs (C38, C39) and reviewed once by Claude, a
model of the same family; this is the second model's reading that the assessment asked for on 3 December.

## Check, each with a test, that the code does what the design says

- **The server key** (`src/server/registry.ts`, `worker.ts`): made once from random bytes and kept in the registry's
  own table; only the vault objects ask for it, through the call between objects; no route of the Worker and nothing
  in the `Internal` entrypoint hands it out; it is imported as a non-exportable key.
- **Sealing and opening** (`src/server/ways.ts`): the device's key must be canonical base64 of 32 bytes; AES-GCM with
  a fresh 12-byte IV and the additional data the design names; the raw bytes are zeroed; a corrupt stored blob fails
  the request and gives nothing out.
- **Who gets the key** (`src/server/account.ts`, `worker.ts`): `prepareAccountKey` runs only after the session was
  accepted, and writes nothing; `act` then checks again, without waiting, the session, the gate, the vault named and
  the way's id and sealed bytes, so that a session that ended, a gate that shut, or a vault erased or replaced in
  between gets no key; the key goes only to that session, is counted in the day's writes and noted as `unlocked`; it
  never appears in an error, a log or another answer.
- **Erasing**: `vault/erase` needs the session to have opened the vault; the pending erasing that stays is settled as
  section 1.11 says.
- **What C39 removed** (`vault/way`, `vault/unlock`, `vault/replace`, `vault/add`, `vault/remove`,
  `vault/erase-later`) answers exactly as an unknown action does, and `vault/start` takes only one `account` way.

Where the code and the design differ, that is a finding: say which, with the scenario that shows it.

## Write

- `docs/moneylens/reviews/c42-account-way-codex.md`: what you read; findings, each with severity (blocking / should
  fix / note), file and function, the concrete scenario and a fix; a verdict (approve / approve with changes / do not
  approve).
- `tools/moneylens/tests/review-account-way-codex.test.ts`: a test for each property above that holds, and for each
  difference from the design a test that shows it, marked `{ todo: "finding N" }` so the suite stays green. In memory
  and on Cloudflare's local runtime only, as the existing tests are; no network.
- **Change no other file**, source included: fixes are Claude Code's, after your review.

## Tests

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npx tsx --test tests/review-account-way-codex.test.ts`,
`npm test`. Paste the outputs in the PR. No real data, no keys, no secrets. Don't merge, don't push to `main`.
