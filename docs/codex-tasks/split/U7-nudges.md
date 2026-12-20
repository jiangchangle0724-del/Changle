# U7: 两清 notices for you: the currency where you are, and when it's time to settle

**From:** Steve, 2026-12-19: smarter than every app like it. Two things a good friend with the
ledger in hand would say, worked out on the phone (no AI, no network, nothing sent).
**Files:** `site/src/split/smart.ts` (pure helpers, the time and the phone's time zone come in as
arguments), `site/src/split/AddExpense.tsx` (the currency chip), `site/src/split/LedgerPage.tsx` (the
settle card), `site/src/split/words.ts`, `site/src/split/split.css`, and their tests in
`site/tests/split-smart.test.ts`.
**Command:** `npx tsx tests/split-smart.test.ts` and `npx tsx tests/split-screens.test.ts`, then
everything CI runs (README in this folder).

## What to build

1. **The currency where you are.** `localCurrency(timeZone)` maps the phone's time zone
   (`Intl.DateTimeFormat().resolvedOptions().timeZone`) to the currency people pay in there, for the
   currencies 两清 already offers (`CURRENCIES` in `site/src/tools/money.ts`); a zone it doesn't know
   gives nothing. Mind the Americas: Vancouver, Toronto and the other Canadian zones are CAD, the
   United States' zones USD, Mexico City MXN. In 记一笔, for a new expense still in the ledger's
   currency, when the phone's currency is another one, a chip beside the currency button:
   `hereCurrency` zh `在{place}？用{currency}`, en `In {place}? Use {currency}` (the place is the
   country's short name, in both languages, from the same table) sets the expense's currency, as
   picking it from the list does today (the rate and everything after it work as they do). The chip goes
   once the currency is changed either way; it never shows on a view link or when changing an expense.
2. **When it's time to settle.** On the ledger page, a quiet card under the hero when all of these
   hold: someone still owes someone, the last expense was recorded at least two days ago, and nothing
   at all was recorded in those two days. `settleTime` zh `两天没记账了，要结了吗？`, en `Nothing new for
   two days. Time to settle?`, with `settleSee` zh `看怎么结`, en `See how` (the 结清 tab) and a small
   ✕ that hides it for that ledger on this phone (kept in localStorage, wrapped in try/catch: a phone
   that can't keep it just shows it again next time). It comes back if new expenses arrive and the two
   days pass again. Not on a view link, not when the ledger is locked.
3. Both are `smart.ts` functions with the clock and the zone as arguments, tested: every zone in the
   table, an unknown zone, the edges of two days (47:59 and 48:00), a ledger that is square, a transfer
   recorded in the last two days (it counts as something recorded).

## Rules

- Tokens only, taps at least 44px, every word in both languages, short and plain; the chip and the
  card fade in over `--dur-enter` (reduced motion: they just appear).
- Nothing leaves the phone; the time zone is read, never stored or sent.
- The keypad and its timing stay as they are.

## When it's done

The commands pass and CI is green. The PR shows 记一笔 with the chip (a phone set to Tokyo, a ledger in
CAD) and the ledger page with the settle card, at 390x664 (Chinese) and 320x568 (English).
