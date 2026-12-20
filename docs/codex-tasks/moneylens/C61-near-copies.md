# C61: find the same charge imported twice in different wording

A person imported the same card's month twice, from two kinds of file. The second copy of each charge got in. Some banks add the merchant's city and province or state in one export and leave it out in another:

- `MAPLE* CLOUD SUB` and `MAPLE* CLOUD SUB TORONTOON`
- `NORTHWIND` and `NORTHWIND VANCOUVER BC`

(Invented examples. The real case was a real person's data and stays out of the repository, as SEC-12 says.)

Each copy has the same account, day and amount as the original, and its line comes from a different import. The likely way in: the two files first went into two cards, and the person merged the cards later ("有几张卡片像是同一个账户").

Today the ledger's copies banner (`twice()` in `src/app/transactions.ts`: "有 n 笔重复了") only finds copies whose wording is identical, so these stay and double the spending.

Read `AGENTS.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first.

## 1. Find them (`src/app/transactions.ts`, next to `twice()`)

Add `nearTwice(store, account?)`. Two lines are **near copies** when all of these hold:

- same account, same `posted` day, same `amount`;
- they come from **different imports** (`importId`). Two lines of one import are two real charges, as `dedupe.ts` already says for two coffees;
- neither is already in `twice()`;
- their wording names the same charge, by either test:
  1. **Location tail.** After `fold()` and with `*` and repeated spaces dropped, one is the other plus a tail that starts at a word boundary and is 1 to 4 words of letters, digits, `.` or `-`. The tail's last two letters are a Canadian province or territory or a US state code: `BC`, `ON`, `CA`, `NY` and the rest. The code may be its own word (`VANCOUVER BC`) or glued to the city (`TORONTOON`, `FRANCISCOCA`). `NORTHWIND` against `NORTHWINDOW` is **not** a match: no word boundary.
  2. **Merchant.** Both lines have the same merchant from the app's own merchant name (`lineMerchant` in `src/app/overview.ts`, the bold name in Transactions), and that name came from the known-merchants list, not a guess.

Match one for one, as `findDuplicates` does: each line pairs with at most one other.

**Which line stays:** the one the person has touched (category, note, split, rule, move). If neither or both were touched, the one from the earlier import, the same tie-break `twice()` uses.

## 2. Show them (`web/app/ui/Ledger.tsx`)

- Under the existing copies banner, a second warning when there are near copies: "还有 {n} 笔可能重复：同一天、同一金额、同一商户，来自两份不同的账单（比如同一张卡的 PDF 和 CSV）。/ {n} more {n:line looks|lines look} repeated: same day, amount and merchant, from two different statements (a card's PDF and CSV, say)."
- **看看 / See them** lists each pair together: both wordings, the day, the amount and which file each came from. It marks which one stays. Each pair gets two buttons:
  - **删掉这一笔 / Remove this copy**;
  - **不是重复 / Not a copy**.
- **删掉这些 / Remove them all** removes every copy, through the same path as `removeTwice()`, so import records count them as duplicates. It is undoable the way the existing removal is.
- **Not a copy** is remembered in the vault, so that pair never shows again, on any device. If the vault already keeps "not now" answers (see how the same-account merge suggestion remembers "先不合并"), use the same place; otherwise add the smallest record kind that syncs.
- After merging cards (`sameCopies`), count near copies with the exact ones, so the "到「流水」里可以一次删掉" message is right.
- zh and en, tokens, 48px for the close buttons, the existing warning style. With reduced motion, nothing slides.

## Tests (invented data only)

- **Found:**
  - the location-tail pair (spaced and glued codes) and the merchant pair across two imports;
  - a merged-cards scenario where the two files first went to two cards.
- **Not found:**
  - the same pair inside one import;
  - a different day or a different amount;
  - `NORTHWIND`/`NORTHWINDOW`;
  - a guessed merchant name;
  - a pair already in `twice()`.
- **One for one:** three lines against one.
- **Which stays:** the touched one survives; otherwise the earlier import.
- **Not a copy:** it stays hidden after a reload and on a second device.
- **Removal:** import counts, and undo.
- **Browser walk:** `scripts/check-app.ts` walks Transactions in the demo or with invented imports: the banner, a pair, removing one, the banner gone, both languages.
- **Commands:** `npm ci`, `npm run typecheck`, `npm test`, `npm run test:server`, `npx tsx --test tests/design.test.ts` and `npm run test:app` pass in `tools/moneylens`. If a screen changed on purpose, add the `update-screenshots` label as `site/README.md` says.

Update the brief, the status file and this card index. One PR, branch `codex/moneylens-c61-near-copies`. Not SEC-9: Claude reviews it like any change. Don't merge it.
