# C57: an optional two-minute survey

Written by Claude Code for Codex, 2026-12-13. Start from `main` after C56 merged. One branch, one PR:
`codex/moneylens-c57-survey`. Read `AGENTS.md`, `tools/moneylens/README.md`, `docs/moneylens/improvement-plan-2026-12.md`
and C56 (the owner page, the registry) first. New actions and stored personal information: Claude reviews it as the
non-author before it merges (SEC-9).

Steve wants to know who uses MoneyLens and what they want, to price it and, with C58, to group anonymous spending
totals. Survey practice (short, neutral, every question optional, demographics first, an analysis plan per question):
the survey-design skill's rules.

## The questions (Chinese and English; every one optional, each with "不想说 / Prefer not to say")

1. 年龄 / Age: 19–24, 25–34, 35–44, 45–54, 55–64, 65+.
2. 现在做什么 / What do you do: 学生 / student, 上班 / employed, 自己做生意 / own a business, 自由职业 / freelance,
   退休 / retired, 在家照顾家人 / caring for family at home, 在找工作 / looking for work, 其他 / other.
3. 家里几口人 / People in your household: 1, 2, 3, 4, 5 or more.
4. 住的地方 / Your home: 租的 / rented, 自己的 / owned, 和家人住 / with family, 其他 / other.
5. 住在哪个城市 / City: Vancouver, Burnaby, Richmond, Surrey, Coquitlam–Port Moody–Port Coquitlam, North Vancouver–West
   Vancouver, New Westminster, Delta, Langley, other BC (names in both languages: 温哥华, 本拿比, 列治文, 素里, 高贵林一带,
   北温和西温, 新西敏, 三角洲, 兰里, 卑诗省其他地方).
6. 家庭税前年收入（加元）/ Household income before tax (CAD): under 40,000; 40,000–69,999; 70,000–99,999;
   100,000–149,999; 150,000–199,999; 200,000 or more.
7. 性别 / Gender: 女 / woman, 男 / man, 其他 / another gender.
8. 最想要的（最多选 3 个）/ What you'd want most (up to 3): 连上银行自动导入 / bank connection, AI 自动分类 / AI sorting,
   和家人一起记 / shared with family, 支付宝和微信账单 / Alipay and WeChat bills, 投资和房贷 / investments and mortgage,
   扣款提醒 / payment reminders, 报税帮忙 / help at tax time, 其他 / other (a line of text, up to 100 characters).
9. 如果收费，每月多少你觉得合适 / If it cost something, what feels right a month: 不想付费 / I wouldn't pay,
   C$2–3, about C$5, C$8–10, more.
10. 你有多大可能把心里有数推荐给朋友（0 到 10）/ How likely are you to recommend MoneyLens to a friend (0 to 10).

## How it works

- **Where**: "更多 / More" → "帮我们改进（选填问卷，约 2 分钟）/ Help us improve (optional, about 2 minutes)"; and once, a
  small card on the home after the second import or 14 days after the vault was made, whichever comes first, with
  "填一下 / Answer", "以后再说 / Later" (7 days) and "不了 / No thanks" (never again).
- **What it says first**: optional; any question can be skipped; the answers are kept on the server and the operator
  only looks at totals across everyone (how many are 25–34); delete them any time in "隐私和数据 / Privacy and data";
  if you also join the anonymous spending statistics (C58), age, work, household, home, city, income and gender go
  with your monthly totals there, and nowhere else.
- **Storage**: the answers in the person's own database (`VaultDO`), with the day answered; changing or deleting them
  updates the owner page's totals in the registry (one count per question and answer, never a row per person). The
  privacy page lists the answers given, with "删掉我的问卷答案 / Delete my survey answers".
- **Owner page** (C56): for each question, how many chose each answer, the number who answered it, the NPS
  (promoters minus detractors), and the "other" lines.
- **Usage count** (C56): `survey-done`.

## Don't

- Nothing is required; no answer is prefilled; no nudging wording. Nothing goes to any third party.
- Don't change `src/vault/` or sign-in. `legal/` changes come with C58 (the survey says what happens to the answers).
- Colours, sizes, spacing and timings only from `web/app/tokens.css`; tap targets at least 44px (48 for answer
  choices that sit close together); every word in Chinese and English.

## Tests

Unit and server tests (invented answers): saving, changing and deleting answers keep the registry's totals right; a
question skipped counts nowhere; the home card's three choices and its timing; the owner page's totals and NPS. `npm
run test:server` covers the new actions. `scripts/check-app.ts`: answer some and skip some, see them on the privacy
page, delete them, and see the owner totals. In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`,
`npm run test:server`, `npx tsx --test tests/design.test.ts`, `SHOTS=<a folder outside the repo> npm run test:app`.
Note the new actions and data in the security assessment and the data inventory. Paste the outputs in the PR (Chinese
and English). Don't merge, don't push to `main`.
