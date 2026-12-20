# U2: 聪明的记一笔: it guesses well, shows the result as you type, and speaks up early

**From:** Steve, 2026-12-19: 两清 is to beat every app like it and be smarter. Everything here runs on
the phone from the ledger itself: instant, free, nothing leaves the phone.
**Files:** `site/src/split/AddExpense.tsx`, a new `site/src/split/smart.ts` (pure functions, no React,
no DOM, no clock: the time comes in as an argument), a new `site/tests/split-smart.test.ts` with its
line in `.github/workflows/site.yml`, `site/src/split/words.ts`, `site/src/split/split.css`.
**Command:** `npx tsx tests/split-smart.test.ts` and `npx tsx tests/split-screens.test.ts`, then
everything CI runs (README in this folder).

## What there is today

记一笔 (`AddExpense`) shows the amount big, a sum line under it when amounts are added up
(`$60 + $21.50`), then 谁付的 (you by default), 分给谁 (everyone, evenly), 详情 (the day and the name)
with the camera beside it, the keypad and 记好了. The ledger page already knows who should pay next
(`nextPayer` in `next.ts`) and a kind is guessed from an expense's words (`kinds.ts`).

## What to build

1. **The result as you type.** Under the amount (after the sum line when there is one, joined by
   ` · `), one quiet line in `--text-sm`, `--color-text-2`, tabular figures:
   - shared evenly by n people: `eachOf` zh `每人 {amount}`, en `{amount} each`;
   - shared any other way and you're in it: `yourPart` zh `你的部分 {amount}`, en `your part {amount}`;
   - otherwise nothing, and nothing for 0.
   The amounts come from the same arithmetic that saves the expense (`portions` in
   `site/src/split/core/split.ts`; read it, don't change it), so the line is exact, odd cents
   included. In the ledger's currency when the expense is in another one, after the rate, as the
   rows show it.
2. **Names you tap.** For a new expense with no name yet, up to four chips in one row that scrolls
   sideways, 44px tall, between the amount and 谁付的: a kind icon and a name. Tapping one sets the
   field a row's title shows first (look at how `ExpenseList` titles a row) and that name's kind; the
   chips go away once there's a name. `suggestNames(ledger, now, lang)` in `smart.ts`:
   - names already used in this ledger, most used first, then most recent; the same name in another
     case or with extra spaces counts once; transfers and refunds don't count;
   - when the ledger has fewer than two names, the meal of the hour leads, by the phone's local hour:
     7 to 10 `早餐` / `Breakfast`, 11 to 14 `午饭` / `Lunch`, 17 to 21 `晚饭` / `Dinner`, 21 to 2
     `夜宵` / `Late-night snack`, all food; outside those hours, no meal.
   - Not when changing a saved expense, and not on a view link.
3. **Who pays next, one tap.** When 谁付的 is still the default and `nextPayer` says someone else is
   due, the row shows a small chip after the name: `turnOf` zh `该{name}了`, en `{name}'s turn`.
   Tapping it makes them the payer and the chip goes. Not when changing a saved expense.
4. **A word before saving when something looks off.** One quiet line above 记好了 in
   `--color-warning`, never a dialog, never blocking, gone as soon as it no longer applies:
   - the amount is at least 8 times the median of this ledger's expenses and more than twice its
     largest one, with at least four expenses to go by: `extraDigit` zh `比平时多了一位数？`, en
     `One digit too many?`;
   - an expense with the same amount, the same payer and the same name (or both without one) was saved
     in this ledger in the last 10 minutes: `sameAgo` zh `{n} 分钟前刚记过一笔一样的`, en
     `Same as one saved {n} min ago` (`刚刚` / `just now` under a minute). When changing a saved
     expense, it never compares with itself.
   `looksOff(draft, ledger, now)` in `smart.ts` returns which, or nothing.

## Rules

- Tokens only. Taps at least 44px, 48 where chips sit close. Night colours. Every new word in both
  languages in `words.ts`. Motion: the chips and the warning fade in over `--dur-enter` with
  `--ease-out`; reduced motion: they just appear.
- The keypad, its haptics and its press-down timing (`keys.ts`) stay exactly as they are. Typing
  must not get slower: compute suggestions once per opening, the preview with plain arithmetic.
- Money stays whole cents (README). Nothing changes in what's stored or sent.
- Tests: suggestion order, case and space folding, the meal hours at their edges (6:59, 7:00, 10:59,
  21:00, 1:59, 2:00), no meal past two names; the preview equals `portions` for 500 random amounts and
  splits, yen too (no decimals); both warnings at their edges (7.99 and 8 times, 9:59 and 10:00), and
  never against itself.

## When it's done

The commands pass and CI is green. The PR shows pictures of 记一笔 at 390x664 (Chinese) and 320x568
(English): empty with chips, typing with the preview, and each warning.
