# C50: the two ways out when the server's copy went back

Written by Claude Code for Codex, 2026-12-12. One branch, one PR: `codex/moneylens-c50-server-went-back`.
Read `AGENTS.md`, `tools/moneylens/README.md`, this folder's `README.md`, `docs/moneylens.md` (VAULT-4, VAULT-5),
`docs/moneylens/security-assessment.md` (1.6, section 2 "A server whose copy went back", and the open item in section
3 "After the server's copy went back"), and your own reviews of the store (C3 to C6) first.

A device that has synced before notices when the server hands back an older copy (a restore, a fault, malice): its
sync stops with `server-older` and changes nothing on either side. Since 2026-12-12 the screens say so in words
(`SYNC_WHY` in `web/app/ui/common.tsx`) and tell the person not to clear the browser's data. But there is no way out in the app: the assessment says "today's way out is
to take the server's copy", and nothing does it, and "putting this device's copy back on the server is not built".
Build both, as the assessment has already decided them.

## What to build

1. **Put this device's copy back on the server** (the platform lost data and this device still has it). Keep
   everything either side has: every record on the device and every record on the server, merged as a sync merges
   two copies; the price, said to the person before they choose it, is that a record removed on one side only can come
   back. Afterwards the device's sync goes on as usual, and another device that synced before the loss either takes the
   result as newer or, if it too sees the server behind, can do the same; repeated, it changes nothing. In
   `src/vault/sync.ts` (and `protocol.ts`, `memory.ts` only if the remote needs a new answer; the Worker's side in
   `src/server/chunks.ts` if so, mirrored). Nothing in the encryption changes; every chunk is sealed as today.
2. **Take the server's copy**: first offer an export of what the device holds (the existing exports, Privacy.tsx),
   then empty this device's cache and start again from the server, after the person confirms.
3. **Where the person meets them**: where `server-older` is shown (`SyncLine`, `web/app/ui/common.tsx`, on the home
   and the screens that sync), a way to both choices, each explained in a sentence, each confirmed before it runs, in
   Chinese and English (`web/app/i18n.ts`), within the design rules (`tools/moneylens/DESIGN.md`, tokens only, 44px
   targets, reduced motion).

## Tests

With `MemoryRemote`'s `snapshot` (or a restore of your own in a test helper): two devices sync, the server goes back,
each device notices; one puts its copy back and nothing either side had is lost, the other then syncs without loss;
putting back twice changes nothing; a record deleted on one side only comes back, as said; taking the server's copy
empties the cache after the export is offered and the device then holds what the server holds. Unit tests under
`tests/`; a step in `scripts/check-app.ts` if the screens can be driven there. Keep every existing test as it is.

## Docs

The security assessment (a new numbered entry; section 2's "way out" and section 3's open item updated; the version
line at the top), `docs/moneylens.md` where VAULT-4 says what a person can do, and `tools/moneylens/README.md`. This
is sync code: Claude Code reviews it before it is merged (SEC-9), and you record in the PR what you think the review
should look at hardest.

## Commands

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`, `npm run test:server`,
`npx tsx --test tests/design.test.ts`, `SHOTS=<a folder outside the repo> npm run test:app`. Paste the outputs in the
PR. Invented data only. Don't merge, don't push to `main`, don't deploy.
