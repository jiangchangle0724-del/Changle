# C39: take out the passphrase, recovery code and passkey code (after D1′)

Written by Claude Code for Codex, 2026-12-03. One branch, one PR: `codex/moneylens-c39-retire-secrets`.
Read `AGENTS.md`, `tools/moneylens/README.md`, this folder's `README.md`, `docs/moneylens/account-key.md` and the
review of C38 (`docs/moneylens/reviews/c38-account-key-claude.md`) first.

**Start only after 2026-12-10 20:17 Vancouver time**, when the last vault made with a passphrase (the owner's) has
been erased by its waiting erasing, or earlier if the owner says he has erased it from the app. After that no vault
without an `account` way can exist: `vault/start` makes only account vaults since #1269, and the gate lets in only
the owner.

## Why

Since D1′ (#1269) the screens open vaults with the changle.ca sign-in only. The old ways in (passphrase, recovery
code, passkeys) and everything around them are unused, and unused code that takes requests is attack surface. This
touches sign-in, sessions and encryption, so it gets a non-author review before merging (SEC-9): Claude reviews it.

## Take out

- **Server** (`src/server/`): the actions `vault/way`, `vault/unlock`, `vault/replace`, `vault/add`, `vault/remove`;
  `vault/start` with the old kinds (only the `account` way is accepted); hashing proofs (`proofsIn`), counting wrong
  proofs (`tries`), known devices (`known`, `freshKnown`, `rememberDevice`), being turned away and the erasing held
  for it when it comes from wrong proofs. The old-vault rules of C38 (`409 old-vault`, erasing an old vault without
  opening it) go too: no such vault can exist.
  `vault/erase-later` and `vault/erase-cancel`: find who still calls them. If only the removed screens did, take
  them out; keep everything the erasing itself needs for the account service's notices (`accountHeld`, account
  deletion, the weekly sweep, the alarms and the letters).
- **Device** (`src/app/`, `src/vault/`): `draft`, `keep` with a passphrase draft, opening with a secret,
  `prepareReplace`/`replace`, `proveFor`, `passkeyWay`, `add`, `removePasskey`; `passphrase.ts`, `proof.ts`,
  `passkey.ts`; the passphrase, recovery-code and passkey wrapping in `crypto.ts` (keep what the records and the
  account key use); `tests/golden.ts` and its test.
- **Screens** (`web/app/`): the old-vault screen and its words; anything else only the removed code used.
- **Tests and the browser check**: the tests of what is removed, and the check's making of an old vault.

## Keep, and don't touch

- The account way, `vault/open`, erasing an open vault, the erasing machinery for the account service, sessions,
  sync, consent, the gate, closing, the day's writes, devices and records.
- The names of old events in devices and records (wrong passphrases, passkeys added): older records still show them.
- **No table is dropped and no row is deleted** in any database: unused tables stay as they are.
- `legal/*.md`, `wrangler.jsonc`, the site, `docs/` except this card's row.

## Tests

- `vault/start` with a passphrase and recovery code is refused; the removed actions answer as unknown actions do.
- Everything else passes as before.

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`, `npm run test:server`,
`npx tsx --test tests/design.test.ts`, and `SHOTS=<a folder outside the repo> npm run test:app`. Paste the outputs in
the PR, with what you decided where this card left it open. No real financial data anywhere; no keys or secrets in
code or commits. Don't merge, don't push to `main`, don't deploy.
