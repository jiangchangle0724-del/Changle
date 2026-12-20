# C71: Transactions you can talk to and swipe

Read `AGENTS.md`, `docs/DESIGN.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first, and see what `Ledger.tsx` and its search already do.

Other cards run at the same time:
- keep to `Ledger.tsx`, a new `src/app/query.ts` and their CSS and i18n;
- put keys and CSS next to the related ones;
- merge `origin/main` before the PR.

One PR on branch `codex/moneylens-c71-ledger`.

## 1. Search that understands (`src/app/query.ts`, new, pure)

Parse the search box in zh and en into filters, and show them as removable chips under the box. Whatever isn't understood stays as words to match, as today.
- **Time:** "上个月 / last month", "这周 / this week", "今年 / this year", "11月 / November", "2026年10月", "昨天".
- **Amount:** "超过 100 / over 100", "50 到 200", "小于 20", "$12.99" (exact).
- **Category:** any category name or alias in either language ("外食 / eating out").
- **Account:** its name or last four digits.
- **Kind:** "收入 / income", "支出 / spending", "转账 / transfers", "订阅 / subscriptions" (recurring), "没分类 / unsorted", "重复 / copies".
- **Merchant:** anything else that matches a merchant name.

The total of the shown lines appears above the list ("{n} 笔 · 共 $X / {n} lines · $X in all"). Recent searches (on the device only) show as chips when the box is empty.

## 2. Swipes and long press on a line

- **Swipe left** reveals "分类 / Sort" and "拆分 / Split". **Swipe right** reveals "看同一商家 / Same merchant". Both follow the finger, snap open past a third, and close when another line is touched or the list scrolls.
- **Long press** (500ms) opens a menu: sort, rename merchant, split, note, same merchant, copy amount.
- **Accessibility.** Each has a visible button route too (the existing row actions), with keyboard access and screen-reader actions.

## 3. Day headers

The day headers stay at the top while their day scrolls past, with that day's total. A new "running total" toggle shows the running balance per line for one account when an account is selected (Copilot added running totals in 2026).

zh and en, tokens, 48px, reduced motion: snaps without sliding.

## Tests (invented data only)

- **Parser.** Each phrase in both languages, combinations ("上个月 外食 超过 50"), unknown words kept, chip removal, and no false matches on merchant names containing those words.
- **Search total** and recent searches.
- **Running total** for one account matches the balances from C63 at statement days.
- **Browser walk.** `scripts/check-app.ts`: type a combined query and see its chips and total; swipe a line open and sort from it; long press opens the menu; sticky headers while scrolling.
- **Checks.** The usual ones plus the size budget.
- **Records.** Brief, status and the card index. Not SEC-9; Claude reviews.
