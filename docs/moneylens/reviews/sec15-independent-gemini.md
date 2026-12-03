VERDICT: approve with changes — reviewed commit `0fdef634559cfec8277380b81bb00df7ce30f64a` (`origin/main`)

# SEC-15 Independent Security Review (MoneyLens, pre-Phase 3)

Reviewer: Antigravity (Gemini 4 Hydrogen), independent of the author (Claude).
Scope: `tools/moneylens` (`src/server/`, `src/vault/`, `src/core/`, `src/web/`, `src/app/`, `web/app/`, `scripts/`, `wrangler.jsonc`), `site/src/tools/Finance.tsx`, `site/src/tools/financeDoor.ts`, `site/worker/handoffCodes.ts`, and `docs/moneylens/` (`threat-model.md`, `security-assessment.md` 1.1–1.23 and 3, `accounts-requests.md`, `reviews/`).

No blocking issues were found. Nothing in the reviewed code allows cross-user data access, session or origin-check bypass, unauthenticated vault-key/wrapper/ciphertext retrieval, or script/network escape from the page or statement-parsing workers. Four should-fix items and three nits are listed below.

---

## Findings

1. **Should fix — Account-wide wrong-proof counter lets a mailbox holder lock out the vault owner and stall resets**
   - **Location:** `tools/moneylens/src/server/ways.ts:215-230`, `tools/moneylens/src/server/account.ts:505-523,559-560`
   - **What is wrong:** `prove()` tracks wrong proofs in a single account-wide `tries` table (`TRIES_PER_HOUR = 10`, `TRIES_PER_DAY = 30`). Once either limit is reached, `waitOf()` rejects every subsequent `vault/unlock`, `vault/replace`, `vault/add`, and `vault/remove` request—including valid proofs from the owner—and `account.ts` calls `holdErase()`, pushing any pending 7-day reset out by 7 days.
   - **Scenario:** An attacker who controls the user's email mailbox (Threat 1) signs in to `changle.ca`, completes the handoff to `money.changle.ca`, and submits 10 wrong passphrase guesses each hour (or 30 per day). The legitimate owner is unable to unlock their own vault for as long as the attacker keeps guessing, and any 7-day reset the owner or attacker started is deferred indefinitely.
   - **What to do:** Implement the per-device unlock-budget separation noted in `docs/moneylens/security-assessment.md` section 3 (e.g., a device secret kept in the browser and its hash on the server so a previously unlocked device is not blocked by a stranger's wrong guesses).

2. **Should fix — Uncapped non-chunk SQLite writes can exhaust the shared Cloudflare Free plan daily row-write quota**
   - **Location:** `tools/moneylens/src/server/account.ts:508,661`, `tools/moneylens/src/server/erase.ts:93-100`, `tools/moneylens/wrangler.jsonc:25`
   - **What is wrong:** `QUOTA_WRITES_PER_DAY` (`LIM-2`) only counts chunk writes in `chunks.ts`. It does not bound `vault/unlock` (`unlocked`, `opened`, `events`), `vault/exported` (`events`), or `vault/start` + `vault/erase` cycles, while `ASKS` permits 300 requests/min per IP.
   - **Scenario:** An invited Phase 3 user (or an attacker holding an invited account's session and passphrase) scripts repeated `POST /api/vault/unlock`, `POST /api/vault/exported`, or `vault/start` + `vault/erase` calls at 300 requests/min. Each call writes SQLite rows without hitting `writesPerDay`, consuming the Cloudflare Free plan's 100,000 rows/day allowance shared across all of `changle.ca` (`LIM-1`).
   - **What to do:** Gate non-chunk write paths (e.g., cap `vault/start` + `vault/erase` cycles per day, skip redundant `unlocked`/`events` writes when the session is already unlocked, or include them in a daily per-account write budget), as noted in `docs/moneylens/security-assessment.md` section 3.

3. **Should fix — `Internal.accountGone` wipes consent records immediately on account deletion**
   - **Location:** `tools/moneylens/src/server/worker.ts:320-323`, `tools/moneylens/src/server/consent.ts:20-77`
   - **What is wrong:** `VaultDO.erase()` calls `this.ctx.storage.deleteAll()`, which deletes the `consents` table alongside financial chunks and wrapped keys. After `changle.ca` deletes an account (following its 7-day wait) and invokes `Internal.accountGone`, MoneyLens retains no record that the user agreed to the Terms, Privacy Notice, Disclaimer, or BC/19+ eligibility.
   - **Scenario:** An invited Phase 3 user agrees to the consent items, uses MoneyLens, and later deletes their `changle.ca` account. Seven days later `hub.ts` calls `Internal.accountGone`, `deleteAll()` erases `consents`, and the operator has no retained consent proof if a legal or compliance question arises later.
   - **What to do:** Before opening Phase 3, settle with counsel whether minimal consent records (account ID, item, version, text hash, timestamp, language, app version) should be archived outside `VaultDO` for the retention schedule, or document immediate deletion in the Privacy Notice.

4. **Should fix — `npm run test:server` fails on Windows due to POSIX-only process spawning and termination**
   - **Location:** `tools/moneylens/tests/platform/run.ts:65,88-95`
   - **What is wrong:** `start()` calls `spawn("npx", ...)` without `shell: true` (or `npx.cmd` on Windows), which throws `Error: spawn npx ENOENT` on Windows. Additionally, `stop()` uses `process.kill(-child.pid!, signal)`, which relies on POSIX process-group negation.
   - **Scenario:** Running `npm run test:server` on Windows fails in the `before` hook with `Error: spawn npx ENOENT` / `Error: wrangler dev did not start`, causing all 22 platform tests in `tests/platform/server.test.ts` to fail before executing.
   - **What to do:** Use `process.platform === "win32" ? "npx.cmd" : "npx"` (or `shell: process.platform === "win32"`) in `start()`, and use platform-appropriate child termination in `stop()`.

5. **Nit — `Finance.tsx` auto-mints handoff codes without validating `nonce` shape first; `/enter` allows absent `Sec-Fetch-Site`**
   - **Location:** `site/src/tools/Finance.tsx:64-66`, `tools/moneylens/src/server/worker.ts:233-234`
   - **What is wrong:** `Finance.tsx` automatically calls `POST /api/handoff` on mount whenever `?handoff=...` is non-empty and the user is signed in, without checking `isNonce(nonce)` (from `financeDoor.ts:30`) first. Separately, `worker.ts:234` allows `GET /enter` when `Sec-Fetch-Site` is `null`.
   - **Scenario:** A link to `https://changle.ca/tools/finance?handoff=<20-char-nonce>` (or a script on `changle.ca`, Threat 2) causes a signed-in user's browser to mint handoff codes automatically, consuming the 5/min and 100/day handoff quota (and triggering `accountHeld` at 100/day). The attacker cannot read the code or sign in to MoneyLens.
   - **What to do:** Check `isNonce(nonce)` in `Finance.tsx` before calling `/handoff` so malformed query values fail locally as `"bad-link"` without hitting the API.

6. **Nit — `pdfPages()` does not cap individual `PdfRun.text` string length before posting from the worker**
   - **Location:** `tools/moneylens/src/web/pdf.ts:73-79`
   - **What is wrong:** `pdfPages()` enforces `MAX_FILE_BYTES` (10 MB), `MAX_PDF_PAGES` (100), `MAX_PDF_RUNS` (200,000), and `MAX_PDF_MS` (30s), and `pdfstatement.ts:61` truncates cell text with `tidy(cell.text, 400)`. However, `pdfPages()` pushes `item.str` into `PdfRun.text` unbounded.
   - **Scenario:** A crafted PDF containing a multi-megabyte single `TextItem` is structured-cloned to the reader worker before `pdfstatement.ts` trims it. Impact is bounded by the 10 MB file cap and 30s worker timeout.
   - **What to do:** Cap `item.str` length in `pdfPages()` (e.g., slicing to a safe per-run maximum) before constructing `PdfRun`.

7. **Nit — 4 vulnerabilities in transitive devDependencies (`wrangler` -> `miniflare` -> `undici`, `ws`)**
   - **Location:** `tools/moneylens/package.json`, `tools/moneylens/package-lock.json`
   - **What is wrong:** `npm ci` / `npm audit` reports 4 vulnerabilities (1 moderate, 3 high) in `undici` (7.0.0–7.30.0) and `ws` (8.0.0–8.22.2), both transitive devDependencies of `wrangler@4.151.2`. Runtime dependencies (`preact`, `pdfjs-dist`) have 0 reported vulnerabilities.
   - **Scenario:** Only local dev/test tooling (`wrangler dev` / `miniflare`) uses these packages; they are not included in the deployed Worker or browser bundle.
   - **What to do:** Upgrade `wrangler` when convenient; no impact on Phase 3 production deployment.

---

## Checked, no issue

- **Sign-in & sessions (`flows.ts`, `sessions.ts`, `request.ts`, `account.ts`, `worker.ts`, `financeDoor.ts`, `handoffCodes.ts`):**
  - Handoff codes are 256-bit random values, stored as SHA-256 hashes, 60s TTL, single-use, bound to `aud: "moneylens"` and the `__Host-ml-n` nonce cookie (`HttpOnly; Secure; SameSite=Strict; Path=/`).
  - Session tokens are 256-bit random values (`__Host-ml=<account>.<token>`), stored as SHA-256 in the account's DO, with 30-minute idle and 12-hour absolute lifetimes, clock-rollback invalidation (> 60s), and 8-session cap.
  - Every `/api/*` route requires `POST`, exact `Origin === config.origin`, `Sec-Fetch-Site` (`null` or `"same-origin"`), gate admission (`listed()` before DO routing), and rate limiting (`TRADES` 20/min, `ASKS` 300/min, IPv6 `/64` normalized).
  - Cross-object races between `tradeCode` and `Internal.accountGone` / `Internal.accountChanged` are ordered by the `Registry` fence stamp and `VaultDO.noticed` counter, with `VaultDO.fetch` re-running `sessionFor()` synchronously inside `act()` after any `await`.
- **Isolation (`registry.ts`, `Internal`, `sweep.ts`, `closing` ADM-5):**
  - One `VaultDO` per validated account ID (`isAccount`); `cookie.account` is only an address, authenticated by token hash inside that DO.
  - `Internal` (`accountGone`, `accountChanged`, `accountHeld`, `count`) is a `WorkerEntrypoint` reachable only via service binding, with strict `isAccount` and `isTime` validation.
  - `sweep.ts` requires two sweeps >= 6 days apart (`CONFIRM_ALL` = 27 days if all accounts appear missing) and aborts on >50% newly missing (>= 4 accounts).
  - `CLOSING` (ADM-5) enforces >= 60 days notice (`NOTICE`), blocks `vault/start` (410), keeps export working, and pauses `windDown()` while the gate is `closed`.
- **Crypto (`src/vault/`, `ways.ts`, `passkey.ts`, `erase.ts`, `mail.ts`):**
  - AES-256-GCM with 96-bit random nonces and AAD (`moneylens/v1\n<vault>\n<chunk>\n<type>`), non-extractable runtime `CryptoKey`, AES-KW (RFC 3394) key wrapping, PBKDF2-HMAC-SHA-256 (600,000 iterations, floor 600,000, ceiling 2,000,000) for passphrases, HKDF-SHA-256 for recovery codes and passkey PRF outputs, and domain-separated server proofs (`moneylens/v1/proof/...`).
  - Passkeys require `userVerification: "required"`, validate answering credential IDs, and cannot authorize `vault/add`, `vault/remove`, or `vault/replace` (`shownFor` accepts only `passphrase` or `recovery`).
  - `erase.ts` and `mail.ts` enforce the 7-day delay for locked-session resets, queue at most 3 `asked` emails per 24h, set alarms before calling `ACCOUNTS.mailErase` (5s timeout), and carry over daily `spent` write counts across same-day vault recreations.
- **Parsing (`src/core/`, `src/web/pdf.ts`, `src/web/readerload.ts`, `src/app/export.ts`):**
  - Magic-byte sniffing (`sniff.ts`), 10 MB file cap, bounded CSV (`parseCsv`: 100k rows, 100 fields, 2,000 chars/field) and OFX/QFX (`MAX_TAGS = 2M`, `MAX_DEPTH = 32`, linear CDATA/tag scanning), and PDF.js with `isEvalSupported: false`, `enableXfa: false`, `disableFontFace: true`, `useSystemFonts: false`, `disableAutoFetch: true`, `disableStream: true`, `disableRange: true`, 100 pages, 200k runs, 30s timeout.
  - CSV/OFX/PDF-layout parsing runs in a dedicated Web Worker (`reader-<hash>.js`, 30s timeout via `readerload.ts`). No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function` exists in `src/` or `web/`. `export.ts` neutralizes spreadsheet formula prefixes (`^[=+\-@\t\r]`).
- **Security policy (`worker.ts`, `build-app.mjs`, `wrangler.jsonc`):**
  - `HEADERS` sends `Cache-Control: no-store, no-transform`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`, `Cross-Origin-Resource-Policy: same-origin`, `Referrer-Policy: no-referrer`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and no `Access-Control-*` headers.
  - `/` and `/demo` send `PAGE_POLICY` (`default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`).
  - `wrangler.jsonc` disables `invocation_logs` so request headers and `__Host-ml` cookies are not logged.

---

## Test results

Run inside `tools/moneylens` on Windows, in a separate worktree (Node 22):

- `npm ci`: **PASS** (exit 0) — `added 46 packages, and audited 47 packages in 13s` (`4 vulnerabilities (1 moderate, 3 high)` in devDependencies `undici`/`ws` via `wrangler`/`miniflare`).
- `npm run typecheck`: **PASS** (exit 0) — `tsc --noEmit && tsc --noEmit -p src/server/tsconfig.json` clean.
- `npm test`: **PASS** (exit 0) — `1038 tests, 1038 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo` (`duration_ms 60421.058`).
- `npm run test:server`: **FAIL (environment/harness)** (exit 1) — `22 tests, 0 pass, 22 fail`. Could not start `wrangler dev` on Windows because `tests/platform/run.ts:65` invokes `spawn("npx", ...)` without `shell: true` / `npx.cmd` (`Error: spawn npx ENOENT`, followed by `Error: wrangler dev did not start`). No code was modified to work around this.

---

## What was done (Claude, 3 December 2026)

1. **Per-device unlock budget.** Not in this change. While only the owner is let in (`GATE` "owner"), the account-wide
   count keeps out no one but whoever holds the owner's mailbox, and the runbook's way out (take the mailbox back, sign
   the other devices out; the count empties within the day) stands; Steve accepted this risk for that time (brief,
   "等 Steve 的事" 10). It is written as a Codex card, C35, to be done before Phase 3 lets anyone else in.
2. **Writes besides chunks.** Done: the actions only someone holding a way in can make succeed (opening the vault with a
   right proof, erasing, calling an erasing off, recording an export, changing the ways in, starting a vault) count one
   each when they succeed, at most 200 a day per account (`QUOTA_ACTS_PER_DAY`, LIM-2), then "slow-down" until the next
   UTC day (`account.ts`, `act`). Counted on success only, so a stranger's wrong proofs spend none of the owner's count;
   signing out and locking are never counted. Tested (`tests/second-erase.test.ts`, "SEC-15, finding 2").
3. **Consent records on deletion.** No change: for counsel before Phase 3, as the Privacy Notice and the assessment
   (1.22, section 3) already say; Steve has put the lawyer off until then.
4. **`npm run test:server` on Windows.** Done: npx through a shell on Windows, and the process tree ended with
   `taskkill` (`tests/platform/run.ts`). Linux is as before.
5. **The finance page's nonce.** Done: `site/src/tools/Finance.tsx` says "bad-link" for a nonce that is not one,
   without asking for a code. `/enter` with no `Sec-Fetch-Site` stays allowed: browsers send it on every navigation,
   and a client that does not only sets a cookie for itself.
6. **A long run of PDF text.** Done: cut to `MAX_RUN_CHARS` (2,000) in the worker before it is posted (`src/web/pdf.ts`,
   `src/core/pdftext.ts`). Tested with one crafted item (`tests/pdf.test.ts`).
7. **Development dependencies.** No change now: `wrangler` and what it brings run only on a developer's machine and in
   CI, never in the Worker or the page. To upgrade with the next change to the tooling.

## Second look at the fixes (a second model, Claude Sonnet, 3 December 2026)

A reviewer that wrote none of the fixes read the change on `claude/moneylens-sec15-fixes` and ran its tests (77 of 77
passing, the typecheck clean). Verdict: request changes, for one hole in finding 2.

1. **Blocking: starting the same vault again counted.** Anyone signed in to the account can read the vault's id, and
   `vault/start` with the same id answers 200 and writes nothing. That was counted, so a stranger signed in without a way
   in could spend the owner's 200 for the day and keep the owner out until midnight UTC. **Fixed:** a vault start counts
   only when no vault is held, that is, when it makes one. Tested: a stranger starts the same vault 205 times, and the
   owner still opens it ("SEC-15, the second look at the fixes, finding 1").
2. **Should fix: past the count, an erasing could not be called off.** A right proof and `vault/erase-cancel` were
   turned away like the rest, so an erasing falling due within the day would have gone ahead. **Fixed:** while an
   erasing is pending, neither is ever turned away by the count (both still count when they succeed). Tested: past the
   count, a right proof calls a pending erasing off.
3. **Nit: a clock set back gave a fresh count.** **Fixed:** the count keeps its day and never goes back to an earlier
   one, as the chunk quota's `today` does. Tested: a request dated the day before is still told "slow-down".
4. Other writes are bounded (wrong proofs by the tries count and the log's limits, consent once per item and language,
   the session touch once a minute), and the count survives erasing and starting again. Findings 4, 5 and 6 are as
   described above. The four test files that raise `QUOTA_ACTS_PER_DAY` test logs, devices and openings, not the count.

After these fixes: `npm test` 1,041 of 1,041, `npm run test:server` 21 of 21, the typecheck clean.
