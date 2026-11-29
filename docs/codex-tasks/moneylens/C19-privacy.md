# C19: export (BAK-2) and the Privacy and Data page (PRIV-6)

**Who:** Codex (GPT) writes this slice. Claude (another model) reviews it and runs the browser checks (SEC-9).
**Where:** the folder `work-c19` beside the instruction file you were given: a plain copy of the card's branch (no
git; do not run git). Its packages are in `work-c19/tools/moneylens/node_modules`; install nothing, use no network.
**Read first:** `work-c19/AGENTS.md` (design rules: `var(--…)` tokens only, night colours, tap targets 44px, 48 where
several sit close; every word a person reads in Chinese and English), `work-c19/docs/DESIGN.md`,
`work-c19/tools/moneylens/README.md`, the requirements BAK-2, BAK-3, PRIV-6, PRIV-8, VAULT-1 and ARCH-10 in
`work-c19/docs/moneylens.md`, assessment sections 1.12 to 1.14 (`work-c19/docs/moneylens/security-assessment.md`), and
the code you build on: `src/app/ledger.ts`, `src/app/transactions.ts` (`removal`, `putBack`, `clearedPairs`),
`src/core/model.ts` (`Txn`, `Account`, `ImportRecord`), `src/core/classify.ts`, `src/core/money.ts`
(`toDecimalString`), `web/app/ui/Overview.tsx` (how a screen opens the vault), `web/app/ui/App.tsx` (`LAID`, `lay`,
the home screen), `web/app/ui/common.tsx`, `web/app/i18n.ts`, and `tests/transactions.test.ts`.
**Change only:** a new `src/app/export.ts`; `src/app/transactions.ts` (part 3 only); a new `web/app/ui/Privacy.tsx`;
`web/app/ui/App.tsx` (only: the button on the home screen, the `privacy` entry in `LAID`, opening and closing the
screen, as for `overview`); `web/app/ui/common.tsx` (only to add shared helpers); `web/app/i18n.ts`;
`web/app/styles.css`; `scripts/check-app.ts` (new steps only); new `tests/export.test.ts` and
`tests/remove-import.test.ts`; `tests/third-import.test.ts` (only the list of screens laid over another, adding
`privacy`); and a new `work-c19/CHANGES.md`. Nothing in `src/server`, `src/vault`, `src/web`, `src/core`, the readers
or `tests/golden.ts`.
**Run** in `work-c19/tools/moneylens`: `npx tsc --noEmit`, `npx tsc --noEmit -p src/server/tsconfig.json`,
`npx tsx --test tests/*.test.ts` (all must pass). Not `npm run test:server`, `test:app` or `test:page`: they need a
runtime that is not here. The reviewer runs the browser check, so write its steps carefully.
**Data:** invented only (SEC-12): no real accounts, statements, names, keys or tokens.

## 1. The files (`src/app/export.ts`)

Nothing here touches the page or the network: the files are made in the browser and leave only as a download.

```ts
export type Lang = "zh" | "en";
/** Every transaction in the vault, closed accounts' too, as a CSV file's text. */
export function transactionsCsv(store: Store, lang: Lang): string;
/** The person's categories, rules, merchant names and accounts as a JSON file's text. */
export function settingsJson(store: Store, today: Day): string;
/** "moneylens-transactions-2026-11-28.csv", "moneylens-settings-2026-11-28.json". */
export function exportName(kind: "transactions" | "settings", today: Day): string;
```

- CSV: UTF-8 with a byte order mark (so spreadsheets read Chinese), lines ending CRLF, RFC 4180 quoting (a field
  holding a comma, a quote, CR or LF is quoted, quotes doubled). One header row in `lang`, then one row per line,
  oldest first (then by account name, then id). Columns: date; account (its name); description; memo; amount
  (`toDecimalString` in the account's currency, minus for money out, no thousands separators); currency; category
  (its name in `lang`, empty when none); where the category came from (the person, a rule, a merchant name, the
  dictionary, a pair, a suggestion, none: words in `lang`); note; split ("2/3" on each part's row, empty otherwise);
  between own accounts (a word for yes when paired, empty otherwise); source (imported or entered by hand); reference
  (`ref`). A split line is one row per part, each with the part's amount, category and note; the parts add up to the
  line.
- Formula guard: a text field whose first character is `=`, `+`, `-`, `@`, a tab or CR gets a leading `'`, so a
  spreadsheet never runs a description as a formula. Amounts are numbers written by MoneyLens and are not guarded.
- JSON: `{ "format": "moneylens-settings", "version": 1, "exported": today, "categories", "rules", "aliases",
  "accounts" }`, each as `bookOf(store)` and `accounts(store)` give them; two-space indents; ends with a newline. No
  transactions, imports or notes.

## 2. The screen (`web/app/ui/Privacy.tsx`)

- Opened from the open vault's home screen by a button "隐私和数据 · Privacy and data" (the label as two keys, Chinese
  and English, like 流水 and 看板), placed where it fits at 390px without crowding; closed by the phone's back button,
  as the overview is. It opens the vault as the overview does.
- In this order:
  - **What is stored here**: how many accounts, transactions (and how many of them entered by hand), imports, rules
    and merchant names; then, word for word:
    - zh: 「这些都在你的设备上加密以后才送到服务器，钥匙只在你的设备上。服务器上有的是读不了的密文、加密后的钥匙，以及登录和打开保险库的时间和设备（在「设备和记录」里能看到），没有交易的内容。」
    - en: "All of this is encrypted on your device before it goes to the server, and the key stays on your devices.
      The server holds ciphertext it cannot read, encrypted keys, and when and on which device you signed in and
      opened the vault (see Devices and records), but nothing of your transactions."
  - **Export**: two buttons, the transactions (CSV) and the categories and rules (JSON), each making its file in the
    page and handing it over as a download (a `Blob`, an object URL, a temporary `<a download>`; the URL revoked
    afterwards). Then, word for word:
    - zh: 「文件只在这台设备上做出来，不经过服务器。导出的文件没有加密，请放在安全的地方。」
    - en: "The files are made on this device and never pass through the server. They are not encrypted: keep them
      somewhere safe."
  - **Correcting records**: one line: categories, notes and lines entered by hand are corrected in 流水.
  - **Imports**: each import (account name, the statement's dates `from` to `to` when known, else the day it was
    saved, and how many lines), newest first, each with a button to delete its lines. The first press asks, in place,
    to confirm how many lines will go (a danger button to confirm, a quiet one to keep them); the confirmation deletes
    them (part 3) and offers undo while the page is open.
  - **AI**: word for word: zh 「AI：关。心里有数现在不会把你的任何数据发给 AI。」 en "AI: off. MoneyLens does not
    send any of your data to an AI."
  - **Deleting everything**: a button to the existing erase screen (清空保险库, as the home screen's link does), and,
    word for word:
    - zh: 「清空以后，服务器的恢复记录里可能还留着锁着的副本，最多 30 天。删掉 changle.ca 账号现在还不会自动清空这里：要都删掉，先在这里清空，再去删账号。」
    - en: "After erasing, the server's recovery history may keep a locked copy for up to 30 days. Deleting your
      changle.ca account does not erase this vault yet: to delete everything, erase here first, then delete the
      account."
- Every word in Chinese and English (`i18n.ts`, keys starting `privacy`). Statement words written as text, never as
  HTML. No horizontal scrolling at 390px. Tokens only, night colours. Nothing moves with reduced motion.

## 3. Deleting one import (`src/app/transactions.ts`)

```ts
/** Takes away every line of one import and its record, whole or not at all. */
export function removeImport(store: Store, importId: string): { ok: true; removed: Txn[]; record: ImportRecord } | { ok: false; why: "unknown" | "invalid" | "full" };
/** Puts them back as they were, whole or not at all. */
export function putImportBack(store: Store, removed: readonly Txn[], record: ImportRecord): Changed;
```

- `unknown`: no such import. Lines another import holds, and lines entered by hand, are never touched.
- Lines paired with a removed line are unpaired in the same go, and paired again by `putImportBack` when nothing has
  paired them since (as `removal` and `putBack` do; reuse them where you can).
- `full` only when the vault refused for lack of room; `invalid` for every other refusal.

## Tests

- `tests/export.test.ts` (new): headers in both languages; quoting (comma, quote, CR, LF); the byte order mark and
  CRLF; the formula guard on every text column and never on amounts; a currency with no decimals (`JPY`) and one
  with two; split parts as rows adding up to the line; a paired line; a line entered by hand; a closed account's lines
  included; the order; categories named in each language and an unknown one; JSON parses back to what the vault
  holds and holds no transactions, imports or notes; `exportName`.
- `tests/remove-import.test.ts` (new): removes exactly one import's lines and its record; other imports and lines
  entered by hand untouched; pairs cleared and put back; unknown; whole or not at all (a store that refuses part-way,
  as `tests/review-ledger-codex.test.ts` does); `putImportBack` restores the vault as it was.
- Every rule must have a test that fails without it.
- `scripts/check-app.ts`: after the overview steps and before the vault is locked: open 隐私和数据; read the counts;
  export the transactions and read the downloaded file (`page.waitForEvent("download")`, its path, then the text):
  the header, and one line the earlier steps saved; export the settings and parse the JSON; delete one import (ask,
  confirm), see the counts drop, undo, see them back; take a picture `privacy`; go back. Work the figures out from
  what the earlier steps saved.

## Hand back

`work-c19/CHANGES.md`: the files you changed, the choices you made that this card left open, the commands you ran and
what they said, and anything you could not do. Then reply with one line.
