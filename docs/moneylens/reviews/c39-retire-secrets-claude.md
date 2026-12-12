# Review: taking out the passphrase, recovery code and passkeys (card C39)

Written by Codex (PR #1376, commit `18028410`), reviewed by Claude Opus 5.5 in this repository's chat, 2026-12-12.
The reviewer did not write it (SEC-9). Codex asked for three things to be looked at in particular: the account key
given out after preparation that waits, the session needed to erase, and the erasing machinery that stays.

**Verdict: approve.** Nothing blocks. Made on top, in the same PR: a fixed test that what is stored keeps opening
(it replaces `tests/golden.ts`), the README and two comments brought in line, an unused property, and main merged in
(C40, one import line in `scripts/check-app.ts`).

## Could it run yet

The card said: only after 2026-12-10 20:17, when the last vault made with a passphrase (the owner's) is gone. The gate
lets in only the owner's account (`wrangler.jsonc`), an account holds one vault, and on 10 December he imported his own
statements into an open vault, which since D1′ only the account way opens. So no vault without an `account` way is
left, and after this change none can be made: `vault/start` takes exactly one way, of kind `account`.

## What was checked

**The key given out** (`account.ts`, `worker.ts`, `ways.ts`; unchanged by C39 apart from one merged answer, read again).
`prepareAccountKey` runs only after `sessionFor` accepted the request, and writes nothing; for `vault/open` it opens the
account way of the vault held. `act` then checks, without waiting, the session and the gate again, that the vault is
the one the body names, and that the way's id and sealed bytes are the ones opened; otherwise `409 another-vault`. The
old `409 old-vault` is folded into that answer, which the screens treat as "no way in" and start over. An erase, or an
erase and a new vault, between the two can't give out the old key.

**Erasing needs the vault open.** `vault/erase` now answers `423 locked` to any session that has not opened the vault,
for every vault (the exception for vaults with no account way went with them). Only `vault/start` and `vault/open` mark
a session as having it open (`unlockMaker`); ended sessions are forgotten (`tidyUnlocked`); a session of another
account never reaches this database (`sessionFor`).

**The erasing that stays.** Nothing asks for an erasing any more: `vault/erase-later` is gone and `askErase` has no
caller but tests. One already asked for is still done when due (`dueErase` before every action, now including the one
that used to skip it, and the alarm, `wakeErase`), still put off by the account service's holds and by crowded
sign-ins, still called off only from an open vault (`vault/erase-cancel`, never turned away by the day's count while
one waits), with its letters. The notice shows on the open vault only.

**What was taken out answers as nothing.** `ACTIONS` no longer lists `vault/way`, `vault/unlock`, `vault/replace`,
`vault/add`, `vault/remove` or `vault/erase-later`; the platform test compares each with an unknown action, and a
`vault/start` with a passphrase and a recovery code is `400 bad-request`. Proofs are no longer hashed before `act`
(`proofsIn`, `freshKnown`), and the day's count lists only the actions that remain (`vault/open` still counts).

**The device.** `door.ts` keeps signing in, where things stand, making a vault (`draftAccount`, `keep`), opening,
locking and leaving; the key's bytes are zeroed once sent or imported, and imported as non-exportable. `crypto.ts`
keeps sealing and opening chunks, and still refuses a key that can be exported. Nothing anywhere in the repository
imports the removed files (typecheck, and a search outside `docs/`).

**Nothing stored is touched.** No table dropped, no row deleted: `ways` keeps its columns, `known` and `tries` stay
(Codex's test that their rows survive a vault's life), and older records still show wrong passphrases and passkeys by
name (`devices.ts`, `Devices.tsx`).

**The screens.** The old-vault screen is gone; a vault is opened straight away; the browser check no longer makes an
old vault, and still checks that no button for a passphrase, recovery code or passkey is shown.

## Made on top

- `tests/golden-format.test.ts`: one chunk sealed with a vault key, and one account way sealed with a server key, made
  once from invented keys and kept as bytes. They must keep opening, only for their vault, chunk, type and account.
  `tests/golden.ts` did this for the stored format until now; it held a passphrase vault and went with C39, which left
  nothing guarding the format of what real vaults hold.
- `tools/moneylens/README.md`: the vault's files, the server's calls and the screens as they are now (it still
  described passphrases, passkeys and two screens removed at D1′).
- Comments in `src/core/label.ts` and `src/web/remote.ts`; `ErasingNotice` lost a property nothing passes.

## Not blocking

- `askErase`, the "asked" letter and `vault/erase-cancel` now serve only an erasing asked for before C39. A later card
  can take them out once none can be waiting.
- A vault without an `account` way, if one existed, could neither be opened nor erased from the app; deleting the
  changle.ca account would still erase it. None exists and none can be made (security assessment 1.25).

## Checks run (the branch with main merged, 2026-12-12)

`npm run typecheck` clean; `npm test` 983 pass; `npm run test:server` 22 pass; `tests/design.test.ts` 13 pass;
`npm run test:app` ok, 61 pictures.
