# Task cards for Codex: MoneyLens (`tools/moneylens`)

One card, one branch, one PR. Each card names the only files to add or change, what it starts
from, the test, the command and when it's done. The requirements are `docs/moneylens.md` and the
chat's brief is `docs/briefs/moneylens.md`; a card says which parts of them it needs.

MoneyLens is a personal finance organizer: statement files from a bank's own website are read in
the browser, and what is kept is encrypted there before it leaves the device. Nothing is live.

Always:
- Node 22, in `tools/moneylens`: `npm ci`, then the card's command, then `npm run typecheck` and
  `npm test` (everything) before the PR. Paste the output into the PR.
- **No real financial data, anywhere** (SEC-12): not in a fixture, a test, a screenshot, a PR or
  a prompt. Every sample is invented, and says so.
- Don't touch `tools/moneylens/src/vault/` or `tools/moneylens/tests/golden.ts`, unless the card
  itself names a file there (C2 did, one function). The vault's code changes only with a
  recorded review by someone who did not write the change (SEC-9), and the stored vault in
  `golden.ts` is never made again. If a card finds them wrong, say what and why in the PR and
  leave the fix to Claude Code.
- Don't touch `package.json`, the lockfile, `.github/`, or another card's files. No new
  dependency: the vault uses the platform's own cryptography and nothing else.
- Tests never use the network.

| Card | What | Files | When |
| --- | --- | --- | --- |
| [C1](C1-vault-second-opinion.md) | A second opinion on the vault's cryptography, from another vendor's model: a reader for the stored format written from the assessment alone, a test that runs it against the code, then a review | `tests/second/vault.ts` (new), `tests/second.test.ts` (new), `docs/moneylens/reviews/vault-second-opinion.md` (new) | merged 2026-11-20 (#692). Verdict: approve. One minor finding, which is C2; one wording note, done in the assessment (0.7) |
| [C2](C2-recovery-bytes-cleanup.md) | The fix for C1's finding: a new recovery code's bytes are cleared when wrapping fails. Codex writes it, Claude Code reviews it (SEC-9) | `src/vault/crypto.ts` (`wrapUnder` only), `tests/wrap-cleanup.test.ts` (new) | merged 2026-11-21 (#727), after a line-by-line review recorded in the PR |
| [C3](C3-sync-second-opinion.md) | A second opinion on the storage layer (records in chunks, merging, sync) before it is merged: a merge written from the assessment alone and run against the code, a run of its own against the store, then a review | `tests/second/merge.ts` (new), `tests/second-sync.test.ts` (new), `docs/moneylens/reviews/sync-second-opinion.md` (new) | merged into the branch 2026-11-21 (#736). Verdict: changes needed, seven findings (one major: pages that never end). All seven dealt with; the table is at the end of the review |
| [C4](C4-sync-second-round.md) | The second round: are the seven findings resolved, did the fixes break anything, and the cache in the browser's storage, which was added since | `docs/moneylens/reviews/sync-second-opinion.md` (first line, and a section at the end), `tests/second-sync.test.ts` if tests are added | merged into the branch 2026-11-25 (#775). Verdict: changes needed. Of the first seven, five resolved, 4 partly, 7 not; four new findings (8 to 11, two of them major). All dealt with; the second table at the end of the review |
| [C5](C5-sync-third-round.md) | The third round: are findings 8 to 11 resolved, and did the fixes break anything | `docs/moneylens/reviews/sync-second-opinion.md` (first line, and a section at the end), `tests/second-sync.test.ts` if tests are added | merged into the branch 2026-11-25 (#776). Verdict: approve, for `b9e463c9`. Findings 8 to 11 resolved; one new minor finding (12, the time of a doubled record whose copies say the same), which does not block and gets a pull request and a review of its own |
| [C6](C6-doubled-clock.md) | The fix for finding 12 (the time a doubled record is read with), reviewed on its own because it changes `sync.ts` | `docs/moneylens/reviews/sync-second-opinion.md` (first line, and a section at the end), `tests/second-sync.test.ts` if tests are added | merged into the branch 2026-11-25 (#779). Verdict: approve, for `ab1a9db2`. Finding 12 resolved, no new finding |
| [C7](C7-server-chunks.md) | The server's code for a vault's chunks (pull and push on SQLite): is it the rule book, what can only SQL get wrong, and where the stand-in differs from the platform | a new review, `docs/moneylens/reviews/server-chunks.md`, and `tests/second-chunks.test.ts` for its own tests | first look merged into the branch 2026-11-25 (#784): approve, for `727f2989`, with one nit (the rule book started a new day's count on a refusal). The nit and one thing its tests showed were fixed; the second look at those two changes (#787) approves them, for `7301f65f`, with no new finding |
| [C8](C8-sessions.md) | Sessions, and what a request has to show (cookies, `Origin`): can anyone get in or stay in who should not, the clock rule, and what the callers will owe | a new review, `docs/moneylens/reviews/sessions.md`, and `tests/second-sessions.test.ts` for its own tests | merged into the branch 2026-11-25 (#792). Verdict: approve, for `94721362`, no finding. It lists what the Worker and the Durable Object will owe these functions; that list is in the brief |
| [C9](C9-server-shell.md) | The server's shell: the Worker, each person's Durable Object, the gate, trading the handoff code, sync over HTTP. Whether the five obligations from C8 are met, and whether two people can reach each other | a new review, `docs/moneylens/reviews/server-shell.md`, and tests of its own |
| [C10](C10-door.md) | The door: the ways in (wrapped keys against a proof), the app's first pages, the main site's page for signing in, and what the review of the shell found. Reviewed by a separate Claude agent (Opus 5.5), since the Codex app turned review requests away; three looks | a new review, `docs/moneylens/reviews/door.md`, `tests/second-door.test.ts` (new) and `tests/second-shell.test.ts` | merged (#887), approved at `54ed004d` |
| [C11](C11-devices.md) | The devices and what has happened: what the server says of sessions and events, how the page reads it, the screen and its step in the browser's history. Whether the door's obligations for this slice are met | a new review, `docs/moneylens/reviews/devices.md`, `tests/second-devices.test.ts` (new) and `tests/second-door.test.ts` (its one `todo`) | merged (#897), approved at `636efca8` |
| [C12](C12-erase.md) | Erasing a vault: at once with it open, in seven days without it, called off with it open; the events log kept by kind, and what is shown apart. Written by the reviewer's own model, which the review states | a new review, `docs/moneylens/reviews/erase.md`, `tests/second-erase.test.ts` (new), and the reviewer's earlier `second-devices` and `second-door` tests | merged (#899), approved at `4f2c54fb` on the second look |
| [C13](C13-import.md) | The import page (the account, the file read on the device, the questions, the columns, the preview, saving and sending; PDF.js in a worker of the page's own), and a third look at erasing a vault, by another model | `docs/moneylens/reviews/import.md` (new), a third-look section in `reviews/erase.md`, `tests/third-import.test.ts` and `tests/third-erase.test.ts` (new) | done 28 November 2026 by Claude Sonnet 5.5: APPROVE for both, eight findings on the import page and two on erasing, none blocking (`reviews/import.md`, `reviews/erase.md`) |
| [C14](C14-import-fixes.md) | What C13 found, fixed: the gate and the address change hold an erasing, a right proof is looked at before a due erasing; the import screen's history step, the PDF worker's start, the size first, amounts in every currency, marks of column names, a copy that can't be written | `docs/moneylens/reviews/import-fixes.md` (new), `tests/review-fixes.test.ts` (new) | done 28 November 2026 by Claude Sonnet 5.5: CHANGES, finding 1 blocking (the gate seen only at the due time), four more; all fixed in C15's head (`reviews/import-fixes.md`) |
| [C15](C15-reader-worker.md) | What C14 found, fixed (the object wakes every hour while an erasing is pending; old layouts given marks; what is said after saving, one function; the loader's start after an end), and the readers in a worker of the page's own with a clock (C13, finding 3; UX-7) | `docs/moneylens/reviews/reader-worker.md` (new), `tests/review-reader.test.ts` (new) | done 28 November 2026 by Claude Sonnet 5.5: APPROVE, two findings for the next slice (`reviews/reader-worker.md`) |
| [C16](C16-ledger.md) | The transactions screen (lines listed and searched, a category chosen, a rule shown first, made and taken back, a note), and C15's two findings; reviewed by Codex (GPT) and Antigravity (Gemini) on Steve's computer | `docs/moneylens/reviews/ledger-codex.md`, `ledger-gemini.md`, `tests/review-ledger-codex.test.ts`, `review-ledger-gemini.test.ts` (new) | done 28 November 2026 by Codex (GPT): first look CHANGES (two blocking, fixed in `a2cdf973`), second look APPROVE, one finding for the next slice (`reviews/ledger-codex.md`). Antigravity was busy with another chat's work |
| [C17](C17-ledger-edit.md) | A line split, a line entered by hand, the same line twice (removed and put back), and C16's finding 3; written by Codex, reviewed by Claude | `src/app/transactions.ts`, `ledger.ts` (`madeAt`), `web/app/ui/Ledger.tsx`, `i18n.ts`, `styles.css`, `scripts/check-app.ts`, `tests/ledger-edit.test.ts` | done 28 November 2026 by Codex in a copy on Steve's computer; reviewed APPROVE by Claude (`reviews/ledger-edit-claude.md`) |
| [C18](C18-overview.md) | The overview (看板): a month's money by category, the months before it, the charges that come back; and the transactions screen's speed (C17's findings 1 to 3); written by Codex, reviewed by Claude | `src/app/overview.ts`, `transactions.ts`, `web/app/ui/Overview.tsx`, `Ledger.tsx`, `App.tsx`, `common.tsx`, `i18n.ts`, `styles.css`, `scripts/check-app.ts`, `tests/overview.test.ts`, `tests/ledger-edit.test.ts` | done 28 November 2026 by Codex in a copy on Steve's computer; reviewed APPROVE by Claude with seven changes (`reviews/overview-claude.md`) |
| [C19](C19-privacy.md) | Export (transactions CSV, settings JSON) and the Privacy and Data page, with deleting one import; written by Codex, reviewed by Claude | `src/app/export.ts`, `transactions.ts`, `web/app/ui/Privacy.tsx`, `App.tsx`, `common.tsx`, `i18n.ts`, `styles.css`, `scripts/check-app.ts`, `tests/export.test.ts`, `tests/remove-import.test.ts`, `tests/third-import.test.ts` | done 28 November 2026 by Codex in a copy on Steve's computer; reviewed APPROVE by Claude with four changes (`reviews/privacy-claude.md`) |
| [C20](C20-demo.md) | The demo at money.changle.ca/demo: an open vault of invented money in memory, the real screens, no server; written by Codex, reviewed by Claude | `src/app/demo.ts`, `web/demo/main.tsx`, `web/app/ui/Demo.tsx`, `room.ts`, the four screens, `i18n.ts`, `styles.css`, `scripts/build-app.mjs`, `src/server/worker.ts`, `scripts/check-app.ts`, `tests/demo.test.ts`, `tests/platform/server.test.ts` | done 28 November 2026 by Codex in a copy on Steve's computer; reviewed APPROVE by Claude with five changes (`reviews/demo-claude.md`) |
| [C21](C21-dictionary.md) | Common merchants filed by themselves: a dictionary of 590 Canadian merchants and statement words, shipped with the app; written by Codex, reviewed by Claude | `src/app/dictionary.ts`, `ledger.ts` (`bookOf`), `scripts/check-app.ts`, `tests/dictionary.test.ts` | done 29 November 2026 by Codex; reviewed APPROVE by Claude with two changes (`reviews/dictionary-claude.md`) |
| [C22](C22-import-first.md) | Import starts with the file: the account found (by number, or by a CSV's columns) or made from it, shown in the preview and changed there; written by Codex, reviewed by Claude | `src/app/whose.ts`, `importing.ts`, `web/app/ui/Import.tsx`, `i18n.ts`, `styles.css`, `scripts/check-app.ts`, `tests/whose.test.ts` | done 29 November 2026 by Codex; reviewed APPROVE by Claude (`reviews/import-first-claude.md`) |
| [C23](C23-bright.md) | Bright like 跟一单, a dashboard with charts (ring, bars, pace) on the home screen and the demo's, and insights into the person's own spending; written by Codex, reviewed by Claude | `web/app/styles.css`, `web/app/ui/charts.tsx`, `Dashboard.tsx`, `App.tsx`, `Demo.tsx`, `Overview.tsx`, `src/app/insights.ts`, `overview.ts`, `i18n.ts`, `tests/insights.test.ts`, `tests/design.test.ts`, `scripts/check-app.ts` | done 29 November 2026 by Codex; reviewed APPROVE by Claude with five changes (`reviews/bright-claude.md`) |
| [C24](C24-budgets.md) | Budgets: a monthly amount per expense category, a screen to set them (the last three months' average offered), and on the dashboard how much of each is used against the days gone; in the settings export and the demo | new `src/app/budgets.ts`, `web/app/ui/Budgets.tsx`, `tests/budgets.test.ts`; `Dashboard.tsx`, `App.tsx`, `Demo.tsx`, `Privacy.tsx`, `insights.ts`, `export.ts`, `demo.ts`, `i18n.ts`, `styles.css`, `scripts/check-app.ts` | done 29 November 2026: Codex wrote half before its quota ran out, Claude finished it; reviewed by Claude (Codex's half) and Sonnet 5.5 (the whole) (`reviews/budgets-claude.md`) |
| [C25](C25-merchant-guess.md) | A better first guess at the merchant: processors' marks, platforms, store numbers, card digits, dates and cities at the end dropped | `src/core/classify.ts`, its tests | done 29 November 2026: written for DeepSeek, which could not run; WorkBuddy wrote it, Claude reviewed it (`reviews/merchant-guess-claude.md`) |
| [C26](C26-export-reminders.md) | Reminders to keep an export (VAULT-5): a record of each export, a line on the dashboard after 30 days, export buttons on the erase screen | new `src/app/exports.ts`, `tests/exports.test.ts`; `Privacy.tsx`, `Erase.tsx`, `Dashboard.tsx`, `i18n.ts`, `styles.css`, `scripts/check-app.ts` | done 29 November 2026: Antigravity (on Claude Sonnet 5.5) wrote it, Claude reviewed it (`reviews/export-reminders-claude.md`) |
| [C27](C27-merchant-names.md) | Naming a merchant from the ledger: rows show the merchant's name with the bank's words under it; a name and its words set from a line, offered with how many lines it names, undone, removed; the search finds the name | new `src/app/merchants.ts`, `tests/merchants.test.ts`; `classify.ts` (`aliasFor`), `transactions.ts` (search), `Ledger.tsx`, `i18n.ts`, `styles.css`, `scripts/check-app.ts` | 2026-11-29, by Claude, reviewed by Sonnet 5.5 |
| [C28](C28-goals.md) | Savings goals: an amount to reach in one account, by a day or not; progress from its latest statement's balance; a screen, a dashboard section, the export, the demo | new `src/app/goals.ts`, `web/app/ui/Goals.tsx`, `tests/goals.test.ts`; `Dashboard.tsx`, `App.tsx`, `Demo.tsx`, `export.ts`, `demo.ts`, `i18n.ts`, `styles.css`, `scripts/check-app.ts` | done 29 November 2026: WorkBuddy wrote it, Claude reviewed it (`reviews/goals-claude.md`) |
| [C29](C29-zh-names.md) | Chinese names for well-known merchants: 198 names gathered by Kimi and checked by Claude, shown on Chinese pages (the person's own names as written), found by the search | new `src/app/dictionary-zh.ts`, `src/app/names.ts`, `tests/names.test.ts`; `transactions.ts` (search), `Ledger.tsx`, `Overview.tsx`, `scripts/check-app.ts` | done 29 November 2026: Kimi gathered, Claude checked and wrote |
| [C30](C30-export-events.md) | Exports in the security record (SEC-17): a `vault/exported` action from a session with the vault open, shown apart on 设备和记录 | `src/server/account.ts`, `src/app/devices.ts`, `Privacy.tsx`, `Erase.tsx`, `i18n.ts`, tests, `scripts/check-app.ts` | 2026-11-29, with Antigravity |
| [C31](C31-year-report.md) | A year's report: categories by month for a year, per currency, printable, exported as CSV | new `src/app/report.ts`, `web/app/ui/Report.tsx`, `tests/report.test.ts`; `App.tsx`, `Demo.tsx`, `Overview.tsx`, `i18n.ts`, `styles.css`, `scripts/check-app.ts` | 2026-11-29, with WorkBuddy |
| [C32](C32-site-privacy-drafts.md) | The site's data inventory, vendor list, Privacy Policy and Terms as drafts for counsel (PRIV-4, PRIV-5); docs only | new `docs/legal/` | 2026-11-29, with Antigravity |
| [C33](C33-fixture-balances.md) | Invented CSV copies whose balances follow from their amounts (IMP-9) | `src/fixture/`, its tests, `web/check/main.ts` words, README | 2026-11-29, with WorkBuddy |
| [C34](C34-passkeys-empty-report-months.md) | A passkeys empty state and the year's months opening their reviews | `web/app/ui/Passkeys.tsx`, `Report.tsx`, `App.tsx` (one prop), `i18n.ts`, `styles.css`, `scripts/check-app.ts`, this card and table row | 2026-12-02, with Codex |

| [C35](C35-known-devices.md) | A known device has its own count of wrong proofs, kept apart from strangers; tokens remembered per vault | `src/server/ways.ts`, `account.ts`, `src/app/door.ts`, new `tests/known.test.ts`, existing tests only for answers carrying `known`, this card and table row | 2026-12-03, with Codex; Claude review required before merge (SEC-9) |
| [C36](C36-tidy-names.md) | A tidy name for lines no merchant name was found for (display only): processor prefixes, store numbers and places go, ALL CAPS becomes Title Case | new `src/core/tidyname.ts`, new `tests/tidyname.test.ts`, `web/app/ui/Ledger.tsx`, `Sort.tsx` and any other place a line is titled by its wording | 2026-12-03 |
| [C37](C37-english-counts.md) | English that counts right (`{n:one|other}` picks in `t`) and a sorting counter that says what was skipped | `web/app/i18n.ts`, `web/app/ui/Sort.tsx`, `src/app/sorting.ts` (if needed), `tests/design.test.ts`, new `tests/counts.test.ts` | 2026-12-03 |
| [C38](C38-account-key.md) | Open the vault with the changle.ca sign-in (D1′): the server keeps the vault key; no passphrase, recovery code, passkeys or locking in the screens; old vaults erased and started again | `src/server/*.ts`, `src/app/door.ts`, `web/app/ui/*.tsx`, `web/app/i18n.ts`, `web/app/styles.css`, `tests/**`, `scripts/check-app.ts` | implemented by Codex, 2026-12-03; non-author review required before merge (SEC-9) |
| [C39](C39-retire-secrets.md) | After 2026-12-10: take out the passphrase, recovery code and passkey code that D1′ left unused (server, device, screens, tests); no table dropped | `src/server/*.ts`, `src/app/*.ts`, `src/vault/*.ts`, `web/app/**`, `tests/**`, `scripts/check-app.ts` | done 2026-12-12 (#1376, Codex; SEC-9 review by Claude: `docs/moneylens/reviews/c39-retire-secrets-claude.md`) |
| [C40](C40-pair-moves.md) | Pair the two sides of a move after an import (ACC-4): `pairMoves` is tested and the app never calls it, so a transfer between two bank accounts counts as spending and as income | `src/app/ledger.ts` or a function beside `save`, the ledger's line, `tests/`, `scripts/check-app.ts` | done 2026-12-12 (#1375, Codex; reviewed by Claude, two changes on top) |
| [C41](C41-more-merchants.md) | More merchants in the dictionary from public information: the list is in (444 checked rows, `C41-merchants.jsonl`, 12 December 2026); Codex adds it with its tests | `src/app/dictionary.ts`, `dictionary-zh.ts`, `hints.ts`, `tests/dictionary.test.ts`, `tests/hints.test.ts` | done 2026-12-12 (list #1386, Gemini and Claude; dictionary #1391, Claude, as Codex was out of usage) |
| [C42](C42-account-way-second-look.md) | A second model's review of the account way's server half (D1′, after C39): the server key, sealing, who gets the key, erasing | `docs/moneylens/reviews/c42-account-way-codex.md`, `tests/review-account-way-codex.test.ts` | done 2026-12-12 (#1448, Codex: approve) |
| [C43](C43-accounts-moves-second-look.md) | A second look at renaming and merging accounts (#1403) and the question about unsure moves (#1406) | `docs/moneylens/reviews/c43-accounts-moves-codex.md`, `tests/review-accounts-moves-codex.test.ts` | done 2026-12-12 (#1423, Codex: request changes; fixes in C45) |
| [C44](C44-rules-and-names.md) | A screen for the rules and merchant names the person has: see them, change a rule's category, remove, undo | `src/app/*.ts`, `web/app/ui/*.tsx`, `web/app/i18n.ts`, `web/app/styles.css`, `tests/rules-names.test.ts`, `scripts/check-app.ts` | done 2026-12-12 (#1432, Codex; reviewed by Claude) |
| [C45](C45-fix-accounts-moves.md) | Fix what C43 found: a merged account kept as a redirect and reconciled after sync, only reciprocal pairs count, no merge across banks, `save` rechecks its account, only pairing categories are paired, `unsureMoves` fast | `src/app/*.ts`, `src/core/classify.ts`, `src/core/transfers.ts`, `web/app/ui/App.tsx`, `web/app/ui/Import.tsx`, `web/app/i18n.ts`, `tests/*` | done 2026-12-12 (#1440, Codex; reviewed by Claude, six tests given their other side) |
| [C46](C46-rejected-pairs-and-layouts.md) | C43 findings 7 and 8: "no" to an offered move rejects only that pair (`notWith`), and joining accounts keeps every CSV layout (`layouts`) | `src/core/model.ts`, `src/core/transfers.ts`, `src/app/transactions.ts`, `src/app/relationships.ts`, `src/app/whose.ts`, `tests/review-accounts-moves-codex.test.ts` | done 2026-12-12 by Claude (Codex out of usage until 12-19) |
| [C47](C47-evening-second-look.md) | A second look at the evening's three changes: a category's lines from the overview (#1457), which pairs are made without asking (#1458), `notWith` and `layouts` (#1459) | `docs/moneylens/reviews/c47-evening-codex.md`, `tests/review-evening-codex.test.ts` | done 2026-12-12 (#1477, Codex: request changes, four findings; all fixed by Claude) |
| [C48](C48-category-lines-everywhere.md) | A category's lines from the home's "where it went", a month's review and the budgets, as from the overview (#1457) | `web/app/ui/{charts,Dashboard,Review,Budgets,App}.tsx`, `web/app/i18n.ts`, `web/app/styles.css`, `scripts/check-app.ts` | done 2026-12-12 (#1478, Codex; reviewed by Claude) |
| [C49](C49-retire-waiting-erase.md) | Take out the erasing that waits seven days (dead since C39): `askErase`, `vault/erase-cancel`, the asked letter, the waiting notice; erasing now, account deletion and the weekly sweep stay. Merged no earlier than 2026-12-20 | `src/server/{erase,account,worker,mail}.ts`, `web/app/ui/Devices.tsx`, `web/app/i18n.ts`, docs, tests | sent to Codex 2026-12-12 |
| [C50](C50-server-went-back.md) | The two ways out when the server's copy went back: put this device's copy back on the server (keep everything either side has), or take the server's after offering an export; where `server-older` is shown | `src/vault/sync.ts` (and `protocol.ts`, `memory.ts`, `src/server/chunks.ts` if needed), `web/app/ui/common.tsx`, `web/app/i18n.ts`, tests, the assessment | done 2026-12-12 (#1509, Codex; SEC-9 review by Claude: approve) |
| [C51](C51-income-lines.md) | A category's income lines from the overview's "where it came from", as from "where the money went" (#1457, C48) | `src/core/analytics.ts`, `src/app/transactions.ts`, `web/app/ui/{Overview,Ledger,App}.tsx`, `web/app/i18n.ts`, `web/app/styles.css`, tests | done 2026-12-12 (#1523, Codex; reviewed by Claude) |
| [C52](C52-recurring-lines.md) | Open a recurring charge's lines from the overview's "charges that come back", and a category's month from the annual report; after C51 | `src/app/transactions.ts`, `web/app/ui/{Overview,Report,Ledger,App}.tsx`, `web/app/i18n.ts`, `web/app/styles.css`, tests | done 2026-12-13 (#1529, Codex; reviewed by Claude) |
| [C53](C53-merchant-lines.md) | Every line of a merchant from any transaction (in and out, net), and the "more/less than usual" cards open their category | `src/app/{transactions,overview}.ts`, `web/app/ui/{Ledger,Dashboard,Review,App,Demo}.tsx`, `web/app/i18n.ts`, `web/app/styles.css`, tests | done 2026-12-13 (#1538, Codex; reviewed by Claude) |
| [C54](C54-first-run.md) | The first run in fewer steps: "agree to all" and a button always in sight on consent, how to download a statement, "sort them now" after saving, the demo from the empty home, the export reminder lower | `web/app/ui/{Consent,Import,Dashboard}.tsx`, `web/app/i18n.ts`, `web/app/styles.css`, tests | done 2026-12-13 (by Claude: Codex waited on a question while Steve's computer was locked) |
| [C55](C55-merchants-coming-up.md) | Top merchants of the month on the overview (open that month's lines; `MerchantPick.month`), and the home's "next 7 days" of recurring charges | `src/app/{overview,transactions}.ts`, `web/app/ui/{Overview,Dashboard,Ledger,App,Demo}.tsx`, `web/app/i18n.ts`, `web/app/styles.css`, tests | done 2026-12-13 (by Claude: Steve's computer locked, Codex out of reach) |
| [C56](C56-usage-feedback-owner.md) | Usage counts by day and source, feedback, and Steve's owner page; no person, no financial figure (SEC-9 review) | `src/server/`, `web/app/ui/`, `web/app/i18n.ts`, tests, the assessment and data inventory | sent to Codex 2026-12-13 |
| [C57](C57-survey.md) | An optional two-minute survey (age, work, household, home, city, income, gender, wishes, price, NPS); totals on the owner page (SEC-9 review) | `src/server/`, `web/app/ui/`, `web/app/i18n.ts`, tests, the assessment and data inventory | waits for C56 |
| [C58](C58-research-statistics.md) | Anonymous spending statistics, opt-in: monthly category totals worked out on the device, kept apart from accounts, groups of at least 20 only; legal texts changed and agreed again (SEC-9 review; counsel before any sale) | `src/`, `web/app/`, `legal/`, tests, the assessment, data inventory and PIA | waits for C57 |

**Since 2026-11-25 the app is different.** After its update, a task in the app's Work tab cannot
write to the old checkout of the repository, and its shell cannot reach the network (no
`git fetch`, no `npm ci`, and a page on localhost is blocked, so `npm run test:page` stops at the
cache check). It can still read GitHub and open a pull request through the app's own GitHub
connection, which is how C4's branch and #775 got there. C4 got going because Steve was at the
computer and ran, in PowerShell, what Codex asked for: a fresh clone of the branch into the task's
own folder (`C:\Users\OWNER\Documents\Codex\2026-11-25\new-chat\Changle-moneylens-c4-isolated`)
and `npm ci` there. For C5 that clone is reused, and the new commits are handed to it as a git
bundle put into the clone's folder (Claude can write there once Steve allows the folder), so
nobody has to type in a terminal. The effort was also set to Light; C4 and C5 were sent at High,
like the three before.

What to send Codex, one card at a time (C1's message; for another card change the branch, the card's file and the line about what matters most):

```
本机的 Changle 仓库里别的对话正在干活，所以不要在原来的文件夹里切分支或改文件：只运行 git fetch origin，
然后用 git worktree add 从 origin/main 开一个新文件夹和新分支 codex/moneylens-c1-vault-second-opinion，只在新文件夹里做。
按 docs/codex-tasks/moneylens/C1-vault-second-opinion.md 做。先读 docs/codex-tasks/moneylens/README.md。
卡上「先后顺序」那一节是重点：自己的读取器写完并单独提交之前，不要打开 tools/moneylens/src/vault/ 里的任何文件。
只加卡上写的三个文件，跑卡上的命令都通过后再开 PR，PR 描述里用文字贴测试输出。不要自己开浏览器。
不要合并，不要推 main，不要部署；代码和提交里都不能出现任何密钥，也不能出现任何真实的财务数据。
```

C2's message:

```
本机的 Changle 仓库里别的对话正在干活，所以不要在原来的文件夹里切分支或改文件：只运行 git fetch origin，
然后用 git worktree add 从 origin/main 开一个新文件夹和新分支 codex/moneylens-c2-recovery-bytes-cleanup，只在新文件夹里做。
按 docs/codex-tasks/moneylens/C2-recovery-bytes-cleanup.md 做。先读 docs/codex-tasks/moneylens/README.md。
这张卡修的是你上一张卡（C1）自己发现的那个问题：只改 tools/moneylens/src/vault/crypto.ts 里的 wrapUnder 一个函数，加一个新测试文件，别的都不动；存下来的格式不能变，tests/golden.ts 不能动。
先在没改的代码上跑新测试，确认卡上第 1 到 3 条会失败，再改，改完全过。卡上的三条命令都通过后再开 PR，PR 描述里用文字贴改前和改后的测试输出。不要自己开浏览器。
不要合并，不要推 main，不要部署；代码和提交里都不能出现任何密钥，也不能出现任何真实的财务数据。
```

C3's message:

```
本机的 Changle 仓库里别的对话正在干活，所以不要在原来的文件夹里切分支或改文件：只运行 git fetch origin，
然后用 git worktree add 从 origin/claude/moneylens-vault-records（注意：不是 origin/main）开一个新文件夹和新分支 codex/moneylens-c3-sync-second-opinion，只在新文件夹里做。
按 docs/codex-tasks/moneylens/C3-sync-second-opinion.md 做（这个文件只在那个分支上有）。先读 docs/codex-tasks/moneylens/README.md。
卡上「先后顺序」那一节是重点：自己的 merge 写完并单独提交之前，不要打开 tools/moneylens/src/vault/ 里的 records.ts、sync.ts、memory.ts，也不要看它们的测试和那个 PR 的改动。
只加卡上写的三个文件，不要改 src。跑卡上的三条命令都通过后开 PR，PR 的目标分支是 claude/moneylens-vault-records，不是 main；PR 描述里用文字贴测试输出。不要自己开浏览器。
不要合并，不要推 main，不要部署；代码和提交里都不能出现任何密钥，也不能出现任何真实的财务数据。
```

C4's message:

```
本机的 Changle 仓库里别的对话正在干活，所以不要在原来的文件夹里切分支或改文件：只运行 git fetch origin，
然后用 git worktree add 从 origin/claude/moneylens-vault-records（注意：不是 origin/main）开一个新文件夹和新分支 codex/moneylens-c4-sync-second-round，只在新文件夹里做。
按 docs/codex-tasks/moneylens/C4-sync-second-round.md 做（这个文件只在那个分支上有）。这是你上次那份审查（C3，结论 CHANGES NEEDED，七条发现）的第二轮：看七条是不是真的改好了、改动有没有带出新问题，再审一个后来加进来的文件 tools/moneylens/src/web/idbcache.ts。
只改卡上写的两个文件，不要改 src。卡上的命令都通过后开 PR，PR 的目标分支是 claude/moneylens-vault-records，不是 main；PR 描述里用文字贴测试输出。npm run test:page 会不开窗口地启动本机的 Chrome，这个可以跑；除此之外不要自己开浏览器。
不要合并，不要推 main，不要部署；代码和提交里都不能出现任何密钥，也不能出现任何真实的财务数据。
```

C5's message (it went into the same task as C4, so that the clone was reused; the bundle was `dc47547d..b9e463c9`, 60 KB, written into the clone's root through the folder Steve allowed):

```
第三轮。你上一轮（C4）的四条发现 8 到 11 都改了，改动已经在 claude/moneylens-vault-records 上（现在的头是 b9e463c9，GitHub Actions 对它是绿的），你的四个 finding 测试原样打开、全过。
你这个 clone 连不了网，所以我（替 Steve 操作的 Claude）把新提交打成了一个 git bundle，放在 clone 的根目录：moneylens-c5.bundle（它只需要 clone 里已有的 dc47547d）。在 clone 里运行：
git fetch ./moneylens-c5.bundle claude/moneylens-vault-records
git switch -c codex/moneylens-c5-sync-third-round FETCH_HEAD
然后按 docs/codex-tasks/moneylens/C5-sync-third-round.md 做（fetch 之后才有这个文件）。不用再 npm ci（依赖没变）。npm run test:page 里缓存那一步在你的沙箱里连不了本机地址，照卡上写的办：写明没能跑，以 GitHub Actions 对同一个提交的结果为准，不要让 Steve 跑。
只改卡上写的两个文件，不要改 src；moneylens-c5.bundle 只是用来传提交的，不要提交它。做完用你的 GitHub 连接把分支推上去、开 PR，目标分支是 claude/moneylens-vault-records，不是 main；PR 描述里用文字贴测试输出。不要合并，不要推 main，不要部署；不能出现任何密钥或真实的财务数据。Steve 不在电脑前：有问题先按卡上的说明自己判断，实在定不了就写在 PR 里，不要停下来等他。
```
