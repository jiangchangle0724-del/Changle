# C36: a tidy name for lines no merchant name was found for

Written by Claude Code for Codex, 2026-12-03. One branch, one PR: `codex/moneylens-c36-tidy-names`.
Read `docs/codex-tasks/moneylens/README.md` and `AGENTS.md` first. Display only: nothing that is kept, matched,
exported or synced changes.

## Why

A line whose wording matches no merchant (neither the person's names nor the site's dictionary) is shown by the bank's
wording as it came: `A&W #55 BURNABY`, `STREAMFLIX.COM`, `SQ *BEAN AROUND THE WORLD VANCOUVER BC`. Finance apps show
`A&W`, `Streamflix.com`, `Bean Around the World`, with the bank's wording on the line below. It is the biggest thing
between the ledger and a professional one.

## What

1. A new pure module `src/core/tidyname.ts`: `tidyName(wording: string): string`, applied in this order:
   - Payment-processor prefixes at the start go: `SQ *`, `SQ*`, `TST* `, `TST *`, `PAYPAL *`, `PP*`, `IC* `, `SP * `,
     `DD *`, `DD/`, `CKO*`, `ZTL*`, `IN *`, `FS *` (the asterisk with or without spaces around it, any case).
   - Store and terminal numbers go: `#` followed by digits (`#55`, `# 1234`), `STORE 0123` / `NO. 12` / `NO 12`, and
     any word of 4 or more characters that holds both digits and letters, or digits only (`F1234`, `000123`, `12345`).
   - At the end only, place words go, as long as at least one word is left before them: a Canadian province or
     territory code (`BC AB SK MB ON QC NB NS PE NL YT NT NU`), `CA`, `CAN`, `CANADA`, and these places, as whole
     words in any case: Vancouver, North Vancouver, West Vancouver, Burnaby, Richmond, Surrey, Coquitlam, Port Coquitlam,
     Port Moody, New Westminster, Delta, Langley, Abbotsford, Maple Ridge, Pitt Meadows, White Rock, Chilliwack, Mission,
     Squamish, Whistler, Victoria, Nanaimo, Kelowna, Kamloops, Toronto, Calgary, Edmonton, Montreal, Ottawa. Repeat
     until none is at the end (`BURNABY BC` both go).
   - Case: when the wording has no lowercase letters, each word becomes Title Case (`TIM HORTONS` → `Tim Hortons`,
     `O'BRIEN'S` → `O'Brien's`, `MCDONALD'S` → `McDonald's`: `MC` + a letter gives `Mc` + capital; parts joined by `-`
     are each cased: `E-TRANSFER` → `E-Transfer`), except words kept
     as they are: any word with `&` or `.` in it (`A&W`, `H&M`, `STREAMFLIX.COM` → `Streamflix.com`: only its first
     letter stays capital), and these: `BC`, `CA`, `US`, `USA`, `TD`, `RBC`, `BMO`, `CIBC`, `HSBC`, `IGA`, `KFC`,
     `ATM`, `PC`, `TV`, `UBC`, `SFU`, `BCAA`, `ICBC`, `CRA`, `GST`, `HST`, `PST`, `YVR`, `IKEA`. Small words inside a name (`OF`,
     `THE`, `AND`, `DE`, `LA`) are lowercase when not first. Wording that has lowercase letters keeps its case.
   - Spaces collapse to one; `-`, `*`, `,`, `/`, `.` and spaces at either end go.
   - If what is left has fewer than 2 letters or digits, the wording is returned as it came (after `tidy`). Never longer
     than the wording.
2. Use it wherever a line is shown by its wording because no merchant name was found, as the title of that line, with
   the wording itself on the line below, the way a named line already shows it:
   `web/app/ui/Ledger.tsx` (around `classified.merchant !== undefined ? shownName(...) : txn.description`, and the
   `line-words` line under it), `web/app/ui/Sort.tsx` (`const name = ...`, and the `sort-words` line), and any other
   place you find the same pattern (search for `txn.description` and `.description}` under `web/app/ui/`). Only the
   shown title changes: search, rules, the words a rule is made of, the import preview, exports (CSV) and everything
   kept or sent stay the bank's wording.
3. Nothing else changes. No new dependency.

## Only these files

`src/core/tidyname.ts`, a new `tests/tidyname.test.ts`, the UI files where the title is shown (list them in the PR),
`scripts/check-app.ts` only if a waited-for text is now the tidy name (say which), this card and its row in the README.

## Tests (`tests/tidyname.test.ts`)

At least these, made up: `A&W #55 BURNABY` → `A&W`; `SQ *BEAN AROUND THE WORLD VANCOUVER BC` → `Bean Around the World`;
`STREAMFLIX.COM` → `Streamflix.com`; `TIM HORTONS #1234` → `Tim Hortons`; `MCDONALD'S #40123 RICHMOND BC` →
`McDonald's`; `PAYPAL *SPOTIFY` → `Spotify`; `TST* THE DOG HOUSE NORTH VANCOUVER` → `The Dog House`; `IKEA COQUITLAM` →
`IKEA`; `BC HYDRO` → `BC Hydro`; `CHEQUE` → `Cheque`; `E-TRANSFER 000123456` → `E-Transfer`; `Uber Trip` → `Uber Trip`
(has lowercase: kept); `VANCOUVER` → `Vancouver` (the place is all there is, so it stays, and is cased); `#1234` →
`#1234` (nothing left: as it came); `PAYROLL DEP 98765X` → `Payroll Dep`; a 200-character wording never comes back longer.
And one test in the ledger or sort tests (or `check-app.ts`) showing a line without a merchant name titled by its tidy
name with its wording below.

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`, `npm run test:server`, and
`SHOTS=<a folder> npm run test:app`. Paste the outputs in the PR, and name the pictures where titles changed.
No real financial data anywhere. Don't merge, don't push to `main`, don't deploy.
