# MoneyLens data inventory and flows

Version 0, 18 November 2026. It starts from section 6.3 of [`docs/moneylens.md`](../moneylens.md),
narrowed to the decisions taken (encrypted vault, own origin, AI opt-in). C56–C58 below describe the implemented optional improvement/statistics flows. Older vault-key entries are historical: D1′ now lets the operator decrypt, with no tool to browse another vault (assessment 1.24–1.25). DOC-1 applies: every release checks the legal documents against this file, and this file
against the code.

## Inventory

| Data | Collected from | Where it is kept | Who can read it | Kept until |
|---|---|---|---|---|
| changle.ca account: email, display name, avatar, and phone, city, gender, bio where given | The user, at sign-up on the main site | Accounts service (`site/worker`, Durable Object `Hub`) | Operator | Account deletion (the main site's rules). MoneyLens receives only the account identifier and whether it is the owner's account |
| Eligibility attestations (age of majority, province), consent records (document, version hash, UTC time, choice, language, app version) | The user, at onboarding and when a document changes | The user's MoneyLens Durable Object | Operator | Account deletion: today they go with it (assessment 1.22); how long after it, counsel advises (Appendix C, question 9) |
| Wrapped vault keys and their parameters (salt, iteration count, kind), and for each what a device must show to be given it: a proof's parameters (a salt, a count) and the hash of the proof; the times of wrong proofs in the last day; which sessions have unlocked, and which have opened the vault since they signed in (the session and the time of the first) | Made in the browser at vault setup; the tries, the unlocking and the note of having opened by the server | The user's MoneyLens Durable Object | Operator can read the bytes; they open nothing without the user's passphrase, passkey or recovery code, and are worth to a reader what the wrapped key is worth: something to test guesses against | Vault deletion; a try after a day; an unlocking with its session; the note of having opened at the next tidying after its session ended |
| Financial records: transactions (with what kind of merchant the bank says each is, on the statements that print it, and, where the person ticked it or took the tick off, whether it is one for the year's tax return: ACC-9; of money a friend sent, which line it was for: ACC-10; how much of a payment is to come back: ACC-11; and which of what keeps being charged the person says is cancelled, and since when: ACC-12; and which lines the person says are, or are not, of a trip, and what was none: ACC-13), accounts (last four digits only), balances, categories, rules, aliases, budgets, goals, notes, import history (with the last four digits a file names, where its account does not go by them; of a card's statement, the day it has to be paid by and the least, and whether the person said that it is: IMP-12), what an iPhone's notices call an account | Statement files the user imports; screenshots of a payment app's bill the user chooses, read on the device and not kept (assessment 1.35); notices of payments (below); what the user types | Ciphertext in the user's MoneyLens Durable Object and in the browser's cache | The user only. The operator and Cloudflare hold ciphertext | The user deletes them, the account is deleted, or the inactivity rule applies (BAK-4); possibly up to 30 more days in the platform's recovery history (BAK-3, to confirm) |
| Other people's names inside statements (payees, e-Transfer senders and recipients) | Statement files | Inside the financial records above | The user only | As above. Never sent to an AI provider (PRIV-8) |
| Vault metadata: chunk identifiers, sizes, version numbers, timestamps | Produced by sync | The user's MoneyLens Durable Object | Operator | With the vault |
| An erasing of the vault asked for: which vault, when asked, when due, by which session; and, once a vault is erased, what it wrote on its last day (a date and a count) | A signed-in session asks (`vault/erase-later`); the server, when it erases | The user's MoneyLens Durable Object | Operator; every signed-in session of the user is shown the erasing | The erasing: when it is called off or done. The day's count: when the next vault is made |
| Sessions and devices: hashed session token, created and last-seen times, a device label | Sign-in through the handoff | The user's MoneyLens Durable Object | Operator | Session end; listed to the user while active |
| Security events: sign-ins, handoffs, failed unlocks, device and passkey changes, exports, deletions, consent changes, admin actions. No transaction content | The app and the server | The user's MoneyLens Durable Object | Operator; the user sees their own | 12 months (SEC-17) |
| Allowlist and invitations: account identifiers allowed in, invitation codes and who used them | The operator; the invited user | A MoneyLens gate object | Operator | Until open registration, then deleted |
| The picture of a month's, the year's or a trip's flower (assessment 1.37, 1.40): when it was, and of a trip where and the way there, the flower (how large each kind of spending was), a phrase; amounts only when the person ticks them | Drawn on the device from the financial records, when the person asks for it | Browser memory while it is on the screen; then wherever the person saves or sends it | The user, and whoever they send it to | Let go when it is closed |
| What is copied off a bank's page and pasted (assessment 1.42) | The person's clipboard, when they paste or ask for it | Browser memory while the import is open; of what is in it, only what the person saves goes into lines | The user | Let go when the import closes |
| A photograph of a shop's receipt (assessment 1.41) | The person's camera or pictures, chosen for 记一笔 | Browser memory while the sheet is open; of what is on it, only what the person saves goes into a line | The user | Let go when the sheet closes |
| A day for the phone's calendar (IMP-12): the card's name here, what is to be paid and the least, the day; or the day a month on which the statements are ready, with the accounts' names here. Made when the person presses 「加到日历」 or 「到时候提醒我」. Of the second the vault keeps which day it is | The financial records above, on the device | A file (`.ics`) handed to the person, and then their calendar app, which may keep it with its maker (iCloud, Google) | Whoever can see that calendar | The person deletes it there. MoneyLens keeps nothing of it |
| Statement files chosen on the device, and the password typed for one that is in a locked zip or is a locked PDF (assessment 1.36) | The user's device | Browser memory during import only. Never uploaded (IMP-7) | Nobody but the user | Discarded when the import ends |
| Inbox key (IMP-10, assessment 1.33): an ECDH P-256 private key and the inbox's secret, in a vault record of kind `inbox`; on the server, its public key and the secret's SHA-256. Where an iPhone's notices are taken (IMP-11, assessment 1.39), a second secret in the same record and its SHA-256 on the server; and the names of cards whose payments the person does not want written down, in the record | The device, when the user turns the inbox on | Private half and secret: inside the encrypted vault (not in the settings export). Public key and hash: the user's MoneyLens Durable Object; the hash → account index in the registry | Private half: the user (and the operator under A′, as every vault record). Public key and hash: operator | Until the inbox is turned off, given a new secret, the vault erased or the account deleted |
| Statements sent to the inbox: the file (PDF; since 30 December 2026 also Excel, CSV, OFX, or a zip, whose password never reaches the server), its file name, how it came (email or Shortcut), for email the sender's address; sealed together | The user's email provider and Cloudflare Email Routing (email), or the user's phone over HTTPS (Shortcut) | Sealed to the inbox key in the user's MoneyLens Durable Object, in 1 MB pieces; plaintext only in the Worker's memory while it is sealed. The rest of an email is not kept | Sealed: a device with the vault open. Operator: size and arrival time only | Imported or deleted by the user, or 30 days; at once when the inbox is turned off, the vault erased or the account deleted. Cloudflare's email service may keep its own records of the message (Email Routing activity log) |
| Notices of payments an iPhone passes on (IMP-11, assessment 1.39): title, subtitle, text and app; or the shop, the amount, the card's name and the payment's name from its wallet; when each came. Of a notice that is of no payment: when the last one came, and that it was not kept | The person's iPhone, by a Shortcut of their own, from the apps they chose, over HTTPS | In the clear in the Worker's memory while it is read and sealed; those of a payment sealed to the inbox key in the user's MoneyLens Durable Object, in a table of their own; then a line in the financial records (the shop or the person, the amount, the day, and what the notice calls the card), and the notice itself is not kept | Sealed: a device with the vault open. Operator: size and arrival time only | Until a device has written it down, or 30 days; at once when this or the inbox is turned off, the vault erased or the account deleted. The times of those kept in the last day: until the next look after that day |
| The app's language (Chinese or English) | The user's choice in the app | The browser's `localStorage` on that device (`moneylens.lang`). C56 also sends the language with feedback the user explicitly submits | Anyone using that browser | Until the browser's data for the site is cleared |
| Exchange rates (assessment 1.34): public daily rates of ten currencies, by year, and when they were asked for. Only for accounts in more than one currency | The Bank of Canada, asked by the Worker (`/rates/<year>`: a year, no cookie, nothing from the records) | The browser's `localStorage` (`moneylens.rates`); Cloudflare's edge cache | Public figures; that they are there tells anyone using that browser that an account is in another currency | Until the browser's data is cleared |
| Lines written down by hand, cash included | The user | Inside the financial records above | As above | As above |
| AI requests, only if the user opted in: cleaned description text, debit or credit, the user's category names (AI-3) | The user's transactions, in the browser | Not stored by MoneyLens. Passes through the proxy to the provider | In transit: the operator's proxy (no body logging, AI-7) and the provider | The provider's stated retention |
| Usage counts (C56): UTC day, fixed event name, sign-up source, count. No account, session, IP, user agent, time of day, financial figure or statement text | Signed-in device; in-memory counts flushed at most once a minute and when hidden | Registry SQLite `usage(day, event, source, n)`; one row updated per accepted event per flush | Owner account only through the app; operator in storage | Older than 13 calendar months deleted by the registry alarm |
| Visit source (C56): letters, digits and hyphens, at most 20 characters | `from` query parameter | Browser `sessionStorage`; attached only to the first vault sign-up count | Anyone using that browser; owner sees aggregate sign-ups by source | Browser visit ends |
| Usage and feedback rate limits (C56): per-session daily totals only; first-vault sign-up eligibility | Server | Account database, separate from anonymous registry rows. No event names, source or feedback text here | Operator; never included in owner answer | Session counters removed after session end on next request; sign-up eligibility with account |
| Network logs: IP address, URL, time | Every request | Cloudflare | Operator, limited; Cloudflare | The platform's log retention (to confirm and state) |
| Optional survey answers (C57): age band, work, household size, home, city, income band, gender, up to three desired features, optional other text (100 Unicode characters), price and recommendation score; UTC answer day | User explicitly saves; every question skippable | Plain text in the person's VaultDO `survey` singleton, separate from encrypted financial records | The user through their own session; operator in storage. Owner app sees only marginal totals, never individual responses | User deletes answers, account deletion, or service closure; edits replace previous answers. Platform recovery history may retain deleted rows up to 30 days |
| Survey invitation preference (C57): permanent dismissal or seven-day delay | Answer / Later / No thanks, or save/delete | Same personal singleton. Import count is used only to decide eligibility, not stored here | User's app; operator in storage | Account deletion or service closure; deleting answers preserves dismissal |
| Survey aggregate counts and other lines (C57): question, option/text, count; answered denominators and NPS computed from these | Changes to the current personal answers, as independent count deltas | Registry `survey_totals`, one row per question/answer, no identity, day or cross-question response | Owner only in app; operator in storage | Updated on edits/deletion; zero-count rows removed; service closure removes contributions through account erasure |
| Survey delivery work and replay receipts (C57) | Server-generated random independent operation id, count deltas | Pending id/deltas in own VaultDO `survey_pending`; only the random id in Registry `survey_receipts` | Operator; never returned in the app | Pending work removed after delivery; receipts retained to prevent late replay (no person/answer/date or link across edits). Platform restoration must keep both databases consistent |
| Reports the browser sends because of settings of the changle.ca zone (seen on the first deployment, 2026-11-27): for some page loads, the addresses of the scripts the page loaded and of the requests it made (Cloudflare's script monitor); for failed requests, the address that failed (network error reports). Addresses only: no contents, no cookie, no fragment | Some page loads | Cloudflare | Cloudflare | To decide before Phase 3: switch off for money.changle.ca, or name in the privacy notice |
| Support and privacy email | The sender | The operator's mailbox | Operator | 24 months |
| In-app feedback (C56): UTC day, user-written text (1–1,000 characters), optional contact (up to 100), language and app version. No account or session identifier | User explicitly sends after the operator, retention and sensitive-data notice | Registry SQLite `feedback`; plain text, separate from vaults | Owner account in app (latest 200); operator in storage | Older than 24 calendar months deleted by the registry alarm |

| Optional spending contributions (C58): random id, month, currency, fixed demographic choices and all category net-expense totals; no income/transaction/merchant/account/session/device/IP/time-of-day | Device after current legal and separate optional consent | Registry `research_rows`, separate from accounts; plaintext | Operator in storage; owner app/buyers get only fixed monthly ≥20-person clipped/noisy averages | Latest 13 ended months; immediate withdrawal/account deletion before link removal; weekly sweep; platform recovery history up to 30 days |
| Research consent and deletion link (C58): text hash/version, time, choice, language/app; random contributor id, join month, leaving flag; pending profile delivery/revision and consent-version delivery | Explicit join/leave and survey edits | Own VaultDO `research_consents`, `research_link`, `research_profile_pending`, `research_profile_seq`, `research_consent_pending` | Own authenticated session; operator in storage. Never in owner reports | Link until contribution deletion confirmed; consents/revision until account deletion; pending profile until delivered |
| Research digest (C58): contributor generation, month/currency, SHA-256 of totals and demographics | Device | Random `research-digest` records inside encrypted vault | Person's device; operator could decrypt under D1′ | Withdrawal/next device read, generation change or aged-out month; vault/account deletion |
| Research replay guards (C58): opaque revoked id and per-contributor profile revision | Server | Registry `research_revoked`, `research_versions`; no account/session/date | Operator; never returned as rows | Revisions deleted on withdrawal/account deletion; revoked ids retained against late writes |
| Research release (C59): release month, UTC made time, 29 groupings × 2 periods with ≥20-person noisy/clipped averages, rounded-down counts and 95% noise margins | Stored contribution snapshot on first owner report from UTC day 8 | Registry `research_releases(month TEXT PRIMARY KEY, made INTEGER, data TEXT)`; one row, no ids/caps/true counts | Authenticated owner; CSV holds only shown figures; signed licence before any buyer delivery | Frozen for its month, including after deletion; replaced/deleted only when next release is made. Exports cannot be recalled; restore history up to 30 days |

Not collected: online-banking credentials, full account or card numbers, the account holder's name
and address as printed on statements (dropped at extraction, IMP-6), precise location (the optional survey city is listed above), contacts, device
identifiers for advertising. No third-party analytics (OBS-2).

## Flows

```mermaid
flowchart LR
  subgraph Device["User's browser"]
    File["Statement file\n(CSV, OFX, PDF, scanned or not)\nor pictures of a bill or a statement"]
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

Statement files, pictures and decrypted records do not leave the browser. The only financial text that can
leave it is the AI request, and only after opt-in. What a person sends to the inbox, a statement or an iPhone's notice
of a payment, comes to the Worker from their mail or their phone, not from the browser, and is sealed there.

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

## C57 问卷数据流 / Survey data flow

每题选填，明文答案和日期保存在自己的数据库。改答或删答时，把每题每选项的增减数交给 Registry；不交账号、日期或整份答卷。后台只显示每题回答人数；满 5 人回答的题才显示各选项合计（NPS 也一样），另有「其他」文字的计数。删答会减去自己的计数；删号时先试着减计数，减不了也照样清库（合计里留下一份旧答案，认不出是谁）。介绍先说明运营方可读、只看合计、随时删除、无第三方；C58 要另行选择才会把七项人口资料随每月消费合计提交，C57 不交消费统计。

Every question is optional. Plain-text answers and their day stay in the person's own database. Editing/deleting sends only per-option deltas to Registry, without identity, day or a whole response. Owner sees how many answered each question, and its option totals (and the NPS) only once 5 people answered it, plus counts of other lines. Personal deletion subtracts those contributions; account deletion tries to do the same first, and clears storage either way (the totals may then keep one stale answer set, which identifies no one). The introduction explains operator access, totals-only use, deletion and no third-party delivery. C58's seven demographic fields accompany monthly totals only after a separate future choice; C57 sends no spending statistics. See assessment §1.28 for delivery/replay and restore limitations.

## C58 optional flow (13 December 2026)

Current mandatory legal agreement → separate off-by-default research switch and confirmation → account-local optional consent/deletion link → device `summarize` → authenticated minimized monthly replacement → Registry research table. Only fixed survey demographics are attached in VaultDO; no raw financial records leave the device for this flow. Survey edits/deletion asynchronously update/remove contributed demographics too. The owner selects at most two dimensions and 3/12 months from one fixed monthly release (C59, assessment 1.30). Only current-version-consented complete contributors for that period count; gaps exclude the person. Groups under twenty are omitted. Negative months become zero, values are top-coded at the selected period’s complete-cohort nearest-rank 95th percentile (minimum 100), averages get crypto-sampled Laplace noise with scale cap/(rounded-down-to-5 count × ε=1), then round to 100 minor units, with a rounded-up 95% noise margin. All tables are generated together, from day 8 UTC, and never recomputed that month. Leaving/account deletion/the weekly sweep revoke the id and remove raw rows before forgetting the deletion link; current released figures remain until the next release. `research_dirty` and old `research_release` are dropped; versions/revocations remain. Survey count failures do not impede deletion or alarms. C60 replaces the previous counsel promise with the disclosed Claude AI legal review (2026-12-13), not a lawyer; each buyer signs the licence before receiving only released tables.

## C60: current research consent and legal contacts (13 December 2026)

Spending statistics (group averages only) / 消费统计（只卖群体平均数）: stored contributions are de-identified personal information, traceable through the deletion link; only the released anonymous group tables may be sold. Operator and privacy officer Steve Jiang, jiangchangle0724@gmail.com, agreed 2026-12-13. Access, correction, complaints (also OIPC) and serious-harm breach notification are in the notice. Research version 2 consent is explicit and separate; mandatory terms 3/privacy 4 append correction hashes.

| Additional record | Source and location | Access | Retention |
| --- | --- | --- | --- |
| Research consent delivery: delivery id, contributor id, version | Join/re-agree transaction; own VaultDO research_consent_pending | Internal delivery only, operator in storage | Until acknowledged or contributor deletion confirmed; hourly retry after restart |
| Contributor consent version: random contributor id, integer version | Durable delivery; Registry research_consent(id TEXT PRIMARY KEY,version INTEGER) | Internal release filter only, operator in storage; no account or time | Deleted with contributions; revoked ids reject late delivery |
| Release consent_version | Registry research_releases | Owner reports/CSV only when current; no person ids | Frozen until next monthly release; legacy version 1 withheld, not regenerated |

Missing/version 1 consent excludes all contributor rows before any cohort, clipping, counts or noise. Existing rows and account history survive text changes; sending resumes only after v2 agreement. Leaving/account deletion/retention remain unchanged. A frozen pre-C60 release is withheld until the next scheduled release, even if participants agree meanwhile. Risk analysis is reviewed annually and on method changes (assessment 1.31); buyers sign the licence and deliveries are recorded privately in sales-records.md. No buyer interface or sale is added.
