# C21: common merchants filed by themselves (review by Claude)

**Author:** Codex (GPT), from card C21. **Reviewer:** Claude Opus 5.5, a model other than the author's.

## Verdict

**APPROVE**, with the reviewer's changes below.

## What was checked

- `src/app/dictionary.ts`: 590 static entries (brands and statement words, no people, no numbers), every category a
  built-in one and never a move; whole-word matching (the core's), every phrase at least four letters and digits, no
  two alike, a longer phrase winning where one holds another (Uber Eats over Uber, Amazon Prime over Amazon).
- `src/app/ledger.ts`: `bookOf` gives it; the precedence stays CLS-1's (the person's choice, their rules, their merchant
  names, then the dictionary). Nothing is looked up: the list is in the app.
- Run here: `npm test` (839: 838 pass, 1 old `todo`), `npm run test:app` (50 pictures). Taken out in turn: the
  dictionary from the book, a longer phrase: both fail a test.

## Changed by the reviewer

1. The file came with Windows line ends; now plain.
2. Six brands that are also people's names (ROGERS, SHAW, JOEY, ZARA, MICHAELS, THIERRY) matched alone, so an
   e-Transfer to or from a person by that name would have been filed as the brand. They need a word beside them now
   (ROGERS WIRELESS, SHAW CABLE, JOEY RESTAURANTS …), and six such e-Transfers are lines the test keeps unfiled.

## Findings (none blocking)

1. Some defaults are guesses a person may not share (Costco and Walmart as groceries, London Drugs as shopping); a
   correction or a rule changes them.
