# C69: smarter insights that notice things for you, on the phone

Copilot Money, Monarch and Rocket Money all launched AI assistants in 2026. Much of their value is simply noticing things:
- a category running hot;
- a subscription that went up;
- a bill landing before the money is there.

MoneyLens can notice these on the device, from the person's own lines, sending nothing anywhere.

## What exists

`src/app/insights.ts` (`insightsOf`) already finds `over`, `under`, `rise`, `fall`, `kept` and `recurring`. The home shows up to four of them (`Dashboard.tsx`, the `dashInsights` section, `insightText` and `InsightLook`).

Extend these; don't start over. Read `AGENTS.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first, and reuse:
- `findRecurring`;
- `overview` and `pace` (`src/app/overview.ts`);
- `netWorth` and balances (C63);
- `twice` and `nearTwice`;
- `LinePick`.

Other cards run at the same time:
- keep to the files named here;
- put i18n and CSS next to the related keys;
- merge `origin/main` before the PR.

One PR on branch `codex/moneylens-c69-insights`.

## 1. The engine (`src/app/insights.ts`, pure functions)

**Every insight** gets:
- a stable `id` (kind plus subject plus month);
- a `severity` (`info`, `notice` or `warn`);
- a rank;
- the `LinePick` that explains it.

`insightsOf` returns them ranked: warn before notice before info, and larger amounts first.

**`rise` and `fall` compare at the same point of the month,** not this month so far against whole past months. Use the pace of the last three full months at this day, and a threshold of at least 30% and at least $50. This removes early-month false alarms.

**New kinds:**
1. **Price change.** A recurring charge's latest amount differs from its usual by more than 5%. Example: "Streamflix 从 $12.99 涨到 $14.99 / Streamflix went from $12.99 to $14.99".
2. **New and stopped recurring charges.**
   - New: a charge recurring for the first time.
   - Stopped: a usual charge missed its expected date by 10 days.
3. **Bill before money.**
   - When: a recurring charge due in the next 7 days, larger than its paying account's latest known balance (C63) minus other charges due first.
   - Show: the account and its "截至 / as of" day.
   - Never: for an account with no balance.
4. **Month-end forecast.**
   - What: this month's projected spending, from the pace so far plus the recurring charges still to come.
   - Compared with: last month, and with the budgets' total when there are budgets.
   - When: from day 7 of the month.
5. **Unusual charge.** The largest charge in its category in 6 months, at least 2× the category's usual largest.
6. **Possible copies.** The `twice` and `nearTwice` counts, pointing at the Transactions banner.
7. **Weekly recap,** on Mondays: last week's spending, its biggest category and the change against the 8-week average.

**Limits:**
- Thresholds are named constants.
- Nothing is shown for a month with fewer than 20 lines.
- Moves and accounts excluded from totals are left out, and currencies stay separate.

## 2. What the person sees (`web/app/ui/Insights.tsx`, new; `Dashboard.tsx` uses it)

- **On the home:** the existing section, renamed "心里有数发现了 / MoneyLens noticed", shows at most three, then "全部 {n} 条 / All {n}". The full list loads lazily.
- **Each item:**
  - one sentence with its numbers and a small glyph (the category's own when there is one);
  - tap to open its lines;
  - "知道了 / Got it" to dismiss it for this month;
  - "不再提醒这类 / Don't show this kind", undoable at the bottom of the full list.
- **Dismissals** are a new record kind (`store.add("notice", …)`). The vault already syncs every kind, so every device agrees and no sync code changes.
- **Words.** Clear and human, never alarming, no exclamation marks. Keep the existing kinds' sentences unless they read badly.

zh and en, tokens, 48px.

## Tests (invented data only)

- **New kinds.** Each fires on a crafted ledger and stays silent just under each threshold.
- **Rise and fall.** Rise no longer fires on day 3 from one big shop that is normal for a month.
- **Data.** Excluded accounts and moves are left out; currencies stay separate; ids are stable across calls.
- **Dismissal.** It syncs through a second store; it comes back next month; "don't show this kind" hides the kind until undone.
- **Browser walk.** `scripts/check-app.ts` in the demo: the home shows at least two insights (adjust the demo data if needed), opens one's lines, dismisses one, and reloads without it.
- **Checks.** The usual ones and the size budget.
- **Records.** Brief, status and the card index. Claude reviews; nothing leaves the device.
