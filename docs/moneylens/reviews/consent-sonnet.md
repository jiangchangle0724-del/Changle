<!-- The non-author review (SEC-9) of agreeing before use, pull request #1018, by Claude Sonnet 5.5, as it returned it (its heading said #1017); then what was done about it. -->

# Review of agreeing before use (PR #1018, branch claude/moneylens-consent) — Claude Sonnet 5.5

I read the assessment 1.22, the requirements and the diff. I ran the four test files (31 pass) and `tsc --noEmit` (clean). I changed nothing in the repository; my one experiment was in /tmp.

## Verdict

**Approve with changes.** The server side is sound. `vault/start` answers 428 before anything is written, and only when no vault exists yet. The `consent` action is all-or-nothing, idempotent, bounded to at most 10 rows per account, and takes only hashes the server knows. I found no way to make a vault without the record, and no way to make the gate block opening, exporting or erasing. The first things to fix before merging, since merging deploys:

- The setting that turns the gate on fails open (1).
- The legal texts claim more than assessment section 2 and VAULT-6 allow, and leave out data the system stores (2, 3).
- A hash-only edit to a text overwrites its old hash instead of keeping it (4).
- The new cache turn-taking turns a leaked hold into a silent endless "working" screen (5).

The rest are low or notes.

## Findings

**1. Medium. The gate fails open.** `src/server/gate.ts:66`, `consent: settings.CONSENT === "required"`.
- Scenario: a typo ("Required"), a dashboard or environment override, or a future `env` block without the var gives `consent=false`. Vaults are then made without agreement, and nothing says so.
- `tests/consent.test.ts` only greps `wrangler.jsonc`. It cannot see the deployed setting. `tests/platform/run.ts` deletes the var for every local server.
- Change: default to required and let only an explicit `"off"` disable it. Have the test servers pass `CONSENT: "off"` instead of deleting the var. Optionally make the Worker log or refuse to start on an unknown value.

**2. Medium. The texts promise more than the system does.** `legal/terms.en.md` section 3 and `legal/privacy.en.md` "What we cannot see", plus the zh files and `consentPointPrivate`.
- "We cannot open your vault, see your records" and "nobody we work with can either" are unqualified. Assessment section 2 says whoever controls the code `money.changle.ca` serves can read a vault the next time it is unlocked. VAULT-6 allows only "stored encrypted with a key that stays on your devices; the operator cannot read your stored transactions" and says the assessment records the remaining trust.
- Scenario: a user agrees to "we cannot see your records" while the operator's own served JavaScript could. This is a DOC-1 and PRIV-15 problem in spirit, since "cannot" reads like "impossible to access".
- Change: use the VAULT-6 wording ("stored encrypted, with a key that stays on your devices; we do not hold it"). Add one plain sentence that the app is code we serve, and that this is why the key is only as safe as that code. Mirror it in zh and update the four points.

**3. Medium. "What we keep" does not match the data inventory or the code (DOC-1).** `legal/privacy.*.md`.
- Missing from the English notice:
  - vault metadata that is not ciphertext (chunk sizes, version numbers, write times, daily write counts, the times of wrong proofs);
  - the record of an erasing asked for;
  - the allowlist and invitation record the inventory lists;
  - several security-record kinds the code writes (vault started, sessions ended, passphrase or recovery code changed; see `EVENT_KINDS`).
- The "consents kept [period counsel advises] after your account is deleted" placeholder promises something the code does not do. `Internal.accountGone` deletes the records, and the assessment admits this.
- The inventory also says MoneyLens sends security and inactivity emails through Resend. The notice says no email, which matches the code, but the inventory is stale.
- Change: add the missing items, or say "we also keep technical records of the vault's size and when it changed". Fix the inventory. Keep the placeholder visibly tied to a not-yet-built retention feature.

**4. Medium. A typo fix replaces a hash, so old agreements lose their provenance.** `src/core/consent.ts:27` and `:44`.
- `HASHES` holds one hash per `item/version/lang`, and the file comment says a typo "changes only the hash". After that edit, the hash in already-recorded rows appears nowhere in the repository. Only git history holds that text, and nothing maps the hash to a commit. CON-4 says "old document versions are kept", and the assessment says "their hashes stay". The code contradicts both for the typo path.
- A stale open tab also gets 400 "refused" (shown as consentNewer) until reload.
- The test only checks the CURRENT hash. Nothing stops someone deleting `terms/1/*` when adding v2.
- Change: allow an array of hashes per version (append only), or require a version bump for any change. Add a test that every version from 1 to CURRENT has a hash for each language.

**5. Medium. `holdCache` now waits with no timeout.** `src/web/idbcache.ts:151-154`, `:185-189`.
- Before the change, a screen that held the copy and never released it made the next screen see "taken" (shown as "another tab"). Now every later `holdCache`, including `forgetCache` (called on each "new" view), awaits that screen's `settled` forever. The person sees "working" indefinitely, with no message.
- Paths I checked that do release: the `openRoom` callers (Import, Erase, Privacy and the others) release in their cleanup, in the `!alive` branch and in the catch. Release is idempotent through `gone`. `openCache` and `Store.open` failures call `release()` and `settle()`. A non-"held" result calls `settle()` at once.
- Paths that still hang:
  - `cache.close()` throwing inside the `.then` skips `release()` and `settle()` (no try/finally), and leaks the lock.
  - Any screen that opens a room while another still-mounted screen holds one now waits instead of failing visibly. Release must come first on every path. I could not prove no such pair exists.
  - An `after` promise (the `store.flush()` passed to `release`) that never settles has the same effect. This is the same as before, but now it is silent.
- Change: wrap the release steps in try/finally. Race `before` against a timeout of about 10 s, then fall through to the lock request so the existing "taken" message appears.
- Tests: only one scenario is covered. Add cases for double release, "taken", "unavailable", `openCache` throwing, `forgetCache`, and the timeout.

**6. Medium. The documents ship with placeholders, and merging turns the gate on in production.** `legal/terms.*` sections 1, 9 and 10, `legal/privacy.*` "Your choices" and "How long".
- The operator is "[operator, decision D3]", liability is "[Counsel to draft]", and the contact for access and correction requests is a placeholder.
- Users, 25 invited at most, tick "I agree" to a counterparty-less contract and a privacy notice with no contact. I know this is deliberate (drafts, D3) and the texts say so.
- Change: confirm with Steve that this is acceptable for the beta. If not, deploy with `CONSENT` off until D3 is settled.

**7. Low. The labels for terms, privacy and disclaimers are unversioned.** `web/app/ui/Consent.tsx`, `i18n.ts` `consentTerms`, `consentPrivacy`, `consentDisclaimers`.
- What a person ticks is a label such as "I agree to the MoneyLens Privacy Notice, and to the processing it describes". The hash is of the document, not of that sentence. Import and eligibility are fine, since the label is the hashed text.
- Scenario: someone edits the label and nothing asks anyone again or records the change.
- Change: move the three labels into hashed files, or record a label version. The hash of a document the person need not open also means "as shown" is loose. That is acceptable if the assessment says so (it says "what is shown is the file").

**8. Low. The "later" path is sound, with rough edges.** `App.tsx:266`, `Consent.tsx:60-62`.
- Server side it is correct: unlock, sync, export and erase never check consent, and the next arrival asks again.
- A vault that predates this change (a tester who never agreed) gets `opening=true`. The title says "The terms have changed" and the four plain points are hidden (CON-3). There is no first-time variant for existing vault holders.
- `startOver` re-runs `arrive`, so every idle lock or erase cycle shows the screen again. Nothing records that someone chose "later". The assessment flags the counsel question, which is fine.
- Change: show the four points when the account has never agreed to anything (`given` empty).

**9. Low. Ticks are lost after reading a document.** `App.tsx:266` is `!over && view.at === "consent"`, so `Consent` unmounts when a document is laid over it and `ticked` resets.
- Not a security hole, and it errs on the safe side. But someone who reads three documents re-ticks everything, and `check-app.ts` ticks after the read, so it does not notice. Keep the ticks in `App`, or render `Consent` hidden.

**10. Low. A Windows checkout can break the hashes.** The root `.gitattributes` only has `*.sql text eol=lf`.
- With `autocrlf`, `legal/*.md` become CRLF. Hashes are over the bytes, so the test fails, and the browser check would run with a bundle whose hash is unknown to the server, so every agreement would be refused (400). Cloudflare and CI build on Linux, so production is unaffected.
- I checked in /tmp that esbuild's text loader keeps the content byte for byte, and that a UTF-8 BOM would be stripped by esbuild, so the hash would differ.
- Change: add `tools/moneylens/legal/*.md text eol=lf`. Have the test also reject a BOM or `\r` in the files.

**11. Low. DOC-5 and CON-3 at import are only half met.** `Import.tsx`.
- The accounts notice is shown, in first person ("I will import…"), as a hint with no action. The documents are not linked there (DOC-5 lists import). The first-person wording as a plain notice reads oddly. Suggest "By importing you confirm…" plus a link.

**12. Low. Cost of the read path.** `src/server/consent.ts:27` and `:55`.
- `consentTable` runs `CREATE TABLE/INDEX IF NOT EXISTS` on every `vault` and `consents` call. `consentsGiven` runs 5 queries. The rows read count toward the daily plan (LIM-1).
- Change: one `GROUP BY item` query. Run the DDL only on write, and treat a missing table as empty on read.

**13. Note. What the record proves.** `app`, `lang` and the hashes are client-asserted and the hashes are public. Anyone signed in can record agreement with no UI. First write wins, so a later agreement in a newer app version or the other language adds a row only per distinct hash and language. This is acceptable, and the assessment already says the record proves nothing about who the person is.

**14. Note. Tests do not cover several things.**
- Nothing exercises the Worker routing for `consents` and 428; the tests call `act` directly.
- Nothing exercises the Consent component sending the hash of the shown text in the shown language. `check-app.ts` only checks that a log line exists, not the recorded hash.
- There is no test that old hashes are kept, and none for two devices racing (the Durable Object serialises requests, so this is low risk).
- A test that every `i18n` and legal string avoids the PRIV-15 words exists for the legal files only, not for `i18n.ts`.

## What I checked and found sound

- **Gate placement.** The 428 comes after body validation and before `startVault`, `startWays` and `carrySpent`, inside the same synchronous `act`, so there is no TOCTOU. Repeating `vault/start` with the same vault id returns ok without the gate, which is the existing idempotence and harmless. The same call with another id gets 409. Erasing then making a vault is still gated: the record survives the erase, and a version bump asks again. `startVault` is only reachable from this action.
- **What the gate leaves alone.** An existing vault opens, syncs, exports and erases as before. The `consents` action is read-only and gated by session only.
- **Record bounds.** Items are limited to 5, with distinct items. The language is a known value, the version is a known integer, and the hash must be known for that item, version and language. The app version matches `^[A-Za-z0-9.-]{1,40}$`, and the body is capped at 4096 bytes. Writes are all or nothing inside `atomically`, so a stranger can add at most (items × languages × versions) = 10 rows and 10 log lines.
- **What each row holds.** Every CON-4 field is present: the account, item, version, hash, UTC time from the server clock, choice, language and app version. The tests assert it.
- **Hash consistency.** The test hashes file bytes against `HASHES` for all 10 texts. The app hashes the bundled string, which I confirmed byte-equal via the esbuild text loader. The shown language and the sent language both come from `getLang()`, and the sent text is `TEXTS[item][shown]`.
- **Facts in the English texts that match the code and inventory.** The 30-minute idle and 12-hour limits, the 366-day events, no email received, no AI, 7-day erasing, last-four digits, local copy and language only.
- **Prohibited claims.** None of the PRIV-15 words.
- **DOC-2 and DOC-3.** No arbitration, class waiver or review restriction; the liability clause is left to counsel. Each document says English is authoritative, in Chinese too, and the consent screen shows a zh note.
- **Chinese translation.** No meaningful drift in the five Chinese texts.
- **UI against CON-1, CON-3, CON-5 and CON-6.** Separate boxes, unticked; the four plain points first; each document one tap away; "not for me" with sign out and back; joint accounts named; Privacy and data lists the documents with when and which version was agreed.
- **Cache turn-taking, normal paths.** The next screen still opens what the last one wrote. `release` is idempotent. A "taken", "unavailable", `openCache` failure or `Store.open` failure all settle. The `openRoom` callers release in every branch read, including the unmounted-before-ready one.

## What was done about it

The author's answers, finding by finding (the commit after the first, on the same pull request).

1. **The gate fails open.** Now it fails closed: agreeing first is asked for unless `CONSENT` says "off" in those words (`gate.ts`); a setting left out or mistyped asks. The local servers of the tests and the test configurations say "off"; the browser check says "required", as wrangler.jsonc does. The settings test covers "off", "Off", "of", false, "" and nothing.
2. **The texts promise more.** The Terms (section 3), the Privacy Notice ("What we do not hold") and the first of the four points now say it as VAULT-6 does: stored encrypted, with a key that stays on the person's devices, which we do not hold; and, in a sentence of their own, that the app is code we serve, that someone who took over the service and changed it could read the records at the next opening, and that the key is only as safe as that code. In both languages.
3. **What we keep.** The Privacy Notice now lists the technical records of the vault (sizes, versions, times, the day's writes, the times of wrong passphrases), an erasing asked for, whether the account is invited, and every kind of line the security record has; it says MoneyLens sends no email; and the consents' retention says they go with the account today, counsel to advise. The data inventory is corrected on both points.
4. **A typo replaces a hash.** Hashes are now a list for each version and language, only ever added to, the one shown now last; the test checks every version from 1 to the current one has a hash in each language, and that each is a hash.
5. **`holdCache` waits without end.** It waits at most ten seconds (`TURN_WAIT_MS`), then asks for the lock and is told "taken", as before; letting go closes, releases and settles in `finally`. Tested: a holder that never lets go (the next waits, then "taken"), letting go twice (one close), and the next one having the copy once it is let go.
6. **Placeholders with the gate on.** Kept on: the gate lets in only the owner (SEC-10), so only the owner agrees to these drafts, which say they are drafts; Phase 3 asks counsel's review and D3 before anyone else is let in. Written into 1.22.
7. **The boxes' words.** Kept as they are, and the assessment now says what is agreed to: the document, whose hash is recorded; the box's words for the three documents are the app's and are not versioned.
8. **"Later".** Someone who has agreed to nothing gets the first-time screen with the four points, a vault or not; "later" stays for a vault already made.
9. **Ticks lost.** The ticks are kept by the page while a document is read, and emptied when the screen is left; the browser check ticks a box, reads the Terms, comes back and finds it ticked.
10. **Line endings.** `legal/.gitattributes` keeps them; the test refuses a carriage return or a byte-order mark.
11. **Import.** The notice says "By importing, you confirm…" and has the Terms a tap away.
12. **The read path.** One query; a missing table is read as empty, and nothing is made by reading.
13. **The record proves.** As the reviewer says; already in 1.22.
14. **Tests.** The app's own words are now checked for PRIV-15's claims too. The Worker's routing of `consent` and the gate is exercised by the browser check (CONSENT "required"), which agrees on the screen and then makes the vault through the Worker; the recorded hash of the shown text is checked on Node, against the file, through the device's own `agree`.

## Follow-up on 7d0877dd (the same reviewer)

**Approve.** Findings 1, 2, 4, 5, 8 to 12 resolved; 3 mostly (two kinds of security line were missing from the list); 6, 7 and 13 accepted; 14 partly (the Worker's routing of the gate is covered by the browser check only). Three new low points, done in the commit after:

- The ticks were emptied only by "agree" and "later": now whenever the page stands anywhere but the consent screen, so that whoever signs in next meets them unticked.
- The Privacy Notice now names the last two kinds of security line: the account's email address changed, and an erasing called off.
- The wrangler test also refuses "off". And the ten seconds' wait is written into 1.13: a screen whose last writing took longer would make the next see the copy taken, until the page is opened again.

