# C70: smarter sorting: guesses that learn from every choice

## What exists

Sorting new lines is the chore every money app tries to shorten. MoneyLens already helps in three ways:
- `queued()` (`src/app/sorting.ts`) orders unsorted lines so one choice files a whole merchant;
- `chooseAndLearn` learns a rule from that choice;
- `guessFor` (`src/core/classify.ts`) guesses from a word that names a kind of place.

What's missing is a guess for a merchant the person has never filed. MoneyLens can learn one from everything they *have* filed: a person whose sushi places all went to 外食 will want the next sushi place there too. On the device, no AI service, and a guess is never applied without a tap.

## Before you start

Read `AGENTS.md`, `docs/briefs/moneylens.md`, `tools/moneylens/README.md`, `Sort.tsx` (分一分) and the files above first.

Other cards run at the same time:
- keep to the files named here (not `Ledger.tsx`, which C71 changes);
- put i18n and CSS next to the related ones;
- merge `origin/main` before the PR.

One PR on branch `codex/moneylens-c70-smart-sorting`.

## 1. The guesser (`src/app/suggest.ts`, new, pure)

For an unsorted line, `suggest(line, store)` returns up to three categories, each with a confidence (`sure`, `likely` or `maybe`) and a reason. Its sources:

1. **The person's own filed lines, word by word.** A small naive-Bayes model over the folded words of every line they filed:
   - leave out store numbers, city tails (C61's `cityTail`), amounts and dates;
   - give recent choices more weight;
   - smooth so a single line can't dominate.

   Reason: "你把 3 家带 SUSHI 的店分到外食 / You put 3 places with SUSHI in Eating out".
2. **`guessFor`'s word hints**, as today.
3. **Amount and timing.** A charge with the amount and rhythm of one of the person's recurring charges guesses that charge's category.

Rules:
- Combine the scores, and drop categories that are hidden or of the wrong kind for the money's direction.
- `sure` only when the first guess is far ahead and backed by at least three of the person's lines.
- Deterministic, with no network.
- Fast enough for 20,000 filed lines: build the model once per store change and cache it.

`queued()` gives each line its guesses (`guesses: Guess[]`, keeping `guess` as the first one for existing callers).

## 2. What the person sees (`Sort.tsx`)

- **Chips.** Each line shows:
  - its first guess as a highlighted chip, with the reason under it in small text;
  - the other two as plain chips;
  - the full picker, as now.

  One tap applies a chip through `chooseAndLearn` (so the rule is learned as today), with undo.
- **Bulk.** "把有把握的 {n} 条都分好 / Sort the {n} sure ones" files every `sure` guess at once:
  - first, a short list grouped by category to confirm;
  - after, a single undo.
- **Learning.** Choosing something else is learning too: the model updates from the new filed line. No extra rule prompts.

zh and en, tokens, 48px.

## Tests (invented data only)

- **Guesses.** Each source gives the expected guess and reason.
- **Learning.** More filed lines raise the confidence, and a person's change moves the next guess.
- **Filters.** Hidden and wrong-kind categories are never offered.
- **Stability and speed.** The output is deterministic, and the model for 20,000 lines builds in under 200ms in the unit test.
- **Bulk.** "Sort the sure ones" files only `sure` guesses, and a single undo restores them.
- **Browser walk.** `scripts/check-app.ts`: the demo's 分一分 shows chips with reasons, takes one, and sorts the sure ones with undo.
- **Checks.** The usual ones and the size budget (`Sort` is lazy).
- **Records.** Brief, status and the card index. Claude reviews.
