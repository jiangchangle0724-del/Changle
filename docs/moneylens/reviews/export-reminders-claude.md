# Review: reminders to keep an export (card C26, VAULT-5)

Card: `docs/codex-tasks/moneylens/C26-export-reminders.md`. Antigravity wrote it on 29 November 2026 (its Gemini
quota was used up, so it ran on Claude Sonnet 5.5 inside Antigravity), on the branch
`antigravity/moneylens-export-reminders`, from the card alone; it waited for Steve's leave to make its own folder
and clone (Steve gave Claude that leave at 09:30). Claude (Opus 5.5, a second model) reviewed it.

## What it is

Each export (the transactions CSV, the settings JSON) adds a record of kind `export` to the book's group (what,
when), so an export on one device counts on all. `lastExport` takes the newest that fits (one of the two kinds, a
time in the app's form); `reminderOf` says nothing after a recent one, "none" before any, and the days after 30. The
dashboard, with lines in the vault and not in the demo, shows one quiet line under the month's panel and a button to
the Privacy page; the erase screen offers the two export buttons before the word that erases (erasing does not wait
for them). The two buttons are one component on both pages, and the export and its record one function.

## What Claude found, and changed

1. A record whose time is not a time could be the last export if it was the first read: the check that leaves it
   out had no test. Tested now.
2. An export dated after now (a clock set back) counts as made today; the test used five days ahead, which a
   reversed sign would also pass. It now also tries 45 days ahead.
3. Rebased on main after budgets, names and goals: the browser step that measures the JSON button uses its words
   since goals ("导出分类、规则、预算和目标（JSON）").

Every word is in zh and en; the line describes what happens when both ways in are lost and says where to keep a
copy; it does not scold. Records grow by one per export, which is small.

## Tests and checks

- `tests/exports.test.ts` (9): a record per export; none before any; the newest, whichever its kind, the smaller
  id at the same time; records that do not fit left out (and one with a bad time never the last); the 30 days' edge;
  a clock set back, near and far; an old export until a new one.
- Each rule taken out in a scratch copy: 8 tried, 8 caught.
- `npm test`: all pass (1 old todo). `test:app`: ok, 63 pictures (new: `home-export-reminder`, `erase-export`), all
  looked at, axe on each.

Verdict: APPROVE, with the changes above.
