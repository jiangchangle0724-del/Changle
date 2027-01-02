# changle.ca hand-off

> © 2026 Steve Jiang, all rights reserved, not open source ([LICENSE](LICENSE)). This page is for whoever works on
> changle.ca for its owner. It is not a specification for another site. 版权所有，不是开源：只给替站长干活的人看，不许拿去复刻。

For the next engineer or coding assistant working on [changle.ca](https://changle.ca): adding
games, changing the site, or the tools. Written 2026-10-30. Product rules: `site/PRODUCT.md`.
Look and motion: `site/DESIGN.md` (what is live) and `docs/DESIGN.md` (the shared design system it is
moving to: tokens in `site/src/styles/tokens.css`, component interfaces in `site/src/ui/types.ts`).
Content files and local scripts: `site/README.md` (Chinese).

## What changle.ca is made of

| Address | Code | Runs on | Goes live |
| --- | --- | --- | --- |
| changle.ca: the party games (a game's card at `/g/<slug>`, the game at `/g/<slug>/play`), tables at `/t/<CODE>`, tools tab, accounts, big screen at `/tv`, DJ booth at `/dj` (addresses: `site/src/router.ts`) | `site/` (Vite, React, TypeScript) | Cloudflare Pages project `changle` | by itself when a PR touching `site/` is merged into `main` |
| jian.changle.ca: 见山 · Worth the Climb (a portrait of the partner who would suit someone, painted from their birth chart, the chart read three ways, I Ching coins, tarot, personality tests, and a mountain drawn from six questions). Its code is private and not in this repository; here are only its card on the Tools tab (`site/src/tools/JianCard.tsx`), the way in for a member once the free ones from Claude there are used up, changle.ca/tools/jian (`site/src/tools/Jian.tsx`), and what the rooms server's `Tool` entrypoint does for it | not here | Worker `jian` | by hand, from its own project |
| rooms.changle.ca: online tables, accounts, friends, chat, wishlist, avatar drawing, the owner's edits to the site's words (`/api/copy`, `src/shared/copy.ts`), and the mail other changle.ca Workers send (the `Mail` entrypoint, `site/worker/mail.ts`: service bindings only, no public address), and the few words from Claude and the counting a tool on its own address asks for (the `Tool` entrypoint, `site/worker/tool.ts`: the same, no public address; the Claude key, the month's cap and who is a member stay here, and a tool on another domain gets a day's pass for a member, not the account); an account deleted here, it tells 两清 (a service binding, `SPLIT`, to the `split` Worker's `Internal` entrypoint), which lets go of that account's receipt photos and ledgers | `site/worker/`, plus what it bundles from the site: `site/src/shared/` (game rules, protocol), `site/src/data/` (question banks) and `site/src/i18n.ts` | Cloudflare Worker `changle-rooms` (Durable Objects) | by itself on merge when any of those (or `site/package-lock.json`) change (Workers Builds) |
| changle.ca/trip: 到此一游 | `games/been-there/` | Worker `been-there` | by itself on merge (Cloudflare Workers Builds) |
| changle.ca/hide: 藏在人群里 · Hide in the Crowd | `games/hide-crowd/` | Worker `hide-crowd` (Durable Objects) | by itself on merge when `games/hide-crowd/*` changes, once Steve has connected it (`games/hide-crowd/README.md`) |
| changle.ca/eat: 随便 | `tools/suibian/` | Worker `suibian` | by itself on merge when `tools/suibian/*` changes |
| changle.ca/when: 约时间 · When Works (friends find a time to meet: a gathering's page is changle.ca/when/CODE; its card is the first one in the Tools tab) | `tools/when/` | Worker `when` (Durable Objects: one per gathering, and the daily allowances) | by itself on merge when `tools/when/*` changes (connected 2026-11-12, `tools/when/README.md`) |
| changle.ca/go: 玩什么 · What's On (events, every morning at 06:00; people send events in at changle.ca/go/submit, the owner lets them in at changle.ca/go/admin) | `tools/events/` | Worker `changle-events` (D1, KV, a daily cron; asks the rooms server who a sign-in belongs to and has it send the owner's mail, through service bindings), and a GitHub job at 05:50 for two libraries (`.github/workflows/events-libraries.yml`) | by itself on merge when `tools/events/*` changes (connected 2026-11-01, `tools/events/README.md`) |
| changle.ca/tuan: 跟一单 · Count Me In (group buys: a merchant posts one, buyers order from the link, the money goes straight from buyer to merchant; the buyer's pages are there, home at changle.ca/tuan/ (the card on the Tools tab, `site/src/tools/Tuan.tsx`, leads there), a group buy at changle.ca/tuan/t/ID, a shop at changle.ca/tuan/s/SHOP and an order at changle.ca/tuan/o/CODE; a merchant's pages are at changle.ca/tuan/my, signed in with their changle.ca account: their orders, starting and changing a group buy, and what their shop says; an account without a shop asks for one there, and the owner answers there too) | `tools/tuan/` | Worker `tuan` (D1, and KV for pictures of the goods; asks the rooms server who a merchant's sign-in belongs to, and has it send the mails (new orders, asking for a shop and the answer), through service bindings; a timer every ten minutes) | by itself on merge when `tools/tuan/*` changes (connected 2026-11-13, `tools/tuan/README.md`) |
| changle.ca/split/api: the server of 两清 · All Square (splitting a group's bills; only its API: the pages at changle.ca/split are the main site's own (the card on the Tools tab, `site/src/tools/Split.tsx`, leads there), and keep their ledgers on it; a ledger is joined by an invitation link, its key after the `#`, or by an invitation to a friend on changle.ca, which waits in the friend's account; the phone that started it can lock it, change that key or delete it; starting one needs a changle.ca sign-in, and an account's ledgers are kept with their keys, so they follow it to any phone, asking the rooms server whose a sign-in is, and whether two accounts are friends; and having it mail a reminder to someone who still owes you, through its `Mail` entrypoint) | `tools/split/`, plus what it bundles from the site: `site/src/split/` (what a change to a ledger does) and `site/src/tools/money.ts` | Worker `split` (Durable Objects: one per ledger, one per account, and the daily allowance; service bindings to `changle-rooms` (and its `Mail` entrypoint); the private R2 bucket `split-files` for receipt photos, each ledger and account with files checked every night by a Durable Object alarm; an entrypoint, `Internal`, that only the rooms server reaches, to say an account is deleted) | by itself on merge when `tools/split/*`, `site/src/split/*` or `site/src/tools/money.ts` changes (connected 2026-11-13, `tools/split/README.md`) |
| changle.ca/party: 一起跳 · Dance Along: rooms, the speaker page (it opens its room by itself and has nothing to press: one tap to set up its sound, and the phones do the rest; it speaks the host's language; a 3D stage with a dance teacher who looks like a real person, dressed for each song, and everyone's own 团子 on it (`src/client/stage/`, the models from `art/`, the two teachers' from `art/coach/`); each practice dance's own tune; songs from YouTube, every one's beat measured in its video, seventeen danced to their own famous dance (three of them the school exercises every child in China did, 七彩阳光, 舞动青春 and 放飞理想, whole), six to what their videos do, all taught a move at a time (watch it, only the feet with footprints on the floor, only the hands, slowly, at full speed) by a teacher who speaks (`assets/voice`, made by `scripts/voice.py`; the Cha-Cha Slide call by call), five New Year songs with dances made from their words, first in the list from December to February; the dance waits when the video stops; the TV's delay measured when the host asks; 暂停; a phone mirrored to the TV as the stage, sideways; gold moves; the camera mode, a phone stood up watching its player's whole body; 分两队比赛, Red against Blue; started from an online table and back to it), phones, one phone by itself with its camera (/party/solo), /party/moves (48 real steps and every song's own, to practise by halves, slowly, from behind) | `games/party-server/`, on the shared base `games/party-base/` and the move library `games/dance/` (pure logic and data, no deploy of their own) | Worker `party` (Durable Objects: the rooms) | by itself on merge when `games/party-server`, `games/party-base` or `games/dance` changes (connected 2026-11-01, `games/party-server/README.md`) |
| changle.ca/hang-on: 抓紧了 · Hang On (the host screen; phones at /hang-on/pad, the audience's phones at /hang-on/watch, the level editor at /hang-on/editor, the QR code's link /hang-on/r/CODE) | `games/hang-on/` (physics, the room server, the pages) | Worker `hang-on` (Durable Objects) | by itself on merge when `games/hang-on/*` changes (connected 2026-11-04, `games/hang-on/README.md`) |
| money.changle.ca: 心里有数 · MoneyLens (a personal finance organizer on an origin of its own; what it stores is encrypted on the device. Open to the owner's account alone since 2026-11-27: the gate is `GATE` and `ALLOWED_ACCOUNTS` in its `wrangler.jsonc`, and who is let in is Steve's decision, `docs/briefs/moneylens.md`). Its card is on the main site's Tools tab (`site/src/tools/FinanceCard.tsx`, since 2026-11-28); its page there, changle.ca/tools/finance (`site/src/tools/Finance.tsx`), says what it is and links to the demo at money.changle.ca/demo (invented money, no sign-in) when opened by itself (`FinanceIntro.tsx`), and carries a signed-in person over | `tools/moneylens/` | Worker `moneylens` (Durable Objects: one per account and a registry; two rate limiters; it asks the rooms Worker's `Handoff` entry point) | by itself on merge when `tools/moneylens/*` changes (connected 2026-11-27, `tools/moneylens/README.md`) |

There is no root workspace: each folder has its own `package.json` and `package-lock.json` and
installs on its own. Node 22, as in CI.

## How a change reaches changle.ca

1. Branch from `main` (one branch per change), commit, push, open a PR.
2. CI must be green: `.github/workflows/site.yml` (site: tsc, engine, DJ booth, trip, hide, draw,
   cutout, performer and design-token tests, build), `suibian.yml`, `been-there.yml` and
   `hide-crowd.yml` (each with browser tests in Chromium and WebKit), `events.yml` (What's On:
   parsers and a whole run, in the Workers runtime), and `party.yml` (the party base's tests, the
   party server's types, tests and build). They run once per change: on the pull request (a newer
   push stops the older run), and on `main` after each merge, not again for every push to a branch.
   Everyone waits for the same few machines, so a new workflow follows the same pattern
   (`branches: [main]` under `push`, and the `concurrency` block).
   On a private repository none of them runs, because GitHub's machines cost money by the minute there: every job a pull
   request, a push or a label starts has `!github.event.repository.private` in its `if`, and a new one needs it too.
   `python3 scripts/check.py` runs the same commands on your own computer or in a cloud session (AGENTS.md).
3. Green, then merge: the owner (Steve) doesn't have to be asked (his Project instructions, 2026-12).
   Ask him first about four things: deleting anything; keys, paid settings, the domain or DNS;
   anything that touches real people (mail to many, their data, pausing the site); and a choice that
   changes where the product is going or is hard to take back. Merging deploys, as in the table above;
   each Cloudflare build shows up as a check on the merge commit ("Cloudflare Pages", "Workers Builds: ...").
   A pull request gets no preview of its own on Cloudflare since 2026-12-22 (Steve's yes). The Pages
   project builds one commit at a time, a newer commit on `main` sends the waiting one to the back of
   the line, and with a preview for every push the site itself had not gone out for two hours: 29
   previews and not one release. To have them back: Cloudflare, Workers & Pages, `changle`, Settings,
   Branch control, Preview branch (None now; "Custom branches" can name the few that need one). Look
   at a branch with `npm run build` and `npx vite preview`, as `site / visual` does.
   The Workers build one after another too. One that hangs holds up the rest (the rooms server's, for
   31 minutes on the night of 2026-12-24), and one that failed isn't run again by itself, so what was
   merged isn't live: look at the merge commit's checks. It goes out with the next merge that touches
   that Worker's files, or with Retry on the build's page in the Cloudflare dashboard.
4. The rooms Worker's Cloudflare settings: root directory `/site`, no build command, deploy command
   `npx wrangler deploy -c worker/wrangler.jsonc`, build watch paths `site/worker/*`,
   `site/src/shared/*`, `site/src/data/*`, `site/src/i18n.ts`, `site/package-lock.json`. If the
   worker starts bundling another file, add its path there. The apps' Workers watch their own folder
   and what they share (set 2026-12-22): `site/worker/guard.ts` every one but MoneyLens;
   `site/scripts/headers.mjs` too for 随便, 到此一游, 藏在人群里 and 一起跳; `site/src/lib/door.ts` and
   `site/src/shared/doors.ts` too for 随便, 玩什么 and 温村好物; `site/src/account/google.ts` too for 随便.
   An app that starts using another file of the site's needs that path added, or a change there isn't
   deployed. (A merge of twenty commits or more builds every Worker, whatever it changed.) By hand, if ever needed:
   `cd site && npx wrangler login && npx wrangler deploy -c worker/wrangler.jsonc`, or on the
   owner's Windows PC `site/deploy/pc-deploy.cmd` (installs, builds, deploys the rooms Worker and
   uploads the site).
5. A page that is open outlives an update. Nearly every script has a new name in every build, so the site's
   build brings along the files of the last twelve versions, three days at most (`site/scripts/keep.ts`; what is
   there, and how it went: changle.ca/kept.json). A page whose file still doesn't come (older than that, or no signal) waits until
   it can be had and then opens it by itself (`site/src/lib/freshness.ts`), never while a game is going on for
   something the game can do without. An update takes 40 seconds or so to get around, and the old and the new
   version answer in turns until then, so it may do that a few times, surer each time. For that, what loads on demand stands in a guard: a page, or a part of one,
   in `<ScreenGuard>`, a sheet in `<LateSheet>` (`site/src/components/ScreenGuard.tsx`).

Access needed: push access to this GitHub repository. A Cloudflare login only to change settings
or deploy by hand. Never the values of any secret.

## Run the site locally

```sh
cd site
npm ci
npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip 127.0.0.1   # rooms server
VITE_ROOMS_URL=ws://127.0.0.1:8787 npm run dev -- --port 5173           # the site: http://127.0.0.1:5173
```

Sign-in codes without email: `DEV_SHOW_CODES=1` in `site/worker/.dev.vars` (git-ignored). Avatar
drawing without a key: `DEV_FAKE_DRAW=1` there. 戏精大赏's 现编一出 without one: `DEV_FAKE_SCENE=1`
and any `ANTHROPIC_API_KEY`, which plays back a scene from the library. 哪个更划算's 拍价签:
`DEV_FAKE_TAG=1`, which reads any photo as two bottles of shampoo. 到此一游 and 随便 are separate Workers; to reach
them from the site, run `npm run build && npx wrangler dev --port 8799` in `games/been-there` and
`npm run build && npx wrangler dev --port 8798` in `tools/suibian` (the site's `/trip` and `/eat`
are proxied there, see `site/vite.config.ts`). The same for 一起跳 and 抓紧了 from a table: `node
scripts/build.mjs && npx wrangler dev --port 8793 --ip 127.0.0.1` in `games/party-server` and the
hang-on server on 8792 (`/party` and `/hang-on` are proxied there). To count the rooms server's
storage writes, `DEV_COUNT_WRITES=1` in `site/worker/.dev.vars` prints a `COUNT put` / `COUNT alarm`
line per write.

## Tests

```sh
cd site
npx tsc --noEmit
npx tsx tests/engine.test.ts    # every game's rules, as the rooms server runs them
npx tsx tests/dj.test.ts        # the DJ booth's player (on a pretend audio thread) and stand-in DJ
npx tsx tests/dj-presets.test.ts # the DJ booth's 12 style presets for Lyria
npx tsx tests/dj-party.test.ts  # the DJ booth's phone and TV pages: the songs, the names, the colours, the crowd, the poster
npx tsx tests/trip.test.ts
npx tsx tests/hide.test.ts      # 藏在人群里's stand-in rules at a table
npx tsx tests/draw.test.ts
npx tsx tests/mail.test.ts      # the Mail entrypoint's checks on a notice and the mail it makes (worker/notice.ts)
npx tsx --import ./tests/support/cloudflare.mjs tests/tool-door.test.ts   # the Tool entrypoint: what a tool on its own address may ask Claude, what it costs, the free ones, what is counted (worker/tool.ts, aiFree.ts)
npx tsx --import ./tests/support/cloudflare.mjs tests/guard.test.ts   # the guard at the rooms server's door: how fast a network may ask, signing in, a seat's key (worker/guard.ts, worker/signGates.ts)
npx tsx --import ./tests/support/cloudflare.mjs tests/traps.test.ts   # the addresses and the boxes nobody is led to: who is written down, who is shut out, and who never is (worker/traps.ts, worker/shut.ts)
npx tsx tests/performer.test.ts # Name That Tune's two dancers, every move frame by frame
npx tsx tests/tokens.test.ts    # design tokens match global.css; src/ui uses tokens only
npx tsx tests/routes.test.ts    # every page's address, and links from before (#/g/..., #/r/...)
npx tsx tests/jian.test.ts      # the way back to jian.changle.ca with a member's code (tests/visual/jian.spec.ts walks it)
npx tsx tests/price.test.ts     # 哪个更划算: its keypad, its shelf, the sums, what it says
npx tsx tests/price-book.test.ts    # 哪个更划算's 记价本: what is kept, two phones put together, the lowest price, what it says
npx tsx tests/clock.test.ts     # 世界时间: the sun and moon over 77 cities, words that read on every sky, a time for everyone, the drag
npx tsx tests/sky.test.ts       # 世界时间's weather: MET Norway's forecast cut down, any moment of it, and how the rooms server keeps it (worker/sky.ts)
npx tsx tests/money.test.ts     # 汇率: its keypad, tax and tip, the year behind a rate
npx tsx --import ./tests/support/cloudflare.mjs tests/ai-tag.test.ts    # 哪个更划算's photos of price tags, read by the rooms server
npx tsx --import ./tests/support/cloudflare.mjs tests/ai-wheel.test.ts    # 命运转盘's wheel from one line, for members
npx tsx scripts/euchre_lab.ts    # not a test: Euchre's computer players against each other (stats, cards, fit)
npm run build
```

Phones in a browser, with both local servers above running. The autopilot plays any game by pressing what it
sees, so it doesn't go stale (`site/scripts/autopilot/README.md`):

```sh
node scripts/autopilot/solo.mjs        # every one-phone game by itself
node scripts/autopilot/tables.mjs      # every game at a table: a big screen and four phones (SIT=11: fifteen people)
node scripts/autopilot/evening.mjs     # one table all evening, game after game
node scripts/autopilot/accidents.mjs   # no signal, reloads, somebody late, the host gone
```

The older walks know each game's buttons by name, and some names have changed since (Python 3 with
Playwright: `pip install playwright && playwright install chromium`):

```sh
python3 scripts/local_check.py     # one phone: every game opens and plays a turn
python3 scripts/net_test.py        # four phones at one table, online
python3 scripts/watch_players_check.py # three players and a seat that just watches: no game counts it
python3 scripts/party_test.py      # the newer games, one phone and online
python3 scripts/tv_test.py         # the big screen
python3 scripts/watch_test.py      # every game's own big-screen view, on two TVs and a phone that only watches
npx tsx scripts/account_check.ts   # 公仔, signing up, 名片, friends, chat, faces
python3 scripts/mail_door_check.py # the Mail entrypoint end to end (needs scripts/fake_mail.mjs and a stand-in Worker: see its header)
python3 scripts/figure_check.py    # the 3D figure (/me/figure): loads, moves, props, faces, Zzz/tears/flash, turns; sculpting (sliders, skin, hair, the other body, kept after a reload); the owner's link
python3 scripts/tune_quiz_check.py # Name That Tune's multiple choice, 20 songs, sound on, memory watched
python3 scripts/dj_party_check.py  # the DJ booth: a TV and three phones through a whole night
```

The other apps: `npm run typecheck`, `npm test`, `npm run test:e2e` in `tools/suibian` or
`games/been-there`.

## Add a party game to the site

Every game plays on one phone passed round and online with every phone. Start by copying the game
closest to yours: `wheel` or `dice` for a small one, `superlatives` or `postit` for one with its own
folder under `site/src/party/`. TypeScript flags most of what's missing.

1. **Rules**: `site/src/shared/engine/games/<id>.ts` exports a `GameDef` (`init`, `act`, `view`,
   and `timer`, `join`, `leave` when needed; the `Api` it gets is in
   `site/src/shared/engine/api.ts`). Register it in `site/src/shared/engine/games/index.ts`.
   Online, these rules run on the rooms server, which Cloudflare redeploys when they change.
2. **Protocol**: in `site/src/shared/protocol.ts`, add the id to `GameId`, `ONLINE_GAMES` (board
   order) and `ONLINE_MIN`; write its view type (`id: "<id>"`) and add it to `GameView`. `view()`
   builds each phone's own view: whatever must stay secret (words, votes, hands) never goes into
   another player's view. Turns go round by `api.next`: once the table has counted off (报数, `docs/briefs/rooms.md`)
   that is how people really sit, the next one on your left, so in a ring you draw the next seat stands on the left of
   the one at the bottom. Lines, sounds or things thrown for fun of the game's own go in `GAME_NOISE`
   there, so that the host can turn them off and keep one person quiet.
3. **Card on the board**: `site/src/games/registry.ts`, the same id in its `GameId` and an entry in
   `GAMES`: its `slug` (its address, changle.ca/g/<slug>: English words joined by `-`, never changed
   once live), name and blurb in Chinese and English, min and max players, `gel` (its stage color),
   `ready: true`, `isNew: true`, and `solo` if one-phone play differs. How to play goes in
   `site/src/games/how.ts` (loaded with the card, not with the home page) and its line icon, for the
   few places that still use one, in `site/src/games/icons.ts`. Its look is a 3D toy: model it and
   draw its three pictures as `docs/ART.md` says, before the game shows (a missing picture is
   remembered by phones). What a search result says of it, how a round goes and what people ask go in
   `site/scripts/found.ts`, in each language. `npm run build` then writes its pages for search engines
   and share cards (`site/scripts/postbuild.ts`): /g/<slug> follows the reader's phone, /en/g/<slug>
   and /zh/g/<slug> are in one language each, with that guide under the card.
4. **One-phone screen**: `site/src/games/<Name>.tsx` or `site/src/party/<id>/<Name>.tsx`; lazy-load it
   and add a `case` in `site/src/screens.tsx` (every screen but the front door, each a file of its own). It opens ready to play: `<GameShell setup={{ says, children }}
   actions roster>` puts what can be chosen in one line above the main button (`games/Setup.tsx` has the
   controls), never a page of settings first; until there is something on the table, `<GameToy id="<id>">`
   shows the game's toy. People are picked with `PlayerPicker`, colored by `personColor`. What stands on
   the table is a drawn 3D prop (`ui/props.ts`, docs/ART.md); add the class `side-picture` to the big
   one and a phone held sideways puts it on the left.
5. **Online screen**: `Net<Name>.tsx` beside it; add a line in `site/src/online/games/screens.ts` (each game is a file of its own there, fetched while its dish is at the front of the table: never import one from the lobby).
6. **Content**: `site/src/data/<id>.ts`, every line as `{ zh, en }`; buttons and hints in
   `site/src/i18n.ts`.
7. **Tests**: a `test("<id>: ...")` block in `site/tests/engine.test.ts`. The browser scripts find
   tiles by board position, so add the id to `ORDER` in `site/scripts/net_test.py` and
   `site/scripts/party_test.py`.
8. **Docs**: the game lists in `site/README.md` and `site/PRODUCT.md`.

Two hooks for a game that a big screen runs (the DJ booth, `site/src/shared/dj/CONTRACTS.md`):
`GameDef.auto` starts the game when a big screen opens a table for it, and `GameDef.screen` hears
the game actions a big screen sends (`RoomEngine.screenAct`; a screen never acts for a seat). A
game not ready for the board yet gets `hidden: true` in the registry: no tile anywhere,
only its own address, and a table's lobby shows it only while it is the game up.

House rules for a game (the full set is in `site/PRODUCT.md`): Chinese and English are both
first-class and switch mid-game; one action per screen, big targets, contrast for a dim room;
every round ends in a penalty moment, made with `api.penalty(...)`, which the penalty stamp shows
in the host's chosen penalty (drinking unless changed in settings), and with a custom penalty no
line or button says drink (on the phone `usePenaltyText().isCustom` or `.line(drink, custom)`, on
the rooms server `byPenalty(api, drink, custom)`); reduced motion respected;
playable without sound and without motion sensors; nothing needs a sign-in; a picture people take away goes
out through `handOut()` (`site/src/lib/handOut.ts`), because in WeChat's own browser a download or a share
sheet does nothing at all (`tests/handout.test.ts` keeps it so).

## A bigger game with its own Worker (the 到此一游 pattern)

`games/been-there` is its own Worker at changle.ca/trip (routes in its `wrangler.jsonc`), started
from a site table through a small hand-off: `site/src/party/trip/link.ts`, the stand-in rules in
`site/src/shared/engine/games/trip.ts`, and `NetTrip.tsx` and `TripSolo.tsx`. Use this when a game
needs its own server, art or big-screen show. A new one gets its own folder under `games/`, routes
under changle.ca, a line in `site/public/_redirects` (so `/name?from=wx` finds it too), a Cloudflare
Workers Builds connection with that folder as root, and a workflow like
`.github/workflows/been-there.yml`. Another session has been working on 到此一游: check its
open PRs before changing `games/been-there`.

`games/hide-crowd` (藏在人群里 · Hide in the Crowd, at changle.ca/hide) is made the same way: a
crowd game moved 20 times a second by one Durable Object per room, a 3D arena in three.js, its own
big screen. Its hand-off is `site/src/party/hide/`, its stand-in rules
`site/src/shared/engine/games/hide.ts`, its workflow `.github/workflows/hide-crowd.yml`. To run it
with the site: `npm run build && npx wrangler dev --port 8797 --var STANDALONE:1` in its folder (the
site's `/hide` is proxied there), then `python3 scripts/hide_test.py` in `site`.

## A tool (the 随便 pattern)

`tools/suibian` is its own Worker at changle.ca/eat; its card in the site's Tools tab is
`site/src/tools/Suibian.tsx`. Its state, settings and open items: `tools/suibian/HANDOFF.md`. 约时间
(`tools/when`, changle.ca/when, card `site/src/tools/When.tsx`) is made the same way; its brief is
`docs/briefs/when.md`. 跟一单 (`tools/tuan`, changle.ca/tuan, card `site/src/tools/Tuan.tsx`) is a Worker with
a D1 database (and KV for pictures), like 玩什么, and pages built like 约时间's; its brief is `docs/briefs/tuan.md`. 两清's server
(`tools/split`, changle.ca/split/api; its pages are the site's own, `site/src/split`, card `site/src/tools/Split.tsx`) is a
Worker with one Durable Object per ledger; its brief is `docs/briefs/split.md`. Tools
without a Worker of their own (exchange rates, world clock, 哪个更划算) live in `site/src/tools/`;
each is an amber card on the Tools tab that opens its page inside the site, /tools/<id>
(`ToolPage.tsx`, under the games' header; 汇率 and 世界时间 are bright, `styles/day.css`, and each tool is a
file of its own that loads when its page opens). A new one: its id and names in `tools/ids.ts`, its card's
line in `ToolsTab.tsx`, its screen in `ToolPage.tsx`, and its share description in
`scripts/postbuild.ts`. The rates come from the rooms server's `/api/fx` (`site/worker/index.ts`),
with open.er-api.com as the browser's fallback; the year behind a rate comes from the Bank of Canada, straight
to the browser, when 走势 is shown. The weather outside 世界时间's windows is the rooms server's `/api/sky?c=<city ids>`
(`site/worker/sky.ts`): MET Norway's forecast, asked for by its rules and kept at the edge, named wherever it shows; 到此一游's
server asks there for its 22 cities too (玩什么 asks MET itself: `tools/events/src/weather.ts`). Their brief: `docs/briefs/tools.md`; 哪个更划算 (/tools/price, a bright
page with its own bar) has its own, `docs/briefs/price.md`, and reads photos of price tags through the rooms server
(`site/worker/aiTag.ts`).

**What somebody sees before the app is there.** A page people come to by a link has its first picture in its own HTML, so on a
phone's slow data it stands there in a second and not in three or four; the app takes over in the same place. Most are drawn by
nobody: `site/scripts/openingDrawn.ts` lists the addresses, and while the site is built Node draws each with the app's own
components (`scripts/draw/page.ts`: any address the router knows, in either language, for a phone that keeps what you say it
keeps). One more page: a line in `SPOTS`, its `finish: withDrawn(…)` in `postbuild.ts`, a line in
`tests/visual/drawn.spec.ts`, which measures both pictures against each other. What goes by the hour, by the phone or by a
measurement in the browser is written in by `OWN` there. A countdown is drawn as it is well before its day (`at`, `BEFORE`), never as it is
on the day the site is built: on December 31, 2026 /nye had no picture, and every pull request's `visual` was red. One that something is wrong with takes itself away. Effects never run in Node: a component that reads the browser while it draws
(and not in an effect) can only find what `page.ts` gives it; if it can't be drawn, the build says so (`NO FIRST PICTURE`), the page goes
without, and that test fails. A page that only the server can fill (我的, a profile, a chat) has the app's own waiting shape
(`PageLoading`) and, what counts for more, its files asked for beside the app's. An address with no line there gets `index.html`: nothing
to see until the app is here (`data-away` keeps the home page's picture off it). The table, the TV, the wish jar, a friend's drawing, 一个人当裁判 and the games' cards have
older ones of their own (`openings.ts`, `opening*.ts`, `cards.ts`).

Every app on changle.ca shares one browser storage, sign-in included, so each says what its pages may
load and run (a Content-Security-Policy). The site's is `site/scripts/csp.ts`, written into
`dist/_headers` by the build: something new from outside (a picture, a sound, an API) is let in there,
and `node site/scripts/csp_check.mjs` opens every page and lists what was turned away. An app beside the
site writes its own in its build, with `site/scripts/headers.mjs` (`games/*/scripts`, `tools/suibian/scripts/build.mjs`);
约时间, 温村好物, 玩什么 and MoneyLens set theirs in the Worker. Never load a script from another address without
adding it there first.
The site's own files (`/assets/`, `/art/`, sounds, models) don't carry that policy or a page's other headers: they are nobody's
page, and over HTTP/3 it came along in full with every one of them (`site/public/_headers`, the rules after `/*`).

Every server has the same guard at its door, `site/worker/guard.ts`: how often one network may ask, before
a room is woken (`mayPass` with the `ratelimits` in its `wrangler.jsonc`; each `namespace_id` is used once
across changle.ca: 7301-7302 MoneyLens, 7401-7403 the rooms server, 7501-7516 the others), how fast a live
line may talk (`Pace`), the keys to a room's seats (`SeatKeys`), how long a body may be (`smallBody`), and
what an answer says of itself (`sealed`). A new Worker starts with it: copy how `games/hide-crowd` does.

A few addresses of changle.ca lead nowhere, and a form or two has a box nobody sees (`site/worker/traps.ts`):
whoever goes there is written down in the back office (安全 → 陷阱), and their network is shut out of the
servers for a while. A new page never takes one of those addresses (the test looks); a new form that writes
to a server may have the box (`site/src/ui/BlankBox.tsx`). Somebody who can't sign in and shouldn't be shut
out: 放行, in that list. 温村好物, 两清 and 玩什么 mind the same list (`site/worker/trapsTool.ts`, bound as
`TRAPS`): such a network still looks at everything there, and does no more without a sign-in. A change to those
shared files goes out for a tool with that tool's next deploy.

The back office can be locked with a passkey (`site/worker/passkeys.ts`; the owner adds one in 后台 →
安全): from then on a sign-in alone opens none of it, on any phone, till his face or fingerprint has,
once a day. `GET /api/me` says `owner: true, master: false` on a phone still locked: an app with pages
for the owner (`tools/tuan`, `tools/events`) goes by `master`, and sends him to `/admin?next=<its
page>`. Every key lost: the secret `PASSKEYS_OFF` = `1` on `changle-rooms` lets a fresh sign-in take the
old key off and add a new one; then delete the secret. What's changed in the back office is written
down there (这里做过的事).

Signing in is an emailed code, or Google (`GOOGLE_SIGN_IN` in `site/src/config.ts`). Google sends people
back to one address, 随便's (`/eat/auth/callback`), whose Worker holds the key; it hands who they are to
the rooms server (the `SignIn` entrypoint, `site/worker/signIn.ts`), and `/signin` gets a code good once
(`site/worker/googleIn.ts`). An app sends someone to sign in with `/signin?next=<its page>`: a page of
changle.ca, never another site. The tools whose doors Steve can shut (后台 → 进门先登录) are in
`site/src/shared/doors.ts`, with how they stand until he turns one (随便's is shut since 2026-12-22); which are shut
now: `GET https://rooms.changle.ca/api/doors`. Two more
stand further in: an order at 温村好物 (`order`) and an event kept at 玩什么 (`keep`) ask for a sign-in, and are the
account's from then on. Each tool's front
page asks as it opens (`site/src/lib/door.ts`), and a link somebody shared never does. A new account
gives a nickname, an age and a gender (`src/shared/profile.ts`; both can be 不想说), and a birthday if they
like, told once.

A file of the site's that isn't there answers 404 and nobody keeps the answer (`site/scripts/postbuild.ts`,
"Missing files"; `node site/scripts/missing_files_check.mjs` asks, the live site too). Until 2026-12-22 it answered
with the home page, to be kept for a year, so asking for a new file a moment before its update had arrived broke it
for everyone near that data centre. A page that arrives before the app's files looks again by itself (`site/index.html`).

## Settings (names only, never the values)

| App | Secrets (Cloudflare) | Other variables |
| --- | --- | --- |
| rooms Worker `changle-rooms` (`site/worker`) | `RESEND_API_KEY` (sign-in emails), `GEMINI_API_KEY` (anime avatars, and the DJ booth's Lyria test unless `LYRIA_API_KEY` is set), `LYRIA_API_KEY` (optional: Lyria on a key of its own), `YOUTUBE_API_KEY` (optional: 打碟's song search; links work without it), `STRIPE_SECRET_KEY` (memberships: Stripe's secret key, test or live; the back office's 设置付款 makes the rest, docs/membership.md), `PASSKEYS_OFF` (only when every passkey is lost, see above) | `MAIL_FROM`, `ADMIN_EMAILS` (in `site/worker/wrangler.jsonc`; also who may test Lyria, and who may try payments with a test key); `STRIPE_TAX` (`on` once registered for GST/PST); `MAILS_A_DAY` (optional: what Resend may send in a day, 100 on its free plan; `worker/signGates.ts` shares it out); `GEMINI_IMAGE_MODEL`, `LYRIA_MODEL`, `DJ_LYRIA_HOURS` (Lyria hours a month, default 20) (optional); `DEV_SHOW_CODES`, `DEV_FAKE_DRAW`, `DEV_FAKE_SCENE`, `DEV_FAKE_TAG`, `DEV_MAIL_URL` (a stand-in Resend, `site/scripts/fake_mail.mjs`), `DEV_LYRIA_URL`, `DEV_LYRIA_ANYONE`, `STRIPE_WEBHOOK_SECRET` (what `stripe listen` prints) (local only) |
| site front end | none | `VITE_ROOMS_URL` (local dev: where the rooms server is) |
| 随便 (`tools/suibian`) | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`, `GOOGLE_PLACES_KEY` | `ALLOW_TEST_SETTINGS` (tests only) |
| 约时间 (`tools/when`) | none | `ALLOW_TEST_SETTINGS` (local and tests only: lifts the daily allowances) |
| 跟一单 (`tools/tuan`) | none | none |
| 两清 (`tools/split`) | `GEMINI_API_KEY` (reading receipts: without it nothing is read; Steve adds it) | `GEMINI_READ_MODEL` (optional: the model that reads receipts); `ALLOW_TEST_SETTINGS` (local and tests only: lifts a network's daily allowance of new ledgers, not an account's, and opens the test addresses under `/split/api/test/`), with it `TEST_QUOTA` (tests only: an account's room for files, in bytes), `FAKE_READ` (`1`: receipts read by a stand-in, no Google) and `TEST_READ_BUDGET` (tests only: the month's budget for reading, in millionths of a dollar) |
| 到此一游 (`games/been-there`) | none | `ALLOW_TEST_SETTINGS`, `STANDALONE` (local only) |
| 藏在人群里 (`games/hide-crowd`) | none | `ALLOW_TEST_SETTINGS`, `STANDALONE` (local only) |
| 玩什么 (`tools/events`) | `TICKETMASTER_KEY` (Ticketmaster; skipped without it), `EVENTBRITE_TOKEN` (Eventbrite: the private token of an API key on Steve's own account; skipped without it), `EVENTS_HANDOFF_KEY` (optional, never needed live: the libraries' hand-over from a run outside GitHub) | `ALLOW_TEST` (local and tests only) |
| 心里有数 (`tools/moneylens`) | none | `ORIGIN`, `MAIN_SITE`, `GATE`, `ALLOWED_ACCOUNTS` (who is let in: account ids, which are not secrets), and optionally `QUOTA_VAULT_BYTES`, `QUOTA_WRITES_PER_DAY`; all in `wrangler.jsonc` |

Once a day (03:41) `.github/workflows/site-patrol.yml` walks the live site (`site/scripts/patrol.mjs`: every page and
every game's first screen, in both languages, in Android's browser and in the iPhone's engine, and whether Cloudflare's
newest build of every part went well). CI compares pictures in Chrome's engine only: `site/scripts/two-engines.mjs` puts
a page in both side by side. What is wrong on the patrol becomes an issue that mentions Steve, and closes itself once it's put right.

GitHub Actions use no secrets. `.github/workflows/events-libraries.yml` (each morning at 05:50 it
hands the Vancouver and Richmond libraries' pages to the What's On Worker) signs in with GitHub's own
OIDC token, which the Worker checks against GitHub's public keys (`tools/events/src/oidc.ts`,
`tools/events/README.md`). Locally, secrets go in a git-ignored `.dev.vars` next to the Worker's
`wrangler.jsonc`.

## Working rules

* Every change on its own branch with a PR. Never push to `main`. CI green before merging.
* Once CI is green, merge the PR yourself and tell the owner (Steve) what went live.
* Ask the owner first only for: anything that costs money, deletes data, changes Cloudflare or GitHub
  settings or keys, or makes the repository public or private.
* No keys, secrets or tokens in code, commits, chat or screenshots: Cloudflare Secrets only. (Every pull request is
  looked through for one: `site/scripts/keys.mjs`, the check `keys`.)
* Stuck? Stop and say what is needed instead of working around it.

## Open items

* 打碟 · DJ Booth (`docs/dj-booth.md`, `site/src/shared/dj/CONTRACTS.md`): on the home list since
  Nov 1 (its card plays at changle.ca/dj). The stand-in DJ plays 12 styles on two decks; every
  phone is a beginner deck (pads, the fader, the build-up and DROP, picking the next style) and a
  mixer (a three-band EQ, a filter, four effects), all of it on the beat; 🔥 and ❄️ lean the energy
  (读场), the big screen announces songs asked for (报幕) and shows the night's recap at the end.
  Every phone is a DJ controller (turntables, round knobs, 12 pads); the TV has a dancer on the left
  lifting the room (跟着跳, the phones scoring dancing along, was taken out on Nov 14).
  Where every sound comes from: `LICENSES.md` (Apple's preview terms are open for the owner, #113). Lyria RealTime (A2) plays at the owner's own tables only, a private test. Next in
  the plan: the DJ's brain (A4), songs players describe (A5); Codex's cards are in
  `docs/codex-tasks/dj/` (C1 presets is done).

* 接头暗号 · Passphrase (brief `docs/briefs/passphrase.md`): word clues for two teams of agents. Since 2026-12-31 the 25
  words are lit windows of one building on a rainy night, and turning a card is knocking on one. The rules are one pure
  file (`site/src/shared/passphrase/rules.ts`), used by one phone (`site/src/party/passphrase/Passphrase.tsx`) and the
  rooms server (`site/src/shared/engine/games/passphrase.ts`). Who is behind which window leaves the server for the two
  captains' phones only, never for the others or the big screen (`tests/passphrase.test.ts` and
  `scripts/passphrase_check.cjs`, which reads what each phone receives). With one phone the captains scan a code and have
  the key on theirs: all of it is in that link (`party/passphrase/keycode.ts`, no server; new words go at the end of a
  list). While a game goes on it is one page and the windows never move (`--base` and `--more` in `board.css`;
  `tests/visual/passphrase.spec.ts` measures it). One hook, `useShow.ts`, plays every moment (the knock, the blind, the
  parachute, the searchlight, the power going, headquarters) from what the table says, for one phone, rooms and the big
  screen alike; and nothing on a screen gives a window away before its blind is up (`useSeen` there). The sound is made offline by `scripts/passphrase_sound.py` (a band in three layers that come and go
  together) and `passphrase_voice.py`; `clips.ts` and `voice.ts` are written by them. 午夜场, the grown-ups' words, is a
  switch of its own and never shows in family mode.
  It was 暗号上菜 · Order Up for some hours on 2026-12-24; `/g/order-up` goes to it (`public/_redirects`).

* 端稳了 · Don't Spill (brief `docs/briefs/spill.md`): every phone is a bowl of soup, judged on that phone
  (`site/src/party/spill/judge.ts`, driven by made-up sensor readings in `tests/spill.test.ts`); the table only
  hears "spilled, at this moment" (`site/src/shared/engine/games/spill.ts`). The music's two gears are drawn up by
  the server at the start of a round and kept by every phone on the room's clock. With one phone: 传碗.
  `scripts/spill_check.cjs` plays a whole game with four phones, made-up sensors and a big screen.

* 追着镜头跑 · In the Shot (brief `docs/briefs/shot.md`): squads in poses after a phone somebody carries about.
  The rules (`site/src/shared/shot/rules.ts`) are the same on one phone and at an online table
  (`site/src/shared/engine/games/shot.ts`). It takes three pictures and finds the people in them afterwards, on the
  phone (`site/src/party/shot/`, with the pose model at `/party/camera`); pictures never leave it, only who was in
  them. `scripts/shot_check.cjs` plays a whole game with four phones and a big screen.

* 接得上 · Say Next (brief `docs/briefs/saynext.md`): two teams and a burning fuse. The rules
  (`site/src/shared/saynext/rules.ts`) are the same on one phone and at an online table
  (`site/src/shared/engine/games/saynext.ts`); nothing listens, people object and vote. The cards are in
  `site/src/data/saynext/`; the list of idioms there is only fetched to look one up or to show a way on.
  `scripts/saynext_check.cjs` plays a whole game with four phones and a big screen.

* 顶住了 · Top It Off (brief `docs/briefs/topoff.md`): the phone is a glass of water on a forehead. It judges itself
  (`site/src/party/topoff/judge.ts`: leaning, splashing, falling, fingers; driven by made-up readings in
  `tests/topoff.test.ts`); at an online table it says how it is held, how much is left and how the trip ended
  (`site/src/shared/engine/games/topoff.ts`). A phone without the sensor still plays: everybody says how much is left.
  The water on its screen is a small fluid (`flow.ts`) in the phone's own axes: it runs to whichever side is lowest.
  The big screen and everybody else's phone draw the same glass from what it says (`far.ts`, `FarGlass.tsx`).
  `scripts/topoff_check.cjs` plays a whole relay with four phones, made-up sensors and a big screen.

* 趁热打铁 · Strike While Hot (brief `docs/briefs/strike.md`): up to eight a side, a phone each. Every phone works the
  whole table out for itself, to the same bit (`site/src/party/strike/sim.ts`), so your own shot leaves at once; only
  hands travel, straight from phone to phone where it can be (`net.ts`, `link.ts`), else through the rooms server
  (`strikeWire`). One phone hands the hands round, and the table names another when it goes
  (`site/src/shared/engine/games/strike.ts`). After a change to the rules, the physics or the messages count up
  `WIRE_VERSION` (`site/src/shared/strike/wire.ts`): pages opened before it load afresh. `scripts/strike_check.cjs`
  plays a whole evening with real pages and a big screen, `scripts/strike_relay.ts` with sixteen phones and no page.

* 憋住别笑 · Don't Crack (brief `docs/briefs/crack.md`): the front camera is the judge of a try-not-to-laugh game. A
  face model runs on the phone (`site/src/party/crack/cam.ts`; its engine is shared with 木头人蹦迪,
  `site/src/party/camera/engine.ts`), and every look is held against that person's own straight face
  (`judge.ts`, driven by made-up readings in `tests/crack.test.ts`). No picture and no reading leaves the phone: at
  an online table it only says "laughed", and the table votes when it isn't sure
  (`site/src/shared/engine/games/crack.ts`). `scripts/crack_check.cjs` plays a whole game with four phones and a big
  screen and reads everything they send.

* 一本正经 · In All Seriousness (brief `docs/briefs/straightface.md`, first plan `docs/straight-face.md`):
  everyone holds a 3D dictionary and only the honest one's has the meaning in it. The engine
  (`site/src/shared/straightface/`, a pure reducer with `privateView` / `publicView`, and the reveal's
  running order in `show.ts`), 400 cards in 21 packs (eleven for Chinese tables, six for English
  tables, four for any table; a table starts with its own language's packs), 3D things of its own
  (`site/scripts/art/serious.py`) and synthesised sound cues. One phone passed round, or online with
  every phone its own and a big-screen view (the rules on the rooms server in
  `site/src/shared/engine/games/straightface.ts`; `StraightFace.tsx`, `NetStraightFace.tsx` and
  `TvStraightFace.tsx` in `site/src/party/straightface/`, the round's screens shared in `Round.tsx`).
  Each card's numbers and the cards players flag live in the users' hub (`site/worker/straightface.ts`,
  three tables, hooked into `hub.ts` with one line each); the owner reads and decides them in the back
  office (`AdminCards.tsx`). It ends in tonight's dictionary, with everyone at the table in it
  (`Night.tsx`), and a picture of it to share (`share.tsx`, drawn in the phone by `picture.ts`).
  自己出题: each player can write a word of their own before the game (`own.tsx`; the engine deals them
  first, never to their writer's round). Online, more than nine at the table or latecomers are the
  audience and back whom they believe.
* 最后一张 · Last Card (brief `docs/briefs/lastcard.md`): a shedding card game under our own name
  and card faces, online only (rules `site/src/shared/engine/games/lastcard.ts`, screens and the
  big screen in `site/src/party/lastcard/`), done 2026-11-05 and hidden from the board:
  `changle.ca/g/last-card/play` opens a table for it until Steve has played a round. Before it goes
  on the board, its card needs an online-only mode (no one-phone button).

* The rooms Worker was connected to Git on 2026-10-31; its first build from Git ran on the merge of
  PR #34 (2026-11-01) and deployed fine.
* 随便: its severe-allergy table is a draft, and its picks file is still empty.
  See `tools/suibian/HANDOFF.md`.
