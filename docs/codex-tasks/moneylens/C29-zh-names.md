# C29: Chinese names for well-known merchants

**Who:** Kimi gathered the names (2026-11-29, in its chat: the dictionary's 447 English names in, a JSON of the
Chinese names Chinese speakers in Greater Vancouver use out, from local Chinese media and the businesses' own
names; "unsure: leave it out"). Claude checked every name and wrote the code.
**Why:** Steve (2026-11-29) asked for the work to be shared among the other AIs; MoneyLens's people mostly read
Chinese, and the dictionary's names (C21) were English only.

## What it does

- `src/app/dictionary-zh.ts`: 198 Chinese names keyed by the dictionary's English name (Kimi's 202, less Adobe,
  Agoda, eBay and Playland, said in English or too general here; 账户费, 麒麟酒家 and 工资 corrected). Names
  people here say in English (Tim Hortons, Save-On-Foods) were left out by Kimi, so they stay in English.
- `src/app/names.ts`: `shownName`, the name in the page's language: a dictionary merchant's Chinese name on
  Chinese pages; a name the person gave, as they wrote it, always.
- The ledger (rows, the reason, the naming field's first value) and the overview's recurring charges use it.
- The search finds a dictionary merchant's lines by its names, English or Chinese (only the merchants whose names
  hold a word of the search are looked for in the lines).

## Tests

`tests/names.test.ts`; the browser steps check 月费 over MONTHLY FEE and find it by 月费.
