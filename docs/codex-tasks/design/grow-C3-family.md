# grow-C3: 全家模式 · Family mode, one switch that keeps the party kid-friendly

**Why:** the upgrade plan's bar is "simple enough for a primary-school kid", but six of our games are drinking
games. Family mode is one switch that hides them, swaps drinking for a light penalty everywhere else, and marks
what the whole family can play. It also backs the plan's Lunar New Year push (年夜饭 with the family, 2027-02-06).

**Files (the only ones to change):**
- `site/src/games/registry.ts`: a new optional field `family?: true` on `GameMeta`, set on these games and no
  others: `draw` 你画我猜, `undercover` 谁是卧底, `postit` 额头便利贴, `drama` 戏精大赏, `tune` 猜歌名,
  `limbo` 林波舞, `freeze` 木头人蹦迪, `dance` 一起跳, `dj` 打碟, `hangon` 抓紧了, `trip` 到此一游,
  `euchre` 尤克牌, `hide` 藏在人群里, and 一本正经 (slug `in-all-seriousness`; use its id).
- `site/src/store.tsx`: a persisted setting `family: boolean` (default false) with `setFamily`, saved like the
  other settings; while it is on, `customPenalty` acts as 表演一个小节目 · Do a little performance whenever the
  player hasn't set their own, so every game that has a `howCustom` text shows it instead of its drinking text.
  Turning family mode off restores exactly what the player had.
- `site/src/i18n.ts`: the new words (Chinese and English) with their own keys.
- The switch, in two places: the settings sheet (look for where 语言 and 声音 live) and a chip at the top of the
  party board (`site/src/home/PartyTab.tsx`) that reads 全家模式 · Family and shows on/off. One line each.
- The board (`site/src/home/PartyTab.tsx`, and the search/filter code it uses): with family mode on, games
  whose `category` is `drink` are not shown, the `family` games show a small 全家可玩 · All ages badge (from
  `site/src/ui/`), and an empty filter result says so plainly.
- `site/src/games/TruthDare.tsx`: with family mode on, only its mildest level (温和) is offered. One condition
  where the levels are listed; nothing else in that file.
- Tests next to the existing ones for the board and the store.

Not `games/`, `tools/`, `worker/`, other games' files, `tokens.css` (use existing tokens), or the router.

**Branch:** `codex/grow-c3-family`, from main. **Command:** in `site/`: `npm ci`, `npx tsc --noEmit`, the tests
`.github/workflows/site.yml` runs, `npm run build`, `npx tsx scripts/budget.ts` (the home page's first
download may grow by at most 0.3 KB gzip; say the number in the PR).

## Done when

- At 390x844 in Chinese and English: the chip turns family mode on; the six drinking games disappear from
  the board; the family games carry the badge; 真心话大冒险 opened by its link offers only 温和; a game with a
  `howCustom` text shows the penalty wording, not drinking; turning it off brings everything back as it was,
  including a custom penalty the player had typed before.
- The setting survives a reload.
- Screenshots of the board with family mode on and off in the PR. If a screen in the CI's 40 screenshots
  changed on purpose, add the `update-screenshots` label and name the screens.
