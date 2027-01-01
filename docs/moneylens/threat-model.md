# MoneyLens threat model

Version 0, 18 November 2026. Written before any code, for the decisions recorded in
[`docs/briefs/moneylens.md`](../briefs/moneylens.md): encrypted vault (D1-A), own origin
`money.changle.ca` (D2-A), external AI off by default (D5). Requirement and test IDs refer to
[`docs/moneylens.md`](../moneylens.md). The "status" column is updated as controls are built. This
is a working document, not a claim that the product is secure.

## What is being protected

| # | Asset | Where it lives |
|---|---|---|
| A1 | Financial records: transactions, accounts, balances, categories, rules, aliases, budgets, goals, notes, import history | Encrypted in the user's own Durable Object; decrypted only in the user's browser memory |
| A2 | The vault key and the secrets that unwrap it (passphrase, passkey, recovery code) | Vault key: browser memory while unlocked. Wrapped copies: the user's Durable Object. Secrets: with the user |
| A3 | The MoneyLens session | `__Host-` cookie in the browser; its SHA-256 in the user's Durable Object |
| A4 | The changle.ca account (email is its only factor) | Accounts service (`site/worker`), not MoneyLens |
| A5 | Consent, eligibility and security-event records | The user's Durable Object, readable by the operator |
| A6 | The site's shared daily allowances (requests, row writes, storage, email) | Cloudflare Free plan, shared by all of changle.ca |
| A7 | Statement files and transaction text in flight (import, optional AI call) | Browser memory; the AI proxy and provider in transit |
| A8 | Statements sent to the inbox (IMP-10), and the inbox's secret | In transit: the user's email provider and Cloudflare Email Routing, or HTTPS from the phone; then sealed to the inbox key in the user's Durable Object. The secret: in the vault record, the Shortcut and the user's email; its hash on the server |
| A9 | Notices of payments an iPhone passes on (IMP-11), and the second secret they need | In transit: HTTPS from the phone; read in the Worker's memory; those of a payment then sealed to the inbox key in the user's Durable Object until a device has written them down. The secret: in the vault record and the Shortcut (which iCloud syncs); its hash on the server |

## Who might attack, and from where

- An outsider on the internet, with or without a changle.ca account.
- Another MoneyLens user trying to reach someone else's data.
- A script running on `changle.ca` (a flaw in a game, chat, a tool, or user content).
- Someone holding the user's mailbox or a stolen main-site session (valid for five years).
- A compromised dependency, GitHub Action or build step.
- Whoever controls the operator's GitHub, Cloudflare, mail-service or mailbox account, and any
  coding agent with merge rights.
- The operator and the platform themselves, in the sense of what they can read.
- A hostile statement file, and hostile text inside a real one.

Out of scope: malware or a malicious extension on the user's own device, someone watching the
unlocked screen, and a user who gives away their passphrase.

## Boundaries

1. Browser to `money.changle.ca`: the only origin that ever holds an unlocked vault.
2. `changle.ca` to `money.changle.ca`: same site to the browser, different origin. The only thing
   that crosses is a single-use handoff code.
3. Worker to the per-user Durable Object: the Worker picks the object from the verified session and
   from nothing else.
4. Worker to the accounts service: a service binding, never the public address.
5. Worker to the AI provider: only for users who opted in, only the fields in AI-3.
6. Repository and CI to production: every merge deploys.

## Threats and controls

| # | Threat (section 5.1) | How it would happen here | Controls | Proven by | What remains | Status |
|---|---|---|---|---|---|---|
| 1 | Account takeover through the mailbox or a stolen long-lived session | The attacker signs in to changle.ca as the user and asks for a handoff | Second step before any financial data: vault unlock (ARCH-6, VAULT-2). Short host-only session (ARCH-4). Session and device list with remote sign-out (ARCH-8). A session that has not unlocked can never read, and can erase only after a visible 7-day delay (VAULT-7) | T-3, T-5, T-25 | The attacker can see that a vault exists, read consent and security-event records, and start the 7-day erase, which waits while anyone is kept out (security assessment 1.11). Once the accounts service's notices reach MoneyLens (`MONEY`), deleting the changle.ca account would erase the vault at once: to settle before that binding is added (assessment, section 3). A weak passphrase can be guessed online, so unlock attempts are rate-limited and logged (SEC-17) | planned |
| 2 | Script injection elsewhere on changle.ca reaching MoneyLens | A script on the main site sends requests to MoneyLens with the user's cookie, or plants a cookie | Own origin with nothing else on it (ARCH-2). `__Host-` cookie, `HttpOnly`, `SameSite=Strict` (ARCH-4). Exact `Origin` check on every request (SEC-4). Strict content security policy, no inline or remote script (SEC-2). No cross-origin access granted. The handoff code is bound to a nonce that only the MoneyLens origin can set in this browser, so a code issued for someone else's account is refused (no sign-in to an attacker's account) | T-3, T-8, T-22 | A script on the main site can start a real handoff for the signed-in user. It gains nothing it can read or use: the session cookie is `HttpOnly` and every request needs the MoneyLens origin | planned |
| 3 | Cross-user access | A guessed or swapped identifier in a route, export or sync call; a shared cache | One Durable Object per user (ISO-1). The user is derived from the session only (ISO-2). Random 128-bit identifiers (ISO-3). No shared cache of API responses (`Cache-Control: no-store`). Per-user rules and aliases (ISO-5) | T-1, T-2, T-4, T-18 | A bug in the session check itself. This path needs a second reviewer on every change (SEC-9) | planned |
| 4 | Malicious or malformed statement files | A crafted PDF, a huge CSV, a file with the wrong extension | Parsing only in the browser, in a Worker thread (IMP-1, IMP-4). Size, page and time limits. Type checked by content. PDF.js 4.2.67 or later with `isEvalSupported: false`. Nothing is saved when a file is rejected (IMP-3) | T-10, T-11 | A new flaw in PDF.js. The content security policy limits what it could do, and PDF support ships after CSV and OFX | planned |
| 5 | Prompt injection through statement text | A merchant name that reads as instructions to the model | Text is passed as data. Output limited to the user's own category list by schema and validated. No tools (AI-6). AI is off by default (AI-1) | T-12, T-13 | A wrong category, which the user sees with its source and can correct in one tap (CLS-2) | planned |
| 6 | Compromised dependency or build chain | A malicious package version, a changed GitHub Action | Lockfile, audit that fails on high severity, Actions pinned by commit, as few dependencies as possible in crypto and parsing, update pull requests never merged automatically (SEC-7, SEC-9). Crypto uses the browser's WebCrypto only | CI | A malicious release that passes review. With the vault open, served code can read everything: see "What the vault does not protect against" | planned |
| 7 | Compromised operator account or a harmful agent merge | Stolen GitHub or Cloudflare login; an agent merges code that weakens a check | Phishing-resistant MFA on the four accounts (SEC-8). Required checks and a required review on MoneyLens paths (SEC-9). Secrets only in Cloudflare (SEC-6). No admin route returns financial records (SEC-13, ADM-2) | T-4, repository settings | Whoever controls the deployment can serve code that reads an unlocked vault. Stored data stays ciphertext | planned; SEC-8 and the repository rules need the operator |
| 8 | Exposure through logs, previews, screenshots, fixtures or AI tools | A transaction description in an error report; a real statement used as a fixture | No bodies or financial text in logs or error reports (OBS-1, AI-7). No third-party scripts (OBS-2). Synthetic fixtures only, made by a browser-only tool and checked by the operator (IMP-9, SEC-12). Separate staging data (SEC-11) | T-6, T-7, T-8 | A person pasting real data into a chat tool. This is a working rule, not something code can stop | planned |
| 9 | Abuse and cost exhaustion | Bulk sign-ups, large uploads, sync loops, AI calls, using up the site's shared daily allowance | Allowlist gate (SEC-10). Handoff rate limits and invitations before MoneyLens is reached (LIM-4). Per-user byte, write and AI quotas (LIM-2). AI budget cap that fails closed (AI-5). Batched sync (LIM-1). Alerts (SEC-16) | T-14, T-23 | The Free plan's limits are shared: another part of changle.ca can use them up and stop MoneyLens until the daily reset, and the reverse | planned |
| 10 | Data loss | A sync bug overwrites a chunk; the user loses passphrase and recovery code; the platform loses data | Versioned chunk writes, stale writes refused whole, record-by-record merge, a write whose answer was lost is recognized when it comes back, a device notices a server copy that went back (VAULT-4, assessment 1.6). Server copy is the durable one. Platform recovery history, 30 days (BAK-1). Export at any time (BAK-2). Plain warning at setup (VAULT-5) | T-6, T-9, T-14, T-16, T-17, T-24 | A lost passphrase with a lost recovery code cannot be recovered by anyone. After a restore, a device that was ahead stops syncing until its owner takes the server's copy; putting a device's copy back is not built. Until an off-platform snapshot exists (BAK-5), the only backup is in the same Cloudflare account | planned |

## What the vault does not protect against

The allowed wording is in VAULT-6. These limits are the reason for it.

- **The code the site serves.** The browser runs whatever `money.changle.ca` sends. Someone who can
  change that code (threats 6 and 7) can read a vault the next time its owner unlocks it. The vault
  protects stored data against a breach of storage and against a curious administrator. It does not
  make the operator unable to attack a user.
- **Guessing a weak passphrase offline** after the stored wrapped keys leak. The defence is a
  minimum passphrase strength and a slow key derivation (VAULT-7), and a passkey where the browser
  supports one.
- **Rollback and deletion.** The server can return an older version of a chunk or drop one. A
  device that has synced before notices and stops; a device that has never synced cannot, and a
  server that only withholds newer versions is noticed by nobody (assessment 1.6 and section 2).
- **Metadata.** The server sees how many chunks a user has, their sizes, and when they change.
- **AI text in transit.** With AI on, description text passes through the proxy and the provider
  (AI-3, AI-7).
- **The user's own device.**

## Still to decide or confirm

- Key-derivation choice and parameters, recorded in the security assessment when the crypto is
  written (VAULT-2, VAULT-7).
- How unlock attempts are limited when the check happens in the browser: the server hands out the
  wrapped key, so the limit has to be on fetching it.
- Whether an account that fails eligibility keeps any record at all (Appendix C, question 5).
- Whether an object emptied with `deleteAll()` can be restored inside the 30-day recovery window (BAK-3); rows deleted otherwise can be (security assessment 1.12).
- ~~Who the second reviewer is for security-sensitive changes, and where the review is recorded
  (SEC-9).~~ Settled: another model reviews each such change before it is merged (from the
  import page on, the owner's word of 28 November 2026: Claude Sonnet 5.5 or Claude Fable 5.2,
  whichever can; a separate agent of the author's model before), recorded in
  `docs/moneylens/reviews/`. A person's independent review
  comes before anyone but the owner is let in (SEC-15).

## C58: optional research boundary (13 December 2026)

New assets: plaintext month/currency category net expenses and seven optional demographic choices in a separate Registry table; optional consent/deletion link in own VaultDO; digest generations in encrypted vault; private aggregate releases and opaque replay guards. New flow: separately opted-in device totals → authenticated VaultDO → separate research rows → owner-suppressed averages/CSV; possible buyers receive averages only, after counsel review. The operator can correlate the deletion link with rows and D1′ can decrypt vaults: neither separation nor twenty contributors guarantees anonymity.

Threats include consent bypass/default-on, arbitrary category/merchant fields, guessing another contributor id, unauthorized owner reads, re-identification by rare demographic intersections, subtraction across groupings/categories/periods, repeated reports isolating one edit/withdrawal, and a delayed write resurrecting deleted contributions. Controls: current material legal agreement plus separate exact-hash optional record and confirmation; fixed server allowlists and bounded body; account-local active contributor match; existing gate/session/Origin checks and owner recheck after RPC; full seven-dimensional ≥20-person cells and twelve-month common cohorts; whole-currency suppression if any cell is small/incomplete; no totals or all-others rows; twenty changed contributors before republishing; CSV only of the safe response; revocation tombstones and monotone profile revisions; deletion before forgetting the link, shared by notice/sweep. Counts never delay saves, vault alarms or account deletion. Residual threats: auxiliary knowledge/collusion, outliers, incomplete imported history, inconsistent restores and previously exported reports. See assessment 1.29, PIA C58 update, and the PR's synthetic checks. Counsel before sale, Claude SEC-9 before merge.

## C59: release disclosure control (13 December 2026)

The report controls in C58 above are superseded by assessment 0.46 / 1.30. Freeze all 29 groupings and both periods in one monthly release from UTC day 8, serving the prior release before then. Immutable saved noise prevents repeated queries averaging it away; mutations and deletion do not change this month’s release. Complete per-period/currency cohorts prevent stale contributors blocking others. Minimum twenty per selected group, nonnegative nearest-rank 95th-percentile clipping, independent crypto Laplace noise at cap/(n5 × ε=1), whole-dollar rounding, 95% noise margins and counts rounded down to five replace full-cell/whole-currency suppression and change batching. No caps, exact counts, ids, person/month figures or suppressed placeholders are emitted. Drop old dirty/cell-release tables; keep revisions/revocations.

Residual risks: not formal differential privacy across many figures/releases; overlapping estimates and annual averaging reduce noise (about √12 for twelve independent isolated estimates), threshold/rounded-count population disclosure, inferable aggregate caps, clipping/self-selection bias, and platform rollback allowing another sampled release. A deleted person remains in the already released aggregate until the next release; raw rows and durable deletion retries remain C58’s, and exports cannot be recalled. Few/no groups in small populations. Current owner/session/post-RPC authorization remains; only the authenticated owner can query, and CSV is built solely from the shown response. Counsel and Claude SEC-9 review remain required.

## The inbox (IMP-10, 20 December 2026)

Statements sent by email or from the iPhone share sheet are sealed on arrival to a key only the vault holds
(security assessment 1.33). New: a way in without a session, keyed by a 160-bit secret; files in transit through the
person's email provider and Cloudflare's email service; files held by the server, sealed, for up to 30 days.

| Threat | How it would happen here | Controls | Proven by | What remains |
|---|---|---|---|---|
| The secret leaks (a shared screenshot, a forwarded Shortcut) | Someone sends files to the inbox | Add-only: no read or delete without the open vault; 30 waiting, 20 a day; each shown with its sender before import; a new address stops the old secret | tests/inbox.test.ts (limits), platform test (new secret, off) | Nuisance files until the person notices |
| A harmful file (since 30 December 2026 also Excel, CSV, OFX and zips) | Sent to the inbox, opened by the import | Same readers as a chosen file: worker, time and size limits, text treated as untrusted (IMP-4, IMP-5, assessment 1.36); preview before saving; the server looks at the first bytes only and unpacks nothing | Existing import tests | As for a chosen file |
| Reading mail in transit | The provider or Cloudflare's email service | Disclosed (privacy notice 5); the Shortcut avoids email; sealed at once in the Worker; nothing of the message logged | Privacy notice, assessment 1.33 | Their own records of the message |
| Reading what waits on the server | A copy of the stored data | Sealed with ECDH P-256 + HKDF + AES-256-GCM to a key whose private half only the vault holds; the drop id bound as additional data | tests/inbox.test.ts, platform test (no plaintext in storage) | Under A′ the operator could open the vault, and so the inbox key, as every record |
| Taking an address over | Someone who learns an address or its hash registers it as their own inbox | The registry takes a hash for one account only, never one given up; the object keeps a key only after that (the review of #1794, finding 1) | tests/inbox.test.ts, platform test (409) | None found |
| A stale or forged mapping | The registry's hash → account index | The account's object checks its own key and hash before and after sealing | tests/inbox.test.ts | None found |

## An iPhone's notices of payments (IMP-11, 1 January 2027)

A notice of a payment, passed on by the person's own Shortcut, becomes a line without being looked at first (security
assessment 1.39). New: a second way in without a session; text written by banks, payment apps and, where an app is also a
chat, by anyone; the time of each payment, known to the server until a device has written it down.

| Threat | How it would happen here | Controls | Proven by | What remains |
|---|---|---|---|---|
| False payments written into a book | The value in the Shortcut leaks | A second secret, in no email address; write-only: nothing can be read with it; 200 a day; each line says it is the phone's, can be taken out, and goes when the statement of its days does not have it; off, or on again with another secret, at once | tests/inbox.test.ts, platform test (every wrong pair of secrets refused) | Wrong lines until the person or the statement takes them out |
| The same by words alone | A text or a chat made to read like a payment, from an app the person chose | The steps name the condition for an app that is also a chat; what reads as somebody writing of themselves is no payment | tests/notice.test.ts | A well-made imitation of a bank's notice |
| Private messages on the server | A chat app chosen without the condition | Read once in memory by program; not kept, not logged; only the time of the last one stays; said in the steps and in privacy notice 6 | tests/inbox.test.ts (`noticeOf`), platform test (nothing kept) | They do pass through |
| Reading what waits | A copy of the stored data | Sealed as the inbox's files are, the notice's id bound as additional data | platform test (no plaintext in storage) | The times of waiting notices; under A′, as every record |
| Counting a payment twice | The wallet and the bank both tell of it; the statement has it too | Notices of one payment are one line; a line has its notice's own id, so two devices write the same one; the statement's line takes its place | tests/heard.test.ts | Two payments of one amount at two shops within three minutes, one told of by each app, would be one line until the statement comes |
| The reader kept busy | A hostile text | 4 KB, 600 characters a part; 841 hostile texts, the slowest some ten milliseconds | tests/notice.test.ts | None found |

