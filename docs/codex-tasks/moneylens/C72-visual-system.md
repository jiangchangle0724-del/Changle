# C72: a calmer, clearer look (bar, titles, colour meaning, help text)

Round 5 starts here, after round 4 (C67 to C71) is merged.

Claude looked at all 122 screenshots of the app walk. Its notes are in `docs/briefs/moneylens.md` (2026-12-20 04:15Z). The app is tidy but looks like a generic web app:
- the same three things in the bar on every screen;
- colours that mean nothing (Pay and Housing share the same red, because `categoryClass` wraps at 17);
- grey explanations under nearly every chart.

This card fixes the system. C73 and C74 apply it to Transactions and the home.

## Before you start

Read `AGENTS.md`, `docs/DESIGN.md`, `docs/briefs/moneylens.md` and `tools/moneylens/README.md` (the bright theme is Steve's call) first.

Other cards run at the same time:
- put i18n and CSS next to the related ones;
- merge `origin/main` before the PR.

One PR on branch `codex/moneylens-c72-visual-system`.

## 1. The bar (`TopBar` in `web/app/ui/common.tsx`)

- **Installed app** (C62's `standalone()`): no "‹ 工具 / Tools" link, since there's no site to go back to. Keep the mark and the name.
- **Language.** The language switch moves to 更多 / More, as a "语言 / Language" row with a two-way switch. It stays in the bar only on the signed-out and consent pages, where a newcomer needs it.
- **Height.** The bar takes no more height than the safe area plus 44px.

## 2. Large titles

Screen titles (流水, 预算, 目标, 看板, 年度报告, 月度小结, 分一分, 设备和记录, 更多 and the rest) become large titles that settle into the bar as the page scrolls past them, like iOS:
- **Behaviour.**
  - Use an `IntersectionObserver` on the title, not scroll handlers.
  - The small title fades in centred in the bar.
  - With reduced motion, it swaps at once.
- **What stays the same.**
  - `Title` keeps taking the focus.
  - The back button stays where it is.
  - Long English titles shrink to fit rather than wrap.

## 3. Colour that means something (`web/app/ui/category.ts`, the category rules in `styles.css`)

- **Explicit colours.** Give every built-in category its own colour in a table, not `index % 17`. Unknown or custom categories hash into the same table.
- **Kinds.**
  - Income in greens and teals (Pay the strongest).
  - Transfers in a neutral slate.
  - Spending spread over the remaining hues.
  - Housing, the biggest and most routine, in a calm blue or indigo.
- **Red and coral** are reserved for warnings (over budget, spending above income, a bill before the money is there). No category uses them.
- **Contrast.**
  - Marks: 3:1 against the panel.
  - Text: AA. Category-coloured text uses the darker ink of its colour.
- **Charts follow.** The donut, the flow chart (C64), bars, meters and the wallet strips all follow, since they ask `categoryClass`.

## 4. Fewer explanations in the way

- **Find them.** Find every grey explanation under a chart or list (`class="hint"` paragraphs that explain rather than instruct). Examples:
  - "空心点表示记录不全…";
  - "进度条上的竖线…";
  - "点开一笔就能改它的分类…".
- **ⓘ instead.** Put each behind a small ⓘ button next to its heading (48px tap area, `aria-expanded`). It opens the same words in a popover, or in a sheet on a narrow phone.
- **Keep** a hint that tells the person what to do next, and every legal or privacy text, as they are.
- **Write it down.** List the moved texts in the PR.

zh and en, tokens only, 48px.

## Tests

- **Unit.**
  - `categoryClass` gives each built-in category a different class, and none of the reserved warning colours.
  - Pay and Housing differ.
- **Browser walk.** `scripts/check-app.ts`:
  - standalone: no Tools link;
  - the language row in More switches both ways;
  - a large title settles into the bar after a scroll;
  - an ⓘ opens and closes with the keyboard and the back button.
- **Checks.** The usual ones, axe, and the size budget. This changes many screens on purpose: label `update-screenshots` and list the screens in the PR.
- **Records.** Leave the brief, status and card index to Claude.
