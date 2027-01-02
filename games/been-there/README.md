# 到此一游 · Been There, Bought That

An online city-property party game, one of [changle.ca](https://changle.ca)'s games: 22 real
cities, each with a rule drawn from a real fact. Up to 6 teams of 1 to 4 people; an optional big
screen (TV or laptop) shows the board. It plays at changle.ca/trip and starts from a table there.

Step 4 made the full game playable online; step 5 gave it its look: the golden age of travel
(1930s posters, luggage labels, passport stamps, boarding passes), a round turntable board around
an air-age route map, and six token characters. Step 6 adds the city content: a quiz for the teams
waiting their turn (about every eight minutes, and four into a game for the first, a team's landing
on a city brings them a question about that city, once what the landing asks of the table (a purchase, an auction, a vote) is settled; 176 questions, eight a city, each with its source and a 你知道吗 fact; it pops up
at the top of the phone, any phone can skip a question, none comes twice in a game, and a phone
gets ones it hasn't seen first; the host can turn it off in the lobby), the real fact
on the big screen's arrival card, a drink-free set of party forfeits (each one holds the game until
its team taps Done, or the host skips it), and a credits page listing
every source and licence. Each city now also has a real photo (Wikimedia Commons) beside its
poster, and a few seconds of a real recording made there (Freesound) when a team first lands. A
team's own move plays first-person on its phone: the camera follows the token round the board past
every city to where it lands. Phones can go full screen (iPhones from the Home Screen) and, where
they're allowed to, vibrate at the big moments. A team that stays connected but does nothing gets a
turn clock: after 60 seconds on a decision, every screen counts down 15 more, then the computer
makes that one move for it. On a phone the player picks the map's size (small fits the whole board,
medium and large draw it bigger and drag round with a finger, following the team on turn); phones
start at medium. Tokens are bigger, and several on one city stand side by side with their letters;
every screen fits a phone down to 320 px, its buttons 44 px or more, above the keyboard.

Being there (issue #44, parts 2 and 3): every arrival card shows the city's local time and weather
right now, its hello (how to say it and what it means, in Chinese and English) and its money, and
prices and rents show what they come to in that money too ("$250 ≈ ¥39,000"). A team's first landing
in a city plays the city's recording, as before; landing there again plays a well-known song from that
city's country (3 to 5 a city, Apple's 30-second previews, looked up and streamed from Apple at play
time) until the team's turn ends, with "Now playing" and a link to Apple Music on every screen. One
device plays it: the big screen if there is one, otherwise the landing team's phone.

The middle of the board is a toy sea with an island for each region: a city somebody buys gets its
landmark there and a flag in the team's colour, and a team crossing to another region flies from island to
island, once its token is down on the ring. On most screens it's all in 3D (`world3d.js`); a screen that
can't have that shows pictures of the same toys and islands.

Rio's samba: a team that lands on Rio may dance for the table's scores. Its phone shows a ready
card (stand up, leave room for a step), and nothing starts until it presses Start; left alone for a
minute, it starts by itself. Then every screen counts down five seconds and a carnival dancer teaches
a 40-second lesson to a samba band: eight figures, the words on screen and spoken, the spot under
the foot to move lit up. Full screen on the dancing team's phone, small over the judges' buttons
(which light up when it's over), big on the big screen. A computer team dances a short one straight
away.

The game's music: "Boarding Call", a 1930s swing written for the game (clarinet, muted trumpet,
piano, rhythm guitar, upright bass, brushes), going round from the game's start to its end, and its
ending with the results. One device plays it for the room (the big screen, otherwise the host's
phone), under the game's sounds; it comes down for a local hit, a city's recording, Seoul's silence,
Rio's samba, a forfeit and a pause. The menu's 背景音乐 turns it off on a device. The score is code
(`scripts/music/score.mjs`); `npm run music` plays and mixes it (FluidSynth with the GeneralUser GS
SoundFont, and ffmpeg) into the files in `src/client/media/music`.

Two bits of fortune (`src/engine/fortune.ts`), each a switch in 更多规则, on unless the host turns it
off. **拿错行李 · The wrong suitcase:** a team that comes to an airport ends up at the baggage claim,
where twelve suitcases go round that all belong to the rival with the most cash; it taps them open one
after another till three are alike (three pairs of socks $40, three cameras $100, three diamonds
$250) and the rival pays that. **休息室奖池 · The lounge's pot:** what teams pay the bank in taxes,
fines and cards piles up at the Transit Lounge, with $100 of the bank's own; whoever lands there takes
it all. With both about, a game to the target goes $500 further, and lasts as long as it did.

**空投 · The drop** (`src/room/drop.ts`, a switch in 更多规则 too): after eight turns, and every twenty
from then on, a plane comes over between two turns and throws parcels out on parachutes, and every
phone at the table catches what it can, all at once: a tap has one ($5), the crate takes three ($40),
some nine seconds in all. What a team's best phone caught the bank pays it, and the team with the most
has $50 on top; a computer team catches 42 to 82 of every $100. It's there for everybody who is
waiting for their turn. From a week before Chinese New Year to the Lantern Festival it rains red
envelopes instead (红包雨). A game to the target goes another $500 further for it.

**我的护照 · My passport** (`src/client/album.ts`): what goes on from game to game. Every city a phone's
team lands on, in any game, is stamped into a passport kept on that phone (`localStorage`
`bt.passport`: nobody to sign in to, and nobody is told), and the ones it has owned are marked. A
region whose cities have all been visited gives a pair of dice of its own (ebony for Africa,
blue-and-white for East Asia…, eight of them), and having owned all 22 cities the gold ones. They only
look different: the throws are the server's as ever. Everybody at the table sees them thrown, on
every phone and the big screen. The book opens from the lobby's top right, once there's a stamp in it, and
from the end of a game, which says what the trip put in and which city would fill the next region. A
phone that several people share has one passport, and all of its teams throw its dice.

How the game looks and moves, and what a design change has to keep: [DESIGN.md](DESIGN.md).

## How it sits inside changle.ca

* **It starts from a table.** On changle.ca the host picks 到此一游 from a table's games. The
  host's phone asks this Worker for a room (`POST /trip/api/rooms` with the table's code, which
  keeps that phone the host for 90 seconds), and every phone at the table and the table's big
  screen go in by themselves: `changle.ca/trip/r/<room>?table=<table>` and
  `changle.ca/trip/tv/<room>?table=<table>`. Names, language and sound come along (same site, same
  storage). Players join with the table's code, as for any other game.
* **It goes back to the table.** The lobby's and the finale's buttons lead back to the table; the
  finale tells the host's phone the game is over, and everyone lands in the table's lobby. The
  big screen goes back on its own a couple of minutes after the finale.
* **It follows the table out.** The table's host can end the game from the table's own page ("回大厅")
  while people are still inside it. A phone or big screen in the game asks its table what it is on
  every 3 seconds (`https://rooms.changle.ca/room/<table>/info`, `src/client/table.ts`); when the
  table is back in its lobby or on another game, it says so and goes back to the table. Not from
  the finale: the results stay to be read and saved, and its buttons lead back.
* **One phone:** `changle.ca/trip/demo`, the whole game on one page. It opens on its start page every time
  (how long, how many people and computers, the rules, as they were last left), with the game that wasn't
  finished there to carry on; only a page loaded again in the middle of a game goes straight on with it
  (`src/local/demo.tsx`). Its clocks stand still while nobody's looking at the page.
* **Friends somewhere else** (邀请好友, `src/client/invite.ts`): the start page opens a
  room set up the same (`POST /trip/api/rooms` with `setup`, read by `src/room/setup.ts`), sends its link with
  the phone's own share sheet (else copies it) and goes in. A friend who opens the link takes a computer
  team's place (with six teams of people, they go in with the smallest); one who comes once the game is on
  picks a computer team to play on for, or people to play along with (`ui/JoinIn.tsx`).
  Whoever opened the room is its host whenever they're there.
* **…in the middle of a game** (the menu's 邀请好友) that game moves into the room: the page sends its table
  (`game`: `Carry` in `src/room/protocol.ts`) and the server builds the state anew from it, a field at a time
  (`src/room/carry.ts`: anything no game can have, or that can't be played on, is turned down; the dice to
  come are the server's). It waits there, its clocks standing still, till the host taps 接着玩
  (`ui/Gather.tsx`); the page it came from has its start page again. **A new thing in the engine's state, a new
  decision or a new step on its stack has to be added to `carry.ts` too**: `tests/carry.test.ts` moves games at
  every kind of moment and fails on what it doesn't know.
* **Addresses.** The Worker answers `changle.ca/trip` and `changle.ca/trip/*` (the routes in
  `wrangler.jsonc`); the rest of changle.ca is the site. A bare `/trip` (what posters say) leads to
  the one-phone game, its `?from=` along. `/trip/tv` leads to the site's big screen. The old workers.dev
  address forwards to changle.ca/trip.
* **The site's side** (the game's card, opening it from a table, the way back) is in the site's
  code: `src/party/trip/` and `src/shared/engine/games/trip.ts`.
* **The look** follows the site's: its night room around the game's printed things. See
  [DESIGN.md](DESIGN.md).

## What's where

| Folder | What it is |
| --- | --- |
| `src/engine` | The rules, one copy shared by the simulator, the server and the browser. Recovered from the step-3 bundle; `tests/engine.test.ts` proves it still gives the step-3 report's numbers exactly. |
| `src/room` | One game room: lobby, teams, the running game, live auctions, the Shanghai quiz, the waiting teams' quiz (`triviaBank.ts` holds the questions, `trivia.ts` picks the one a landing brings; answers kept on the server), party forfeits (`party.ts`), trades, spectator bets, the computer covering for phones that drop off and the turn clock, saves. No networking inside, so it's easy to test. |
| `src/server` | The Cloudflare Worker. Each room is one Durable Object that keeps the game and saves it after every move; another keeps the pages' error reports (`reports.ts`). |
| `src/client` | The web pages: phone screens, the big screen, Chinese/English. |
| `src/client/art` | The art, all drawn in code (SVG): 22 city posters, passport stamps, characters, the round board, the route map. |
| `src/client/fonts` | Font subsets made by `npm run fonts` (SIL Open Font License; licences alongside). |
| `src/local` | The single-device demo (`dist/demo.html`): the same client with the room running in the page. |
| `scripts` | `build.mjs` builds the pages; `sim.ts` re-runs the step-3 report; `tune.ts` is the step-3 rent tuner; `fonts.mjs` and `gen-world.mjs` remake the fonts and the drawn map; `music.mjs` makes the music from the score in `music/` (needs FluidSynth 2.3+ and ffmpeg with LAME; it fetches the GeneralUser GS SoundFont from GitHub once). |
| `src/samples` | The step-5 style sheet (three art directions side by side), built to `dist/styles.html`. |
| `tests` | Engine and room tests (Node), and phone-in-a-browser tests (`tests/e2e`, Playwright). |

## Run it on a computer

```sh
npm install
npm run dev          # builds, then serves the game at http://localhost:8787/trip/
```

`npm run dev` runs the game by itself (`STANDALONE=1`), with its own start page: open
http://localhost:8787/trip/ in two browser windows and start a room. To try it from a phone on the
same Wi-Fi, run `npm run dev -- --ip 0.0.0.0` and open the computer's address on port 8787. To try it
from a changle.ca table, run the site's code with its `/trip` proxy (`vite.config.ts` there) and
this game with `npx wrangler dev --port 8799`.

## Check it

```sh
npm run typecheck
npm test             # rules reproduce the step-3 report (17,000 games) + room scenarios
npm run test:e2e     # 4 phones play a whole game; a phone locked 60 s gets its seat back; two simultaneous bids;
                     # the map's size, shared cities and every key screen on 390x844, 375x667 and 320x568
npm run sim          # print the step-3 report numbers again
npm run fonts        # after adding Chinese text: rebuild the font subsets (a test reminds you)
npm run music        # after changing the score (scripts/music/score.mjs): make the music again
npm run build        # then open dist/demo.html: the whole game on one page
```

GitHub runs the first three on each pull request and on main after each merge
(`.github/workflows/been-there.yml`): the browser tests in Chromium and WebKit, in six parts at
once, each engine in three, shared out test by test, about a quarter of an hour (the 3D table is
drawn in software there). A part that fails can be run again on its own. A
push that only changes Markdown or `docs/` after a passing run doesn't test the phones again, and
Markdown alone in this folder runs nothing.

### The first page, and what a browser keeps

`npm run build` writes three pages. `app.html` (a room, the big screen) and the one-phone game's page
start with `src/client/boot.html` in them, the lobby's picture and the game's name, so there is
something to see before any code is in; `dist/demo.html` is the same game as a single file, for opening
from a folder. Files the page asks for carry a mark of their contents (`?v=…`, `file()` in
`src/client/base.ts`), and `dist/client/_headers` tells browsers to keep them for a month: a new build
has new marks, so nobody is left with an old file. The name is drawn from the font by
`python3 scripts/logo.py` (needs fonttools and brotli), the table's photographs by `scripts/photo.cjs`
from the game itself, and by `scripts/share.cjs` from those the picture a sent link shows and the first
page's tiny stand-ins. `tests/e2e/opening.spec.ts` holds the first page to its size and its picture.

What people do is counted with the site's own counter (`src/client/count.ts`; AGENTS.md, "Counting what
people do"): games started, joined, played again and shared, as daily totals. Never a name or an id.
Links say where they were sent (`?from=qr`, `friend`, `poster`).

### What real phones run into

Every page of the game (phones, the big screen, the one-phone demo at changle.ca/trip/demo) tells the
server by itself when something goes wrong there (`src/client/report.ts`): an error in the game's own
files, a promise nobody caught, the page frozen for more than 6 s while someone was looking at it, or
the room out of reach for more than 30 s. At most 8 a page, each problem once. The server keeps one
entry for each kind of problem, at most 200 (`src/server/reports.ts`, the `ReportBox` Durable Object):
how often, since when, on which screens and browsers, in which builds (the commit, `__BUILD__`).
Nothing personal: no names, team names, room codes, addresses or the phone's id, and the browser only
as its family and version ("iOS 18 Safari 18"). Each report is also a line in the Worker's logs
(Cloudflare dashboard, been-there, Logs).

With the 3D board on, a page also says how smoothly it ran (`src/client/ui/frames.ts`, kind
`frames`): the screen's pace, how long frames took to come on a move and otherwise, the script's
share. One entry for each such line (its numbers are rounded, so phones that run alike share one),
at most 40, with the counts behind the latest. That is how a phone nobody here can measure gets
measured: play a game on it, then `npm run reports`.

```sh
npm run reports      # what changle.ca's pages have reported, newest first (GET /trip/api/reports)
```

## Put it online

Cloudflare builds and publishes the game on every push once the repo is connected:
Cloudflare dashboard → Workers & Pages → Create → Import a repository → this repo, with
**project name** `been-there` (it must match `name` in `wrangler.jsonc`), **root directory**
`games/been-there`, build command `npm run build`, deploy command `npx wrangler deploy`.
Durable Objects with SQLite storage work on the free plan.

From a computer instead: `npx wrangler login`, then `npm run deploy`.

## Add quiz questions

The questions are plain data in `src/room/triviaBank.ts`: copy an entry and change it. Each has an
id that is never reused (`cairo-09`: phones remember the ids they've been asked), its city, the
question, three options with the right one first, a one-line fact for after the answer, and the
https page it comes from (the credits page lists it). `npm test` checks every entry
(`tests/trivia.test.ts`): a unique id, a city in the game, three different options, both languages,
no em dashes or curly quotes, and lengths that fit a phone. Only the room imports the bank, so the
answers never reach a phone.

A question comes when a team lands on its city, so each city needs a few of its own. One a city (its
`-01`) is taken from the page the city's rule comes from, and a big screen prints that same fact on
the arrival card: the room leaves that question out while a big screen is on (`onArrivalCard` in
`src/room/trivia.ts` tells by the source). A new question from another page is always askable.

## Change the local hits

Each city's songs are picked in `scripts/songs.mjs` (`PICKS`: artist, title, Apple's track id, and what
a Chinese or English reader sees where Apple's title isn't readable for them). `npm run songs` checks
every one with Apple's Lookup API (the call a phone makes at play time): the right song by the right
artist, not explicit, not live, a remix, karaoke, an instrumental, a re-recording or a cover, with a
30-second preview; a track id that no longer answers is searched for again in the city's storefront.
It writes `src/client/songs.json` (the game's data: id, storefront, title, artist, the preview found
then as the fallback, the Apple Music link) and takes a few minutes (Apple answers about 20 requests a
minute). Nothing is downloaded: previews stream from Apple. `npm test` checks the list
(`tests/local.test.ts`): 3 to 5 a city, every field, both languages readable.

## Numbers you might want to change

* Rio's samba, in `TIMING` (`src/room/protocol.ts`): how long the ready card waits before the lesson
  starts by itself (`danceReady`, 60 s), the countdown (`danceCount`, 5 s), the lesson (`dance`, 40 s:
  64 beats and a pose, so a longer lesson is a slower one) and a computer team's short dance
  (`danceBot`, 10 s at the most: it's over as soon as every person has scored it). The lesson's figures, their words and the teacher's drawing are in
  `src/client/ui/Samba.tsx`; the band is `samba()` in `src/client/sound.ts`.
* Seoul's silence there too: ten seconds (`silence`), and, when everybody else at the table is a computer, five
  (`hush`), in which one of them sneezes six times in ten (`Room.slips`).
* Exchange rates for prices in local money: `RATES` in `src/client/local.ts`, with the date they're
  from (`RATES_DATE`, shown on the credits page). The game's $ counts as US dollars.
* How each city's hello is said and what it means: `HELLO` in `src/client/local.ts`.
* How loud a song plays and how far it dips under the game's sounds: `SONG_VOLUME` in
  `src/client/music.ts`, `DUCK` in `src/client/sound.ts`.
* How long a flight takes on the map (`FLY_MS` in `src/client/art/RouteMap.tsx`), and how strongly a city's
  space takes its region's colour (`tint` in `src/client/art/RoundBoard.tsx`).

* How quickly computers play: `QUICK` in `src/room/beats.ts` (their throws: 1 as a rule, 2 in 快进) and
  `botRoll`, `botEnd`, `bot`, `botHurry`, `auctionGone` in `TIMING` (`src/room/protocol.ts`).
* Room timings (auction countdown, vote time, how soon the computer covers a dropped phone, how long
  the quiz rests between two questions (`triviaEvery`, eight minutes: the lobby's switch says the
  number; `triviaFirst`, four, before a game's first) and its time to answer, the turn clock's 60 + 15 seconds): `TIMING` in `src/room/protocol.ts`.
* The lobby's 更多规则 (more rules, folded under the host's other settings): the starting cash
  (`START_CASH_CHOICES` in `src/engine/config.ts`: $1,000, $1,500, $2,000; in a game to the target the
  target moves with it, `withStartCash`), auctions on or off (`auctions` in the game's config: off, a
  city its visitor doesn't buy stays with the bank), and hidden money (each phone gets the other teams'
  cash and worth as -1 until the end, `gameView` in `src/room/room.ts`; the big screen gets none).
* 拿错行李 and 休息室奖池: how many cases hold what and what three are worth (`BAG_KINDS`), the bank's share
  of the pot and how much further a game to the target goes (`POT_SEED`, `POT_TARGET`) in
  `src/engine/fortune.ts`; how quickly a computer opens its cases (`botBag`, `bagsUp`, `bagsShow`) in
  `TIMING`; when things happen on the carousel (`CLAIM`) in `src/client/world3d/claim.ts`.
* 空投: when one comes, how many parcels, what they're worth, how long they fall, what the computers
  catch and how much further a game to the target goes (`DROP`), and the dates it rains red envelopes
  (`NEW_YEAR`: the table ends in 2032, and a year that isn't in it has parcels) in `src/room/drop.ts`;
  how big things are on a screen and how near a finger has to come (`HALF`, `SLOP`) in
  `src/client/world3d/fall.ts`.
* 我的护照's dice: what each pair looks like and which region gives it (`DICE_LOOKS`, `DICE_OF`) in
  `src/client/diceLooks.ts`, their names there too; their pictures on the page come from
  `node scripts/toys/dice.cjs`. A new pair goes into `DICE` in `src/room/protocol.ts` first: the room
  passes on no other.
* 世界大动荡 (world upheaval, in 更多规则, on unless the host turns it off): what each of the six does
  and the shares and amounts (`WORLD`, `CRASH_SHARE`, `AI_GIFT`, `WORLD_ROUNDS` in
  `src/engine/world.ts`; what it does at once is `worldEvent` in `src/engine/play.ts`), how often
  (`worldEvery`, 20 minutes; `worldShort`, 8, a 15-minute game's only one) and how long its moment holds
  the table (`worldCard`): `TIMING` in `src/room/protocol.ts`. One comes at the start of a turn, once the
  last throw has played on the screens and no question is up (`dueWorld` in `src/room/room.ts`); the
  computer waits for it. Tests set `worldEvery` and `worldOrder` (rooms, with `ALLOW_TEST_SETTINGS`;
  the one-phone demo, `window.__demoTest`).
* New Year on the board (December 31, as each real city has it): how long the count and the fireworks are
  (`LEAD` in `src/client/midnight.ts`, `SHOW` in `src/client/world3d/year.ts`), how far each city's clock is
  ahead of UTC then and what it says (`AHEAD`, `WISH`: a new city needs both). To see one, put
  `window.__yearShift` (ms) on the page before it loads; `tests/e2e/midnight.spec.ts` shows how.
* Prices, rents, target lines: `src/engine/config.ts`. After changing them, run `npm run sim`
  to see the effect; `npm test` will then (deliberately) fail until `tests/fixtures/report.json`
  is updated to the new numbers.
