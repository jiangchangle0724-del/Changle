# C22: import starts with the file: the account found or made from it, no questions up front

**Who:** Codex (GPT) writes this slice. Claude (another model) reviews it and runs the browser checks (SEC-9 does not
apply: no sign-in, session, crypto, sync or permission code changes; keep it that way).
**Where:** the folder `work-c22` beside the instruction file you were given: a plain copy of the card's branch (no
git; do not run git). Its packages are in `work-c22/tools/moneylens/node_modules`; install nothing, use no network.
**Why:** Steve (the owner): "when I import, don't ask me whether it is a credit card or an account: I give you the
file and you should know." Today the page asks first which account (or a new one, with its name, kind and currency),
then reads the file.
**Read first:** `work-c22/AGENTS.md`, IMP-1 to IMP-6 and ACC-1 to ACC-3 in `work-c22/docs/moneylens.md`,
`tools/moneylens/README.md` (the CSV reader's four rules), assessment sections 1.12 and 1.13, and the code:
`web/app/ui/Import.tsx` (its `Step`s), `src/app/importing.ts` (`readFile`, `readPages`, `reread`, `Hints`),
`src/app/answers.ts` (`questionsOf`, `flipped`, `layoutOf`), `src/app/ledger.ts` (`preview`, `save`, `Choice`, an
account's kept `layout`), `src/core/model.ts` (`ParsedStatement.institution`, `.account.kind/.currency/.last4`),
`src/core/anycsv.ts`, `src/core/ofx.ts`, `src/core/pdfstatement.ts` (what each can tell of the account), and the
import parts of `scripts/check-app.ts`.
**Change only:** `web/app/ui/Import.tsx`; a new `src/app/whose.ts`; `src/app/importing.ts` and `src/app/answers.ts`
only if the reading needs a kind it did not need before; `web/app/i18n.ts`; `web/app/styles.css`;
`scripts/check-app.ts` (the import steps, rewritten for the new order); new `tests/whose.test.ts`; and a new
`work-c22/CHANGES.md`. Nothing in `src/server`, `src/vault`, `src/web`, `src/core`, or `tests/golden.ts`.
**Run** in `work-c22/tools/moneylens`: `npx tsc --noEmit`, `npx tsc --noEmit -p src/server/tsconfig.json`,
`npx tsx --test tests/*.test.ts` (all must pass). The reviewer runs the browser check.
**Data:** invented only (SEC-12).

## 1. Whose file it is (`src/app/whose.ts`)

```ts
export type Whose =
  | { to: "existing"; account: Account; because: "number" | "layout" }
  | { to: "new"; account: Omit<Account, "id">; because: "file" | "guess" };
/** The account a statement belongs to: one already in the vault, or the one to make. */
export function whose(store: Store, statement: ParsedStatement, layout?: CsvLayout): Whose;
/** A kind for a CSV file that does not say: "credit" when its lines look like a card's, else "chequing". */
export function kindOfCsv(statement: ParsedStatement, table?: Table): AccountKind;
```

- An existing, open account matches when the file gives the institution and last four digits and they match one
  account's (`because: "number"`), or, for a CSV file with no number, when exactly one account keeps the same layout
  (the same column names and delimiter: `because: "layout"`). Two or more that match: no match.
- Otherwise a new account: its kind from the file when it says (OFX's account type, a card statement's PDF), else
  `kindOfCsv` (a card's lines: payments to the card with words like PAYMENT, THANK YOU, PAIEMENT; purchases far
  outnumbering money in; a card-number column); its currency from the file, else CAD; its institution and last four
  from the file; its name made of them: 「RBC 信用卡 ·1234」 / "RBC credit card ·1234", or 「信用卡」 / "Credit card" and a
  number when there is nothing to go on (never the same name as an account already there).

## 2. The page (`web/app/ui/Import.tsx`)

- It opens on picking a file (the sample statement in the demo too). Reading needs a kind for a CSV file's signs:
  read as `kindOfCsv` says, and when the result is still unclear, the existing questions (date order, sign) are asked
  as today, about the data, never about the account.
- The preview says where it goes, at the top: 「存进：Maple 信用卡（按卡号认出来的）」, 「存进：新账户「RBC 信用卡 ·1234」」,
  with one quiet button to change it: pick another account, or the new account's name and kind (and currency). Saving
  makes the new account in the same go (whole or not at all, as `save` does now with `Choice`).
- The questions the old first step asked (which account, name, kind, currency) are asked nowhere else. Everything a
  person reads in Chinese and English; no horizontal scrolling at 390px; tokens only.

## Tests

- `tests/whose.test.ts` (new): a match by number; by layout; none when two match; a closed account never matched; a new
  account's kind from OFX, from a card PDF, from a card-like CSV, a chequing-like CSV; its name with and without an
  institution and number, and never a name already taken; currency from the file and the default.
- Every rule must have a test that fails without it.
- `scripts/check-app.ts`: rewrite the import steps for the new order (file first, the account shown in the preview,
  changed once). Keep every check of what is saved, counted and sent.

## Hand back

`work-c22/CHANGES.md`: the files you changed, the choices you made that this card left open, the commands you ran and
what they said, and anything you could not do. Then reply with one line.
