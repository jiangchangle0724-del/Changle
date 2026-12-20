# C49: take out the erasing that waits (merged no earlier than 2026-12-20)

Written by Claude Code for Codex, 2026-12-12. One branch, one PR: `codex/moneylens-c49-retire-waiting-erase`.
Read `AGENTS.md`, `tools/moneylens/README.md`, this folder's `README.md`, `docs/moneylens.md` (VAULT-5, VAULT-7),
`docs/moneylens/accounts-requests.md` (items 4 to 6), the C39 card and its review
`docs/moneylens/reviews/c39-retire-secrets-claude.md` ("The erasing that stays", "Not blocking") first.

Since C39 (#1376, 2026-12-12) nothing can ask for an erasing that waits seven days: `vault/erase-later` and the
passphrase are gone, and `askErase` has no caller but tests. One asked for before C39 is still done when due; the
last one could fall due on 2026-12-19. After that none can be waiting, and what is left of it is code with a surface
and nothing to do. This card takes it out. It is server code: Claude Code reviews it (SEC-9), and it is merged no
earlier than 2026-12-20.

## Take out

- `src/server/erase.ts`: `askErase`, `pendingErase`, `holdErase`, `cancelErase`, `settleErase`, `ERASE_DELAY`, the
  `Erasing` type and the table of erasings asked for. Keep erasing now (`eraseVault`, `carrySpent`) and what it needs.
- `src/server/account.ts`: `vault/erase-cancel` out of `ACTIONS` and `COUNTED`, so it answers exactly as an unknown
  action does (as C39's retired actions do); every use of a waiting erasing (the vault's answer's erasing,
  `shownErase`, settling it before each action, `nextWake`, and the day's-count exception for calling one off).
- `src/server/worker.ts`: the alarm's work for a waiting erasing. The main site's hold (`Internal`, item 5 of
  `accounts-requests.md`) keeps its route and its answer, since the accounts service still calls it; it now changes
  nothing. Say in the PR whether you would take the route out too (that needs the accounts chat, so not here).
- `src/server/mail.ts`: the letter sent when an erasing is asked for. Keep the letter sent when a vault is erased
  (item 6) and whatever retries a letter the service did not take.
- `web/app/ui/Devices.tsx` and any other screen: the notice of a waiting erasing and its button to call it off, and the
  words in `web/app/i18n.ts` only they use.

## Keep

- `erase-asked` and `erase-cancelled` in `EVENT_KINDS` and in the devices page's history: old lines must still read.
- Erasing now from an open vault (`vault/erase`), deleting the changle.ca account (item 4) and the weekly sweep.
- A database that still holds the old table: leave it unread, or drop it when the object first opens; say which.

## Docs

`docs/moneylens.md` (what VAULT-5 and VAULT-7 now promise), `docs/moneylens/server-shell.md`,
`docs/moneylens/security-assessment.md` (a new 1.27: what was taken out, why none can be waiting, the version line at
the top) and `tools/moneylens/README.md`, wherever they say an erasing can wait.

## Tests

Keep the tests of erasing now; take out or rewrite those of a waiting erasing. Add: `vault/erase-cancel` answers as an
unknown action (also in the local workerd comparison C39 added); the hold route still answers and changes nothing; a
vault erased now still sends its letter. In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`,
`npm run test:server`, `npx tsx --test tests/design.test.ts`, `SHOTS=<a folder outside the repo> npm run test:app`.
Paste the outputs in the PR. Invented data only. Don't merge, don't push to `main`, don't deploy.
