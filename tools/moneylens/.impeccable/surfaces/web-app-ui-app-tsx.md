---
version: 1
slug: "web-app-ui-app-tsx"
primary_target: "web/app/ui/App.tsx"
related_targets: ["web/app/styles.css","web/app/ui/Dashboard.tsx"]
---

# Surface brief: the app (心里有数 · MoneyLens)

Scope: every screen of the app at money.changle.ca, starting with the home dashboard. Visitor mode: Operate.
Audience and job: PRODUCT.md. Steve's answers (2026-11-29): a complete redesign; the home, import, transactions,
budgets, goals and the year report matter most; phone and computer equally; never flashy or game-like, never crowded.

## Direction contract

THESIS: The money lives in a wallet. Each account is a card, stacked; the front card is this month. The surface
refuses the category's stack of same-grey boxes with the navigation at the bottom of a long scroll.

OWN-WORLD: Bright cool ground (light wallet grey), white sheets, near-black ink. Account cards in deep saturated
card colours with a soft diagonal sheen; categories in clear inks that appear only inside charts, swatches and the
front card's strip; text stays ink. One hairline system. Figtree for Latin with tabular figures, the device's
Chinese face; big tight numerals. Depth from offset, soft shadows; corners of a card.

STORY: The visitor opens the app after importing, reads this month's total and where it went on the front card,
fans the stack to see each account, lifts one card into that account's transactions, and imports more from the
tab bar. Nothing they need sits below a long scroll.

FIRST VIEWPORT: Phone: the bar the app has always had (back to changle.ca's tools, the name, the language; there is
no month to switch, the home is always this month, and features stay as they were); a quiet line saying the vault is
open; the wallet: the front card (this month's total, the change from the same day last month, money in and what is
left, a strip of categories) with three account cards' edges behind it, named; below, where the money went as bars,
one category to a row, in one white sheet; a bottom tab bar (home, transactions, import, budgets, more), locking and
signing out under "more". Computer: a left rail with every place, locking and signing out at its foot; the wallet,
where the money went and the pace in the main column; insights, budgets, goals and six months in a second column.

FORM: card wallet, candidate 3 of 7 on the second hand; seed:6265eaf8d26bb795. Signature move: the wallet, which
fans out on press and lifts the chosen card into its account's transactions; whatever is opened, the rest dims.
Raised by the declined hand: pixel-crisp numerals (datamatics), one hairline system (high-density web), focus dims
the rest (catalog wall), colour kept inside charts and swatches (lexicon plates), a module everything snaps to
(Crouwel grid).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved, after the first finish review (2026-11-29)

- The phone home's length: insights now show one line with the rest folded, and the six months fold under their
  heading on a phone (second slice); budgets and goals stay whole on the home.

- The in-page "返回" is gone from the places the navigation reaches (流水, 导入账单, 预算, 更多); the others keep it.
- The fan (third slice): opened, the cards overlap by a fixed step (`--fan-step` of `--card-h`), each showing its name
  and this month's spending on that account, the last one whole with its facts; a covered card's facts are hidden so no
  slice of them shows; a card pointed at or focused comes a little way out of its slot (none with reduced motion).
- Fourth slice: the budgets and goals pages show where each stands, not only what was set: the month across the
  budgeted categories as a ring with its words, each set budget's bar and words under its row (the home's, from
  `meters.tsx`), and each goal as a ring (how much is saved) beside its name, saved of target, account and day.
  Rings fill once from empty (none with reduced motion). Next: the import's first screen, the report's year at a glance.
- Fifth slice: the import's first screen is a place to drop the statement (dashed, inside its sheet) with an icon, the
  kinds it reads as chips, the button, and the words that the file stays on the device; a file dropped elsewhere on
  the page is not opened by the browser. Next: the report's year at a glance.
- Sixth slice: the year's report opens each currency with the year at a glance: money in, out and left over, each
  month's spending as a bar with the biggest marked, and in words the months most and least was spent in and the
  biggest category (or what has none, when that is more). The table stays under it. Next: the overview's month.
- Seventh slice: the overview leads with the month's spending, large, against the month before, then money in and
  left over; the month can be stepped through with a button on each side of its list.
- Eighth slice: the transactions read as a bank app's do: each line its category's dot, what it is in bold and its
  amount at the end of the first line (money in in green), the bank's words and the facts under them; each month is
  headed by its name and how many lines it has.
- Ninth slice: on Privacy and data, what the vault holds is a set of tiles, each number large over what it counts.
- Finish review after the nine slices (impeccable finish reviewer, 2026-11-29): done in one pass. The bar's own short
  word for importing ("Import"); the overview's shares of what went the usual way only (no 116%, no negative share);
  its months in a sheet under their heading; the import's preview rows read as the transactions do; the year's table
  opens on its last months; one line says what the mark on a budget's bar is; a category with no budget ends in a
  "定预算" pill; charts stop growing at --chart-max-h; no lift with reduced motion; the last raw spacings are tokens.
