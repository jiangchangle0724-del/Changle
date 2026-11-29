# C26: reminders to keep an export (VAULT-5)

**Who:** Antigravity (Gemini) writes. Claude reviews, and runs the browser checks.
**Where:** a clone of `https://github.com/jiangchangle0724-del/Changle.git` in its own new folder (not one another
task uses). Start from the branch `claude/moneylens-next` (it has this card); make the branch
`antigravity/moneylens-export-reminders`; commit; push that branch. No pull request, no merge, never `main`, no
deploy, no keys anywhere. If you cannot push, write `git diff origin/claude/moneylens-next` to
`C:\Users\OWNER\Documents\Codex\2026-11-25\new-chat\Changle-moneylens-c4-isolated\reviews-in\c26.patch`.
**Why:** `VAULT-5` in `docs/moneylens.md`: when the passphrase and the recovery code are both lost, nobody can open
the vault; the app prompts for an export. Today the only way to export is the Privacy and Data page, and nothing
reminds the person.
**Read first:** `AGENTS.md`, `docs/DESIGN.md`, `tools/moneylens/README.md`; `src/app/export.ts`;
`web/app/ui/Privacy.tsx` (the two export buttons), `web/app/ui/Erase.tsx`, `web/app/ui/Dashboard.tsx`,
`web/app/ui/App.tsx`; `src/app/budgets.ts` and `tests/budgets.test.ts` (how a record kind of the book is written,
read and checked: follow them).
**Change only:** new `src/app/exports.ts`; `web/app/ui/Privacy.tsx`, `Erase.tsx`, `Dashboard.tsx`, `App.tsx` (props
only), `Demo.tsx` (props only); `web/app/i18n.ts`; `web/app/styles.css`; new `tests/exports.test.ts`;
`scripts/check-app.ts` (new steps). Nothing in `src/server`, `src/vault`, `src/core`, sign-in, unlock or import.
**Run** in `tools/moneylens` (Node 22): `npm ci`, `npx playwright install chromium`, `npx tsc --noEmit`,
`npx tsx --test tests/*.test.ts`, `npm run test:app`. All pass.
**Data:** invented only.

## 1. A record of each export (`src/app/exports.ts`)

- Each export from the app (the transactions CSV, the settings JSON) adds a record of kind `export` in the book's
  group: `{ id, what: "transactions" | "settings", made }` (`made` an ISO time, as `budgets.ts` writes it). It
  syncs like the rest, so an export on one device counts on all.
- `lastExport(store)`: the newest that counts (`what` one of the two, `made` a time in that form), or nothing. Any
  other is left out, not trusted.

## 2. The dashboard

- With lines in the vault, and no export or the last one more than 30 days ago: one line under the month's panel,
  quiet, not a warning colour: none yet 「还没导出过。口令和恢复码都忘了，谁也打不开这个保险库；导出一份放在自己的地方。」
  / "You have not exported yet. If the passphrase and the recovery code are both lost, nobody can open this vault:
  keep an export somewhere of your own."; else 「上次导出是 45 天前。」 / "Last export: 45 days ago." Beside it a
  button 「导出」 / "Export" to the Privacy page.
- Not in the demo. Not when the vault has no lines.

## 3. The erase screen

- Before the person types the word that erases: 「清空之前，先导出一份？」 / "Export before you erase?" and the same two
  export buttons as the Privacy page (each records its export, as in part 1). Erasing does not wait for it.

## 4. Words and design

Every word in zh and en (`i18n.ts`). Tokens from the stylesheet only; buttons at least 44px (48 when several sit
close). The words describe; they do not scold.

## Tests

- `tests/exports.test.ts`: a record per export; `lastExport` takes the newest; records that do not fit are left
  out; the 30 days' edge (29, 30, 31 days).
- `scripts/check-app.ts`: the dashboard's line before any export, then gone after one; the erase screen's buttons;
  pictures `home-export-reminder` and `erase-export`; every existing picture still taken; axe on each.
- Every rule has a test that fails without it.

## Hand back

Push the branch. Reply with the commit hash, the commands you ran and what they said, and any choice you made that
this card left open.
