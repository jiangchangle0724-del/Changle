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
  card-honey: "#5d4f44"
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

The money lives in a wallet. The home opens on a white front card that carries this month: what went out, how it stands against last month in one sentence, and the last six months as bars that are also the way to choose one. Under it the person's accounts are cards in a row, each in a deep saturated colour of its own; pressing one opens its transactions with that card at their head. Then, a card each: what is left to spend, where the month went, the budgets and goals, and what MoneyLens noticed. Steve's order (2026-12-21): simple, easy, plain words, good to touch.

Everything around the wallet is quiet and bright: a cool wallet-grey ground, white sheets lying on it, near-black ink, one hairline system, and a single cobalt accent for focus, the current place and this month's line. Colour carries meaning only where meaning is data: inside charts, swatches and the account cards. The density is roomy: one idea per block, one column on a phone, nothing important below a long scroll.

MoneyLens is the bright exception to changle.ca's night palette (`docs/DESIGN.md` at the repository root governs the rest of the site, not this app). It keeps changle.ca's tokens and re-mixes them: `web/app/tokens.css` is a frozen copy that is never edited, and the palette block at the top of `web/app/styles.css` derives every role from it.

**Key Characteristics:**
- A wallet, not a dashboard of same-grey boxes: the front card is this month, lit by its own categories, the accounts are cards behind it.
- Every chart can be touched: the month's line runs under a finger, the pointer or the arrow keys; the six months say a month's figures when it is pressed.
- Each category has its own sign, drawn for the app in one stroke and weight, on a faint swatch of its colour.
- Bright cool ground, white sheets, near-black ink; one hairline system.
- Colour lives inside data (charts, swatches, the strip, account cards); words stay ink.
- Big, tight, tabular numerals in Figtree; Chinese in the device's own face.
- Depth from soft offset shadows in three steps: a sheet lies, a card stands, a card held is lifted.
- Motion is the wallet moving (View Transitions), never decoration; with reduced motion, changes happen at once.
- Calm and roomy: never flashy, never game-like, never crowded.

## Colors

A cool, near-neutral bright ground with one cobalt accent, deep jewel-toned account cards, and clear category inks reserved for data. The palette in `web/app/styles.css` uses tokens from `tokens.css` and mixes pairs of tokens in Oklab. The hex values in the frontmatter show the resulting colours.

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
- **Success Ink** (mint 45% into night) marks the open vault, income bars, the remaining budget, goal progress and the tick on a done note.
- **Amber Ink** (`--gel-ink`: the tools' amber 50% into night, as `--color-warning`): the warning note's sign, a budget running ahead, the checkbox accent.
- **Danger Ink** (stop 65% into night) flags errors, budget overruns, spending above income, bills that exceed available funds and increases against last month or the usual amount. The danger button uses white text.
- Notes tint their sheet lightly with their signal (success 9%, amber 14%, danger 8% into paper) and always carry a sign and words, never colour alone.

### Account cards (`.acct-0` to `.acct-5`, in turn)
The six cards all give white text at least 7.7:1 contrast. Their colours are **Card Blue** (gel-blue 52% into night), **Card Jade** (jade 42%), **Card Violet** (violet 50%), **Card Honey** (honey 38%), **Card Graphite** (night 82% into paper) and **Card Pine** (mint 36%). An account keeps its colour while the accounts before it stay. Each face is a 135° gradient of its `--card` colour (lighter top-left, deeper bottom-right). The facts line is paper 86% into the card colour.

### Category inks

Each of the 24 built-in categories has a named colour in `styles.css`, keyed by its permanent id. Pay uses the strongest green, other income uses greens and teals, and transfers use slate. Housing is a calm blue. Red and coral are reserved for warnings. A custom id hashes into the same palette. Unsorted spending stays Ink 2.

The ring, flow ribbons, spending bars, budget meters, wallet strip and chart keys use `currentColor`. Each ink clears 4.5:1 on paper and each mark clears 3:1 against its panel. For the soft light inside the wallet, the same colours mix towards paper.

### Named Rules
**The Colour-Is-Data Rule.** Category inks appear only inside charts, swatches (the round key beside a category's name: its sign in the ink on the ink at 13% into paper), the front card's light (each of the month's four largest categories as a blurred circle of its own bright gel, sized by its share, the whole at 42%). Text stays ink; no category colour on a heading, a button or a row's background.

**The One Accent Rule.** Cobalt is the only accent. Buttons are ink or quiet grey, not cobalt; the filled place in the tab bar (import) is ink.

**The Mixed-From-Tokens Rule.** No colour is written out in `styles.css`: a new role is a `color-mix(in oklab, …)` of two tokens from `tokens.css`, added to the palette block at the top (`tests/design.test.ts` enforces it). The build works the fixed ones out, so an older phone has them too (`scripts/mix.mjs`).

## Typography

**Display Font:** Figtree (self-hosted variable woff2, weights 400 to 800, `font-display: swap`)
**Body Font:** Figtree, falling through to each device's system Chinese face (PingFang SC, Hiragino Sans GB, Noto Sans SC, Source Han Sans SC, Microsoft YaHei)
**Label/Mono Font:** the system monospace stack, for recovery codes only

**Character:** One humanist sans does everything; hierarchy comes from size, weight 800 and tight negative tracking on numerals and titles. `--font-display` is set to the text face, so changle.ca's Unbounded never appears here.

### Hierarchy
- **Display** (800, `--text-3xl` 40 to 48px, line-height 1.1, -0.04em on the wallet, tabular figures): this month's amount on the front card; its cents (from the decimal point) at `--text-xl`, on the same baseline, so the whole amount is read first.
- **Headline** (800, `--text-2xl` 28 to 34px, 1.1, -0.03em, balanced wrap): a screen's title.
- **Title** (700, `--text-lg` 18px, 1.1, -0.02em): a sheet's heading (`.sub`) and the home's quiet status line ("the vault is open", with a success tick). `--text-xl` (22 to 26px) is the round chart's centre figure.
- **Body** (400, `--text-md` 16px, `--leading`: 1.65 in Chinese, 1.5 in English): running text, fields, buttons (700). Lead lines step up to `--text-lg` at most 30em wide.
- **Body small** (`--text-sm` 14px): hints, secondary lines, notes, the front card's head and totals, field labels (700), link buttons (700).
- **Label** (700, `--text-xs` 12px, 1.1): tab-bar labels, the folded cards' names, badges, the foot. Nothing is smaller than 12px.
- **Code** (700, 18px, system mono, +0.04em): a recovery code, so 0 and O, 1 and l are told apart.

### Named Rules
**The Tabular Numerals Rule.** Every amount that sits in a column or beside another (the front card, spend rows, budgets, goals, the round chart's total) uses `font-variant-numeric: tabular-nums`.

**The Token Size Rule.** Font sizes come only from `--text-*`; line heights from `--leading` or `--leading-tight`. Chinese running text reads at 1.65.

**The One Date Rule.** A day is said in words, never as it is stored (`dayText`: "12 月 1 日", "December 1", the year only when it is far). In Chinese every date has a space on each side of its numbers, whoever wrote it (`spaced` in `common.tsx` for the browser's own).

**The Whole Words Rule.** A sentence of a line or two (the month's story, a finding, why there is something to do) breaks between its parts, never inside a Chinese word: `word-break: keep-all`, falling back to `overflow-wrap: anywhere`. Safari then ends a line at a space only, so the words go through `parted` or `amounts` (`ui/sentence.tsx`), which say after every mark that a line may end there. An amount that ends the sentence stays with the word before it (a no-break space in `i18n.ts`). Two figures that belong to two halves of a sentence (a goal's saved and target) are each kept whole on their line. Long paragraphs break as Chinese does.

**The One Name Rule.** A shop is written the same way wherever it stands: as its statement writes it, marks and all ("Mira's Pizza", never "Mira S Pizza"), the Chinese first and the English quieter after it on a Chinese page (`MerchantName`; `merchantText` where only a string will do). The word for it in Chinese is 商家. A line goes by whom the money went to, never by how it was paid ("Pearbell Grocer", not "Point of sale purchase"); the statement's own words stand quiet under it, on one line where many are listed, and only when they say more than the name.

**The Own Letters Rule.** Every size is in rem, so it follows the letters a person has set; an iPhone's Text Size is asked for and followed (`letters.ts`, up to 1.65 times). Whatever holds words grows with them (the bar, chips, rings). The tabs' names and the largest figures stop where a phone's width does (`--text-tab`, `--text-figure`), and in a narrow list the amount goes under the name (`@container (max-width: 14rem)`). Look at a new screen at 130% and 165%.

## Layout

- **Phone (default):** one column, `--page-max` (560px) centred, `--gutter` (16px) sides (12px under 340px). Blocks are `--gap-section` (24px) apart; inside a sheet, 16px. The open vault's page keeps clear of the bottom tab bar (`--tabs-h` 64px plus the safe area plus 32px).
- **Computer (from 900px):** a 232px rail (`--rail-w`) down the left; the content column starts beside it, up to `--app-max` (1120px). Screens other than the home hold their titles and copy to `--read-max` (760px).
- **Home's second column (from 1180px):** the dashboard splits 1.12fr : 1fr (`.dash-main`, `.dash-side`).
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
**The Lie, Stand, Lift Rule.** Sheets lie, cards stand, a held card lifts. Nothing else gets a shadow; there is no glow around anything (`--glow` and `--shadow-float` are not used). The front card's light is inside the card, made of data, not a halo.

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
- **The more screen:** the other places as rows of one sheet, each its icon in ink on a 36px quiet-grey swatch, its name in ink at 600 with what it is for under it (14px Ink 2; a description, so the button's name stays the place's name), and a chevron in Ink 2 at the end. Two shorter sheets of the same rows follow: what helps us make it better (feedback, the survey, the owner's own page), and the ways out (signing out; erasing, in danger ink). Nothing on it is a loose button or a link of its own.
- **Computer (from 900px):** a white rail down the left with a hairline right edge; every place as a 44px row (14px text, 14px corners); the current place on quiet grey; import loses its fill. Locking and signing out sit at its foot above a hairline.

### The home (`Dashboard.tsx`; Steve's upgrade of 2026-12-21)
One column of cards, each answering one question in the order a person asks it. Every card's heading leads on to its screen.
- **The month** (`MonthCard.tsx`): the front card (white, 24px corners, Card shadow, lit in a corner). "Spent in December", the figure at `--text-figure` with its cents smaller, one sentence that says how it stands against last month by the same day and what made the difference, and the last six months as bars of their categories. The bars are the way to choose a month: a tap, or a finger run along them; the chosen one stands on a faint cobalt spot. Money in and what is left over on one line under it. Two lines are kept for the sentence, so that the bars stay under the finger from month to month.
- **What you have**: the whole, how far it has come since last month's end, and the accounts as small cards in a row (each in its deep colour, with its balance), pushed aside with a finger; from 900px they wrap.
- **Left to spend** (`Ahead.tsx`): one figure, about how much a day, one track (spent, bills to come, to save, left) with its key, and the next pay and bills by their dates.
- **Where the month went**: the five that took the most and the rest as one row; a press opens the lines.
- **Budgets and goals** (`Plans.tsx`): a small ring round each one's sign, its name, and what is left or over, or by how much the bills still to come will take it over.
- **What MoneyLens noticed** (`Insights.tsx`): three sentences, each with its figures in bold, opened with a press and put away with a tick; all of them behind "All n".
- **Account card at the head of its transactions**: the account's own card with its balance, Lift shadow.

### Category swatches (`glyphs.tsx`)
- Every category has a sign drawn for the app on a 24 grid, stroke 1.8, round caps and joins: a house, a bolt, a basket, a bowl and chopsticks, a bus, a bag, a cross, a ticket, turning arrows, a suitcase, a cap, two people, a gift, a shield, a percent, columns, four tiles, a banknote, a heart, a rising line, a plus, crossing arrows, a card, a pie; a category of the person's own has a tag, what is not sorted a tray. Shown in the category's ink on a round swatch of the same ink at 13% into paper: 36px beside a row, 24 and 48 where needed. Signs for no category (the scales, the sprout, the turning arrows) sit on quiet grey in ink.
- The devices and records page draws its own signs the same way (`MARK`): a phone, a tablet, a computer or only a browser for each device (from what it says of itself), and for each record what happened: in, out, a padlock opened, a vault made, a bin, a tick, a download, a key, an envelope, a signed page. A wrong passphrase or recovery code is a warning triangle in danger ink on faint danger; nothing else on the page is coloured.

### Spend rows (`charts.tsx`, `Spend`)
- A row per category: its swatch, the name (600) with the amount (700, tabular) and share, a chevron, and under them a 4px bar in the category's ink scaled to the largest. Rows split by soft hairlines; pressed, the row opens its lines. The home, the overview (under its ring, all of them) and the review draw the same rows.

### The month's line (`pace.tsx`, `MonthLine`)
- Inside the front card, edge to edge, 104px tall, drawn at its own size so its dots stay round: what went out by the end of each day so far as a 2.5px cobalt monotone curve (it never overshoots a day) over a cobalt fill fading from 22% to nothing, last month as a 1.5px dashed Ink 2 line, today a 4.5px cobalt dot with a paper ring in a cobalt halo; the 1st and the month's last day in 12px Ink 2 under it, and a key under the card's line.
- A slider over the days so far (`role="slider"`, its value saying both months' figures by that day). A finger running sideways, the pointer or the arrow keys (Home, End, Page Up and Down by a week) move it: a hairline and the dot follow, a ring marks last month's same day, and the card's label becomes "到 11 月 14 日", its figure that day's running total and its chip the change by then. Letting go, Escape or leaving it brings today back. Up and down, a finger still scrolls the page (`touch-action: pan-y`).

### The month's rhythm (`pace.tsx`, `Rhythm`)
- The month as a calendar (Monday first in Chinese, Sunday first in English), 40-unit days with 10-unit corners, at most 396px wide: each day that has come in one of five depths of cobalt by which quarter of the month's spending days it falls in (none: quiet grey), its number in ink, or paper on the two deepest; today ringed in ink, the days to come only outlined. A "less … more" key under it, and every day's running totals in a table folded under "see daily amounts". One picture with a spoken summary.

### The calendar (`Coming.tsx`; drawn again on 2026-12-22)
- Three parts that say the same thing and answer to each other. **What the account has**: the home's front card with the balance of the account pay lands in as a line, solid as far as its statements and lines go, dotted after that with the pay and the bills expected; a point where something lands (jade for pay, amber for a bill, a ring while it is still to come), a dashed line at zero when it goes below. The figure is the month's end; a finger along the line, or a day pressed, turns it into that day's.
- **The days**: a sheet with a dot or a ring under each day something lands on, today in cobalt on its tint, the day pressed in ink, a day that would fall below zero on the warning tint. Swiped sideways, or stepped through with the same picker as the overview's, the next month's days come in from their side.
- **The list**: what comes next (to the month's end and at least three weeks on), over what has gone by in a fold; a day pressed lists that day alone, each line saying whether it has landed. Only what a statement should have and does not is "not seen yet", in the warning ink, and first in the list; what a statement not imported yet may hold is with what has gone by, and says so quietly. A bill opens its merchant's transactions, and back is the month and the day it was left at.
- Everyday spending is not in the dotted part, so the words over the figure say "after bills", and the ⓘ says the real balance will be lower. From 900px the days stand beside the other two.

### The transactions (`Ledger.tsx`)
- A month is one sheet under its name and what it came to ("12 月", "花了 $2,221.83"). Within it each day is said once, as a heading that stays in sight while its lines scroll by (14px Ink 2 at 600, the day and what went out that day).
- A closed line says no more than its category's swatch, its name (600), its amount (700; money in in success ink), and under them the category and the account. Who filed it, the bank's words, the note and everything it can do wait until it is opened.
- Opened, the category comes first, as tiles (`CategoryPick.tsx`: the seven used most in their usual places, then "more"), the one it is in filled with its ink; then why, a note, and the other ways as plain rows. The pressed line stays under the finger while another closes, and its tiles come into sight over the bar (`lift.ts`).
- Accounts are chips in a row; the one chosen shows its card with its balance.
- What was just done and its undo sit over the bottom bar (`Snack.tsx`), in sight wherever it was done, and go once the page is scrolled on.
- Lines load on by themselves as they are scrolled; the button stays for the keyboard and screen readers.

### The first minutes (`art.tsx`, `App.tsx` `SignedOut`, `Dashboard.tsx` with nothing in it)
- **The home as a picture** (`WalletArt`): the month's card as the home draws it, with its light and six months as bars of their categories, over three account cards fanned behind it. Its amount is dots ("$ ••••"), so nothing on it is anyone's money. It arrives as the home does (`.dash-arrive`): the cards fan out, the months grow. When the home's month card changes, this changes with it.
- **Signed out**: the picture, what it is, the way in, then the demo as a quiet button of the same size (the test is by invitation: whoever has none should still see something); what it does under them, three lines with a sign each. The way in is in sight before any scrolling. From 900px the picture stands beside the words.
- **An empty vault**: how to begin, numbered one to three, with the button that begins it clear of the tabs, and the demo; the picture under it, as what it comes to.

### Agreeing first (`Consent.tsx`)
- What using it means, said first, is four lines each with its sign on a quiet swatch: a padlock, a key, a magnifying glass, a person. Then a box for each thing agreed to, "agree to all" over them; the way on stays in sight at the bottom while the page scrolls.

### Ask (`Ask.tsx`, `Answer.tsx`)
- A sheet from the bottom on a phone, a dialog on a computer: the question's field, and under it six things worth asking of this book today, each a row with its sign. On a phone the keyboard does not come up by itself: most questions are asked with a tap.
- **The answer is the home's own month card**: the question said back in a few words over the figure ("上个月外食花了"), one sentence on how it stands, then the picture that fits, and only one: where it went (spend rows), months (columns to choose between, a dashed line for the mean), two or three amounts against each other (`.ask-sides`: the one asked about in full ink, the others at 34%), the lines with a tile for each day, accounts, budgets, goals, what is due. A name, a month or a day can stand where the figure does (`.ask-word`).
- **What is still to come** (the month's end, after a bill, the lowest day): the calendar's own dotted line from today to that day (`.ask-course`), with one point, on the day the figure is of (in danger ink below zero), then the first five of what lands by then. The words begin with the answer ("够。", "Yes."), and say that everyday spending is not counted. The button opens the calendar on that very day.
- The button at its foot opens the lines, or the screen the answer is from.
- **What to ask next**: up to three questions as white chips, each about what was just asked. What the question was narrowed to stands after them in faint cobalt, each with a ×, only when there are two or more.
- What it did not understand it says, naming the word. It never answers part of a question as if it were all of it.
- A category's name in the middle of an English sentence is in small letters ("mostly subscriptions"), one the person named as they wrote it (`inSentence`).

### Rules and names (`RulesNames.tsx`)
- Two sheets of lines, a rule or a name each: its category's swatch (a tag for a name), the words tidied, and under them what it does in facts ("外食 · 分好 12 笔"). A rule opens in place to the category tiles the transactions have, with taking it away under them; a name has a bin at its end. What was done, and its undo, sit over the bottom bar.

### Quick sort (`Sort.tsx`)
- The lines nothing has filed (no choice, rule, name or dictionary word; not a split, not a move between the person's own accounts), one at a time, newest first. On the home under the wallet, and in the transactions under the count, a row says how many (the tray's swatch, the count at 700, why it matters at 14px Ink 2, a chevron); pressing it lays the quick sort over the screen, with the transactions as the current place.
- Over the line: what was just done and how many are left (the done thing in ink at 600), and a 4px line in cobalt filled as far as the filing has come.
- The line is on a card of its own like the recovery code's (paper, `--shadow-card`, the wallet's light in a corner: periwinkle, then the chosen category's gel): its day and account at 14px Ink 2, what it is at 22px 800, the bank's words under it when its name is another, its amount at 28px 800 (money in in success ink), its note. Skip and undo sit right under it as small quiet buttons.
- The categories follow as the ledger's chips, in groups by kind with a 12px Ink 2 name over each: money out offers spending first, then transfers, then income; money in offers income first. One press files it.
- Filed, the card shows the category as a chip, and a sheet asks whether lines with the same words should always go there, listing first which earlier ones would change (four, then how many more) (CLS-2): "Always file these here" (ink) or "Just this one" (quiet). Kept, the lines it files leave the queue at once, and the line over the card says how many went with it.
- From one line to the next the card leaves to the left and the next comes in from the right (32px, faded, `--dur-enter`; View Transitions, none with reduced motion), and the next line's name takes the focus.
- At the end, the saved screen's tick that draws itself, "All filed" and how many were filed and rules kept; what was skipped can be gone over again.

### Erasing (`Erase.tsx`)
- While an erasing is asked for, under its notice: how long is left to call it off, as a line of its days (a 4px mark each, seven or as many as it was put off to, those gone by in warning) and in words at 14px ink 600 ("7 days left to call it off", or "Less than a day left").
- The erase screen counts what goes, as the Privacy page counts what is stored (the same six tiles), before it offers the exports.

### A month in review (`Review.tsx`)
- A month gone by, told: reached from the home in a month's first week (a row like the quick sort's, the calendar's sign: "November in review", what it says under it) and from the overview's button for any month gone by ("See October in review"); a list of the months gone by chooses another. Read-only, like the overview.
- The cover is the wallet's own card (paper, `--shadow-card`, its light the month's categories), the month's name at 14px Ink 2, "Spent in November" and the home's figure at 36px 800 with its cents smaller, the month before set against it in the home's chip (danger when more, success when less), and money in and left over on one line under it. It rises in as the wallet does, its light last.
- Then sheets, coming in a moment after the cover: where the money went (the home's list, five at most, and how much the three largest took), what was unlike the three months before (each as an insight card: its swatch, how far off, the two amounts as bars, the words; or that every category was about as usual), its days (the home's rhythm calendar, no day marked today, then the busiest day and the days nothing was spent), the budgets as they are set now against it, and what is paid on a schedule.
- With reduced motion nothing rises or fades.

### Importing (`Import.tsx`, `Many.tsx`)
- Three steps as lines over the screen (file, check, save). One file is read and previewed line by line. Several at once, or a file with several accounts in it, are a list: under each account (its card's colour, its name) its statements, oldest first, each with the days it covers and at its end what is new in it. One with something open says what in warning ink, with an amber "Check" pill; one that could not be read is named, with why in danger ink; one saved has a tick.
- The button that saves stays in reach over the bar, however long the statement or the list (`.import-go`).
- Saved: a tick in a ring that draws itself, in success ink on success at 12% into paper; how many statements and lines; and a sheet of what came in by category, the largest first (five at most). When the save is unsure or did not happen, only the words.

### Setting an amount (`Stepper.tsx`: budgets, goals)
- − and + (56px, held they keep going) on either side of the amount, which can also be typed; the steps are round for its size (`src/app/steps.ts`). What it means is drawn at once: a budget's bar, what is left to save and how much a month.
- With nothing set yet, one press sets a first set from the last three months, and one press takes it back.

### The overview (`Overview.tsx`)
- At its head the home's own front card with the month's line on it (`pace.tsx`), run along with a finger; then the ring with the home's spend rows under it. Pointing at a row or a segment thickens the segment, and the category's name, amount and share replace the total in the ring's middle; pressing it opens the lines. Charges that come again, merchants and the money flow follow; beside the flow every name is told whole, on two lines when it needs them, each side only as wide as its names. From 900px it is two columns.

### The year report (`Report.tsx`)
- Told first: what was kept, money in and out, and the twelve months as bars to pick from, with the facts in words under them. Then each category with its twelve months as small bars, opened into its months. The wide table is folded under it on a phone and open from 900px; a year still running goes as far as this month; its figures all end on one line, those that open something too; it still prints alone.

### What you have (`WorthDetails.tsx`)
- One card with a line to run a finger along (each month's end, and how far it has come since), then every account with its balance; the balance field and the box that counts an account are behind the account's own pen.

### Goals (`Goals.tsx`)
- A goal's row fills from the bottom to how far it has come, its top a gentle wave, in success ink at 9% into paper, rising into place when drawn; its ring and words over it.

### What the records show (insight cards)
- Each insight a white sheet of its own, 20px corners: its sign (or the category's swatch), its figure large (`--text-xl`, 800; danger ink up, success ink down), and for the ones that set two amounts against each other, both as named bars; the sentence under them. Side by side and snapping under the finger on a phone, the row scrollable from the keyboard; two to a row beside the wallet on a wide screen.

### Devices and activity (`Devices.tsx`)
- The device in hand comes first, with its amber badge and no "last used" (it is now). Signing another out stands beside it, and under it where the letters are large for the page.
- What has happened is grouped under its day (14px Ink 2 at 600), each line its sign, what it was, the time and the device. The latest ten, then a button for the rest: whoever comes to look is after something recent.

### The survey (`Survey.tsx`)
- Every question is optional and answered with a tap: a sheet each, its answers as chips (`aria-pressed`; pressed again takes the answer back), 0 to 10 as two rows of six and five. What helps the app most comes first (what is wanted, whether they would recommend it, the price), about the person last.
- How many are answered, out of how many, and the button that saves them stay in reach at the bottom of the screen.
- The invitation is the last thing on the home, under everything that is the person's own; it comes late, and there it moves nothing. Sent, the questions give way to the tick that draws itself, a thank-you and a way back; so does the feedback form.

### The owner's page (`Owner.tsx`, `Research.tsx`, `bars.tsx`)
- Four figures first, then what people wrote, for that is what can be acted on; then usage, where people came from, the survey and the statistics.
- **Named bars** (`BarList`): a name, its figure at the end of the line and a bar under them as long as its share of the largest, in cobalt or the category's ink. What nobody has used is one sentence, not a row of zeros. Whole tables and day-by-day counts are in a fold.

### Charts
- The home's six months are bars split by category, the chosen one at full strength and the rest at 32%; the year report's months pair income (success ink at 26%) and spending (cobalt). The pace chart draws this month as a 3px cobalt line and last month as a 2px dashed Ink 2 line. The round chart uses 20px category segments on a quiet-grey track with the total in its centre.
- Budget and goal meters are 8px pills. A budget uses the category ink until spending runs ahead (amber) or exceeds the limit (danger). An ink tick marks today's expected spending. Over budget, a paper notch separates the budget from the excess in lighter danger ink (78% into paper). A goal has a notch at each quarter and its share beside its name. Figures and labels convey the meaning of each colour. Bills still to come this month are a lighter piece after what is spent, in the same ink; where they go past the budget, the notch is there before they do.

### Motion
- Durations are tokens: enter 200ms, exit 150ms, emphasis 400ms, and a card's move `--dur-card` (0.85 of emphasis, 340ms), all on `--ease-out` (`cubic-bezier(0.16, 1, 0.3, 1)`). A screen arrives with a 200ms fade and a 12px rise (`--motion-shift`).
- The wallet moves through the View Transitions API (`move.ts`): the front card moves as `wallet-front`, the first eight account cards as `wc-0` to `wc-7`, the navigation as `nav`; the page itself cross-fades over 200ms. Where the browser cannot, or the person asks for less motion, the change is made at once.
- **What belongs to the app stands still while screens change** (`motion.ts`): the tabs (`nav`) and the pill at the top right that says all is in step (`synced`) go from one state to the next at once, never faded; Safari shows a faded bar as an empty strip. A page that comes in covers all of the one it comes over, however short it is. A sheet comes up over the screen as it is: its button says it is on its way (`aria-busy`, dimmed), and nothing is drawn in its place meanwhile.
- **The one authored moment:** the first time the home is drawn after the page opens, the wallet comes together (`.dash-arrive`, taken away after 1.6s): the front card rises, the account cards come down behind it one after another, the figure's characters rise in turn, the month's line draws itself and its fill, last month and today's dot follow, the light comes up and the bars of where the money went grow. After that the home is simply there.
- **Figures** (`figure.tsx`): a character that comes in place of another rises into it (drops, when the figure went down), with a little blur, over 400ms; the rest stay still. Read aloud, the figure is its plain text once.
- The stylesheet ends with a `prefers-reduced-motion: reduce` block that stops every rule that animates or transitions (the arrival, the figures, the nav pill, the home's stepping back, the view transitions, the button press).

## Do's and Don'ts

### Do:
- **Do** take every colour, font size, corner, shadow and duration from `tokens.css` via `var(--…)`; a new colour is a `color-mix(in oklab, …)` of two tokens in the palette block; a shadow is a `--shadow-*` or an inset 1 to 2px ring of a token; a duration is a `--dur-*` or a `calc()` of one.
- **Do** keep colour inside data: charts, swatches and the account cards. Text stays ink.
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
