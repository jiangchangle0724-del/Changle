# C74: the home and the charts, polished

After C68, C69 and C72 are merged.

Read `AGENTS.md`, `docs/DESIGN.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` first, and look at the screenshots in C68's, C69's and C72's PRs.

One PR on branch `codex/moneylens-c74-home-charts`.

## 1. The home's head (`Dashboard.tsx`, `common.tsx`)

- **Heading.** "保险库打开了 / Vault open" is a status, not a title. The home's heading becomes:
  - the month;
  - a short greeting by time of day ("晚上好 / Good evening");
  - the demo word, in the demo.
- **Lock state.** It moves into the sync chip:
  - an open lock and "已同步";
  - a closed lock when locked.

## 2. 你有多少 / Net worth (`Worth.tsx`)

- **The line.** Draw the 12-month line only where the months are known. A missing month is a gap on a thin dotted baseline, not a row of hollow dots.
- **The legend.** "空心点表示…" goes behind C72's ⓘ.
- **When there's little data.** With two or fewer known months, show the figure and the change, without a line.

## 3. The charts

- **The donut (`Ring`).** Use the C72 colours. In the centre:
  - the total, large;
  - the month and "支出 / Spending", small.

  The selected segment lifts slightly.
- **The flow chart (C64, `MoneyFlow`).** At 390px it uses only the middle 40% of the width, so the ribbons are thin.
  - Put the side labels above and below the ribbons, or in narrower columns, so the ribbons get most of the width.
  - Make the middle pool less pinched.
  - Colour each income ribbon with its income colour, and "Kept" with a calm green.
- **The wallet card.** The iridescent gradient is the brand: keep it, but make it subtler and less rainbow-like. Use the card's own palette, with a fine grain or soft light rather than five hues.

## 4. Empty and first-run states

The empty home, budgets and goals each get one clear next step and a small illustration in the app's own style, the cards and lines already used. Remove repeated explanations.

zh and en, tokens, 48px, reduced motion.

## Tests

- **Unit.**
  - The greeting by hour, at the edges.
  - The net-worth line skips unknown months.
  - The flow layout uses at least 70% of the width at 390px.
- **Browser walk.** The demo home, Overview and the empty home in zh and en.
- **Checks.** The usual ones and axe; label `update-screenshots` and list the screens.
- **Records.** Leave the brief, status and card index to Claude.
