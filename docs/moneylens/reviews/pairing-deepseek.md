# Pairing moves: a second opinion from DeepSeek

2026-12-12. DeepSeek (DeepSeek Harness, chat mode, DeepSeek-V4-Pro) was given `src/core/transfers.ts` and the three
callers in `src/app/ledger.ts` (`pairSavedMoves`, `movable`, `unsureMoves`) as they are on `main` after C45, and asked
for mistakes and edge cases in the matching. Code only: no data, no keys. Its findings, and what was done:

1. **High: closest days first is not a maximum matching.** Four lines of one amount in a few days can pair one where
   another choice would pair two. **Kept**: the closest days are the likeliest pair; a pair left out is counted as
   spent and earned, where a wrong one hides both. Said in the module's comment; a test holds the case.
2. **High: PAYMENT, THANK YOU and MERCI are wide.** A bill paid from chequing and pay into savings, the same amount
   within five days, both say PAYMENT and were paired surely, hiding both. **Fixed**: a payment's words make a pair
   sure only when the money goes into a card; between two accounts that are not cards both lines must read like a
   transfer (its words, or the bank's type XFER). Otherwise the person is asked, as for one worded line.
3. **High: several lines of one amount on one day pair by id.** Two moves can be crossed. **Kept**: a crossed pair is
   still two moves, so spending and income are the same; only which account went to which is wrong.
4. **Medium: money out of a card was called a card payment.** **Fixed**: a card payment is money into a card; money
   out of one (a cash advance) is a transfer.
5. **Low: the window's edges.** Correct (five days pairs, six does not, across a month's end too). Tests added.
6. **Low: a sure pair not yet written keeps its lines out of the questions.** Kept: sure pairs are written at each
   import (`pairSavedMoves`); one refused at the size limit is the rare case left.
7. **Low: a failed undo in `pairSavedMoves` can leave a one-way link.** Kept: since C45 a one-way link counts for
   nothing and the reconciling pass clears it.

Its summary: the direction (same currency, same amount, a window, different accounts, both lines naming each other) is
sound; narrow what makes a pair sure first.
