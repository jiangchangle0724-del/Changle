# Review: savings goals (card C28)

Card: `docs/codex-tasks/moneylens/C28-goals.md`. WorkBuddy (on the same model as Claude, in its own app on Steve's
computer) wrote it on 29 November 2026, on the branch `workbuddy/moneylens-goals`, from the card alone: Steve had
asked for the work to be shared among the other AIs. Claude reviewed it. WorkBuddy runs the same model as the
reviewer, so this is a second instance, not a second model; nothing in this card touches sign-in, sessions,
encryption, sync or permissions (SEC-9 does not ask for a second model here).

## What it is

A goal is a record of the book's group: a name, a target, an account that is open and not a credit card (the goal's
currency is that account's), a day or none, and the time it was made; checked again each time it is read. Its
progress is the account's balance at the end of its latest statement that states one, the day of that statement,
what is left, and, with a day still to come, the months to it (a part month as one; from the last day of a month,
to the last day of later ones) and about how much a month. The goals screen edits each under its row, as budgets
do; the dashboard shows each goal's bar and words; the settings export and the demo have them.

## What Claude found, and changed

1. A goal's day passed only after the statement's end or before today; the first had no test (a day on or before a
   statement that ends after today). Tested now.
2. A goal's name was only trimmed: it is now tidied as a merchant's name is (spaces run together, control and
   direction marks out), with a test. A name with nothing left is not a goal.
3. The rest is as the card asked, and well done: the lessons of the budgets' review were read and followed (times
   in one form with a ceiling, a new goal after a newer one from a clock ahead, a goal whose time is bad given one
   when changed, the focus on a wrong field and back on the row, a removal already done elsewhere counted as done).

Left as the card says: "about how much a month" counts the months from the statement's end, not from today; the
words say which statement ("截至 10 月 31 日的账单"), so an old one shows as old.

## Tests and checks

- `tests/goals.test.ts` (14): which records count (each rule), the order, add, change and remove, the clock of
  another device, wrong input writes nothing, the accounts that can hold a goal, the balance from the latest
  statement with one, months and per month (part months, month ends, February), passed days, currencies, the export,
  the demo, the tidied name.
- Each rule taken out in a scratch copy: 27 tried, 27 caught.
- `npm test`: 900, 899 pass, 1 old todo. `test:server`, `test:page`: ok. `test:app`: ok, 61 pictures (new: `goals`,
  `goal-edit`, `home-goals`; the demo's with its goal), all looked at, axe on each.

Verdict: APPROVE, with the two changes above.
