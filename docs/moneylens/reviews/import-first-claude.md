# C22: import starts with the file (review by Claude)

**Author:** Codex (GPT), from card C22. **Reviewer:** Claude Opus 5.5, a model other than the author's.

## Verdict

**APPROVE.** Nothing blocks the merge.

## What was checked

- `src/app/whose.ts`: an open account is matched by institution and last four (both from the file), or, for a CSV file
  with no number, by the one account that keeps the same columns and delimiter; two matches are none; a closed account
  is never matched. A new account takes its kind from the file when it says (OFX, a card's PDF) or from the CSV's
  lines (card-number columns, payment words, purchases far outnumbering money in; pay words override), its currency
  from the file or CAD, and a name made of what the file gives that no account already has.
- `src/app/importing.ts`, `web/app/ui/Import.tsx`: the page opens on the file; the questions left are about the data
  (date order, sign), never the account; the preview says where the lines go and why, with one button to change it;
  changing the kind reads the file again; saving makes the new account and its lines whole or not at all, as `save`
  did with `Choice`. The four reader call sites, the reader's isolation and lazy loading are as they were.
- Run here: `npm test` (784: 783 pass, 1 old `todo`), `npm run test:app` (50 pictures; every import path rewritten
  file first: a repeated import, unclear columns, a PDF, an OFX with several accounts, offline, a full store, the
  demo), Codex's nine tests of the matching.

## Findings (none blocking)

1. A new account's default name is made in the page's language and kept in it (an account named in Chinese stays so
   if the page is switched to English). The person can rename it in the preview.
2. A headerless CSV is never matched by layout (it has no column names to match); its lines go to a new account the
   person can change in the preview.
