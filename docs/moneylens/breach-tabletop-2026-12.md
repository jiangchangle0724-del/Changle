# MoneyLens (心里有数) breach table-top exercise — December 2026

Run on paper before Phase 3 (`PRIV-9` in [`docs/moneylens.md`](../moneylens.md)). All names, account IDs, dates, and events below are made up.

| | |
|---|---|
| Date | 2026-12-02 |
| Walked through by | Antigravity (Gemini), on paper, playing the operator (Steve) and a made-up second person (Alex Chen, `ADM-5`), as a first pass |
| Runbook tested | [`breach-runbook.md`](breach-runbook.md) |
| Still to do | The operator and the second person he names go through it once themselves before Phase 3 (about 15 minutes) and sign below |

## Made-up scenario

At 14:10 UTC on 2026-12-02, a security researcher (Mina Patel, made-up) emails `security@changle.ca`. She found a bug in a recently deployed diagnostic endpoint on `money.changle.ca`: passing a crafted query parameter caused the Worker to return a raw dump of another beta user's `VaultDO` tables.

Using the bug once as proof, she received a copy of one beta account's (`acct_synth_019`, Jordan Lee, made-up):
- Encrypted vault chunks (AES-256-GCM ciphertext).
- Wrapped vault keys (passphrase wrapper with 600,000 PBKDF2-HMAC-SHA-256 rounds, recovery code wrapper, and passkey wrapper) and proof parameters.
- Active `sessions` table (SHA-256 session token hashes, created and last-seen timestamps, and device labels such as `"Chrome on Windows"`).

No passphrase, no recovery code, no passkey secret, and no `changle.ca` email address were in the response.

---

## Step-by-step walkthrough

### Step 1: Notice something
- **Decided / done:** Steve logs the 14:10 UTC report from Mina Patel in a private incident note outside the repository. He replies to thank her and asks her to delete her proof-of-concept copy after verification.
- **Missing or unclear in the runbook:** The runbook did not say what to do if a report arrives via a public GitHub Issue instead of `security@changle.ca`, or how fast to acknowledge a researcher.

### Step 2: Contain at once
- **Decided / done:** Because the bug allows cross-user reads (`ISO-1`, `ISO-2` failure), Steve sets `GATE` to `closed` in Cloudflare Workers and Pages → `moneylens` → Settings → Variables at 14:18 UTC, then opens a PR to set `GATE` to `closed` in `tools/moneylens/wrangler.jsonc`. He verifies `https://money.changle.ca` returns the closed-gate page. All active MoneyLens sessions idle out within 30 minutes.
- **Missing or unclear in the runbook:**
  1. The runbook did not remind the operator to check whether `Internal.accountChanged(id)` should be called on `acct_synth_019` immediately if the gate is reopened before 30 minutes.
  2. It did not state clearly that shutting the gate stops *new* reads, but does not stop offline guessing against wrapped keys already copied.

### Step 3: Find out what happened
- **Decided / done:** Steve checks GitHub deploy history to find when the diagnostic endpoint was merged, and checks Cloudflare Worker error logs and network logs (retention **to confirm**) to see if any IP other than Mina Patel's called the endpoint. He inspects `acct_synth_019`'s `VaultDO` security events and sessions list, and looks up `acct_synth_019` in the `changle.ca` accounts service (`Hub`) to find Jordan Lee's email address. MoneyLens cannot read the ciphertext chunks, so Steve cannot see which transactions or banks were inside the vault.
- **Missing or unclear in the runbook:** The runbook did not explain **how** to find the affected user's email address (MoneyLens only holds the account ID, so the operator must look up the ID in `site/worker` `Hub`), and did not note that `VaultDO` security events do not log every chunk read.

### Step 4: Assess real risk of significant harm (RROSH)
- **Decided / done:** Steve fills out the RROSH worksheet:
  - **Data exposed:** Encrypted vault chunks (AES-256-GCM ciphertext), wrapped vault keys (PBKDF2 600,000 rounds), and hashed session list + device labels for 1 account (`acct_synth_019`).
  - **Encryption & secrets:** Financial records were encrypted; no passphrase or recovery code was leaked. Session tokens were SHA-256 hashes (`threat-model.md` A3).
  - **Sensitivity:** High if decrypted; low while encrypted.
  - **Likelihood of misuse:** Low — only one researcher accessed it as a proof-of-concept and agreed to delete it, and the passphrase meets the `1.4` floor. However, because the **wrapped passphrase key** was copied, an attacker who *had* kept a copy could run offline GPU guesses against it (`security-assessment.md` 2).
  - **Determination:** **No RROSH** under PIPEDA (single controlled PoC by a good-faith researcher, ciphertext only, no passphrase leaked, PoC deleted). *Note:* If an unknown third party had downloaded the wrapped keys, RROSH would be **Yes** (or borderline) because a user's passphrase strength beyond the `1.4` floor is unknown to the operator.
- **Missing or unclear in the runbook:**
  1. The runbook did not state that the operator cannot measure a user's passphrase strength beyond the `1.4` floor, so any unauthorized copy of wrapped keys by an unknown party should be treated cautiously.
  2. The runbook did not mention that **changing the passphrase alone does not invalidate a leaked wrapper** (`security-assessment.md` 1.3): the user must **export, erase, and import again** to rotate the 256-bit vault key.

### Step 5: Notify users
- **Decided / done:** Even though PIPEDA RROSH is "No" in this controlled PoC scenario, Steve decides to notify Jordan Lee (`acct_synth_019`) as a precaution and good practice under BC PIPA, advising them to rotate their vault key (export, erase, import again) once the service reopens. Because MoneyLens has no `mailBreach` method wired in the accounts service yet, Steve sends the notice manually from `privacy@changle.ca` (using the English/Chinese template) to the email found in `Hub`.
- **Missing or unclear in the runbook:**
  1. The runbook assumed the accounts service's mail entry (`LIM-3`) already has a breach-notice method, whereas only `mailErase` exists today (`security-assessment.md` 1.11). For a small beta (up to 25 users), sending directly from `privacy@changle.ca` is a practical fallback.
  2. The notice template's "What you can do" did not specifically mention **"export, erase your vault, and import again"** when wrapped keys are exposed (instead of just "change your passphrase").

### Step 6: Report to regulators
- **Decided / done:** Because RROSH is "No" (controlled PoC, no passphrase, data deleted by researcher), no mandatory report to the OPC is required, and no voluntary report to the BC OIPC is filed. Steve records the reasoning in the breach log.
- **Missing or unclear in the runbook:** Clear enough; the runbook links to both the OPC form and the BC OIPC form/checklist.

### Step 7: Record the breach (24 months)
- **Decided / done:** Steve adds row `ML-BREACH-2026-01` (synthetic example) to the private breach record outside the repository, noting the date the breach was determined (`2026-12-02`) and setting the retention date to `2028-12-02` (24 months).
- **Missing or unclear in the runbook:** The template row did not explicitly have a "Date breach determined" field separate from "Date discovered" (PIPEDA s. 6(1) counts the 24 months from the day the organization *determines* a breach occurred).

### Step 8: After
- **Decided / done:** Steve removes the diagnostic endpoint, gets a non-author `SEC-9` review, verifies in staging (`SEC-11`), and reopens `GATE` to `list`. He updates `threat-model.md` (adding diagnostic/debug endpoints to cross-user access checks) and fixes the gaps found in `breach-runbook.md`.
- **Missing or unclear in the runbook:** Clear.

---

## Summary of gaps fixed in `breach-runbook.md`

1. **Step 1:** Added guidance for reports arriving on public GitHub Issues (move details off GitHub immediately) and acknowledging researchers promptly.
2. **Step 2:** Added note to call `Internal.accountChanged(id)` for single-account containment and clarified that shutting the gate does not stop offline guessing against already-copied wrapped keys.
3. **Step 3:** Added that mapping a `VaultDO` account ID to an email address requires looking up the ID in `site/worker` (`Hub`), and noted that `VaultDO` events do not log every chunk read.
4. **Step 4 & Step 5:** Clarified that the operator cannot see passphrase strength beyond the `1.4` floor, and that if wrapped keys leak, **changing the passphrase alone does not protect the old wrapper** — the user must export, erase, and import again (`security-assessment.md` 1.3). Added manual `privacy@changle.ca` email fallback while `LIM-3` breach mail is not wired.
5. **Step 7:** Added `Date breach determined (UTC)` to the 24-month record template.

## Signed by those who went through it

- Operator: ______________________ Date: __________
- Second person: ______________________ Date: __________
