# C56: how much each feature is used, where people came from, feedback, and Steve's owner page

Written by Claude Code for Codex, 2026-12-13. Start from `main` after C55 merged. One branch, one PR:
`codex/moneylens-c56-usage-feedback-owner`. Read `AGENTS.md`, `tools/moneylens/README.md`,
`docs/moneylens/improvement-plan-2026-12.md`, `docs/moneylens/data-inventory.md` (the usage-counter row),
`docs/moneylens/security-assessment.md` (sections on requests, the registry and quotas) and `src/server/worker.ts`,
`account.ts`, `request.ts` first. This touches requests and who may read what: Claude reviews it as the non-author
before it merges (SEC-9).

Steve wants to know which features are used, where people come from and what they say, to improve MoneyLens and earn
from it. None of this may say who did what (OBS-1, ADM-1): counts by day, not people; no account id, no financial
figure, no text from statements.

## 1. Usage counts

- **Events**: a fixed list, each counted once per time it happens on a signed-in device: `vault-opened`,
  `import-saved`, `sort-done` (a quick sort run finished), `lines-opened` (any figure or merchant opened into its
  lines), `budget-set`, `goal-set`, `review-opened`, `report-opened`, `export-done`, `feedback-sent`, `signup` (the
  first vault made on this account). The app keeps counts in memory and sends them at most once a minute and when
  the page is hidden (`sendBeacon` or `keepalive`), as `{ event: n }`, never with times or anything else.
- **Where they came from**: a `from` in the address of money.changle.ca (letters, digits and `-`, at most 20, e.g.
  `xhs`, `wx`, `qr`, `poster`) is kept for the visit (`sessionStorage`) and sent once with `signup`.
- **Server**: a new action taken by a signed-in session (Origin checked as every action is; nothing new is open to the
  world), checked against the list and capped (unknown names dropped, at most 1,000 counted per session a day), added
  in the registry to `usage(day, event, source, n)`, one row write per name per flush (LIM-1: the whole site shares
  100,000 row writes a day). Rows older than 13 months are deleted by the registry's alarm (data inventory).

## 2. Feedback

- In "更多 / More": "提意见 / Send feedback": a text field (1 to 1,000 characters), an optional "怎么联系你（选填）/ How to
  reach you (optional)" field (up to 100 characters; MoneyLens knows nobody's email), a note before sending: "会发给
  心里有数的运营方，存 24 个月。别写卡号、账号或金额。/ It goes to MoneyLens's operator and is kept 24 months. Don't
  write card or account numbers or amounts.", and a thank-you after.
- Kept in the registry with the day, the language and the app version, not the account; at most 5 a session a day;
  deleted after 24 months (data inventory's row for support mail).

## 3. The owner page

- The `vault` answer says `owner: true` only to the account the accounts service marks as the owner (`whose(db).owner`).
  "更多" then shows "后台 / Owner", a screen with: the last 30 days' counts per event (a small table, with totals), the
  sign-ups by source, and the latest 200 feedback lines with their day.
- Its action answers only that owner's session, after the session check (anyone else gets the same answer as an
  unknown action), and returns counts and feedback only: nothing from any vault.

## Don't

- No third-party script or analytics service (OBS-2); no account id, session id, IP, user agent or time of day stored
  with a count or a feedback line; nothing read from vaults.
- Don't change `src/vault/`, sign-in or sessions beyond what the new actions need; `legal/` changes come with C58
  (the feedback screen says what happens to the text, at the moment of use).
- Colours, sizes, spacing and timings only from `web/app/tokens.css`; tap targets at least 44px; every new word in
  Chinese and English.

## Tests

Unit and server tests (invented data): counts add up by day and source, unknown names and over-cap counts are dropped,
one write per name per flush, old rows go; feedback length and daily caps, 24-month deletion; the owner action refused
to a non-owner and to no session, its answer holds no vault data; `vault` says `owner` only to the owner. `npm run
test:server` covers the new actions on the platform. `scripts/check-app.ts`: counts reach the server, feedback sent and
seen on the owner page (the browser check signs in as the owner). In `tools/moneylens` (Node 22): `npm ci`,
`npm run typecheck`, `npm test`, `npm run test:server`, `npx tsx --test tests/design.test.ts`,
`SHOTS=<a folder outside the repo> npm run test:app`. Note the new actions and tables in the security assessment (a
new section) and the data inventory. Paste the outputs in the PR (Chinese and English). Don't merge, don't push to
`main`.
