# C21: common merchants filed by themselves (the operator's dictionary, CLS-1)

**Who:** Codex (GPT) writes this slice. Claude (another model) reviews it and runs the browser checks.
**Where:** the folder `work-c21` beside the instruction file you were given: a plain copy of the card's branch (no
git; do not run git). Its packages are in `work-c21/tools/moneylens/node_modules`; install nothing, use no network.
**Why:** Steve (the owner) imported his own statements and most lines came out 未分类 (not filed). He wants common
merchants filed by themselves, and to correct any of them himself afterwards. Nothing may leave the device: the
knowledge comes with the app, not from a lookup.
**Read first:** `work-c21/AGENTS.md`, CLS-1 to CLS-3 in `work-c21/docs/moneylens.md`, and `src/core/classify.ts`
(`CATEGORIES`, `DictionaryEntry`, `Book.dictionary`, `classify`, `longest`, `haystack`, `guessMerchant`), `src/core/text.ts`
(`fold`), `src/app/ledger.ts` (`bookOf`), `src/app/demo.ts` (its invented merchants), `scripts/check-app.ts` (what the
browser steps expect a line's category to be).
**Change only:** a new `src/app/dictionary.ts`; `src/app/ledger.ts` (`bookOf` only); new `tests/dictionary.test.ts`;
existing tests and `scripts/check-app.ts` only where a line that used to be unfiled is now filed by the dictionary
(say which in `CHANGES.md`); and a new `work-c21/CHANGES.md`. Nothing in `src/server`, `src/vault`, `src/web`, `web/`,
`src/core` or `tests/golden.ts`.
**Run** in `work-c21/tools/moneylens`: `npx tsc --noEmit`, `npx tsc --noEmit -p src/server/tsconfig.json`,
`npx tsx --test tests/*.test.ts` (all must pass).

## 1. The dictionary (`src/app/dictionary.ts`)

```ts
import type { DictionaryEntry } from "../core/classify";
/** Common merchants and words in Canadian statements, and the category each usually is. Static data shipped with the app: nothing is looked up. */
export const DICTIONARY: readonly DictionaryEntry[];
```

- 400 to 600 entries, `{ phrase, name, category }`, each `category` one of the built-in ids: housing, utilities,
  groceries, dining, transport, shopping, health, entertainment, subscriptions, travel, education, family, gifts,
  insurance, fees, taxes, other, pay, benefits, interest, other-income (never `investing`, `transfer` or
  `card-payment`: moves between accounts are paired, not guessed).
- Cover what a person in Vancouver sees most: grocers (Save-On-Foods, Superstore, No Frills, T&T, H Mart, Safeway,
  Whole Foods, Costco, Walmart, IGA, Choices, Nesters, Fresh St, Urban Fare, Kin's), restaurants and coffee (Tim
  Hortons, Starbucks, McDonald's, A&W, Subway, Cactus Club, Earls, JOEY, White Spot, Browns, Chipotle, Uber Eats,
  DoorDash, SkipTheDishes, Fantuan), transport (Compass, TransLink, Uber, Lyft, Evo, Modo, BC Ferries, Petro-Canada,
  Shell, Esso, Chevron, Husky, Co-op gas, EasyPark, Impark, PayByPhone), utilities and phones (BC Hydro, FortisBC,
  Telus, Rogers, Shaw, Bell, Fido, Koodo, Freedom, Virgin, Public Mobile, Chatr), subscriptions (Netflix, Spotify,
  Disney+, Crave, YouTube Premium, Apple, iCloud, Google One, Amazon Prime, Microsoft 365, Adobe, ChatGPT/OpenAI,
  Anthropic, Patreon), shopping (Amazon, IKEA, Canadian Tire, Home Depot, Best Buy, London Drugs, Winners, Hudson's
  Bay, Shein, Temu, AliExpress, Uniqlo, Lululemon, Sport Chek, MEC, Staples, Dollarama), health (Shoppers Drug Mart,
  Rexall, London Drugs pharmacy, dentists' and clinics' common words), insurance (ICBC, Square One, Manulife, Sun Life),
  taxes (CRA, Receiver General), travel (Air Canada, WestJet, Flair, Expedia, Airbnb, Booking.com, hotels), fees and
  interest words (MONTHLY FEE, SERVICE CHARGE, NSF, OVERDRAFT, ANNUAL FEE, INTEREST CHARGE as fees; INTEREST PAID,
  INTEREST EARNED as interest), pay words (PAYROLL, DIRECT DEPOSIT PAY), benefits (CCB, CANADA CHILD BENEFIT, GST
  CREDIT, EI, CPP, OAS).
- `name`: how a person says it ("Save-On-Foods", "BC Hydro"). `phrase`: words as they appear in a statement line;
  several entries may share a name (spellings banks use: "SAVE ON FOODS", "SAVE-ON-FOODS", "SAVEONFOODS").
- Every phrase folds (`fold`) to at least four letters and digits, and is not a word that ordinary lines hold by
  chance (no "SHELL" alone if it would catch "SHELLY"; matching is whole words, so check the folded forms).
- No people's names, no real account numbers: brands and statement words only.

## 2. Using it (`src/app/ledger.ts`)

- `bookOf(store)` gives `dictionary: DICTIONARY`. The precedence stays CLS-1's: the person's own choice, their rules,
  their merchant names, then the dictionary. A line filed by the dictionary shows where it came from (the screen
  already says 按常见商户 · by a known merchant), and correcting it, or turning the correction into a rule, works as
  now.

## Tests (`tests/dictionary.test.ts`, new)

- Every category is a built-in one of the allowed kinds; phrases fold to at least four characters; no two entries share
  a folded phrase; no phrase is a whole word of another's that would make `longest` ambiguous.
- Thirty invented statement lines, written as banks write them (with store numbers, cities, provinces, card words in
  front: "POS PURCHASE SAVE ON FOODS #987 VANCOUVER BC", "TIM HORTONS #1234 BURNABY", "BCHYDRO PAP", "UBER *TRIP
  HELP.UBER.COM", "NETFLIX.COM 866-579-7172 CA", "INTEREST CHARGE", "PAYROLL DEP ACME", …) come out in the right
  category with source `dictionary`; ten ordinary lines that must stay unfiled stay unfiled.
- A rule and an alias still win over the dictionary; a person's own choice wins over all.
- Every rule must have a test that fails without it.

## Hand back

`work-c21/CHANGES.md`: the files you changed, the choices you made, which existing expectations changed and why, the
commands you ran and what they said. Then reply with one line.
