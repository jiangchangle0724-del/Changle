# C58: anonymous spending statistics, opt-in

Written by Claude Code for Codex, 2026-12-13. Start from `main` after C57 merged. One branch, one PR:
`codex/moneylens-c58-research-statistics`. Read `AGENTS.md`, `tools/moneylens/README.md`,
`docs/moneylens/improvement-plan-2026-12.md` (the design and Steve's decisions), `docs/moneylens.md` (CON-2, CON-4,
CON-7, PRIV, ISO-5, ARCH-10), the security assessment, the data inventory, `legal/` and C56–C57 first. New data flows,
consent and authorization: Claude reviews it as the non-author before it merges (SEC-9).

Steve (2026-12-13) wants to sell statistics such as "what people of an age and line of work spend a month on each
category". Decided with him: only people who opt in; totals worked out on their own device; kept apart from accounts;
only groups of **at least 20 people** are ever shown or exported; the legal texts change and people agree again;
**counsel reviews before any sale** (that last one is Steve's, outside this card).

## 1. What is contributed

- For each month that has ended, and for the 12 months before joining, per currency: the money out less money back in
  each spending category, worked out on the device with `summarize` (moves and transfers excluded, splits as counted).
  Built-in categories by their id; the person's own categories as `other`; unsorted as `unsorted`. No income, no
  transactions, merchants, notes, accounts or balances.
- With it, the survey answers given (C57) for age, work, household, home, city, income and gender; nothing for
  questions skipped.
- Sent from the app after the vault opens, only for months whose totals changed since last sent (a digest kept in the
  vault), each replacing that month's earlier contribution; at most 13 months per send.

## 2. Where it is kept

- A store apart from accounts (its own Durable Object class or a table in the registry with nothing linking it to
  accounts): rows keyed by a random contributor id (128 bits) and month and currency, with the answers and totals.
  No account id, session, device, IP or time beyond the month.
- The contributor id is kept in the person's own database, only so that leaving or deleting the account deletes the
  contributions (ARCH-10's deletion and the weekly sweep delete them first). The security assessment says so plainly.

## 3. Joining and leaving (optional consent, CON-2 and CON-7)

- "隐私和数据 / Privacy and data" gets a section "匿名消费统计 / Anonymous spending statistics" with the text in
  `legal/research.zh.md` and `legal/research.en.md` (write them from the wording below), a switch that starts off, and a
  confirmation before joining. The consent is recorded like the others (document hash, time, choice; CON-4).
- After someone finishes the survey without having joined, one quiet line offers to read about it; nothing else asks,
  and nothing is ever ticked for anyone.
- Leaving: the switch off, a confirmation that says the contributions are deleted, then they are deleted at once and
  the device forgets its id; withdrawing is recorded. Usage counts (C56): `research-joined`, `research-left`.

Wording for the consent text (keep its substance; Chinese and English):

> 参加以后，你的设备每个月算一次你在每一类上花了多少（比如买菜 $420、外食 $180），连同你在问卷里答过的年龄段、职业、
> 家庭、住房、城市、收入区间和性别，交给心里有数。也会交你参加之前 12 个月的。一笔一笔的交易、商家、备注、账户和余额
> 不交。交上来的数和你的账号分开放。心里有数的运营方会把至少 20 个人的平均数（比如「25 到 34 岁上班的人每月外食平均
> 多少」）卖给公司或研究机构；人不够 20 的组不出数。你随时可以退出，退出就删掉你交过的数；删除账号也一样。
>
> If you join, your device works out once a month what you spent in each category (groceries $420, eating out $180),
> and sends that to MoneyLens with the age, work, household, home, city, income and gender you gave in the survey, for
> the 12 months before you joined too. Single transactions, merchants, notes, accounts and balances are never sent.
> What is sent is kept apart from your account. MoneyLens's operator sells averages over at least 20 people (such as
> "what employed people aged 25 to 34 spend eating out a month") to companies and researchers; a group of fewer than
> 20 gets no figure. You can leave any time, and what you sent is deleted; deleting your account does the same.

## 4. The owner page (C56)

- A section "匿名消费统计 / Anonymous statistics": choose up to two of the survey dimensions (or none) and a period
  (last 3 or 12 months); for each group and category, the number of contributors and the average a month. A group
  with fewer than 20 different contributors shows "人不够 / too few" and no figure, everywhere: on screen, in the export
  (CSV of the shown figures only) and in any total that would reveal it by subtraction (no "all others" row).
- Nothing on this page shows a single contribution or a contributor id.

## 5. The legal texts and records

- `legal/privacy.*.md`: new sections for usage counts (C56), feedback (C56), the survey (C57) and the anonymous
  statistics (this card): what, why (to improve MoneyLens and to sell group averages), who receives what (buyers get
  averages over at least 20 people, never contributions), how it is kept apart, how to leave and delete, how long.
  Remove any sentence these make untrue (for example that nothing is ever sold or used for anything else).
  `legal/terms.*.md`: the statistics are optional and the operator may sell group averages. Each changed text gets a
  new version; the consent screen asks again (CON-4). A line at the top of each changed text: "律师还没看过 / not yet
  reviewed by a lawyer".
- `docs/moneylens/data-inventory.md`, the privacy impact assessment and the security assessment (a new section:
  re-identification and differencing, the 20-person rule, the contributor link and its deletion); the threat model if
  it lists data flows.

## Don't

- Nothing is contributed without the recorded consent; no default on; no dark patterns; nothing about a person is ever
  shown or exported. Don't change `src/vault/`'s encryption or sync, or sign-in.
- Colours, sizes, spacing and timings only from `web/app/tokens.css`; tap targets at least 44px; every word in Chinese
  and English.

## Tests

Unit and server tests (invented data): contributions only after consent; the right totals (moves, splits, refunds, own
categories as `other`); changed months only; no income, merchant or account in what is sent; nothing linking a row to
an account; leaving deletes, account deletion and the sweep delete; the owner page suppresses groups under 20
everywhere including the export and has no subtraction leak. `npm run test:server` covers it on the platform.
`scripts/check-app.ts`: join with the switch, see the contribution counted on the owner page, leave and see it gone; the
consent screen asks again after the legal texts change. In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`,
`npm test`, `npm run test:server`, `npx tsx --test tests/design.test.ts`, `SHOTS=<a folder outside the repo> npm run
test:app`. Paste the outputs in the PR (Chinese and English). Don't merge, don't push to `main`.
