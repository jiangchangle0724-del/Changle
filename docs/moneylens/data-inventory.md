# MoneyLens data inventory and flows

Version 0, 18 November 2026. It starts from section 6.3 of [`docs/moneylens.md`](../moneylens.md),
narrowed to the decisions taken (encrypted vault, own origin, AI opt-in). Nothing here is built
yet. DOC-1 applies: every release checks the legal documents against this file, and this file
against the code.

## Inventory

| Data | Collected from | Where it is kept | Who can read it | Kept until |
|---|---|---|---|---|
| changle.ca account: email, display name, avatar, and phone, city, gender, bio where given | The user, at sign-up on the main site | Accounts service (`site/worker`, Durable Object `Hub`) | Operator | Account deletion (the main site's rules). MoneyLens receives only the account identifier and whether it is the owner's account |
| Eligibility attestations (age of majority, province), consent records (document, version hash, UTC time, choice, language, app version) | The user, at onboarding and when a document changes | The user's MoneyLens Durable Object | Operator | Account deletion: today they go with it (assessment 1.22); how long after it, counsel advises (Appendix C, question 9) |
| Wrapped vault keys and their parameters (salt, iteration count, kind), and for each what a device must show to be given it: a proof's parameters (a salt, a count) and the hash of the proof; the times of wrong proofs in the last day; which sessions have unlocked, and which have opened the vault since they signed in (the session and the time of the first) | Made in the browser at vault setup; the tries, the unlocking and the note of having opened by the server | The user's MoneyLens Durable Object | Operator can read the bytes; they open nothing without the user's passphrase, passkey or recovery code, and are worth to a reader what the wrapped key is worth: something to test guesses against | Vault deletion; a try after a day; an unlocking with its session; the note of having opened at the next tidying after its session ended |
| Financial records: transactions, accounts (last four digits only), balances, categories, rules, aliases, budgets, goals, notes, import history | Statement files the user imports; what the user types | Ciphertext in the user's MoneyLens Durable Object and in the browser's cache | The user only. The operator and Cloudflare hold ciphertext | The user deletes them, the account is deleted, or the inactivity rule applies (BAK-4); possibly up to 30 more days in the platform's recovery history (BAK-3, to confirm) |
| Other people's names inside statements (payees, e-Transfer senders and recipients) | Statement files | Inside the financial records above | The user only | As above. Never sent to an AI provider (PRIV-8) |
| Vault metadata: chunk identifiers, sizes, version numbers, timestamps | Produced by sync | The user's MoneyLens Durable Object | Operator | With the vault |
| An erasing of the vault asked for: which vault, when asked, when due, by which session; and, once a vault is erased, what it wrote on its last day (a date and a count) | A signed-in session asks (`vault/erase-later`); the server, when it erases | The user's MoneyLens Durable Object | Operator; every signed-in session of the user is shown the erasing | The erasing: when it is called off or done. The day's count: when the next vault is made |
| Sessions and devices: hashed session token, created and last-seen times, a device label | Sign-in through the handoff | The user's MoneyLens Durable Object | Operator | Session end; listed to the user while active |
| Security events: sign-ins, handoffs, failed unlocks, device and passkey changes, exports, deletions, consent changes, admin actions. No transaction content | The app and the server | The user's MoneyLens Durable Object | Operator; the user sees their own | 12 months (SEC-17) |
| Allowlist and invitations: account identifiers allowed in, invitation codes and who used them | The operator; the invited user | A MoneyLens gate object | Operator | Until open registration, then deleted |
| Statement files | The user's device | Browser memory during import only. Never uploaded (IMP-7) | Nobody but the user | Discarded when the import ends |
| The app's language (Chinese or English) | The user's choice in the app | The browser's `localStorage` on that device (`moneylens.lang`). C56 also sends the language with feedback the user explicitly submits | Anyone using that browser | Until the browser's data for the site is cleared |
| AI requests, only if the user opted in: cleaned description text, debit or credit, the user's category names (AI-3) | The user's transactions, in the browser | Not stored by MoneyLens. Passes through the proxy to the provider | In transit: the operator's proxy (no body logging, AI-7) and the provider | The provider's stated retention |
| Usage counts (C56): UTC day, fixed event name, sign-up source, count. No account, session, IP, user agent, time of day, financial figure or statement text | Signed-in device; in-memory counts flushed at most once a minute and when hidden | Registry SQLite `usage(day, event, source, n)`; one row updated per accepted event per flush | Owner account only through the app; operator in storage | Older than 13 calendar months deleted by the registry alarm |
| Visit source (C56): letters, digits and hyphens, at most 20 characters | `from` query parameter | Browser `sessionStorage`; attached only to the first vault sign-up count | Anyone using that browser; owner sees aggregate sign-ups by source | Browser visit ends |
| Usage and feedback rate limits (C56): per-session daily totals only; first-vault sign-up eligibility | Server | Account database, separate from anonymous registry rows. No event names, source or feedback text here | Operator; never included in owner answer | Session counters removed after session end on next request; sign-up eligibility with account |
| Network logs: IP address, URL, time | Every request | Cloudflare | Operator, limited; Cloudflare | The platform's log retention (to confirm and state) |
| Reports the browser sends because of settings of the changle.ca zone (seen on the first deployment, 2026-11-27): for some page loads, the addresses of the scripts the page loaded and of the requests it made (Cloudflare's script monitor); for failed requests, the address that failed (network error reports). Addresses only: no contents, no cookie, no fragment | Some page loads | Cloudflare | Cloudflare | To decide before Phase 3: switch off for money.changle.ca, or name in the privacy notice |
| Support and privacy email | The sender | The operator's mailbox | Operator | 24 months |
| In-app feedback (C56): UTC day, user-written text (1–1,000 characters), optional contact (up to 100), language and app version. No account or session identifier | User explicitly sends after the operator, retention and sensitive-data notice | Registry SQLite `feedback`; plain text, separate from vaults | Owner account in app (latest 200); operator in storage | Older than 24 calendar months deleted by the registry alarm |

Not collected: online-banking credentials, full account or card numbers, the account holder's name
and address as printed on statements (dropped at extraction, IMP-6), location, contacts, device
identifiers for advertising. No third-party analytics (OBS-2).

## Flows

```mermaid
flowchart LR
  subgraph Device["User's browser"]
    File["Statement file\n(CSV, OFX, PDF)"]
    Parse["Parse, reconcile,\nclassify (in memory)"]
    Vault["Vault unlocked in memory\n(key never stored unwrapped)"]
    Cache["Local cache:\nciphertext only"]
  end
  subgraph Main["changle.ca (main site)"]
    Intro["Intro page\n/tools/finance"]
    Hub["Accounts service\n(email, sessions)"]
  end
  subgraph Money["money.changle.ca"]
    Worker["MoneyLens Worker\n(session, allowlist, quotas)"]
    DO["One Durable Object per user:\nciphertext chunks, wrapped keys,\nconsents, security events"]
    Proxy["AI proxy\n(no body logs)"]
  end
  AI["AI provider\n(opt-in only)"]

  File --> Parse --> Vault
  Vault -- "encrypt" --> Cache
  Cache -- "ciphertext chunks" --> Worker --> DO
  Intro -- "single-use handoff code" --> Worker
  Worker -- "redeem code (service binding)" --> Hub
  Vault -- "description text, debit/credit,\ncategory names (opt-in)" --> Proxy --> AI
```

Statement files and decrypted records do not leave the browser. The only financial text that can
leave it is the AI request, and only after opt-in.

## Processors (first draft of the vendor list, PRIV-4)

| Processor | Purpose | Data it handles | Location | Terms to record |
|---|---|---|---|---|
| Cloudflare | Hosting, storage, network | Everything in the inventory that is stored or passes through the Worker; financial records as ciphertext | No Canada-only option; in practice the United States and other countries (PRIV-14) | Self-serve subscription agreement and data processing addendum, version and date accepted |
| Resend | Sign-in codes sent by the accounts service; the letters about an erasing that MoneyLens asks it to send (since 2 December 2026, Privacy Notice version 2: when an erasing is asked for and when it is done, with the times and the short name of the device; `mail.ts`); security and inactivity notices through the same door, once built | Email address, message content | United States | Terms and DPA, version and date |
| AI provider, one, to be chosen (Cloudflare Workers AI or the Gemini API paid tier) | Category suggestions for users who opted in | The fields in AI-3 | To state at build time | No-training and retention terms, re-checked at build time (AI-4) |
| GitHub | Source code and CI | No user data. Synthetic fixtures only (SEC-12) | United States | n/a |

The site-wide list is longer (other tools use Google services) and is compiled with the site-wide
Privacy Policy (PRIV-5).

## To confirm before the documents state a number

- Cloudflare's log retention on the Free plan.
- Whether an object emptied with `deleteAll()` can still be restored inside the 30-day recovery
  window (BAK-3). Rows deleted otherwise can be: Cloudflare's documents say a SQLite-backed
  object's database can be restored to any point in the past 30 days (security assessment 1.12).
- The retention period for consent records and the inactivity period (counsel).

## C56 数据流 / Data flow

已登录设备只交功能次数，来源只随首次建库交一次；服务器先验 Origin、会话和上限，再把每日合计交给 Registry。每条意见只保留日期、用户自填的文字和选填联系方式、语言、版本，不带账号。后台只信账号服务标记的 owner，只读合计和意见，不读保险库。匿名合计和意见无法按账号找回或删除，按上述期限清理；用户自填文字仍可能包含个人信息。

A signed-in device submits feature counts; the visit source accompanies first-vault sign-up only. Origin, session and quotas are checked before anonymous daily data reaches the registry. Feedback keeps only day, user-written text/contact, language and version. Owner authorization comes from the accounts service; the owner action reads counts and feedback, never vaults. These anonymous rows cannot be located or deleted by account; retention applies as above. User-written feedback can itself contain personal information.
