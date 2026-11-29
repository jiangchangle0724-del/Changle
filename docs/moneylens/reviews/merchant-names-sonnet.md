# Second model's review: naming merchants (card C27), by Sonnet 5.5

Kept as written. What was done about each finding: `merchant-names-claude.md`.

Verdict: CHANGES

Reviewed: c27.diff and the working tree. I ran tests/merchants.test.ts and tests/classify.test.ts, plus probe tests kept in /tmp that call the real functions (nothing under /home/claude/changle was changed). The probe results are quoted below.

1. Equal-length phrases: the offered count and the shown name disagree, and the order flips on undo (blocking)
   Files: src/app/merchants.ts:36-40 (`after` puts the new alias first); src/core/classify.ts:128-140 (`longest` keeps the earlier of two equal lengths); src/app/ledger.ts:64 (aliases come in `store.list` order).
   Scenario (probe, run on the real code): alias ESSO -> "Esso" exists. Line "ESSO FUEL 12" and line "FUEL STOP". Name FUEL -> "Fuel". The offer says "2 lines will be called Fuel". After saving, "ESSO FUEL 12" still shows "Esso", so only 1 line got the name. Same result with a remove then undo of ESSO: the line flips from "Esso" to "Fuel", because the undo re-adds the record at the end of the order.
   Why it matters: the order is not defined. `bookOf` sorts rules but not aliases. The order is chunk and insertion order, so two devices can pick different names for the same line. A name the person made can silently never show, and the count in the offer is false.
   Smallest fix: in `bookOf`, sort aliases deterministically, for example by id. Then build `after` in offerName the way the saved book will read: sort `[...others, alias]` by that same key. Do not put the alias first.
   Test to add: the ESSO/FUEL case above, plus remove then undo leaving the shown name unchanged.

2. Editing the line's own alias into another alias's words creates a duplicate phrase (blocking)
   File: src/app/merchants.ts:34. `o.id` is tried first, so the same-words check never runs when the line already has an alias.
   Scenario (probe): aliases "CAFE MAPLE"->Old and "CAFE MAPLE WEST"->West; line "CAFE MAPLE WEST". Open the line (the fields are prefilled with West), change the words to "CAFE MAPLE" and the name to "New". The offer says 1 line. After saving there are two aliases with the words CAFE MAPLE, and the line shows "Old". "New" never shows.
   Why it matters: it is the exact "never shows" case the doc comment on offerName says it prevents. It also moves the "West" alias away from its own lines without saying so.
   Smallest fix: look up the same-words alias first, and only then use `o.id`. When the two differ, either return null with a "these words already name X" message, or change that other alias and leave the line's old one alone. With fix 1 the tie at least becomes stable.
   Test: offerName with an id whose new words equal another alias's words.

3. Undo of a rename that matched an existing alias by its words deletes that alias (blocking)
   File: web/app/ui/Ledger.tsx, in NameLine the `made({ kind: "named", ..., was: current.alias ?? null })` call. offerName can pick an existing alias by its words (merchants.ts:34), but `was` only knows the alias that names this line.
   Scenario (probe): alias "CAFE ZED"->Zed exists; no alias names the open line (or it was a dictionary line). Type the words "cafe zed" and the name "Zed2", then save. The existing alias is renamed. Undo calls `removeName(alias.id)`. 0 aliases are left, so the person's older alias is gone.
   Why it matters: undo destroys data and does not restore it. The ledger shows "the name is back" while it is deleted.
   Smallest fix: have offerName return `was` (the alias it replaced, or null) and use that in the undo record instead of `current.alias`. Test the undo through a function that can run on Node. The undo decision is inline in the Ledger.tsx onClick, so move it into merchants.ts (for example `undoName(store, {alias, was})`) and unit test it. Today none of the rename-undo or removal-undo paths is tested at all. check-app only undoes a brand-new name.

4. Focus is lost and the count is not announced (non-blocking, should fix)
   File: Ledger.tsx, NameLine. "See how many lines" is replaced by the panel (the ternary), so the focused button is unmounted and focus falls to the page. The count line `<p>` has no role=status or live region, so a screen reader hears nothing after the click. The same happens after Save.
   Both inputs get aria-invalid, but the error Note (role=alert, fine) is not tied to them with aria-describedby.
   Fix: render the count as `<Note tone="plain">` (role=status) and move focus to the Save button when the offer appears (ref + focus in an effect). Add `aria-describedby` to the invalid fields. Labels (for/id), button types and visible button text are fine. The 44px target is not checked here, only that the buttons use btn-small, which should be confirmed against DESIGN.md.

5. Search does the alias lookup on every line on every key (non-blocking)
   File: src/app/transactions.ts:58. Ledger.tsx:~108 calls `listed` on every render without a memo. `aliasFor` re-folds every alias phrase for every line, and re-folds the line's wording that `holds` folds again.
   Measured (aliasFor only, 5000 lines, 100 aliases): about 135-150 ms per key press; about 30 ms at 20 aliases. On a phone it is several times worse.
   Fix: fold the alias phrases once per call (or cache them with the book), and only look up the alias for lines that did not already match on their own wording. Two lines in `listed`.

6. The search does not match the shown name when it is the dictionary's, and `matchesSearch` ignores aliases (non-blocking)
   Files: transactions.ts:43 (`matchesSearch` calls `holds(txn, words)` with no name); Ledger.tsx:115 and 117.
   The row now shows the dictionary's name, but the search only adds the person's alias name. A row titled "Shoppers Drug Mart" is not found by typing that, if the wording is "SDM #123". Also the "possible duplicates" list and the just-entered line are filtered with `matchesSearch`, so searching by an alias name hides duplicates and the entered line that the main list shows.
   Fix: make `matchesSearch` take the book and use the same name (alias, else dictionary name via `classify(...).merchant`) as `listed`.

7. Odd names from another device or version (non-blocking)
   Files: classify.ts (`alias?.name ?? entry?.name`); Ledger.tsx row title.
   `isAlias` only needs text. A synced alias with name "" shadows the dictionary name (the `??` keeps ""), and then the row shows the bank wording while search and NameLine think an alias exists. A name of "   " is truthy, so the row title is blank. A long unbroken name has no overflow-wrap (only `.line-words` has it). `tidy` strips U+202A-202E but not the isolates U+2066-2069 or U+061C, so a name can reorder the text around it.
   Fix: in `classify` treat a blank name as absent (`alias?.name.trim() || entry?.name`); add `overflow-wrap: anywhere` to the name span; add U+2066-2069 and U+061C to tidy's set only if you accept touching shared code.

8. Offer can be stale at save (non-blocking)
   `saveName` uses the alias snapshot taken at the click. If a sync adds an alias with the same words between click and save, a duplicate results (see 1). The "N lines are called" message repeats the count from the click. Low risk; recompute with offerName inside the save click if cheap.

Areas where I found nothing
- Markup and injection: the name is shown as a Preact text child, `t()` fills placeholders with a function replacer (so `$&` in a name is safe), and nothing sets innerHTML. No problem found.
- Record validation on read: the `isAlias` check and `store.change` keep category and unknown fields, so renaming keeps the category. No problem found.
- Undo of a plain new name (removal by id) and undo of a removal with the same id (the store accepts the id again after remove) work as the tests show; the only issue is the order effect in finding 1.
- Search with an empty box skips the alias lookup; accents, case and CJK match as expected.

Rules with no test that would fail without them
- Ties and order (1), same words through `o.id` (2), undo of a rename and of a matched alias (3), search by the dictionary name (6), blank names (7). The `words.length ?` guard in `listed` and the closed-account exclusion of the count at the start of the search are only covered by the "2 lines" case in the unit test, not by a failing case.
