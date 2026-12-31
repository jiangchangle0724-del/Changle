# 藏在人群里 · Hide in the Crowd

A party game on [changle.ca](https://changle.ca), played with everyone's own phone. Each player
steers one person in a crowd of 18 passers-by the computer walks around. Walk like them and
nobody can tell it's you; spot a rival and punch: a hit scores, and a tagged player gets up in another
body somewhere else in the crowd. Hit a passer-by and they go down, you stand there dizzy where anyone
can hit you, and your fist is sore for a while (longer each time in a row). First
to 5 tags, or the most tags after 3 minutes. Twice a round a player can distract everyone: a
passer-by across the crowd throws a punch at nothing. The round ends in a penalty: whoever got spotted most
takes a sip. A big screen (a TV or a computer) shows the whole crowd and never marks who is human.
Four 3D arenas: Vancouver Seawall Park, a Vancouver transit hall, a courtyard theatre (where now
and then the stage counts three, two, one and the whole crowd punches at once), and the Richmond
Night Market, where tasting all four stalls scores 2 but lights each stall up for everyone, and
where now and then someone throws firecrackers into the crowd: everyone gets clear, and a player
who doesn't is knocked down for all to see.
2 to 20 players, eight in a round and the others tricking them, in turns; Chinese and English.

How it looks, where the art comes from and what a design change has to keep: [DESIGN.md](DESIGN.md).

## How it sits inside changle.ca

* **It starts from a table.** On changle.ca the host picks 藏在人群里 from a table's games. The
  host's phone asks this Worker for a room by itself (`POST /hide/api/rooms` with the table's code
  and the table's own penalty; the room keeps that phone its host for 90 seconds), and every phone
  at the table and the table's big screen go in by themselves:
  `changle.ca/hide/r/<room>?table=<table>` and `changle.ca/hide/tv/<room>?table=<table>`. Names and
  language come along (same site, same storage). A seat that only watches gets a button to the
  game's big screen. Players join with the table's code, as for any other game.
* **It goes back to the table.** Any phone's back button (in a round, the menu's 回到这桌) goes back
  to the table (the game stays on there, with "back to the game"). When the host goes back (after a
  question), the game ends: every phone and the big screen follow by themselves, and the table's
  host closes it there, so everyone lands in the table's lobby. (Whoever is the table's host by
  then: a seat that stayed at the table takes the role over when the host has been away a while.)
* **One phone:** the game card's one-phone button opens `changle.ca/hide/practice`, one player
  against computers: 闯关, thirty-two levels on a map (`?level=5` on the address starts one at once;
  the stars are kept on the phone), 今日一关, a level a day that's the same for everyone, or free play,
  what to play and the four places (`?arena=market` starts 混战 there at once,
  `&play=gauntlet|hot|crown|statues` something else).
* **`changle.ca/hide/today`** opens on 今日一关. It's a link to send to anyone: a time sent to a friend is in
  it (`?c=`), and a chat shows whose it is to beat.
* **Addresses.** The Worker answers `changle.ca/hide` and `changle.ca/hide/*` (the routes in
  `wrangler.jsonc`); the rest of changle.ca is the site. A bare `/hide` leads to the game's card on
  the site, `/hide/tv` to the site's big screen.
* **The site's side** (the game's card, opening it from a table, the big screen's button, the way
  back) is in the site's code: `src/party/hide/`, the stand-in rules in
  `src/shared/engine/games/hide.ts`, and its test `tests/hide.test.ts`.

## What's where

| Folder | What it is |
| --- | --- |
| `src/engine` | The rules of a round: the crowd, movement, punches, tags, the tagged player slipping away, the round's penalty (`index.ts`), and the other ways to play (`modes.ts`). Pure, shared by the server, the tests and the browser. |
| `src/room` | One game room: who's in it, the host, the lobby (what to play, votes, the penalty switch), the round, 淘汰挑战赛 (`gauntlet.ts`), the computers in empty places (`computers.ts`), the result, and what each phone or big screen is shown (never who is a player). No networking inside. |
| `src/server` | The Cloudflare Worker. Each room is one Durable Object that moves the crowd 20 times a second during a round. In the lobby it only passes the warm-up's sticks and punches on to the big screen, whose page walks that crowd itself (`src/client/playground.ts`). |
| `src/client` | The pages: phone screens, the big screen, practice, credits; Chinese and English. |
| `src/client/art` | The art: the crowd (sculpted by `tools/people`), the four places (built by `tools/places`), the lobby's pictures and the announcer's lines. Ask for a file with `art("name")` (`base.ts`): its address changes with the file, and phones keep it for a year. See DESIGN.md. |
| `tools/places` | The scripts that build the four places: `python3 tools/places/build_places.py` (half a minute), then `node tools/places/pictures.mjs` for the lobby's pictures. |
| `tools/people` | The scripts that sculpt the crowd. |
| `tests` | Unit tests (Node) and browser tests (`tests/e2e`, Playwright). |

## Run it on a computer

```sh
npm ci
npm run dev          # builds, then serves the game at http://localhost:8787/hide/
```

`npm run dev` runs the game by itself (`STANDALONE=1`), with its own start page: open
http://localhost:8787/hide/ in two browser windows, open a room in one and join it from the other.
From a phone on the same Wi-Fi: `npm run dev -- --ip 0.0.0.0` and the computer's address on port
8787. With a changle.ca table: run the site (`site/README.md`) with this game on port 8797
(`npx wrangler dev --port 8797 --var STANDALONE:1`; the site's `/hide` is proxied there), then
`python3 scripts/hide_test.py` in `site` plays the whole hand-off.

`?fps=1` on a room's address shows the frame meter (for a real phone), with the line to the room:
its round trip and how late the latest frames came (`DESIGN.md`, between frames); `?flat=1` draws
the flat arena instead of 3D; `?hour=0` to `1` holds the light at one hour of the round.

## Check it

```sh
npm run typecheck
npm test             # rules, room, privacy, penalty, the crowd, practice's rivals, the levels, the day's, the people,
                     # design tokens, strings, art budgets
npm run test:e2e     # phones and a big screen in Chromium: joining, a round, a tag, the penalty,
                     # the big screen hiding the players, the hand-off from a table, practice, the levels, the day's
```

GitHub runs all three on every push, in Chromium and WebKit (`.github/workflows/hide-crowd.yml`).
Locally, `E2E_PORT` picks the test server's port and `PW_CHROMIUM` a Chromium already on the
machine. Each browser test closes the phones and screens it opened (the `test` in
`tests/e2e/helpers.ts`), so write new ones with that `test`.

A page that breaks on somebody's phone tells changle.ca by itself (`src/client/oops.ts`); Steve sees it in
the back office (数据 · 出错). `node scripts/where.mjs "<a line of the stack>"` gives the line of the source: check
out the commit it names first.

## Put it online

Cloudflare builds and publishes the game on every merge into `main` once the repository is
connected (below). From a computer instead: `npx wrangler login`, then `npm run deploy`.

**Cost:** nothing on the plan the other Workers use (the free plan; `tools/events` and
`games/party-server` run there too). A room is one SQLite Durable Object, which the free plan
allows. During a round the room keeps the crowd in memory and stores only what changes (a join,
a vote, a tag, the end of the round): a 3-minute round costs about 40 writes and, with four
players, about 600 requests (each player's stick counts 1 request per 20 messages). The free
plan's daily limits (100,000 requests, 100,000 writes, 13,000 GB-s) cover about 150 such rounds a
day. 淘汰挑战赛 (about ten minutes) counts as three of them; it stops by itself when nobody's left in
the room. Playing alone costs nothing: practice runs in the page.

### 第一次接上 Cloudflare（Steve 做一次）

这个游戏是一个新的 Worker，名字 `hide-crowd`，要像随便、到此一游一样接到 GitHub：之后每次合并进 `main`，Cloudflare 自己构建、上线。先做这一步，再合并这个改动（不然首页的卡片点进去，`changle.ca/hide` 还没有东西）。

1. **新建 Worker。** 打开 Cloudflare 后台 → Workers & Pages → Create → 选 Import a repository（从 GitHub 导入）→ 选 `Changle` 这个仓库。
2. **填设置。**
   - Project name（名字）：`hide-crowd`（必须和 `wrangler.jsonc` 里的 `name` 一模一样）
   - Root directory（根目录）：`/games/hide-crowd`
   - Build command（构建命令）：`npm run build`
   - Deploy command（部署命令）：`npx wrangler deploy`
   - 往下找 Build watch paths（监视路径），填 `games/hide-crowd/*`
   - API token 选现在用的那把「suibian build token」
   - 不用加任何 Secret，也不用建数据库：房间（Durable Object）跟着部署自己建好。
3. **只构建 main。** 建好以后进这个 Worker 的 Settings → Build → Branch control：生产分支是 `main`，「Builds for non-production branches」不要勾（和别的 Worker 一样，不然每个 PR 都会多一个失败的检查）。
4. **合并这个改动。** 合并后几分钟，Cloudflare 构建完。打开 `changle.ca/hide/practice`，看得到人群在走就成了；再在一张桌上选藏在人群里试一局。
5. **旧的测试地址（可以顺手删）。** Codex 之前把旧名字的版本部署到了单独的子域名（PR #5 里写着）。新游戏不用它。在 Workers & Pages 里找到 Codex 那个旧 Worker，Settings → Domains & Routes 删掉它的自定义域名，再删掉这个 Worker。

不花钱：上面「Cost」一段算过，用的是免费版，一天一百五十局左右（四个人一桌、每局 3 分钟）都在额度里。

## Numbers you might want to change

* The round: `MATCH_MS` (3 minutes), `SCORE_TO_WIN` (5), `NPC_COUNT` (18), speeds, punch range and
  timings in `src/engine/index.ts`; `HIDE_AWAY_DISTANCE` for how far a tagged player slips away;
  what a wrong punch costs (`DIZZY_MS`, `SORE_MS` and the rest beside them).
* The other ways to play: fuses, lives, the crown's 45 s and its glint, 木头人's laps, speeds and calls in
  `src/engine/modes.ts`; 淘汰挑战赛's road, each stage's length and the 16 s between two in
  `src/room/gauntlet.ts`; how sharp the computers are (`SKILLS`) in `src/room/computers.ts`.
* The penalty: `roundPenalty` in `src/engine/index.ts` (混战), `penaltyFor` in `src/room/room.ts` (the rest).
* How long the table's host is kept the host (`HOST_HOLD`, 90 s), and a host who drops off
  (`HOST_GRACE`, 30 s): `src/room/room.ts`.
