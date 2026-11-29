# C30: exports in the security record (SEC-17)

**Who:** Antigravity writes (Gemini, or Claude Sonnet 5.5 inside it). Claude (Opus) reviews: this touches the
server's account object, so the review is by a model that did not write it.
**Where:** a new folder `C:\Users\OWNER\Documents\Antigravity\moneylens-c30`, a clone of
`https://github.com/jiangchangle0724-del/Changle.git`, branch `antigravity/moneylens-export-events` from `origin/main`;
push that branch. No pull request, no merge, never `main`, no deploy, no keys.
**Why:** `SEC-17` (`docs/moneylens.md`): the security record lists exports among what a person can see of their own
account. Today an export (the Privacy page and the erase screen, card C26) is recorded only inside the vault; the
server's record of events (`src/server/account.ts`, shown on the 设备和记录 page) does not know of it, so an export made
by someone else who had the vault open would not show there.
**Read first:** `AGENTS.md`, `docs/DESIGN.md`, `tools/moneylens/README.md`; `src/server/account.ts` (`EVENT_KINDS`,
`event`, `shownEvents`, `SHOWN_APART`, the actions and how they check the session), `src/server/worker.ts`,
`src/app/door.ts` (`askOver`), `src/app/devices.ts` and `web/app/ui/Devices.tsx` (how each kind of line is worded),
`web/app/ui/Privacy.tsx` and `Erase.tsx` (`makeExport`), and their tests (`tests/second-devices.test.ts`,
`tests/devices.test.ts`, the server tests).
**Change only:** `src/server/account.ts`, `src/app/devices.ts`, `web/app/ui/Privacy.tsx`, `web/app/ui/Erase.tsx`,
`web/app/i18n.ts`, the tests of those, `scripts/check-app.ts`. Not the vault's encryption or sync.
**Run** in `tools/moneylens` (Node 22): `npm ci`, `npx playwright install chromium`, `npx tsc --noEmit`,
`npx tsc --noEmit -p src/server/tsconfig.json`, `npx tsx --test tests/*.test.ts`, `npm run test:server`,
`npm run test:app`. All pass.
**Data:** invented only.

## What it does

1. A new action, `vault/exported`, body `{ what: "transactions" | "settings" }`, from a session that has the vault
   open (as the other `vault/*` actions check it; any other session: refused as they refuse). It writes one event,
   kind `exported`, in that session's name, with what was exported and nothing else (no file name, no count, no
   amount). Anything else in the body: refused, nothing written. It counts against the same limits as other writes.
2. `exported` is shown apart, as `vault-started` and `vault-erased` are: an export by another sign-in must stay in
   sight.
3. After an export file is made (`makeExport` returned true), the page tells the server, without waiting and
   without stopping the file if it fails.
4. 设备和记录 words it 「导出了交易（CSV）」 / "Exported the transactions (CSV)" and 「导出了分类、规则、预算和目标（JSON）」 /
   "Exported categories, rules, budgets and goals (JSON)", with the time and the session as the other lines are.

## Tests

- Server: the action from a session with the vault open writes one `exported` line; from one without it, or with a
  wrong body, it is refused and writes nothing; the line holds no more than its kind, time, session and `what`; it is
  shown apart and survives many other lines.
- Browser: an export on the Privacy page puts its line on 设备和记录, in zh and en; picture `devices-exported`.
- Every rule has a test that fails without it.

## Hand back

Push the branch. Reply with the commit hash, the commands you ran and what they said, and any choice you made.
