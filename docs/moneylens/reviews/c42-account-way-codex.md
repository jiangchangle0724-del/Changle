# C42 · Account opening after C39

**Verdict — approve.** The server follows the post-C39 design. One historical response name needs clarification. No change to the implementation is recommended.

I reviewed main at `d68c2aa7` against [D1′](../account-key.md) and [the assessment](../security-assessment.md) §§1.24–1.25, using §1.11 for pending erasure. I used the root instructions, MoneyLens and task READMEs, the [C38](c38-account-key-claude.md) and [C39](c39-retire-secrets-claude.md) reviews, and the existing account and platform tests. I traced the calls in `tools/moneylens/src/server/{registry,worker,ways,account,erase}.ts`. Where C39 explicitly retires a C38 rule, §1.25 governs.

## Finding 1 — note · Missing account way

In `src/server/account.ts`, `acted` handles `vault/open` for a signed-in session naming the current vault. With no account way left in the fixture, the response is `409 another-vault`. Section 1.24 still names `409 old-vault`. C39's review records the consolidation, §1.25 promises only 409, and the app README lists the current name. No key is returned and the locked reader still cannot erase. A new vault cannot be started in this state.

Add a sentence to §1.25 recording that C39 folded the old reason into `another-vault`. Keep the shared response. The test marked `finding 1` checks the earlier spelling so the difference remains visible.

## Evidence

- **Server key.** In `registry.ts`, `serverKey` reads or creates one 32-byte row in a synchronous transaction. The only Registry key call in `worker.ts` is from `VaultDO.serverKey`. Its cached promise imports a non-exportable AES-GCM key and clears the RPC buffer in a finally block. The test counts random draws and RPC calls, checks the separate databases, enumerates Internal methods and compares route responses. The public dispatcher uses an action list. Internal offers account notices and a count. Neither returns the Registry key.
- **Sealing.** In `ways.ts`, `accountBytes` round-trips standard base64. The tests check lengths and pad bits, independently decrypt a 48-byte sealed value with the JSON array `["moneylens/account/v1", account, vault]`, compare fresh 12-byte IVs and observe the cleared Web Crypto input and output buffers. A changed ciphertext fails authentication. A malformed wrapper through VaultDO yields a generic 500 and logs the error class. The clearing guarantee applies to the mutable buffers, not immutable JavaScript strings.
- **Release.** In `worker.ts`, `VaultDO.fetch` checks the session before reading the body. In `account.ts`, preparation leaves SQLite's change counter alone. After the wait, `act` and `acted` run synchronously. Tests independently vary the session, account, gate, named vault, way id and wrapper, then check erasure and recreation under the same vault id. Only a successful open returns the key, marks the requesting session, records `unlocked` and spends a write. The tests check the cap and sample other replies. I also read the response and logging branches for key material.
- **Erasure.** Immediate erase and cancellation require an unlocked session. Opening leaves a pending request intact. The tests check the full sign-in window and an account hold extending the deadline, an alarm just before and at that deadline, cancellation, and a due erase taking precedence over a prepared open.
- **Retirement.** The local workerd test runs the Worker with stand-in limiters, checks an active route as a control and compares status, headers and body for all six retired actions against an unknown action. Start accepts a single account way. The database and crypto checks use invented in-memory fixtures. No deployed service or production data was used.
