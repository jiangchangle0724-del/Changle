# Review: a year's report (card C31)

Written by WorkBuddy (Claude Opus 5.5, `a8150ad5`), reviewed by Claude Opus 5.5 in this repository's chat,
2026-11-29. The same model wrote and reviewed it. That is allowed here because nothing in it touches sign-in,
sessions, encryption, sync or permissions (SEC-9): it reads the person's own lines on the device, as the overview
does, and makes a file on the device.

**Verdict: approve, with three small changes made on top (below).**

## What was checked

- `reportOf` sums with `summarize` alone, as the overview does: split lines by their parts, refunds lowering their
  category, moves between the person's own accounts left out of money in and out, a closed account's lines left out.
  The year's total is `summarize` over the year; each month is `summarize` over that month, with February's 29th
  in a leap year. Every category that moved in some month has its row, even when its year comes to nothing.
- The years offered are those with lines in open accounts, newest first; a year asked for that has none falls back
  to the newest.
- The CSV: a byte-order mark and CRLF as `export.ts` writes them, amounts as decimals in each account's currency,
  category names (the person's own included) guarded against being read as a formula, the unsorted rows only when
  they hold something. Its export is noted as C26's are (`recordExport`, `transactions`).
- The screen: one table per currency inside its own scrolling panel (keyboard too), in and out first, prints as the
  tables alone. zh and en.
- Mutations: each of the report's rules taken out in turn (17, in a scratch copy): 16 are caught by
  `tests/report.test.ts`. The one not caught is the formula guard on the CSV's header, whose words are fixed
  (none starts with `=`, `+`, `-` or `@`); kept, as `export.ts` writes every text cell the same way. WorkBuddy's
  own run took out 21 and reports the screen's three (the export's note, the print sheet, the scrolling) caught by
  `npm run test:app`.

## Changed on top

1. The formula guard is `export.ts`'s own (`textCell`, now exported), not a copy: a fix to one is a fix to both.
2. 「类别」 is 「分类」 in the report's words, the table's head and the file's header, as the rest of the app
   says it (豆包's look at the app's Chinese, 2026-11-29).
3. Nothing else.

## Left for later

- The report's export notes itself on the device, as C26's do. When C30 is in (exports in the account's record on
  the server), the report's export tells the server too.
