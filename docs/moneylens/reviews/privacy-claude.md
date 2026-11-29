# C19: export, and the Privacy and Data page (review by Claude)

**Author:** Codex (GPT), from card C19, in a plain copy of the branch on Steve's computer (`work-c19/CHANGES.md`, not
kept).
**Reviewer:** Claude Opus 5.5, a model other than the author's (SEC-9).

## Verdict

**APPROVE**, with the reviewer's changes below made before the merge.

## What was checked

- `src/app/export.ts`: the transactions file is made from the vault alone, every line of every account (closed ones
  too), oldest first, a split line one row per part; UTF-8 with a byte order mark, CRLF, RFC 4180 quoting; a text
  field starting with `=`, `+`, `-`, `@`, a tab or CR gets a leading `'` before quoting, so no spreadsheet runs a
  statement's words as a formula; amounts are written by MoneyLens (`toDecimalString`) and left as numbers. The
  settings file holds the categories, rules, merchant names and accounts, and nothing of the transactions, imports
  or notes.
- `web/app/ui/common.tsx` `downloadText`: the file goes from a `Blob` to a temporary link and a download; nothing is
  sent anywhere (the browser check counts the pushes: none from viewing or exporting).
- `src/app/transactions.ts` `removeImport`, `putImportBack`: exactly one import's lines and its record, whole or not at
  all; lines of other imports and lines entered by hand untouched; a line paired with a removed one unpaired in the
  same go and paired again on undo, unless it has been paired with another line since.
- `web/app/ui/Privacy.tsx`: the counts; the words about what the server holds, about the exported files, about AI and
  about erasing, as the card gave them. They say only what is so today: the server holds ciphertext, encrypted keys
  and the sign-in and unlock records (SEC-17, `src/server/account.ts`); nothing is sent to an AI (there is no AI call
  in the code); the recovery history may keep a locked copy for up to 30 days (the erase screen says the same,
  assessment 1.12); and deleting the changle.ca account does not erase the vault yet (ARCH-10 waits for the accounts
  service: `accounts-requests.md` item 4).
- Each rule taken out in turn, in a copy: Codex's 23 and the reviewer's 12 all fail a test.
- Run here: `npm test` (769: 768 pass, 1 old `todo`), `npm run test:server` (19), `npm run test:page`, and
  `npm run test:app` (48 screens: the counts, both files downloaded and read back, an import deleted and put back,
  both languages, axe and the 390px check, the erase screen reached and left without erasing).

## Changed by the reviewer

1. The file's words for where a category came from, and for a line entered by hand, are now the transactions screen's
   own (你分的, 按你的规则, 手记 …), so the file reads like the screen.
2. The download's temporary address is let go of a minute after the click, not at once: Safari on a phone can still
   be reading the file.
3. An import with no statement dates showed the day it was saved in UTC (an evening import in Vancouver showed the
   next day); it now shows the local day and time, as the home screen does.
4. Plainer Chinese on the page (删掉, 先不删, 撤销, 什么都没改 …).

## Findings (none blocking)

1. SEC-17 lists exports among the events the security log keeps. The server has no such event yet: an export is not
   recorded. That needs a server change (a new event kind and the call that records it) and its own review.
2. VAULT-5 asks the app to prompt for an export; the page offers it, but nothing prompts yet (at the vault's set-up,
   or before erasing).
