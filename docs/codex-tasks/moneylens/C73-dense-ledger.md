# C73: Transactions that read like a good statement

After C71 and C72 are merged. Today each transaction is its own card with three lines and generous padding, so a 390×844 phone shows five or six of them. Copilot Money and Monarch show about ten, and are easier to scan.

Read `AGENTS.md`, `docs/DESIGN.md`, `docs/briefs/moneylens.md`, `tools/moneylens/README.md`, C71's and C72's PRs first.

One PR on branch `codex/moneylens-c73-dense-ledger`, in `Ledger.tsx`, its CSS and i18n.

## 1. Rows, grouped by day

- **Grouping.** Each day is one panel (inset grouped, like iOS lists) under its sticky header (C71: the date and the day's total). Rows are separated by hairlines that start after the icon.
- **A row,** 56 to 60px tall:
  - **Left:** a 36px circle. It holds the category glyph in its C72 colour, or for an unsorted line a dashed circle with "?".
  - **Middle, line 1:** the merchant name (one line, ellipsis).
  - **Middle, line 2:** the category and the account, small, one line.
  - **Right:** the amount, in tabular figures.
    - Money in: jade, with a "+".
    - Transfers: muted.
    - A split line: a small split mark.
- **Detail.** The bank's own wording, notes, split parts and actions stay inside the opened line (C66 and C71 already moved them there).
- **Goal.** Nine to ten lines visible on a 390×844 phone in the demo, measured in the browser walk.

## 2. The account switcher

The purple account card, the select, the "+" button and "改名或合并这个账户" become one compact row:
- the accounts as a horizontally scrolling row of chips, "全部账户 / All accounts" first;
- a ⋯ button for add account, rename and merge.

The chosen account's balance (C63) shows as one line under the chips.

## 3. The unsorted prompt

"有 19 笔还没分类" becomes a slim banner that opens 分一分 (C70), with the count in a pill. Unsorted rows keep their inline "分类 / Sort" swipe (C71).

zh and en, tokens, 48px tap targets (a row is the target; inner buttons only when open), reduced motion.

## Tests

- **Rows.** Row height and visible-row count at 390×844 in the demo.
- **Hit targets.** No row element under 44px is a separate target.
- **Unchanged behaviour.** Sticky headers, swipes and search from C71 still pass.
- **Accounts.** Choosing an account from the chips filters the list.
- **Checks.** The usual ones and axe; label `update-screenshots` and list the screens.
- **Records.** Leave the brief, status and card index to Claude.
