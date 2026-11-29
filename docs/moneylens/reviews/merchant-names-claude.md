# Review: naming merchants (card C27)

Card: `docs/codex-tasks/moneylens/C27-merchant-names.md`. Claude wrote it on 29 November 2026 while the other AIs
took cards C25, C26 and C28; a second model, Sonnet 5.5, reviewed it (`merchant-names-sonnet.md`): CHANGES, three
blocking findings and five more. All are acted on below, and the second round of checks is at the end.

## The second model's findings

1. **Blocking.** Aliases were tried in the store's order, which differs between devices, and the offer put the new
   one first: of two phrases as long (ESSO and FUEL in "ESSO FUEL 12"), the offer counted a line the saved name then
   did not get, and a removal undone could change the name shown. Now every alias carries the time it was made, and
   the book orders them the same everywhere (`aliasOrder`: the newest first, one without a time last, then by id);
   a name saved is the newest, so it wins a tie, and the offer counts lines with the book as it will be read.
2. **Blocking.** Editing the line's own alias to another alias's words made two aliases with the same words. A name
   is now set for words: the person's alias with the same words is renamed (its id and category kept), otherwise
   another is added; no alias's words are ever changed.
3. **Blocking.** When the offer renamed an alias the line did not go by, undo removed that alias. The offer now
   carries the alias it renamed, as it was, and `undoName` gives it back its name (and time); only a new alias goes.
4. The offer took the place of its button and the focus was lost, and the count was not read out: the focus now goes
   to the button that saves it, and the count is a status. (The error was already an alert.)
5. The search looked up the alias for every line on every key: a line's own words are tried first, and the alias
   phrases are folded once per search (`aliasFinder`).
6. The search does not find the dictionary's names (they are close to the bank's words today); the list of
   duplicates and the line just entered still match words only. Left for the Chinese names (they need both).
7. An alias with a blank name from another device or version hid the dictionary's name behind a blank: such aliases
   are left out. A long name wraps. Text is now also cleared of the marks that turn text around (U+2066 to U+2069,
   U+061C), with a test.
8. An offer can go stale if another device changes the names between the offer and the save: the saved alias is
   still checked, and the person sees the result.

## Tests and checks

- `tests/merchants.test.ts` (11): which name a line goes by; the offer's count (accounts kept, words or names that
  will not do, a longer alias keeping its lines); a name set for words renames, never doubles; ties of length go to
  the newest, ties of time to the smaller id, the same on another device; renaming makes an alias the newest; the
  last time a Date can say; undo of a new name, of a rename, of one renamed from a line it did not name; blank
  aliases left out; the search by name. `tests/text.test.ts`: the direction marks.
- Each rule taken out in a scratch copy: 21 tried, 21 caught.
- `npm test`: 887, 886 pass, 1 old todo. `test:server`, `test:page`: ok. `test:app`: ok, 58 pictures (new:
  `ledger-name`): the two TIM HORTONS lines named, found by the name, undone, named again, the name removed.

Verdict: APPROVE, with the changes above made.
