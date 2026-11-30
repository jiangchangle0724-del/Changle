<!-- The non-author review (SEC-9) of passkeys, pull request #1015, by Claude Sonnet 5.5, as it returned it; then what was done about it. -->

# Review of passkeys (PR #1015) — Claude Sonnet 5.5

I read the assessment (1.21, 1.9, 1.20, 1.1, Limits, section 3) and the full diff. I ran `tests/passkeys.test.ts`, `door-passkey.test.ts`, `passkey.test.ts` and `proof.test.ts` (27 pass) and `tsc --noEmit` (clean). I did not run the browser check. I also ran 31 mutations of my own in a scratch copy under /tmp. The repository tree was not touched.

## Verdict

**Approve with changes.** The authorization core is sound. Adding or removing a passkey needs an unlocked session plus a passphrase or recovery proof in the same request. `shownFor` only accepts passphrase and recovery ways, so a passkey proof cannot stand in for anything. `vault/start` and `vault/replace` cannot plant a passkey. Refusals that cost no try happen before the proof, and they write nothing. A wrong proof is counted and logged, and the log and table writes are bounded.

I found no way for someone without the passphrase or code to add, remove or use a passkey to reach the wrapper, sync or ciphertext. Skipping the WebAuthn signature is defensible. I found no high-severity issue. What needs attention before merge:
- Passkeys survive a passphrase or code replacement, and nothing tells the user.
- A benign passkey misbehaviour burns the shared passphrase try budget.
- A few client cleanup and validation gaps.
- Test boundaries that survived my mutations.
- Some assessment wording.

## Findings

1. **Medium. Replacing the passphrase or the code does not revoke passkeys, and nothing tells the user.** `replaceWay` (ways.ts) only deletes `WHERE kind = ?` of the replaced kind. The `Secrets.tsx` screens and the 1.20 and 1.21 text do not mention passkeys.
   - Scenario: someone who learned the passphrase, and holds a signed-in session, adds a passkey of their own. The owner sees it as a "passkey-added" line. The owner changes the passphrase and ends the other sessions, as 1.20 advises.
   - The attacker, who still has the mailbox, signs in later and opens the vault with their own passkey. Before this PR, that final step died once the old passphrase wrapper was gone.
   - Fix: after a replacement, the success screen should say that passkeys are untouched and link to the passkey list. Add the same sentence to 1.20, 1.21 and the section 3 open points. Optionally add a "I think a secret leaked" path that lists passkeys.

2. **Low-medium (design). Wrong passkey proofs share the account's 10-per-hour and 30-per-day counter.** Counting is consistent across `vault/unlock`, `vault/add` and `vault/remove`. But the assessment itself says some system pairs (hybrid/QR, Safari before iOS 18.4) return a different PRF answer. Each such tap is a try.
   - Scenario: a flaky passkey, tapped ten times, locks out the passphrase for the account for an hour. It also triggers `holdErase`.
   - The justification ("a wrong proof not counted would be an unbounded log line") is solvable more narrowly. Keep a separate small passkey counter, or cap passkey `unlock-failed` lines per hour.
   - If you keep one counter, say so in the UI: the "use your passphrase" copy should add "after repeated failures the passphrase is also held".

3. **Low. `Passkeys.tsx`, `failed()`, calls `forgetPasskey` for every non-retry failure that carries `made`, including `taken` and `changed`.**
   - `taken` means that credential id is already registered in the vault. Deleting it from the keychain breaks a working passkey. It is mostly unreachable, because `excludeCredentials` normally yields "exists", but the code path is wrong.
   - `changed` (404 `no-way`) is returned by `add()` before the list is consulted. If the first send succeeded, the answer was lost, and the passphrase was replaced elsewhere, a resend gives "changed". The UI then forgets a passkey that is listed.
   - Fix: do not forget on `taken`. On `changed`, check the list for the new way's id first.

4. **Low. A stale `keys` list can lead to silent replacement of a working passkey.** `make()` uses `keys` loaded at mount for `excludeCredentials`. The user handle is the constant vault id, so platform authenticators replace the earlier discoverable credential. If a synced passkey was added from another device meanwhile, this creates a new credential id and orphans the other wrapper as a dead list entry. This is a usability harm only, because the passphrase still works. Fix: call `standing()` just before `makePasskey`, or use a random per-passkey user handle.

5. **Low. Server and device validation disagree, so a proof-holder can store a passkey the device cannot open.** The server accepts any non-string `label` with `.length <= 120`: the survivor mutant `labelNotString` shows this is untested, and a number label passes. The device's `isWrapper` limits labels to 60 code points and requires a string. The server's credential regex is `[A-Za-z0-9_-]{1,1400}`, but the device requires valid base64url, which rejects lengths ≡ 1 mod 4. Only someone who already has the passphrase proof can do this, and the entry can be removed, so it is a cleanliness issue. Fix: mirror the device checks in `fits()`: label must be a string of at most 60 code points, and the credential must decode.

6. **Low. Test gaps (confirmed by mutation).** All of these passed unchanged:
   - `PASSKEYS_MOST` 10→11. The test imports the constant, so the real "ten" is not pinned, while the UI copy hard-codes 10.
   - `PASSKEY_WRAPPER_MOST` raised to 99999. No wrapper-too-long case.
   - The label `typeof` check.
   - `door.ts` `showProof` no longer checking `way.json.id === passkey`.
   - The `by.kind === "passkey"` refusals in `proveFor` and `removePasskey` (the server also refuses, so these are defence in depth).

   Everything I mutated for authorization was caught: the unlocked check on add, `AND kind='passkey'` on remove, `shownFor` accepting any kind, `relockOthers` on remove, adding wrongly relocking, `cancelErase`, the event note, try counting, the vault and params-kind checks, `taken`, `full`, the credential regex and max, PRF length, `prfInput`, UV required on create and get, `excludeCredentials`, the answering-credential check, and hashing of the remove proof. I did not re-run the PR's own 18 mutants, but my set overlaps heavily and agrees.

7. **Low. Device-side secret handling.**
   - `Proved.by` (the passphrase or code as a JS string) sits in React state across the passkey prompt, which can take up to 120 seconds. Strings cannot be wiped. The assessment says the page holds "the wrapper"; it should say it holds the secret too. The "Memory" limit already covers this in general.
   - `prf.fill(0)` is skipped if `passkeyWay` throws, and in `Unlock` if `open` throws. There is no try/finally, and `busy` stays true after a throw.
   - If the component unmounts after `makePasskey` (the `alive` check), the credential is orphaned and never forgotten.
   - The held proof is a bearer value, as it is for the other ways.

8. **Note. Assessment wording is slightly too strong or incomplete.**
   - "An authenticator's PRF with checking is another function than without" is true for CTAP hmac-secret (CredRandomWithUV versus WithoutUV). Platform passkeys (iCloud Keychain, Google Password Manager) rely on the OS enforcing `userVerification: required`.
   - Limits says "face or finger check". On iOS and Android the device passcode also satisfies user verification. A thief with the phone, a shoulder-surfed passcode and the long-lived signed-in session opens the vault without the passphrase. This is "the device's lock", as stated, but the passcode fallback deserves a sentence.
   - Section 3 should add findings 1 and 2.
   - Skipping the signature also drops per-login freshness: the proof is a static bearer, like the passphrase proof. A captured request is replayable by someone who has a session. This is acceptable because the wrapper is useless without the PRF, but write it down.

9. **Note. `rpId = location.hostname`.** In production this is the dedicated host `money.changle.ca` (wrangler.jsonc), so sibling pages on changle.ca cannot ask for the credential. No code pins it, though. A workers.dev or preview host would mint passkeys bound to the wrong RP ID, which then cannot open on production. Pin the RP ID to the configured origin, or at least refuse other hosts.

10. **Note. The `vault` listing shows credential ids, labels and times to any signed-in session, including a mailbox-only stranger with a locked session.** Credential ids are not secret in WebAuthn, but this is new metadata. The assessment says it; 1.9 or the limits should list it. `hints: ["client-device"]` on create steers away from security keys, which is a functional choice.

## What I checked and found sound

- **Authorization order in `account.ts`.** Checks run in this order: body, `vaultHeld` (404 or 409), `isUnlocked` (423), then `addWay` or `removeWay`, all inside `db.atomically`. The event line, the `cancelErase` and the try insert commit together. A wrong proof returns normally, so the try row persists.
- **Pre-proof refusals.** Bad way, taken, full, no-passkey and no-way all happen before `prove`. They cost no try, write nothing and leak only what the listing already shows.
- **Bounds.** Passkeys are limited to ten. `tries` is capped at 30 per day, because nothing is inserted once the count is full. Events are capped at 500 per kind. There is no unbounded write path.
- **Separation from the other ways.** `vault/start` rejects kind `passkey` through `fits(..., "start")`. `replaceWay` requires `isKind(next.kind)` and deletes only its own kind. `paramsOf` by kind never returns a passkey.
- **Body sizes.** A worst-case add body (1,364-character credential, 60-character label) is about 2.1 KB, under both the 2,048-character wrapper cap and the 4,096-byte limit. `passkeysOf` parses only `fits`-validated JSON that the server itself stringified.
- **Lost answers.** Resending an add hits `bad-way` before the proof, so it neither burns a try nor misreads, and `listed()` settles it. Resending a remove gets `no-passkey` (404) before the proof and returns success. `locked`, `offline` and `unknown` are mapped sensibly.
- **Remove.** It locks other sessions and records `opened_before`. Add does not relock. Both call off an erasing on a right proof, as `replace` does.
- **Key separation.** The proof's HKDF `info` (`moneylens/v1/proof/passkey/<vault>`) differs from the wrapping `info` (`.../passkey/<vault>`). A server that chooses the proof salt gets nothing useful from it.
- **Crypto and WebAuthn choices.**
  - Opening with a passkey checks `isProofParams` kind, the returned id and the answering credential against the server's list.
  - A missing PRF shows nothing to the server.
  - The 32-byte length is enforced, and key copies are zeroed in `proofOf`.
  - UV is required on both create and get.
  - A fixed PRF input is fine: it is bound to the vault id, the browser domain-separates it, and it makes one `allowCredentials` request work for any passkey.
- **Copy.** Chinese and English strings are present for every new key. The text is not misleading about the passphrase and code still being needed ("the passphrase and the recovery code still open the vault, so keep them safe").
- **Assessment accuracy.** 1.21's limits, the add and remove flows, the events and the "Tested" list match the code. I found no claim in 1.21 that the code contradicts, apart from the wording in finding 8.

## What was done about it

The author's answers, finding by finding (commit after the first, on the same pull request).

1. **Passkeys survive a new passphrase or code.** Kept, and said: the screen that confirms a new passphrase or code now says how many passkeys the vault has, that the change did not touch them, and to take away any the owner does not know, with a button to the list (`Secrets.tsx`; the passkeys screen takes its place in the history, so back is Privacy and data). Taking them all away with every change was weighed and not done: it would take the owner's own every time. Written into 1.20, 1.21 ("After a new passphrase or code") and section 3. The browser check makes a new recovery code with a passkey there and follows the button.
2. **A misbehaving passkey spends the shared count.** One count kept (one rule for every proof, no unbounded log), and the opening screen now offers a passkey only until its proof is turned away once; then it asks for the passphrase. A count of its own for passkeys is in section 3.
3. **`forgetPasskey` on `taken` and `changed`.** Not on `taken` any more. `add()` now settles `changed` (404 `no-way`) from the list as it does `locked`: listed, it is done; not, it is changed, and then the passkey is forgotten.
4. **A stale list for `excludeCredentials`.** The list is asked for again once the passphrase is proved, just before the passkey is made (not between the tap and `create`, which Safari would not allow).
5. **Server and device disagree on a label and a credential.** `fits` now checks them as `isWrapper` does: a label is a string of at most 60 characters (120 UTF-16 units), a credential is base64url that decodes.
6. **Test gaps.** Tested now: ten pinned; a wrapper too long as a whole; a label that is a number, an array, 61 characters of any script; a credential of five characters; the device refusing an answer about another way than the passkey asked for; `removePasskey` with a passkey's secret asking nothing; `add()` settling `changed` both ways. Each of the reviewer's surviving mutants, run again in a scratch copy, is caught.
7. **Secret handling on the device.** The making step is now one `try/finally`: the PRF's bytes are cleared, `busy` is reset, and a passkey made and not sent is forgotten, whether a step fails, throws, or the screen is left. The opening screen clears the bytes in `finally` too. The assessment now says the page holds the typed secret and the wrapper between the two taps.
8. **Wording.** 1.21 now says that the PRF differs with and without checking for a security key, while for platform passkeys the system insists on the check and the phone's passcode passes it; Limits names the passcode; the missing freshness of a proof (a bearer value, as the passphrase's) is written down.
9. **RP ID.** Not pinned in code: the server refuses every request whose origin is not its configured one (1.8), so a passkey can only be added on the app's own origin. Written into 1.21.
10. **Metadata in the list.** Written into 1.21 and Limits: a session that has not opened the vault is told which passkeys there are, their devices' words and their dates.

## Follow-up on 94c7f33d (the same reviewer)

**Approve.** Findings 1, 3 to 8 and 10 resolved; 2 partly (a passkey that answers wrongly still spends one try for each opening screen it is offered on; a count of its own is in section 3, accepted); 9 accepted. Its seven mutants of the fixes, rerun in a scratch copy, each fail a test. Two new low points, both done in the commit after:

- (a) After a new passphrase or code, when the server does not say how many passkeys there are, the warning was skipped. Now it is said in general ("changing the passphrase or the recovery code doesn't touch the passkeys"), with the button to them.
- (b) On the passkeys screen, the list asked for again after the proof could fail (signed out, the vault gone, no answer) and the screen still went on to make a passkey. Now it stops there.
