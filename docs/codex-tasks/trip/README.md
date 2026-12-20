# Task cards for Codex: 到此一游 · Been There, Bought That (`games/been-there`)

The plan behind these cards is in `docs/briefs/trip.md` (the 2026-12-19 entry: what Steve asked for,
what was measured, the order of the work). The rules every card follows are in
`games/been-there/DESIGN.md`; read its "3D" part, `games/been-there/README.md` and the files a card
names before starting.

Always:
- Node 22, in `games/been-there`: `npm ci`, then the card's command. `npx tsc --noEmit -p .`,
  `npx tsx --test tests/*.test.ts` and `node scripts/build.mjs` pass before the PR. Paste the output
  into the PR, with the pictures and numbers the card asks for.
- Only the files a card names. Don't touch `src/engine`, `src/room`, `src/server`, `wrangler.jsonc`,
  secrets, `site/`, `tools/` or another card's files. If a card seems to need one of them, say so in
  the PR instead.
- The game's rules and the 2D board don't change: 3D is a way of drawing. With 3D off (the setting,
  reduced motion, a light phone, a test robot without `bt.w3d` = "1") every screen is as it is today.
- Free assets only, and nothing of Hasbro's: no Monopoly art, names or layouts.
- Everything a player reads exists in Chinese and English. Colors come from the game's own tokens.
- A browser a script drives draws in software, a tenth of a second a frame or worse: tests check
  where things are and what is drawn, never how long a frame took.
- No new dependency without saying why in the PR. `world3d.js` is loaded after the game is up: say in
  the PR how many KB (gzipped) the card adds to it.

| Card | What | Files |
| --- | --- | --- |
| [T1](T1-board-print.md) | The 3D layer draws the board's face itself (done, #1702; on by default since #1722) | `src/client/world3d/print.ts` (new), `main.ts`, `ui/World3D.tsx`, styles |
| [T2](T2-town-instances.md) | Houses and hotels as instances, one dust pool (done, #1695) | `src/client/world3d/town.ts` (new), `main.ts` |
| [T3](T3-walks-with-weight.md) | Every walk a stride (other teams' too), a traveler with weight (done, #1738) | `src/client/stride.ts`, `world3d/gait.ts`, `main.ts`, `RoundBoard.tsx` |
| [T4](T4-ride-camera.md) | The move's camera looks ahead and feels the landing (done, #1734) | `ui/Ride.tsx`, `ui/rideCam.ts` |
| [T5](T5-board-at-night.md) | The board at night: street lamps round the ring, lit windows, glowing pins (done, #1789, by Claude: Codex was out of usage) | `world3d/night.ts` (new), `town.ts`, `pins.ts`, `main.ts` |
| [T6](T6-money-on-the-board.md) | Money changes hands on the board: coins fly from payer to receiver (done, #1792, by Claude) | `world3d/coins.ts` (new), `main.ts`, `World3D.tsx`, `Moments.tsx` |

What to send Codex, one card at a time:

```
按 docs/codex-tasks/trip/T1-board-print.md 做。先读 docs/codex-tasks/trip/README.md 和卡上点名的文件。
只改卡上写的文件和测试，跑卡上的命令通过后再开 PR，PR 描述里贴测试输出、卡上要的图和数字。
```
