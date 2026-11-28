# C16: the transactions screen (流水), and the two things C15 found

**When:** now. The pull request from `claude/moneylens-ledger` is merged only when this is in (SEC-9: the
screen changes what the vault holds and sends it).
**Who:** two reviewers, each on its own: Codex (GPT) and Antigravity (Gemini). The author is Claude Opus 5.5;
each of you is another model (Steve's word of 28 November 2026). Do not read each other's review before
writing your own.
**Where:** Steve's computer, in `C:\Users\OWNER\Documents\Codex\2026-11-25\new-chat\Changle-moneylens-c4-isolated`
(a clone of `jiangchangle0724-del/Changle`). Each reviewer works in a worktree of its own inside it, at the
commit you are given: `git fetch origin`, then `git worktree add review-c16-<you> <commit>` (`<you>`: `codex`
or `gemini`), then `npm ci` in `review-c16-<you>/tools/moneylens` (Node 22).
**Files:** in your worktree only: a new review, `docs/moneylens/reviews/ledger-<you>.md`, and tests of your own
in a new file, `tools/moneylens/tests/review-ledger-<you>.test.ts`. Nothing else. Do not commit, push, open a
pull request, or change anything on GitHub or Cloudflare. The author reads your files from that folder.
**Commands:** in `tools/moneylens`: `npx tsc --noEmit`, `npx tsc --noEmit -p src/server/tsconfig.json`,
`npm test`, and your test file alone. The author's browser and platform checks pass at this commit (19
platform tests; the browser check, 45 screens; the page checks); you need not run them.
**Rules:** no real financial data anywhere (SEC-12): every statement, number and name in your tests is invented,
as the existing tests' are (`tests/samples.ts`). No keys, secrets or tokens. Plain English.

## What changed

`git diff 5afc90e6 <commit> -- tools/moneylens docs/moneylens` (`5afc90e6` is main before this). Assessment
0.26, new section 1.13, says what the screen does and why.

- `src/app/transactions.ts` (new): the lines listed newest first and searched; a category chosen for one (CLS-1)
  and given back to the rules; a note; a rule offered from a line, shown first for what it would change
  (CLS-2), made, and taken back (UX-6). `src/app/ledger.ts`: rules read newest first. `src/core/classify.ts`:
  a rule's `made`.
- `web/app/ui/Ledger.tsx` (new), `App.tsx`, `i18n.ts`, `styles.css`: the screen, laid over the open vault; an
  account in the open vault's list opens its lines.
- C15's findings: `src/web/readerload.ts` (readings take turns, each with its own clock and fate),
  `web/app/ui/Import.tsx` ("another account" not offered while a file is read), `src/app/saving.ts` (with
  nothing left to send, "sent").

## Look hard at

1. What a change does to the vault: can choosing, giving back, a note, making or taking back a rule change or
   remove anything it should not (another line, another account, a record that is not a rule)? Is every change
   whole or not at all, and sent?
2. The rule shown first: is what it says it would change exactly what changes once it is made, and exactly
   what goes back when it is taken back? The person's own choice must always win.
3. What a file's words can do here: markup, links, styles, a search or a rule's words made to be slow.
4. What leaves the device, or is kept in the clear: a search, a note, a rule's words.
5. The screen over the open vault: the idle lock, a lock on the server, a vault gone, two tabs, "back".
6. C15's two fixes, and whether the tests can fail.

## What to hand back

`docs/moneylens/reviews/ledger-<you>.md`: a verdict for the code at the commit you were given (APPROVE, or
CHANGES with numbered findings and which block the merge), what you ran and could not, and anything for the
next slices (split lines, lines entered by hand, removing exact duplicates).
