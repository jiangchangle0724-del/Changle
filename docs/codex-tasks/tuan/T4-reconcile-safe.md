# T4: 收款对账 never ticks a payment for the wrong order

**Files:** `tools/tuan/src/engine/reconcile.ts`, `tools/tuan/tests/reconcile.test.ts`, and for the
one new reason only: `tools/tuan/src/client/i18n-my.ts` (one key) and the function `whyOf` in
`tools/tuan/src/client/ui/Payments.tsx` (one branch). Nothing else.
**Command:** in `tools/tuan`: `npx vitest run tests/reconcile.test.ts`, then `npm run typecheck` and
`npm test`.

[T2](T2-reconcile.md) wrote `reconcile.ts`; it is live. A second review (ChatGPT, 2026-12-12) ran
the engine on main and found pasted text that makes it tick an order as paid when that payment
wasn't for it, or for that amount. A tick is what the merchant marks paid with one tap, so each
case below is a bug. Fix them by changing the rules as written here; everything T2 says that this
card doesn't change stays as it is, and every T2 test keeps passing unless this card changes its
rule (say which in the PR).

Read first: T2's "Reading the text" and "Matching", and `src/engine/ids.ts` (`ORDER_RE`).

## Money on a line (`amountOn`)

These replace T2's rules where they differ. `amountOn` keeps its signature.

1. **A `$` takes the number after it.** A `$` with a number right after it (spaces may stand
   between) is that number. Only a `$` with no number after it takes the number before it
   (`45,00 $`, `1 250,00 $`). `CAD` works the same way: the number after it, else the number
   before it.
2. **Dates, times and phone numbers are never money.** A run of digits that has `-`, `/` or `:`
   right before it with a digit before that, or `-`, `/` or `:` right after it with a digit after
   that, is part of a date, a time or a phone number and never counts.
3. **Spaces and commas in front forms too.** After a `$` or `CAD` in front, thousands may be
   grouped with spaces as well as commas, and a comma may stand before the decimals
   (`CAD 1 250,00` is 125000). A number is read whole: never only its first group.
4. **Balances and fees aren't money received.** Money right after one of these words doesn't count
   (any case; spaces, `:`, `=` or `.` may stand between): `balance`, `bal`, `available`, `avail`,
   `solde`, `disponible`, `fee`, `fees`, `frais`, `charge`, `余额`, `可用`, `手续费`, `费用`.
5. Then as T2: of the money left, the forms with a mark first, left to right, then bare ones; the
   first decides. Negative: no amount, and the line is **money going out** (below). Zero or more
   than 10,000,000 cents: no amount.

| Line | Now | Must be |
| --- | --- | --- |
| `2026/12/10 $ 45.00 P3N8WD` | 1000 | 4500 |
| `604 555 2345 $ 45.00 P3N8WD` | 234500 | 4500 |
| `Ref: 23456 $ 45.00 P3N8WD` | 2345600 | 4500 |
| `Received 45.00 CAD 2026-12-10 P3N8WD` | 202600 | 4500 |
| `2026-12-10 $ 45.00 P3N8WD` | null | 4500 |
| `Received 45.00 Balance $80.00 P3N8WD` | 8000 | 4500 |
| `Received 45.00 Fee $1.50 P3N8WD` | 150 | 4500 |
| `CAD 1 250,00 P3N8WD` | 100 | 125000 |

## Reading the text (`readNotices`)

- **Message text gives no amount**, in both kinds of text: the buyer typed it, the bank didn't
  receive it. It still gives codes and the memo.
- **Money going out.** In text with no start marker, a line whose money is negative starts a
  notice of its own, and that notice is dropped with every line that joins it: its codes never
  reach the payment above it.
- **Splitting when there are start markers** (replaces T2's rule). A start marker begins a new
  notice when the notice being built already has
  - a start marker of the same kind, or
  - a `sentence` and, after it, a line that isn't a start marker (the email went on past its
    payment), or
  - an amount, and the marker's line gives a different one, or
  - a name, and the marker's line gives a name that isn't alike it (`nameAlike`).

  Lines before the notice's `sentence` that aren't start markers (a mail app's `Inbox`, the
  sender's address, `Date: today`, `to me`) no longer end it: the greeting after them still
  belongs to the same email.
- **Two amounts, no amount.** A notice whose lines (message text aside) give two different
  amounts has no amount.
- **References with dashes.** The reference number may have `-` in it: after the label, the run of
  letters, digits and `-` that is 6 or more long and begins and ends with a letter or a digit
  (`Ref: ABC-P3N8WD`). None of it is read for codes, as before.

## Matching (`matchNotices`)

- **Mixed.** When a notice's codes include an order that is paid, cancelled or claimed by an
  earlier notice, its unpaid orders are never `sure`: where they would have been `sure`, each is
  `look`, `together: n`, `why: "mixed"` (still claimed). `LookWhy` gains `"mixed"`.
- In `src/client/i18n-my.ts`, next to `reconLookOnly`, add exactly:
  `reconLookMixed: { zh: "这笔还提到已付、已取消或已对上的单，看一眼", en: "Also names an order that's paid, cancelled or matched; take a look" },`
  and in `whyOf` in `src/client/ui/Payments.tsx`, `match.why === "mixed"` gives `t("reconLookMixed")`
  (plus `together`, as the others).

## Tests

Add one test for each row of the table and for each of these (orders: `P3N8WD` $45 unpaid unless
said; codes are only codes when they're in `known`):

1. Two emails run together: `INTERAC e-Transfer: Alice sent you $45.00` then
   `Bob sent you $80.00 P3N8WD` gives two notices; Bob's is `look`, `why: "amount"`, and Alice's is
   `none`.
2. A Gmail paste: `INTERAC e-Transfer: WANG LI sent you money.`, `Inbox`,
   `Interac e-Transfer <notify@payments.interac.ca>`, `3:05 PM (2 hours ago)`, `to me`,
   `Hi STEVE,`, `WANG LI sent you $45.00 (CAD).`, `Message: P3N8WD`,
   `Reference Number: CA1MPq9Rt8Wz` is one notice, `sure`. Two of these one after the other (other
   name, amount, code and reference) are two notices.
3. The amount only in the message: subject, `Date: today`, `Hi STEVE,`,
   `WANG LI sent you $80.00 (CAD).`, `Message: P3N8WD $45.00` is one notice of 8000, `look`.
4. Money going out: `$45.00 received from Alice` then `-$45.00 P3N8WD` gives one notice of 4500
   with no code; it is `look`, `why: "only"`, never `sure`.
5. `$45.00 Ref: ABC-P3N8WD` has no code.
6. Mixed: `P3N8WD` paid and `9X3E5R` $45 unpaid; `$45.00 P3N8WD 9X3E5R` gives `already` and
   `look` `why: "mixed"`. The same with `P3N8WD` cancelled. And with both unpaid,
   `$45.00 P3N8WD` then `$45.00 P3N8WD 9X3E5R`: `sure`, then `twice` and `look` `why: "mixed"`.
7. A whole T2 fixture email still reads as before.

Not handled, on purpose: a word or a name in the text that happens to be one of the shop's codes
(`From: Andrew` and an order `ANDREW`). Codes leave out `0`, `1`, `I`, `L` and `O` and are
random, so it is rare, and a `sure` also needs the amount to agree.

## Done when

- The command passes; the PR pastes its output and names every T2 test whose rule this card
  changed.
- The functions still keep nothing, send nothing, log nothing, and never throw.
