# MoneyLens (心里有数) breach runbook

Written for `PRIV-9` in [`docs/moneylens.md`](../moneylens.md). It covers the encrypted-vault design (`D1-A`, `money.changle.ca`). It is an operational procedure, not legal advice.

## One-page checklist

- [ ] **1. Notice:** Log the time, source (Cloudflare logs, user message, or `security@changle.ca`), and raw symptoms without copying user data into the repository.
- [ ] **2. Contain:** Set `GATE` to `closed` in `tools/moneylens/wrangler.jsonc` (merge to `main`) or in Cloudflare Worker Variables. If the deployment pipeline or credentials are suspect, revoke tokens and revert `main`.
- [ ] **3. Investigate:** Check `VaultDO` security events, active sessions, vault metadata, `Registry`, Cloudflare Worker error logs, and GitHub/Cloudflare audit history. Note what MoneyLens cannot see (vault contents, statement files).
- [ ] **4. Assess RROSH:** Complete the real-risk-of-significant-harm worksheet. Distinguish ciphertext-only exposure from exposure of a passphrase, recovery code, passkey, active session, or served app code.
- [ ] **5. Notify users:** If RROSH (or high risk under BC PIPA) exists, notify affected users as soon as feasible via the accounts service mail entry (`LIM-3`) and an in-app notice, in English and Chinese.
- [ ] **6. Report:** If RROSH exists and PIPEDA applies, report to the OPC as soon as feasible. Report voluntarily to the BC OIPC where harm is likely. Do not put user names or personal identifiers in the OPC report.
- [ ] **7. Record:** Log the breach in the private breach record outside the repository (even if RROSH was not met). Keep the record for at least **24 months**.
- [ ] **8. After:** Fix the root cause under `SEC-9` review rules, hold a short review, and update [`threat-model.md`](threat-model.md) and this runbook.

---

## Who does what

| Role | Person | What they hold and do |
|---|---|---|
| Operator & Privacy Officer (`D3`, `PRIV-2`) | Steve (or named legal operator before Phase 3) | Leads response, assesses risk, approves user notices, files OPC/OIPC reports, keeps the 24-month breach record. Receives `privacy@changle.ca` and `security@changle.ca` (`PRIV-1`, to set up before Phase 3). |
| Second person (`ADM-5`) | Named by Steve (to confirm) | Can shut the gate at once (`server-shell.md`): holds either GitHub merge rights to `main` or Cloudflare dashboard access to `moneylens` Worker Variables. Acts if Steve is unreachable. |

---

## 1. Notice something

Signs of a breach come from four places:

1. **Cloudflare Worker error lines.** Request-level logging is switched off in `wrangler.jsonc` so headers and cookies are not stored (`security-assessment.md` 1.8). Error lines record the error kind only, with no transaction text or bodies (`OBS-1`). `sweep.ts` also logs errors when the weekly sweep sees an anomaly (such as `"the sweep did not believe the accounts service"` or `"the sweep found every account missing"`). Automated alerts on error spikes, sign-in failures, quota exhaustion, and unusual sync volume (`SEC-16`) are **to confirm** (not yet verified as wired in Cloudflare).
2. **A user's message.** A user writes to `privacy@changle.ca` or support (for example, reporting unknown devices or unexpected wrong-passphrase attempts on the **Devices and record** screen, or missing/unexpected data).
3. **A `security@changle.ca` report.** A researcher or user reports a bug via `/.well-known/security.txt` and the vulnerability disclosure policy (`SEC-14`; published on money.changle.ca since 3 December 2026, and `security@changle.ca` forwards to the operator). Acknowledge the report promptly (within 24 hours).
4. **A Cloudflare monitor.** Four monitors email the operator when money.changle.ca has more 5xx answers, refused sign-ins and wrong proofs (401, 403, 422), limits reached (429) or requests to `/api/` than usual (`SEC-16`; `runbooks.md`, "Set up outside the repository"). They count answers only.

If a report is posted publicly (such as a GitHub Issue in this public repository), move the details to a private note outside the repository immediately and close or edit the public issue to remove sensitive details. Do not paste real user data, emails, or financial records into GitHub issues, pull requests, or AI chat tools (`SEC-12`, `AGENTS.md`).

---

## 2. Contain at once

If an active breach is suspected, shut the gate immediately (`server-shell.md`, "Closing, or shutting at once"; `security-assessment.md` 1.23):

1. Set `GATE` to `closed` using whichever is faster:
   - **Cloudflare dashboard:** Workers and Pages → `moneylens` → Settings → Variables → set `GATE` to `closed` and save.
   - **GitHub:** Set `GATE` to `closed` in `tools/moneylens/wrangler.jsonc` and merge to `main` (Cloudflare builds and deploys automatically).
2. Confirm `https://money.changle.ca` returns the closed-gate page and `/api/*` returns `"closed"`.
3. If the gate was shut in the Cloudflare dashboard, also set it in `wrangler.jsonc` and merge as soon as you can: every deploy from `main` (any merged change under `tools/moneylens`) puts the variables back to what `wrangler.jsonc` says, which would open the gate again (`keep_vars` is not set).

**What shutting the gate does:**
- From the next request, every route answers `"closed"` before any `VaultDO` object is reached.
- Any browser that sends a request while the gate is shut has its `__Host-ml` session cookie cleared.
- Every other MoneyLens session idles out within 30 minutes (`1.7`, `1.10`).
- Nothing is erased. If an account has a 7-day vault erase pending, `wakeErase` wakes hourly and puts the erasing off while the gate keeps the account out (`1.11`).

**What shutting the gate does NOT stop:**
- It does **not** sign out the user's main `changle.ca` session (`site/worker`), nor does it block `changle.ca` itself.
- It does **not** wipe the browser's local IndexedDB cache of sealed chunks on devices that already synced (`1.10`, `1.12`), and it does **not** stop offline guessing against wrapped keys that were already copied before the gate was shut.
- It does **not** revoke a leaked Cloudflare, GitHub, or Resend credential, nor does it undo harmful code already merged to `main`. If deployment or operator credentials are suspect, revoke/rotate tokens, check Cloudflare/GitHub audit logs, and revert `main`.
- If the incident is limited to a single account (such as an account takeover) or you plan to reopen the gate within 30 minutes, remove that account ID from `ALLOWED_ACCOUNTS` (if `GATE` is `list`) and call `Internal.accountChanged(id)` from the accounts service to end its MoneyLens sessions immediately.

---

## 3. Find out what happened

Determine **what** was reached, **for whom**, and **since when**.

**What MoneyLens can tell:**
- **Security events per account (`VaultDO`, `SEC-17`):** Sign-ins, sign-outs, sessions ended from another device, vault created, vault unlocked, wrong proofs, email address changes, erasures requested/cancelled/done, and exports. Kept for 12 months (up to 500 lines per kind), with UTC timestamps and short device labels (e.g., `"Chrome on Windows"`). No transaction contents.
- **Active sessions (`VaultDO`):** Hashed session token, created and last-seen times, device label, whether the session is unlocked, and whether it has opened the vault since signing in.
- **Vault metadata (`VaultDO`):** Chunk IDs, sizes, version numbers, timestamps, and daily write counts.
- **Registry (`Registry` DO):** Which account IDs have ever signed in, and sweep/closing timestamps.
- **Platform logs & audit trails:** Cloudflare Worker error logs (error kinds), Cloudflare network logs (IP, URL, time; retention period **to confirm**), and GitHub commit/PR/deploy history.
- **Account email lookup:** MoneyLens only stores the `changle.ca` account ID (`data-inventory.md`). To find who an account ID belongs to for notification, look up that ID in the `changle.ca` accounts service (`site/worker`, Durable Object `Hub`).

**What MoneyLens cannot tell:**
- **Vault contents:** Transactions, accounts (last four digits), balances, categories, rules, aliases, budgets, goals, notes, and import history are encrypted in the browser with AES-256-GCM before upload (`VAULT-1`, `VAULT-2`). The server holds ciphertext only and cannot read them.
- **Individual chunk reads:** `VaultDO` security events log sign-ins, unlocks, erasures, and exports, not every individual chunk read (`1.8`).
- **Statement files:** Parsed in browser memory only and never uploaded (`IMP-7`).
- **In-browser tampering:** If malicious JavaScript was served from `money.changle.ca` while a user unlocked their vault, server logs alone cannot prove which specific records the script read in browser memory.

---

## 4. Assess real risk of significant harm (RROSH)

Under PIPEDA (`PRIV-9`), a breach must be reported to the OPC and affected individuals notified if it is reasonable to believe it creates a **real risk of significant harm** (bodily harm, humiliation, damage to reputation or relationships, loss of employment, business or professional opportunities, financial loss, identity theft, negative effects on credit record, or damage to/loss of property). BC OIPC guidance under PIPA evaluates similar risk factors.

**Plain rule on encryption:**
An encrypted MoneyLens vault without its passphrase, passkey, or recovery code is very different from readable financial records. Stored chunks are sealed with AES-256-GCM under a random 256-bit vault key (`VAULT-2`). Ciphertext alone does not expose readable financial data.

**What changes that assessment (raises risk to RROSH):**
- A **passphrase, recovery code, or passkey** was also taken, or **wrapped keys** leaked to an untrusted party. The operator cannot measure a user's passphrase strength beyond the `1.4` floor, so an unauthorized copy of a passphrase wrapper (600,000 PBKDF2-HMAC-SHA-256 rounds; `security-assessment.md` 2) must be treated cautiously. Note: changing the passphrase alone does **not** re-encrypt existing chunks or invalidate a previously copied old wrapper (`security-assessment.md` 1.3); the user must **export, erase, and import again** to create a new vault key.
- **Malicious code** was served from `money.changle.ca` while users unlocked their vaults, allowing the code to capture passphrases or read unlocked records in browser memory (`threat-model.md`, `privacy.en.md`).
- An **active unlocked session** (`__Host-ml` cookie) was stolen or used by an unauthorized party, or **AI request text** in transit was exposed (note: AI is off / not in the first build per `privacy.en.md`; **to confirm** if enabled later).
- **Readable non-vault data** was exposed (such as `changle.ca` email addresses/profiles in `site/worker`, security events, or IP logs) in a way that creates a real risk of phishing, stalking, or identity harm.

### RROSH Worksheet

Fill this out for every confirmed or suspected breach and keep it with the 24-month breach record:

| Question | Assessment |
|---|---|
| 1. **What data was exposed?** (Ciphertext chunks, wrapped keys, session list, security events, account IDs, `changle.ca` emails, served JS) | |
| 2. **Was financial data encrypted, and were any unlock secrets (passphrase, recovery code, passkey) or served JS exposed?** | |
| 3. **Sensitivity of the exposed data:** (Financial records = high if readable; ciphertext alone = low; email/account metadata = low to medium depending on context) | |
| 4. **Likelihood of misuse:** (Who has it? Was it targeted or accidental? Can wrapped keys be brute-forced? Were sessions still valid?) | |
| 5. **Determination:** Is there a Real Risk of Significant Harm (PIPEDA) / high risk of harm (BC OIPC)? (Yes / No + one-sentence reason) | |

---

## 5. Notify users

**When:** As soon as feasible after determining that the breach creates a real risk of significant harm (or high risk of harm under BC OIPC guidance).

**How:**
- **Email via the accounts service (`LIM-3`):** MoneyLens does not store user email addresses (`data-inventory.md`). Send notices through the accounts service's mail entry (Resend). Note: `mailErase` is built for vault erasures (`1.11`); a dedicated breach-notice call through the accounts service is **to confirm**. While no automated breach-mail method is wired (and for small beta groups), look up affected emails in `Hub` and send manually from `privacy@changle.ca`. Watch the site-wide ~100 messages/day Resend budget (`LIM-3`).
- **In-app notice:** Show a notice on `money.changle.ca` (on the closed-gate page if the gate remains shut, or on the app screen once reopened — exact placement **to confirm**).

**What the notice must contain** (Breach of Security Safeguards Regulations, s. 3):
1. A description of the circumstances of the breach.
2. The date or period during which the breach occurred (or approximate period).
3. A description of the personal information involved.
4. Steps the operator has taken to reduce the risk of harm.
5. Steps the affected user can take to reduce or mitigate harm.
6. Contact information (`privacy@changle.ca`).

### Notice template (English)

> **Subject:** Security notice about your MoneyLens (心里有数) account
>
> Between [start date] and [end date], [brief description of what happened, e.g., an unauthorized party accessed a copy of stored MoneyLens data].
>
> **What was involved:** [State clearly what was exposed, e.g., your encrypted vault and session list / your account email / etc. State whether your vault remained encrypted and whether your passphrase was affected.]
>
> **What we did:** We shut access to MoneyLens at [time], fixed [the cause], and ended active sessions.
>
> **What you can do:** [Tailor to the breach: e.g., sign in to MoneyLens once reopened and check "Devices and record" for unfamiliar sessions; sign out other devices on both MoneyLens and changle.ca; if wrapped keys were exposed, export your data, erase your vault, and import again to create a new vault key (changing your passphrase alone does not invalidate a copied wrapper); watch your bank statements for unusual activity.]
>
> If you have questions or concerns, write to `privacy@changle.ca`.

### Notice template (Chinese / 中文)

> **主题：** 关于您“心里有数”（MoneyLens）账户的安全通知
>
> 在 [开始日期] 至 [结束日期] 期间，[简述事件经过，例如：未经授权的第三方访问了部分存储的 MoneyLens 数据副本]。
>
> **涉及的信息：** [说明涉及哪些数据，例如：加密后的账本与会话列表 / 账户邮箱等；说明账本是否仍处于加密状态，以及密码短语是否受影响。]
>
> **我们采取的措施：** 我们已于 [时间] 关闭了 MoneyLens 访问入口，修复了 [原因]，并终止了所有活动会话。
>
> **您可以采取的措施：** [根据事件调整：例如在服务恢复后登录 MoneyLens，在“设备与记录”中检查是否有陌生设备；在 MoneyLens 和 changle.ca 退出其他设备；如封装密钥可能泄露，请导出数据、清除账本并重新导入以生成新的账本密钥（仅更换密码短语无法使已泄露的旧封装密钥失效）；留意银行账单是否有异常活动。]
>
> 如有疑问，请联系 `privacy@changle.ca`。

---

## 6. Report to regulators

**Federal Commissioner (OPC) — where PIPEDA applies:**
Report as soon as feasible when there is a real risk of significant harm (`PRIV-9`, PIPEDA s. 10.1; applies to personal information transferred across borders, such as Cloudflare hosting outside Canada).
- **Where to submit:** Use the OPC's "Report a privacy breach at your business" page at `https://www.priv.gc.ca/en/report-a-concern/report-a-privacy-breach-at-your-business/` (enter your business email to receive a secure form link from `nepasrepondre-noreply@priv.gc.ca`).
- **What to include** (Breach of Security Safeguards Regulations, s. 2):
  1. Circumstances of the breach and, if known, the cause.
  2. Date or period during which the breach occurred (or approximate period).
  3. Description of the personal information involved.
  4. Number (or approximate number) of individuals affected.
  5. Steps taken to reduce or mitigate the risk of harm.
  6. Steps taken or intended to notify affected individuals.
  7. Name and contact information of the person who can answer the OPC's questions.
  - **Do not** include the names or personal identifiers of affected individuals in the OPC report.

**BC Commissioner (BC OIPC) — voluntary:**
BC PIPA has no mandatory breach reporting rule, but the BC OIPC recommends voluntary reporting where harm is likely (`docs/moneylens.md` 6.1, `PRIV-9`).
- **Where to submit:** Use the OIPC Online Privacy Breach Report Form (`https://www.oipc.bc.ca/forms/public-bodies/online-privacy-breach-report-form/`) or complete the *Privacy Breach Checklist for Private Organizations* (`https://www.oipc.bc.ca/resources/guidance-documents/`) and email it to `info@oipc.bc.ca`.

---

## 7. Record the breach (24 months)

Under PIPEDA (`Breach of Security Safeguards Regulations`, s. 6(1)) and `PRIV-9`, keep a record of **every** breach of security safeguards — even when there is no real risk of significant harm — for at least **24 months** from the day you determine a breach occurred.

**Where the record is kept:**
Outside the repository, in the operator's private encrypted storage or dedicated privacy mailbox (`SEC-12`). Never commit real breach records, user identifiers, or incident logs to the repository.

### Template row for the breach record

| Field | Example / Entry |
|---|---|
| Breach ID | `ML-BREACH-YYYY-NN` |
| Date discovered (UTC) | `YYYY-MM-DD HH:MM UTC` |
| Date breach determined (UTC) | `YYYY-MM-DD` (starts the 24-month clock under PIPEDA s. 6(1)) |
| Date / period of breach | `YYYY-MM-DD to YYYY-MM-DD` (or approximate) |
| Summary & root cause | Short plain-English description of what happened and why |
| Data involved | Which tables/objects/logs were exposed; whether financial records were encrypted |
| Affected count | Number (or approximate number) of accounts |
| RROSH determination | `Yes` / `No` + summary of sensitivity and likelihood of misuse |
| Containment & mitigation | Time `GATE` closed, sessions ended, credentials rotated, bug fixed |
| Users notified | `Yes (date, method)` or `No (reason)` |
| OPC / BC OIPC reported | `Yes (date, reference)` or `No (reason)` |
| Keep record until | `[Date determined + 24 months]` |

---

## 8. After

1. **Fix the root cause:** Patch the bug, tighten the configuration, or rotate credentials. Any change to sign-in, session, crypto, sync, or authorization code requires a non-author review (`SEC-9`) and operator acknowledgement once Phase 3 starts.
2. **Verify before reopening:** Run tests, confirm the fix in staging (`SEC-11`; a staging deployment does not exist yet: **to confirm** before Phase 3, or test locally with `npm run test:server` and `npm run test:app`), and restore `GATE` only after the fix is live.
3. **Review:** Write a short post-incident note (kept privately if it contains sensitive details).
4. **Update documents:** Update [`threat-model.md`](threat-model.md), [`security-assessment.md`](security-assessment.md) (if controls or limits changed), and this runbook with any gaps found.
