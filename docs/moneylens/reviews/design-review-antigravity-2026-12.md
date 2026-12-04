# Design review: the whole app, by Antigravity (round five)

Asked for by Steve on 2026-12-03 ("make it more professional, at least 300% better"). The outside look came from
Antigravity (Google, Gemini models), in its desktop app on Steve's computer. It read the demo at
money.changle.ca/demo at phone and computer widths; no real data was shown to it. Claude Opus 5.5 checked each point
against the code and the screens, then did the work or handed it to Codex. This file keeps what it found, in our
own words, and what became of each point.

Nothing here touches sign-in, sessions, encryption, sync or permissions, so no second review was needed (SEC-9).

## What it said to keep

The privacy wording, the bilingual voice, the palette and glows, figures in tabular numerals with the year report's
layout, and the tap targets with the quick sort.

## Its fifteen points, most important first, and what was done

| # | Point | Done |
| --- | --- | --- |
| 1 | Selects showed a second arrow and the value sat high | `-webkit-appearance: none` (#1251). The value's height could not be checked without Safari. |
| 2 | The demo's note took about 170px on a phone | One slim line: a "Demo" tag, a shorter sentence, an arrow to the about page (#1251) |
| 3 | The tab bar: Import's filled pill looked chosen everywhere | The current place is the one dark pill; Import has an accent tint when not chosen (#1251) |
| 4 | On a computer, screens sat at the left of a wide column | Screens stand in the middle; the overview and year report are 1040px wide, the overview in two columns from 1180px (#1251) |
| 5 | The home might be wider than a phone | It was, in the demo: 4 to 36px, from a budget's long status kept on one line (it ran over the category's name) and the home's side column taking the width of its widest line. Both fixed, checked at 360 and 390px in both languages (round five, part three). |
| 6 | Privacy's counts broke "Transactions" inside the word | Two to a row under 480px, never broken inside a word (#1251) |
| 7 | Budgets: over-budget bars, and long "last three months" words | "3-month average" (#1251). The bars were left as they are. |
| 8 | Sorting said "0 left to file" with one skipped | Both numbers while something is skipped (C37, #1248) |
| 9 | English plurals ("1 lines"); names in both languages; where a category came from | Plurals (C37, #1248). Tidy names with the statement's words below (C36, #1242). The provenance pills were left. |
| 10 | Chart and heatmap contrast; donut and rows highlighting each other | The rhythm calendar's light steps and the year chart's month bars are stronger (#1265, round seven); a tap or a key on a row lights its part of the ring (round seven), as hovering already did |
| 11 | The period picker; the year report's method note; a cue that the table scrolls | Method note folded under "How the table is counted" (#1251). The table already had a shade at its edge. |
| 12 | Transactions: where "Enter a line" sits; duplicate buttons; the editor's footer | The add button joins the filters; the duplicate buttons sit side by side (#1251) |
| 13 | Import: a step indicator; "Don't save" and "Choose another account" as links | Quiet buttons instead of links (#1251). No step indicator. |
| 14 | Two back arrows stacked on inner screens | The back is a round button level with the title, and left out where the navigation shows the place (#1251). Its eyebrow idea was not taken. |
| 15 | The home hero's small print; recessed KPI tiles | Part one: the sync mark, tabular figures, the brand mark (#1243) |

Part one (#1243) had already done the quieter chrome: the sync line became a small mark at the screen's top right,
every figure in tabular numerals, the brand mark in the bar, and the ledger's and overview's pickers tightened.

## Left for a later round

Done since: the period picker (11), the import steps (13), the source tags (9) in round six (#1265); the chart
contrast and the ring lit from its rows (10) in round seven. Looked at again and left as they are: the ledger
editor's footer (12: its actions sit right under what they change) and the over-budget bars (7: the part past the
budget already shows in its own lighter ink).
