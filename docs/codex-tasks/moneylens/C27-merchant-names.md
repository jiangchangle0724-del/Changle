# C27: naming a merchant from the ledger

**Who:** Claude writes (Steve, 2026-11-29: hand parts to the other AIs and write some yourself, at the same time).
A second model (Sonnet 5.5) reviews.
**Why:** the status's next step, 「给商家起名」. A line's merchant can go by a name the person gives it (aliases, CLS-1):
the core already reads aliases (`classify`: the person's alias with the longest phrase found in a line's wording
names it, before the site's dictionary), but nothing on the screen made one, and the ledger showed only the bank's
words.

## What it does

- `src/app/merchants.ts`: `nameOf` (the name a line goes by now, and the person's alias it comes from),
  `offerName` (the alias a name would be, and how many lines in the accounts kept it would name; an alias of the
  person's with the same words is changed rather than doubled), `saveName`, `removeName`. `aliasFor` in
  `src/core/classify.ts` gives the alias that names a line, as `classify` takes it.
- The ledger: a row shows its merchant's name (the person's, or the dictionary's) with the bank's words under it.
  The line's editor has the name and the words that find its lines (the first guess at the merchant), an offer
  saying how many lines will get the name, then save; undo takes a new name back, or puts back the name a rename
  replaced; a name of the person's can be removed (and the removal undone).
- The search also finds a line by the name the person gave its merchant.
- Words in zh and en.

## Tests

`tests/merchants.test.ts`; the browser steps name the two TIM HORTONS lines, find them by the name, undo, name
them again and remove the name (picture `ledger-name`).
