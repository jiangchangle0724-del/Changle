# Review: a better first guess at the merchant (card C25)

Card: `docs/codex-tasks/moneylens/C25-merchant-guess.md`, written for DeepSeek; DeepSeek Harness could not send
("browser time zone is unavailable"; Steve, 09:34: DeepSeek is out), so WorkBuddy took it on 29 November 2026, on
the branch `workbuddy/moneylens-merchant-guess`. Claude reviewed it. WorkBuddy runs the same model as the reviewer
(not a second model); the guess touches no sign-in, session, encryption, sync or permission code.

## What it is

`guessMerchant` (the phrase a person names a merchant by, what a rule is offered for, what recurring charges are
grouped by when the dictionary does not name them) now drops what is never the merchant anywhere (dates, times,
card digits, store numbers, a web address's ends), how the line was paid and a processor's mark followed by its
star from the front (`SQ *`, `TST*`, `GOOGLE *`; without the star, `GOOGLE STORAGE` stays), names the big platforms
one way (AMAZON, APPLE, UBER EATS, UBER, DOORDASH, SKIP THE DISHES, NETFLIX, SPOTIFY), and drops a known city at the
end with or without its province (two-word cities whole; a city that is part of a name, "BANK OF MONTREAL",
"CITY OF VANCOUVER", stays). A line with nothing left keeps its own first words.

## What Claude found, and changed

1. A second look for the platforms in the wording before it was cleaned changed no result in any test or in the
   lines tried (the cleaned words already name them): taken out, so every rule left has a test.
2. Tried on 26 lines of the kinds banks write: all as the card asks. Two short ones are left as they were: a store
   number of one or two digits after a name stays ("LONDON DRUGS 12"; "PIER 1" and "99 RANCH" need their digits), and
   a domain other than .com, .ca, .net and .org ("G.CO") is not dropped. Both are only first guesses the person can
   change.

## Tests and checks

- `tests/merchant.test.ts` (WorkBuddy's, a table of invented lines and their guesses, every case from before kept);
  `tests/classify.test.ts` and the recurring tests pass.
- Each rule taken out in a scratch copy: 15 tried, 15 caught (after the redundant look was taken out).
- `npm test`: 920, 919 pass, 1 old todo. `test:app`: ok, 63 pictures (the rule and naming steps still offer
  "TIM HORTONS").

Verdict: APPROVE, with the change above.
