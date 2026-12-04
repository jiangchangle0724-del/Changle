# C38: open the vault with the changle.ca sign-in (D1′)

Written by Claude Code for Codex, 2026-12-03. One branch, one PR: `codex/moneylens-c38-account-key`.
Read `AGENTS.md`, `tools/moneylens/README.md`, this folder's `README.md`, and **`docs/moneylens/account-key.md`
first: it is the design, and this card only says how to do it.** Steve decided it (D1′, 2026-12-03): signing in to
changle.ca opens the vault; no passphrase, no recovery code; the server keeps the vault's key.

This touches sign-in, sessions, encryption and authorization, so it gets a non-author review before it is merged
(SEC-9): Claude reviews your PR. Keep the commits in the order below so the halves can be read apart.

## 1. Server (`src/server/`)

- `registry.ts`: the **server key**. 32 random bytes (`crypto.getRandomValues`), made the first time it is asked for
  and kept in the Registry's SQLite (a new one-row table). Reachable by the vault objects only (the way they already
  call the Registry), never in any response to a browser, never logged.
- `ways.ts`: a way of kind `account`. `vault/start` takes `ways: [{ kind: "account", key: <base64 of 32 bytes> }]`
  for a new vault: exactly that one way. The old set (a passphrase and a recovery code) is still accepted, so the
  browser check can make an old vault, but the screens never send it. The server checks the length, encrypts the
  key with AES-GCM under the server key (a fresh 12-byte IV; additional data: the vault id and the account id), and
  keeps IV and ciphertext in `ways` (kind `account`). The raw key is never stored, logged or echoed.
- `account.ts`:
  - `vault/start` as now (consent, closing, the same vault again), with the `account` way; the session that made it
    is unlocked, as now.
  - **`vault/open`** (new): a signed-in session of this account; the vault must exist and have an `account` way.
    Decrypt, answer `{ ok: true, key }`, mark the session unlocked, note `unlocked`. Counted in the day's writes like
    `vault/unlock`. It does not call off an erasing. A vault with no `account` way answers `409 { why: "old-vault" }`.
  - `vault/erase`: as now when the vault has an `account` way (the session must be unlocked). When it has **no**
    `account` way (an old vault), a signed-in session may erase it at once, with the same body (`{ vault }`), noted
    `vault-erased`.
  - `standing`'s `ways` lists the `account` way (`{ id, kind: "account", made }`, never the key).
- Leave the old kinds' server code (`vault/unlock`, `vault/replace`, passkeys, known devices) in place; the screens
  stop using it. Don't delete it in this card.

## 2. Device (`src/app/door.ts`, `src/vault/` only if needed)

- `keep` (making a vault): make the vault key as now and send the `account` way. No passphrase, no recovery code.
- `open`: a new path that asks `vault/open`, imports the key and gives back the same open vault the passphrase path
  gives today, so everything after opening (sync, cache, records) is unchanged.
- `standing` tells the screens whether the vault has an `account` way, or is an old vault.

## 3. Screens (`web/app/`)

- Making a vault: consent (as now), then the vault is made and opened. No passphrase screen, no recovery-code
  screen. The vault-making step bar (`FirstSteps`, `StepBar` in common.tsx) goes, since there is one step.
- After sign-in, a vault with an `account` way opens by itself: a short "opening…" state, then the home.
- No idle lock (the 15-minute lock and its warning) and no "lock" control in the bar, the rail or "more". "Sign out"
  stays. When the session ends, the app signs in again through changle.ca as it does today when signed out.
- An old vault: one screen (title, what happened, the button to erase it now with the typed confirmation the erase
  screen already uses, then the new-vault flow). Words in both languages, written plainly: the vault was made with a
  passphrase; this version opens vaults with the changle.ca sign-in, so it can't open this one; erasing it deletes
  what is stored in it, and the person can then import their statements again.
- Remove from the screens: the passphrase screens, the recovery code, passkeys (Passkeys.tsx and its entry points),
  changing secrets (Secrets.tsx and its entry points), "forgot your passphrase? use the recovery code", "forgot
  both? erase in 7 days" (the erase-later screens for forgetting), the known-device token. Delete the screen files
  that are no longer used, and their words in `i18n.ts`.
- Words that describe the encryption (VAULT-6′, in `i18n.ts`): every sentence that says the key stays on the device,
  that the operator can't read the records, or that losing the passphrase loses the data, is replaced. Use these
  where a short statement is wanted:
  - zh 「存下来的账是加密的。钥匙由服务器另外保管，只在你登录以后用来打开你的账。我们不看你的账。」
  - en "What is stored is encrypted. The key is kept by the server, apart from the records, and is used only to open
    them once you have signed in. We don't look at your records."
  The consent screen's points and the privacy page's paragraph say the same. Don't touch `legal/*.md`: Claude is
  rewriting them in a separate PR that goes live with this one.
- Keep everything else as it is (round six's period picker, the ledger, the overview, budgets, goals, sorting,
  import, devices and records, erase with the vault open, export, the demo).

## 4. Tests

- Server (`tests/`, `tests/platform/server.test.ts` where it fits): everything in the design's "Tests" list.
  Include: the stored `account` row and every Registry and vault table never contain the key's bytes (raw, hex or
  base64); a session of another account, a signed-out request, and a request after the vault is erased all fail to
  `vault/open`; a vault with no `account` way can be erased by a signed-in session and one with an `account` way
  can't without being unlocked.
- `tests/design.test.ts`: the VAULT-6 test checks the new sentence is in `i18n.ts` and that `i18n.ts` no longer says
  "stays on your devices" or "cannot read", nor 「钥匙只在你的设备上」 or 「读不了」 about the records.
- Device: making and opening again through the test server gives the same records.
- `scripts/check-app.ts`: walk the new flows (make a vault without a passphrase; reload opens it; sign out and in
  opens it; an old vault made through the old `vault/start` kinds in the check itself shows its screen, is erased and
  started again). Remove the walks of the screens that are gone. Keep the rest, and keep its pictures sensible
  (`SHOTS`). Every screen still passes axe and never scrolls sideways.
- Tests of the old server code that stays (unlock, replace, passkeys) stay and pass.

## Only these files

`src/server/*.ts`, `src/app/door.ts` and what it needs in `src/app/` and `src/vault/`, `web/app/ui/*.tsx`,
`web/app/i18n.ts`, `web/app/styles.css` (only to remove what the removed screens used, and to style the old-vault
screen), `tests/**`, `scripts/check-app.ts`, this card and its row in the README's table. Not `legal/*.md`, not
`wrangler.jsonc` (no new bindings or secrets), not the site.

## Done when

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`, `npm run test:server`,
`npx tsx --test tests/design.test.ts`, and `SHOTS=<a folder outside the repo> npm run test:app` all pass. Paste their
outputs in the PR, and say in the PR what you decided where this card or the design left something open. No real
financial data anywhere; no keys or secrets in code or commits. Don't merge, don't push to `main`, don't deploy.

## Implementation note (Codex, 2026-12-03)

Implemented on `codex/moneylens-c38-account-key` in the separate `changle-c38` worktree. Latest `origin/main`,
including #1265, was merged before completing the screens. `FirstSteps` is removed; the shared `StepBar` and
`PeriodPick`, and the import/review/report callers, remain. Server, device, screens and tests are separate commits.
The PR records validation output and implementation choices. Claude's non-author security review (SEC-9), the second
look at the server, and the coordinated wording change are still required before merging. Not merged or deployed.
