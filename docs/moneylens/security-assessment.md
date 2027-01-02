# MoneyLens security assessment

Version 0.59, 1 January 2027 / 版本 0.59，2027 年 1 月 1 日 (0.54 is of a change still under review / 0.54 是还在审的改动)。It records the choices the requirements leave to this document
([`docs/moneylens.md`](../moneylens.md): VAULT-2, VAULT-6, VAULT-7) and grows with the code. So far
it covers the vault's cryptography, which is the only security-sensitive code that exists
(`tools/moneylens/src/vault/`). Sessions, the handoff, sync, the allowlist and the content security
policy are added here as they are built. The threats are in [`threat-model.md`](threat-model.md).

This describes a design and its limits. It is not a statement that the product is secure, and it
has had the independent review SEC-15 asks for before Phase 3 (a second model, December 2026:
`reviews/sec15-independent-gemini.md`), not yet the review by a qualified person or firm it asks
for before Phase 4. Versions 0.2 to 0.5 follow
the rounds of SEC-9 review of the vault code (pull request #653), which changed the format before
any vault existed. After the first: wrappers are tied to their vault, the passphrase
normalization folds what phone keyboards rewrite, and the recovery code carries a check. After the
second: the normalization folds compatibility forms first and gives the same result when applied
twice, unlocking can tell a record for another vault from a wrong secret, and the passphrase floor
no longer turns away what password generators make (measured in 1.4). After the third: the
normalization also folds the quotation marks of other languages, the wave dash, and any run of
hyphens and dashes; and keyboard runs typed three keys at a time are patterns. The fourth round
approved the code, and recommended dropping more of the characters nobody sees while the format
could still change, which was done. The fifth approved that last change, and the code was merged
as it then stood (commit `0b03c720`). Version 0.6 changes no code: it writes the format down byte
for byte (1.1) and lists exactly what the normalization changes (1.4), so that both can be checked
against this document by someone who has not read the code. Version 0.7 records that check: another
vendor's model wrote a reader from this document alone, opened the stored vault with it three ways
and then reviewed the code ([`reviews/vault-second-opinion.md`](reviews/vault-second-opinion.md),
pull request #692). It approved the format and the code, and found one thing to fix in the code
(a new recovery code's bytes were not cleared when wrapping failed part-way; fixed in #727, written
by that model and reviewed here) and one number this document named without stating (1.2, now
stated).
Version 0.8 adds how records are packed, kept on a device and brought into line with the server
(1.6), and what a device can and cannot notice when the server's copy goes back (section 2).
Version 0.9 follows the second round of the review of 1.6: a record found in more than one chunk
is no longer moved, the answer to a push is believed only if it answers that push, and every
request has a time limit. The third round approved the layer as 0.9 describes it. Version 0.10
follows that round: the one thing it found is fixed (a doubled record was not always read with
its latest copy's time), and one more way a field can come back is written into 1.6. Version
0.11 adds the server's own code for the two calls of sync (1.6, "The server's code"). Version
0.12 adds sessions and what a request has to show (1.7). Version 0.13 adds the Worker and the
Durable Objects around all of it: a request's way in, the gate, and sync as it travels (1.8).
Version 0.14 follows the review of 1.8: a sign-in and a notice from the accounts service are put
in order ("A sign-in and a notice at the same time"), and signing in is one transaction. Version
0.15 adds where the wrapped keys are kept and what a device has to show to be given one (1.9).
Version 0.16 adds the app's pages as far as the door: what the browser is handed and what it
keeps, the order a vault is made in, the three ways it locks, and the main site's page that
sends a signed-in browser over (1.10). Version 0.17 follows the review of the door
([`reviews/door.md`](reviews/door.md)): one machine's IPv6 addresses are counted as one (1.8), a
sign-in starts only at a press on the app's own page (1.10), wrong proofs are kept apart in the
events log (1.8), an unkept vault's key is dropped after fifteen quiet minutes (1.10), and four
sentences that the code did not keep are corrected (1.8, 1.9, 1.10). Version 0.18 records the
first deployment: since 27 November 2026 the Worker answers at money.changle.ca, with the gate
open to the owner's account alone (1.8, "What the first deployment showed"). Version 0.19 adds
what was seen once the gate was open: who is let in, the limiter limiting, and two things
Cloudflare adds to the pages of the zone. Version 0.20 adds the screen on which an account's
owner sees who is in it: the devices that are signed in, which of them have opened the vault,
what has happened, and wrong proofs apart from everything else (1.10). For it the server says
which sessions are unlocked and which have opened the vault since they signed in, and always
answers with the newest wrong proofs (1.8, 1.9), and what the owner is shown of someone
guessing is written as it now is (1.9). The review of that screen
([`reviews/devices.md`](reviews/devices.md)) found that "vault locked" was said of a device
on that device's word alone, and "no other device" over a list that could show one: the first
is why the server now notes which sessions have opened the vault, and the screen says that
and never "locked". Its second look approved that, and found that what a device did is shown
only while its session lasts and its line is among the newest fifty: a device that opened the
vault can sign out and be off the screen in a few hours (section 3, to settle before anyone
but the owner is let in). Version 0.21 adds erasing a vault (1.11): at once with it open, in
seven days without it, called off with it open, and the screens for it. With it, the events log
keeps each kind of line apart, and shows the lines a person must not miss whatever came after
them, which settles the second look's finding 3 (1.8). Version 0.22 follows that slice's review
(the reviewer was the author's own model, which the review states first): whoever holds only the
mailbox could keep the owner out by filling the count of wrong proofs until the vault was
erased, so an erasing now waits for seven days in which nobody was kept out, and a right proof
calls it off (1.11); a vault that is gone is said to be, before "locked"; and each line written
tidies only its own kind (1.8). Version 0.23 adds the import page (1.12), and confirms the
recovery window (BAK-3, 1.12). Version 0.24 fixes what the review of the import page and the
third look at erasing found (1.11, 1.12). Version 0.25 fixes what the review of those fixes found,
and moves the readers into a worker of the page's own (1.11, 1.12). Version 0.26 adds the
transactions screen (1.13), and fixes the two things the review of 0.25 found (1.12). Version
0.27 adds a line split, a line entered by hand and the same line twice to it (1.13). Version 0.28
adds the overview (1.14) and takes the transactions screen's slowness for large vaults away (1.13).
Version 0.29 adds export and the Privacy and Data page (1.15). Version 0.30 adds the demo (1.16).
Version 0.31 adds budgets (1.19). Version 0.34 adds a new passphrase and a new recovery code (1.20). Version 0.35: answers are not to be
rewritten on the way (1.8). Version 0.36 adds passkeys (1.21). Version 0.37 adds agreeing before
use (1.22), and corrects what 0.36 still said of the accounts service's binding: it has been live
since 27 November, and deleting an account waits seven days since 29 November (#1017). Version
0.38: what the main site does to keep an account out reaches MoneyLens (`accountHeld`,
`accounts-requests.md` item 5), and puts an erasing off as what is done here does (1.11). Version
0.39 adds closing MoneyLens (1.23), and what the independent review before Phase 3 changed: a
day's count of writes (section 3), and a count of wrong proofs for each device that has opened
the vault, apart from the strangers' (1.9, card C35). Version 0.40 records D1′ (1.24): the
changle.ca sign-in opens the vault and the server keeps its key, which changes what this
document's first sections promise for every vault made from 3 December 2026 on.
Version 0.41 records that the passphrase, the recovery code and passkeys were taken out (1.25,
card C39): sections 1.2 to 1.5, 1.9, 1.20 and 1.21 describe code that is gone, and stay as the
record of what was there and how it was tested.
Version 0.42 adds both explicit rollback recovery choices (1.26, C50), reviewed under SEC-9 on #1509.
版本 0.42 加入回退后的两条明确恢复出路（1.26、C50），SEC-9 审查记录在 #1509。
Version 0.43 adds anonymous usage counts, feedback and the owner page (1.27, C56), reviewed under SEC-9 on #1581.
Version 0.44 adds the optional survey, personal deletion and aggregate owner totals (1.28, C57). Reviewed under SEC-9 on #1583 (Claude, non-author), with fixes: a count never holds back deletion, the alarm or a save, and the owner sees a question's totals from 5 answers. / 版本 0.44 增加选填问卷、个人删除和后台合计（1.28，C57）；已在 #1583 由 Claude 作为非作者按 SEC-9 审查并修正。
版本 0.43 加入匿名的功能用量、提意见和后台页（1.27、C56），SEC-9 审查记录在 #1581。
Version 0.46 replaces only the report method (1.30, C59); reviewed by Claude under SEC-9 on #1596. C49 uses the next free numbers, now 0.48 / 1.32.
版本 0.46 只替换出数方法（1.30、C59），Claude 已在 #1596 按 SEC-9 审过；C49 留用 0.48 / 1.32。

Version 0.45 adds the opt-in anonymous spending statistics (1.29, C58). Reviewed under SEC-9 on #1587 (Claude, non-author), with one fix: someone who leaves leaves no change marks under their revoked id, and a cell never shown keeps none at all.
版本 0.45 加入自愿参加的匿名消费统计（1.29、C58），SEC-9 审查记录在 #1587，修了一处：退出的人在变动记录里不再留着被撤销的编号，从没显示过的组合什么都不留。

Version 0.47 adds research consent version 2 and current-version-only releases (1.31, C60), reviewed under SEC-9 on #1614.
版本 0.47 加入统计第 2 版同意及只纳入当前同意的发布（1.31、C60），SEC-9 审查记录在 #1614。

Version 0.48 retires waiting erasure (1.32, C49) and caps queued erasure confirmations at three per account in any rolling 24 hours (a fourth erasure still erases, without a letter). Written by Codex; reviewed under SEC-9 on #1494 (Claude, non-author).
版本 0.48 退役等待清空（1.32、C49），每个账号滚动 24 小时最多排入三封清空确认信；第四次仍照常清空，不排信。Codex 写，Claude 作为非作者按 SEC-9 在 #1494 审过。

Version 0.49 adds the inbox (1.33): statements sent by email or from the iPhone share sheet, sealed on arrival to a key only the vault holds. Written by Claude; reviewed under SEC-9 on #1794 (Antigravity, Gemini Neon), its seven findings fixed there; its second look found them fixed, and one more (low) fixed as it said.
版本 0.49 加入收账单（1.33）：用邮件或 iPhone 分享菜单发来的账单，一到就用只有保险库才有的钥匙封好。Claude 写，Antigravity（Gemini Neon）作为非作者按 SEC-9 在 #1794 审过，七条意见都改了；复查确认都改好，又提了一条小的，也照它说的改了。

Version 0.50 adds exchange rates and lines written down by hand (1.34): one public route, and one more thing kept in the
browser, neither with anything of a person's records in it. No sign-in, session, encryption or sync code changes.
版本 0.50 加入汇率和手记的账（1.34）：多一条公开的路，浏览器里多存一样东西，都不带任何人的账。登录、会话、加密、同步的代码没有动。

Version 0.51 adds bills read off pictures (1.35): a worker that runs WebAssembly under a policy of its own and can fetch
nothing but the app's files. The page's policy is as it was, and no sign-in, session, encryption or sync code changes.
版本 0.51 加入从截图读账单（1.35）：多一个在后台认字的 worker，只有它能运行 WebAssembly，除了应用自己的文件什么都取不了。页面的安全策略没有变，登录、会话、加密、同步的代码没有动。

Version 0.52 adds Excel workbooks and zips, opened with their password where they have one (1.36), in the readers' worker
as it is: no policy, no request and nothing kept that was not before.
版本 0.52 加入 Excel 表格和压缩包（1.36），要密码的用密码打开，都在原来读文件的 worker 里：安全策略、请求、留下的东西都没有变。

Version 0.53 adds the flowers (1.37): the person's months and year drawn on a canvas with WebGL, and a picture of a
month's or the year's they can keep or send. No policy, no request and nothing kept that was not before.
版本 0.53 加入花（1.37）：每个月和一整年用 WebGL 画在画布上，一个月或者一年的那朵花可以存成图或者发出去。安全策略、请求、留下的东西都没有变。

Version 0.55 lets the inbox take the other kinds of statement the app reads (1.33, "What is taken"): Excel, CSV and OFX
files, and zips as the payment apps mail them. The server goes by a file's first bytes, and by its name too where it came
by email and the bytes alone do not settle it. It unpacks nothing, and a zip's password never reaches it.
版本 0.55（1.33）：收账单的邮箱也收 Excel、CSV、OFX，和支付宝、微信发来的压缩包。服务器看文件开头几个字节，邮件里认不准的再看文件名；什么都不解开，压缩包的密码也不经过它。

Version 0.56 adds payments written down as they are made (1.39): a second way in without a session, for the notices an
iPhone passes on, with a secret of its own; what is of no payment is not kept, what is of one is sealed as a statement is.
版本 0.56 加入付款时自动记一笔（1.39）：iPhone 把付款通知转过来，多一条不用登录就能进来的路，凭它自己的一个密钥；不是付款的不留，是付款的和账单一样封好。

Version 0.57 adds trips (1.40): where somebody has been, worked out on the device from the lines they have, and a map drawn
from what the app carries. No request, no permission and no store is added; no sign-in, session, encryption or sync code changes.
版本 0.57 加入旅行（1.40）：在设备上从已有的流水里看出去过哪，地图用应用自带的数据画。没有多发请求、没有多要权限、没有多存一处；登录、会话、加密、同步的代码没有动。

Version 0.58 adds a shop's receipt photographed for a line entered by hand (1.41), read as a bill's picture is (1.35). No
request, no policy and no store is added; no sign-in, session, encryption or sync code changes.
版本 0.58 加入拍小票记一笔（1.41），跟账单的图一样在设备上认（1.35）。没有多发请求、安全策略没有动、没有多存一处；登录、会话、加密、同步的代码没有动。

Version 0.59 adds what is copied off a bank's own page and pasted (1.42), read in the readers' worker as a file is. The
clipboard is looked at only when the person pastes or asks for it. No request, no policy and no store is added; no sign-in,
session, encryption or sync code changes.
版本 0.59 加入从网银页面上复制、粘贴进来的流水（1.42），跟文件一样在读取用的 worker 里读。只有人自己粘贴、或者点了那一行，才看一眼剪贴板。没有多发请求、安全策略没有动、没有多存一处；登录、会话、加密、同步的代码没有动。

## 1. The vault

### 1.1 What is used

Everything is the browser's own WebCrypto (`crypto.subtle`, `crypto.getRandomValues`). There is no
cryptographic library and no home-made algorithm. The page's content security policy therefore needs no
`'wasm-unsafe-eval'` (the worker that reads pictures has it, in a policy of its own: 1.35).

| Purpose | Algorithm | Parameters |
|---|---|---|
| Encrypting the vault's contents | AES-256-GCM | One 256-bit vault key per vault. A fresh 96-bit random nonce for every seal. 128-bit tag. Authenticated with it: the format and its version, the vault's id, the chunk's id and the chunk's type |
| Wrapping the vault key | AES key wrap (RFC 3394), 256-bit wrapping key | One wrapper per way in: passphrase, recovery code, each passkey |
| Wrapping key from the passphrase | PBKDF2-HMAC-SHA-256 | 600,000 iterations. The salt is the format and version, the word "passphrase", the vault's id, then 32 random bytes per wrapper. The passphrase is normalized (1.4) and encoded as UTF-8 |
| Wrapping key from the recovery code or a passkey | HKDF-SHA-256 | The secret's bytes as input, a 32-byte random salt per wrapper, and `info` naming the format and version, the use and the vault's id (`moneylens/v1/recovery/<vault id>`) |
| Recovery code | 160 random bits | Crockford base32: eight groups of four symbols, then two check symbols (the 32 symbols as a base-32 number, modulo 1021). Shown once |
| Identifiers (vault, wrapper, chunk, record) | 128 random bits | URL-safe base64, 22 characters, one spelling per value |

A sealed chunk is one blob: a version byte (`1`), the 12-byte nonce, then the ciphertext with its
16-byte tag. A wrapper is a small JSON record: version, its own id, the vault's id, the kind, the
derivation and its parameters, the salt, and the 40-byte wrapped key.

**The format, byte for byte**, so that a vault can be read without this code. Strings are UTF-8;
`<vault>` is the vault's id as it is stored.

- Wrapping key from the passphrase: PBKDF2-HMAC-SHA-256, 256 bits out. The password is the
  normalized passphrase (1.4). The salt is `moneylens/v1/passphrase/<vault>`, one line feed
  (0x0A), then the wrapper's 32 salt bytes. The iterations are the wrapper's `iterations`.
- Wrapping key from the recovery code: HKDF-SHA-256, 256 bits out. The input is the code's 20
  bytes, the salt is the wrapper's 32 salt bytes, and `info` is `moneylens/v1/recovery/<vault>`.
- Wrapping key from a passkey: the same, with the 32 bytes the passkey's PRF extension returns as
  the input and `moneylens/v1/passkey/<vault>` as `info`.
- The vault key: the wrapper's 40 `wrapped` bytes, unwrapped under the wrapping key with AES key
  wrap as RFC 3394 gives it, default initial value.
- A sealed chunk: byte 0 is 0x01; bytes 1 to 12 are the nonce; the rest is the AES-256-GCM
  ciphertext followed by its 16-byte tag. The additional authenticated data is `moneylens/v1`, a
  line feed, the vault's id, a line feed, the chunk's id, a line feed, the chunk's type. A type is
  1 to 32 lowercase letters, digits and hyphens, starting with a letter.
- A recovery code's 20 bytes: its first 32 symbols, in the alphabet
  `0123456789ABCDEFGHJKMNPQRSTVWXYZ`, are five bits each, the most significant first. The last
  two symbols are the check: that 160-bit number modulo 1021, written as two symbols (the
  remainder divided by 32, then the remainder modulo 32).
- In a wrapper record, `salt` and `wrapped` are URL-safe base64 without padding, and `kdf` is
  `pbkdf2-sha256` or `hkdf-sha256`.

What a wrapper's fields are worth: the vault's id, the kind, the iteration count and the salt all
go into making the wrapping key, so a wrapper in which any of them was changed does not open, and
a vault id that did open can be believed. The wrapper's own id, its creation time, a passkey's
credential id and its label are bookkeeping. Nothing authenticates them, and the server could
change them; the worst that does is mislabel a way in.

### 1.2 Why PBKDF2 and not Argon2id

VAULT-2 allows either. PBKDF2 was chosen for the first release:

- It is in WebCrypto, so it adds no dependency and no WebAssembly to the origin that holds an
  unlocked vault, and the content security policy stays at its strictest. Supply chain is threat 6.
- The iteration count is the figure OWASP's Password Storage Cheat Sheet gives for
  PBKDF2-HMAC-SHA-256, 600,000, checked on 19 November 2026. The same sheet prefers Argon2id where
  it is available, because PBKDF2 is not memory-hard and is cheaper to attack on graphics cards.
- What makes up the difference is the passphrase floor (1.4), and a passkey as the main way in
  where the browser supports one (ARCH-7): a passkey's secret is random, so it cannot be guessed.

Moving to Argon2id later does not re-encrypt anything: it is a new wrapper for the same vault key,
made the next time the user types the passphrase. Three numbers govern the count. New wrappers are
written at `PBKDF2_ITERATIONS`; that is the one to raise when guidance rises. `PBKDF2_FLOOR` is the
least a stored wrapper may claim, and it must never be raised above the lowest count ever written
to a real vault, or those vaults stop opening. `PBKDF2_CEILING` (2,000,000) is the most, because
the count comes from storage and should not be able to stall a phone. In numbers: a version 1
wrapper is accepted when its count is a whole number from 600,000 to 2,000,000, both included
(`PBKDF2_FLOOR` is 600,000 today, the only count ever written). Raising what new wrappers are
written at does not raise the floor. The count is reviewed
whenever the cheat sheet changes it and at each phase gate.

### 1.3 The key's life (VAULT-3, VAULT-7)

- Made in the browser when the vault is set up, with the platform's generator.
- In use, it is a key object that cannot be exported; sealing and opening refuse any other. It is
  never written to storage unwrapped, and it is gone when the tab closes, on lock and on sign-out
  (1.10 has the three ways the app locks).
- Adding a way in or changing the passphrase needs the vault key in exportable form for a moment.
  That copy is unwrapped from an existing wrapper with its secret, which the user is asked for
  again even when the vault is open, and it is used only to make the new wrapper.
- Every new wrapper is proven before it is returned: it is opened again with the key that made it,
  and it has to pass the same validation a wrapper from storage gets. A user is never told a new
  way in exists when it could not be used.
- Changing the passphrase is: make a new passphrase wrapper, store it, remove the old one. The
  contents are not re-encrypted. If an old wrapper was copied by someone before it was removed, the
  old passphrase still opens that copy; a user who thinks the old passphrase leaked needs a new
  vault key, which is "export, erase, import again" in the first release.
- Losing a device or a passkey: its wrapper is removed on the server, by id. The other ways in are
  untouched.
- Losing the passphrase, every passkey and the recovery code: nobody can open the vault (VAULT-5).
- Unlocking says why it failed, as far as it can know:
  - "unsupported": the stored record is not one this version of the app can use (a newer format,
    a field of the wrong shape, a count outside the accepted range). An out-of-date app is then
    not mistaken for a wrong passphrase.
  - "wrong vault": the caller said which vault it expects, and the record names another. The
    record was changed or mixed up in storage; the secret is not even tried.
  - "wrong secret": the record did not open. Usually the passphrase or the code is wrong. But the
    vault's id, the salt and the count all go into making the wrapping key, so a record in which
    any of them, or the wrapped key itself, was altered fails in exactly the same way. From the
    record alone the two cannot be told apart.
- So "wrong secret" is never proof that a vault is lost, however often it comes back and from
  however many ways in. Two requirements on the screens and on sync when they are built. A device
  keeps the id of the vault it made or first opened and passes it to every unlock. And a failed
  unlock never tells the user the vault is lost or steers them to "reset and import again": the
  unlock screen says only that this secret did not open the vault. Resetting stays where VAULT-5
  puts it, a choice for a user who knows the secrets are gone, behind the 7-day delay of VAULT-7.

### 1.4 The passphrase: normalization and the floor (VAULT-7)

`passphrase.ts`. Both are enforced where a vault is made and where a passphrase is changed, so the
screens cannot skip them.

**Normalization** is part of how the key is made, so the same keys pressed on any device have to
give the same bytes. In this order:

1. compatibility forms such as full-width and half-width letters and marks (NFKC);
2. characters nobody sees dropped: emoji and ideographic variation selectors, the zero-width
   space, the soft hyphen, the byte-order mark, the word joiner and the invisible mathematical
   operators beside it, the Mongolian vowel separator, and the marks that say which way text
   runs, with the deprecated format controls that follow them. These come along when a
   passphrase is copied out of a chat or a document. The zero-width joiner and non-joiner stay,
   because they hold emoji together and spell words in Persian and the Indic scripts. Then NFKC
   once more, because dropping a character can bring a letter and its accent together;
3. every kind of quotation mark and apostrophe to a straight one: curly and low ones, the prime,
   guillemets, corner brackets, the letter a Ukrainian keyboard types as its apostrophe, and the
   Hawaiian ʻokina, a letter in its own right that a keyboard without it types as an apostrophe.
   A phone puts the marks of its keyboard's language where a straight one was typed, and a
   Simplified and a Traditional Chinese keyboard quote differently;
4. the wave dash to a tilde: a Japanese keyboard types the one on a Mac and a full-width tilde,
   which step 1 has already made a tilde, on Windows;
5. any hyphen, dash of any length or minus sign, and any run of them, to one hyphen. Apps
   disagree about what two or three typed hyphens become: an em dash on a phone and in Word, an
   en dash and an em dash in Google Docs. So "a--b", "a-b" and "a—b" are one passphrase, and a
   run counts as one character when the length is checked;
6. the ideographic full stop to a period, and the dot between the parts of a name to one middle
   dot, whichever of three an input method typed;
7. runs of spaces to one, and no space at either end.

Two of these were folded without a device to confirm that keyboards really differ in them: the
apostrophe letters in step 3 and the middle dots in step 6. Folding costs nothing if they turn
out not to occur, and could not be added later without a new wrapper version. One fold merges
spellings that are not quite the same to the eye: without the Mongolian vowel separator a word
in Mongolian script is drawn differently. That cannot lock anyone out, since both spellings give
the same key.

Exactly, over the whole of Unicode. Steps 2 to 7 change these characters and no others (found by
running every character through the code, by the author and again by the reviewer in the fifth
review); NFKC in steps 1 and 2 does the rest, and brings a few more characters into these rows,
such as the non-breaking hyphen, the presentation forms of the dashes and the half-width corner
brackets.

| Becomes | Characters |
| --- | --- |
| nothing | U+00AD, U+061C, U+180E, U+200B, U+200E to U+200F, U+202A to U+202E, U+2060 to U+2064, U+2066 to U+206F, U+FE00 to U+FE0F, U+FEFF, U+E0100 to U+E01EF |
| `'` | U+02BB, U+02BC, U+2018 to U+201B, U+2032, U+2039, U+203A, U+300E, U+300F |
| `"` | U+00AB, U+00BB, U+201C to U+201F, U+300C, U+300D, U+301D to U+301F |
| `~` | U+301C, U+3030 |
| `-`, and a run of these and of `-` becomes one | U+2010 to U+2015, U+2212, U+2E3A, U+2E3B |
| `.` | U+3002 |
| `·` (U+00B7) | U+2027, U+30FB |
| one space, a run of these and of spaces becoming one, and none at either end | U+0009 to U+000D, U+1680, U+2028, U+2029 |

Compatibility forms go first so that what they turn into is folded too: a half-width ideographic
full stop becomes the same period as a full-width one. Applying it twice gives what applying it
once gives, which a test checks on random text. Not folded: capitals. They are the user's own, so
the passphrase fields must set `autocapitalize="off"`, `autocorrect="off"` and
`spellcheck="false"`, which is a requirement on the screens when they are built. Also not folded:
the different marks a Chinese input method types on some keys while it is in Chinese mode (《 for
<, ￥ for $, …… for ^, 、 for \). Those are other characters, which the user can see, and a
passphrase typed with them has to be typed with them again.

Because existing vaults depend on it, the normalization may only change together with a new
wrapper version that still reads the old one; a stored vault in `tests/golden.ts` fails the build
otherwise. That vault's passphrase wrapper was made a second time on the day it was first made,
from the vault's own recovery code, before this code was first merged. The third review asked for
steps 3 and 4 to be completed while the format could still change; checking what apps do with
typed hyphens at the same time led to step 5, and the stored passphrase has two hyphens in it.
Nothing else in that vault changed, and its header records this.

**The floor.** Refused:

- fewer than 12 characters, or fewer than 8 when at least four of them are Chinese, Japanese or
  Korean (other non-ASCII text gets no allowance);
- patterns: fewer than five different characters; one piece repeated; slides of three keys or
  more along a keyboard row, the alphabet or the Chinese numerals that together make up three
  quarters of it, also with Shift held or as two slides typed turn about ("123qweasdzxc",
  "1qaz@WSX3edc", "a1b2c3d4e5f6"); digits and marks with no letter and fewer than 20 digits; one
  run of digits that is two thirds of the passphrase or more, which is a date or a phone number
  with initials around it ("wxm198812120");
- well-known passwords and phrases, in English, pinyin and Chinese: alone, with digits and marks
  around or between them, with look-alikes for letters ("p@ssw0rd"), with accents, written
  backwards, or several together making up two thirds of it;
- under 20 characters, one or two words with digits and marks ("Maplewood2026!!"), the shape
  cracking rules are built for. Look-alikes inside the word do not hide it ("M4plew00d2026!!").
  Three words pass, and so does anything of 20 characters or more that clears the other rules.

How the last rule knows a word: there is no dictionary in the code. A run of letters is a word
when it can be read as pinyin syllables from end to end, or when it is built like an English word
(a vowel in it, never four consonants in a row, "th", "ch", "ng" and the like counting as one)
and each of its letters is followed by one that commonly follows it. The table of common letter
pairs (305 of the 676) was worked out from the SCOWL word lists: the pairs that make up 97% of
all pairs in 40,000 common English words, and any pair found in five or more of the 4,000
commonest. Any other run of three letters or more is a "maybe": it may be a word the check does
not know, or a random part. A maybe never makes a passphrase weak, but it counts when the words
are counted, so that three words are not taken for two.

This is rough, and it errs both ways. Both were measured on 19 November 2026.

A password of random characters from a generator is let through, because its letters do not read
as words. Now and then one does by chance, and the person makes another. Of 20,000 random strings
of each kind:

| What the generator made | Refused | Before the second review |
| --- | --- | --- |
| 12 letters and digits, capitals and small | 0.4% | 60% |
| 16 letters and digits, capitals and small | 0.05% | 38% |
| 12 letters, digits and marks | 0.5% | 19% |
| 15 small letters | 0.4% | 100% |
| 14 small letters and digits | 2.7% | 21% |
| 12 capitals and digits | 4.1% | not measured |
| 16 hexadecimal digits | 5.8% | not measured |
| 20 digits | 0.02% | 100% |
| Pronounceable: consonant, vowel, consonant, vowel; 12 to 16 letters | 42% to 55% | not measured |
| Pronounceable, 20 letters or more | none | not measured |

The rows with one case of letters are the hard ones: with no capitals to break them up, the runs
of letters are long enough to read as a word now and then. Hexadecimal is harder still, because
"bad", "fed" and "cafe" are words and more than half of it is digits. A generator that makes
pronounceable passwords is the exception to all of this: its output is meant to read like words,
and about half of it is refused until it is 20 characters long. At 12 to 14 letters such a
password is about as hard to guess as three words picked at random, which the floor accepts; it
is refused only because it reads as one or two long words, and the floor cannot tell it from
them. The screens should say "make it longer, or add a word" to someone it happens to.

One more thing a person may meet. A 12-character password with two hyphens in a row counts as 11
characters and is refused as too short: about 1 in 900 of the strings with marks measured here,
and about 1 in 430 where the hyphen is a larger share of the generator's alphabet (base64url; the
reviewer's measurement). The fourth review suggests counting the length before runs are folded,
which the format allows, since the floor is not part of how the key is made. It is left for the
passphrase screens, together with a thing that has to be settled at the same time: counted that
way, a short secret padded with hyphens ("xq--------mz") would pass the length rule, as one
padded with other marks already does.

The tests hold the first eight of these kinds under a fixed limit, from 0.5% for the rarest to
about twice the figure shown for the three hard ones. The third review measured the same kinds with
generators of its own and agreed with the table as it then stood; that review's changes have
since moved the figures by about a tenth of a point at most. ("Before" is the reviewer's
measurement of the rule the second review replaced: fewer than three runs of letters under 20
characters.)

In the other direction, passphrases were built from real words of three to nine letters, 4,000 of
each shape, all of 12 to 19 characters. The first three columns draw on the word lists the table
of letter pairs was made from, by how common the words are; the last draws on rarer words that
had no part in it ("minx", "gusset", "township"):

| Shape | Commonest 4,000 words | Next 7,000 | Next 29,000 | Rarer, not used for the table |
| --- | --- | --- | --- | --- |
| One word, a year, two marks | 99.6% refused | 99.0% | 98.5% | 96.9% |
| Two words and a year | 98.1% refused | 94.7% | 92.2% | 83.6% |
| Two words run together with capitals, two digits, a mark | 98.1% refused | 96.1% | 94.2% | 89.3% |
| Three words | all accepted | all accepted | all accepted | all accepted |

What gets through, then:

- a two-word passphrase in which one word has letter pairs that are rare in English ("blue sky
  2026": "ky" is one), more often the rarer the words;
- one word and a year when the word is built unlike most English ones ("Rhythm2026!!!"), and
  names, which follow no one language's rules ("Chloe2026!!!", "JohnSmith2026!");
- a word with look-alikes for most of its letters, or with a digit that stands for a sound
  ("N1c0l3tt3!!!", "Sk8erboi2026!");
- a date written with separators after initials ("wxm-1988-12-12");
- words of languages other than English and Mandarin, which nothing here recognizes as words, so
  that a passphrase in another language is checked for length, patterns and the well-known
  passwords only.

It is a floor and not a strength meter. The list of well-known passwords is short and
hand-written. A sentence that passes can still be guessable by someone who knows the user, and
three common words in a row pass. The second and third reviews pointed to an established
estimator of guesses (zxcvbn-ts), which also has lists of names, as the better tool. It is to be
tried when the passphrase screens are built,
loaded only on those screens, with this floor kept underneath it as the check the screens cannot
skip. It is not in this module because it would bring a dependency and large word lists into
code that so far uses nothing but the browser's own WebCrypto, and whether its lists cover pinyin
has to be checked first.

### 1.5 What was tested (T-9, part of T-25)

`tools/moneylens/tests/vault.test.ts`, `recovery.test.ts`, `passphrase.test.ts`, in CI on every
change:

- Published known answers for each primitive: PBKDF2-HMAC-SHA-256 (RFC 7914 section 11),
  HKDF-SHA-256 (RFC 5869 test case 1), AES key wrap (RFC 3394 section 4.6), AES-256-GCM (McGrew and
  Viega, test cases 13 to 16).
- A second implementation (Node's OpenSSL bindings) re-derives the wrapping keys from the
  documented inputs, unwraps both wrappers to the same vault key, and decrypts a sealed chunk with
  it. A change to a parameter or to the authenticated data fails this test.
- A stored vault (`tests/golden.ts`, made once) still opens: by its passphrase as a desktop
  keyboard types it, as a phone does, and as it comes out of a document that turned its two
  hyphens into an en dash; by its recovery code; and by its passkey secret. This is the test that
  pins the normalization and the stored format against later changes, and it pins the iteration
  floor at or below the stored count.
- The normalization gives the same result when applied twice, on 5,000 random strings drawn from
  the characters it folds.
- A wrong passphrase fails; the recovery code unlocks; each secret fits only its own wrapper; a
  wrapper relabelled as another vault's, or with another salt or count, does not open. A device
  that says which vault it expects is told "wrong vault" for any other, before a key is derived.
- One flipped bit in any byte of a blob, a cut, an added byte, or a blob presented as another
  chunk, type or vault: it does not open, and there is never a partial result.
- The key in use cannot be exported, and an exportable one is refused. A wrapper from storage is
  validated before any key is derived (checked by counting derivations, not by timing).
- A weak passphrase makes no vault, including the look-alike, accented, backwards, Chinese and
  one-word forms. A passphrase change keeps earlier data readable.
- The floor, both ways: 2,000 random strings of each of eight kinds a generator makes stay under
  a limit of refusals; one word with a year is refused for each of 50 everyday words, and two of
  them with a year; three of them are let through. One test lists what is known to get through,
  so that a change which closes one of those gaps, or opens it wider, shows.
- The recovery code's check catches any single wrong symbol and any swap of neighbours. A code
  with a symbol missing or typed twice is reported as the wrong length, with the count, and not
  as "not a code". Groups may be separated by any dash, a dot, an underscore or a space.

These tests run on Node. The same known answers and the stored vault have to pass in the browsers
the app supports (Chrome, Safari, Firefox) before real data is admitted; that is part of the
Phase 1 exit.

### 1.6 Records, chunks and sync (VAULT-4)

The code is `tools/moneylens/src/vault/records.ts` (what is in a chunk, and merging),
`sync.ts` (the store on a device, the cache and the server as it sees them) and `memory.ts` (a
server and a cache in memory: the rule book the real server will be held to, and what the demo
runs on), with the cache in the browser's storage in `src/web/idbcache.ts`. The real server is
not written yet.

**What is in a chunk.** JSON in UTF-8, sealed as in 1.1 under the chunk's own random id and the
type `records`:

```
{"v":1,"group":"…","n":3,"rev":"<id>","history":["<id>",…],
 "records":{"<record id>":{"k":"<kind>","t":<milliseconds>,"d":{…the record's fields…}}}}
```

- `group` says what the chunk is for: one account's transactions, or the book of accounts, rules
  and settings. A device puts a new record into a chunk of its group that has room, so an import
  of two years of statements for three accounts writes about twenty chunks, and a month of new
  transactions touches two. Nothing else depends on it. A record is found by its id, and once the
  server has it, it stays in its chunk.
- `n` counts this chunk's versions: 1 when it is made, and one more each time it is sealed from
  the copy before it. `rev` is a random name for this version. `history` is `rev` followed by
  the versions it was made from, newest first: as many as `n`, sixteen at most. All three are
  inside the sealed part, so the server cannot change them, and what they say about which copy
  came from which does not depend on anything the server says.
- `t` is when the record was last changed, by the clock of the device that changed it.
- A record's size is the number of bytes, in UTF-8, of the text it has in the chunk,
  `"<id>":{"k":"<kind>","t":<t>,"d":{…}}` with no spaces, plus one for the comma after it. It is
  at most 4,096, that number included. (The record with the id `AAAAAAAAAAAAAAAAAAAAAQ`, the
  kind `txn`, `t` 5 and one field `n` equal to 1 is written
  `"AAAAAAAAAAAAAAAAAAAAAQ":{"k":"txn","t":5,"d":{"n":1}}`, 54 bytes, and counts as 55.) A chunk
  with 240 records takes no new one, and a device does not grow its copy of a chunk past
  512 KiB. 240 times 4,096 is under the one mebibyte a chunk may hold (1.1), so a single device
  cannot build a chunk too large to seal. A merge of several devices' copies can; see "too
  large" below.
- A reader refuses contents it does not know: a larger `v` is reported as "written by a later
  version of the app", anything else malformed is reported as such, and in both cases the chunk
  is neither used nor written over. Fields of a record that this version does not know are kept
  when the record is changed.

**What the server holds.** For each chunk: its id, its sealed blob, and a version number. For the
vault: the last version number given out, and the day's count of writes. It can see how many
chunks there are, how large each is, when each changes and which change together. It cannot see
which account a chunk belongs to, how many records it holds or of what kind: the group, the
kinds and the record ids are all inside the sealed part. That is VAULT-1's list.

**The two calls.** Both name the vault, and the server refuses a vault it does not hold (after a
reset it holds another one).

- *Pull*: "what changed since version N". The answer is the chunks with a larger version number,
  in order, in pages, with how far it reaches and a *digest* (below).
- *Push*: a batch of writes. Each names its chunk, the version number of the copy it was made
  from and that copy's *mark*, and carries the new blob. The server checks, in this order: the
  vault; that the request is well formed; sizes; that every write was made from the copy the
  server holds (number and mark both); quotas (LIM-2: bytes held, and chunk writes a day). Then
  it writes all of them, giving each the next version number. If any check fails nothing is
  written, and nothing is changed: a batch refused on a new day does not start that day's count
  of writes. A write made from another copy is "stale", and the answer carries the copies the
  server holds for the stale chunks.

**The server's code** (`src/server/chunks.ts`). The two calls as the real server will run them:
plain functions on one person's own SQLite database, which is what a Durable Object has (ISO-1).
It is the rule book over again, check for check and in the same order, and every test of the
store runs against both (`tests/sync-sql.test.ts`, on Node's SQLite shaped like a Durable
Object's). The database has two tables. A row for each chunk: its id, version number, mark,
size and blob. One row for the vault: its id, the last version number given out, and the day's
count of writes. Nothing else is kept, and a test names every column. The digest and the vault's
size are worked out from the chunks that are there, each time, and are not kept beside them: a
number kept beside what it counts can come to disagree with it, and the digest is how a device
notices that a chunk it had is gone. The last version number is kept and counted up, never
looked up from the chunks, so a chunk that is gone does not hand its number to the next write.
A batch is written inside one transaction; a test fails the database half-way through a batch
and finds nothing of it kept, the day's count included. Bytes are copied into a buffer of their
own before they are stored, whatever they were a view of. What a call costs on the platform
(LIM-1) is written in the file and tested: a pull or a push reads one short row for each chunk
the vault holds, whatever was asked for, and a push writes one row for each chunk (two for a
new one) and one for the vault.

Not written yet, and not reviewed with it: the Durable Object around these functions, which
person's database a request reaches (ISO-2: only ever the session's own), sessions, the handoff,
the allowlist, the origin check, and resetting a vault. Until those exist, nothing outside can
call this code.

**Mark and digest.** A blob's mark is its nonce, twelve bytes, random and new every time a chunk
is sealed. It is in the blob in the clear already, so it tells the server nothing, and it names
one sealed copy. A write names the mark of the copy it was made from because the version number
alone is not enough: after a restore from the platform's recovery history (BAK-1) the server
counts up from an older number and gives the same numbers to other copies. The digest is the
marks of every blob the server holds, combined with exclusive-or. A device combines the marks of
what it believes the server holds and compares.

**Merging.** When a write is stale, or when a pull brings a newer copy of a chunk this device has
changed, the three copies are merged: the one both started from, this device's, the server's.
Record by record, then field by field:

- "The same" means the same kind and the same fields with the same values. `t` is not compared:
  a record touched and left as it was has not changed.
- A record that is the same on this device as in the starting copy takes the server's state
  (changed, removed, or as it was), with the server's `t`. One that is the same on the server as
  in the starting copy takes this device's, with this device's `t`. One that both sides changed
  to the same thing is that, with the later of the two `t`s.
- Otherwise both changed it. If one side removed it, it is removed, whatever the other side did,
  and the app is told that a change was dropped with it.
- Otherwise both sides have it, changed differently: field by field, by the same three rules (a
  field absent on a side counts as a value of its own). A field both changed to different values
  goes to the side whose record has the later `t`, and the app is told. On the same millisecond
  the two versions are compared as text (the kind, a space, then the record as JSON, its id
  included, with the keys of every object in order) and the greater wins, so that both devices
  pick the same one. The kind is treated as one more field, and a kind both sides changed
  differently is reported like one. The merged record's `t` is the later of the two.
- If the merged record would be larger than a record may be (each side filled a different
  field), the side that would win a clash is kept whole, with its own `t`, and the app is told.
- With no starting copy (a cache that was lost), nothing counts as removed: a record on either
  side is kept, and one on both is merged field by field as if it had been empty before.

The merged kinds and fields are the same whichever device does the merging. So are the times,
with one exception that changes nothing: a record that one side touched and left as it was takes
the other side's time, and a time alone is never sent. The result is sent as a write made from
the server's copy, so no device writes over what another wrote without having read it. `t` is
used to settle a field both sides changed, and in the one case described next. A device that
changes a record gives it a `t` later than the one it had, so a device whose clock is behind
does not lose every such tie.

**The same record in more than one chunk.** It should never happen: ids are 128 random bits, and
a record does not move once the server has it. A device gone wrong, or anything that uses an id
twice, could still do it with nothing but the ordinary calls, so the store has a rule for it.
The rule starts from what the store must not do. It does not move a copy and does not take one
out, here or anywhere: to a device that has not seen the other chunk, a record taken out of one
chunk to be kept in another is a record that was removed, and whatever that device had done to
it would go with it. (The first form of this rule did gather the copies into one chunk. The
second round of the review showed two honest devices losing a field that way.)

- *Reading.* The copies are read as one record: every field any copy has, and for a field the
  copies give differently, the value of the latest copy that has the field. Latest is the
  greater `t`, and on the same `t` the greater text, as in a merge. Each field is chosen from
  the copies as they are, so the order in which they are looked at does not matter. The kind and
  the time are the latest copy's, also when the copies say the same and differ only in their
  time: a change on this device is then stamped later than every copy it holds, however slow
  its clock. If the result would be larger than a record may be, the latest copy is read as it
  is.
- *Telling the app.* The app is told that the record is doubled when the store first sees it so,
  and again in a later session if it still is.
- *Making the copies alike.* At a sync, each copy that differs from the record as read is
  replaced by it, in the chunk where it is, and those chunks are sent like any other change.
  From then on the copies say the same, and two devices changing the record at once merge in
  each chunk as they would for any record. If the record as read would not fit in one of its
  chunks, the copies are left as they are and it goes on being read as one.
- *A change* is made to the record as read and is written into every copy this device holds.
  *A removal* takes out every copy this device holds.
- *What this cannot do.* A device acts on the copies it has seen. A copy it has not been told of
  yet is untouched by its change or its removal, and when that copy arrives the record is read
  with it again: a removal may have to be made a second time, and a field that was taken out can
  come back. A field can also come back through copies the device has seen, if another device
  was making them alike at that moment. That device's write puts the field into a copy that did
  not have it, and it is merged chunk by chunk: in the chunk that had the field the removal
  stands, and in the chunk that did not, the other device's write is the only change to that
  field and stands too. (A removal of the whole record does not come back this way: in every
  chunk a removal wins over a change.) With doubled records nothing is dropped unasked; the
  price is that taking something away can need repeating. And a record has one time, not one
  for each field (section 2).

**Sending twice.** A write replaces a whole chunk, so the same write arriving twice is the same
chunk once. What needs care is a write whose answer never came, because a request that timed out
on the device can still arrive at the server, even after the device has looked and seen nothing.
The device keeps the copy it sent, in the cache, as "sent", and the next thing it sends for that
chunk is that same copy, until an answer settles it: the same bytes come back (it was taken), a
newer copy comes back whose `history` names it (it was taken, and another device built on it:
then it, not the older base, is what both started from), or the chunk has moved on without it
(it was never taken, and never can be, since it names a copy the server no longer holds). A
refusal settles only the request it answers. Without this, a record added in the lost write and
removed again on the device would come back.

**The cache.** For each chunk: its id, a version number, and up to three sealed blobs (the
server's copy as last seen, this device's copy with unsent changes, and a sent copy of unknown
fate). For the vault: its id and how far the last pull reached. No key, no record, no field, no
group (T-24, VAULT-3). A cache that belongs to another vault is emptied. A cached blob that does
not open is left out and the server is asked for everything again. In the browser the cache is
IndexedDB: one transaction a save, written to disk before the save returns. Two tabs of one
browser share that storage, and each would write over the other's picture of it, so a page has
to hold the cache to use it (a Web Lock, which the browser drops when the page goes, however it
goes) and a second tab is told that it is taken. A browser that gives a page no storage it can
hold alone (a private window, say) is told apart from that, so the app can run without a cache
and say so. Changes exist in memory until
they are flushed (sealed and written to the cache); the app flushes within about a second of a
change and sends less often, because every send that changes a chunk counts against LIM-2.

**A server whose copy went back** (a restore, a fault, or a server that means harm). A device
that has synced before notices at its next sync, in one of these ways, and then stops, says so,
and changes nothing on either side, its own cache and its place in the server's list included:

- the digest does not match what the device believes the server holds; it then asks for
  everything and finds a chunk it had that is gone, or a chunk whose version number is not
  higher than the one it has while the bytes differ;
- a copy the server calls newer does not name the device's copy in its `history`, and by its own
  `n` it is fewer than sixteen versions on, so the name cannot have dropped off the end. That is
  an older copy handed back under a higher number, however far back, or a copy that was never
  built on this device's. Merging it as if it were newer would remove records;
- a write made from the device's copy is refused although the number matches, because the mark
  does not;
- the server's answer to a look puts its count of versions behind what this device has already
  seen. That count only goes up, so a lower one is a server that went back, whatever else it
  shows.

There are two confirmed ways out (1.26): put this device's copy back, merging without a shared
starting copy to keep records on either side (one-sided deletions may return); or offer both
existing exports, then confirm clearing only this device's cache and fetching the server's copy.
Normal sync still stops on rollback and never chooses either path itself.

有两条须确认的出路（1.26）：把本机副本合并送回服务器，不使用共同起点，保留两边现有记录
（单边删除可能回来）；或先提供现有的两种导出，再确认清除本机缓存，从服务器重新取账。
正常同步遇到回退仍停止，不会自行选择。

**Answers that are not answers.** Whatever comes back from the server is checked before anything
in it is used. For a pull: that it is an answer at all, its shape, that ids are ids, that
version numbers go up, that a blob is at least as long as a sealed blob can be. A push has three
answers, and each has to be an answer to the request that was sent:

- *Taken* names every chunk of the request, once each and no other, each with a version number
  of its own that is later than the copy it replaces and than anything this device has seen.
- *Stale* names chunks of the request, at most once each, and for each shows why: a copy that is
  not the one the write was made from (its mark differs), or that the server holds none where
  the write named one. An answer that calls a write stale and shows the very copy it was made
  from has shown nothing.
- *Refused* gives one of the reasons above.

Anything else is a bad reply: the sync ends and says so, nothing is taken from it, and what was
sent is left as of unknown fate, because such an answer does not say whether the write happened.
The same goes for a pull that hands back, under a later number, the very copy the device already
has: taking that for "the chunk has moved on" would give up a sent copy that can still arrive.
(The second round of the review showed why this matters. A "stale" answer that only repeated the
unchanged copy made the device forget what it had sent, and the write, arriving late, brought
back a record that had been taken out again.)

An answer has to end, and it has to come. A pull stops, as a bad reply, after 1,000 pages, 20,000
chunks or 64 MiB, or when one chunk has come round more than eight times, all of which are far
past what a vault can hold. Each request is given two minutes, or what the app sets; after that
its answer counts as not known, exactly as if the network had dropped it, and for a push that
leaves what was sent as of unknown fate. So neither a server that keeps answering nor one that
stops answering holds a sync, or the saves that wait their turn behind it, for ever. The code
that talks to the server over the network is not written yet; what it owes on top of this is in
section 3.

**Too large.** A merged chunk can exceed what one chunk may hold. The records this device added
and has not sent then go to another chunk (never a copy of a record that is in another chunk
too: see above). If that is not enough (it takes several devices each
growing existing records of one chunk, far beyond what the app's fields allow), the sync stops
with "too large" before writing anything, and this device keeps its changes.

**What a merge leaves to the app.** A merge is per record and per field, and knows nothing of
what the records mean. Two things that refer to each other can therefore disagree afterwards: a
transfer paired with one transaction on one device and with another on the other, a transaction
whose account or category was removed elsewhere. The app treats a pair as a pair only when both
sides name each other, and a missing account or category as none. Not a security matter; written
here so that it is written somewhere.

**What was tested** (`tests/records.test.ts`, `tests/sync.test.ts`, in CI): the format round trip
and every way it can be malformed; merging, by case and on two thousand random pairs (the same
result whoever merges; nothing that one side did alone is lost); that neither the server nor the
cache holds a readable byte of the records, their ids or their groups (T-6, T-24); the size of a
full import (LIM-1); stale writes refused whole; answers that never came, requests that arrive
late in every order, and the page closed in the middle; quotas (T-14); a server that went back,
in each of the ways above; chunks that do not open; a damaged cache. One test runs three devices
with clocks hours apart through a few hundred random steps on a network that loses answers,
delivers requests late and lets another device write between a device's look and its write, with
pages closed at random saves, and then checks that all devices and the server hold the same
records, that every record added and not removed is there, that every removed record is gone,
and that a field only one device changed has that device's last value. It runs eight times in CI
and was run several thousand times before the code was merged. Each check in the code was also
taken out in turn to see that a test fails without it. Another vendor's model then wrote the
merge from this section alone, before it had seen the code, and compared the two on 24,000
random cases (they agree on every one, times included, after the fix to its first finding); ran
schedules of faults of its own against the store; and reviewed the files line by line, twice.
Its review, seven findings in the first round and four in the second, and what was done about
each are in [`reviews/sync-second-opinion.md`](reviews/sync-second-opinion.md). After the second
round: twenty-six answers to a push that are not answers to it, each checked to give nothing
up; a server whose numbers do not go up (a count behind the device's own, a number no later than
the copy it replaces); a server that never answers; and doubled records, by case and in a random
run of three devices that each know other copies, on the same bad network. The checks in the
four files (62 of them) were taken out one at a time again on the code as it now is: each makes
a test fail. The cache in the browser's
storage is tried in a real browser (`scripts/check-cache.ts`, part of `npm run test:page`): what
IndexedDB holds after use is ids, version numbers and sealed bytes in which none of the records'
words can be read, local and session storage and cookies are empty, a second tab is refused the
cache, a page opened again finds every record (T-24), a save that fails part-way writes nothing,
and a layout left by a later version of the app is neither opened nor changed. The three answers
of taking the cache (held, taken by another page, no storage this page can hold) are tested with
stand-ins for the browser (`tests/idbcache.test.ts`). The third round approved the layer and
added tests of its own: every order of four copies, two devices with different copies writing
in either order, a cache save cut at each point with a third copy arriving later, a push that
timed out arriving after a removal was saved, and a real change or removal against a write that
makes copies alike. Its one finding (the time a doubled record is read with when its copies say
the same) has its test, switched on, and one here for both orders of the chunks and for copies
that a sync made alike. The way a field can come back that 1.6 now names is a test too. The
server's code runs every test of the store once more, and has tests of its own for what its
database is made of, which vault it is for, bytes in and out, a batch failing half-way, the
count of versions, and what a call costs (`tests/chunks.test.ts`); each of its checks was taken
out in turn as well.

### 1.7 Sessions, and what a request has to show (ARCH-4, SEC-4)

Written and tested as two files of plain functions. The Worker that will use them is not
written, so nothing here can be reached yet. `src/server/sessions.ts` works on the person's own
database, beside the chunks (1.6). `src/server/request.ts` reads a request's headers and nothing
else.

**What a session is.** After a handoff code from the main site has been traded for an account
(ARCH-3, not written), the server makes a token of 256 random bits and gives it to the browser
in a cookie. The account's database keeps the SHA-256 of the token, a random id for the session,
when it was made, when it was last seen, and a short label for the list its owner sees. The
token itself is kept nowhere on the server: a copy of the database signs nobody in. A token is
long and random, so there is nothing to guess that a slow hash would slow down, and the plain
hash is enough.

**The cookie.** `__Host-ml=<account id>.<token>`, with `Path=/; Secure; HttpOnly;
SameSite=Strict` and no `Domain`. The `__Host-` prefix makes a browser take such a cookie only
from this origin over HTTPS, so a page on changle.ca or on another subdomain cannot plant one.
The account id in it is an address and not a permission (ISO-2): it says whose database to ask,
and that database checks the token. Whoever sends another person's id is asked for a token they
do not have. A request with two cookies of this name is treated as having none, because which
of two a server ends up reading is not the server's choice. Names are compared exactly:
`__host-ml` is another cookie.

**When a session ends.** Thirty minutes after it was last seen, and twelve hours after it was
made whatever its use (ARCH-4). "Last seen" is written at most once a minute and not on every
request (LIM-1: rows written are counted across the whole site), so a quiet session ends between
29 and 30 minutes after its last request. The browser is told to drop the cookie after twelve
hours; the server ends the session then whatever the browser does. A session can be ended from
the server at any time: one by its id (signing out, or signing another device out), all of
them, or all but the one that asks (ARCH-8). All of them is also what a changed email address
does (ARCH-9). A session found to have ended is deleted, so it cannot come back.

**The clock** is the server's, and the only one there is. If it reads more than a minute
earlier than a session was last seen, that session was seen under a clock that has since gone
back, and how long ago that really was cannot be told. It has ended, and its owner signs in
again. Within the minute, which is room for two machines that do not agree to the millisecond,
nothing changes.

**How many.** An account has at most eight sessions. A new sign-in first removes those that
have ended; if there would still be more than eight, the ones seen longest ago end. So every
call reads at most eight short rows. A check that finds nothing writes nothing: sending wrong
tokens costs the site reads and no writes.

**Where a request came from** (SEC-4, T-22). changle.ca and money.changle.ca are one site to a
browser, so `SameSite` does not keep a page of the main site from sending a request here with
the cookie on it. This rule does: everything that reads or changes a person's data is a POST,
and a POST is refused unless its `Origin` header is exactly the MoneyLens origin. A browser
sends `Origin` with every request that is not a plain GET or HEAD, and no page can set or
remove it. Where the browser also says how the two origins relate (`Sec-Fetch-Site`), that has
to be "same-origin". A request with no `Origin` is refused. The pages themselves are plain GETs
and carry nobody's data. The origin to expect is configuration, so that a staging deployment
has its own (SEC-11); one that is not a bare `https://` origin lets nothing in.

**The nonce cookie** (`__Host-ml-n`, five minutes, the same attributes) is set when the browser
sets off for the main site to fetch a handoff code, and is compared with the nonce the code
comes back with. Without it somebody could get a code for their own account and slip it into
another person's browser, who would then put their statements into the attacker's vault
(ARCH-3).

**What was tested** (`tests/sessions.test.ts`, `tests/request.test.ts`, in CI, on Node's SQLite
shaped like a Durable Object's): a token's shape, and the hash of a known one against the value
two other tools give; that no column of the database holds a token; that a token is recognized
only in its own database, and that a session's id, or the token where its hash belongs, signs
nobody in; both time limits to the millisecond; the clock going back by less and by more than a
minute; how many statements read and write, with a thousand wrong tokens writing nothing; the
ninth sign-in; fourteen sign-ins that are refused and write nothing; ending one, all, and all
but one; the database failing half-way through a sign-in; the cookies as exact text; twenty-two
cookie headers that are not a session, a planted second cookie among them; eighteen origins that
are not ours. Each of the 58 checks in the two files was taken out in turn: each makes a test
fail.

Not written with 1.7, and now in 1.8: the Worker and the Durable Object that call these
functions, trading the handoff code, the gate (SEC-10), the events log (SEC-17), and a limit on
how often an account signs in.

### 1.8 The server's shell: a request's way in (ARCH-3, ISO-1, ISO-2, SEC-1, SEC-4, SEC-5, SEC-10)

One Worker, `moneylens`, served on `money.changle.ca` and nothing else there (D2). It is
published since 27 November 2026 (Cloudflare builds it from `main`), with the gate open to the
owner alone: one account id on the list, let in only while the accounts service calls it the
site owner's. Nobody else is let in before the conditions of Phase 3. Two classes of Durable Object, both on SQLite. `VaultDO` is one person's: named by
the account's id, it holds that person's sessions (1.7), sealed chunks (1.6), an events log, and
one row saying whose it is. `Registry` is one object that knows which accounts have ever signed
in, and nothing else about them; it also keeps one value that is about no account, the stamp
(below).

The rules stay in plain functions, tested on Node's SQLite: `gate.ts`, `account.ts`,
`registry.ts`, `wire.ts`, `flows.ts`, beside `sessions.ts`, `request.ts`, `chunks.ts`. `worker.ts` reads
requests and adapts storage. It is tested on Cloudflare's own runtime on a developer's machine
and in CI (`npm run test:server`), with a stand-in for the accounts service.

**What comes in.** `GET /enter` and `POST /api/...`; everything else is "no such thing".

- `/enter` makes a nonce (256 random bits), sets it in the `__Host-ml-n` cookie and sends the
  browser to the main site with it. The main site has the accounts service make a handoff code
  bound to that nonce and sends the browser back (ARCH-3).
- Every `/api` request is refused unless it is a POST whose `Origin` is exactly the configured
  origin (`fromOurOrigin`, SEC-4; the expected origin is the setting `ORIGIN`, and with no such
  setting nothing is answered at all), unless the gate is open, unless its body says what kind
  it is (`application/json`, or `application/octet-stream` for a push) and states a length no
  greater than that kind may have: 4,096 bytes, or for a push 8 MiB of blobs and a 64 KiB head
  (SEC-5). No `Access-Control-*` header is ever sent, and `OPTIONS` is refused.
- `POST /api/session` trades the code, Worker to Worker (`ACCOUNTS.redeem(code, "moneylens")`),
  and compares the nonce the code was bound to with the cookie's, every character. A code that
  is wrong, used, out of time, for another audience or bound to another browser gets one answer.
  Then the gate is asked, a token and a session id are made here (never taken from the caller),
  the account is noted in the registry, and `signIn` opens the session in that account's own
  object, unless a notice from the accounts service came in the meantime (below). Opening it is
  one transaction: the tables the first time, the session, the oldest session it pushes out
  when there are eight, and the line in the events log are written together or not at all, so
  a sign-in that fails half way leaves every device that was signed in, and no session whose
  token nobody was given. The answer sets `__Host-ml` and clears the nonce's cookie. The session's label is
  worked out from the User-Agent out of a fixed set of words ("Chrome on Windows"); none of the
  request's own text goes into it. The code, the nonce and the token are never logged; what is
  logged of an error is its kind.
- Any other request names its account in its cookie. That name picks the object and is compared
  there with the account the object belongs to; it grants nothing (ISO-2). The Worker hashes
  the token and hands the request on with its body unread, as a stream. The object looks for
  the session before it reads the body, so that someone with no session cannot make it hold
  megabytes; then it reads the body; then, with nothing that waits in between, `act` checks the
  session again and does what was asked (the third obligation of the review of 1.7). A request
  that names an account, a session or a vault in its body has those used as what they are: a
  session id is looked up among this account's own, and a vault id is compared with the one
  this database holds.
- Every answer carries `Cache-Control: no-store, no-transform` (`no-transform` since 29 November 2026: Cloudflare's
  visitor statistics, switched on for changle.ca, were adding their script to the app's page; the page's policy kept
  it from loading, but OBS-2 wants none on this origin, and a proxy may rewrite nothing here), HSTS, `nosniff`, `Referrer-Policy:
  no-referrer`, `frame-ancestors 'none'` and a policy that loads nothing (SEC-1). An answer that
  there is no session, or that the account is not let in, clears the cookie. A database that
  cannot be read, or a row in it that holds nonsense (a count that is not a count: `chunks.ts`
  now checks), is answered with "unavailable" and nothing is done.

**The gate (SEC-10, T-23).** The setting `GATE`: `closed` (what the repository says), `owner`,
or `list`; anything else reads as `closed`. Open either way there is a list of account ids,
`ALLOWED_ACCOUNTS`, and the Worker asks it on every request before any object is reached: an id
that is not on it goes no further, and taking an id off the list takes effect at once. With
`list`, being on the list is what lets an account in; the owner is on it or is not let in. With
`owner`, the account has to be on the list and the accounts service has to say, at sign-in,
that it is the owner's; the object remembers what was said at the latest sign-in, and every
request is asked for it. (Until 0.16 the owner's gate had no list, and an id someone made up
reached an object of its own: the review of this section, at its second look, finding 1.) A
sign-in that is not let in writes nothing anywhere, the registry included. Opening the gate is
the operator changing that setting.

**A sign-in and a notice at the same time (`flows.ts`; the review of this section, finding
1).** A sign-in goes to three places one after another: the accounts service (the code), the
registry (the note), the account's object (the session). The accounts service's two notices,
"this account is gone" and "this account's address changed", go to two: the object and the
registry. Nothing holds those still, so a whole notice can pass between two steps of a sign-in.
Left alone, a code traded just before an address changed could open a session just after
everyone had been signed out; and a code traded just before an account was deleted could put
tables back into a database that had just been emptied, for an account the registry had just
forgotten.

Two things put them in order. The registry keeps a stamp: 128 random bits, new each time, and
one for everybody, since a sign-in does not know whose it is until its code is traded. A notice
sets a new stamp before it does anything else. A sign-in reads the stamp before it trades its
code, and the account's object reads it again just before it opens the session, and opens none
if the two differ. And the object counts, in memory, the notices that have done their work on
it since it was loaded: it takes the count, asks the registry, and opens the session only if
the count has not moved. From that second look at the count to the session's being written,
nothing waits.

For a notice about the account that is signing in, one of three things is then true. Its stamp
was set before the sign-in first read it: then the accounts service had done its own part
before the code was traded, and in that part it drops the waiting codes of an account it
deletes and of an account whose other devices it signs out (`site/worker/hub.ts`,
`endSessions`; `handoffCodes.ts`, `forgetHandoffs`), so a deleted account's code no longer
trades. After a change of address a code can still trade when it was asked for after the
change, or when the account had no other device signed in at that moment: with no session to
end, the accounts service drops no code. That is nearly always the one device the change left
signed in, a sign-in the notice was never meant to stop. The exception is a code asked for by a
session that ran out in the minute before the change: it still trades, and opens a session the
change should have ended. Closing that is the accounts service's (drop the account's waiting
codes at every change of address), and is asked of its owner in the brief (the second look's
finding 2). Or its stamp was set after that and
before the object read it: the stamps differ. Or its stamp was set after the object read it:
then its work on the object comes later still, either while the object waits for the registry's
answer, and the count has moved, or after the session was written, and ends it.

A sign-in turned away like this has written nothing, so there is nothing to undo and no undoing
that could fail half way. The person is asked to try again ("try-again", 503). If the account
has meanwhile been deleted, the Worker takes it off the registry again, emptying its database
first as the notice does; if it cannot, the entry stays for the weekly sweep, which goes by the
registry. The rule that holds throughout, a failure at any step included: there is never a
database the registry does not know of.

What this costs, and what it rests on. A notice about one account turns away the sign-ins of
other accounts that were under way at that moment; with twenty-five people that is rare, and
they try again. A sign-in asks the registry twice more than before. The count is in memory
only, which is enough: it has to hold from the object's first look to its second, within one
call, and an object that is restarted in between drops the call with it. The stamp is random
and not a number counted up, so that a registry put back from a copy cannot hand out a value it
had handed out before. The order rests on the registry being one object that does one thing at
a time, and on what the accounts service does before it tells MoneyLens, which is its code and
not this tool's: if it ever told the apps before dropping the codes, the first of the three
cases would no longer hold.

**What a stranger can make the server do (the second look's finding 1).** An account id someone
made up reaches no object: it is not on the gate's list, and the Worker stops it there for the
price of the request. What is left costs something beyond the request, and is counted before
it is done, by the address the request came from, with Cloudflare's own rate limiter (two
bindings, `ratelimits` in `wrangler.jsonc`): a wrong token for an account that is on the list
(one request to that account's object and at most eight short rows read; nothing written) is
one of three hundred requests a minute from that address, and a made-up code (one read of the
registry's stamp and one question to the accounts service, the one object behind all of
changle.ca's accounts) is one of twenty trades a minute. Past the limit the answer is "slow
down" and nobody is asked. What costs nothing is not counted (no cookie, an id not on the list,
a body of the wrong kind or length, a code that does not look like one). With the gate open and
no limiter bound, nothing is answered at all: the server is not set up to be open.

What an address is, for this count (`addressKey` in `request.ts`; the review of the door,
finding 1). An IPv4 address, or the first 64 bits of an IPv6 one: a machine on IPv6 usually
holds every address under those 64 bits and could give each request an address of its own, so
all of them are one key. An IPv4 address written as an IPv6 one is that IPv4 address. A
customer whose provider hands out more than that (a /56 is 256 such keys, a /48 is 65,536) has
that many lids, and is among the "many addresses" below.

What these limits are and are not. Cloudflare counts per place and brings the counts together
in the background, so they are a lid on what one address can spend, not an exact number, and
people behind one address share a lid. A limiter that fails lets the request through: it
guards what the server spends, and who is let in does not rest on it. They do not stop a
request from being a request: every one still counts toward the Free plan's daily number,
which all of changle.ca shares (LIM-1), and many addresses each get their own lid. Stopping
requests before they reach the Worker is a rule in Cloudflare's dashboard; it is still to be
set, and still wanted before Phase 3. Sign-ins are also limited per account, as before: twelve
an hour (eight sessions are kept, so signing in over and over would push a person's other
devices out).

**Sync as it travels (`wire.ts`).** Blobs are not put into JSON. A push's body and the answers
to a push and a pull are a frame: four bytes of length, that many bytes of JSON naming each blob
and its length, then the blobs. Reading a frame checks its form (the blobs use up the bytes
exactly); what the names and numbers are worth is checked by whoever asked, `pushChunks` on the
server and `sync` on the device, as before. The reason is the platform: a Worker on the Free
plan has 10 ms of processor time for a request, which base64 and JSON of eight megabytes would
pass. It is not known whether a Free-plan Durable Object is held to the same 10 ms (Cloudflare's
page gives 30 seconds, and says objects have "the same per invocation CPU limits as any
Workers"). The local runtime does not enforce either. **To be measured at the first deploy,
before any real statement goes in:** a push of the largest size.

**Quotas (LIM-2, T-14).** `QUOTA_VAULT_BYTES` and `QUOTA_WRITES_PER_DAY`, each taken only as a
whole number within bounds (1 MiB to 100 MiB; 10 to 5,000), otherwise the default of 1.6. The
day the writes are counted for is the object's own UTC day and never an earlier one than the
last day it wrote on: a clock set back does not hand out a second day's writes.

**The events log (SEC-17).** In the person's own database: what happened (a sign-in, a
sign-out, a session ended from another device, a vault started, the vault unlocked, a wrong
proof shown for it, an email change, an erasing asked for, called off, or done: 1.11; an export
made, which of the two files: 1.15), when, and
in which session, with the label of that session's device (the server's few fixed words for a
browser and a system, "Chrome on Windows": nothing about the person, and what the list of sessions
already shows). No contents. Twelve months are kept, and at most 500 lines of each kind. An opening
of the vault is one line for each session, at its latest opening, and so is an export of each file
(1.15): a session that opens it again replaces its line, so that no session, however often it shows the passphrase, pushes another's
opening out of sight (the second-model review of 1.11's finding 4). Openings are kept to a number
of their own, eight sign-ins a day for the twelve months (2,928), so that the owner's own use does
not push another's out before the year is up (the review of 1.11, finding 4). Each
kind is counted apart, so that no number of lines of one kind pushes a line of another out of
what is kept: not sign-ins a wrong proof (the review of the door, finding 2), and not a right
proof shown over and over the erasing of a vault. Each line written lets go of the lines that
are past twelve months, found through an index on their time, and of those of its own kind past
the 500, found through an index on their kind: a line pushes out only lines of its own kind, and
what it reads is about as many index entries as a kind keeps (the review of 1.11, finding 5b).
The events call answers the newest 50 lines of all kinds together and,
with them, however many lines came after, the newest of the kinds a person must not miss: wrong
proofs, thirty, as many as can be made in a day (1.9); the vault opened by sessions other than
the one asking, the newest 240 of them, eight sign-ins a day for thirty days (the review of the
devices' screen, finding 3; of 1.11, finding 4); and ten each of the vault
made, an erasing asked for, called off and done, the email address changed, and each of the two
files exported. So no number
of sign-ins hides from the owner that the passphrase was guessed at, that another device opened
the vault, or that it was asked to be erased; and two weeks of the owner's own sign-ins, each
opening the vault, leave another device's opening in sight. Each line carries the id of the
session it is about, which is one of the owner's own and signs nobody in, and its label, so that a
device is named after it has signed out; and the answer says how many wrong
proofs there were in the last 24 hours. The lines are read through an index on their kind,
each set by a query of its own (Cloudflare's SQLite takes few terms in one compound query), so
that a kind's newest lines are read without reading the others': rows read count toward the
plan's daily number (LIM-1). The indexes are newer than the databases made before them, and are
made where they are needed, at the next line written or read. The list of sessions says of each whether it is unlocked, and whether it
has opened the vault since it signed in (1.9, "Unlocked, and having opened"). The screen that
shows both is in 1.10. A sign-in that fails is not logged:
that would let a stranger write to a person's database. A wrong proof is, because only a
signed-in session can show one and 1.9 counts them. Erasing a vault is logged (1.11); exports
and consent changes are not yet, and come with the screens that do them.

**The other way in.** `Internal`, reachable only over a service binding from the accounts
service: `accountGone(id)` sets a new stamp, empties the account's object (`deleteAll`) and
takes it off the registry, in that order; `accountChanged(id)` sets a new stamp and ends all
the account's sessions; `count()` says how many accounts are noted. All answer normally for an
account that was never here, and the first two throw when they fail, so that the caller tries
again; a notice whose stamp could not be set does nothing else.

**The weekly sweep (ARCH-10, `sweep.ts`; added 2 December 2026, the owner's go-ahead the same day).**
The notice is the way an account's data goes when the account is deleted at changle.ca; the sweep
is the net under it, for a notice that never came. Once a week the registry's alarm (set by the
first account noted; a Durable Object alarm, so no Cloudflare setting changed) asks the accounts
service, a hundred ids at a time, which accounts it still has (`Handoff.exists`), and does for an
account it does not have what the notice does: a new stamp, the object emptied, the entry taken
off the registry. Erasing cannot be undone, so the service's word is believed slowly:
- an answer that is not one (it throws; it is not a list of ids; it names an account not asked
  about) stops the sweep with nothing written, and the alarm wakes again a day later;
- an account found missing is only noted, with when; it is erased by a sweep at least six days
  later that still finds it missing, so a fault of a few days in the service erases nothing. Found
  there again, or signing in meanwhile (a sign-in is noted only once the service traded its code),
  it is unnoted;
- if more than half of the accounts asked about are newly missing (from four up), the answer is
  taken for a fault: nothing is noted or erased, and it is logged as an error ("the sweep did not
  believe the accounts service"). Those noted at an earlier sweep are not counted, or a registry with many
  of them could never be swept again;
- an answer that every account asked about is missing is what a fault most likely looks like (a
  service reading an empty store), and also the true answer once the last of a few accounts is
  deleted. It is believed, but at such a sweep only an account missing for four weeks is erased,
  and it is logged as an error each time ("the sweep found every account missing"). (Refusing an
  empty answer outright, as first done after the review, would have left a registry of one
  deleted account never swept: the reviewer's second look, finding 1.);
- at most twenty-five are erased in one waking; the rest wait a day.
Each erasing is done on its own, so one that fails is tried at the next sweep. The cost: one call
to the service per hundred accounts, and up to twenty-five erasings, per waking; well within a
Worker's limit on calls until tens of thousands of accounts. Reviewed by Claude Sonnet (SEC-9,
`reviews/weekly-sweep-sonnet.md`). Tested on Node: the sweep's rules (`tests/sweep.test.ts`, with
SQLite), and through the shell: the alarm set by the first account, waking a week later or a day
later when the service gives no answer; a sign-in taking off a wrong mark; and an account whose
notice was lost erased by the second sweep after it went missing (`tests/second-shell.test.ts`).

**Decided here.** A restored database can bring back sessions that had been ended, up to
twelve hours' worth: the restore runbook ends every session of a restored account
(`accountChanged` does it). The device's `Remote` over HTTP (`web/remote.ts`) throws for every
answer that is not the store's, which `sync` reports as no answer, and marks apart the one the
screen must act on: the server saying this browser has no session.

**Tested.** On Node: every rule above that is a function, and each of 98 of their checks taken
out in turn fails a test. A sign-in and a notice are run in every order their steps can come in
(`tests/flows.test.ts`): each call on another object is a step, a call into an account's object
is three (it arrives, the object's question reaches the registry, the answer comes back), which
gives 715 orders for nine steps of a sign-in and four of a notice. That is done for a deleted
account and a changed address, for an account that was here before and one that was not, for a
code that the change dropped and one it left, for someone else's notice, for a notice that
fails at its work and is sent again (5,005 orders), and with each step of the sign-in made to
fail in turn. After every step the registry must know of every database there is; at the end a
deleted account has no database and no entry, no session lives that was opened by a code traded
before a change, and no session exists that the sign-in did not say "ok" for. The object's own
class is loaded on Node as well (`tests/objects.test.ts`), with a registry whose answer the
test holds back, to show that a notice's work done meanwhile is counted, an emptying before it
is over included. Signing in is run with each of its writes failing in turn, for a first
sign-in, a second and a ninth: the database is left exactly as it was.

On the local runtime: T-1 and T-2 (two people, through every route, with each other's names,
tokens and ids), T-3, T-22 (every route, sync included, from other origins and from the main
site), T-23 (each gate), T-14, T-6 (two devices sync real sealed records through the Worker,
and every file the runtime kept is searched for what they wrote), the body limits, `Internal`,
the registry, and that everything is still there after the runtime stops and starts. A notice
is made to come while a code is being traded (the stand-in for the accounts service sends it
from inside its answer to the trade): the sign-in is turned away with nothing opened, for a
changed address, for someone else's notice, for an account's first sign-in and for a deleted
account, which is then off the registry. And a transaction inside a transaction is shown to do
on the platform what signing in takes it to do: the outer one failing undoes the inner one's
writes, and what was thrown comes out as the thing that was thrown. Fourteen checks in
`worker.ts` were taken out in turn: each fails a test there. So does each of 68 on Node that
hold the gate's list, the two limits, what an address is and where a sign-in starts.

**What the first deployment showed (27 November 2026).** The first deployment had the gate
shut, and was asked for each kind of thing from outside. `/` and `/enter` answered the two
lines of "not open yet" with 403. The script, the styles, the fonts and the licences were not
handed out (404): the file store is not served past the gate. Every `/api` route answered
"closed"; with another origin, or none, "origin". Plain HTTP was sent on to HTTPS. Cloudflare
took the two rate-limiting bindings on the Free plan, and its build could attach the custom
domain. Its logs kept nothing of those requests: with the line for each request switched off
(`wrangler.jsonc`), no event was stored. One thing it added: Cloudflare puts an inline script of
its own (its bot check) at the end of every HTML page of the zone. Neither page's policy lets
an inline script run, so it changes the bytes of the page and not what the page does; switching
it off is a setting of the whole zone and was left alone. The build runs on Node 24, the tests
on Node 22.

With the gate open to the owner (the second deployment, the same day), asked from outside
again: the page is handed out with its own policy, and the script, the styles and the fonts
with a year's keeping; a request with no cookie is "signed out" (and not "not set up": both
limiters are bound); a cookie naming a made-up account is "not admitted" and is taken away;
a made-up code with no nonce asks nobody; `/enter` come to from another site, from the main
site or from a typed address goes to the page and sets no cookie. One sign-in was made in the
owner's own browser session, as far as the screen that asks for a passphrase and no further:
the code was gone from the address, the server said "no vault yet", one session, one line in
the events log; signing out ended it. The page's script could not read the session's cookie,
and the browser's storage held nothing. The limiter limits: of 26 made-up codes sent from one
address in two seconds, twenty were asked about and six were told to slow down. Cloudflare's
logs kept nothing of any of it.

Two things Cloudflare adds that the code does not ask for, both settings of the whole zone and
left as they were. First, its script monitor (Page Shield) puts a report-only policy on some
answers of the page, and with it the browser reports to an address of Cloudflare's the scripts
the page loads and the addresses it connects to. Those are addresses only (no contents, no
cookie, no fragment), and Cloudflare carries every request anyway; but it is the browser
telling a third address what the page does, which "the page asks nothing of any other origin"
(T-8) does not cover. Second, its analytics beacon and its bot check are written into every
HTML page; the page's policy lets neither load or run. Whether to switch these off for this
hostname is the owner's to decide before Phase 3, and the privacy notice has to name what
stays on.

Still to be seen on a deployment: what the reviews list under "Only a deployment can show"
that needs a phone or real use (the word sent as a page is left, the idle lock on phones, the
passphrase's cost on a slow phone, a largest push's time on the Free plan).

**Not in this.** Erasing a vault and its seven-day delay (VAULT-5, VAULT-7): it is 1.11. The weekly sweep
(ARCH-10), added later: see "The weekly sweep" above. Consent and eligibility. The app's pages, and with
them the page that finishes a sign-in and the content security policy of pages that load
something (SEC-2). The main site's page that asks for the code. The limits of the platform at
their real sizes, and what a call is billed, which only a deploy can show.

### 1.9 The ways in: where wrapped keys are kept, and proving a secret (VAULT-1, VAULT-7, threat 1)

Until this version the wrappers of 1.1 were kept nowhere but on the device that made them. They
are the "wrapped keys" VAULT-1 has the server store, so that a second device can open the vault.
The question this section answers is who the server gives one to.

**Not to everyone who is signed in.** A session takes the account's mailbox and nothing else
(ARCH-6). If a session were enough to fetch the passphrase wrapper, whoever took over the
mailbox could fetch it once and test passphrases against it on their own machine for as long as
they liked: the floor of 1.4 would be all that stood in the way, and the threat model's "unlock
attempts are rate-limited and logged" (threat 1) would limit nothing. So a wrapper is handed
only to a session that first proves it knows that wrapper's secret, and every wrong proof is a
guess the server counts.

**A proof (`vault/proof.ts`).** 32 bytes made from the secret the way a wrapping key is made,
and separately from it:

- for a passphrase, PBKDF2-HMAC-SHA-256 over the normalized passphrase (1.4), with the same
  count as a new wrapper's (600,000), and a salt of its own: the bytes of
  `moneylens/v1/proof/passphrase/<vault id>`, a line feed, then 32 random bytes;
- for the recovery code, HKDF-SHA-256 over its 20 bytes, with a 32-byte random salt and `info`
  `moneylens/v1/proof/recovery/<vault id>`.

The words that go into a wrapping key begin `moneylens/v1/passphrase/` and
`moneylens/v1/recovery/` (1.1); a proof's say "proof" before that, and a vault's id cannot
contain a slash, so no vault and no salt make the one into the other. A proof therefore says
nothing about the wrapping key made from the same secret, or about the proof for another vault.

The server keeps, for each way in: the wrapper as text, the proof's parameters (version, kind,
the salt, the count), and the SHA-256 of the proof (`server/ways.ts`). It understands none of
it. What it holds is worth to someone who reads its storage exactly what the wrapper alone was
worth: something to test guesses against at the full price of each guess. The proof adds no
cheaper test, because it costs what the wrapping key costs.

The parameters come back from the server, so a device checks them as it checks a wrapper from
storage (`isProofParams`): a count under the floor is refused. A server that asked for a
cheaply made proof would be asking for a cheap way to test guesses.

**Opening a vault on a device** (the requests, all behind a session, 1.8):

1. `vault` says which vault there is, which ways in (their ids and kinds, nothing to open
   anything with), and whether this session is unlocked.
2. `vault/way` gives the parameters of one way in's proof. Nothing secret is in them.
3. The device makes the proof from what the person typed and shows it: `vault/unlock`. The
   object hashes it before anything else (`proofsIn`; hashing waits, and `act` does not), and
   compares hashes, every character.
4. Right: the wrapper is the answer, the session is marked unlocked, and the device opens the
   wrapper as in 1.1. Wrong: no wrapper, the guess is counted, and the answer says how many
   more may be wrong.

A wrong passphrase and an altered wrapper are no longer one case: the server's "wrong" means
the proof was wrong, and a wrapper that then does not open under the same secret was altered
(or the proof's parameters were). The screens can say which.

**Counting.** Wrong proofs are counted across the account's sessions and its ways in, in one
count for strangers and one for each known device (below): ten in an hour, thirty in a day. Past
either, every proof in that count is turned away unlooked at, the right one included, with the
time until one more may be shown. Looking at the right one past the
count would be looking at all of them, and the count would count nothing. A right proof is not
counted and can be shown as often as a device needs. Each wrong proof is a line in the events
log (SEC-17), and so is each unlocking; what is turned away past the count writes nothing, so a
stranger with a session cannot fill the log or the table. A clock that goes back does not hand
guesses back: a try made under the later clock counts until the clock has passed it again, and
a day more. Thirty a day is about eleven thousand guesses a year against the floor of 1.4.

**Known devices.** A device that shows a right proof through `vault/unlock` without a token gets
one in that answer: 32 random bytes, made before the request's transaction (hashing waits) and
kept only as their SHA-256 in `known`, at most sixteen, the one seen longest ago going first. The
app keeps the token in `localStorage` per vault and sends it with the four requests that carry a
proof; it is hashed with the proofs (`proofsIn`), so `act` never sees it. A known token names that
device's own count; no token, an odd one or one not kept is a stranger's. So whoever holds only the
mailbox fills the strangers' count and no other: the owner's devices that have opened the vault
are not kept out by it. A token opens nothing and is not a secret of the vault: taken from the
device (by a script on the origin, or with the device), it gives one more count of thirty a day,
and the holder could fill that device's count. A device is marked seen only when its proof is
right, which is counted among the day's writes (section 3): wrong, it writes only its try, and
turned away it writes nothing, as a stranger does not. An erasing asked for waits while any count
is full (`turnedAwayUntil`, 1.11). Erasing the vault forgets the known devices; a new passphrase
or recovery code does not. Accounts made before this have no token yet: their tries are the
strangers', and each device becomes known at its next right proof.

**What this costs the owner.** Someone who holds the mailbox can guess wrong on purpose, thirty
times a day, and keep the owner from opening the vault for as long as they keep at it. They
cannot read anything. Each of those tries is a line in the events log, counted apart from the
other lines so that nothing pushes it out of what is kept (1.8). And the owner is shown them:
the app's screen for devices and events puts wrong tries apart, above everything else, with how
many there were in the last day and the device each came from, and the events call carries the
newest thirty of them whatever came after (1.8, 1.10; the review of the door, finding 2).
Seeing it does not end it. The owner can sign the other devices out there, but whoever holds
the mailbox signs in again, and only taking the mailbox back ends it.
The same person could already sign the owner out and start the vault's erasing. Since version 0.39
this keeps out only devices that have not opened the vault before (a new one, or one whose
storage was emptied): the owner's known devices count apart (above).

**Unlocked sessions.** A session that has shown a right proof is unlocked until it ends or
says it has locked (`vault/lock`, sent when the device drops the key: the fifteen idle minutes
of VAULT-3, or the person locking). The session that makes a vault is unlocked by making it.
Sync, both calls, is for unlocked sessions only: a session that has not unlocked reads nothing,
not even ciphertext (threat 1: "a session that has not unlocked can never read"). This is also
what erasing a vault will go by, when that is built: an unlocked session may erase at once, any
other only after the seven days.

**Unlocked, and having opened.** "Unlocked" is a session's own word, and a session is a
browser. Any page of that browser can say it has locked while another page still holds the
key, and a device that means harm can say so and keep the key. So "locked" tells its owner
nothing about a device they do not know. What the server does know is that a session has
shown a right proof, or made the vault, since it signed in: it notes that once, in a table of
its own (`opened`: the session and the time of the first), keeps the note when the session
locks, and drops it with the session, at the next tidying after it ended. The list of sessions
gives both, and a session that is unlocked counts as having opened whether or not it was noted
(one that unlocked before the table existed). A session that had opened the vault and locked
it again before the table existed is listed as not having opened it, until it ends: when the
table came, that could only be a session of the owner's own. Nothing a session may do goes by the note: sync
and, later, erasing go by "unlocked" alone. The table is newer than the databases made before
it, whose tables were made at the account's first sign-in, so each of the three things that
touch it (an unlocking, the list of sessions, a tidying) makes sure of it first; none of them
is often. A session is noted as having opened the vault only for as long as it lasts: a
device that signs in again is a new session that has opened nothing yet, and what an earlier
one did is in the events log, for as long as its lines are among those shown (section 3).

**The label of each line: a column added to a table that exists.** The first change of the kind
(the README asks for its plan here first). The events table of a database made before it has no
`label`. `eventShape` (account.ts), which every read and every write of the table already goes
through for its indexes, finds whether the table has it and, where it has
no `label` (asked of SQLite by name, `pragma_table_info`), adds it: `ALTER TABLE events ADD COLUMN
label TEXT`. With it comes an index on a line's session and kind, through which a session's opening
is found to be replaced; on a database made before, it is built once over the lines there are (a few
thousand at most: a one-time write, the first time the log is touched after the deployment). SQLite adds a column that may be
null by changing the table's text alone, without writing its rows again, and inside the
transaction it is in (a sign-in's, an unlocking's): checked on Cloudflare's own runtime (`wrangler
dev`) as well as on Node. A database made since has the column from its first sign-in. Lines written
before have none, and the screen says of their device what it said before: one that has since signed
out. Going back to the code before is safe: it names its columns in every statement, and a column
it does not know may be null. Nothing of a vault is in it, so erasing is unchanged (1.11). A test
drops the column before each of the two ways in (tests/openings.test.ts).

**Making a vault.** `vault/start` takes the vault's id and its two ways in, one by passphrase
and one by recovery code, each with its parameters and its proof, and keeps all of it or none:
the vault's row, the ways in, the maker's unlocking and the line in the log are one
transaction. Asked again for the vault that is already there, it answers as before and does
nothing: the ways in stay as they are and the session that asked is not unlocked, so a session
cannot unlock itself, or swap the ways in for its own, by "starting" a vault whose id it was
told. Another vault is refused; replacing one is a reset.

**What the device must not do.** Keep a wrapper once the vault is locked, in storage or in
memory: a wrapper on the device is what the count exists to keep away from guessing. So
opening a vault needs the server each time. The device's cache (1.6) holds sealed chunks only,
as before.

**Not changed.** The format of wrappers and of sealed chunks, how a passphrase becomes a
wrapping key, and `tests/golden.ts`. A proof has its own version number: changing how one is
made would lock people out as surely as changing a wrapper would, so it is added to, never
changed. Two proofs are written down in `tests/proof.test.ts`.

**Tested.** The proof against Node's own PBKDF2 and HKDF, which share no code with WebCrypto's;
that it differs from the wrapping key's bits for the same secret and the same random bytes;
what parameters are refused. The server's rules on Node's SQLite (`tests/ways.test.ts`): what a
vault may be started with, who is given parameters and who a wrapper, the counts to the
millisecond at both edges, who is unlocked and what ends it, and that sync answers "locked" to
everyone else. On the local runtime, a second and a third device open a real vault, by
passphrase and by recovery code, with a wrong passphrase in between, and sync through it. Each
of 75 checks in this code taken out in turn fails a test.

**Not in this.** Removing a way in and passkeys (VAULT-7's lifecycle: each is "show the proof
again, then replace the way in"; a new passphrase and a new recovery code are 1.20, passkeys 1.21). The screens.
A fingerprint of the ways in kept on the device, so that it can tell when they were replaced
behind its back (1.20 says what is shown instead).

### 1.10 The pages: what a browser is handed, and what it keeps (SEC-2, SEC-3, VAULT-3, ARCH-3, T-8, T-24)

The app's first pages are the door: signing in, making a vault, opening it, locking, signing out
(`tools/moneylens/web/app` for what a person sees, `src/app/door.ts` and `src/app/idle.ts` for
what it does). Importing and everything after it come later.

**What is handed out, and to whom.** The Worker hands out the app itself: one page at `/`, the
files the page loads under `/assets/`, and `/licences.txt`. None of it holds anyone's data, so
the gate decides only whether it is handed out at all: shut, `/` is the two lines that say so
and nothing else is there. Who gets in is decided at sign-in, as before (1.8). Every request
comes to the Worker first, these included. The file store behind it is asked for three kinds of
path only (the page, the licences, a plainly named file under `/assets` in at most one folder),
by the path alone (no cookie, no condition and no range of the request goes with it), and only
a whole file is passed on: any other answer from the store is "not there", and of what the
store says only the file and its kind go out. The headers are the Worker's own on everything.
(One of those files, since January 2027, is the lists of shops that seven cities publish: the
same for everyone, asked for by a page whose book has a line that nothing files or that is about
to import one. That it was asked for says no more than that; which shop is looked up is not said.)

**The page's policy (SEC-2).** `default-src 'none'; script-src 'self'; style-src 'self';
img-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none';
form-action 'none'`. It is stricter than SEC-2 asks (nothing is allowed that is not named, and
no form may be sent anywhere: the forms are handled by the page's script). What follows for the
code: no script and no style is written into the page, no element carries a style of its own,
and the two fonts and the icon are the app's own files (`tests/design.test.ts` holds the
screens to that). The script and the styles are named by what is in them and may be kept for a
year; the page itself is never kept. Nothing else on this origin carries this policy: every
other answer keeps the policy of an answer with nothing to load. The page asks nothing of any
other origin (T-8); the one address outside it that the screens know is the link back to the
main site's tools.

**What is written to the screen (SEC-3).** Text, by a library that writes text as text. No
screen builds markup from a string, and nothing a person or a server supplies is ever markup.

**What the page keeps in the browser (VAULT-3, T-24).** In `localStorage`, the language
(`moneylens.lang`); how the offer to install the app stands (`moneylens.install`); and, for a vault with accounts in
more than one currency, public exchange rates (`moneylens.rates`, 1.34); nothing else. In IndexedDB, the cache of sealed chunks (1.6). The
session is a cookie the page's script cannot read (1.7). Not kept anywhere, on disk or after
locking in memory: the passphrase, the recovery code, a wrapper, the key. A wrapper is asked of
the server, used once and dropped (1.9).

**The handoff code.** It arrives in the address's fragment, which is sent to no server. The page
takes it out of the address before it does anything else, reads it only when the fragment is
exactly `#h=<code>`, and trades it once.

**Making a vault: the order.** The passphrase is held to the floor of 1.4 on the device. The
vault, its key and both ways in are made on the device. The recovery code is then shown, and
nothing is kept on the server until the person has said it is written down: `vault/start` comes
after that press. A page closed before it leaves nothing anywhere, and a vault can never exist
whose recovery code was not shown. The key and the code wait in memory on that screen, so the
fifteen minutes of "Locking" below run there too: after them both are dropped, and the person
chooses the passphrase again. The note then says what the page did and no more. It does not
say that nothing was stored: if `vault/start` had been sent and its answer never came (a
machine that slept on it, a connection that broke), the server may hold that vault. The next
vault the person makes is then answered "another", the screen says so, and the passphrase
chosen the first time opens it. If the answer to `vault/start` is lost and the person presses
again, the vault is kept once (1.9): the first request made it and counted the session that
made it as unlocked, the second is answered the same and changes nothing, and the app goes on
to the open vault. Another session that sends the same vault's id is answered the same too,
and is not unlocked by asking.

**Opening.** By passphrase or by recovery code. What is typed as a code but cannot be one (a
character no code has, a symbol missing, a check that does not agree) is said so on the device
and the server is not asked, so a slip of the pen does not spend one of the tries of 1.9. What
the screen says when a vault does not open follows 1.3: "that's not the passphrase" only for
the server's own "wrong proof"; a wrapper this version cannot read, or one that does not open
with a secret the server accepted, is worded as a fault to report and never as a reason to
start over. From three tries left, the screen says how many.

**Locking (VAULT-3).** Three ways. The button. Fifteen minutes with nothing pressed. Leaving the
page. For the fifteen minutes a timer alone is not enough: a machine that sleeps stops the
timer and wakes with most of the time still to run. So the time since the last press is read
from two clocks, the one on the wall and a steady one, and the longer counts; it is read when
the timer fires, when the page is looked at again, and before a press is counted as one, so the
press that wakes a page that should have locked locks it. On leaving, the key is dropped and
the server is told by a request the browser is asked to send even as the page goes. That last
part is best effort: where it does not arrive, the session stays counted as unlocked on the
server until it ends by itself (thirty minutes without a request, 1.7). What an unlocked
session can do without the key is 1.9's: pull sealed chunks and push; it cannot be given a
wrapper without a proof. A page the browser kept and brings back comes back locked.

**Signing out.** The screen says "signed out" only when the server has said the session is
over for this browser: it ended it, there was none, or the account is no longer let in (an
answer that takes the cookie away). When nothing comes back it says so, and that the person
is still signed in. With the gate shut the answer is "closed" and the screen says signed out
as well: nothing is answered for that session while the gate stays shut. Since 2 December 2026
(ADM-5) that answer also takes the session's cookie away, so a browser that comes by while the
gate is shut is signed out for good; a session whose browser does not come by idles out within
thirty minutes, so a gate shut longer than that has signed everyone out. (Until then the cookie
stayed, and a gate opened again within the thirty minutes found the session still there.)

**Told to slow down.** When the limiter of 1.8 turns a request away, the screen says there
were too many requests and to try again in a minute. It does not say the server is at fault,
and nothing is lost: a vault being made is kept at the next press, with the same recovery code.

**The devices, and what has happened (ARCH-8, SEC-17).** One more screen, reachable from
every screen a signed-in person has: before there is a vault, with the vault locked, with it
open. It asks for the list of sessions and for the events (1.8) together, and shows three
things. Wrong tries at the passphrase or the recovery code, apart from everything else and
above it, with how many there were in the last 24 hours and what to do if they were not the
person's own. The devices that are signed in: a name (the server's few fixed words for a
browser and a system, said in the page's language; anything else is shown as it came, as
text), when each signed in and was last used, and, when the account has a vault, one of three
things: it holds the vault open (the server counts it as unlocked); it opened the vault and
then said it had locked; or it has not opened the vault since this sign-in. "Locked" is said
of no device, because that would be the device's own word (1.9, "Unlocked, and having
opened"). Where a device other than this one has opened the vault, the screen says what that
means: it has had the key, whatever it says since, and if it is not the person's own, someone
else knows the passphrase or the recovery code. Those openings are one entry for each kind of
device: how many sign-ins opened it, the latest opening, and each sign-in's time on request; so the owner's many
sign-ins on his own few devices are a few entries, and another kind of device stands on its own
(the review of 1.11, finding 4). Then the other events, each with its time and
the device it was on: this one, one that is still signed in, or one that has since signed out,
by the name its line kept.

Another device can be signed out there, or all the others at once. This device is not offered
in its own list: that is signing out (above). After a press the list is read again, and what
the screen says goes by that list where the answer does not. When no answer came back and the
device is no longer listed, it says the device is signed out; "it was not done" is said only
of a device the server still lists; and when neither the answer nor the list could be read, it
claims nothing. "There is no other device" is said only over a list that shows none: one may
have signed in between the answer and the list, and then the list speaks for itself. A device
that was signed out from elsewhere finds out at its next request, and its screen says signed
out.

**What the page takes from those answers.** Whole, or not at all. An answer in which anything
is not what it should be (a device without an id, a time that is no time, no device or two
that are "this one", an id twice, more devices or lines than the server ever sends) is shown as
trouble with a way to try again, and never as a shorter list: a device left out of the list is
a device its owner believes is not there. A line of a kind this version of the page does not
know is shown as "something else", not dropped. Nothing of the list is kept in the browser.

**The list and the browser's history.** Opening the list is one step of the browser's history,
at the same address, and the page shows the list exactly while the browser stands on that
step: "back", the page's own or the browser's, closes it, "forward" opens it again, and a page
loaded afresh on that step shows it again, over a locked vault as after any fresh load. The
step is the list only while a signed-in person's screen is behind it; come to from any other
screen (signed out meanwhile, or "forward" on the recovery code's screen), the page goes back
off it at once, as "back" would, so that no list is laid over a later screen and the step is
not one more "back" to press before the page is left. The screen behind stays as it was. An open vault stays open and its fifteen minutes run on; when it locks, the list is
read again, and only after the word that it locked has reached the server or has failed to,
so that the list does not say "open" of this device on the word of a server that is about to
hear otherwise.

**Where a sign-in starts.** At a press on the app's own page, which is a link to `/enter`. The
server begins a sign-in there only when the browser says the request came from this origin
(`Sec-Fetch-Site: same-origin`). Sent to `/enter` from anywhere else (another site, the main
site, a link in a message, an address typed in), the browser is shown the app's page and
nothing is begun. So no link and no page signs a person in without a press of theirs; before,
such a link spent one of the account's twelve sign-ins an hour, and from the ninth pushed out
the session seen longest ago (the review of the door, finding 6). A browser too old to say
where a request came from is let on as before, and for it the limits of 1.8 are what holds.

**The main site's page (ARCH-3).** `changle.ca/tools/finance?handoff=<nonce>`
(`site/src/tools/Finance.tsx`, `financeDoor.ts`). It asks the accounts service for a code bound
to the nonce, for whoever is signed in there, and sends the browser to
`https://money.changle.ca/#h=<code>`. That address is written out in the code and never read
from the page's own address, so a code can be taken nowhere else; the code rides in the
fragment. Only what has the shape of a nonce is kept from the address, and what comes back is
used only if it has the shape of a code. With nobody signed in, the main site's sign-in comes
up and the page goes on after it. It goes on by itself, with no press: a link made by someone
else brings a code that never leaves this browser, and that this browser cannot trade, because
its nonce is not the one in this browser's cookie (1.8). What such a link can do is spend the
account's allowance of codes (five a minute, a hundred a day), so that the person's own
sign-ins are told to wait. A press before each code would stop that and cost every sign-in a
press; it is not added, and this is the reason.

**Both languages, and reachable (UX-4, UX-5).** Every word a person reads is in Chinese and in
English, held to that by a test. Every screen goes through the accessibility checks the main
site runs (WCAG 2.1 A and AA) in CI, at a phone's width.

**Tested.** On Node: the idle count with clocks moved by hand (asleep, set back, a timer that
fires early); the door's steps against the server's rules on Node's SQLite; the Worker's page
function with a stand-in file store that answers with what the real one never does in a test (a
redirect, a part, "not changed", headers of its own); the design rules. On the local runtime:
the real files with their headers, and the gate shut. In a real browser against the local
runtime (`scripts/check-app.ts`, in CI): the whole way in, from the main site's page (a
stand-in) through a new vault, locking, a wrong passphrase, the recovery code, the fifteen
minutes (with the vault open, and on the recovery code's screen before anything is kept),
leaving the page, and signing out when the server can and cannot be told; that the address of
`/enter` typed in begins nothing; that nothing
was asked of any other origin; and that the passphrase, the recovery code and the words a
wrapper has are nowhere in the browser's storage, open or locked. Each of 69 checks in this
code taken out in turn fails a test, seven of them in the browser.

The devices' screen. On Node (`tests/devices.test.ts`): the page's reading of the two answers
against the server's own code (two devices, a vault made on one, a wrong try from the other,
one signed out, all the others signed out), and against answers that are not what they should
be, each of which has to come out as trouble; every label the server can make, taken apart;
and what is said after a press for every answer and every list read afterwards. On the local
runtime: three devices on a real vault, read the way the page reads them. In the browser: the
list from each of the three screens that lead to it; a second device and its wrong try, in both
languages; that device signed out when the server can and cannot be told, and what it is told
at its own next press; the same device back, opening the vault and then locking, and what the
list says of it each time; all the others signed out; a list that cannot be read; back, forward
and a fresh load on the step; "forward" on the recovery code's screen; and the fifteen minutes
running out under the list, with the word that it locked held up on its way. Each of 141
checks in the server's two answers, its note of having opened the vault and the page's reading
of them taken out in turn fails a test on Node, and each of 30 in the screens fails the check
in the browser. The earlier such runs over the files this changes (`account.ts`, `ways.ts`,
`App.tsx`: 184 checks, seven of them in the browser) were run again with it, and each still
fails a test. The browser checks
wait by asking from outside the page until a thing is so: the browser's own waiting asks from
inside it by making a script out of text, which the page's policy forbids, and takes a promise
for a yes, so that two checks ("the server is told that it locked") had asked once and taken
any answer. Both ask until it is so now, and pass.

**Limits.**

- A script that ran in the page while the vault is open could use the key, though not take it
  out. The policy above, no script from anywhere else and no markup from data are what stand
  against that; there is no second line.
- Copying the recovery code puts it on the device's clipboard, where other programs can read
  it. The screen says to write it down; copying is the person's choice.
- The request that tells the server of a lock on leaving may not arrive (above).
- The list of devices is read when its screen opens and after each press there. It does not
  keep itself up to date. "Holds the vault open" is the server's count for a session, and a
  session is a browser: a second tab of the same browser is the same line of the list, and when
  one of two tabs locks, the line says "opened the vault, then said it had locked" while the
  other tab still holds the key: it drops it when a sync of its own is turned away, or after
  its own fifteen minutes. The screen never says "locked" for that reason (1.9).
- "Has not opened the vault since this sign-in" is about one session. A device that opened
  the vault, signed out and signed in again is a new line that has opened nothing; what it did
  before is among the events, while those lines are still among the fifty shown.
- Whoever is signed in to the account sees the same screen and can sign the owner's devices
  out (1.9). And signing a device out of MoneyLens does not sign it out of changle.ca, nor the
  other way round: a browser that is still signed in at the main site comes back in with one
  press. The screen's advice says to sign the other phones out there first, and then the other
  devices here (section 3).
- The app's script is whatever the server sends: someone who can change what
  `money.changle.ca` serves can read a passphrase as it is typed. This is section 2's limit for
  every browser app, and VAULT-6's wording does not claim otherwise.

**Not in this.** Passkeys (a new passphrase and a new recovery code are 1.20). Emptying this
device's cache on signing out (it is emptied when the account holds no vault: 1.11).

### 1.11 Erasing a vault (VAULT-5, VAULT-7, T-16, T-25)

**C49 update (1.32):** the waiting-erasure design below is historical. Its delay, holds,
cancellation, alarms and request letters are retired. Immediate erasure and its write-count
carry remain; the current mail and compatibility-route behavior is specified in 1.32.

`src/server/erase.ts`, with its three actions in `account.ts` and the object's alarm in
`worker.ts`; `src/app/erase.ts` and `web/app/ui/Erase.tsx` for the app.

**Two ways.** A session that has the vault open (1.9: it has shown a right proof since it
signed in, or made the vault, and has not said it locked) may erase it at once
(`vault/erase`): it could read all of it, and may let it go. Any other signed-in session may
ask for it to be erased in seven days (`vault/erase-later`). That is the way back for someone
who has lost both the passphrase and the recovery code (VAULT-5: nobody can recover the vault,
so the app offers to start over), and for an owner whose mailbox someone else used to make a
vault first (the review of the door). Both name the vault they mean, and are refused for
another: a device erases the vault it has, never one made since.

**The seven days.** The erasing asked for is kept in a row of its own (which vault, when asked,
when due, by which session). Asking again, by any session, brings it no nearer and writes
nothing. Every signed-in session is shown it: the vault's answer carries it, and each screen of a
signed-in device says when it will be, when and from where it was asked, and how to call it off.
It is called off by a right proof (`vault/unlock`, with a line of its own and an answer that says
so), or with a press by a session that has the vault open already (`vault/erase-cancel`). Either
way it takes a way in. That is a choice: whoever holds only the mailbox can then ask for an
erasing but cannot keep a real reset from happening; whoever knows a way in could read the vault
anyway, and could erase it at once.

**Nobody kept out.** The seven days are seven days in which nothing was done to keep out whoever
holds a way in (the review of this slice, finding 1). Whoever holds only the mailbox can do that
much: fill the count of wrong proofs so that every proof is turned away, the right one too
(1.9); fill the hour's twelve sign-ins; push sessions out with new ones; or sign them out. Each,
while an erasing is asked for, puts it off until seven days after it ends. A wrong proof that
fills the count: seven days after the count frees, which is known when it fills, since nothing
is counted while it is full. The twelfth sign-in in an hour: likewise. A sign-in that pushes a
session out, and a session that signs another out: seven days from then. An erasing asked for
while proofs or sign-ins are being turned away starts its seven days when they are not. Nothing
brings one nearer. So whoever keeps the holder of a way in out can put an erasing off for as long
as they keep at it, and cannot bring about one that the holder could have stopped. The screens
say what puts the seven days off; when proofs are being turned away, the screen that asks for
the passphrase says that this time does not count, and what to do.

**The alarm.** An erasing is done when it is due by the object's alarm, set when it is asked for,
and set again when the vault is read if it is not set for that time already (put off since, or
never set). Reading the vault does not set it otherwise: anyone signed in may read the vault,
and setting an alarm writes (finding 5a). Alarms run at least once and are retried, and are
available to the Free plan's objects; woken early, the object sets its alarm again. Should one be
lost, every request checks for an erasing that is due before it is answered, and does it first:
after the seven days nobody is shown that vault again, whether or not the alarm came. An erasing
asked for a vault the database no longer holds is let go of and erases nothing.

**Letters to the account's mailbox (VAULT-7; `accounts-requests.md`, item 6; added 2 December
2026, `mail.ts`).** MoneyLens knows no address, so the accounts service writes them
(`mailErase` on its `Handoff` entrypoint), to the account's address and to one it changed from in
the last 30 days, in Chinese and English, with no link: calling an erasing off still needs a way
in. Two letters. When an erasing is asked for: from which device (its label, a few fixed words),
when, and the day it is due. When it is done: when, and when it was asked for. Nothing else goes:
no content of the vault, nothing the request said. Each is queued in the transaction that asks
for or does the erasing (inside a `try` there: a letter that cannot be queued never keeps a vault),
sent before the request that queued it is answered (or by the alarm that did the erasing), after
the erasing's alarm is set, with five seconds for the service to answer; should it not take the
letter in time, the object's alarm tries again within the hour, every hour, until it does. A letter about an erasing goes with the due time as it stands
when sent (holds put it later), and no more once that erasing is called off or done; one that
an erasing was done carries the time it really was, and is let go of after 30 days not taken.
The service mails each letter once (per account, letter and time asked) and at most ten a day
per account, so a request retried, an alarm run twice or a letter sent twice mails once; and a
letter is queued only when an erasing is newly asked for or done, and at most three letters
that one was asked for in any 24 hours, so asking, calling off (which needs a way in) and asking
again cannot fill the service's ten a day. Accepted (the review, finding 2): a letter in flight
while the owner calls the erasing off still reaches them. An immediate erasing by a session that has the vault open sends
none: it could read the vault. Reading never makes the table, so an emptied database (an
account deleted) stays empty. Tested on Node: the letters through the object, sent before the
answer, refused and tried each hour until taken, called off before taken and never sent, done
late by a request and dated then, a service that never answers holding the request five seconds
(`tests/second-erase.test.ts`, "item 6"); the queue and the daily cap on their own
(`tests/mail.test.ts`). Reviewed by Claude Sonnet (SEC-9, `reviews/erase-mail-sonnet.md`).

**What goes, and what stays.** Erasing lets go, in one transaction, of the vault's chunks and
its row (chunks.ts), its ways in, the wrong tries counted against them, which sessions hold it
open and which have opened it (ways.ts), and the erasing asked for. Table by table, never
`deleteAll`: the account, its sessions and its events stay, and the line that says the vault
was erased is one of them (by the session that did it, or in no session's name when the seven
days did). What the vault wrote on its last day is kept too, and a vault made the same day goes
on from that count, so that erasing is no way to more writes in a day (LIM-1). After an
erasing any device may make a new vault, with ways in of its own (1.9).

**On the devices.** The device that erases goes to the screen for a new vault, which says that
the vault was erased. A device that comes to that screen (no vault on the server) empties its
own copy of the vault that was (idbcache.ts): what was sealed with a key nobody can unwrap any
more is not left lying. A device whose vault went elsewhere, or by its seven days, is told so at
whatever it asks next: erasing at once and calling off name their vault and answer "gone" (or
"another", when a vault was made since) before "locked" (finding 3); a sync is answered that
it holds nothing open; and the screen that asks for the passphrase, told there is no way in,
asks where things stand. Each then goes to the screen for a new vault, which says that the
vault was erased, elsewhere or by its seven days. A right proof that calls an erasing off brings
the person to the open vault with a note that says so, and how to erase it after all. Erasing at
once needs a word typed (清空, ERASE), so that one press does not delete everything; starting
over is a page that says plainly what losing both secrets means.

**Tested.** On Node, against the server's own code: what goes and what stays, table by table;
who may erase at once and who may not, and the vault named; the day's writes carried to a new
vault and starting again the next day; asking, asking again, being shown it from every session,
a millisecond before it is due and at the time, with a session's request and with the alarm and
none; calling off, by whom, and by a right proof; each way of keeping someone out putting an
erasing off, and none bringing one nearer; asked for while proofs or sign-ins are turned away;
someone with only the mailbox guessing every five minutes for eight days while the owner shows
the right code every three hours (he never gets past the count, the vault is not erased, and his
next right proof once they stop calls the erasing off); an erasing of a vault no longer held;
damaged rows; the lines kept in sight after an afternoon of signing in and out; what each line
written reads, by its query plans. The object's alarm, run on Node with a stand-in for the
platform's storage: set once, set again when put off, set again when woken early, and a refused
one no failure. The app's side, against the server's code and against answers that are not what
they should be. On the local runtime, the events call with its sets of lines. In the browser:
starting over from the screen that asks for the passphrase, the notice on every screen, the
screen turned away for too many tries, a device that had the vault open calling it off with a
press, opening calling it off, a vault gone while a screen asked for it, erasing at once only
once the word is typed, each device's copy emptied (with a sealed blob in it), a new vault made
after, and another device that had the vault open finding out.

The code's checks were taken out one at a time, in a copy of the tool. In the first round: of
78 in the server's and the app's code, 76 failed a Node test at first; of 20 in the screens, 18
failed the browser check; the four that lived came from three gaps, closed with tests (an
erasing row whose session is no text; the list of devices knowing the three new kinds; a new
vault leaving nothing in the device's copy, so that emptying it could not be seen). After the
review: of 42 in what changed for it, 38 failed a Node test at first; three of the four that
lived now do (a hold that would bring an erasing nearer; the app saying, never or always, that
opening called one off), and the fourth changes nothing that can happen (the hour's count never
holds more than ten tries); of 11 in the screens, all 11 failed the browser check.

**Limits.**

- The owner learns of an erasing asked for by opening MoneyLens, on any device, and, since 2
  December 2026, by a letter to the account's address and to one it changed from in the last 30
  days ("Letters to the account's mailbox" above). Whoever asked for it may hold the mailbox,
  and so read the letter too. Someone who holds the mailbox can therefore still have the vault
  of an owner who neither opens MoneyLens nor reads that mail for seven days erased. They cannot read it. The operator may be able to
  restore a database from the platform's recovery history for up to 30 days (BAK-3, 1.12),
  which would be the way back then (section 3). Since the import page, this is the loss of
  statements that can be imported again from the bank, not of the only copy. That history also
  holds an erased vault's wrappers and verifiers for those 30 days: whoever can read it could
  guess at the passphrase offline, as they could while the vault was alive (third look).
- The operator's gate keeps the account out too (the third look, finding 1, fixed in 0.24 and
  0.25). While it does (shut on purpose, failing shut, the account taken off the list), no
  request reaches the vault and nobody can call an erasing off. So the object wakes every hour
  while an erasing is pending, whether the gate is shut or not (`nextWake`: 0.24 looked at the
  gate only when the alarm came at the due time, and a gate shut for most of the seven days and
  open again before it went unseen, the review of the fixes, finding 1). Woken while the gate
  keeps the account out, it does not erase: it puts the erasing off as any keeping out does, so
  that the erasing falls due seven days, less an hour at most, after the gate last kept the
  account out (`account.ts`, `wakeErase`; tested with the platform's alarms run hour by hour,
  with the gate shut, the account not on the list, and no setting to read). A request sets the
  alarm only when none is set, or one is set for later (as an object set it, for the due time,
  before 0.25). And a right proof is looked at before an erasing that is due is done: whoever
  holds a way in calls it off even when its seven days ran out while nobody could reach the
  vault (an alarm lost, or the gate shut). Any other request, a wrong proof included, finds a
  due vault erased, as before. An erasing pending costs an alarm an hour (168 for its seven
  days), and a small write each of those hours the gate keeps the account out.
- What the main site does to keep the owner out reaches MoneyLens since 0.38. The accounts
  service calls `Internal.accountHeld(account, until)` for an account that has used MoneyLens
  when its sign-in codes for the hour are used up (until they come back), a code is voided after
  five wrong tries, its handoff codes for the minute or the day are used up (until they come
  back, a day at most), a phone is signed out by another, its address changes, or it is kicked
  or shut out (each at that moment). Each puts an erasing asked for off until seven days after
  `until`, as a hold here does (`account.ts`, `heldElsewhere`); nothing else changes, nothing is
  written, and an account never set up here is left as it is. A time further off than two days
  (`HELD_MOST`; the main site's longest hold is a day) is taken as two days from now, so that no
  mistake there can put an erasing off for longer, or leave a due time that cannot be read back.
  The notices go by the accounts service's retrying road (sent at once, then a minute to a day
  apart until one is answered), so one may come late or twice: a hold only ever puts an erasing
  off, and the due time it would write must read back as one (`holdErase` throws otherwise, the
  row untouched; the review, finding 1). But one that comes after the erasing was done is too
  late: the protection is as quick as the notice, which is why the accounts service sends it at
  once (the review, finding 2). An id or a time that is not one is thrown back, for the accounts
  service to see. Tested on Node and on the
  platform (`tests/erase.test.ts`, `tests/second-erase.test.ts`, `tests/platform/server.test.ts`).
  Still not seen here: the object kept too busy to answer from many addresses at once, and the
  main site down. The mail planned for when an erasing is asked for would tell the owner; it would
  not stop the clock.
- The price of the holds from the main site (the accounts service's non-author review named it,
  and it comes with item 5 itself): its sign-in codes are counted by address, so whoever knows
  only the address can use up an hour's codes, or void codes with wrong tries, every hour, and so
  put off for as long as they keep at it an erasing that someone without a way in asked for: a
  reset. The owner who can open the vault is not held: erasing with the vault open is done at once
  (above). A reset is asked for by someone who has lost both secrets, whom nothing here can tell
  from whoever holds the mailbox; so the vault is kept rather than the reset's day, which is the
  choice 1.11 made for every other hold (settled here on 30 November 2026, as the accounts chat
  left it to MoneyLens). The one who asked sees the day move on every device, without being told
  why (to be said in the app). What would end it is at the main site: codes that a stranger cannot
  use up for the address's owner. Considered and left for later (the review): a ceiling on how
  far the main site's holds alone may put an erasing off, which would let an intruder who keeps
  the owner out for that long erase the vault; acceptable only once the account's addresses are
  mailed when an erasing is asked for (`accounts-requests.md`, item 6), so that the owner learns of
  it within hours.
- Deleting the changle.ca account needs only a main-site session, and once its notice reaches
  MoneyLens (`MONEY`, `accountGone`) the vault goes at once: no seven days, no notice, no
  calling it off (the second look at 1.11, finding 7). The binding was added on 27 November 2026,
  a day before the owner chose that it wait for deleting to wait seven days (`accounts-requests.md`,
  item 4); found on 29 November and the owner told, and settled that night (#1017): deleting an
  account that has used MoneyLens now waits seven days, shown on every signed-in phone and
  cancellable there or by a link mailed to the account's address, and MoneyLens is told only when
  the account is deleted at the end. To
  settle before it is (section 3).
- Whoever holds the mailbox can put an erasing off for as long as they keep someone out, a
  reset included. The owner who has lost both secrets takes the mailbox back first (a new
  address at changle.ca), then asks. Likewise a vault made by whoever took the mailbox first is
  theirs to call off, since they hold its ways in, for as long as they can sign in.
- The alarm cannot be run on the local runtime without waiting the seven days. On Node the
  object's alarm, and the setting of it at each answer, are run with a stand-in for the
  platform's storage; that the platform fires it, retries it and keeps it through a deploy, and
  what setting it costs, only a deployment shows.

### 1.12 Importing a statement (IMP-1 to IMP-6, ACC-2, ACC-3, VAULT-3)

The import page is laid over the open vault (`web/app/ui/Import.tsx`; what it asks of the
readers is `src/app/importing.ts`, of the vault `src/app/ledger.ts`). From here on real
statements go in, so the reviews' obligations for it are each answered below.

**The order.** The account first: one the vault holds, or a new one with its kind and currency.
They are what the readers need (a card's file reads the other way round from a bank account's),
and a layout kept with that account is given to the reader with its next file. Then the file:
a CSV, OFX, QFX or PDF, read in this browser. A CSV file can leave two things open, the order of
the day and the month, and which way the money went; each is asked, with the file's own lines
as they were read, and an answer changes one field of the layout, with which the file is read
again. A table that two readings fit is shown (its first rows, numbers masked as `csvPreview`
masks them) and the person says which column is which; the reader refuses rather than choose.
A file with several accounts gives one at a time. Then the preview, which saves nothing:
whether the balances add up (ACC-2), which lines the account holds already and which it may
(ACC-3; the person says whether those are new), and what each new line would be filed under.
Then saving: the lines are sealed into the vault, with a record of the import and the layout
the person confirmed, and sent.

**Where the file goes.** Nowhere. Its bytes and its text are held in the page's memory while
the screen is shown, to be read again with an answer, and go with the screen. Nothing of it is
kept in the browser's storage but the vault's sealed lines: tested, after a statement is saved
and after one is half read when the vault locks (the plain storage holds the page's language
and nothing else). What is kept in the vault is what ledger.ts keeps: no account or card
number past its last four digits, no name, no address (IMP-6), and a mark of each of the
layout's column names, not the words (`headerMark`: a header that names its holder is not
kept; the review's finding 7, fixed in 0.24). A layout kept before the marks still matches by
its words. Statement text is written into the page as text only (Preact writes
text; nothing is set as markup).

**PDF.js and the page's policy.** A PDF's text is taken out by PDF.js in a Web Worker (IMP-4),
with what the file could run turned off (`isEvalSupported: false`, no fonts loaded, no system
fonts: `src/web/pdf.ts`). PDF.js and its worker are two scripts of the app's own
(`assets/pdf-<hash>.js`, `assets/pdf-worker-<hash>.js`, built by `scripts/build-app.mjs` from
the same build of PDF.js as the statement check), loaded only when a PDF is chosen: the rest of
the app does not grow by 1.7 MB. The page's policy gains `worker-src 'self'` and nothing else:
no blob or data URL, nothing from elsewhere. (Without the line, a worker falls back to
`script-src 'self'`, which allows the same; written out, what may start a worker does not hang
on what scripts may load.) The worker's own answer carries the policy of an
answer with nothing to load (`default-src 'none'`), so the worker can load nothing either. A
worker that runs past its time is ended (IMP-4), and so is one still reading when the screen
goes.

**The readers' worker (0.25).** CSV and OFX files, and a PDF's pages once PDF.js has taken them
out, are read in a worker of the page's own too (`assets/reader-<hash>.js`, the readers alone;
`src/web/readerload.ts`, `web/app/reader.ts`): a file made to be slow keeps that worker busy,
not the page, and a reading past IMP-4's 30 seconds is given up and the worker ended (the
review's finding 3, fixed in 0.25). It is sent the file and what the readers are told, and
answers with what it read; it loads nothing (its answer's policy is `default-src 'none'`). It
is started when a file is first read and ended with the screen. The readers' code is in that
script alone (UX-7: the app's own script is 162 KB, the readers' 41 KB come when a file is
read; tested in the browser, by what each script holds). What the screen asks of the person
(the questions, the columns) is in the app's script (`src/app/answers.ts`), and the marks of
column names are apart from the readers (`src/core/marks.ts`).

**The idle lock** covers the import screens: they lie over the open vault, whose fifteen
minutes run on beneath them (VAULT-3). When it locks, the screen goes, and with it whatever was
read; a file being read goes with the readers' worker, a PDF with PDF.js's, and so does a
PDF.js worker still coming up (the review's finding 4, fixed in 0.24: the loader gives up a
start that an end overtook; in 0.25 a start after that end is a new one, not that one, the
review of the fixes, finding 5). A long parse is not a press, and does not keep the vault open;
since 0.25 it is the worker's, and the page's own clock runs on through it. Tested with a
statement half read.
Another tab that locks the vault on the server is not seen by this screen until it saves, or
until this tab's own fifteen minutes run out: the statement is then sealed into this device's
copy and waits for the next opening (finding 2). While a second tab cannot hold the copy
(`cacheTaken`), that tab cannot have the import screen open.

**What could not be sent.** Saved, the lines are sealed into this device's copy at once and
then sent. A file past the readers' 10 MB is refused before a byte of it is read (finding 5).
When this device's copy cannot be written (a full disk, a browser that refuses), nothing is
sent either, since a copy is on record before it leaves: the screen says the statement may not
be saved and how to tell (finding 8; tested in the browser by refusing every write), and the
open vault and the import screen say so when the copy cannot be opened. A sync that throws only
after the server took everything (the copy refused its last write) is said as sent: nothing is
left to send (the review of the fixes, finding 3). In a window that keeps nothing (a private
one: the copy is in the page's memory), what did not reach the server is said not to be saved,
not to be on this device (finding 4). What is said is one function, tested case by case
(`src/app/saving.ts`). When the answer is that the session no longer has the vault open (423), the page
says the statement is on this device and goes to the server when the vault is opened again,
then asks where things stand; the copy sends it at the next opening (tested). When the vault is
gone from the server, it says the statement was not saved. When today's writes are used up, it
says so, and that a vault erased today counts toward them (the day's count is carried, 1.11);
when the vault is full, that the statement could not go to the server.

**Membership.** An imported statement is one use under Steve's rule of 26 November 2026
(`docs/membership.md`), not counted while MoneyLens is by invitation. The page asks
`mayImport` before it saves, which says yes for now; when MoneyLens opens to everyone it asks
the accounts service through the server, and tells it nothing but that a statement was
imported.

**The recovery window (BAK-3).** Cloudflare's documents for SQLite-backed Durable Objects say an
object's database can be restored to any point in the past 30 days (`getBookmarkForTime`,
`onNextSessionRestoreBookmark`). So rows deleted from a vault's database, by erasing it or by
anything else, can be brought back within 30 days, by code in the object (there is no button for
it) that restores the whole database, the account's sessions and events with it. Whether an
object emptied with `deleteAll()` (an account deleted, `Internal.accountGone`) can be restored
the same way is not said there; it is to be tried before the retention policy states it.

**Tested.** On Node: what each kind of file reads as, and what is refused; each question, its
answers and the file read again with them; a table two readings fit, the person's columns, and
what makes no layout; a PDF's pages through PDF.js; and a file's whole way in, the layout kept
and used for the next file. In the browser: a new account, a refused file, both questions, the
preview, saving and sending, what is kept in the browser, the same file again (nothing new), a
line that may repeat said to be new, a table read by the person's columns, a card's PDF read by
PDF.js in a worker of the page's own (ended when the screen goes; a worker from a blob is
refused by the policy's line for workers), a statement saved while the vault was locked on the
server and sent at the next opening, a file with two accounts (which one is asked, and only it
is saved), and a statement half read when the fifteen minutes ran out. Each check was taken out
in turn, to see that a test fails without it: on Node, 17 of 17; in the browser, 16 of 16. Three
of those the browser check missed at first (a file's several accounts not asked about, the
worker outliving the screen, the policy without `worker-src`), and it gained the checks above
for them; the last it sees by the line Chrome names when it refuses the blob.

**Limits.**

- Real statements may go in now only as the owner's own. Before the accounts service's notices
  reach MoneyLens (`MONEY`), deleting the account must wait seven days as erasing does (the
  owner's choice, 28 November 2026: section 3). The binding was added on 27 November, before that
  choice; the accounts service has made deleting wait since 29 November (#1017).
- What the main site does to keep an account out reaches MoneyLens since 0.38 (1.11), and puts an
  erasing off.
- The columns a person can name are a date, a description, one signed amount or two columns
  of money, and a balance. A file whose money is marked by a word the reader does not know is
  refused, as before.
- Categories are shown, not yet changed: that is the next screen's.
- The review (`reviews/import.md`, Claude Sonnet 5.5) approved the page and found eight things,
  none blocking. Fixed in 0.24: the screen's own "back" left a step in the browser's history
  (1); a PDF.js worker that came up after its screen had gone was left running (4); a file was
  read whole before its size was looked at (5); in 17 currencies the preview showed amounts 100
  times off what is saved (6, now written with the readers' own decimals); a header's words
  were kept in the layout (7); a copy that could not be written left "saving" on the screen
  (8). Said, not changed: another tab's lock is not seen until saving (2, above). Fixed in 0.25:
  CSV and OFX files were read on the page's thread, with no clock (3; above, the readers'
  worker). Also new in 0.24: the preview says when the file's account number is not the
  account's (the person decides).
- The review of those fixes (`reviews/import-fixes.md`, Claude Sonnet 5.5) asked for changes: the
  gate was looked at only at the due time (1, blocking). And: a layout kept before marks was
  given back with its words and saved again with them (2); a sync that threw after the server
  took everything was said as "may not be saved" (3); in a window that keeps nothing, lines that
  went with the screen were said to be on this device (4); a start right after an end joined the
  start that was given up (5). All five are fixed in 0.25, with its tests no longer `todo`; its
  tests that pinned the alarm at the due time now pin the hourly wake. The checks of 0.25 were
  taken out in turn: on Node, 17 of 17 fail a test (two after tests were added: an alarm set for
  later, and a start after an end); in the browser, 2 of 2.
- The review of 0.25 (`reviews/reader-worker.md`, Claude Sonnet 5.5) approved it, and found two
  things, neither blocking, both fixed in 0.26 (readings take turns, each with its own clock and
  fate, and "another account" is not offered while a file is read; and with nothing left to send,
  the statement is said as sent): a second reading started while one is under way
  (by "another account" during a read) shares the worker, so the first one's clock ends the
  second too, and refuses it as if the browser could not read files (1); and a statement whose
  lines the account already all held is said as waiting, or not saved, when the server is out of
  reach, though nothing is left to send (2). Its note on alarms: one set by 0.24 for the due time
  is brought to within the hour by the next read of the vault; an erasing pending when 0.25 is
  deployed wants the app opened once.
  The fixes' checks were taken out in turn: on Node, 21 of 21 fail a test (two of them after the
  loader gained tests of two starts at once and of an end before its script is up); in the
  browser, 5 of 6. The sixth, the size looked at before the file is read, changes nothing a
  browser check can show (the readers refuse the same file a moment later); a test reads it.

### 1.13 The transactions screen (CLS-1, CLS-2, UX-6)

The transactions screen is laid over the open vault, like the import screen (`web/app/ui/Ledger.tsx`;
what it does to the vault is `src/app/transactions.ts`, tested on Node). An account in the open
vault's list opens its lines; "Transactions" opens every account's.

**What it shows.** The lines, newest first, by month: the amount, the words the bank wrote, the
day, the category and where it came from (CLS-2: the person's own choice, a pair of their
accounts, their rule, a merchant, a suggestion; nothing said when nothing filed it). Opened, a
line says why in a sentence. A search finds the lines whose words, or note, hold every word
searched, case and accents aside, in this browser's memory: nothing of a search goes anywhere.
At most a hundred lines are drawn at a time. Every word a file brought is written as text only,
as on the import screen: no link, style or class is made from it.

**What it changes.** A category chosen for one line wins over everything (CLS-1), and can be given
back to the rules. A rule made from a line is offered with the merchant's words (the person can
change them), and shown first for which earlier lines it would change, from what to what; made
with one press, and taken back with one (UX-6). A rule's words are a plain phrase matched as whole
words (classify.ts), never a pattern, so a rule run over every line cannot hang the page. A rule is
never written into the lines it files: taking it back leaves them as they were, and the newest rule
comes first. Only a rule can be taken back this way: an id that is not a rule's takes nothing away
(tested). A note is tidied and held to 200 characters. Nothing is removed from the vault here, so
the import records' counts stay as they were.

**Where it goes.** Every change is made in this device's copy, sealed, and sent, as an import's
lines are; the screen says when the server has it, and what stands in the way when not. The
browser's plain storage holds no word of a line or a note (tested in the browser, after a rule and
a note). The idle lock, a lock on the server, a vault gone and a copy that cannot be opened are
handled as on the import screen.

**Tested.** On Node: listing, ordering and the search; a category chosen, and given back; notes;
a rule offered, made, the newest first, and taken back, with every line as it was. In the browser:
an account's lines, the search, a category chosen with the rule offered for the line like it and
what it would change, the rule made and sent and taken back, a note found by the search and kept
only sealed, and "back" leaving no step of the history. Each check was taken out in turn: on Node,
14 of 14 fail a test (one after a test was added: only a rule is taken back); in the browser,
5 of 5.

**The review (Codex, GPT; card C16).** The first look, at `bf519bf1`, asked for changes, with two
findings that blocked the merge and no others. Both are fixed:

1. A rule was ordered by the time it carried, so a rule from a device whose clock is ahead could
   stay above a new one, and the new rule would not change what it was shown to change. A new
   rule is now given a time just after the newest rule's, or now if later, both when it is
   offered and when it is made; a rule whose time is no time comes last (tested with a rule a day
   ahead, one two days ahead that came in between, and one with no time).
2. A change made while the screen was still getting in step with the server, with the screen
   left at once, was lost: the screen let go of this device's copy (closing it) before the change
   was written. Now a screen lets go of the copy only once the store has written what it holds
   (`room.ts`, `idbcache.ts`), and this page takes the copy again only after that, so the next
   screen opens what the last one wrote (tested in the browser, with the server's answers slowed).
   This holds for the import screen too: a statement the copy refused, said "may not be saved",
   is written then if the copy takes writes again by the time the screen goes, and sent at the
   next opening. Since 0.37 a screen that goes while it is still taking the copy is waited for
   too: the next screen asked for the copy while the first still held it, and said "another
   tab" (`tests/cache-turns.test.ts`; found as a step of the browser check that timed out now and
   then, going back from the erase screen to the home through Privacy and data). It waits at most
   ten seconds: a screen that never lets go makes the next see the copy taken, as before, rather
   than wait without a word (the review of 1.22, finding 5). So would a screen whose last writing
   took longer than that, until the page is opened again.

The second look (`reviews/ledger-codex.md`, at `a2cdf973`) approved: both fixes hold, with Codex's
own tests of each (the second runs the real `openRoom`, `holdCache` and store with stand-ins for
the browser's locks and storage). It found one thing, not blocking: a rule from the vault whose
time is the latest a Date can hold leaves a new rule tied with it, and the older one may win (3;
its test is `todo`). For the next slice: order rules by something that has no ceiling, or refuse
the rule with a word to the person.

**A line split, a line entered by hand, the same line twice (0.27; card C17).** Written by Codex,
reviewed by Claude (`reviews/ledger-edit-claude.md`). A line can be split into 2 to 12 parts of its
own sign that add up to it exactly, each with its own category (the totals count the parts:
`core/analytics.ts`); a paired line is not split. A line can be entered by hand, into an account that is
open, on a day no later than today; it carries no import, and only such a line can be removed, with
undo. When one statement was imported on two devices before either sent it, its lines are there
twice: the screen says how many, shows them, removes them with one press, and puts them back with
another. Alike lines of one import are separate purchases and stay; the import with the most of an
alike set keeps its own; the import records' counts follow (`lines` less, `duplicates` more), so
that they add up to what the statement held. Each of these is whole or not at all. A line paired
with a removed one is unpaired in the same go. Tested on Node (59 tests; each rule taken out in
turn, 18 of 18 fail a test) and in the browser, the duplicates across two devices, one of them cut
off from the server while it imports.

**Speed (0.28; card C18, part 3).** The screen no longer classifies every line to find the
duplicates in sight: it works them out once per change (any change made on the screen, any sync)
and searches their words alone. A line entered by hand is shown open above the list while it is
not among the lines drawn, instead of the whole account being drawn. A refusal is called `full`
only when the vault refused for lack of room.

**The dictionary (card C21).** Common merchants and statement words in Canada (590, from public
knowledge; brands and words only, no people) are filed by themselves, after the person's own
choices, rules and merchant names (CLS-1); the line says so (按常见商户). The list is part of the app:
nothing is looked up and no line leaves the device. Written by Codex, reviewed by Claude
(`reviews/dictionary-claude.md`).

**Limits.** Imported lines are not removed one by one, nor edited (a line entered by hand is
removed and entered again). The person cannot yet name a merchant from the screen. These are the
next slices'.

### 1.14 The overview (ACC-4, ACC-6, UX-6)

Written by Codex from card C18, reviewed by Claude (`reviews/overview-claude.md`). A screen that
reads the vault and changes nothing in it (it keeps it in step with the server, as every screen
does). For a month the person picks (the newest with lines, at first): what came in, what went
out and what was left, where it went and where it came from by category, the months before it
(up to six, from the first month with lines), and the charges that come back (subscriptions and
bills, `core/recurring.ts`). Each currency is apart and never converted (ACC-6). Moves between the
person's own accounts and credit card payments are neither income nor spending (ACC-4), and a
paired line is never taken for a charge that comes back, whatever category the person gave it.
Accounts the person stopped tracking are left out. The charges that come back are described, not
forecast: the next day is said to be only where the pattern points, and nothing says what to
cancel. Only the lines from fourteen months before the chosen month to its end are classified, and of
the year before those the few whose words have come again since (a yearly bill has to be seen twice), so
that years of history do not slow the screen. Words a statement brought are written as text.
Tested on Node (12 tests; each rule taken out in turn, 20 of 20 fail a test) and in the browser
(the month chosen, a category's amount, the table, both languages, axe, nothing sent to the
server by looking).

**Limits.** No budgets or goals yet (the core has none), no chart over more than six months, and
no export of these figures.

### 1.15 Export and the Privacy and Data page (BAK-2, PRIV-6)

Written by Codex from card C19, reviewed by Claude (`reviews/privacy-claude.md`). **Export
(BAK-2):** two files made in the browser from the open vault and handed over as a download; nothing
is sent to the server or anywhere else. The transactions file (CSV) holds every line of every
account, closed ones too, oldest first, a split line one row per part, with each line's category
and where it came from in the page's language. It is UTF-8 with a byte order mark (so spreadsheets
read Chinese), quoted as RFC 4180 says, and a text field that would start with `=`, `+`, `-`, `@`, a
tab or CR is given a leading `'`, so that no spreadsheet runs a statement's words as a formula. The
settings file (JSON) holds the categories, rules, merchant names and accounts, and none of the
transactions, imports or notes. The page says the files are not encrypted. **The page (PRIV-6):**
what the vault holds (counts), what the server holds and cannot read, the two exports, where
records are corrected (the transactions screen), each import with a way to delete its lines (asked
first, whole or not at all, undone while the page is open; a line paired with a deleted one is
unpaired and paired again on undo), that no data goes to an AI, and erasing: the recovery history
may keep a locked copy for up to 30 days (1.12), and deleting the changle.ca account does not erase
the vault yet (ARCH-10), so the page says to erase first. Tested on Node (the export and the
deletion; each rule taken out in turn, 35 of 35 fail a test) and in the browser (both files
downloaded and read back, an import deleted and put back, nothing sent by viewing or exporting).

**Exports in the account's record (SEC-17, card C30).** Written by Antigravity (Gemini), integrated
and reviewed by Claude, reviewed again by a second model (`reviews/export-events-sonnet.md`). After
an export file is made (the Privacy page, the erase screen, the year report), the page tells the
server, without waiting and without holding the file back if it fails: `vault/exported`, from a
session with the vault open, with which of the two files it was and nothing else (no name, no count,
no amount). It is a line in that session's name, of a kind of its own for each file, held to its
500 and shown apart, ten of each (1.8), so another sign-in's export stays in sight on the devices
screen, by its device's name. A session has one line of each file, at its latest export: telling the
server again replaces it, so a session that tells it over and over moves only its own line (the
second-model review). A session without the vault open is refused, and anything else in the body.
The line is the page's word: whoever has the vault open could make a file without this app's
buttons and say nothing, so the record shows the exports made through the app, not every copy
there is; and a notice that does not reach the server (no connection, the page closed first, too
many requests) is lost, for nothing tries it again.
(Since 2 January 2027: an iPhone's app on the home screen has no downloads, so there the file goes by the phone's own sheet,
`giveFile` in `web/app/ui/aside.tsx`, to wherever the person sends it. Put away again, no file was given: nothing is noted in
the vault or told then.)

**Limits.** The year report (card C31) exports the year's table; the overview's month is not exported
on its own ("reports" in PRIV-6).

### 1.16 The demo (UX-1)

Written by Codex from card C20, reviewed by Claude (`reviews/demo-claude.md`). money.changle.ca/demo is
a page and a script of their own: an open vault of invented money (six months, three accounts), made
in the page on each load with a key that cannot be exported, kept in memory only, and gone on
reload. Its screens are the real ones (流水, 看板, 隐私和数据, 导入账单 with a sample statement);
the controls that need the server (lock, devices, sign out, erase) are left out, and a line on every
screen says the money is invented and nothing is sent. The screens reach the server through one place
(`web/app/ui/room.ts`): in the real app exactly as before; in the demo, one in-memory server. The
Worker serves `/demo` as it serves `/`, under the same policy and the same gate. The browser check
counts that the demo asks nothing of `/api/` or any other origin and writes nothing to IndexedDB.

**Limits.** A statement a visitor picks in the demo is read in the page like any other and kept in
memory only (nothing is sent). The demo's home screen is its own copy of the real one.

The main site's page about MoneyLens, changle.ca/tools/finance (opened by itself; with a nonce it is
the sign-in door, unchanged), says what MoneyLens does today, that it is not open yet, and links to
the demo; the Tools tab has its card. Its test holds it to two fixed links and nothing that runs
(reviewed by Codex and Sonnet 5.5, `reviews/intro-codex.md`).

### 1.17 Import starts with the file (card C22)

Written by Codex, reviewed by Claude (`reviews/import-first-claude.md`). The import page opens on the
file. The account is found from it (an open account with the same institution and last four
digits, or, for a CSV file with no number, the one account keeping the same columns; since 31
December 2026 also the one a file with those digits was put into before, or whose last statement
closed on exactly the balance this one opens on), or made from
it (kind, currency, institution and last four as the file gives them, a CSV's kind from its lines),
and the preview says which and why, with one button to change it. An import keeps the last four
digits of its file's number where its account does not go by them, sealed with the rest of it, and
they go when it is undone (IMP-6 as before: no more than four). The questions left are about the
data (date order, sign). Saving is as before: the new account and its lines whole or not at all.

### 1.18 Bright, the dashboard and insights (card C23)

Written by Codex, reviewed by Claude (`reviews/bright-claude.md`). The app is bright (Steve's call,
2026-11-29), as 跟一单 is. The open vault's home screen (and the demo's) is a dashboard: this month's
money out, in and left over with its pace against last month, up to four insights, where the money
went (a ring), the last six months (bars), each with its figures in words. Insights describe the
person's own past lines only (spent more or less than came in; a category well above or below its
usual; the share of money in that was kept; the charges that come back), worked out on the device
like everything else; they advise nothing and say nothing of investing (section 6.1, securities law).

### 1.19 Budgets (card C24)

Started by Codex, finished by Claude when Codex's quota ran out, reviewed by a second model
(`reviews/budgets-claude.md`). A budget is a record of its own kind (`budget`) in the book's group, so
it is sealed, kept and synced like a rule (VAULT-1): an expense category, a currency, an amount for a
month and the time it was made. Nothing about it reaches the server but ciphertext. It is checked
again each time it is read: it counts only with an expense category of the book, the currency of an
open account, a whole amount above 0 and a time in the form the app writes; of two for the same
category and currency (two devices), the newest counts, and setting one again removes the other. Its
progress (spent this month, left, the part for the days gone) is worked out on the device from the
same totals the dashboard shows; the words describe the person's own numbers and advise nothing
(section 6.1). The settings file (BAK-2) now holds the budgets too.

### 1.20 A new passphrase, a new recovery code (VAULT-7, T-25)

On Privacy and data, with the vault open: "change the passphrase" and "make a new recovery code"
(`web/app/ui/Secrets.tsx`). Each is VAULT-7's "show the proof again, then replace the way in", as
1.3 describes it, and nothing else changes: the vault key, the records and the cache stay as they
are. Reviewed by a second model, Claude Sonnet 5.5 (`reviews/change-secrets-sonnet.md`); what it
found is done, below.

**What it takes.** A session that holds the vault open (423 otherwise), for the vault the account
holds (404, 409), and a secret typed again, even though the vault is open here. Either of the two
stands for the other: the passphrase may make a new recovery code, and the recovery code a new
passphrase. The reviews of the door and of the devices worded it as the proof of the way being
replaced (`reviews/door.md`, `reviews/devices.md`). Held to that, someone who forgot the
passphrase could open the vault with the code but never set a new passphrase, which is what a
recovery code is for (VAULT-5); and whoever lost the code, or had it seen, could never replace
it. Allowing either gives nobody more than they have: whoever holds either secret and a
signed-in session can open the vault with it and erase it at once already (1.11). The review of this slice is asked to judge it. The secret is proved
twice. On the device, as an
opening is: the server hands the wrapper only against its proof (1.9), and the key is unwrapped
from it in exportable form for this alone (1.3). Then on the server, again, in the same request
as the new way in (`vault/replace`). The first is an opening in its own right (`vault/unlock`), so
in the app the session holds the vault open from that moment, whatever it held before; the
server's own condition matters for any other client. A wrong secret is a wrong try either time, counted, noted
and holding a waiting erasing back exactly as a wrong opening is (1.9, 1.11); a right one leaves
the count as it was; past the count, nothing is looked at. A right one calls a waiting erasing off and says so, as an opening does.

**The new way in.** Made on the device (`prepareReplace`, `src/app/door.ts`): a new passphrase is
held to the same floor as the first (1.4) before anything is asked; a new code is drawn as the
first was. The wrapper is proven before it is sent, as every new one is (1.3). Its proof has a salt
of its own, drawn afresh like the wrapper's, and only the proof's hash is kept by the server,
never the proof (1.9). The server checks it as
a new vault's ways in are checked (`fits`): this vault, the kind, the sizes, an id no way in has.
It does that before the proof, so a way that would be refused costs no try. It cannot see into
the wrapper: a page that sends one which does not hold the vault key leaves that way in unusable.
Only someone who holds a secret and a signed-in session can send one, and that person can erase
the vault anyway; the app sends only wrappers it has opened again. Then, in one transaction
(`replaceWay`, `src/server/ways.ts`): the way of that kind is deleted and the new one put in its
place; every other session's unlocking ends; the sessions that had opened the vault are noted as
having opened it before the change (`opened_before`); the session that asked holds the vault
open. The change is a line of the record, one kind for each of the two, shown apart so that no
run of other lines pushes it out of the list. A device that had opened the vault before is marked
so in the list of devices, until it opens the vault again, so the owner can see which devices had
the key and sign out one they do not know.

**A new code is shown before it is sent.** The old code opens the vault until the new one is in
place, and the button that sends it waits for "I have written it down". Leaving the screen before
then changes nothing, and the screen says so.

**An answer that did not come.** The same replacement can be sent again, and is done once: the new
way's id is the test. Sent twice, the second finds the old way gone (404 `no-way`, same kind) or
the new id taken (400, the other kind). After such an answer, a server error, no answer, or
"locked" (this session's opening ended by a change made elsewhere since, or by this same one done
before), the app asks which way of that kind is in place (`vault/way`) before it says anything: its own, and
it is done; another, and it was not; no answer, and the screen says it does not know, keeps the
same replacement, and sends it again on the next press, the same code included, so a person is
never left with a code they did not see. Wrong secret, too many tries, locked, signed out and a
vault erased are each said as what they are.

**Other devices.** They are not told at once. Their next request that needs the vault open is
answered "locked" (1.9); the page then locks, which forgets the key, and asks for a secret, and
the new one opens it. A device does not keep a wrapper (1.10), so the old passphrase opens
nothing there. Until that request, a tab that had the key still holds it in memory, with what it
had already read.

**Limits.**
- The vault key is the same. A copy of the old wrapper made before the change, by whoever could
  read the server's storage then, still opens with the old secret. Someone who thinks a secret
  leaked needs a new key: export, erase, import again (1.3).
- Nothing is sent to the owner's mailbox when a way in is replaced; it is seen in MoneyLens only
  (the record, the list of devices). The same mail as an erasing's would carry it (section 3).
- Whoever holds a secret and a signed-in session can replace both ways in, the other one with
  the first and then the first, and keep the owner out of the vault (the review's judgment of
  "either secret": accepted, with this cost named). The owner sees it in the record and in the
  marks on the devices; the mail, when it exists, is to say most plainly when a way is replaced
  with the proof of the other kind. They could erase it at once in any case (1.11); what the owner has left is an
  export made earlier (BAK-2) and the bank's own statements. The cache on the owner's devices is
  sealed under the key and opens with no secret of theirs.

**Tested.** On Node's SQLite with the server's own code (`tests/replace.test.ts`): a new
passphrase and the other sessions' unlocking ended and marked; either way standing for the other;
a wrong proof counted, then too many; a way that would be refused costs no try, and a way in that
is not there; only an open session, for the vault held; the two proofs' hashes; an erasing called
off; erasing clears the marks; a right proof leaves the count as it was; wrong proofs that fill
the count hold a waiting erasing back; the lines stay in the record behind sixty newer sign-ins;
a session that opened the vault and locked it is marked, and one that opened it again since is
not, locked or not; the Worker routes the action. Each of these was checked against the change
that would break it. The app against the same server with real keys
(`tests/door-replace.test.ts`): a weak passphrase refused before anything is asked; the new
passphrase opens and the old one does not; a new code opens and the old one does not, and the old
one still opens until the new one is sent; a wrong secret is a try and makes nothing; the same
replacement sent twice, of either kind; and every answer, including each lost one and a locked
one, and what the question afterwards settles. Reading the devices' marks (`tests/devices.test.ts`). In a browser
against the local runtime (`scripts/check-app.ts`): a wrong current passphrase, a new passphrase,
a change and the question after it that get no answer (the screen says it does not know, keeps
the same change, and sends that one again), a new code (shown, the button
waiting for the box), both lines in the record, then locking, the old passphrase refused and the
new code and the new passphrase opening the vault.

**After a wrong secret.** The opening screen asks for the record, as the devices' screen does for
any signed-in device, and when the way in of that kind was replaced it says when, and that the
devices' screen shows which device did it: an old passphrase is not tried again and again for
want of knowing (the review's smaller step, before a fingerprint). It is one more request after a
wrong try, not a try.

A new passphrase or code leaves the passkeys as they were; the screen after it says how many there
are, and leads to them (1.21).

**Not in this.** Passkeys, and taking one away (1.21); a fingerprint of the ways in kept on the
device (the marks in the list of devices, and the opening screen's word after a wrong secret, are
what is shown instead); and the mail.

### 1.21 Passkeys (ARCH-7, VAULT-2, VAULT-7, T-25)

On Privacy and data, with the vault open: "Passkeys" (`web/app/ui/Passkeys.tsx`) lists the vault's
passkeys, adds one and takes one away. On the opening screen, "Open with a passkey" comes first
when the vault has one and the browser can ask for it (ARCH-7: the primary unlock, the passphrase
the fallback). A passkey is a third kind of way in, beside the two a vault starts with, and a vault
may have up to ten (`PASSKEYS_MOST`, ways.ts). Its wrapper's format was written down in 1.1 before
any passkey existed and is unchanged; what this adds is how its secret is asked for, its proof, and
who may add or take away one. Reviewed by a second model, Claude Sonnet 5.5
(`reviews/passkeys-sonnet.md`); what it found is done, below.

**The secret.** The 32 bytes a passkey's PRF extension returns (WebAuthn's `prf`, CTAP's
hmac-secret) for one input: the bytes of `moneylens/v1/prf/<vault>` (`prfInput`, crypto.ts). The
same input for every passkey of a vault, so that one request can ask whichever of them the browser
has; each passkey's own key makes its answer its own. The browser hashes the input with words of
its own first ("WebAuthn PRF" and a zero byte), and a passkey is for one site only, so the answer
is of no use to another site or to another use of the same passkey. The person is checked
(`userVerification: "required"`). For a security key, CTAP's hmac-secret gives another answer with
checking than without, so an answer given without checking is not the secret. For the passkeys most
people have (iCloud Keychain, Google Password Manager, Windows Hello) it is the system that insists
on the check, and the device's own passcode passes it as a face or a finger does.

This settles the open point of section 3 on the input. It is fixed for a vault rather than drawn at
random and kept on the server: a random one would cost a request to the server for each passkey
before the browser could be asked, and buys nothing, since the PRF's answer cannot be guessed
either way and the wrapper's salt (1.1) and the proof's (below) make the keys made from it unrelated.

**The proof.** As the recovery code's (1.9): HKDF-SHA-256 over the 32 bytes, with a 32-byte random
salt and `info` `moneylens/v1/proof/passkey/<vault>`. Its parameters are
`{ v: 1, kind: "passkey", kdf: "hkdf-sha256", salt }`, checked like the others' (`isProofParams`).
A known answer against Node's own HKDF is in `tests/proof.test.ts`. The server keeps the SHA-256 of
the proof, as for the others, and a wrong one is a wrong try, counted against the account's ten an
hour and thirty a day like any other. A passkey's proof cannot be guessed, but counting it keeps one
rule for every proof; and a wrong proof that was not counted would be a line in the log that anyone
signed in could write without end. One count has a cost: a passkey that answers otherwise than when
it was added spends the account's tries, which the passphrase shares, one tap at a time. So the
opening screen offers a passkey until its proof is turned away once, and then asks for the
passphrase (the review, finding 2; a count of its own is section 3).

**WebAuthn's signature is not checked**, and need not be: nothing the server decides rests on it.
What it needs is a proof that the PRF's answer is known, and only the passkey can give that answer,
after checking the person. So the server keeps no public key, reads no attestation and hands out no
challenge; the challenge is 32 random bytes made on the device. The browser's own checks still
hold: the passkey is made for this site's name (`rp.id`, the page's host), and the browser gives it
to this origin alone. The page's host is the app's own origin wherever a passkey can be added: the
server refuses every request whose origin is not the one it is configured with (1.8). What goes
without the signature is freshness: a proof is the same each time, as the passphrase's is, so
whoever captured one, and holds a session, could show it again and be given the wrapper, which they
cannot open without the PRF's answer.

**Adding one** is two taps on the device (`proveFor`, `passkeyWay` and `add` in `src/app/door.ts`;
`makePasskey` in `src/app/passkey.ts`). First the passphrase or the recovery code is proved, as an
opening is (1.9), and its wrapper held for the next step. Then the browser makes the passkey and is
asked for its PRF at once (one look at the face or the finger where it answers then, a second where
it does not), and the vault key is wrapped under the passkey's secret from the held wrapper
(`rewrap`, 1.3), proven before it is sent. Browsers make a passkey only straight after a tap, Safari
above all, which is why the proof is the first tap and the passkey the second. Between the two taps
(the browser waits up to two minutes for the person) the page holds the secret typed and the
wrapper, the secret as a string it cannot clear (section 2, "Memory"); and asks for the list again,
so that a passkey added meanwhile from another device is not made again. The server's side is
`vault/add` (`addWay`, ways.ts): for a session that holds the vault open (423 otherwise), for the
vault the account holds (404, 409), with the proof of the passphrase or of the recovery code in the
same request, never a passkey's. Someone at a device left open, who knows neither secret, cannot add
a passkey of their own (on a phone of theirs, or any authenticator the browser offers) and come back
with it later. A passkey stands for no change at all, its own removal included. Before the proof is
looked at, so that a refusal costs no try: the new way is a passkey's, for this vault, not long
(2,048 characters, its credential's id at most 1,400 of them), with an id no way in has and a
credential no passkey of the vault has ("taken"), and the vault has fewer than ten ("full"). Added,
it is a line of the log of its own kind, shown apart (SEC-17: "device and passkey changes").
Nothing else changes: the other sessions keep what they hold, since nothing they proved with has
changed. The browser is asked not to make again a passkey the vault has (`excludeCredentials`), so
one synced from another device is found there, and said so. The user's handle is the vault's id,
which names nobody: a passkey made again for the same vault where passkeys are kept replaces the one
before.

**Opening with one.** The list of ways in, which any signed-in session is given (`vault`), names
each passkey's credential's id and label (a few fixed words for the device that added it,
`src/core/label.ts`), and when it was added. The server reads those two out of the wrapper it keeps,
and nothing else of it, and checks them as a device does (`isWrapper`). So a session that has not
opened the vault learns which passkeys it has, the words for their devices and their dates; a
credential's id is not a secret in WebAuthn. The browser is asked for any of the vault's passkeys (`askPasskey`); the person picks one and is
checked; its PRF's answer is the secret. Then the proof as for any way in: `vault/way` by the way's
id (a passkey is never asked for by its kind), `vault/unlock`, the wrapper, opened on the device. A
browser that answers without the PRF (one that does not pass it on, or a phone used through another
device by scanning a code, which some pairs of systems do not support) is told so on the screen,
and nothing is shown to the server. A passkey that answers otherwise than when it was added (a
platform's fault, section 2) is a wrong try, and the screen says to use the passphrase.

**Taking one away.** `vault/remove` (`removeWay`): as for adding, a session that holds the vault
open, with the proof of the passphrase or the code. Only a passkey is taken away; the two a vault
starts with are replaced (1.20), never removed. With it, as with a replacement, every other
session's unlocking ends, the one on a lost phone included, and the sessions that had opened the
vault are noted as having done so before the change. A line shown apart. The device then tells the
browser the passkey is gone, where it can (WebAuthn's `signalUnknownCredential`), so that where
passkeys are kept it can be dropped; a browser that cannot keeps it, and it opens nothing.

**Answers lost.** As for a replacement (1.20): an addition is settled by whether the list names its
way (sent again, its id is taken; or the way proved with was replaced meanwhile), a removal by
whether the list no longer does; sending either again is safe. A passkey made and then not added
(the vault locked meanwhile, the count full, the way proved with replaced from elsewhere, the screen
left) is one the browser is told to forget; not one the vault has already ("taken"), and not one
whose addition is not known, since it may be in.

**After a new passphrase or code.** The passkeys stay as they were. Whoever learned the old
passphrase, with a session, could have added a passkey of their own (a line of the record says
so). The screen that confirms a new passphrase or code says how many passkeys the vault has and
leads to them, so that one the owner does not know is taken away (the review, finding 1). Taking
them all away with every change was weighed: it would take the owner's own too, every time.

**Tested.** On Node's SQLite, through the account object as a browser asks it
(`tests/passkeys.test.ts`): who may add and take away; that a passkey stands for neither; a wrong
proof counted and noted, a right one not; what does not fit refused before the proof, at no cost
(a label or a credential the device would not take among it); taken and full, at ten; that taking one away locks the other sessions and notes them, and adding does not;
the requests' proofs hashed first; that `vault/start` and `vault/replace` never make a passkey; a
right proof calling an erasing off, and erasing taking the passkeys with it. With real keys
(`tests/door-passkey.test.ts`): one added with the passphrase and one with the code, opening the
vault on another device; another passkey's answer a wrong try; answers lost found done; an altered
wrapper, or one of another vault, never making a passkey; every answer read for what it says. What
the browser is asked, and what its answers come to (`tests/passkey.test.ts`). In Chrome against the
local runtime (`scripts/check-app.ts`), with a virtual authenticator standing in for Face ID: one
added with the passphrase and kept by the authenticator, a new recovery code made with it there (the
screen saying so, and leading to the list), a line of the record, the vault locked and opened with
it, taken away, and the opening screen without it after. Mutants of the guards, in a scratch copy:
the author's eighteen and the reviewer's thirty-one, all caught once the gaps the review found were
tested.

**Not in this.** A passkey standing for a change; asking for the passphrase now and then once a
passkey does the opening; a count of tries kept apart for passkeys, or for each device (all
section 3).

### 1.22 Agreeing before use (CON-1 to CON-6, DOC-3, DOC-5, SEC-17, D4)

Before a vault is made, the person agrees to five things, each with a box of its own, none ticked
(CON-1): the MoneyLens Terms, the Privacy Notice and the processing it describes, the Financial
and AI Disclaimer, whose accounts may be imported (CON-6: their own, or ones they are authorized to
manage; a joint account named), and who may use it (CON-5, D4: lives in British Columbia, 19 or
older). The screen says what matters first, in four plain sentences (CON-3), and each document is a
tap away (`web/app/ui/Consent.tsx`). Someone who is not in British Columbia or is under 19 is told
it is not for them yet, and can sign out. There are no optional consents yet (CON-2, CON-7): no AI
and no email are offered. Whose accounts is said again on the import screen (CON-3). The documents
are listed, with when each was agreed to and in which version, on Privacy and data (DOC-5).

**The texts** are in `tools/moneylens/legal/`, one file for each item and language, drafts for
counsel that say so, English the authoritative text with a Chinese translation that says that too
(DOC-3). The operator's name and contacts are placeholders until D3: until counsel's review and D3,
only the owner is let in (SEC-10), so only the owner agrees to these drafts. The app takes the
files in whole (`web/app/legal.ts`): what is shown is the file, byte for byte (`legal/.gitattributes`
keeps their line endings, and the test refuses a carriage return or a byte-order mark). Each
version's SHA-256, for each language, is in `src/core/consent.ts`, which the server shares;
`tests/consent.test.ts` checks the hashes against the files, so a text changed without a decision
about its version fails it. A change that matters raises the item's version and the version
required with it (CON-4: everyone is asked again); one that does not (a typo) adds a hash to its
version. Hashes are only ever added, so every hash recorded stays one the file names (the review,
finding 4); a review keeps to that, since no test can see a hash taken away. (Version 1's drafts
changed with this review, before they were first deployed: nobody had agreed to them, and their
earlier hashes were replaced.) Old versions are in the repository's history. The words of the boxes for the three
documents ("I agree to the MoneyLens Terms") are the app's and are not versioned: what is agreed to
is the document, whose hash is recorded; the two items that are one sentence each are their box's
own words, hashed.

**The record** (CON-4), in the account's own database, in a table of its own (`consents`,
`src/server/consent.ts`), not in the vault: the account, the item, its version, the hash of the text
as shown, the UTC time, the choice, the language, and the app's version (the commit it was built
from). The server takes only a text the app shows (an item, a version and a hash it knows, in a
language it knows) and all of a request or none of it; the same text agreed to again writes nothing,
so a session can make at most one line for each version of each item in each language. Something
new agreed to is a line of the log, shown apart (SEC-17: "consent changes"). Erasing the vault
leaves the record; deleting the account (`Internal.accountGone`) takes it with everything else in
the account's object, which does not yet keep it for the period ARCH-10 and the retention schedule
ask (section 3).

**What the server refuses.** Unless `CONSENT` says "off" in those words (a setting left out or
mistyped asks: the review, finding 1; wrangler.jsonc says "required"), `vault/start` answers 428 until the account has agreed to every item at the version
required, and `vault` says which items are still to agree to. A vault that is there already is
opened as before: the screen asks first, but whoever has a vault may say "later" and open it,
since refusing a changed text must not keep anyone from their own records (they can export and
erase them); they are asked again the next time. A vault made before this, by someone who has
agreed to nothing, gets the first-time screen, with what matters said first. Boxes ticked stay
ticked while a document is read, and are emptied once the screen is left. Whether a change that matters should stop the
use of the vault, past an export, is for counsel (section 3). The local servers of the tests make
vaults without the screens and set it "off"; the browser check runs with it.

**What it is not.** Eligibility is what the person says: nothing checks an age or a province, and
the invitation and the gate (SEC-10) are what keep others out. Agreeing proves nothing about who
the person is.

**What the texts say of the vault.** As VAULT-6 words it: stored encrypted, with a key that stays
on the person's devices, which the operator does not hold. And, in a sentence of its own, why that
is not "cannot" (section 2, "The code the site serves"): the app is code the site serves, and the
key is only as safe as that code (the review, finding 2). The Privacy Notice lists what is kept
outside the vault as the data inventory does, the technical records of the vault included
(finding 3).

**Reviewed** by a second model, Claude Sonnet 5.5 (`reviews/consent-sonnet.md`): what it found is
done, above and in the cache's turn-taking (1.13): a screen waits at most ten seconds for the one
before it, then is told the copy is taken as before, and letting go cleans up whatever closing does.

**Tested.** The texts against their hashes, and what they must and must not say (drafts, the
English text authoritative, joint accounts named, none of PRIV-15's claims, in the app's own words
too). On Node's SQLite
through the account object, with the device's own calls: a vault refused before agreeing and made
after; two items in one language and three in the other; each line's fields; one line of the log
for each time something new was agreed to; the same again writing nothing, however often; every
malformed request refused whole; erasing leaving the record; a server without the setting asking
for nothing. In Chrome against the local runtime (`scripts/check-app.ts`): five boxes, none ticked;
a document read and back; "not for me" and back; the button only once all five are ticked; then
the vault; and the line in the record.

**Not in this.** Keeping consent records after the account is deleted; the separate Retention and
Deletion Policy (a section of the Privacy Notice for now); counsel's review of every text; the
operator's name (D3); stopping a vault's use after a change that matters is refused (section 3).

### 1.23 Closing MoneyLens, and shutting it at once (ADM-5)

Added 2 December 2026. Two ways to stop: shutting the gate, at once (a breach, an emergency), and
closing, with notice (the service discontinued). The Terms (section 7) promise at least sixty
days' notice and a working export until then; ADM-5 adds that everything is then deleted.

**Shutting at once.** `GATE` set to `closed` (in `wrangler.jsonc`, merged; or in Cloudflare's
settings for the Worker) answers every request "closed" before any object is reached, and the
answer takes the session's cookie (1.10, "Signing out"). Nothing is erased.

**Closing.** `CLOSING` set to a day, "YYYY-MM-DD" (gate.ts, `closingOf`: a real day from 2026 on,
taken from midnight in Vancouver; anything else is no closing, so no day is guessed for erasing
everyone's data). From the deploy that carries it:
- every signed-in screen says from which day everything kept here is deleted, and how to export
  first (with the vault open, a button to Privacy and data; without, that opening it is the way);
  the day is the real one, as the registry has it (below; asked of it by the vault's object when a
  screen asks where it stands, and the day set when the registry cannot say, never a later one),
  shown as a day in Vancouver wherever the device is (`web/app/ui/Closing.tsx`);
- no new vault is begun (`vault/start` answers 410 "closing"), so the screen that would make one
  says so instead, and asks for no agreement first; everything else works, export included;
- the registry notes when it first saw that day set (`closingSeen`: at the first screen that asks
  where it stands, the first sign-in, or its next waking), and everything is erased at the later
  of the day and sixty days after that, taken to the next midnight in Vancouver. So a day set too
  soon, or one already past, still gives everyone sixty days from when the server first said so,
  and the day on the screen is that later day. The registry's alarm is kept no later than it;
- then every account's data is erased as its own deletion's notice erases it (a new stamp, the
  object emptied, the account forgotten; sweep.ts, `windDown`), twenty-five at a waking, begun at
  a different account each time so that one whose erasing keeps failing holds up no other, waking
  again within the hour while any is left, then weekly, in case someone signs in before the gate
  is shut. Logged by counts alone;
- but nothing is erased while the gate is shut: nobody could export (the review, finding 2). The
  registry looks again daily while anyone's data is left, and stops once nobody's is. The days the
  gate was shut still count: to give people time again, set a later day (sixty days afresh).
Taking `CLOSING` out before the day calls it off: the registry forgets when it saw it at its next
sign-in or waking, and a closing set later is told for sixty days afresh. Changing the day starts
the sixty days again. (Taken out and put back with the same day before the registry was reached
keeps the first sight: that notice was shown. The review, finding 5.)

**Who can do it.** Whoever can merge into `main` (GitHub) or change the Worker's settings
(Cloudflare). ADM-5 asks the operator to name a second trusted person who can; that is the
owner's to decide and to grant ("等 Steve 的事" in the brief). The steps are in
`docs/moneylens/server-shell.md` ("Closing, or shutting at once").

**Limits.** The Terms say sixty days' notice and export until then, not yet in so many words
that everything is deleted after; to add with the lawyer's review before Phase 3 (changing the
Terms asks everyone to agree again). Someone who never signs in during the sixty days is told
only by the app (MoneyLens knows no address; a letter through the accounts service, as for an
erasing, could be added). The notice is on signed-in screens only.

**Tested.** On Node: the setting read (`tests/closing.test.ts`); when the registry first saw it,
kept, changed and forgotten; everyone erased so many at a waking, one that fails left for the
next, failures at the start holding up no other; through the Worker, every signed-in device told
the real day, `vault/start` refused, nothing erased before the sixty days nor while the gate is
shut, everything after, the closing called off; a shut gate taking the cookie
(`tests/second-shell.test.ts`, "ADM-5"). Reviewed by Claude Sonnet (SEC-9,
`reviews/closing-sonnet.md`). In the browser: the notice on the screen asking
for the passphrase, on the open vault with its button to Privacy and data, and the screen that
would make a vault (`npm run test:app`, three pictures, axe).

### 1.24 Opening with the sign-in (D1′, card C38)

Steve's decision of 3 December 2026 (`account-key.md`, `docs/moneylens.md` D1): a vault opens with
the changle.ca sign-in, and there is no passphrase, recovery code or passkey to keep. Records are
still sealed on the device with the vault's key (1.1, 1.6 unchanged); what changes is who holds
that key.

**The key, kept.** A new kind of way in, `account`. The device makes the 32-byte key as before
and sends it once, with `vault/start`. The server seals it with AES-GCM under the server key (a
fresh 12-byte IV; additional data the JSON array `["moneylens/account/v1", account, vault]`) and
keeps the IV and the 48 sealed bytes in `ways`. The key is never stored, logged or echoed in the
clear; the bytes that held it are zeroed once sealed.

**The server key.** 32 random bytes made by the Registry the first time a vault object asks, in a
one-row table of its own, apart from every account's records. Only the vault objects reach it, by
a call between objects; no route of the Worker and nothing in the `Internal` entrypoint does. Each
vault object imports it once as a non-exportable AES-GCM key and keeps that in memory. No
Cloudflare secret was added: the point is that the key and the records are in different stores.

**Opening.** `vault/open` gives the key, as standard base64, to a signed-in session of the account
and marks that session unlocked, as a right proof did. It is counted in the day's writes, noted as
`unlocked`, and it does not call off an erasing (nothing was shown that only the person has).
The sealing and opening wait on the crypto, so they run before `act`, and only for a request whose
session checked; `act` then checks again, without waiting, the session, the gate, the vault held,
and that the way's id and sealed bytes are still those that were opened, so an erase or a new
vault in between wins. A vault with no `account` way answers `409 old-vault`.

**Old vaults.** A vault made with a passphrase can't be opened by the screens any more (they ask
for no secret). It can be erased at once by a signed-in session of its account: under D1′ the
account is what opens a vault, so it may erase one it can't open. A vault with an `account` way
still needs its session unlocked to be erased. The old kinds' server code (proofs, `vault/replace`,
passkeys, known devices) stays, unused by the screens.

**What it gives up.** Section 2's first point stands, and two promises go: a copy of both stores
(in practice, the Cloudflare account) reads every vault, and whoever can sign in to the changle.ca
account (its mailbox) can open it. The operator is able to read stored records; the privacy notice
(version 3) and the terms (version 2) say so, and that no tool for it exists. Losing a secret no
longer loses a vault, and losing the mailbox is losing the way in.

**Tested.** On Node (`tests/account-key.test.ts`): the stored row and every table never hold the
key's bytes (raw, hex or base64); a session of another account, a signed-out request and a request
after the erase can't open it; the server key is made once and kept; opening counts in the day's
writes; an old vault erased by a signed-in session at once, an account vault not without being
unlocked; making and opening again gives the same records. Through the platform
(`tests/platform/server.test.ts`): the key kept across the server stopping and starting. In the
browser (`npm run test:app`): a vault made without a passphrase, opened by itself on reload and
after signing in again, and an old vault erased and started again. Written by Codex, reviewed by
Claude Opus 5.5 (SEC-9, `reviews/c38-account-key-claude.md`). The second look at the server half by
another model came on 12 December 2026, after C39: Codex, approve (`reviews/c42-account-way-codex.md`).

### 1.25 The old ways in taken out (card C39)

From 10 December 2026 no vault without an `account` way existed (the owner's was the last, and the
gate lets in only him), and no screen had asked for a secret since D1′. On 12 December C39 took out
what served the old ways (PR #1376, written by Codex, reviewed by Claude Opus 5.5:
`reviews/c39-retire-secrets-claude.md`):

- the actions `vault/way`, `vault/unlock`, `vault/replace`, `vault/add`, `vault/remove` and
  `vault/erase-later`, which now answer as an unknown action does; `vault/start` takes exactly one
  way, of kind `account`;
- proofs and their hashing before `act`, the count of wrong proofs and being turned away for them,
  known devices and their tokens;
- on the device, the passphrase and its floor, the recovery code, proofs, passkeys and their
  wrapping in `crypto.ts`;
- the exception that let a signed-in session erase a vault it could not open (1.24): `vault/erase`
  always needs the session to have the vault open.

Kept as they were: the account way and `vault/open` (1.24), sealing chunks (1.6), erasing an open
vault at once, and an erasing already asked for, which is still done when due, put off by the
account service's holds and by crowded sign-ins, and called off from the open vault, with its
letters (1.11); nothing asks for one any more. No table was dropped and no row deleted: `ways`
keeps its columns, `known` and `tries` stay unused, and older records still name wrong passphrases
and passkeys.

What real vaults hold has a fixed test of its own: one chunk and one account way, made once from
invented keys, must keep opening (`tests/golden-format.test.ts`; it replaces `tests/golden.ts`,
which held a passphrase vault).

C39 folded the old `409 old-vault` (1.24) into `409 another-vault`, the answer the screens already
take as "no way in". A vault without an `account` way, if one existed, could neither be opened (`409`) nor erased from
the app (erasing needs it open); deleting the changle.ca account would still erase it, and the
weekly sweep after that. None can be made: `vault/start` takes only the account way.

### 1.26 After the server's copy went back (C50) / 服务器副本倒退后的两条出路

`Store.putBack` is a separate explicit operation. Each round pulls from zero with the existing
page, chunk, byte and request-time bounds, checks the complete digest, and opens every changed
chunk before rebasing anything. Unreadable, malformed, newer-format and wrong-vault answers
still stop it before sending. Only this operation permits older server numbers and sealed
ancestry; ordinary `sync` keeps every rollback check. Each chunk is merged with
`merge3(undefined, device, server)`: every record either side currently has survives, with the
ordinary field conflict and oversize rules. Missing chunks become unsent under their existing
ids. Merged changes are sealed and saved before the same version-and-mark conditional writes;
quotas and stale-write checks still apply, and stale copies are merged as a union too. No server
endpoint, wire format, encryption or cache schema changes.

`Store.putBack` 是独立、明确选择的操作。每轮从零拉取，沿用页数、块数、字节数和请求时限；先校验
完整摘要，打开所有变化的块，再重新以服务器为起点。无法打开、畸形、新格式或保险库不符的回复仍
在发送前停止。只有此操作允许较旧版本号和加密块历史；正常 `sync` 保留全部防回退检查。每块使用
`merge3(undefined, device, server)`，保留任一边现有的记录；字段冲突和超大记录沿用原规则。缺失块
以原 id 作为未发送块。结果先加密存缓存，再按原来的版本号和标记条件写入；配额及过期写入校验
照旧，过期副本也按并集合并。服务端接口、传输格式、加密和缓存结构均未改。

Explicit rebasing replaces an unknown-fate `sent` copy. Even if the result equals the server's
records or is empty, it sends a fresh sealed revision to invalidate the old conditional write.
If the old request arrives first, its result is unioned on a stale answer or the next full pull;
if later, its version/mark no longer matches. A lost recovery reply keeps the new `sent` bytes
for normal retry. Recovery across batches is not one server transaction; interruption can leave
some batches applied. Another device either accepts the result or stops on rollback and may
put its copy back too. Repeating a settled recovery sends no writes. One-sided record deletions
and missing fields may return; same-field conflicts retain the ordinary merge's limits. This
does not defeat a server that withholds data or keeps rolling back.

明确恢复会替换命运未明的 `sent` 副本。即使结果与服务器相同或为空，也发送新加密版本，使旧请求
条件失效。旧请求先到，过期回复或下轮完整拉取把它带入并集；后到则版本号或标记已不匹配。
恢复回复丢失时，新 `sent` 字节留在缓存，可正常重试。跨批次不是单一服务端事务，中断时部分批次
可能已送达。另一台设备会接受结果，或因回退停止，也可送回自己的副本。稳定后重复恢复不会写入。
单边删除和缺失字段可能回来；同一字段冲突沿用原合并的限制。此功能无法对抗持续隐瞒或回退的服务器。

`SyncLine` offers the route on home and syncing screens. `App.tsx` provides the Privacy
destination through a context and makes the home use the common reason renderer. Privacy
shows rollback even with zero pending edits. Putting back requires a resurrection warning and
confirmation. Taking the server's copy first offers both existing exports with a readable-file
warning, then a separate confirmation of local loss. Exports are optional; the app cannot
verify that the person kept a download. Export notes are flushed locally and the existing
audit notification is sent; exporting does not push the ledger or choose recovery.

首页和同步屏幕的 `SyncLine` 提供入口。`App.tsx` 用上下文提供隐私页去向，首页也用同一原因显示。
隐私页在待发送修改为零时仍显示回退。送回有复活提醒和单独确认；采用服务器先提供原有两种导出及
明文文件提醒，再单独确认本机修改会丢失。导出可跳过，应用不能验证文件是否保存好。导出记录只在
本机刷新缓存，沿用原审计通知，不发送账本或自行选择恢复。

`Store.useServer` shares the sync/flush queue: clear cache, empty memory (including sent copies,
cursor and indexes), then fetch anew. A failed clear preserves memory; a failed fetch after
clearing can be retried online. Successful recovery reloads the screen, discarding stale undo
state and running existing relationship reconciliation. Tests in `tests/server-went-back.test.ts`
cover memory and SQL servers, multi-device union, repeat recovery, one-sided removals, racing
writes, lost replies, invalid/unreadable answers, late deletion, cache clearing and offline
retry. `scripts/check-app.ts` checks both languages, confirmation/cancellation, both exports
before clearing, accessibility, reduced motion and browser storage with invented data only.
Claude Code's non-author review is required before merge (SEC-9); this entry records implementation,
not approval.

`Store.useServer` 与同步/保存共用队列：先清缓存，再清内存（含待发送副本、游标和索引），再重新拉取。
清除失败保留内存；清除后拉取失败，可联网重试。成功后重载，丢弃旧撤销状态并运行原关系校验。
`tests/server-went-back.test.ts` 覆盖内存及 SQL 服务端、多设备并集、重复恢复、单边删除、并发写入、
丢回复、错误/无法打开的回复、迟到删除、清缓存和断网重试。`scripts/check-app.ts` 用编造数据检查
双语、确认/取消、清除前两种导出、无障碍、减少动态效果和浏览器存储。合并前须 Claude Code 独立
审查（SEC-9）；本条只记录实现，不代表批准。

### 1.27 Anonymous usage, feedback and the owner page (C56)

**New actions and authorization.** `POST /api/usage`, `/api/feedback` and `/api/owner` use the existing exact Origin check, gate, cookie/token checks, per-address limiter and no-store security headers. The account object checks the session before reading the bounded body and again immediately before accepting an action. Only feedback has a larger JSON body limit (16 KiB, for Unicode/escaped text); usage and owner retain 4,096 bytes. Nothing new is public. `vault` includes `owner: true` only when `whose(db).owner` is true, as last attested by the accounts service at sign-in. A signed-in non-owner receives exactly the unknown-action response for `owner`. The owner session and owner flag are checked again after the registry RPC, before any data is returned.

**Anonymous registry tables (OBS-1, ADM-1).** `src/server/usage.ts` defines `usage(day, event, source, n)`, keyed by all three text columns in a WITHOUT ROWID table, and `feedback(id, day, text, contact, lang, version)`. Neither has an account, session, IP address, User-Agent, time-of-day or financial-data field. Feedback text/contact can still contain whatever the user writes; the screen warns against sensitive content. The feedback id only orders entries; it is not a person identifier and is not returned. The owner response contains only `ok`, the last 30 UTC days of usage and the latest 200 feedback entries. It never reads any vault's chunks or keys. Feedback is rendered as text, including contact details, never as HTML or a link.

**Collection and caps (LIM-1).** The app keeps the fixed eleven event counters in memory only. Normal flushes happen every minute; hiding the page sends a keepalive request. A flush contains only event-to-count pairs and, with signup only, the validated visit source (`from`, letters/digits/hyphens, at most 20 characters). The source is kept in one sessionStorage key for the visit. Signed-out pages and the demo do not send counts. Unknown event names and invalid counts are dropped; the account object caps accepted counts to 1,000 per session per UTC day and feedback to five per session per day. A clock rollback does not renew either allowance. Account-local `usage_limits` holds daily totals only, apart from registry rows; stale session entries are tidied. A singleton `usage_signup` flag allows only the first vault's signup, including across vault resets, and holds neither source nor day. Each accepted event causes one registry row upsert per flush, without an index on the incremented count. No third-party service or script is added (OBS-2).

**Feedback and retention.** The user explicitly sends 1–1,000 characters, optional contact up to 100, language and app version after the screen explains who receives it, the 24-month retention, and asks them not to include card/account numbers or amounts. MoneyLens attaches no identity, but free text and contact can themselves identify the sender. The registry alarm deletes usage older than 13 calendar months and feedback older than 24 calendar months, clamping month-end anniversaries; it continues retention clean-up when no accounts remain. Anonymous entries cannot be selected for deletion by account. These are calendar-day limits; the periodic alarm can leave expired rows until its next run.

**Limits and review.** Counters are best effort: closing a tab before a flush, network failure or an uncertain registry RPC can lose counts; uncertain deliveries are not retried, avoiding duplicate counts. They are feature usage estimates, not billing or an exact count of people. Feedback quota is reserved before the registry call, so a failed delivery can consume an allowance. The operator's existing administrative access to storage and platform recovery history still apply. No questionnaire, financial statistics, legal-document change or vault-format change is included. Claude must record a non-author SEC-9 review on the PR before merge; this section records implementation, not approval.

**验证 / Verification.** 单元测试覆盖按日和来源相加、固定名单、上限、每次刷新每个事件一行写入、按月清理及月底边界；平台测试覆盖 Origin、会话、非 owner 拒绝、owner 标记、反馈长度和次数、无保险库数据。浏览器用编造的数据提交意见、隐藏页面发送计数，并在中英文后台看到结果；新截图须逐张查看。所有数据均为编造，合并前须 Claude 作为非作者审查。

Unit tests cover daily/source aggregation, the fixed event list, quotas, one row write per event per flush, retention and month-end boundaries. Platform tests cover Origin/session checks, non-owner refusal, the owner flag, feedback length/caps and exclusion of vault data. The browser check submits invented feedback, flushes counts on hiding and sees the result on the bilingual owner screen; new screenshots must be inspected. Only invented data is used. Claude's independent review remains required before merge.

### 1.28 Optional survey and current-answer totals (C57)

`POST /api/survey`, `survey/save`, `survey/delete` and `survey/invite` follow the existing exact-Origin, gate, body-size and session checks. Only the asking account's VaultDO is read or changed. The four new actions do not change sign-in, keys, encrypted record formats or sync. Saves and invitation changes use the account's existing daily action quota; deletion remains available at that limit. The new fixed usage event is `survey-done`.

Answers are optional, with no initial answer, and stored as plain text with the UTC day answered in the person's `survey` singleton. The introduction explains operator access, totals-only use, deletion, no third-party delivery and the separate future C58 choice. The seven demographic answers can accompany monthly totals only after that later opt-in; C57 sends no spending statistics. Fixed option allowlists, at most three distinct wants and a 100-Unicode-character other line are validated server-side; unknown fields are rejected. Free text is escaped by Preact and the form warns against identifying or financial text. Privacy and data lists the answers, permits editing and deletes them without removing the vault. Delete clears the answer day and removes the corresponding aggregate counts and other line.

The invitation is offered after two imports (a count read locally, never statement contents) or fourteen days after the vault-start event, whichever is earlier. An absent expired start event for an existing vault is treated as older than fourteen days. Answer / No thanks suppress it permanently; Later suppresses it for seven days. Preferences live in VaultDO, across devices, and saving/deleting answers never re-enables the invitation. The survey stays available through More and the desktop rail.

Registry `survey_totals(question, answer, n)` holds marginal counts only, never a response row, account, session, answer day or cross-question demographic grouping. An empty answer string is the internal denominator for a question; wants contributes once to that denominator even when three options were chosen. Skipped / prefer-not-to-say answers contribute nowhere. Other lines are counted by identical text without any person reference. NPS is 100 times (9–10 scores minus 0–6 scores) divided by everyone who gave a score; 7–8 remain in the denominator. No scores returns null. The owner action returns only these totals, and C56's owner/session recheck after its registry RPC still applies. No public route reads the registry.

Personal replacement and its aggregate deltas commit together in VaultDO (`survey_pending`). A new mutation waits if a delta is pending. Each delivery has a random independent id; Registry applies the delta and inserts its receipt atomically. An uncertain RPC reply, duplicate delivery, restart or late replay therefore cannot double count. Receipts retain only that random id, without date, contents or a link between edits, and are retained to reject replays. Before delivery the account alarm is set; an interrupted delivery is retried by the alarm or next authenticated survey request. A survey delivery failure does not block ordinary vault reads or sync. A save/delete response tries the aggregate delivery once and rechecks the session; the answers are saved either way, and a delivery that failed is the alarm's (within the hour). A failed delivery never holds back the alarm's erasing or letters. Account erasure drains pending work and subtracts the current contribution when the registry takes it, then deletes storage either way: deletion never waits on a count (the totals may then keep one stale answer set, without identity). Requests cannot mutate it while erasure runs. A total that would fall below zero is set to zero and logged rather than refusing every later change, so nobody is kept from changing or deleting answers (SEC-9 review, #1583).

Analysis plan: age/work/household/home/city/income/gender describe the audience as separate option counts; wants and its optional text guide feature priorities; price describes stated willingness to pay; recommendation gives a distribution and NPS. Each question displays its own answered denominator. These are self-selected, optional responses, not a representative estimate. The owner page gets a question's option totals, and the NPS, only once 5 people answered it (`forOwner`, `SHOWN_FROM`), because below that a total is a person; how many answered is always shown. Totals seen over time can still show what a newcomer chose, and identifying text can reveal information; C58's minimum-20 spending cohorts are not implemented here. Restoring only one object's database can put personal answers and totals out of step; there is no cross-object restore transaction. Receipts grow with edits (bounded by the existing per-account mutation quota), so their storage needs monitoring.

中文：四个新调用沿用 Origin、闸门、会话和大小限制。明文答案与回答日期只存在自己的 VaultDO；后台只出每题每选项计数、回答人数、NPS 和「其他」文字合计，不存按人排列的答卷。跳题不计数，多选题的回答人数每人只加一。可在隐私页改答或删答；第二次导入或建库满十四天出现邀请，「以后再说」等七天，「填一下」「不了」永久不再提示，更多页仍能进入。随机投递编号与持久待投递项防重复和重试多计，删号时先试着减计数，减不了也照样清库；合计少于 5 人的题，后台只看到回答人数。新数据流须 Claude 在 PR 上完成非作者审查。只恢复一个对象可能使两边计数不一致；随机收据不带答案或身份，保留以拒绝重放，需要监测容量。

Tests use invented answers: validation, skip-all, multiple-choice denominators, replacements, deletion, NPS, replay and pending work, invitation boundaries and choices, Origin/session/isolation/owner restrictions on the platform, and the bilingual browser walk with privacy deletion and owner totals. See the PR for command outputs and inspected screenshots.

### 1.29 Optional spending statistics (C58)

**Scope, authority and consent.** This implements Steve's 13 December decision in C58, not approval to sell. Privacy 4 and Terms 3 are material changes: `CURRENT` and `REQUIRED` both rise, historical hashes stay. Optional `research` version 1 has a separate bilingual text and exact byte hashes in `research-schema.ts`; it is not part of Agree to all. Privacy and data has an initially off switch, full text, and a separate confirmation for joining or leaving. After saving a survey, a single quiet link offers the text only if not joined. The account-local `research_consents` table records hash, version, UTC timestamp, choice, language and app version; the containing VaultDO supplies the user identifier. Join requires the current mandatory agreements and an unlocked session. Sending requires both again; leaving is available without an unlocked vault, without new agreement and at the daily action cap. Ordinary vault use never depends on contributing. Usage adds `research-joined` and `research-left`.

**Device computation and minimization.** After a successful home-page sync, and immediately after joining, `src/app/research.ts` uses `overviewData` and `summarize` for ended UTC calendar months. It includes twelve months before joining, thereafter the latest thirteen ended months, and at most thirteen month/currency rows in each request. Up to eight currencies are supported per device pass; more fails closed. Refunds reduce expense categories, moves/transfer categories are excluded, split expenses are counted part by part, custom expense categories become `other`, and unsorted money out is `unsorted`. Income, merchant text, notes, transaction/account identifiers and balances never enter the wire payload. Explicit zeros for all spending categories, currencies and months make denominators consistent; zero means no recorded spending, not proof that an imported history is complete. Closed accounts are excluded, as in the existing overview. Random `research-digest` vault records contain only contributor generation, month, currency and digest. They skip unchanged totals/answers; a lost response retries the same replacement. No encryption, sync protocol or sign-in change is made.

**New requests.** `research`, `research/join`, `research/leave`, `research/send` and `owner/research` inherit exact Origin, gate, cookie/token, address-rate-limit and no-store checks. Only `research/send` has a larger 64 KiB JSON bound, checked at Worker and object; all others remain 4 KiB. The server accepts only allowlisted demographic choices and built-in expense IDs plus `unsorted`, integer minor units within ±10^12, valid ended months in the allowed window, at most thirteen distinct month/currency rows, and three-letter currency codes. The client supplies no demographics: VaultDO attaches only the seven fixed survey answers, omitting skipped answers, wants, free text, price and recommendation. A contributor id in a request must match that account's active link. The owner report allows zero to two distinct fixed dimensions and exactly three or twelve months. Non-owners get the unknown-action response; owner and session are rechecked after the report RPC. No public route, report or export reads a single contribution or contributor id.

**Storage and deletion link.** Registry has separate `research_rows(id, month, currency, answers, totals)`, keyed by random 128-bit contributor id/month/currency. There is no account, session, device, IP, or timestamp beyond month. Registry's existing accounts table has no column linking it to these rows. The sole account linkage is `research_link` in that account's own database, with contributor id, joining month and leaving state, used to enforce consent and delete contributions. Digest records inside the encrypted vault also name this generation; no unencrypted browser storage is added. This is pseudonymous separation, not a promise that an administrator with both databases cannot re-identify a contributor. The operator can read plaintext contributed totals and demographics. Key access (D1′) already means the operator could decrypt a vault, although no tool does so.

Leaving first disables sending synchronously, retains a durable deletion link while the RPC is uncertain, and schedules an hourly retry before trying deletion. The app confirms completion only after Registry deletes raw rows (C59 keeps the fixed current release until the next one); it then forgets its digest generation. Every device's next read drops old digests. Account deletion, the weekly sweep and closing share `VaultDO.erase`: delete research first, then remove the account's storage. If financial-statistics deletion cannot be confirmed, the link is retained and ARCH-10 retries; survey **counts** are still best effort and never prevent erasure, alarm or a saved answer. `research_revoked` keeps only the random id to reject in-flight/late writes permanently, so a leave/delete cannot be undone by an old request. `research_versions` is an id/revision replay guard, not a date; it is deleted with that contributor. Survey edits/deletion have their own account-local durable profile outbox, which never rejects a saved answer when statistics are unavailable; the alarm retries. Monotone revisions reject older demographic updates and sends arriving after a newer profile. Pending survey count delivery remains independent, and the five-answer survey threshold is unchanged.

**Historical C58 report rule — superseded by 1.30.** The following report/cache paragraphs describe C58 before C59.

**Re-identification and differencing.** A report uses a common twelve-ended-month cohort for either period. Every seven-dimensional demographic combination (skips included) must have at least twenty distinct contributors, with all twelve monthly rows for that currency and consistent demographics. Every expense category uses those same people, including zero spending. Any small/incomplete leaf withholds the entire currency, including ungrouped and marginal figures: no all-others row, complementary total or exact suppressed contributor count. Thus a different grouping cannot subtract a visible large group from its parent to expose a small intersection. CSV serializes the already-suppressed report only; it has no separate raw-data endpoint. Monthly averages are rounded to integer minor units, currencies never converted.

Private `research_release` caches only aggregates for full demographic cells at the current reporting month, never contributor rows. `research_dirty` tracks random contributor ids per affected cell, without account or date, solely to batch changes, and only for a cell already shown (a cell never shown has nothing to subtract from, so it keeps no trace of who changed). On withdrawal, a person's marks move to a new random id for each cell, so they still count toward the twenty but nothing links them to the revoked id or to each other (SEC-9 review, #1587). Any mutation clears affected cached values (including on withdrawal); after a cell has been published, it is withheld until at least twenty distinct contributors in **each** affected cell changed. Missing former cells also suppress their currency until twenty changes, avoiding an implicit all-others subtraction. Prior reporting-month releases are purged on reads/writes/weekly cleanup. Both periods derive from the same safe cells. These controls deliberately over-suppress; a small beta may produce no saleable figure. Suppression is not differential privacy: a buyer with auxiliary knowledge or nineteen colluding contributors may still infer a twentieth person's amount, outliers can identify people, and previously exported aggregates cannot be recalled. Counsel and Claude's SEC-9 review must assess this residual risk before any sale; no buyers or external delivery are implemented by this card.

**Retention and operational limits.** Writes, report reads and the existing weekly registry alarm remove contribution rows older than thirteen ended calendar months. Revoked ids and dirty contributor sets/release markers are operational replay/differencing metadata retained without amounts or account identity; their growth needs monitoring. Platform recovery history can retain deleted information for up to thirty days; restoring account/registry objects inconsistently can restore a deletion link or contributions and requires deletion replay. Reports average recorded data, not a representative population or guaranteed complete bank history. CPU/storage cost grows with contributors; this implementation is for the gated beta, not an unbounded query service. Sales require counsel, and the existing gate remains unchanged. All fixtures, amounts, accounts and screenshots are invented. PR checks and bilingual screenshots are the verification record; Claude's independent SEC-9 review is still required before merge.

中文：自愿参加、默认关闭、单独确认，条款 3 / 隐私 4 要重新同意。设备只算已结束月份的分类净支出；最多回溯参加前十二个月，之后保留最近十三个月。贡献明文与账号分表，自己的数据库只留随机删除关联；运营方能读，不承诺无法重认身份。退出立即停发，删除成功才确认，失败保留关联由闹钟/删号重试；删号和每周清理先删贡献，问卷计数失败不挡删号、保存或清库闹钟。问卷后台仍满五人出合计。报告每个完整七维组合至少二十人、十二个月齐全，同币种任一小组不足就连大组一起隐藏；同一组合已发布后不足二十人变动不更新。CSV 只导出显示的数，没有个人行、编号或「其他人」差额。仍有串通、外部知识、恢复历史等风险，真正出售之前须律师审阅，合并之前须 Claude 非作者 SEC-9 审查。

### 1.30 Release method for the spending statistics (replaces the report rule in 1.29)

C60 note: 1.31 supersedes this section’s old consent/legal-review statements; the C59 calculation below remains unchanged.

Version 0.46 / C59 changes only reporting. C58 collection, separate consent, contribution wire format/storage, raw-row deletion, revocation and profile revisions remain; C57's five-answer rule remains. Legal documents/hashes/versions do not change. This requires Claude's non-author SEC-9 review before merge and counsel before any sale.

**Fixed release.** The first owner report request on or after UTC day 8 makes that month's release synchronously in one SQLite transaction. Before day 8 the newest earlier release is served; without one the UI says the first figures come on the 8th. The optional alarm creation path is not used: the owner request is the single trigger. All 29 groupings (none, each dimension, each pair) for both 3- and 12-month windows are calculated together from the stored rows. The owner only selects from that snapshot. One row in `research_releases(month TEXT PRIMARY KEY, made INTEGER, data TEXT)` stores only the resulting tables. Making the next release deletes older rows; even an empty release is final for its month. Edits, new contributions, withdrawals, deletion, retention cleanup and repeated requests never recompute it. This prevents repeated requests averaging away newly sampled noise and prevents within-month temporal subtraction. Recovery of an earlier database can undo this protection; consistent restoration and retained exports remain operational risks.

**Population and clipping.** Per currency and period, only people with every month in that window count. A gap excludes that person, rather than suppressing everyone else. Every grouping/category in that period uses the same complete people, including zero categories. A person's demographic grouping comes from the latest month of that period if stored rows disagree (normal profile deliveries update all rows). The category/currency cap for each period is the nearest-rank 95th percentile of nonnegative person-month values from that period's own complete cohort, with a minimum of 100 minor units (SEC-9 review, #1596: a shared twelve-month cap left a three-month-only cohort capped at 100, which would have released meaningless figures). Clip each month to [0, cap], then average each person's months. Caps remain private. Clipping bounds an individual's contribution and reduces outlier disclosure; it biases high spending downward and refunds below zero become zero.

**Minimum, randomness and precision.** Omit groups under `MIN_PEOPLE = 20` entirely, with no placeholder or all-others row. True group sizes stay internal. Release only n5 = floor(n/5)*5; scale b = cap/(n5 × `RELEASE_EPSILON = 1`). This scale is at least cap/n, and using n5 keeps the margin from exposing the true count. Every figure in every table is independently noised. Two words from `crypto.getRandomValues` supply 53 bits; reject zero to keep u = bits/2^53 − 1/2 strictly inside (−1/2, 1/2). Sample −b sign(u) ln(1 − 2|u|), using log1p for precision. Only the pure/internal functions accept injected test bits; no public request or Registry RPC accepts a random source. There is no data seed or Math.random. Round the noisy average to 100 minor units and clamp below zero to zero, mitigating floating-point disclosure weaknesses as well as avoiding false precision. Release the 95% noise margin b ln(20), rounded up to 100. This describes the noise, not sampling error, clipping bias or representativeness. The UI shows release month/made time in UTC, the window, rounded people, average ± margin; CSV exports exactly those figures plus release month and the window. Neither returns ids, caps, person/month values or exact counts. Legacy `research_dirty` and `research_release` tables are dropped; `research_versions` and `research_revoked` stay.

**Limits stated plainly.** This is noise-based disclosure control with per-figure ε of 1. It is **not a formal differential-privacy guarantee over all releases**: one person appears in many overlapping figures and many months; data-dependent caps, minimum thresholds and rounded counts also disclose population information. Subtracting overlapping figures carries noise, but combining many estimates reduces it. Averaging a unique person's isolated estimate over a year of releases narrows the noise by about √12. A released figure includes someone who later deletes until the next release; raw contributions are still deleted before confirmation and the deletion link is forgotten only after success. Exports cannot be recalled. Small populations give few or no groups. Self-selection, missing history and clipping affect accuracy. Owner/session/Origin/gate authorization remains unchanged, including the post-RPC recheck. Invented-data tests cover all 58 tables, minimums, gaps, percentile/negative clipping, scale/rounding/margins, real RNG distribution, rollover/stability, deletion, failed RNG rollback and owner-only platform access. Claude review is pending, not implied by these tests.

中文：本节取代 1.29 的出数规则。每月 UTC 8 日起由后台第一次请求固定发布，29 种分组、两段期间一起生成；不足 20 人的组不放入，人数按 5 向下取，95% 截顶后每个平均数加独立随机误差，四舍五入到 100 最小货币单位，附 95% 的 ±。当月任何增删改都不重算，退出仍先删原始贡献；当前发布到下次才排除退出者。每段期间的截顶取该期间完整人群自己的数（审查时改：原来三个月人群在没有十二个月完整人群时会被截到 100，出来的数没有意义）；同一人不同月份的人口选项不同时取该期间最后一个月。每个数 ε=1，但跨多个数和多次发布不构成正式差分隐私保证；全年平均会把噪声缩小约 √12，小人群可能没有数。调查、同意、收集、传输、删除和法律文字不改。合并前 Claude 按 SEC-9 审，销售前律师看。C49 留用 0.48 / 1.32。

### 1.31 Research text version 2 and current-consent releases (C60)

Version 0.47 follows Steve's 13 December 2026 decision to rely on Claude's AI legal review for now, not a lawyer. The feature is Spending statistics (group averages only) / 消费统计（只卖群体平均数）. Research text 2 describes the unchanged C59 fixed monthly method, recipients/purposes, mandatory buyer licence, and forbidden identification, data linkage for identification, individual decisions and onward transfer. Only released anonymous group tables may be licensed; stored contributions remain traceable through the deletion link, protected as personal information, and never sold or shown as rows. Operator and privacy officer: Steve Jiang, jiangchangle0724@gmail.com (agreed 2026-12-13). Privacy adds access/correction/complaint routes, OIPC and serious-harm breach notification. Mandatory terms 3 / privacy 4 use the existing same-version correction mechanism, appending hashes and retaining every historical accepted hash; no new compulsory agreement. The optional purpose change requires explicit research version 2 consent.

**Account gate and choices.** The latest research consent version is read from the account-local history. Version 1 returns `again:true`; `research/send` refuses with 428 `research-consent`. The device pauses without removing digests. Privacy shows the full bilingual text open, with agree-to-v2 and leave-and-delete choices. Agreeing appends a version 2 record with the exact text hash, language, app and time, preserving contributor id, join month and stored contributions; duplicate joins write nothing. Leaving uses the unchanged disabling/deletion/retry path. No text migration chooses withdrawal. Retention cleanup, account deletion and user-selected withdrawal remain unchanged; C57's five-answer totals and C58 profile revisions/outbox remain unchanged.

**Registry gate and delivery.** Each successful join/re-agreement transaction writes `research_consent_pending(one,delivery,id,version)` in the account DO. The Worker schedules the existing hourly retry alarm before delivery, tries after joining and before sending, and retries from the alarm after restart. Acknowledgement removes only that delivery id. Registry `research_consent(id TEXT PRIMARY KEY, version INTEGER)` stores no account or time and accepts monotone versions; revoked ids reject late consent. Contributions and consent versions are deleted together. An absent/old Registry version excludes all that person's rows before cohort selection, clipping, counts or noise; delivery failure therefore fails closed without blocking ordinary use. Research consent versions and demographic revision numbers are separate.

**Frozen-release migration.** Release rows carry `consent_version`; legacy rows default to 1. They are withheld from reports/CSV, never recomputed or discarded early. If the current month already has a C59 release, no replacement is made that month, even after everyone agrees again. The next regular release from UTC day 8 replaces it. A current-version release remains fixed after consent deliveries, new contributions or withdrawals, exactly as C59 requires. This deliberately permits an empty report until the next scheduled release. No raw contribution is deleted by migration. Previously exported figures cannot be recalled.

**Operational records and limits.** The written re-identification risk analysis in 1.30 is reviewed at least annually (next by 2027-12-13) and whenever the statistics method changes. Before any delivery, each buyer signs the data licence; the operator records the date, buyer, exact release/table and signed licence in the private sales register (`sales-records.md`). No sale, buyer API or delivery is implemented here. The noise/composition, self-selection, restoration and export limitations in 1.30 remain. This implementation still requires Claude's independent SEC-9 review before merge; the AI legal review is not that code review or lawyer advice.

**Verification.** Invented-data tests cover exact hashes/renames, v1 refusal and both choices, preservation of rows/history/id, absent/v1 exclusion in all release tables, mixed populations, immutable snapshots, old release migration, duplicate joins, outages/lost acknowledgement/restart retries and revoked ids. The browser walk checks the open bilingual re-consent text and both actions, using a simulated legacy read response and the real local join/leave APIs; actual v1 server authorization is tested against SQLite. No sign-in, encryption, sync-format or gate change.

中文：第 2 版如实说明 Claude 的 AI 法律审阅，不是律师意见；运营方及隐私负责人为 Steve Jiang（jiangchangle0724@gmail.com）。条款 3、隐私 4 追加修正哈希，保留所有旧哈希；可选统计须重新明确同意。第 1 版停发、返回 again，发送报 428；不因更新删贡献，用户可同意继续或退出删除。账号库持久队列把版本送到独立登记处，失败按小时重试，登记版本缺失或不是当前版就不进入任何分组、截顶或发布。旧发布加版本标记后隐藏，不重算当月；下次 UTC 8 日起的正常发布替换。C57、C58、C59 的其他规则不变。风险分析每年至少复核一次，改办法也复核；买家先签合同，私下记录每次交付。未做出售或买家接口，待 Claude 按 SEC-9 审查。C49 用下一空号 0.48 / 1.32。

### 1.32 Waiting erasure retired (card C49)

Written by Codex on 12 December 2026; merged on 20 December 2026 after Claude's recorded non-author
review on #1494 (SEC-9). C39 removed `vault/erase-later` on 12 December: there is no production
caller of `askErase`, and a final unheld seven-day erasure could fall due on 19 December. Holds
could have pushed a legacy deadline later, and no fixed date alone proves those rows are empty.
The review accepted retiring any such held request: the gate has admitted only the owner since
money.changle.ca was deployed (`GATE: owner`, unchanged since 27 November), and the owner confirmed
on 13 December that no waiting erasure was shown (recorded on #1494); nothing can ask for one since
C39; and a request left unread keeps the vault rather than erasing it early, while its owner can
still erase at once from an open vault. No real account or financial data was read to implement,
test or review this change.

Removed: asking, inspecting, holding, cancelling and settling waiting erasures, their alarm and
request work, the cancellation action and its daily-count exception, the request letter and its
quota, and the waiting notices and words on devices and open-vault screens. `vault/erase-cancel`
answers exactly as an unknown action. `vault` no longer carries an `erasing` field. Historical
`erase-asked` and `erase-cancelled` events (and old automatic-erasure lines) remain readable.

Kept: opening through the account way, immediate `vault/erase` from an open session, the last
day's carried write count, account deletion and the weekly sweep. Immediate erasure queues at most three
`erased` confirmations per account in any rolling 24 hours. `src/server/mail.ts` keeps this
count separately from pending mail, so delivered letters still count; entries expire exactly
24 hours after queuing. A fourth erasure within that window erases and records its event as
before, but queues no letter and does not extend the window. A later erasure can queue again
once a slot expires. Queuing and its count are atomic within the erasure transaction; the existing item 6 wire fields
`asked` and `due` both
carry the actual erasure time, preserving the service's deduplication key. A mail-queue failure
never prevents erasure. Delivery is bounded to five seconds per attempt and retried hourly for
thirty days. Old queued `erased` confirmations keep their original fields; old `asked` letters
are discarded without reading the waiting-erasure table.

No migration or table drop: legacy `erasing` and `mail_asked` tables remain untouched and unread.
The service binding `Internal.accountHeld` still validates the account and nonnegative
safe-integer time, then acknowledges without looking up an object or changing state. Removing
it is recommended once the accounts chat retires the caller and drains queued `money-held`
notices; removing it here would make that caller retry forever. No site files are changed.

Tests use invented data: retired cancellation versus an unknown action (including local workerd),
hold acknowledgements with no object access, unread legacy rows through requests and alarms,
immediate-erasure mail delivery and retries, the fourth erasure without mail and a later one
after 24 hours with mail (including delivered letters in the count), queue and delivery failures
that never stop erasure, daily write accounting, and retained security history.

## 2. Limits (the reason for VAULT-6's wording)

- **The code the site serves.** The browser runs what `money.changle.ca` sends. Whoever can change
  that code can read a vault the next time its owner unlocks it. Client-side encryption protects
  stored data from a storage breach and from a curious administrator. It does not make the
  operator, or someone who has taken over the deployment, unable to attack a user.
- **Offline guessing.** Anyone holding a copy of a passphrase wrapper can test passphrases without
  the server. Each guess costs 600,000 rounds of HMAC-SHA-256, and graphics cards do those cheaply.
  The floor in 1.4 is what stands between a leaked wrapper and a weak passphrase, and it is a
  floor.
- **Nonces.** One key seals every chunk with a random 96-bit nonce. That is safe for about 2^32
  seals under one key (NIST SP 800-38D, section 8.3). A vault makes a few thousand a year.
- **Rollback, deletion, withholding.** The server can hand back an older copy of a chunk, or
  none. A device that has synced before notices and stops (1.6). A device that has never synced
  cannot notice: it has nothing to compare with. And a server that simply does not pass on newer
  copies is noticed by nobody. The digest is not a defence against a server that lies, which can
  compute any digest it likes; it is there for restores and faults. What a lying server cannot do
  is make a device that holds a copy of a chunk accept an older copy of it as newer, since the
  copy's own count and history are sealed with it. (It could hand over a copy from another
  branch that is sixteen or more versions on, if two devices had ever been allowed to write from
  the same copy; an honest server never allows that, and a dishonest one would need the devices'
  help to have such a branch.) The two explicit choices in 1.26 keep records from both sides
  or offer exports before taking the server's copy; they do not change these detection limits.
  1.26 的两条明确出路是保留两边记录或先提供导出再采用服务器副本，不改变这些检测限制。
- **A refusal is believed.** Once an answer holds up as an answer to the request that was sent
  (1.6), the store takes "refused" to mean that the request wrote nothing, and stops keeping the
  copy it sent. A server that refuses a write and applies it later all the same can bring back,
  on that device's next sync, something its owner had undone in between. Like withholding, that
  takes a server that lies; one that merely fails, or a network that loses or delays things,
  does not do it.
- **Clocks.** When two devices change the same field of the same record without having seen each
  other's change, the later clock wins, and a device with a wrong clock can win or lose such a
  tie wrongly. A record has one time, not one for each field: after a merge, a field that came
  from the older side carries the merged record's later time into the next comparison. Between
  the copies of a record found in more than one chunk (1.6), which should never happen, the same
  clocks decide every field the copies give differently. Nothing else depends on clocks.
- **The version byte.** A blob's first byte is checked but not protected on its own. Changing it
  makes the blob fail to open; the app may then say it looks newer than the app, which is a wrong
  message, not an exposure.
- **Metadata.** The number of chunks, their sizes and the times they change are visible to the
  server. Chunk sizes are not padded.
- **Memory.** JavaScript cannot wipe memory reliably. Secrets the code holds as bytes are zeroed
  after use, on the paths that fail as well (the one place that did not, found by the second
  opinion, was fixed in #727); a passphrase held as a string by the page cannot be.
- **The device.** Malware, an extension with access to the page, or someone at the unlocked screen
  is outside what the vault defends.
- **A browser's own translator.** Chrome, Edge and others offer to translate a page that is not in
  the language of the browser, some without asking once they were told to, and send the page's words
  to their maker for it: here shops, amounts and balances. The page asks not to be translated
  (`translate="no"` and the tag Chrome goes by, since 2 January 2027; it has both languages itself).
  A browser that does not heed that is outside what the page can do.
- **Passkeys.** A passkey's answer is only as steady as the system that gives it. A few pairs of
  systems have given another answer through a phone used by scanning a code than on the phone
  itself (Safari before iOS 18.4), and some give none that way. Such a passkey opens nothing, and a
  wrong answer is a wrong try; the passphrase and the code are untouched by it. A passkey is kept
  where the person's passkeys are (iCloud Keychain, Google Password Manager, Windows Hello) and is as
  safe as that and the device's lock: whoever can unlock the phone and pass its check, a face, a
  finger or the phone's passcode, with a signed-in session, opens the vault. Once a passkey does the
  opening, the passphrase is typed less often and may be forgotten; the recovery code is then the
  way in (VAULT-5). A session that has not opened the vault is told which passkeys there are.

## 3. Open points

- Passkeys (1.21, built): whether a passkey should stand for replacing the passphrase (it does not:
  whoever forgets the passphrase has the recovery code); whether to ask for the passphrase now and
  then once a passkey does the opening, so that it is not forgotten; whether a passkey's wrong
  proofs should be counted apart from the passphrase's (the opening screen offers a turned-away
  passkey once); and whether a new passphrase should take the passkeys away (it tells the owner
  how many there are instead).
- Consent (1.22): where consent records are kept once the account is deleted (the account's object
  is emptied with everything in it), and for how long; whether a change to a text that matters, if
  refused, should stop the use of a vault already made (today the person may say "later"); and
  counsel's review of every text, the consent screen and Appendix C (Phase 3).
- Whether iOS applies smart punctuation and automatic capitals in a passphrase field once "show"
  turns it into a text field. The field asks for none of it (no capitals, no correction, no
  spelling), and the screens now exist (1.10); it is still to be checked on a real phone.
  The same goes for its turning two spaces into a full stop and a space: "tidal  marmot" would
  become "tidal. marmot", which the normalization cannot fold back, because a person can see
  those are different.
- The length rule and repeated characters: whether a run of hyphens should count at its typed
  length, and what padding with one repeated character should count for (1.4).
- What phones and computers set to French type for a straight quotation mark. The guillemets are
  folded (1.4), but if a no-break space is put inside them as well, the two spellings still
  differ. Not checked on a device; nobody here had one set to French.
- A passphrase in Chinese needs an input method, which a password field switches off, so the
  field has to be a text field at least while such a passphrase is typed. The screens offer
  that as "show" beside the field (1.10). What each input method then does to the punctuation
  keys is still to be checked on real phones.
- Limiting unlock attempts: built on the server (1.9): a wrapper is handed only against a proof,
  and wrong proofs are counted. Since version 0.39 a device that has opened the vault before has
  its own count (1.9, "Known devices"; card C35, written by Codex, reviewed by Claude: SEC-15,
  finding 1). Still open: a device that has never opened the vault, or whose storage was
  emptied, shares the strangers' count, which whoever holds the mailbox can fill.
- Signing a device out of MoneyLens and signing it out of changle.ca are two things (1.10,
  limits). The devices' screen tells the owner to do both. One press for both needs the
  accounts service: it could send MoneyLens a notice when it ends an account's other sessions,
  as it does when the address changes (`accountChanged`, 1.8). Not built; asked of the
  accounts chat.
- The list of devices names a browser from a few fixed words (1.8). A browser that says little
  of itself is "Browser", and one built on another's engine may be named as that other. The
  times beside it are what tell two such devices apart.
- An erasing asked for is shown only in MoneyLens (1.11, limits). What keeps the owner from
  reaching MoneyLens through the main site (its limits on sign-in codes and handoffs, its signing
  devices out) reaches it since 0.38 and puts the erasing off (`accounts-requests.md`, item 5;
  1.11, limits, with its price: a reset can be put off by whoever knows the address). **Accepted by
  the owner on 28 November 2026, for as long as he is the only one let in** (his own statements,
  which he can import again from the bank). Before anyone else is: whether the accounts service
  mails the account's address when an erasing is asked for, and the operator's part in restoring a
  vault erased that way (BAK-3 confirmed). The erasing path has had a look by another model (the third look, Claude
  Sonnet 5.5); a person's review is still owed (SEC-15).
- Deleting the changle.ca account would erase the vault at once once `MONEY` is bound (1.11,
  limits; the second look's finding 7), against VAULT-7's seven days, while ARCH-10 asks that
  deleting the account delete everything. Settled by the owner on 28 November 2026: the
  accounts service makes deleting an account that has used MoneyLens wait seven days,
  cancellable from any signed-in device, and the binding was to be added only once it does (asked
  of the accounts chat). It was added on 27 November, a day before that was settled, and the
  deleting that waits followed on 29 November (#1017). What the main site does to keep an account
  out (codes refused, phones signed out) reaches MoneyLens since 30 November (`accountHeld`, as
  the reviewer suggested), so an erasing waits for that too.
- The wrong-proof count belongs to the account (1.9): whoever holds the mailbox can fill it and
  keep the owner out, which since 1.11 puts an erasing off and destroys nothing, but still keeps
  the owner from his vault for as long as they keep at it. A count kept apart for devices that
  have opened the vault before would end that. To settle with changing the passphrase, at the
  latest (the review of 1.11).
- Which other devices opened the vault (1.8, 1.10): settled 29 November 2026 (the review of 1.11,
  finding 4, and its second-model review). Each line keeps its device's label, a session's openings
  are one line, the newest 240 sessions other than the asker that opened the vault are shown apart,
  and openings are kept to 2,928 of their own. What stays open: an intruder on the same kind of
  device as the owner's ("Safari on iPhone") is one more sign-in in that device's entry, told apart
  only by when it was; and more than eight sign-ins a day by other sessions push the oldest out of
  the 240 before thirty days (sign-ins are twelve an hour at most, and each is a line of its own).
- A right proof is counted against nothing. Whoever holds the passphrase can have a line
  written at each request, three hundred a minute from one address (since the review of 1.11's
  finding 4, the session's one line of openings, replaced); so can whoever has the vault open, by
  telling the server of an export over and over (1.15, its one line of each file, replaced). The
  lines kept stay within
  their most (1.8), but each is a write, and writes count toward the plan's daily number that
  all of changle.ca shares (LIM-1). So can whoever holds a way in by making a vault and erasing
  it at once, over and over, or by asking for an erasing and calling it off: about a dozen rows
  a round, which no quota counts (the review of 1.11, finding 5c). Settled on 3 December 2026
  (SEC-15, finding 2): what only someone holding a way in can make succeed (opening the vault
  with a right proof, erasing, calling an erasing off, recording an export, changing the ways
  in, starting a vault) counts one when it succeeds, at most 200 a day per account
  (`QUOTA_ACTS_PER_DAY`), then "slow-down" until the next day. Counted on success only, so that a
  stranger's wrong proofs spend none of it; signing out and locking are never counted. What a
  stranger can write was bounded already: wrong proofs, one erasing asked for at a time, each
  agreement once per language.
- What Cloudflare's logs keep of a request. The Worker's own lines carry no contents (OBS-1),
  and the line Cloudflare writes for each request is switched off in `wrangler.jsonc`, because
  it would carry the request's headers, the session's cookie among them. To look at once on
  the first deployment: that nothing of a request is in the logs.
- Shutting the gate ended no session and took no cookie away (1.10, "Signing out"). Done on 2
  December 2026 with ADM-5 (1.23): the answer "closed" takes the cookie, and sessions idle out
  within thirty minutes.
- The handoff, the allowlist, the Worker and the Durable Object: sections to add with the
  server (resetting a vault is 1.11). Sessions and the origin check are written (1.7). The server's side of the two sync calls, with its
  quotas, is written and passes the tests the one in memory passes (1.6, "The server's code").
  The operator's way of changing the quotas (LIM-2) comes with the Durable Object.
- The code that talks to the server over the network. On top of what the store does (1.6,
  "Answers that are not answers") it owes: a time limit of its own on each request, shorter than
  the store's, and cancelling what it gives up on; refusing an answer larger than a page or a
  batch may be before reading it into memory; and turning whatever arrives into the plain shapes
  the store checks, with bytes as bytes.
- After "the server's copy went back": both explicit choices are implemented in C50 (1.26),
  pending Claude Code's SEC-9 review before merge. Putting back keeps records from either side,
  with one-sided deletions possibly returning; taking the server offers exports before a
  confirmed local cache clear. Section 2's withholding and rollback limits still apply.
  服务器副本倒退后的两条明确出路已在 C50 实现（1.26），合并前待 Claude Code 按 SEC-9 审查。
  送回保留两边记录，单边删除可能回来；采用服务器会先提供导出，再确认清本机缓存。第 2 节的限制照旧。
- Splitting a chunk that a merge made too large for records this device did not add (1.6).
- Chunk sizes are not padded (section 2, "Metadata"). Whether to pad to a few fixed sizes is
  open; it costs storage against the 10 MB a user has.
- A record altered in storage and a wrong secret look the same (1.3). When sync is built, the
  device should also keep a fingerprint of the wrappers it has seen, so that it can say "this
  record changed since this device last saw it" instead of "wrong passphrase".
- An estimator of guesses on the passphrase screens, on top of the floor (1.4).
- Reviews under SEC-9 are recorded in the pull request (#653: five rounds, the last approving the
  commit that was merged). All of them were done by another Claude model, which had not seen the
  code being written, because the other vendors' tools were not reachable that night. The second
  opinion from another vendor's model followed (#692, `reviews/vault-second-opinion.md`). The
  storage layer of 1.6 was reviewed by that other vendor's model before it was merged; the
  review is recorded in its pull request and in `reviews/`.

### 1.33 The inbox: statements sent by email or from the share sheet (IMP-10)

Steve asked on 20 December 2026 whether he could email his statements instead of saving and choosing each file, was
shown two ways (a private email address, or an iPhone Shortcut in the share sheet) and the cost of the first (the file
passes through his mail provider and Cloudflare's email service; the privacy notice and this assessment change), and
said 「都要」: both. Written by Claude; reviewed by a non-author under SEC-9 (a new way in, a new data flow, sealing):
Antigravity with Gemini Neon, on #1794, verdict "merge after fixes"; its seven findings are fixed as said below. Its
second look at the fixes found all seven fixed and one more (low): an erase that begins while the registry answers
`inbox/start` could still have the key written just before everything goes. Fixed as it said: the object answers
"try again" while it is being emptied, and keeps the key only while the vault is there. Verdict "merge".

**What it is.** Off until the person turns it on (Import screen, `web/app/ui/Inbox.tsx`). Turning it on, the device
makes an ECDH P-256 key pair and a secret (20 random bytes, lower-case base32), keeps both in the vault as a record of
kind `inbox` (synced like any record, so every device that opens the vault can open what waits; not in the settings
export), and sends `inbox/start` with the public key (65 bytes, uncompressed) and the secret's SHA-256. The server keeps
those two in the vault's object (`src/server/inbox.ts`, `inbox_key`) and tells the registry whose the hash is
(`registry.ts`, `inbox`: hash → account, one per account). The registry is asked first, and the object keeps the key
only once it has taken the hash as this account's (`finishInboxStart`): a hash that is another account's, or was ever
given up (a new address, turning off, the account gone: `inbox_retired`), is refused with 409, so that nobody who
learns an address, or its hash, can take it over and receive what is still sent to it (review finding 1). The person is
shown `money+<secret>@changle.ca` and the steps for a
Shortcut that posts a file to `https://<host>/inbox` with `Authorization: Bearer <secret>`.

**A file coming in.** By the Shortcut: `POST /inbox` (no cookie, no Origin; worker.ts `inboxPost`): refused unless the
gate is open, the secret is one (`[a-z2-7]{32}`), the body is the file itself (not a form, JSON or a page), at most 4 MB,
and a kind of file the app reads (below); counted by the address's limiter (`ASKS`) before the registry is asked; the hash
must find an account on the gate's list. By email: Cloudflare Email Routing hands a message for `money+<secret>@changle.ca`
(subaddressing, and a rule sending `money@changle.ca` to the Worker) to the Worker's `email` handler (`mailIn`), which first counts it on one count for all mail (`ASKS`, key `inbox-mail`,
failing closed: mail has no address to count by; finding 2), finds the account the same way, asks that account's object
whether a file would come in now (`inboxRoom`) before reading anything, and only then reads the message with postal-mime
(`mailin.ts`; at most 30 MB, at most 5 files of the kinds the app reads) and
rejects with a plain reason what is not taken, so that the sender's mail server tells the sender. Either way the
account's object (`VaultDO.inboxDrop`) checks again that the account is let in as for a session (`admitted`: the gate,
the owner's mark) and is not being emptied, that the vault exists and the hash is its inbox's (finding 3), and the limits
(at most 30 waiting, 20 arriving in any 24 hours whatever became of them, 4 MB each), seals the file with its name, how
it came and, for email, the sender (`src/core/inbox-seal.ts`), checks it all again after sealing (the key may have
changed meanwhile), and keeps the sealed bytes in pieces of 1 MB (a Durable Object's row is at most 2 MB).

**What is taken** (since 30 December 2026; before, PDFs only). `isStatement` (`src/server/inbox.ts`) goes by the first
bytes, as the app does when it reads (`src/core/sniff.ts`): a PDF or an OFX file (QFX, QBO and ASO are OFX), whatever it
is called; text (a CSV, a TSV or a QIF file), an old Excel file and what starts as a zip (an Excel workbook, or a zip as
Alipay and WeChat Pay mail them) from a Shortcut, which sends no name, and by email only under a name that says so
(`.csv`, `.tsv`, `.qif`, `.xls`, `.xlsx`, `.zip`): mail brings much else that is text or packed. A web page is taken only
by email and only as `.xls`, the name some banks give a table of theirs. Pictures and anything else are refused with the
reason; a picture of a statement is chosen in the app and stays on the device (1.35). The server looks at the first 4 KB
and no further: it unpacks nothing, and does not know whether a zip has a password. A zip is opened on the device, in the
readers' worker, with the password the person types there, under the limits it has for a chosen one (1.36); each
statement in it is looked at before it is saved, and the zip leaves the inbox once all of it is in.

**The seal.** For each file a new ECDH P-256 key pair; HKDF-SHA-256 over the shared secret, with both public keys as
salt and a fixed label as info; AES-256-GCM with a random 96-bit IV and the drop's id as additional data (so a sealed
file cannot be passed off as another drop). Stored: a version byte, the file's own public key, the IV, the ciphertext.
The server keeps no private key: nothing it holds opens a file. A device opens it with the private key from the vault
(`src/app/inbox.ts`, `openWaiting`) and reads it as a chosen file is read (IMP-1); once the import is saved, it deletes
the drop (`inbox/delete`).

**Actions** (each needs a session whose vault is open, `isUnlocked`): `inbox` (on or off, what waits: id, time, size),
`inbox/start` (a key and a hash; asks for consent first like `vault/start`, finding 5; a new public key deletes what was
sealed to the old one; a new hash with the same key keeps it), `inbox/stop` (key and waiting files go, the day's count
stays so that off and on again is not a new day, finding 6; the registry retires the hash), `inbox/get` (one sealed
file, as bytes; past its 30 days it is gone even if the alarm is late, finding 7), `inbox/delete` (by ids, at most 30). `inbox/start` and `inbox/stop` are counted in the day's acts and
noted in the security record (`inbox-on`, `inbox-off`, shown apart on Devices and activity). Erasing the vault
(`vault/erase`) and deleting the account (`VaultDO.erase`) take the inbox with them and tell the registry to forget.
The vault object's alarm deletes files 30 days old and is set for the next, after the letters' retry, so that the
earlier of the two stays (finding 7).

**What the operator could see.** For each waiting file: its size and when it came. Not its name, its sender, or a byte
of it: those are sealed. The secret's hash and the public key. The inbox keeps nothing that opens a waiting file; but
under A′ the operator could open the vault and so its `inbox` record, as for every record (account-key.md), and the
privacy notice says so in the inbox's own section (finding 4). What the Worker and the object hold in memory while a file is sealed is the file itself, for the length of a
request; nothing of it is logged (OBS-1: only the kind of an error).

**What is new, and what limits it.**

| Threat | What happens | What limits it |
| --- | --- | --- |
| The address or the Shortcut's value gets out | Anyone can send files to the inbox | They can only add files, never read or delete them; 30 waiting and 20 a day; each is shown with how it came and its sender before it is imported; the person decides; "make a new address" stops the old secret at once |
| A file made to harm the reader (a PDF, a zip that unpacks without end) | Opened in the browser like a chosen file | The same readers, in their worker, with their limits (IMP-4, IMP-5; 1.36 for zips); nothing is imported before the preview; the server unpacks nothing |
| Mail in transit | The message is plain email until the Worker seals it: the person's mail provider and Cloudflare's email service handle it, and may keep records (Email Routing's activity log shows who sent what to whom) | Said in the privacy notice (version 5); the Shortcut way does not pass through email |
| Someone guesses a secret, or floods the mail | 160 bits; mail to random addresses | The address limiter counts `/inbox`; one count for all mail before the registry is asked; the room asked before a message is read |
| Taking an address over | Someone who learns an address, or its hash, asks `inbox/start` with it and their own key | The registry takes a hash for one account only, and never one given up; the object keeps a key only after that (finding 1) |
| A stale registry entry | The hash finds an account whose inbox changed | The account's object decides: its own key and hash, checked before and after sealing |
| Turning on races a lock or a sign-out | Between the registry taking the new hash (and retiring the old one) and the object keeping the key, the session is locked or ends | The object refuses and keeps the old key, so a new address asked for at that moment leaves the old one retired; accepted (a few milliseconds, and the person is told it did not work): asking again for a new address mends it |
| Filling Cloudflare's free allowances | Each file is a few rows and a few megabytes | 30 waiting and 20 a day per account; 30 days at most |
| CPU on the Free plan (LIM-1) | Reading a large message or sealing 4 MB | Native WebCrypto for the seal; at most 5 files and 30 MB a message; a message cut off is rejected, and the sender told |

**Requirements and texts that change.** IMP-7 (a file sent to the inbox is kept, sealed, for at most 30 days) and the
new IMP-10. The privacy notice, version 5: statement files chosen on the device are never uploaded, those sent to the
inbox are, sealed, with how long and what Cloudflare's email service handles; a change that matters, so everyone is
asked again (`REQUIRED.privacy = 5`). It also takes out the waiting erase, retired by C49 (1.32). The data inventory,
the threat model, the privacy impact assessment and the runbooks say the same.

**Turning it on in production.** The Shortcut way works once this is deployed. Email needs two Email Routing settings
on changle.ca, which already routes email (runbooks.md, "Set up outside the repository"): subaddressing on, and a rule
sending `money@changle.ca` to the `moneylens` Worker. No DNS record changes. A change of Cloudflare settings, made by
Steve or with his yes (runbooks.md, "The inbox's email").

**Tests.** `tests/inbox.test.ts`: the seal opens with the private half and only for its drop, and not with another key
or a changed byte, and holds nothing in the clear; secrets and hashes; the object's keeping in pieces, listing,
fetching, deleting; every limit; a new secret keeps what waits, a new key or turning off deletes it; the registry's one
secret per account; a message's PDFs by their bytes and its sender; what the device's inbox code may talk to.
`tests/platform/server.test.ts`, on Cloudflare's runtime: `/inbox` refuses a missing or wrong secret, another type, a
non-PDF and more than 4 MB, and is POST only; a PDF sent with the secret is listed only to the owner's open vault,
fetched sealed, opens on the device with its name and how it came, and nothing of it is in the stored files; deleting,
turning off and erasing the vault each leave the secret letting nothing in. The `email` handler itself is not run on
the platform by the tests (wrangler's local email trigger reaches the first Worker of the test run, the accounts
stand-in); its reading of a message is tested on Node, and it hands files to the same `inboxDrop` as `/inbox`. A first
real message, once Email Routing is on, is the check of that glue.

### 1.34 Exchange rates, and lines written down by hand (IN-1, IN-4 and ACC-6 as amended)

Steve asked on 24 December 2026 for bills in other currencies to be converted, and for lines he can add himself, for
what is paid in cash. Written by Claude. It touches no sign-in, session, encryption, sync or authorization code, so SEC-9
asks for no second reviewer; it adds one public route, and one thing the page keeps in the browser.

**What stays as it was.** A line, a balance and a budget are kept in the vault in their own currency. Nothing converted
is ever stored: `src/app/onemoney.ts` hands the sums a view of the book in which each amount is told in one currency, at
the rate of its own day, on the device. Turning that off, or having no rates, leaves each currency added up by itself.

**The route.** `GET /rates/<year>` (`src/server/rates.ts`) answers with a year of the Bank of Canada's daily average
rates, ten currencies against the Canadian dollar. It is the one answer besides the app's own files that takes no
session and no `Origin`: the figures are public and the same for everybody. The app asks for it with
`credentials: "omit"`, so no cookie goes with it. The answer names no other origin that may read it. With the gate shut
it is a 404 like everything else.

| Threat | How | What stands against it |
|---|---|---|
| Learning something of a person's records | The request says a year | It names no currency and no amount, carries no cookie, and is the same for everyone; a network log shows that an address asked for the rates of a year, so that somebody there has an account that is not in their main currency |
| The Bank learning who asks | It is asked for rates | It is asked by Cloudflare's servers, never by the page, for every currency at once (T-8, OBS-2: the page talks to nobody but this origin) |
| Using the route to flood the Bank, or the Worker | Asking again and again | An answer is kept at Cloudflare's edge (three hours for this year, a month for one gone by); a request that finds none kept is counted by the same limiter as the API; only years from 2017 to this one exist |
| A false or broken answer from the Bank | Someone in between, or a mistake there | HTTPS, eight seconds and 400 KB at most; read into numbers (`read`), and read again on the device (`yearOf`: the year, days in order, every figure a positive number or none); nothing of it is ever markup. A wrong rate makes a wrong sum, never a wrong line: the amount as it was stands beside |

**What the page keeps.** `moneylens.rates` in `localStorage`: those public figures, and when they were asked for. To
someone with the device it says that this browser has shown a book in more than one currency, and since which year. It
stays through locking and signing out, like the language, until the browser's data is cleared.

**Lines written down by hand.** They were there before (Transactions); now from the home and the import page too, and
cash has an account of its own (`wallet: "cash"` on an account record, which a version that knows of none reads as a
chequing account). No new data leaves the device: the record is sealed and synced like any other. Since 1 January 2027
several can be said in one breath (`src/app/say.ts`): the page's own script reads what is typed, the text goes when the
sheet does, and only the lines the person saves are kept. The page asks for no microphone; speech is the phone keyboard's.

**Tests.** `tests/rates.test.ts` (the Bank's answer, a year refused, a day looked up, amounts told to the cent),
`tests/onemoney.test.ts`, `tests/entry.test.ts`; `tests/platform/server.test.ts` (the route, and with the gate shut);
`scripts/check-app.ts`: no rate is asked for with one currency, and for two only a year, with no cookie, and what is kept.

### 1.35 Bills read off pictures (IN-5 as amended)

Steve asked on 24 December 2026 to be able to bring in screenshots of his Alipay and WeChat Pay bills. Written by Claude.
It touches no sign-in, session, encryption, sync or authorization code, so SEC-9 asks for no second reviewer; it adds
one policy, for one script.

**Where a picture goes.** Nowhere. The page opens it (`createImageBitmap`), hands its dots to a worker
(`assets/ocr-<hash>.js`, `web/app/ocr.ts`), and gets back pieces of text and where they stand. The chosen files stay in
the page's memory while their lines are looked at, to show the part of a picture a line was read from, and go with the
screen. The lines that are saved are records like any other: sealed, with long numbers cut to their last four digits
as the lines are made (`maskNumbers`, `src/core/shots.ts`), and with no picture and no file name.

**What reads it.** Two small neural networks (PaddleOCR's PP-OCRv4 mobile, Apache-2.0) and ONNX Runtime 1.18.0 (MIT) in
WebAssembly on one thread, all four files served from this origin and fetched the first time a picture is chosen. They
turn dots into characters and do nothing else: no language model, no service of anybody's, no learning from what is read.
The networks are files in the repository (`models/`; `scripts/ocr/halve.py` says how they were made); the runtime is an
npm package pinned by the lock file, as everything shipped is.

**The policy.** The page's is unchanged: no WebAssembly, no `eval`, workers from this origin only. A worker goes by the
policy of its own script's answer, so `src/server/worker.ts` gives that one path (`/assets/ocr-<hash>.js`)
`default-src 'none'; script-src 'wasm-unsafe-eval'; connect-src https://money.changle.ca/assets/`: it can run
WebAssembly, fetch the app's public files, and nothing more. It cannot reach `/api`, another origin, or load a script.

| Threat | How | What stands against it |
|---|---|---|
| A picture, or what is on it, leaves the device | A fault or a planted change in the runtime, a network, or our own code | The worker can ask only for paths under `/assets/` here, with no way to send a body anywhere that keeps one; the page's own policy is as before. The browser check chooses pictures and finds no request but for the app's files (`scripts/check-app.ts`) |
| A picture made to harm what opens it | A malformed PNG or JPEG | It is decoded by the browser, as any picture on any page is; our code sees only its dots. The worker has no storage and no session, and is ended after the last picture, after 45 seconds of silence, or with the screen |
| Text on a picture that acts | Words made to look like markup or instructions | Read as text, shown as text only (IMP-5); no model takes instructions from it |
| Wrong figures believed | A digit misread, a row missed | The preview (IMP-6): the month's total the app itself prints is checked against the lines, rows cut by an edge are named and left out, a line read with doubt is shown beside its picture, every line can be. A doubtful digit is looked at three times and goes by two. On invented pictures (1,900 rows in ten kinds: other phones' letters, large text, the dark, English, squeezed by a chat, long ones) every amount and day was right. Real ones will be harder: the check and the person are what it rests on |
| Pictures of other people's bills | A person chooses them | As for any statement (ALLOW-4): the terms ask that the accounts are one's own |
| Seeing that someone reads pictures | The first time, eleven megabytes are fetched | A network log shows that an address fetched the files that read pictures; they are the same for everyone and nothing says what was read |

**A bank's statement** (31 December 2026: a photograph of the paper, a scan, a screenshot of its PDF, of the bank's own
page or of the list in its app) goes the same way: the same worker and policy, the same four files, the same page memory. What was read on it, text
and where it stands, then goes to the readers' worker (`src/core/scans.ts`, `default-src 'none'`) and is read by the rules
of a PDF's text (IMP-4), with the same limits and clock. A statement has a name, an address and full numbers on it, as its
PDF has: they are read with the rest, held in memory while the lines are looked at, and never saved, since only the lines
are, with numbers masked. Where the balances leave no choice, an amount that could not be read is worked out from them; it
is marked, and shown beside its part of the picture before anything is saved. A picture that leads to a wrong figure is the
threat it was (above); against it stand the statement's own balances, which a bill of an app does not have.

**A scanned PDF** (IMP-4 as amended, 31 December 2026) has no text to take out: its pages are drawn on a canvas that is never
shown (`src/web/pdfdraw.ts`), made into pictures in the page's memory (`src/web/canvasfile.ts`), and go the same way. The file
is opened as it is for its text: nothing in it is run (`isEvalSupported: false`), no font of its own is put into the page,
nothing is fetched. Comments and form fields laid over a page are left out. What scanners write their pages in (JBIG2 and a
fax's coding; JPEG 2000) PDF.js opens with WebAssembly, or with a script it fetches; neither is let in by the policy its
worker has, and that policy is not loosened. The scripts that do the same (PDFium's decoder and OpenJPEG, as PDF.js 6.5.438
carries them, turned into plain JavaScript) are built into a second worker, `assets/pdf-scans-<hash>.js`, with the same policy
as the first; it is loaded only when a PDF turns out to be a scan, and ended as soon as the pages are drawn. A picture made to
harm such a decoder has that worker to harm, which has no storage, no session and no way out, and one picture of more than 80
million dots is not opened. A photograph or a scan that lies on its side or stands on its head is turned, in the same memory.

**What the browser keeps.** The four files in its HTTP cache, as it keeps the app's others, and the worker for scans where one
was read. Nothing in `localStorage`, nothing new in IndexedDB.

**Tests.** `tests/shots.test.ts` (from pieces of text to payments: both apps, English, refunds, moves, cut rows,
overlapping pictures, the month's total, a line put right), `tests/ocr.test.ts` (the reader around stand-ins for the
networks, and the worker's loader), `tests/scans.test.ts` (a bank's statement: what a reading leaves out put right, a page
that leans, pictures that go on from each other, amounts worked out), `tests/applist.test.ts` (an app's list),
`tests/ledger.test.ts` (a bill, then the next picture of it), `tests/pdfscan.test.ts` (a scan told from a PDF with text, its
pages within their limits, a fax's coding and JPEG 2000 opened), `tests/third-import.test.ts`
(the policy, and what the code may touch), `scripts/check-app.ts` (four invented pictures through the real networks).

### 1.36 Excel workbooks and zips (IN-1 and IN-5 as amended, 24 December 2026)

A workbook is a zip of XML files, and Alipay and WeChat Pay email a person their own bill in a zip with a password.
Written by Claude. It touches no sign-in, session, vault encryption, sync or authorization code, so SEC-9 asks for no
second reviewer.

**Where it runs.** In the readers' worker (`web/app/reader.ts`), whose policy is `default-src 'none'`, with the clock
every reading has (30 seconds). `src/core/zip.ts` lists a zip and unpacks from it, `src/core/xlsx.ts` turns the first
sheet into the CSV text any other file is, `src/core/walletfile.ts` reads the two apps' tables. No library was added.

**The password.** Typed into a plain field of the import screen, handed to the worker with the file, used once, and let
go with the message that carried it. It is in no record, no storage and no request. A browser is told not to keep it
(`autocomplete="off"`), and it opens nothing of MoneyLens's: it is the one the app made for that one file.

**A PDF's password** (31 December 2026) is asked for on the same page. It goes with the file to PDF.js's worker, which
opens the file with it: PDF.js has the PDF's own ciphers, and none was written here. Of several statements chosen
together, what opened one is tried on the next, so it stays in the page's memory for as long as the import screen is
there; it is in no record, no storage and no request.

**Cryptography that is not the vault's.** `src/core/zippass.ts` has the old zip cipher, SHA-1, PBKDF2 and AES written
out, because the browser's own cannot open these files (no ZipCrypto; AES counted from the other end) and answers later,
where the readers answer at once. It only ever opens a file the person already has. The vault's own is
`src/vault/crypto.ts`, on WebCrypto and nothing else, and shares no line with it. The tests hold each of the four against
Node's (OpenSSL's) on random input.

| Threat | How | What stands against it |
|---|---|---|
| A zip that unpacks to gigabytes | Its size said small, or many files | What is unpacked is exactly as long as the zip says or it is refused; one that says more than 40 MB in all, 10 MB for a statement, or 2,000 files is refused before anything is unpacked; the clock ends the worker |
| A damaged or hostile workbook | Sizes and places that point outside, broken codes, endless tags | Every number is checked against the bytes there are; rows stop at 60,000 and columns at 100; `tests/xlsx.test.ts` and `tests/zip.test.ts` read hundreds of damaged ones |
| Formulas, links and macros in a sheet | A cell that calculates or fetches | None is worked out or followed: only the value last saved is read, as text (IMP-5) |
| A wrong password that seems right | The old cipher lets one in 256 past its first byte | The file's own checksum is looked at after, and AES's ten bytes: another password is told it is wrong |
| Someone else's bill | A file that was forwarded | As for any statement (ALLOW-4) |

**What is kept.** The lines, like any other file's: the day, the amount, whom it was to, what for and the app's own kind.
Not the person's name, the app's account, the order numbers or how a payment was made, all of which the files have.

**Tests.** `tests/zip.test.ts`, `tests/xlsx.test.ts`, `tests/walletfile.test.ts`, `tests/batch.test.ts`,
`tests/third-import.test.ts` (what the code may touch), `scripts/check-app.ts` (an invented bill in a locked zip, a wrong
password first, then what the pictures of the same month did not have; nothing is asked for but the app's own files).

### 1.37 The flowers, and the picture of one (26 December 2026)

A month's spending is drawn as a flower on the home and over its review, the year as a story, and a savings goal as a
plant as far grown as it has come; a month's and the year's can be kept as a picture (`web/app/ui/flower3d.ts` draws,
`bloomstage.ts`, `yearstage.ts` and `goalstage.ts` move, `Bloom.tsx`, `Year.tsx` and `Goals.tsx` say, `Keep.tsx` and `poster.ts` make the picture, `src/app/bloom.ts` and `yearstory.ts` count). Written by Claude. It touches no sign-in, session, vault encryption, sync
or authorization code, so SEC-9 asks for no second reviewer.

**Where it runs.** In the page, with the browser's own WebGL 2 and no library. Its programs for the graphics chip are
fixed text in the app's own files: nothing of a person's, and nothing typed or imported, is ever put into one. What the
chip is given is numbers: how many petals, in which of the stylesheet's colours, and where. The page's policy is as it
was: no picture, script or address was added to it, and nothing is fetched. Where there is no WebGL 2 the months are
the bars they were.

**What the chip could tell.** A page can tell machines apart by how they draw. This one reads its own canvas in two
places: to paint that picture, and (`preview` in `motion.ts`) to keep the home on the screen while a finger drags
it back. Neither is sent or kept.

**The picture.** Drawn on the device, on a canvas: the month or the year, the flower, what it says and the app's name. No merchant is ever on it, and no amount unless the person ticks the box in front of the picture itself.
It leaves the page only when they press Save (a file, as the exports are) or Share (their device's own sheet, which
decides where it goes; MoneyLens is not told). How large each kind of spending was can be read off the petals by whoever
sees the picture, which is what the person sends it for. It is not a copy of the records, so it is not written down as an
export (SEC-17).

| Threat | How | What stands against it |
|---|---|---|
| Amounts shown to others by mistake | A picture sent in a hurry | None on it from the start, every time; the box is not remembered |
| A name shown to others | The place gone to most is in the story | In the story only, never on the picture; the story leaves out lines nothing has filed, which may be a person's name |
| A canvas that stops the page | A chip that cannot keep up, or gives its memory back | It draws fewer points, then only what the finger asks for; a lost picture is made again, and a failed one is the bars |

**What is kept.** In memory, how many petals each month last had, so that new ones are seen to grow; it goes with the
page. Nothing is stored.

**Tests.** `tests/bloom.test.ts` and `tests/yearstory.test.ts` (the counting), `scripts/check-app.ts` (a tap on a petal,
the story to its end, the year's picture with and without amounts, a month's).

### 1.39 Payments written down as they are made: an iPhone's notices (IMP-11, 1 January 2027)

A book fed by statements is weeks behind by the day a statement comes. A bank's app and the phone's own wallet tell of a
payment within seconds, in a notice. An iPhone can hand such a notice on: iOS 27's Shortcuts run when an app the person
chose shows one; iOS 17 to 26, when a card is used by holding the phone near a reader. Nothing else here reads the phone,
no bank is connected to and no sign-in of a bank is asked for (IMP-8). Written by Claude; under SEC-9 it needs a second
reviewer (a new way in without a session, sealing, new actions).

**What it is.** Off until the person turns it on, on the Import screen, where the inbox (1.33) has to be on already. The
Shortcut posts a notice's parts as JSON to `/inbox/note`. The server reads it once, by program, to tell whether it is of
a payment; seals it to the inbox's public key if it is, and lets it go if it is not. The next time the home is looked at
on a device with the vault open, it fetches what waits, opens it, writes a line for each payment, syncs, and only then has the
server delete it (`src/app/heard.ts`, `web/app/ui/Heard.tsx`). When the statement of those days is imported, its own
line takes that line's place (`src/app/settle.ts`).

**A secret of its own.** A statement sent to the inbox is looked at before it is saved; what a notice says is written
down without that. And the inbox's secret is in an email address, which mail services, their logs and anyone a mail is
forwarded to may see. So a notice needs a second secret besides, made on the device for this alone (20 random bytes, as
the first), which is in no address. The JSON's `secret` is both, `<first>.<second>` (in the body and not in a header,
because a person puts it there by hand, beside the rest). The first finds whose it is, as for a
statement; the account's object then compares the SHA-256 of the second with the one it has (`inbox_ear`). Both are in
the vault's `inbox` record; the server has the hashes only. Without the second, or before this is turned on, the answer is
the one for no inbox at all (401).

**A notice coming in** (`worker.ts`, `notePost`; no cookie, no Origin). Refused unless the gate is open, the body is JSON
and at most 4 KB (counted as it is read) and both secrets in it have the right form (`sentNote`); counted by the address's limiter (`ASKS`)
before the registry is asked; the hash must find an account on the gate's list. Only eight parts are looked at (title,
subtitle, text and app; or the wallet's merchant, amount, card and name), only if they are text, and 600 characters of
each. Then `readNotice` (`src/core/notice.ts`), the same function the device uses, says what it is: a payment, something
that may be one, or neither (a code, an offer, a balance, a declined or coming payment, a message from someone; or nothing at all, from a Shortcut run by hand to see whether it works). The
account's object (`VaultDO.inboxNote`) checks that the account is let in, is not being emptied, has a vault and has both
hashes; for one of no payment it writes down when it came and that it was not kept, and nothing of it; for the other it
checks the limits (300 waiting, 200 kept in any 24 hours), seals it as a file is sealed (1.33, "The seal"; its head says
`notice`), checks everything again, and keeps it in a table of its own. The answer says whether it was kept (201 or 200),
so that the person setting a Shortcut up can see it work; someone with both secrets learns from it what the program takes
for a payment, which is in the public code anyway.

**Actions** (each needs a session whose vault is open): `inbox/hear` turns it on with the hash of the second secret (asked
for the newest privacy notice first, as `inbox/start`), or off with null; counted in the day's acts and in the security
record (`hearing-on`, `hearing-off`). `inbox/notes` hands the sealed notices out, fifty at a time, with when the last one of
any kind came and whether it was kept. `inbox/notes/delete` takes them away by id. `inbox` also says whether notices are
taken. A new address keeps the second secret and what waits; a new key pair, turning the inbox off, erasing the vault and
deleting the account take both away. What no device has fetched goes after 30 days, by the same alarm as the files.

**On the device.** What comes out of the seal is untrusted text, as a statement's is (IMP-5): only the eight parts, only
text, shown as text. It becomes a line with an amount, a day and a shop's name, and the line says it is the phone's. A
line has its notice's own id, so two devices that read the same notices write the same lines. Which account a card's name
means is asked once and kept with the account (`heard`); what the person does not want written down is kept in the `inbox`
record (`deaf`). No notice is kept in the vault as it came. How far an account is known, and what it holds, go by its
statements only, so a false or a missing notice moves neither.

**What the operator could see.** For each notice of a payment that waits: when it came, which is about when something was
paid, and its size; the times of the last day's, until the day is over; when the last notice of any kind came and whether it was
kept. Not the shop, the amount, the card or the app: those are sealed. In the Worker's memory each notice is in the clear
for the length of a request, one of no payment too; nothing of it is logged (OBS-1). Under A′ the operator could open the
vault's `inbox` record, as every record. The privacy notice says all of this.

| Threat | What happens | What limits it |
| --- | --- | --- |
| The Shortcut's value gets out | Someone writes payments into the person's book that never were | Nothing can be read with it; 200 a day; every such line says it is the phone's, can be taken out, and goes by itself when the statement of its days does not have it; turning this off stops the value at once, turning it on again makes another |
| Only the address gets out (a forwarded mail) | It finds the inbox | No notice is taken without the second secret |
| A message made to read like a payment (a text from a stranger; a friend who calls himself as a payment app does) | The phone passes it on, and it becomes a line | As above; the person chooses the apps, and the steps say which condition to add for an app that is also a chat; what reads as somebody writing of themselves is taken for a chat and let go |
| Chats and codes pass through the server | An app that is also a chat is chosen without the condition | Read once in memory, by program; not kept, not logged; only the time of the last one is. Said in the steps and in the privacy notice |
| A notice made to harm the reader | Long or strange text | 4 KB, 600 characters a part, nothing of it run, shown as text; of 841 texts made to keep the reader busy the slowest took some ten milliseconds, the usual one under one (a request cut off for its CPU is its sender's own) |
| A payment told of twice, or already on a statement | Counted twice | One notice sent twice, and the wallet's and the bank's of one payment, are one line; one that a statement has is none; the statement's line takes the place of the phone's (`tests/heard.test.ts`) |
| Times of payments seen by the operator | The server knows when each notice came | Gone as soon as a device has written it down; at most a day for the count, 30 days for what no device fetched |
| Filling the free allowances | Each notice is a request and a few rows | The address limiter; 200 kept a day, 300 waiting, 4 KB each |

**Requirements and texts that change.** The new IMP-11. The privacy notice, version 6: a kind of information that did not
come before, and what is done with a notice that is of no payment; everyone is asked again (`REQUIRED.privacy = 6`). The
data inventory, the threat model and the privacy impact assessment say the same.

**Tests.** `tests/notice.test.ts`: what a notice is of, over some 1,500 invented ones in English, French and Chinese, and what
is never taken for a payment. `tests/heard.test.ts`: lines, accounts, repeats, other currencies, the statement that takes
their place, an import taken back. `tests/inbox.test.ts`: the parts taken, the second secret, every limit, what goes and
when, the agreement asked for first. `tests/platform/server.test.ts`: on Cloudflare's own runtime, a notice in, sealed, seen
by its owner's open vault only, one of no payment not kept, every wrong secret refused, off and erased.
`scripts/check-app.ts`: turned on in the app, sent as a Shortcut does, asked about, written down and forgotten by the server.

### 1.40 Where somebody has been (ACC-13, 1 January 2027)

The app says where its owner has been, when, and what it took (`src/app/trips.ts`, `whereabouts.ts`, `towns.ts`; the map is
`map.ts` and `earth.ts`; the screens `Trips.tsx`, `TripMap.tsx`, and parts of `Review.tsx`, `Year.tsx`, `Insights.tsx` and
`Answer.tsx`). Written by Claude. It touches no sign-in, session, vault encryption, sync or authorization code, so SEC-9 asks
for no second reviewer.

**What it is made from.** Only the lines already in the open vault: the town that a card's slip prints after the shop's name,
or the currency that was paid in. The device's own position is never asked for, and the page's policy still forbids it.

**What leaves the device.** Nothing. The towns, the land and the places' positions are in the app's own script, the same for
everybody; no map, tile or place is fetched, so neither this server nor anybody else learns where somebody was from what their
page asks for. Nothing of it is in the usage counts, the survey or the statistics.

**What is kept.** Not the trips: they are worked out again from the lines each time, and go with the page. What the person says
of one is kept with their records, encrypted as those are: on a line, that it is of a trip or of none (`Txn.trip`), and that one
was no trip (a `notice`). Both go when the line or the vault goes.

| Threat | How | What stands against it |
|---|---|---|
| Somebody looking over the person's shoulder, or at their open device, sees where they were | A screen that says it plainly | It says no more than the lines beside it do, and it is behind the same sign-in |
| A picture that is sent on says where somebody was, and when | A trip can be taken along as a picture (`TripKeep.tsx`): its place, its days, the way there and its flower | That is what such a picture is of, and what the person sees before they send it. It is made when they press for it, on the device, like a month's (1.37): no amounts unless the box is ticked that time, and never a merchant's name |
| A wrong trip is told as if it were so | A web shop's line names its company's town | Signs are weighed (`trips.ts`): a website, a monthly charge and a place gone to every week are none; flights and rooms paid for before are only offered; "this wasn't a trip" is one press, and can be taken back |
| The person's word is lost or put on another line | The line a trip is known by is removed, or its copy is | A word on a trip that is not there counts for nothing; of two copies the one the person said something of is kept (`transactions.ts`) |

**Tests.** `tests/trips.test.ts`, `tests/map.test.ts`, `tests/ask-trips.test.ts` (invented shops in real towns), and the walk
(`scripts/check-app.ts`: the demo's trips, and that the app's pages ask for nothing but its own files).

### 1.41 A receipt photographed for a line entered by hand (ACC-7, 1 January 2027)

Written by Claude. It touches no sign-in, session, encryption, sync or authorization code, so SEC-9 asks for no second reviewer.

**What happens to the picture.** What happens to a bill's (1.35): the page opens it, the worker of 1.35 says what is written on
it, and `src/core/receipt.ts`, in the readers' worker, takes from that the shop's name, the day, what it came to, the money it is
in, and how it was paid. Those fill the fields of 记一笔. The picture stays in the page's memory while the sheet is open, to
show the part of it that says what it came to, and goes with the sheet. What was bought is not taken from it.

**What is kept.** What the person saves, and nothing else: a line like any other entered by hand, sealed with the rest. Of a
card's number on a receipt the last four digits are looked at, to choose the account, and are kept nowhere; an older receipt
with the whole number on it is treated the same.

| Threat | How | What stands against it |
|---|---|---|
| A wrong amount goes in | A faded or creased slip is misread; the cash handed over is taken for what it came to | What it came to is shown beside that part of the picture before anything is saved; where its own sums (what was bought and the tax, or the cash and the change) do not say the same and it was read with doubt, it is said so |
| One purchase counted twice | The card's line is here already, or comes with the next statement | A line here of as much, that day or within a week of it, is said (`heldAlready`); a later statement's line is asked about as any likely repeat is (`dedupe.ts`) |

**Tests.** `tests/receipt.test.ts` (invented receipts), `tests/ocr.test.ts` (a till's type), and the walk
(`scripts/check-app.ts`, `tests/pictures/slip.jpg`: drawn, every name and sum made up).

### 1.42 What is copied off a bank's page and pasted (1 January 2027)

Written by Claude. It touches no sign-in, session, encryption, sync or authorization code, so SEC-9 asks for no second reviewer.

**What is looked at.** On a computer or a tablet, a paste on any page of an open vault, outside a field (on a phone, on the import page alone): a picture or a file goes the way a
chosen one goes; words are taken only where there are at least two amounts among them (`web/app/ui/brought.ts`), and anything
else is left alone, unread and unsaid. The row 「网银上没有下载？」 asks the browser for the clipboard when it is pressed, and the
browser asks the person. Nothing looks at the clipboard by itself.

**What happens to it.** The words, and the piece of the page as it is built where the browser gives it, go to the readers'
worker, whose own policy lets it load and send nothing. `src/core/pasted.ts` takes the transactions out of them, and from there
they are read as a file's are, looked at in the preview, and saved by the person or not at all. What was pasted stays in the
page's memory until then, as a file's text does, and goes with the screen.

| Threat | How | What stands against it |
|---|---|---|
| Something private on the clipboard is taken in | A password or a message was copied last | Without two amounts in it nothing is taken; what is taken is kept nowhere but in this page until the person saves the lines they see; nothing is sent |
| A page made to harm whoever copies it | Scripts, pictures, handlers or styles in what the browser copies along | It is never put into a page: the marks are read as text in the worker, by patterns that a long or broken one does not slow (`tests/pasted.test.ts`), and what comes of it is shown as text only (IMP-5) |
| Lines that were not seen on the page | A page can have words on it that do not show, and they are copied too | The preview shows every line, its sum and its balance before anything is saved (IMP-6); where the balances do not agree, it says so |
| Money out taken for money in | A page prints no sign, and its columns are gone with the copying | What was left after each line says which way it went; where nothing says it, the person is asked, as for any statement |

**Tests.** `tests/pasted.test.ts`: the same invented transactions laid out the ways pages lay them out, as tables, as boxes
called rows, and with each thing on a line of its own. The walk copies an invented page and pastes it with the keys.
