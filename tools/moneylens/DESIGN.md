---
name: 心里有数 · MoneyLens
description: A bright card wallet for one person's money; this month in front, every account a card behind it.
colors:
  wallet-grey: "#f4f4f5"
  sheet-white: "#ffffff"
  quiet-grey: "#ebebee"
  hairline: "#e0e0e4"
  ink: "#0e0c22"
  ink-2: "#545466"
  cobalt: "#436bb6"
  amber-ink: "#7a5d3c"
  success-ink: "#2c6454"
  danger-ink: "#a23954"
  card-blue: "#35518c"
  card-jade: "#225857"
  card-violet: "#583b88"
  card-coral: "#773a43"
  card-graphite: "#313045"
  card-pine: "#27514a"
typography:
  display:
    fontFamily: "Figtree Variable, Figtree, -apple-system, PingFang SC, Hiragino Sans GB, Noto Sans SC, Microsoft YaHei, sans-serif"
    fontSize: "clamp(2.5rem, 2.3271rem + 0.7477vw, 3rem)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.04em"
    fontFeature: "\"tnum\""
  headline:
    fontFamily: "Figtree Variable, Figtree, -apple-system, PingFang SC, Hiragino Sans GB, Noto Sans SC, Microsoft YaHei, sans-serif"
    fontSize: "clamp(1.75rem, 1.6203rem + 0.5607vw, 2.125rem)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Figtree Variable, Figtree, -apple-system, PingFang SC, Hiragino Sans GB, Noto Sans SC, Microsoft YaHei, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Figtree Variable, Figtree, -apple-system, PingFang SC, Hiragino Sans GB, Noto Sans SC, Microsoft YaHei, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.65
  body-sm:
    fontFamily: "Figtree Variable, Figtree, -apple-system, PingFang SC, Hiragino Sans GB, Noto Sans SC, Microsoft YaHei, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Figtree Variable, Figtree, -apple-system, PingFang SC, Hiragino Sans GB, Noto Sans SC, Microsoft YaHei, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.1
  code:
    fontFamily: "ui-monospace, SF Mono, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "0.04em"
rounded:
  small: "10px"
  field: "14px"
  panel: "20px"
  tile: "24px"
  pill: "999px"
spacing:
  space-1: "4px"
  space-2: "8px"
  space-3: "12px"
  space-4: "16px"
  space-6: "24px"
  space-8: "32px"
  space-12: "48px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet-white}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "50px"
  button-primary-disabled:
    backgroundColor: "{colors.quiet-grey}"
    textColor: "{colors.ink-2}"
  button-quiet:
    backgroundColor: "{colors.quiet-grey}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "50px"
  button-danger:
    backgroundColor: "{colors.danger-ink}"
    textColor: "{colors.sheet-white}"
    rounded: "{rounded.pill}"
    height: "50px"
  button-small:
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "48px"
    typography: "{typography.body-sm}"
  link-button:
    textColor: "{colors.cobalt}"
    typography: "{typography.body-sm}"
    height: "44px"
  chip:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
  chip-pressed:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet-white}"
  field:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "0 16px"
    height: "50px"
  sheet:
    backgroundColor: "{colors.sheet-white}"
    rounded: "{rounded.panel}"
    padding: "16px"
  note:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "12px 16px"
    typography: "{typography.body-sm}"
  wallet-front:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.tile}"
    padding: "16px 16px 16px 24px"
    height: "220px"
  account-card:
    backgroundColor: "{colors.card-blue}"
    textColor: "{colors.sheet-white}"
    rounded: "{rounded.tile}"
    padding: "16px 16px 12px 24px"
    height: "118px"
  nav-bar:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.ink-2}"
    height: "64px"
  nav-rail:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.ink-2}"
    width: "232px"
  nav-item-current:
    backgroundColor: "{colors.quiet-grey}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
---

# Design System: 心里有数 · MoneyLens

## Overview

**Creative North Star: "The Card Wallet"**

The money lives in a wallet. The home opens on a white front card that carries this month: what went out, the change from the same day last month, money in and what is left, and a thin strip of the month's categories. Behind it the person's accounts stand as cards, each in a deep saturated colour of its own, their named edges peeping out under the front one. Pressed, the stack fans out; pressing an account's card lifts that same card to the head of its transactions. Whatever is opened has the attention, and the rest of the screen steps back.

Everything around the wallet is quiet and bright: a cool wallet-grey ground, white sheets lying on it, near-black ink, one hairline system, and a single cobalt accent for focus, the current place and this month's line. Colour carries meaning only where meaning is data: inside charts, swatches, the front card's strip and the account cards. The density is roomy: one idea per block, one column on a phone, nothing important below a long scroll.

MoneyLens is the bright exception to changle.ca's night palette (`docs/DESIGN.md` at the repository root governs the rest of the site, not this app). It keeps changle.ca's tokens and re-mixes them: `web/app/tokens.css` is a frozen copy that is never edited, and the palette block at the top of `web/app/styles.css` derives every role from it.

**Key Characteristics:**
- A wallet, not a dashboard of same-grey boxes: the front card is this month, the accounts are cards behind it.
- Bright cool ground, white sheets, near-black ink; one hairline system.
- Colour lives inside data (charts, swatches, the strip, account cards); words stay ink.
- Big, tight, tabular numerals in Figtree; Chinese in the device's own face.
- Depth from soft offset shadows in three steps: a sheet lies, a card stands, a card held is lifted.
- Motion is the wallet moving (View Transitions), never decoration; with reduced motion, changes happen at once.
- Calm and roomy: never flashy, never game-like, never crowded.

## Colors

A cool, near-neutral bright ground with one cobalt accent, deep jewel-toned account cards, and clear category inks reserved for data. Every value is a `var()` of a token in `tokens.css` or a `color-mix(in oklab, …)` of two of them; the hex values in the frontmatter are those mixes resolved, and the recipes (in `.impeccable/design.json`) are canonical.

### Primary
- **Cobalt** (`--cobalt`: gel-blue 70% into night): the one accent. The focus outline (2px, offset 2px), the field's focus ring, link buttons, the spending bars of the six-month chart, this month's pace line and its key, the demo notice's tint. 5.2:1 on white.

### Neutral
- **Wallet Grey** (`--color-bg`: night 4% into paper): the page ground everything lies on.
- **Sheet White** (`--color-paper`, also `--color-sheet` and `--color-surface`): sheets, fields, notes, the front card, the rail and the bar.
- **Quiet Grey** (`--color-raised`: night 7% into paper): quiet buttons, the current place in the navigation, chart and bar tracks, a disabled primary.
- **Hairline** (`--color-line`: night 11% into paper): the one border, as an inset 1px ring (`--shadow-flat`), the bar's top edge and the rail's side. `--color-line-soft` (night 7%) splits the rows of one sheet.
- **Ink** (`--night`, as `--color-text` and `--press`): all running text, numerals, and the filled primary button.
- **Ink 2** (`--color-text-2`: night 66% into paper): secondary lines, hints, labels, the second language; 7.4:1 on white. `--color-text-3` is the same value: placeholders and disabled text stay readable.

### Signal inks
- **Success Ink** (mint 45% into night): the open-vault tick, income bars, budget and goal fill, the done note's sign.
- **Amber Ink** (`--gel-ink`: the tools' amber 50% into night, as `--color-warning`): the warning note's sign, a budget running ahead, the checkbox accent.
- **Danger Ink** (stop 65% into night): error notes (with a 2px ring), an over-budget fill, "spent more than last month" on the front card, the danger button with white text.
- Notes tint their sheet lightly with their signal (success 9%, amber 14%, danger 8% into paper) and always carry a sign and words, never colour alone.

### Account cards (`.acct-0` to `.acct-5`, in turn)
Deep enough for white words (all above 7.7:1): **Card Blue** (gel-blue 52% into night), **Card Jade** (jade 42%), **Card Violet** (violet 50%), **Card Coral** (coral 48%), **Card Graphite** (night 82% into paper), **Card Pine** (mint 36%). An account keeps its colour while the accounts before it stay. Each face is a 135° gradient of its `--card` colour (lighter top-left, deeper bottom-right); the facts line is paper 86% into the card colour.

### Category inks (`.category-0` to `.category-16`)
Seventeen clear inks, each a site gel 70% into night (coral, violet, lime, aqua, amber, mint, pink, tangerine, lemon, jade, cyan, blue, periwinkle, orchid, rose, vermilion, honey); unsorted spending is Ink 2. They are set as `color` and drawn with `currentColor` in rings, bars, the strip and the round chart keys.

### Named Rules
**The Colour-Is-Data Rule.** Category inks appear only inside charts, swatches (the round key beside a category's name) and the front card's strip. Text stays ink; no category colour on a heading, a button or a row's background.

**The One Accent Rule.** Cobalt is the only accent. Buttons are ink or quiet grey, not cobalt; the filled place in the tab bar (import) is ink.

**The Mixed-From-Tokens Rule.** No colour is written out in `styles.css`: a new role is a `color-mix(in oklab, …)` of two tokens from `tokens.css`, added to the palette block at the top (`tests/design.test.ts` enforces it).

## Typography

**Display Font:** Figtree (self-hosted variable woff2, weights 400 to 800, `font-display: swap`)
**Body Font:** Figtree, falling through to each device's system Chinese face (PingFang SC, Hiragino Sans GB, Noto Sans SC, Source Han Sans SC, Microsoft YaHei)
**Label/Mono Font:** the system monospace stack, for recovery codes only

**Character:** One humanist sans does everything; hierarchy comes from size, weight 800 and tight negative tracking on numerals and titles. `--font-display` is set to the text face, so changle.ca's Unbounded never appears here.

### Hierarchy
- **Display** (800, `--text-3xl` 40 to 48px, line-height 1.1, -0.04em on the wallet, tabular figures): this month's amount on the front card.
- **Headline** (800, `--text-2xl` 28 to 34px, 1.1, -0.03em, balanced wrap): a screen's title.
- **Title** (700, `--text-lg` 18px, 1.1, -0.02em): a sheet's heading (`.sub`) and the home's quiet status line ("the vault is open", with a success tick). `--text-xl` (22 to 26px) is the round chart's centre figure.
- **Body** (400, `--text-md` 16px, `--leading`: 1.65 in Chinese, 1.5 in English): running text, fields, buttons (700). Lead lines step up to `--text-lg` at most 30em wide.
- **Body small** (`--text-sm` 14px): hints, secondary lines, notes, the front card's head and totals, field labels (700), link buttons (700).
- **Label** (700, `--text-xs` 12px, 1.1): tab-bar labels, the folded cards' names, badges, the foot. Nothing is smaller than 12px.
- **Code** (700, 18px, system mono, +0.04em): a recovery code, so 0 and O, 1 and l are told apart.

### Named Rules
**The Tabular Numerals Rule.** Every amount that sits in a column or beside another (the front card, spend rows, budgets, goals, the round chart's total) uses `font-variant-numeric: tabular-nums`.

**The Token Size Rule.** Font sizes come only from `--text-*`; line heights from `--leading` or `--leading-tight`. Chinese running text reads at 1.65.

## Layout

- **Phone (default):** one column, `--page-max` (560px) centred, `--gutter` (16px) sides (12px under 340px). Blocks are `--gap-section` (24px) apart; inside a sheet, 16px. The open vault's page keeps clear of the bottom tab bar (`--tabs-h` 64px plus the safe area plus 32px).
- **Computer (from 900px):** a 232px rail (`--rail-w`) down the left; the content column starts beside it, up to `--app-max` (1120px). Screens other than the home hold their titles and copy to `--read-max` (760px).
- **Home's second column (from 1180px):** the dashboard splits 1.12fr : 1fr. The main column holds the wallet, where the money went and the pace; the side column holds insights, budgets, goals and six months.
- **Rhythm:** every space is a multiple of 4 (`--space-1` to `--space-12`). Targets are `--tap` (44px) at least, `--tap-crowded` (48px) where several sit close; buttons are 50px, large buttons 60px.
- **Nothing below a long scroll:** the wallet and where the money went are the first viewport on a phone; the rest is a scroll away, never a hunt.

## Elevation & Depth

A hybrid: hairlines at rest, then three soft offset shadows mixed from night into transparent. Depth tells what kind of thing it is, not how important it is.

### Shadow Vocabulary
- **Flat** (`--shadow-flat`: `inset 0 0 0 1px var(--color-line)`): the hairline ring on fields, notes, chips, quiet buttons on the ground, list items outside a sheet.
- **Sheet** (`--shadow-sheet`: 0 1px 2px night 6%, 0 10px 28px -18px night 28%): white sheets lying on the ground: panels, lists of rows, the more screen's list.
- **Card** (`--shadow-card`: 0 2px 5px night 9%, 0 26px 44px -26px night 58%): the wallet's cards standing off the ground, the front card and every account card.
- **Lift** (`--shadow-lift`: 0 6px 14px night 12%, 0 34px 56px -26px night 62%): a card held (pressed in the fanned wallet) and the card lifted to the head of an account's transactions.
- **Rings** (inset 1 to 2px of a token): focus inside a field (2px cobalt), invalid fields and error notes (2px danger ink), done and warning notes (1px tinted ring), a pressed currency choice (2px ink).

### Named Rules
**The Lie, Stand, Lift Rule.** Sheets lie, cards stand, a held card lifts. Nothing else gets a shadow; there is no glow (`--glow` and `--shadow-float` are not used).

**The Focus Dims The Rest Rule.** When the wallet fans out, everything else on the home goes to 50% opacity and 40% saturation and becomes inert until it folds.

## Shapes

Corners of a card, softening as things get larger: 10px (`--r-small`) for a recovery code's groups; 14px (`--r-field`) for fields, notes, list items and the rail's items; 20px (`--r-panel`) for sheets; 24px (`--r-tile`) for the wallet's cards; pills (`--r-pill`) for every button, chip, the tab bar's icon pill, the strip, spend bars and chart keys. Borders are hairlines only, drawn as inset rings or 1px rules; rows within a sheet are split by soft 1px rules, never by gaps.

## Components

### Buttons
Pills, plain and firm.
- **Shape:** pill (999px), 50px tall, 22px sides, 16px text at 700.
- **Primary:** ink with white text. Disabled: quiet grey with Ink 2 text.
- **Quiet:** quiet grey with ink text; on the ground rather than on a sheet it turns white with a hairline ring.
- **Danger:** danger ink with white text.
- **Small:** 48px tall, 16px sides, 14px text, for actions inside a row.
- **Large:** 60px, 18px text.
- **Link button:** cobalt, 14px at 700, underlined (3px offset), 44px tall; the back link drops the underline and turns Ink 2.
- **Press:** shrinks to 96.5% over `--dur-exit` (150ms); no hover colour change.

### Chips
- **Style:** white with a hairline ring, ink text, pill. **Pressed** (`aria-pressed="true"`): ink with white text.

### Sheets / Containers
- **Corner Style:** 20px.
- **Background:** white on wallet grey.
- **Shadow Strategy:** Sheet (see Elevation).
- **Internal Padding:** 16px, 16px between children.
- **Lists as rows of one sheet:** a list of rows is one white sheet split by soft hairlines, never a card per row; inside a sheet, a list is that sheet's own rows with no second frame.

### Notes
- A sign (SVG) and a line, 14px, on white with a hairline, 14px corners. Done, warning and error tint the sheet with their signal and ring it; error rings at 2px and sets its words at 600.

### Inputs / Fields
- **Style:** white, hairline ring, 14px corners, 50px tall (48 inside a sheet), 16px sides, 16px text. Labels above in Ink 2, 14px at 700. Selects draw their own chevron.
- **Focus:** the ring becomes 2px cobalt; the browser outline is removed.
- **Error / Disabled:** a 2px danger-ink ring with `aria-invalid`; disabled text is Ink 2. Only fields can be selected; anything to copy has a copy button.

### Navigation
- **Phone:** a bar along the bottom, five places (home, transactions, import, budgets, more), 64px plus the safe area; paper at 90% over `--blur-glass` with a hairline top. Icons are 22px line SVGs (stroke 1.9) in a 54 × 30px pill above 12px labels. Places are Ink 2; the current one is ink with a quiet-grey pill. Import is always the one filled pill (ink, white icon).
- **The more screen:** the other places as rows of one sheet (48px each, icon in Ink 2, label in ink at 600), and locking and signing out as quiet white buttons under it.
- **Computer (from 900px):** a white rail down the left with a hairline right edge; every place as a 44px row (14px text, 14px corners); the current place on quiet grey; import loses its fill. Locking and signing out sit at its foot above a hairline.

### The Wallet (signature)
- **Front card:** white, 24px corners, Card shadow, at least 220px tall, padded 16 / 16 / 16 / 24px, a 145° wash to periwinkle 9% at the bottom-right and a soft rotated sheen. It carries the month and counts (14px, Ink 2), the label "spent", the Display amount, the change from the same day last month (danger ink at 600 when up), money in and what is left (14px), and the category strip: an 8px pill split into the month's categories in their inks.
- **The stack (folded):** up to three account cards' bottom edges show under the front card (overlap 98px), scaled 100%, 95% and 90%, each named at 12px; a fourth and beyond are hidden. Pressing the stack or the toggle under it ("see all n accounts") fans it out.
- **The stack (fanned):** full account cards 8px apart, each name at 16px and its facts (kind, currency, line count, last date); a card takes the Lift shadow when pressed and opens its account's transactions. Escape or a press outside folds it.
- **Account card:** 24px corners, 118px tall, its `--card` gradient, white words.
- **The lifted card:** the same account card at the head of its transactions, 96px tall, Lift shadow, moving there under the same transition name.

### Spend bars
- Where the money went, in one sheet: a row per category with the name and its round key, the amount (700, tabular) and share on one line, and under them an 8px pill bar (quiet-grey track, category-ink fill, scaled to the largest category). Rows split by soft hairlines.

### Charts
- The six-month bars pair income (success ink) and spending (cobalt); the pace chart draws this month as a 3px cobalt line and last month as a 2px dashed Ink 2 line; the round chart is 20px category segments on a quiet-grey track with the total in its centre; budget and goal meters are 12px bars with an ink tick for where the month should be. Every chart is an `role="img"` SVG with a spoken label, and the words beside it say what the colour says.

### Motion
- Durations are tokens: enter 200ms, exit 150ms, emphasis 400ms, and a card's move `--dur-card` (0.85 of emphasis, 340ms), all on `--ease-out` (`cubic-bezier(0.16, 1, 0.3, 1)`). A screen arrives with a 200ms fade and a 12px rise (`--motion-shift`).
- The wallet moves through the View Transitions API (`move.ts`): the front card moves as `wallet-front`, the first eight account cards as `wc-0` to `wc-7`, the navigation as `nav`; the page itself cross-fades over 200ms. Where the browser cannot, or the person asks for less motion, the change is made at once.
- The stylesheet ends with a `prefers-reduced-motion: reduce` block that stops every rule that animates or transitions (the arrival, the nav pill, the home's stepping back, the view transitions, the button press).

## Do's and Don'ts

### Do:
- **Do** take every colour, font size, corner, shadow and duration from `tokens.css` via `var(--…)`; a new colour is a `color-mix(in oklab, …)` of two tokens in the palette block; a shadow is a `--shadow-*` or an inset 1 to 2px ring of a token; a duration is a `--dur-*` or a `calc()` of one.
- **Do** keep colour inside data: charts, swatches, the front card's strip and the account cards. Text stays ink.
- **Do** put a list of rows in one white sheet split by soft hairlines.
- **Do** keep the home's first viewport for the wallet and where the money went; the rest beside it on a computer, a short scroll on a phone.
- **Do** give every target at least 44px, 48px where several sit close.
- **Do** pair every colour signal with a sign or words (notes, the strip's spoken label, chart labels), and meet WCAG 2.1 AA in both languages.
- **Do** write every word a person reads in both Chinese and English (`i18n.ts`), and read Chinese running text at 1.65.
- **Do** load fonts only from the app's own files (Figtree woff2); Chinese uses the device's system face.
- **Do** move the wallet with View Transitions and token durations, and add any new animated rule to the closing reduced-motion block.

### Don't:
- **Don't** write out a colour, font size, radius, shadow or duration in `styles.css`, or edit `tokens.css` (it is a frozen copy of changle.ca's).
- **Don't** set inline `style` attributes or inline handlers in any screen; the content security policy forbids them.
- **Don't** put a category ink on text, a heading, a button or a row's background.
- **Don't** give each row its own card, or stack same-grey boxes down the screen.
- **Don't** add a second accent beside cobalt, or make buttons cobalt.
- **Don't** make it game-like or flashy: no glow, no bounce easing (`--ease-pop`), no confetti, streaks, badges for spending or celebratory motion around money.
- **Don't** crowd a screen: one idea per block, roomy gaps, nothing important below a long scroll.
- **Don't** use changle.ca's night palette or Unbounded here; MoneyLens is the bright exception.
- **Don't** let anything but a text field be selected.
