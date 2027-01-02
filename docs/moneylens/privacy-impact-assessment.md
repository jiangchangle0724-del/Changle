# MoneyLens Privacy Impact Assessment and Security Risk Assessment

Draft for counsel and Phase 3 review, 2 December 2026. Not legal advice and not a statement of compliance. Facts come from [`docs/moneylens.md`](../moneylens.md), [`data-inventory.md`](data-inventory.md), [`threat-model.md`](threat-model.md), [`security-assessment.md`](security-assessment.md), [`accounts-requests.md`](accounts-requests.md), [`docs/legal/vendors.md`](../legal/vendors.md), and the draft notices in `tools/moneylens/legal/`. Where the repository does not state a fact, this document marks it **to confirm**.

## 1. Scope and what MoneyLens is

This assessment satisfies requirement `PRIV-11` in [`docs/moneylens.md`](../moneylens.md) before Phase 3 (inviting up to 25 residents of British Columbia aged 19 or older). It covers the design under the operator decisions in force: encrypted vault (`D1-A`), dedicated origin `money.changle.ca` (`D2-A`), BC invitation beta (`D4`), external AI off by default and absent from the first release (`D5`), and Cloudflare Free plan (`D6`). Operator and privacy officer are Steve Jiang, jiangchangle0724@gmail.com (Steve agreed 2026-12-13); incorporation and insurance remain future decisions.

MoneyLens (心里有数) is a personal finance organizer at `money.changle.ca`, with a public intro page and synthetic-data demo at `changle.ca/tools/finance`. Users import bank and credit-card statements (CSV, OFX/QFX, or text-based PDF) that they download themselves. The browser parses, reconciles, and classifies transactions, encrypts the records with a vault key kept on the user's devices, and stores ciphertext in a per-user Durable Object on Cloudflare. MoneyLens does not connect to banks, collect banking credentials, move money, or give investment advice.

## 2. Personal information

| Kind of information | Where it lives | Encrypted at rest | Who can read it | How long it is kept |
|---|---|---|---|---|
| `changle.ca` account (account ID, email, display name, avatar; phone, city, gender, bio if given) | Accounts service (`site/worker`, `Hub` DO) | Platform AES-256 (Cloudflare keys) | Operator. MoneyLens receives account ID and `master` flag only | Until `changle.ca` account deletion (7-day wait for MoneyLens users) |
| Eligibility attestations (BC, 19+) and consent records (item, version, hash, UTC time, choice, language, app version) | User's `VaultDO` (`consents` table) | Platform AES-256 (unencrypted inside DO) | Operator | Until account deletion today; post-deletion retention **to confirm with counsel** (`1.22`) |
| Wrapped vault keys, proof parameters (salt, iteration count), proof hashes, wrong-proof timestamps, unlocked/opened flags | User's `VaultDO` | Platform AES-256; wrapped keys are ciphertext | Operator sees bytes only; useless without user's secret | Until vault erasure; wrong tries 24 h; opened flags when session ends |
| Financial records (transactions, accounts last 4 digits, balances, categories, rules, aliases, budgets, goals, notes, import history) | User's `VaultDO` and browser IndexedDB cache | AES-256-GCM under user's 256-bit vault key | User only. Operator and Cloudflare hold ciphertext | Until user erases vault, account is deleted, or 24-month inactivity (`BAK-4`, **to confirm**); up to 30 days in recovery history (`BAK-3`) |
| Other people's names in statements (payees, e-Transfer senders/recipients) | Inside financial records above | AES-256-GCM under user's vault key | User only. Never sent to AI (`PRIV-8`) | Same as financial records |
| Vault metadata (chunk IDs, sizes, versions, timestamps, daily write count, pending erase row) | User's `VaultDO` | Platform AES-256 (unencrypted inside DO) | Operator; pending erase shown to user's sessions | With vault; daily write count until next vault; erase row until done or cancelled |
| Sessions and devices (SHA-256 of session token, session ID, created/last-seen times, fixed-word device label) | User's `VaultDO`; `__Host-ml` cookie in browser | Platform AES-256 (token itself is not stored) | Operator; user sees active list | Ends after 30 min idle or 12 h max, then deleted (`1.7`) |
| Security events (sign-ins, handoffs, failed unlocks, device/passkey changes, exports, erasures, consents, email changes; no contents) | User's `VaultDO` | Platform AES-256 (unencrypted inside DO) | Operator; user sees own events | 12 months (`SEC-17`), capped at 500 per kind (2,928 for openings) |
| Beta allowlist and invitations (allowed account IDs, invite codes, who used them) | MoneyLens gate configuration / gate object | Platform AES-256 (unencrypted) | Operator | Until open registration, then deleted |
| Raw statement files (CSV, OFX/QFX, PDF) | Browser memory during import only | In-memory only; never uploaded (`IMP-7`) | User only | Discarded when import ends |
| App language choice (`moneylens.lang`) | Browser `localStorage` | Unencrypted on device; never sent to server | Anyone using that browser | Until browser site data is cleared |
| Public exchange rates (`moneylens.rates`), for accounts in more than one currency; no figure of the person's | Browser `localStorage` | Unencrypted on device; asked of our server with a year and nothing else | Anyone using that browser | Until browser site data is cleared |
| AI requests (opt-in only; cleaned description, debit/credit, category names) | Not active in first release (`D5` off) | TLS in transit; not stored by MoneyLens | Proxy (no body logs) and chosen provider if enabled | Provider's stated retention (re-checked at build time) |
| Usage counters (users, imports, record counts, errors, AI calls/cost) | MoneyLens metrics | Platform AES-256 (aggregate only) | Operator | 13 months |
| Network logs (IP address, URL, timestamp) | Cloudflare | Platform storage (`invocation_logs` off in `wrangler.jsonc`) | Cloudflare; operator (limited) | Cloudflare Free plan log retention **to confirm** |
| Zone browser reports (Page Shield script/connect URLs; network error report URLs) | Cloudflare (`changle.ca` zone settings) | Platform storage (URLs only, no body/cookie/fragment) | Cloudflare | **To decide before Phase 3**: disable for `money.changle.ca` or name in Privacy Notice (`1.8`) |
| Support and privacy email | Operator's mailbox | Provider storage | Operator | 24 months |

Not collected: online-banking credentials, full account or card numbers, statement holder name or address (dropped at extraction, `IMP-6`), location, contacts, or advertising IDs.

## 3. Flows

1. **Statement file to device:** The user selects a CSV, OFX/QFX, or PDF file in the browser. A Web Worker parses it locally (PDF.js with `isEvalSupported: false`, size/page/time limits). Account numbers are cut to the last four digits and holder names and addresses are dropped. After preview and cent-level reconciliation, the file is discarded from memory (`1.12`).
2. **Device to encrypted vault:** The browser encrypts records with AES-256-GCM under a non-extractable 256-bit vault key, packs them into chunks, caches ciphertext in IndexedDB, and pushes chunks via `POST` (requiring exact `Origin`, `Sec-Fetch-Site: same-origin`, and `__Host-ml` cookie) to the user's `VaultDO` (`1.6`, `1.8`).
3. **Export:** The browser decrypts the open vault locally to generate a CSV of transactions (with formula-injection prefixing) and a JSON of settings. Nothing is uploaded except a `vault/exported` event noting which file type was exported (`1.15`).
4. **Erasing a vault:** An unlocked session erases the vault at once after typing a confirmation word. A locked session requests a 7-day delayed erase shown on every signed-in device, paused if anyone is kept out (`accountHeld` or local lockouts), and cancelled by unlocking. Erasing deletes chunks, the vault row, wrappers, wrong-try counts, and browser cache, while keeping sessions, events, and consent records (`1.11`).
5. **Accounts service — sign-in handoff:** From `changle.ca/tools/finance`, the user visits `money.changle.ca/enter`, which sets a 5-minute `__Host-ml-n` nonce cookie. The main site calls `POST /api/handoff` to issue a 60-second, single-use code bound to `moneylens` and that nonce, then redirects to `money.changle.ca/#h=<code>`. MoneyLens trades the code server-side via the `ACCOUNTS.redeem` service binding, checks the nonce and allowlist gate, and sets `__Host-ml` (`1.8`).
6. **Accounts service — deletion and lockouts:** Deleting a `changle.ca` account that has used MoneyLens waits 7 days on the main site (shown on signed-in phones and emailed with a cancel link), then calls `MONEY.accountGone(id)` with retries; `VaultDO` runs `deleteAll()` and `Registry` drops the account. Email changes call `MONEY.accountChanged(id)` to end all MoneyLens sessions. Main-site lockouts call `MONEY.accountHeld(id, until)` to push back a pending 7-day vault erase (`accounts-requests.md`, `1.8`, `1.11`).
7. **Accounts service — weekly sweep:** A weekly `Registry` alarm queries `ACCOUNTS.exists(ids)` in batches of 100. Accounts reported missing are noted and erased only if still missing at least 6 days later (4 weeks if all accounts appear missing, to guard against faults) (`1.8`).
8. **Accounts service — erase letters:** When a 7-day vault erase is requested or completed, `VaultDO` calls `ACCOUNTS.mailErase` (retrying hourly). The accounts service emails the current address and any address changed within 30 days in Chinese and English, with no cancel link (`1.11`).
9. **Processor:** Cloudflare is the only infrastructure processor for MoneyLens today (hosting Workers, `VaultDO`, `Registry`, and network routing). Resend sends emails only through the accounts service for sign-in codes, deletion waits, and erase letters. GitHub hosts source code and synthetic fixtures only. No AI provider is active (`data-inventory.md`, `vendors.md`).

## 4. Authority and consent under PIPA

Under British Columbia's Personal Information Protection Act (PIPA, ss. 6–11) and the joint OPC/OIPC BC/OIPC AB *Guidelines for obtaining meaningful consent*, sensitive financial information requires express, informed consent after stating the four key elements up front (what is collected, who gets it, why, and risk of harm), without bundling unnecessary consents.

At onboarding, before a vault is created (`1.22`, `CON-1`, `CON-5`, `CON-6`), the user must separately tick five unticked boxes:

1. MoneyLens Terms.
2. MoneyLens Privacy Notice and the processing it describes.
3. Financial and AI Disclaimer.
4. Authorization to import accounts (confirming the accounts are their own or authorized, noting joint accounts include another holder's information).
5. Eligibility attestation (living in British Columbia and aged 19 or older).

C58 adds a separate optional spending-statistics consent (CON-2, CON-7), initially off, with its own full text and confirmation. It is never bundled with mandatory agreement. Each consent is recorded in `consents` with account ID, item, version, SHA-256 text hash, UTC timestamp, choice, language, and app version (`CON-4`).

**Reasonable purposes (PIPA s. 11):** Each collection is limited to what a reasonable person would consider appropriate to run a secure personal finance organizer:
- *Account ID and allowlist:* needed to isolate per-user vaults and enforce the 25-user beta gate (`D4`).
- *Encrypted vault and wrapped keys:* needed to sync the user's own records across devices with a server-held wrapped key (D1′); the operator can decrypt but has no vault-browsing tool.
- *Sessions, device labels, and security events:* needed to authenticate requests, let users spot unauthorized access, and enforce rate limits.
- *Eligibility and consent records:* needed to verify legal age/province eligibility and prove informed consent.
- *Local-only statement parsing:* avoids uploading raw bank statements or full account numbers to any server.

## 5. Use, disclosure, AI, analytics, and logs

- **Use:** Information operates MoneyLens and protects accounts. C56 usage/feedback and C57 optional survey improve the app; C58 separately opted-in spending totals also support selling group averages over at least twenty people to companies/researchers after counsel reviews. There are no ads or model training (PRIV-13).
- **Disclosure:** C58 permits sale of suppressed group averages only after separate consent and counsel review, never individual contributions. Other processing uses Cloudflare as infrastructure processor (whose servers may be in the United States or other countries, reachable by local authorities, `PRIV-14`) and Resend via the accounts service for erase/deletion emails. Under `PRIV-10`, government or court requests require valid legal process, disclosure is limited to the minimum required, the user is notified unless prohibited by law, and D1′ means the operator can decrypt vault contents; the optional statistics are plaintext.
- **External AI (`D5`):** Off by default and not built in the first release (`privacy.en.md`). If added later, it requires a separate, withdrawable opt-in (`AI-1`), sends only cleaned transaction descriptions, debit/credit flags, and category names (`AI-3`) through a server proxy with no body logging (`AI-7`) to one named provider with no-training terms (`AI-4`), and never sends whole statements, account numbers, balances, names, addresses, or e-Transfer counterparties (`PRIV-8`).
- **Analytics:** No third-party analytics, tag managers, session replay, or external fonts run on `money.changle.ca` (`OBS-2`). Cloudflare Web Analytics is active on `changle.ca`, but MoneyLens responses set `Cache-Control: no-store, no-transform` and a strict CSP so the beacon is not injected or run (`1.8`, `vendors.md`).
- **Logs:** `invocation_logs` are disabled in `tools/moneylens/wrangler.jsonc`. Worker logs record error kinds only, with no request/response bodies, tokens, transaction text, or amounts (`OBS-1`). Cloudflare zone-level Page Shield and network error reports currently collect script/request URLs (no contents or cookies); whether to turn them off for `money.changle.ca` is open before Phase 3 (`1.8`).

## 6. Retention and deletion

- **Erasing a vault (`1.11`):** Immediate when unlocked (`vault/erase`); 7-day wait when locked (`vault/erase-later`), paused by lockouts and cancellable by unlocking. Deletes chunks, vault row, wrappers, wrong tries, opened flags, and browser cache; keeps sessions, security events, daily write counts, and consent records.
- **Deleting the `changle.ca` account (`ARCH-10`, `accounts-requests.md`):** Waits 7 days on the main site for MoneyLens users, then triggers `MONEY.accountGone(id)` with retries. Empties `VaultDO` via `deleteAll()` and removes the account from `Registry`. *Open:* `consents` are currently deleted with `deleteAll()`; counsel must advise how long to retain consent records after account deletion (`1.22`, §3).
- **Weekly sweep (`1.8`):** `Registry` checks `ACCOUNTS.exists` weekly and erases orphaned vaults after they remain missing for at least 6 days (4 weeks if all accounts appear missing).
- **Closing MoneyLens (`ADM-5`, `1.23`):** Setting `CLOSING` gives at least 60 days' notice on all signed-in screens, keeps export working, blocks new vaults, and erases all data 25 accounts at a waking once the notice period ends (never while `GATE=closed`).
- **Recovery history (`BAK-1`, `BAK-3`, `1.12`):** Cloudflare SQLite Durable Objects keep point-in-time recovery for up to 30 days, so deleted data (including wrapped keys and verifiers) may stay restorable for up to 30 days. **To confirm:** whether `deleteAll()` objects can be restored inside that 30-day window (`data-inventory.md`).
- **Other schedules:** Security events are kept 12 months (`SEC-17`); aggregate usage counters 13 months; support/privacy emails 24 months; inactive accounts 24 months after two notices (`BAK-4`, period **to confirm with counsel**); Cloudflare Free plan network log retention **to confirm**.

## 7. Safeguards

Technical and procedural safeguards are documented and tested in [`security-assessment.md`](security-assessment.md):

- **Device-side encryption:** AES-256-GCM with a non-extractable 256-bit vault key, AES key wrap (RFC 3394), PBKDF2-HMAC-SHA-256 (600,000 iterations) with Unicode passphrase normalization and strength floor, and HKDF-SHA-256 for 160-bit recovery codes and WebAuthn PRF passkeys (`1.1`–`1.4`, `1.20`–`1.21`).
- **Per-account isolation:** One `VaultDO` SQLite database per user, user ID derived only from the verified session, 128-bit random IDs, dedicated origin `money.changle.ca`, strict CSP (`default-src 'self'`, no inline scripts, no `eval`), exact `Origin` and `Sec-Fetch-Site` checks, and `Cache-Control: no-store, no-transform` (`1.6`–`1.8`, `1.10`).
- **Sessions:** `__Host-ml` cookie (`Secure`, `HttpOnly`, `SameSite=Strict`), 256-bit token stored as SHA-256, 30-minute idle and 12-hour absolute limits, max 8 sessions, and remote sign-out (`1.7`, `1.10`).
- **Gate and rate limits:** `GATE` (`closed` / `owner` / `list`) and `ALLOWED_ACCOUNTS` enforced before reaching any `VaultDO`; Cloudflare rate limiters (300/min wrong tokens, 20/min handoff trades per IPv4 or `/64` IPv6); 12 sign-ins/hour; 10 wrong proofs/hour and 30/day; default 10 MB vault and 300 chunk writes/day quotas (`1.6`, `1.8`, `1.9`).
- **Reviews (`SEC-9`):** Multi-round non-author AI reviews completed across vault crypto (`#653`, `reviews/vault-second-opinion.md`), sync (`1.6`), door (`reviews/door.md`), devices (`reviews/devices.md`), erasing (`reviews/erase-mail-sonnet.md`), privacy/export (`reviews/privacy-claude.md`, `reviews/export-events-sonnet.md`), weekly sweep (`reviews/weekly-sweep-sonnet.md`), consent (`reviews/consent-sonnet.md`), and closing (`reviews/closing-sonnet.md`). The independent review before Phase 3 (`SEC-15`) is by a model that did not write the code (Gemini, `reviews/sec15-independent-gemini.md`); a review by a person or firm not involved comes before Phase 4.

## 8. Individual rights

- **Access:** Users can view stored counts, active sessions/devices, consent history, and 12 months of security events in the app. Requests for server-held personal information sent to `privacy@changle.ca` (once set up under `D3`) are answered within 30 business days after verifying account control (`PRIV-7`, PIPA s. 29). The operator can decrypt under D1′, and can read contributed totals in storage; separation is not absolute anonymity.
- **Correction:** Users edit, split, and reclassify transactions, rules, aliases, budgets, and goals directly in the app. Non-vault records may be corrected via `privacy@changle.ca`.
- **Export:** Users can export transactions (CSV) and settings (JSON) locally in the browser at any time (`BAK-2`, `1.15`).
- **Erasing:** Users can delete individual imports (`1.15`), erase their vault immediately or after 7 days (`1.11`), or delete their `changle.ca` account (`ARCH-10`).
- **Complaints:** Users may contact the named privacy officer at `privacy@changle.ca` (`D3`) or complain to the Office of the Information and Privacy Commissioner for British Columbia (OIPC BC).

## 9. Breach

Breach response follows OIPC BC's four-step guidance (contain, evaluate risk, notify, prevent) and PIPEDA's *Breach of Security Safeguards Regulations* (`PRIV-9`). Detailed steps are in [`breach-runbook.md`](breach-runbook.md); a table-top walk-through is in [`breach-tabletop-2026-12.md`](breach-tabletop-2026-12.md).

- **Containment:** The operator (or named second trusted person) can shut the service at once by setting `GATE=closed`, which blocks all API and page requests and clears session cookies without erasing data (`1.23`).
- **Risk evaluation:** Assess sensitivity of the exposed data, probability of misuse, and whether the data was encrypted (`D1-A`). Compromised vault ciphertext without keys carries lower risk than exposed unencrypted metadata, consent records, security events, or compromised served code.
- **Notification and reporting:** If there is a **real risk of significant harm** (RROSH) under PIPEDA, notify affected users and report to the federal Privacy Commissioner as soon as feasible, and voluntarily notify OIPC BC where harm is likely.
- **Record-keeping:** Keep a written record of **every** breach of security safeguards for at least **24 months** (2 years), regardless of whether it meets the RROSH threshold.

## 10. Privacy risks

| Risk | Likelihood | Impact | What is done about it | What is left |
|---|---|---|---|---|
| 1. Mailbox takeover or stolen 5-year `changle.ca` session | Medium | High | Vault unlock second step; short `__Host-ml` session; remote sign-out; 7-day delay on locked erase and account deletion; email alerts to current and 30-day-prior addresses | Attacker can see vault exists, read consents/events, and trigger lockouts (`1.9`, `1.11`) |
| 2. Malicious code served from `money.changle.ca` (compromised build or operator account) | Low | High | `SEC-9` non-author reviews, pinned Actions, lockfile, `npm audit`, no auto-merge of dependency PRs | Served JS runs in browser and can read an unlocked vault (`threat-model.md`, `2`) |
| 3. Offline passphrase guessing against leaked wrapped keys | Low | High | 600,000-round PBKDF2-HMAC-SHA-256, passphrase strength floor, passkey option, proof required before server hands out wrapper | GPU cracking remains possible if a weak passphrase passes the floor (`1.2`, `1.4`) |
| 4. Cross-site script on `changle.ca` reaching MoneyLens | Medium | High | Dedicated origin `money.changle.ca`; `__Host-` `SameSite=Strict` cookie; exact `Origin` and `Sec-Fetch-Site` checks; strict CSP; nonce-bound handoff | Main-site script can start a handoff flow, but cannot read the cookie or call APIs (`1.8`) |
| 5. Cross-user data access via session or routing bug | Low | High | Per-user `VaultDO` SQLite DB; user ID from session only; 128-bit random IDs; `Cache-Control: no-store`; two-user isolation tests (`T-1`, `T-2`) | Session-check bugs remain critical; mitigated by `SEC-9` second-reviewer rule |
| 6. Financial text leaked in logs, error reports, or AI tools | Medium | High | Local-only parsing; `invocation_logs` off; error kind logged only; `OBS-1` marker tests (`T-7`); synthetic fixtures only (`SEC-12`) | Human error pasting real data into an AI chat tool (`threat-model.md` #8) |
| 7. Cloudflare zone reports (Page Shield / analytics beacon) leaking URLs | Medium | Low | `no-transform` and strict CSP block analytics beacon execution; Page Shield sends URLs only, no bodies/cookies | Zone-level Page Shield still triggers browser reports; decide on/off before Phase 3 (`1.8`) |
| 8. Cross-border storage and foreign authority access | High | Medium | Financial data stored as AES-256-GCM ciphertext (`D1-A`); `PRIV-14` discloses US/foreign processing | Unencrypted metadata, consents, and events are stored outside Canada (`data-inventory.md`) |
| 9. Deleted data persisting in 30-day recovery history | High | Medium | Disclosed in Privacy Notice (`privacy.en.md`); data inside vault remains encrypted | Confirm `deleteAll()` behaviour with Cloudflare (`BAK-3`); wrapped keys remain guessable for 30 days (`1.11`) |
| 10. Consent records deleted on account deletion | High | Medium | `consents` table tracks versioned hashes (`1.22`); vault erasure leaves `consents` intact | `accountGone` runs `deleteAll()`, removing `consents`; counsel to advise retention period (`3`) |
| 11. Other people's personal information in statements (joint accounts, payees) | High | Medium | Kept inside user's encrypted vault; never sent to AI (`PRIV-8`); user attests authorization (`CON-6`) | No technical check on whether imported statement belongs to user (`1.22`) |
| 12. Unverified age/province self-attestation or metadata leakage | Medium | Low | Unticked BC/19+ gate (`CON-5`); beta allowlist (`D4`); chunk sizes not padded | Self-attestation relies on user honesty; server sees chunk counts, sizes, and change times (`2`) |

## 11. Security risk assessment

Status of the top threats from [`threat-model.md`](threat-model.md):

| # | Threat | Status | Evidence in repository |
|---|---|---|---|
| 1 | Account takeover via mailbox or 5-year session | **partly** | Done: vault unlock (`1.9`), short `__Host-ml` session (`1.7`), 7-day erase & account-deletion waits + `accountHeld` + `mailErase` (`1.11`, `accounts-requests.md`). Open: per-device wrong-proof count (`3`); main-site "sign out other devices" notice (`3`) |
| 2 | Script injection on `changle.ca` reaching MoneyLens | **done** | Dedicated origin `money.changle.ca`, `__Host-ml`, `Origin`/`Sec-Fetch-Site` checks, strict CSP, nonce-bound handoff (`1.7`, `1.8`, `1.10`) |
| 3 | Cross-user access | **done** | Per-user `VaultDO`, session-derived ID, 128-bit IDs, `no-store`, `T-1`/`T-2` isolation tests (`1.6`, `1.8`) |
| 4 | Malicious or malformed statement files | **done** | Browser-only Web Worker parsing, PDF.js `isEvalSupported: false`, size/page/time limits, text-only rendering (`1.12`) |
| 5 | Prompt injection through statement text | **done** (N/A in v1) | External AI (`D5`) is off and not built in the first release (`privacy.en.md`); schema/no-tools rules specified in `AI-6` |
| 6 | Compromised dependency or build chain | **partly** | Done: WebCrypto only (no crypto deps), lockfile, `npm audit`, pinned Actions (`1.1`, `1.12`). Open: verify branch-protection/required-review enforcement in GitHub (`SEC-9`) |
| 7 | Compromised operator account or harmful agent merge | **partly** | Done: `SEC-9` AI reviews in `docs/moneylens/reviews/`, no admin route returns financial data (`1.8`). Open: operator `SEC-8` MFA, GitHub branch rules, `SEC-15` human review, second trusted person (`1.23`) |
| 8 | Exposure via logs, previews, screenshots, fixtures, or AI | **done** | `invocation_logs` off, `OBS-1` error-kind logging, synthetic fixtures, `T-6`/`T-7` marker tests (`1.8`, `1.12`) |
| 9 | Abuse and cost exhaustion | **partly** | Done: `GATE`, Cloudflare `ratelimits`, 10 MB / 300 writes quotas (`1.8`, `1.6`). Open: Cloudflare dashboard WAF rules (`1.8`); cap on non-chunk DB writes (`3`); Free-plan largest-push CPU timing (`1.8`) |
| 10 | Data loss (sync bugs, lost keys, platform failure) | **partly** | Done: versioned chunks, record-level merge, export, 30-day DO recovery (`1.6`, `1.15`, `1.12`). Open: Phase 2 restore drill (`T-17`); pushing local copy after server rollback (`3`); off-platform snapshot (`BAK-5`, Phase 4) |

## 12. Open before Phase 3

Operator-only items required before inviting up to 25 BC residents:

- [x] **Name operator & privacy officer:** Steve Jiang, jiangchangle0724@gmail.com (2026-12-13); incorporation and cyber-liability insurance remain open (`docs/moneylens.md` D3, Appendix C Q2).
- [x] **Publish privacy contact:** Steve Jiang, jiangchangle0724@gmail.com, is named in the notices (2026-12-13). The separate security contact remains to confirm (`PRIV-1`).
- [ ] **Future BC lawyer's review:** Steve deferred counsel on 2026-12-13 and chose the disclosed Claude AI legal review for now (`legal-review-2026-12.md`, C60 below). Future counsel can review the documents, consent flow and Appendix C (including retention, inactivity and mandatory-agreement access) when engaged.
- [ ] **Name second trusted person (`ADM-5`):** Designate a second trusted person who can close or shut down MoneyLens if the operator cannot, and grant them the required access (`1.23`).
- [ ] **Independent security review (`SEC-15`):** for Phase 3, a review of sign-in, isolation, crypto, parsing and the security policy by a model that did not write the code (Gemini, `reviews/sec15-independent-gemini.md`), with its findings closed; a person or firm before Phase 4 (`§9`).
- [x] **Breach runbook (`PRIV-9`):** written, `breach-runbook.md`, and walked through on paper with a made-up case, `breach-tabletop-2026-12.md`.
- [ ] **Run the table-top with people (`PRIV-9`):** the operator and the second person go through `breach-tabletop-2026-12.md` once and sign it.
- [ ] **Complete Phase 2 drills:** Verify 3 consecutive months of operator statements reconcile to the cent, pass the synthetic restore drill (`T-17`) and deletion drill, measure largest-push CPU time on Free plan, and review shared email budget (`LIM-3`, `1.8`, `§9`).
- [ ] **Confirm Cloudflare & zone settings:** Confirm Cloudflare Free-plan log retention and `deleteAll()` recovery-history behaviour (`BAK-3`), decide whether to disable Page Shield / analytics beacon for `money.changle.ca` (`1.8`), and add Cloudflare dashboard rate-limit rules (`1.8`).
- [ ] **Harden operator accounts & repo rules:** Verify phishing-resistant MFA on GitHub, Cloudflare, Resend, and mailbox (`SEC-8`), and confirm GitHub required status checks and required-review rules on MoneyLens paths (`SEC-9`).
- [ ] **Name & disclosure housekeeping:** Check "MoneyLens" in Canadian trademarks database and app stores (`UX-8`), and publish `/.well-known/security.txt` and vulnerability disclosure policy (`SEC-14`).

## 13. Sign-off

- **Operator name:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_
- **Date:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

## C58 update: new purpose, recipient and residual risks (13 December 2026)

This amendment supersedes historical claims of browser-only key access and no optional consents. Security assessment 1.29 and the C58 inventory rows describe the implementation. Privacy version 4 and Terms version 3 require existing users to agree again, but research remains a separate optional choice. Counsel has not reviewed these changed purposes or any sale; this assessment records engineering behavior, not a legal conclusion.

Usage is anonymous daily feature/source counts (13 months); feedback is deliberately submitted text/contact/language/version (24 months), both apart from accounts. Survey answers/day are account-local until edited/deleted/account deletion, with marginal owner totals only from five answers and no personal response sheet. C58 research records ended-month expense category totals net of refunds, per currency, and seven answered demographic options only; no transactions, income, merchants, account ids, notes or balances. The operator sees plaintext contributions; buyers receive only ≥20-person group averages. There is a random deletion link in the account's own database, and digests in its encrypted vault. Treat these as potentially re-identifiable sensitive information, not anonymization proven by a threshold.

Contribution rows retain thirteen ended months, cleaned on writes, reports and weekly alarms. Withdrawal immediately stops further sends; raw rows are deleted before confirmation (C59 leaves the current fixed release until the next release) and before removing the durable link. Account deletion and its sweep do this first, retaining the link for retry if unavailable. Survey count outages never block deletion. Deleting/editing survey answers independently queues a profile update; replay revisions prevent an old delivery restoring demographic choices. Recovery history can retain erased data up to thirty days, and previously exported group averages cannot be recalled. Optional consent history is removed with the account; counsel must settle post-deletion evidence retention.

Suppression uses the full seven-dimensional combinations, common complete twelve-month cohorts, consistent category denominators and no complementary totals. Small/incomplete cells withhold their entire currency, even if a selected marginal group has twenty. Re-publication waits for twenty distinct changed contributors per affected cell. This reduces static and temporal differencing but does not provide differential privacy: auxiliary knowledge, outliers or nineteen colluding contributors may identify a twentieth. The self-selected beta may produce no report. Owner/session rechecks, exact-Origin/gate checks, strict field/body limits, opaque revocation tombstones and synthetic tests mitigate unauthorized disclosure and resurrection; storage cost and consistent platform restoration remain operational risks. No buyer integration is introduced; counsel must review purpose, recipients, retention and these limits before sale, and Claude must record SEC-9 before merging.

## C59 update: fixed monthly release (13 December 2026)

Historical method record; C60 below supersedes its counsel/consent statements. The C59 calculation uses each period’s own complete cohort for its cap (SEC-9 #1596).

Assessment 0.46 / 1.30 replaces only the historical C58 report suppression rule above. All 29 groupings and both periods are generated together on the first owner request from UTC day 8; only the latest release is kept, unchanged until the next one, including after withdrawal. Complete contributors are selected per period/currency; incomplete people block nobody else. Each group needs twenty. Negative months become zero, each period’s nearest-rank 95th-percentile cap uses that period’s complete cohort and is at least 100 minor units, and monthly values are clipped before person averages. Independent crypto Laplace noise uses cap/(n5 × ε=1), n5 rounded down to five. Averages round to 100 and clamp at zero; 95% noise margins round up to 100. True counts/caps/ids never leave in reports. The new one-row research_releases replaces research_dirty/research_release; versions and revocations remain.

This limits repeat-query noise averaging and within-month subtraction, but is noise-based disclosure control, not a formal DP guarantee across figures/releases. Many overlapping figures and repeated months compose; averaging an isolated estimate over a year narrows noise by about √12. Thresholds/rounded counts and inferred caps still reveal population information. Self-selection, clipping and missing history limit accuracy; small populations may produce nothing. Raw withdrawal/account deletion and retry links remain as C58; a current released figure includes later-deleted people until the next release, and exports cannot be recalled. Consent, legal versions/text/hashes, collection and C57 rules remain unchanged. Counsel before sale, Claude SEC-9 before merge; no buyer delivery added.

## C60 update: informed research consent and release eligibility (13 December 2026)

Assessment 0.47 / 1.31 supersedes the historical C58/C59 counsel-before-sale promise above: Steve chose Claude's AI legal review (legal-review-2026-12.md), not a lawyer for now. The renamed feature is Spending statistics (group averages only) / 消费统计（只卖群体平均数）. Stored contributions are traceable de-identified personal information; only released anonymous group tables may be sold. Buyers include retailers, banks, market research firms and researchers for market research, product planning and research. A signed licence forbids identification, linkage to identify people, individual decisions (including personal prices) and onward transfer. Deliveries require a private sale record; no buyer integration is added. Re-identification analysis is reviewed annually (next by 2027-12-13) and when the method changes.

Research version 2 requires an affirmative choice. Version 1 pauses sending with 428 research-consent; Privacy presents the open full bilingual text, agree-again and leave/delete. It never deletes contributions just because text changed. The account consent history and durable version outbox retain the deletion link; the Registry stores only random id/version and excludes missing/old versions before selecting complete cohorts or calculating any caps, counts or figures. Outages and lost replies are retried hourly after restart and fail closed for release eligibility. Revoked ids cannot regain consent. Withdrawal/account deletion still delete raw rows and consent version before dropping the link; retention and C57/C58 profile behavior remain.

A pre-C60 frozen release is tagged version 1 and withheld from reports/CSV until the next scheduled monthly replacement; it is never recomputed early. New releases remain fixed for the month even after re-consent or withdrawal. This can mean no figures until next month. Existing noise/composition/export/recovery limitations remain. Mandatory terms 3/privacy 4 use existing correction hashes, retaining all accepted hashes. The notice identifies Steve Jiang, jiangchangle0724@gmail.com for access/correction/complaints, names OIPC, and promises notification of a breach that could seriously harm users. Code still awaits Claude's independent SEC-9 review; AI legal review is not that review or legal advice.

## Inbox update: statements sent by email or from the share sheet (20 December 2026)

New purpose: letting the person send a statement to MoneyLens without saving and choosing the file (IMP-10, security
assessment 1.33). It is optional and off until the person turns it on. New collection: the PDF, its file name, how it
came and, for email, the sender's address, sealed on arrival to a key whose private half only the person's vault
holds; the operator sees size and arrival time only. New flows: the person's email provider and Cloudflare Email
Routing handle the message as email (Cloudflare may keep its own records of it); the Shortcut sends the file over HTTPS
straight to the server. Retention: until imported or deleted, at most 30 days; turning it off, erasing the vault or
deleting the account deletes it at once. Notice: the privacy notice, version 5, asked again of everyone (CON-4), and
the Import screen's own explanation before turning it on. Residual risks: a leaked address lets others add (never
read) files, limited to 30 waiting and 20 a day, and fixed by a new address; mail providers and Cloudflare handle the
message in the clear before it is sealed; under A′ the operator could open the vault's inbox key as every record.
Reviewed by Claude, an AI, not a lawyer; a non-author security review is recorded on the pull request (SEC-9).

30 December 2026: the inbox takes the other kinds of statement the app reads too (Excel, CSV, OFX, and the zips payment
apps mail). Same purpose, same sender (the person), same sealing, places and retention. A zip's password is typed on the
device and never reaches the server, which does not open the zip. The notice says "statement file" where it said "PDF";
its version stays 5, since what is done with a file the person sends is what was agreed to.

## Notices update: payments written down as they are made (1 January 2027)

New purpose: a book that has a payment soon after it is made, instead of weeks later with the statement (IMP-11, security
assessment 1.39). Optional and off until the person turns it on, next to the inbox, and then sets a Shortcut up on their
own iPhone; nothing here reads the phone by itself. New collection: for each notice of an app the person chose, its title,
subtitle, text and the app's name (on an older iPhone, the shop, the amount and the card's name of a payment made by
holding it near a reader), and when it came.

Is it no more than is needed? The phone cannot tell a payment's notice from the same app's others, so the server has to.
It does so once, in memory, by program (`readNotice`); what is of no payment is dropped there and then, with only the
time of the last one kept, so that a person setting this up can see that it works. What is of a payment is sealed to the
person's own key, waits until a device has written it down, 30 days at most, and is then deleted; the vault keeps the
line, not the notice. An app that is also a chat would pass its messages on: the steps name the condition that keeps them
on the phone, and the notice says what happens without it. Other people appear as they do on a statement: who was paid, or
who paid.

New for the operator to see: when each payment's notice came, until a device has taken it. Less would do if the phone
could seal a notice itself, which a Shortcut cannot. Notice: the privacy notice, version 6, asked again of everyone (CON-4,
a kind of information that did not come before), the steps on the Import screen, and the version the server asks for
before this can be turned on. Residual risks: whoever has the Shortcut's value can have false payments written down, which
show as the phone's, go when the statement comes, and stop when the value is changed; chats passed on by mistake go
through the server's memory; under A′ the operator could open the vault's inbox key as every record. A phone can miss a
notice, so the statement stays what the book goes by, and the app says so. Written by Claude, an AI, not a lawyer; a
non-author security review is recorded on the pull request before it is merged (SEC-9).
