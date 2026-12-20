# grow-C12: the recap poster's AI line

> **Built by Claude (2026-12-20)**, after Steve's「可以」: Codex was out of usage until 12-26 and
> WorkBuddy's model key failed. This card records what was built, for the next change.

**What players see:** the tally (这局小结) offers 让 AI 点评一句 once someone has taken a penalty and the
AI is on. The line shows under the list (AI 点评，会印在战报上), 换一句 asks again, and the note says how
many free AI uses are left today. 分享战报 prints the line above the scoreboard, in both languages.

**Privacy:** names never leave the phone. The phone sends the game's two names, whether penalties were
drinks, 全家模式, and the counts in order (most first); the AI writes slots like `{A}` and the phone
puts the names back.

**Server (`site/worker/ai.ts`, `hub.ts`):** `POST /ai/line` → `{line: {zh, en}, left}` or `{off}`.
Shares `gate()` and `ask()` with `/ai/cards`: the key, the monthly cap, one call per player at a time,
a use from the same three a day only on success, cost recorded either way. Body: `game {zh ≤ 12, en ≤ 32}`,
`drinks`, `family`, `counts` (2 to 8 integers 0 to 999, never rising). Forced tool `write_line`,
`claude-haiku-5-5`, 300 tokens, asked for zh 12 to 24 characters and en 30 to 60. `checkedLine` reads ｛A｝
or { a } as {A}, then keeps a line only if zh is 4 to 48 characters and en 8 to 140, each uses at least
one slot and only the table's slots, no other braces, nothing in `BLOCK`, and for a table that didn't
drink (its own penalty or 全家模式) nothing in `FAMILY_BLOCK` or `DRY`. A refused line gets one more try
(the first live calls failed 2 of 3); both costs are recorded, the use is taken once.

**Phone:** `site/src/games/recapAi.ts` (`useRecapLine`, `fillLine`), `GameTally.tsx` (button, quote,
note), `recapPoster.ts` (`quote`: 150px above the rows; the game's name and cards fill what's left).

**Tests:** `tests/ai-line.test.ts` (check job): no key, bad tables, exactly what's sent, bad answers take
no use, dry tables, the shared daily limit. `tests/recap.test.ts --screenshots` (visual job): with the
AI on, the zh pass asks for a line, sees the names filled in and checks that no name was sent; the en
pass has no AI and no button.
