# C41: more merchants in the dictionary, from public information

Written by Claude Code, 2026-12-10. Two hands: one AI gathers the list (web research), **Codex** puts it in with its
tests. One branch, one PR: `codex/moneylens-c41-more-merchants`.

**Part one is done (2026-12-12): start at part two.** Gemini (with Google Search) gathered 548 rows in four batches
and checked its first three itself; Claude checked every row. **444 are kept in
[`C41-merchants.jsonl`](C41-merchants.jsonl)**, one JSON object a line: `phrase` (the statement wording), `name`,
`zh` (a Chinese name people here use for the merchant, or empty), `category` (checked against `CATEGORIES`) and
`source`. **106 were left out, each with the reason, in [`C41-left-out.jsonl`](C41-left-out.jsonl)**: shops closed or
not in Greater Vancouver, wordings that don't match the name, people's names, common words, overlaps with what the
dictionary has, and payment apps that say nothing of what was bought (ALIPAY, WECHAT PAY). Remittance services
(Wise, Remitly, Western Union, MoneyGram) are `other`: a transfer abroad is no fee.
Read `AGENTS.md`, `tools/moneylens/README.md`, this folder's `README.md`, and the heads of
`tools/moneylens/src/app/dictionary.ts`, `dictionary-zh.ts` and `hints.ts` first.

## Why

The owner (2026-12-10): filing what was spent takes too much thought; can more public information help. The
dictionary (`src/app/dictionary.ts`, about 600 phrases, C21) files a line by its merchant with nothing looked up when
the app runs: nothing a person imports ever leaves their device to find a category (SEC-12, D5). So "more
information from the web" means a bigger list, gathered once from public pages and shipped with the app.

## Part one: the list (Kimi or 豆包; no financial data is given to them, only this brief)

Ask for merchants a household in Greater Vancouver pays, **as their names appear on Canadian card and bank
statements** (capitals, often cut short, a store number after), each with one of MoneyLens's categories
(`CATEGORIES` in `src/core/classify.ts`) and, where people here use one, its Chinese name. At least 400 that the
dictionary does not have yet. Weight it toward what is thin today:

- Chinese-community places: bubble tea and dessert chains, hot pot and barbecue chains, Chinese and Korean
  supermarkets and bakeries, food delivery apps (饭团 Fantuan, 熊猫 HungryPanda, Chowbus), remittance and phone
  top-up services.
- Online services and subscriptions billed in Canada: AI tools, cloud storage, software, streaming, games, app
  stores, and how each appears on a statement ("OPENAI *CHATGPT SUBSCR", "GOOGLE *YOUTUBEPREMIUM").
- Parking, tolls, car sharing, gas stations, ferries and transit in British Columbia.
- Utilities, telecom, insurance, strata and property managers, government fees in BC.
- Clinics, dental chains, pharmacies, fitness chains; schools, tutoring chains and childcare.

For each: the statement wording or wordings, the display name, the category, the Chinese name if any, and the public
page it came from. Names of people are never merchants.

## Part two: into the app (Codex)

- The list to put in is `C41-merchants.jsonl`. Its rows are checked for being real and for their category; what is
  left to you is the dictionary's rules and tests. Where a row breaks a rule of the file's head and a small change
  keeps it (a qualifier word, the spelling without an apostrophe beside the one with it: YANGS beside YANG'S), make
  it; otherwise leave the row out. Every row left out is named in the PR with the reason, as are the changes.
- Leave both `.jsonl` files as they are: they are the record of where the entries came from.

- Add what part one found to `src/app/dictionary.ts` and the Chinese names to `src/app/dictionary-zh.ts`, by the
  rules written at the head of each file (whole words; a brand that is also a person's name only with a word beside
  it; a specific longer phrase to override a general one; nothing under four letters without a qualifier).
- `tests/dictionary.test.ts` holds the count to 400 to 600: raise the upper bound to what is there after this card,
  rounded up to the next hundred, and keep every other test of that file as it is. Each new phrase must pass them
  (it files its own line, it is the deciding phrase, overlaps have a longer winner).
- A word that says a kind of place and not a merchant ("RESTAURANT") belongs in `src/app/hints.ts`, not here: a hint
  is only offered, never filed by. Add such words there if part one found good ones, with `tests/hints.test.ts`.
- Leave out anything unsure, and say in the PR what was left out and why. Check every category against
  `CATEGORIES`.

## Tests

In `tools/moneylens` (Node 22): `npm ci`, `npm run typecheck`, `npm test`, and
`SHOTS=<a folder outside the repo> npm run test:app` (its invented statements must still read as before: a new
phrase that files one of their lines is a phrase too general; narrow it). Paste the outputs in the PR. Don't merge,
don't push to `main`, don't deploy.
