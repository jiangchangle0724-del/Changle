# Review: opening the vault with the sign-in (card C38, D1′)

Written by Codex (PR #1269, commits `19237ae6` server, `40fd6199` device, `0fd20ef6` screens, `a21f5d9e`
tests), reviewed by Claude Opus 5.5 in this repository's chat, 2026-12-03. The reviewer did not write it (SEC-9).
The design is `../account-key.md`; the decision is Steve's (D1′).

**Verdict: approve, with one change made on top (the privacy page's last sentence, below).**

## What was checked

**The server key** (`registry.ts`, `worker.ts`). Made once, in a transaction, from `crypto.getRandomValues`; a stored
key that is not 32 bytes stops everything rather than being replaced. The Registry hands it out only through its RPC
method, which only the vault objects call; no Worker route and nothing in `Internal` reaches it. A vault object
imports it as a non-exportable AES-GCM key, caches the promise, drops it on failure, and zeroes the raw bytes.

**Sealing and opening** (`ways.ts`). The key from the device must be canonical standard base64 of exactly 32 bytes
(the round trip is checked). AES-GCM with a fresh 12-byte IV and additional data
`["moneylens/account/v1", account, vault]` (JSON, so the parts can't run into each other); the stored blob is checked
for a 12-byte IV and 48 sealed bytes before decrypting. The bytes that held the key are zeroed in `finally`. A
corrupt blob throws and the request fails; nothing is half-answered.

**Who gets the key** (`account.ts`, `worker.ts`). `prepareAccountKey` runs only for a request whose session
`sessionFor` accepted, and writes nothing. `act` then checks, without waiting, the session and the gate again, that
the vault is the one the body names, that it has an `account` way, and that the way's id and sealed bytes are the
ones decrypted: an erase, or an erase and a new vault, between the two can't release the old key. The key goes only
to that session, which is marked unlocked; the request is counted in the day's writes and noted as `unlocked`; a
pending erasing stays.

**Old vaults.** `vault/erase` without unlocking only when the vault has no `account` way; an account vault still
needs its session unlocked. `vault/start` with an `account` way only into an empty `ways`.

**The device** (`door.ts`). The key is made on the device, imported non-exportable, and its raw bytes are kept only in
a `WeakMap` while `vault/start` is unanswered (so a retry sends the same key) and zeroed once there is an answer
that settles it. Opening checks the reply's shape and length before importing, with the same algorithm and uses as a
key unwrapped from a passphrase, so records written either way read the same.

**The screens.** No passphrase, recovery code, passkey, lock or idle lock anywhere; an account vault opens by itself
after sign-in; an old vault has its own screen, erased with the typed confirmation, then a new vault. The wording
follows VAULT-6′ (sign-in, consent, privacy page).

**Tests.** Read the names and bodies of `tests/account-key.test.ts` (eight tests) and the new platform test; they
cover what the design asks. Run here on the branch merged with the wording PR (#1267) and this review's change:
typecheck clean, `npm test` 1097 pass, `npm run test:server` 22 pass, design rules 13 pass, `npm run test:app` ok
(63 pictures, axe on each). Looked at the sign-in, consent, new vault, reopened, old vault (both languages), after
the old vault, and privacy screens.

## Changed on top

- The privacy page said 「经营者有能力打开保险库，目前没有为此提供的工具」 / "The operator could open a vault; no tool
  is provided to do so": stiff, and "目前" (for now) read as a hint that one might come. Now 「我们打得开保险库，但没有做任何
  打开别人保险库的工具；代码是公开的。」 / "We are able to open a vault, but have built no tool to open someone else's;
  the code is public.", as the privacy notice says.

## Not done here, and why

- A second look at the server half by another model, as the design wanted: Antigravity's quota is out until
  5 December, and DeepSeek Harness would not send ("browser time zone is unavailable"). It is recorded as still to
  come in the assessment (1.24); SEC-9's non-author review is this one.
- The old kinds' server code (proofs, replacing, passkeys, known devices) stays, unused by the screens. Taking it out
  is a later clean-up with its own review.
