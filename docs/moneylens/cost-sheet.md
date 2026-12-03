# MoneyLens cost sheet (ADM-4)

Started 2 December 2026. Filled in once a month by the operator (Steve) or the second person he
names (ADM-5), for the month before. The steps are at the end. No keys, tokens, account ids or
anyone's data go in this file.

MoneyLens stays on Cloudflare's Free plan (D6). The Free plan's limits are shared by all of
changle.ca (LIM-1): a row here is the whole site's use where Cloudflare shows only that, and
MoneyLens's own part where it can be told apart. When a daily limit is reached, that kind of
operation fails across the site until the daily reset.

## The limits

Taken from [`server-shell.md`](server-shell.md), "What the platform allows" (read on 25 November
2026 from Cloudflare's limits pages), and [`docs/moneylens.md`](../moneylens.md). "To confirm"
means the repository does not say; read it on Cloudflare's pages and write it here with the date.

| What | Free plan limit | Where it is written |
|---|---|---|
| Worker requests | 100,000 a day, whole site. Past that the route fails (error 1027) | server-shell.md; LIM-1, D6 |
| Worker CPU | 10 ms per request | server-shell.md; D6 |
| Durable Object requests | To confirm | not in the repository |
| Durable Object CPU | 30 s per request by default; whether a Free-plan object is held to 10 ms is not known | server-shell.md |
| Durable Object rows written | 100,000 a day, whole site | server-shell.md; LIM-1 |
| Durable Object rows read | 5,000,000 a day, whole site | server-shell.md |
| Durable Object storage | 5 GB in all, whole site | server-shell.md; LIM-1 |
| Workers Logs (events kept, and for how long) | To confirm | data-inventory.md lists log retention as "to confirm" |
| Email messages | About 100 a day for the whole site, shared with sign-in codes | docs/moneylens.md section 2; LIM-3 |
| AI spend | Monthly cap: to confirm (not set; AI is off, D5) | AI-5 |

MoneyLens's own quotas per person (LIM-2), for reference: 10 MB of vault data (`QUOTA_VAULT_BYTES`)
and 300 chunk writes a day (`QUOTA_WRITES_PER_DAY`), as in `tools/moneylens/wrangler.jsonc`;
200 AI calls a day once AI exists.

## Each month

One row per month. Write the highest day of the month for the daily limits, and the end of the
month for storage. "Whole site" or "MoneyLens" after each number says which it is.

| Month | Date checked | Checked by | Plan | Worker requests, highest day (of 100,000) | Days at error 1027 | DO requests (limit to confirm) | DO rows written, highest day (of 100,000) | DO rows read, highest day (of 5,000,000) | DO storage, end of month (of 5 GB) | Logs (limit to confirm) | AI spend (cap to confirm) | Email messages, highest day (of about 100) | Money paid this month | Notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-11 | | | Free | | | | | | | | 0 (AI off, D5) | | | First month live (from 27 November) |
| 2026-12 | | | Free | | | | | | | | 0 (AI off, D5) | | | |

AI spend is zero while AI is off (D5). MoneyLens sends no email of its own in the first release
(LIM-3); the email column counts the site's messages, sign-in codes included, since MoneyLens's
security letters share that budget.

## One-time costs

Quotes were to be asked for in Phase 0 (brief, checklist: "找律师和安全审查的人报价"). None is
written in the repository yet.

| Item | Why | Needed before | Quoted by | Quote | Date of quote | Paid |
|---|---|---|---|---|---|---|
| Legal review | A BC lawyer reviews the Privacy Policy, Terms, consent flow and Appendix C | Phase 3 | | to be quoted | | |
| Security review, pre-beta | Independent review of sign-in, isolation, crypto, parsing and the security policy (SEC-15) | Phase 3 | Gemini (Antigravity), a model that did not write the code | none (Steve's plan) | 2026-12-02 | |
| Security review, before public release | A qualified person or firm not involved in building it (SEC-15) | Phase 4 | | to be quoted | | |
| Insurance | Cyber liability, if counsel advises it (D3; Appendix C, question 2) | Phase 3 | | to be quoted | | |

## The monthly check

1. In the first week of the month, add a row for the month before.
2. Cloudflare dashboard, Workers and Pages → `moneylens` → Metrics: requests and errors for the
   month. Write the highest day. Then the account's overview of all Workers, for the whole
   site's number against 100,000.
3. Look for error 1027 (requests used up) in the month: the Worker's errors, or a report from
   anyone. Write how many days.
4. Durable Objects: requests, rows read and written (highest day), storage (end of month). Write
   whether each number is the whole site's or MoneyLens's.
5. `moneylens` → Logs: whether anything is near a limit or being dropped. Write the limit in the
   table above once confirmed.
6. Email: the site's mail service dashboard, messages on the busiest day. Compare with about 100.
7. AI: write 0 while AI is off. Once it is on, the provider's bill for the month against the
   cap (AI-5).
8. Cloudflare, Billing: confirm the plan is still Free and nothing was charged. Write anything
   paid in "Money paid this month". GitHub Actions minutes also cost money once the monthly free
   allowance is used up (HANDOFF.md); note it if that happened.
9. Any number above 70% of its limit: write it in Notes, tell Steve, and write a dated line in
   [`docs/briefs/moneylens.md`](../briefs/moneylens.md). Moving to a paid plan costs money and is
   Steve's decision (AGENTS.md).
10. Check the one-time costs table: add any quote that came in, with its date.
11. Commit the change on its own branch with a pull request, like any change.

## Not decided in the repository

- Free-plan limits for Durable Object requests and for Workers Logs, and Cloudflare's log
  retention.
- The AI monthly cap (AI-5): no amount, since AI is off.
- Whether the dashboard can show MoneyLens's own share of the site-wide numbers.
- The 70% line in step 9 is a suggestion of this sheet, not a requirement.
- The quotes: none asked for or received is recorded.
