# Opening the vault with the changle.ca sign-in (D1′)

## The decision

On 2026-12-03 at 20:19 Steve had forgotten both his passphrase and his recovery code, asked for his vault to be
erased, and wrote: 「这个太难记了，改成需要密码或者邮箱验证码」 ("this is too hard to remember; make it a password or
an email code"). He was shown the trade-off (if a code opens the vault, the server has to be able to reach its key,
and "the site's operator cannot read it" stops being true) and chose 「邮箱验证码直接打开」: signing in to changle.ca
(whose sign-in is by an emailed code) opens the vault, with no passphrase and no recovery code. The server keeps the
key. The privacy wording, the intro page and the terms change with it, and the change gets a new security review.

D1 was "A. Encrypted vault: records are encrypted in the user's browser; the server keeps ciphertext only". It is now
**A′: records are still encrypted in the browser and kept as ciphertext, and the server also keeps each vault's key,
encrypted under a key of its own kept apart from the records, and gives it to a signed-in session of that account.**
The operator can therefore read stored records. Nobody loses a vault by forgetting a secret, because there is none.

## What stays as it is

- Statements are read in the browser; the files never leave the device (IMP-1).
- Records are encrypted on the device with the vault's key before they are sent, in the same chunks, and synced as
  now (VAULT-1's first half, VAULT-2 to VAULT-4).
- Sign-in by handoff from changle.ca, sessions (30 minutes idle, 12 hours at most), the gate, consent, the rate
  limits and the day's writes, devices and records, erasing at once with the vault open, the account-deletion wait,
  the weekly sweep, closing.

## What changes

### The server keeps the key

- A new kind of way in, `account`. When a vault is made, the device sends the vault's key (32 random bytes, made on
  the device as now) with `vault/start`, over TLS. The server encrypts it with AES-GCM under the **server key**, with
  the vault's id and the account's id as additional data, and keeps the result in the `ways` table (kind `account`).
  The key itself is never stored, logged or sent anywhere else.
- The **server key**: 32 random bytes made by the Registry Durable Object the first time one is asked for, and kept
  in its own storage, apart from every vault's records. A vault's Durable Object asks the Registry for it (a call
  between objects, kept in memory for the object's life). It is never logged, never in a response, and never in the
  repository. No Cloudflare secret is added (wrangler.jsonc says "No secrets", and none is needed: the two stores
  are separate, which is what the key is for).
- `vault/open`: a signed-in session of the account whose vault it is gets the key back, and the session counts as
  unlocked from then on, as after a right proof. It is counted in the day's writes like `vault/unlock`, noted in the
  records as `unlocked`, and it does **not** call off an erasing (nothing was shown that only the person has).
- `standing` (the session's answer) lists the `account` way like the others, so the device knows how to open.

### The device

- Making a vault: the key is made as now; the device sends the `account` way only. No passphrase, no recovery code,
  no passkey.
- Opening: after sign-in, if the vault has an `account` way, the device asks `vault/open`, imports the key and opens
  the vault as after an unlock. The person does nothing: the home appears.
- No locking: the app no longer locks itself after 15 idle minutes, and the "lock" control goes. The session itself
  still ends after 30 idle minutes or 12 hours; then the app signs in again through changle.ca (no code while
  changle.ca still has the person signed in). "Sign out" stays.

### Vaults made before (passphrase ways, no `account` way)

Only Steve's exists, and it is waiting to be erased on 2026-12-10. The app no longer has a passphrase screen, so such
a vault can't be opened. It gets one screen: it says the vault was made with a passphrase, that this version opens
vaults with the sign-in, and offers to erase it now and make a new one (typed confirmation, as the erase screen has).
The server allows that erase to a signed-in session of the account when the vault has no `account` way: under A′ the
account is what opens a vault, so the account may erase one it can't open. (`vault/erase` for a vault with an
`account` way still wants the session unlocked.)

### Gone from the screens

The passphrase and its gauge, the recovery code and its card, passkeys (adding, removing, opening with one), changing
either secret, the "forgot both: erase in 7 days" path, and the known-device token. The server code for them stays for
now, unused by the screens; taking it out is a later clean-up with its own review.

### Wording (VAULT-6′)

Allowed: zh 「存下来的账是加密的。钥匙由服务器另外保管，只在你登录以后用来打开你的账。我们不看你的账。」 en "What is stored
is encrypted. The key is kept by the server, apart from the records, and is used only to open them once you have
signed in. We don't look at your records."

Not allowed any more: that the key stays on the device, that the operator cannot read the records, that a lost
passphrase loses the data. Still not allowed: "zero knowledge", "impossible to access", "bank-level security".

The privacy notice also says plainly that the operator could open a vault, that no tool to do so exists, and that the
code is public. The terms lose the passphrase and recovery code. Their text changes, so their hashes change and
everyone agrees again (CON-1).

## The threat model, what moves

| Threat | Before (A) | Now (A′) |
| --- | --- | --- |
| A copy of the stored data | Ciphertext and wrapped keys; a passphrase has to be guessed offline | Ciphertext and the key encrypted under the server key; the server key is in another store. Someone with both stores (for example the Cloudflare account) reads everything |
| Someone gets into the changle.ca account (its email) | Still needs the passphrase | Opens the vault. The sign-in's own limits, the session's 30 minutes and 12 hours, and "devices and records" are what protect it |
| The operator | Can't read | Can. Said in the privacy notice; no tool for it; the code is public |
| Changed code served to the browser | Reads the vault next time it is opened | The same |
| Forgetting | Loses the vault | Nothing to forget; losing the email account is losing the way in |

## Tests

- Server: the `account` way is kept encrypted (the stored row never contains the key's bytes, as text or base64);
  `vault/open` gives the key to a signed-in session of the account and nobody else, and unlocks that session only;
  the server key is made once and the same afterwards; an erased vault can't be opened; a vault with no `account`
  way can be erased by a signed-in session at once, and one with an `account` way still needs the session unlocked;
  `vault/open` is counted in the day's writes.
- Device: making a vault and opening it again through a test server gives the same records.
- Browser check: a new vault is made without a passphrase; reloading opens it by itself; signing out and in opens
  it; an old vault (made through the old API in the check) shows its screen and can be erased and started again; no
  screen asks for a passphrase, a recovery code or a passkey.

## Who does what

Codex writes the code (card C38). Claude reviews it as the non-author (SEC-9), with a second look at the server half
by another model, and writes the wording of the privacy notice, the terms, the intro page and the requirements.
They go live together.
