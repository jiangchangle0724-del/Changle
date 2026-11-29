# C25: a better first guess at the merchant

**Who:** DeepSeek (DeepSeek Harness) writes. Claude reviews, and runs the browser checks.
**Where:** a clone of `https://github.com/jiangchangle0724-del/Changle.git`. Start from the branch
`claude/moneylens-next` (it has this card); make the branch `deepseek/moneylens-merchant-guess`; commit; push that
branch. No pull request, no merge, never `main`, no deploy, no keys anywhere. If you cannot push, write
`git diff origin/claude/moneylens-next` to
`C:\Users\OWNER\Documents\Codex\2026-11-25\new-chat\Changle-moneylens-c4-isolated\reviews-in\c25.patch`.
**Why (Steve, 2026-11-29):** a line's merchant is guessed from the bank's wording by `guessMerchant` in
`tools/moneylens/src/core/classify.ts`. The guess is the phrase a person names a merchant by (aliases), what
recurring charges are grouped by (`src/core/recurring.ts`, through `src/app/overview.ts`), and what a rule is
offered for (`src/app/transactions.ts`). Today processors' marks, store numbers in other forms, card digits, dates
and the city often stay in it, so one shop gets several names and its charges are not seen as one.
**Read first:** `AGENTS.md`; `tools/moneylens/README.md`; in `src/core/classify.ts`: `fold`, `LEAD`, `REGION`,
`guessMerchant`; its cases in `tests/classify.test.ts` (the table ending near line 152); `src/core/recurring.ts`.
**Change only:** `tools/moneylens/src/core/classify.ts` (`guessMerchant` and what only it uses) and its tests
(`tests/classify.test.ts`, or a new `tests/merchant.test.ts`). Never `tests/golden.ts`.
**Run** in `tools/moneylens` (Node 22): `npm ci`, `npx tsc --noEmit`, `npx tsx --test tests/*.test.ts`. All pass.
**Data:** invented only. No real person's name, account or card number, in code, tests or commit messages.

## What the guess does

Same signature, pure, the same answer every time; at most three words, in the upper case `fold` gives, as now.

1. Drops a processor's or platform's mark before the merchant: `SQ *`, `SQ*`, `TST*`, `TST *`, `SP *`, `SP*`,
   `PP*`, `PAYPAL *`, `PAYPAL*`, `GOOGLE *`, `GOOGLE*`, `FS *`, `IC*`, `CKO*`, `PY *`, `ZTL*`, `SUMUP *`,
   `CLOVER *`, `MOMENT*`, `BAMBORA*`, and the like (the mark and its star, with or without spaces).
2. Names the big platforms the same way whatever follows: `AMZN MKTP CA*1A2B3C` and `AMAZON.CA*AB12CD` give
   `AMAZON`; `APPLE.COM/BILL` gives `APPLE`; `UBER* EATS`, `UBER *EATS`, `UBER EATS` give `UBER EATS`; `UBER* TRIP`
   and `UBER *TRIP` give `UBER`; `DOORDASH*` followed by a shop gives `DOORDASH`; `SKIP THE DISHES`, `SKIPTHEDISHES`
   give `SKIP THE DISHES`; `NETFLIX.COM` gives `NETFLIX`; `SPOTIFY P1A2B3C4D5` gives `SPOTIFY`.
3. Drops what is not the merchant, anywhere: store numbers (`#1234`, `# 12`, `STORE 123`, `STR 45`, `NO. 5`),
   card digits (`XXXX1234`, `****1234`, `X1234`), dates (`11/28`, `28/11`, `2026-11-28`, `NOV28`), times (`14:05`),
   reference codes (letters mixed with digits, as now), a web suffix (`.COM`, `.CA`, `.NET`) when a name stands
   without it.
4. Drops a city at the end, with or without its province: the province codes now in `REGION`, and a list of cities
   (the larger cities of BC and Canada's 20 largest: VANCOUVER, BURNABY, RICHMOND, SURREY, COQUITLAM, PORT COQUITLAM,
   NORTH VANCOUVER, WEST VANCOUVER, NEW WESTMINSTER, DELTA, LANGLEY, MAPLE RIDGE, VICTORIA, KELOWNA, ABBOTSFORD,
   NANAIMO, KAMLOOPS, CHILLIWACK, WHISTLER, TORONTO, MONTREAL, CALGARY, EDMONTON, OTTAWA, WINNIPEG, ...). Only at
   the end: `RICHMOND AUTO MALL` stays, `SAVE ON FOODS RICHMOND BC` gives `SAVE ON FOODS`. Two-word cities go whole.
5. Keeps what is part of a name, digits too: `7-ELEVEN`, `99 RANCH`, `A&W`, `H&M`, `DOLLARAMA # 123` gives
   `DOLLARAMA`, `PETRO-CANADA 12345` gives `PETRO-CANADA`, `CHEVRON 00012345` gives `CHEVRON`.
6. A line with nothing left keeps what it had before (as now): never an empty guess for a non-empty line.

## Tests

A table of at least 80 invented lines and their guesses, every case now in the tests kept. Each rule above has
cases that fail without it. The recurring tests still pass.

## Hand back

Push the branch. Reply with the commit hash, the commands you ran and what they said, and any choice you made that
this card left open.
