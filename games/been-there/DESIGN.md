# 到此一游 · Been There, Bought That: design

How the game looks and moves, where each part of the look lives, and what a design change has to
keep. For whoever adjusts the design next. How to run and deploy the game is in
[README.md](README.md).

## The look

It is one of changle.ca's games, so it wears two looks, one inside the other:

* **The frame is changle.ca's.** Buttons, panels, sheets, fields and type are the site's night room
  (`party-games/DESIGN.md` in the site's code): Unbounded headings and Figtree text, pill buttons,
  sheets that rise with a handle, and a bilingual title (the reader's language leads). What floats
  over the table is near-solid night glass (`--glass` in `hud.css`), never a blur: the picture under
  it is drawn again every frame, and a blur would have to be as well. The game's gel is **#ff8a6b**:
  the one thing to press on each screen is in it. Gold (`--gold`) is for winning: the ring round a
  face, what's still missing, who won. Night only, like the rest of the site.
* **The printed things are the game's own.** Step 5 picked them from three directions (the style
  sheet, `dist/styles.html`, still shows all three): **the golden age of travel**, 1930s posters,
  luggage labels, passport stamps and boarding passes. Navy paper, cream ink and vermilion, type
  like a departures board. They keep it inside the frame: the board, posters, stamps, the
  passport, the characters, dice, banknotes and cards, the ticket strip across the top of each
  question, the city names on the arrival postcard, the big screen's departure board, the
  touchdown and the finale's stamps.

* **The board** is a round turntable with a toy sea in its middle, an island for each region (below, "The
  islands in the middle"); the ring round it is printed, each city's space washed in its region's
  colour. A screen that can't have the 3D table shows the same toys on the same islands, as pictures
  (below, "The board without 3D"). A team crossing to another region flies there, from island to island.
  On a phone the player picks how big the board is drawn (below, "The map's size").
* **A board on a table**, as the original Monopoly is: seen from a chair, it leans back at rest, 26
  degrees on a phone or a laptop, at every size of its map, and 38 on the big screen (`boardLean` in
  `ui/Board.tsx`; until 11-12 a phone's board, and a laptop's bigger map, lay flat). With the 3D
  board up, a phone's or a laptop's leans 38 (`LEAN.table3d`, since 12-20; it eases there as the 3D
  picture comes up, and back if 3D is turned off): seen from lower down the travelers stand as
  people, the houses and landmarks have sides, and the table and what's on it show beyond the
  board's far edge. Seen from 26 it was a drawing with small figures on it. Two fingers still set
  it anywhere from 12 to 50, and a phone that has set it keeps its own. A bigger map is
  that table seen closer: the map zooms and drags the board as it shows, leaning (`.board-pan` round
  `.board-view`), and follows a token where it shows (`place`, through `project`). The lean is the
  ride's camera at rest (`rest` in `ui/Ride.tsx`, one CSS transform on `.board-view`); `leanFit` finds
  how much bigger and lower to draw it so the leaned ring fills the box it had flat. A phone's own move
  starts from its map and ends on it: the camera carries the map's zoom and pan over the leaning board
  (`mz`, `mx`, `my`, written before the perspective), so neither end jumps. A new lean eases over 0.6 s
  (`.easing`), with reduced motion at once; a move's camera writes every frame and hands the board back
  at rest at once, even cut short. (Eased back instead, a pushed-in big screen's board ran 512 px off
  the screen for a moment, no longer inside the ride's clipped box: `tests/e2e/tv.spec.ts` caught it on
  WebKit.) The board is a
  thing too (`BoardDefs` in `art/RoundBoard.tsx`): its edge under its face (more of it shows as it
  leans), its soft shadow on the table, a lamp's light from the top left with its pool on the table
  behind, and lacquer on the colour bands. **What stands on it stands up**: the tokens, the buildings
  and the news and world tags are stretched back up by 1/cos(lean) (`standOf`), so they keep their
  height instead of lying down with the board; what is printed on it (codes, signs, owners' marks,
  stamps) lies flat. An owner's mark is a chip with its shadow under it.
* **The buildings** (`Buildings` in `art/RoundBoard.tsx`) stand up on a city's space like the tokens,
  upright while the table turns: little models drawn in code, with a front, a side in shade and a roof,
  1.5 times their drawing (`BLD_K`; it was 1.3), with their shadow on the space under them.
  One to four green houses side by side, or a hotel of three floors with lit windows and a sign on its
  roof carrying the city's own picture (the pyramid, the gondola, the die…): the city's landmark at a
  size a phone can still read. **A new one comes up out of the ground**: the ground opens under it, it
  pushes up through it (clipped at the ground until it's out: `#rb-above`), stretched as it rises,
  squashed as it lands, and settles; clods fly, dust puffs out both ways and a ring of dust spreads.
  Houses one after another, a hotel floor by floor with its roof dropping on (0.8 s each, 0.16 s
  apart). On a laptop and the big screen a big one comes up first where it's going to stand, 3.2 times
  its size, lands with a jolt that shakes it and shrinks to its place (`BuildFx`); on a phone the city's
  row in the 我的 sheet has its own ground with the same moment at twice the size (`Lot`), and above
  the sheet the city lights up and the map looks at it for 2.6 s as it's tapped (`ui/spot.ts`, `look`
  in `ui/mapView.ts`), so the building comes up in sight there too. Sold, a building sinks back into the ground in dust; with a sound for each: a
  rumble, a thunk for each part landing and a chime (a hotel's a chord and a bell), a sinking one, and
  a card turned for a mortgage. What was there when the board first drew stays still.
* **Life between moves.** Every 2.4 s one thing on the board moves for a second: a token that isn't on
  turn looks round or bobs, or a hotel's sign swings and its windows blink (a city's owner mark gives a
  bounce while there's no hotel yet). One at a time, so a phone draws only that small part again; never
  during a move, with the page hidden, or with reduced motion.
* **Life on the map** (`art/MapLife.tsx`): now and then (every 13 to 19 s, 7.6 s a flight) a little
  airliner flies over the map between two cities the teams have been to, in different regions, the way
  a token flies it, its contrail behind it; and each city with buildings on the ring glows on the map, a
  hotel's brighter and wider. It lies between the picture of the islands and the board (the landmarks
  and the tokens stand over it) and turns with the table. A plane is a small box the
  browser moves by itself, so nothing of the board is drawn again for it; the glows stand still (a
  light that never stops would keep a phone drawing frames all the time). One plane at a time, none
  while a move plays, with the page hidden or with reduced motion.
* **Six characters**, one per team colour, each with six moods (idle, happy, shock, sad, curious,
  smug): 咔嚓 Click, 呼呼 Snooze, 小旗 Flaggy, 背背 Packy, 箱箱 Trunky, 球球 Globey. They are vinyl toys
  (below, "The board in 3D: toy travelers"), or their pictures. On the board they
  stand at 0.88 of their drawing on a phone or a laptop and 0.78 on the big screen (`TOKEN_SCALE` in
  `art/RoundBoard.tsx`). The one whose turn it is hops.
* **Everybody shows their face.** Every game begins with all the teams on one space. Two on a space stand
  one behind the other, both in line with it; more in two rows, as for a photograph, a little smaller the
  more there are (`slots`); teams on spaces next to one another step aside for each other, along
  the ring no further than the edge of their own space, and inward (`standing`). It's worked out in the
  board's plane and doesn't mind which way the table is turned, so nobody moves because it turns. The
  nearer to the viewer is drawn in front, and those sharing a space wear their team's letter, like the
  owner's mark on a city. The 3D board's toys stand on the same spots, worked out for their own size
  (`TOY_SCALE`). (Until 12-22 they stood in pairs, each pair further in, made for small drawings: of six
  toys on Departure the big screen showed two, the others behind them. `tests/slots.test.ts` turns the
  table all the way round and measures each face.)
* **Nobody changes places in a blink.** As one of them leaves or another comes, each of the others takes the
  place nearest where it stands (`placesOf`: nobody crosses to the other side of the group), a newcomer the
  one on the side it walks in from, and steps over to it with a little hop, growing or shrinking on the way;
  the one that goes steps out of the group onto its line, and into the next group where it lands. That goes
  by the frames that are drawn, not by the clock: a throw is when a slow big screen draws none for a moment.
  Watching another team throw, nobody moves while the dice roll: they close up as it sets off (before that
  they'd stand in front of it). It walks along the ring beside the spaces, as big as one alone, from where it
  stood, and only over its last two spaces aside to its place (`stride.ts` `lineAt`, the 3D board's too).
  (Until 12-22 places went by the teams' order, and on the drawn board everybody was in the new one in a
  single frame, up to a seventh of the board's width away. The 3D toys always stepped over, but not in size.)
* **Each city** has a poster built around its rule (Venice floods, Tokyo's trains are packed) and a
  passport stamp whose outline is its region's shape.
* **Moments are animated**: dice landing, banknotes changing hands, cards coming off their deck, the first-person
  touchdown in each new city (out of the plane window, through the clouds, the real local time and
  the live weather), and the ending (at the same table: "The screens", below).
* **The report card (战报)** follows the ending (`ui/ReportCard.tsx`, `ui/tripReport.ts`), from what the
  room counted for each team over the game (`Tally` in `room/protocol.ts`, sent only once it's over):
  up to five awards in a fixed order (top landlord, priciest night, quiz champ, auction ace, hottest
  dice with three throws or more, doubles king, Immigration regular; nothing for nothing, a tie
  shared; the big screen has room for four), and the dice, a bar for each total of two against a dot for
  the long run, with the numbers in words, so nobody has to wonder whether they were loaded.
  **The picture to send** (`ui/reportPicture.ts`) is a poster, 1080 × 1350: the winner's traveler, arms
  up, in a gold ring over the table out of focus, who won, every team, the awards, and a code to scan
  that opens the game (`?from=poster`). A JPEG, a fifth of a PNG's weight. It's shown in a sheet to press
  and hold (a data address, which WeChat saves too), share where the phone can, or download (a blob
  address of plain bytes: a data one downloaded nothing on an iPhone). An iPhone that can share gets one
  button instead, 存到相册或分享: a web page can't put a picture in Photos and a download goes to the
  Files app (from the Home Screen, nowhere), but the share sheet's 存储图像 puts it in Photos. The sheet
  sits beside the card, not in it: the card's entrance moves it, and a moving card holds a fixed sheet
  inside itself.
* **The printed things are drawn in code** (SVG, CSS, a canvas for the paper grain) and the sounds are
  synthesised in the browser. What's real comes as files, each credited: the cities' photos and
  recordings (below), the songs (streamed from Apple), and the
  game's own music (written for it in code, played with sampled instruments: "The music", below).

## The screens

Laid out again on 12-21, after playing it through as somebody new to it, on every kind of screen. What
each has to keep doing:

* **The table is the screen.** The 3D picture is drawn edge to edge and what the page has to say floats
  over it: who's playing along the top, one card when there's something to answer, one bar at the bottom
  with the big round button in its middle. Upright they stack; on a screen wider than tall what to do is
  on the right (`SIDE` in `ui/floats.ts`, and the same line in `hud.css`). The board is a square inside
  the screen, as big as what floats leaves room for (`ui/frame.ts`: pure sums, `tests/frame.test.ts`), and
  its map looks at the middle of what's free at the moment (`useHud`): a card coming up moves the view
  over, never the square. Anything that floats says so (`data-hud`).
* **One thing to press.** The big round button is what this team can do now (掷骰子, 结束回合); on another
  team's turn it's that team's face. A question comes up as a card with what it's about, its picture and
  what answering costs ("买完还剩 $1,360"). A turn with nothing left to do in it ends itself: a ring runs
  down round the button and any touch stops it (`nothingLeft` in `ui/tips.ts`; 设置 turns it off).
* **The lobby is a photograph of the table** (`table-tall.webp`, `table-wide.webp`, made by
  `scripts/photo.cjs` from the game itself) with 开始 on it: all six travelers in a row, the islands behind
  them. They stand in the upright one's upper third and the wide one's left half, clear of the card, which
  is a size smaller in a phone's browser with its bars up (under 780 px) and the picture a little higher
  (`hud.css`; `boot.html`, the first thing anyone sees, moves its own the same). On the card, in one screen:
  how long (15 minutes, about 40, an hour), who's playing, how many people and how many computers (two
  counters), 邀请好友 beside 开始; the other rules are one tap away (玩法设置). A game left unfinished on this
  phone is a gold bar over all that, 接着玩 on it, and 开始 says 开新的一局. In a room its host has the link first:
  the code to scan and one white button that sends it, the brightest thing there but for 开始. A phone that
  opens the link is a player at once. A game moved to a room from one phone waits with the same things in a sheet
  over its own table (`ui/Gather.tsx`): the link, who's on which team so far, and 接着玩, always in reach.
* **It teaches itself** (`ui/tips.ts`, `ui/Tip.tsx`): a new player gets a few words at the moment they
  matter (the throw, the goal, buying, building, a deal, an auction), each once or twice in a phone's life
  (`bt.told`). 怎么玩 is four pictures (`ui/HowTo.tsx`). No form, no manual, nothing to type.
* **My cities** (`ui/Deeds.tsx`) are shelves, one for each set it has a part of: what's missing is a pale
  outline with the face of whoever has it, and a full set has one button that builds where the rules allow
  next. One city short of a set, 去换 opens the trade with a price already on the table
  (`engine/helper.ts`), and a computer team says beforehand whether it would agree.
* **Sheets** (`ui/common.tsx`, `ui/drag.ts`) follow the finger down and go with a flick; the phone's back
  button closes what's open and never leaves the game (`ui/back.ts`: one entry in the browser's history
  while anything is open).
* **The ending** (`ui/Finale.tsx`) is at the same table, not built again: the camera goes down by the
  winner, who dances, with fireworks; the teams are read out last to first; then another game, or the
  poster to send.
* **The big screen** (`ui/Screen.tsx`, `tv.css`) is the same table for a room to look at. Every size on it
  goes by the screen's own (`html.on-tv`: 1rem is 23 px at 1920 × 1080), so a 720p projector and a 4K TV
  show the same picture, and the smallest words can be read from a sofa. The teams are plates along the
  top, the leader's with a crown; down the right, whose turn it is and whatever is on, shrunk to fit if it
  has to be (`ui/Fit.tsx`), and the last things that happened. What a team says from its phone comes out
  from under its plate, and its traveler acts it out on the table. Its lobby is the photograph and a code
  that scans from across the room.
* **The first second** (`scripts/build.mjs`, `src/client/boot.html`, `boot.ts`): the page's own first bytes
  are the lobby's picture and the game's name, drawn (`art/logo.json`, made by `scripts/logo.py`), so there
  is something to see before any code is in. Files are asked for with a mark of their contents (`file` in
  `base.ts`) and kept by the browser for a month (`dist/client/_headers`). A link sent to a friend shows
  the table (`media/3d/share.jpg`, 1200 × 630).

## See it while you work

* `npm run build`, then open `dist/demo.html`: the whole game on one page with no server. One phone
  plays every human team; the rest are computer teams.
* `npm run dev`: the online game at http://localhost:8787/trip/. A phone is `/trip/r/<code>`, the
  big screen `/trip/tv/<code>`. To reach the finale quickly, start it with
  `npm run dev -- --var ALLOW_TEST_SETTINGS:1` and make the room by posting
  `{"mode": 60, "test": {"speed": 0.15, "testRounds": 2}}` to `/trip/api/rooms`.
* It is night only, whatever the phone's light or dark setting, as on changle.ca.

## Where each part lives

| File | What |
| --- | --- |
| `src/client/art/art.css` | The printed things' inks (paper, ink, map, dice, coins, banknotes, weather), their three fonts, and the board, posters and stamps. |
| `src/client/hud.css`, `drop.css`, `album.css`, `tv.css` | A player's screen (what floats over the table, the lobby, the sheets, the ending), the drop's layer over all of it, 我的护照, and the big screen's. They come after `styles.css`. |
| `src/client/styles.css` | The frame: changle.ca's night tokens (`--night`, `--dusk`, `--gel`...) and the names the screens use (`--bg`, `--surface`, `--accent`...), the fonts, buttons, panels and sheets, the board's place in the page, and the scenes (a move, the touchdown, cards, the quiz). |
| `src/client/art/characters.tsx`, `flat.ts`, `flat.json`, `src/client/media/flat/`, `scripts/toys/flat.*` | The six characters and their moods; the pictures of the toys, the islands and the landmarks for the board without 3D, where each goes, and what makes them. |
| `src/client/art/posters*.tsx`, `stamps.tsx` | The 22 city posters and passport stamps. |
| `src/client/art/RoundBoard.tsx`, `RouteMap.tsx` | The round board, and its middle: whose the cities are (plates, landmarks, flags), flights (and the drawn world a page without the game's files has there). |
| `src/client/art/dice.tsx`, `Passport.tsx`, `LandingCard.tsx`, `icons.tsx`, `texture.ts` | Dice, the passport, the arrival card, small icons, paper grain and stamp speckle. |
| `src/client/world3d/`, `ui/World3D.tsx`, `ui/stage3d.ts`, `src/client/media/3d/`, `scripts/toys/` | The board in 3D: the travelers (vinyl toys, their moves, their faces, their things: `toy.ts`), the toy sea and its islands in the middle (`isles.ts`), the room it sits in (`room.ts`: the table, the window's sun through the day, the lamp at night), the shadows, the board's edge; how the layer is fed from the 2D board, and how the models are made. |
| `src/client/ui/` | The screens: `Game.tsx` and `Hud.tsx` (a player's), `Screen.tsx` (big screen), `frame.ts` and `floats.ts` (where the board stands among what floats), `Board.tsx` and `mapView.ts` (the board, and its size and drag on a phone), `Decision.tsx` (the questions a team answers; `aim.ts` the spaces they're about, lit on the board), `Trivia.tsx` (the waiting teams' quiz: the pop-up and the card to read), `TurnClock.tsx` (the turn clock's countdown), `Moments.tsx` (dice, banknotes, cards; `notes.ts` the bills a sum is paid in), `Ride.tsx` and `ridePlan.ts` (the first-person move), `Touchdown.tsx`, `Finale.tsx`, `Lobby.tsx`, `Home.tsx`, `Settings.tsx`, `Fullscreen.tsx`, `common.tsx` (team colours, chips, buttons). |
| `src/client/sound.ts`, `controls.ts`, `fullscreen.ts`, `keyboard.ts` | Sounds; vibration and shake to roll; full screen; sheets above a phone's keyboard. |
| `src/client/music.ts`, `ui/localSong.ts`, `ui/Local.tsx`, `src/client/local.ts`, `src/client/songs.json` | Being there: the local hit a second visit plays (the player; which song, when, on which device; "Now playing"), the arrival card's local part, prices in local money, and the data (songs, hellos, exchange rates). |
| `src/client/bgm.ts`, `ui/bgmPlan.ts`, `ui/Bgm.tsx`, `src/client/bgm.json`, `src/client/media/music/`, `scripts/music.mjs`, `scripts/music/` | The game's music: the player; what plays, how loud and on which device; the files and their loop points; the score and the script that plays and mixes it. |
| `src/client/i18n.ts` | Every word on screen, in Chinese and English. In Chinese a name filled in (a team's, a player's, a city's: `NAMES`) sits right against the Chinese round it, 「红队到了开罗」; the strings keep their spaces for a name in letters, and next to a number, money or English the space stays: 「还有 3 轮」, 「等 Steve …」 (`t`). |

## Tokens

* **Colours are tokens**, one set, all on `:root`. The frame's are copied from changle.ca
  (`src/styles/global.css` in the site's code): if the site's night changes, change them here
  too. The printed things' inks are in `art/art.css`; posters, passports, dice and coins keep
  their own colours.
* **Team colours** (`TEAM_COLORS` in `ui/common.tsx`) are the characters' colours
  (`characters.tsx`): change them together.
* **Fonts** (SIL Open Font License, licences in `src/client/fonts/licences`). The frame uses the
  site's two: Unbounded for headings, figures and codes (`--ui`), Figtree for everything else
  (`--font`). Neither has Chinese, which falls back to the phone's own font, as on the site. The
  printed things use their own three: Big Shoulders Display and ZCOOL QingKe HuangYou (`--display`)
  and Space Mono (`--mono`); keep those off the frame. ZCOOL is cut down to the characters the
  game uses: after adding Chinese words, run `npm run fonts` (`npm test` fails until you do).
  Anything players type, such as team names, goes in the text font.

## What a design change has to keep

Each of these was measured or is tested. Check them again after a change.

1. **A phone never scrolls sideways.** The page is never wider than the phone, down to a 320 px
   iPhone SE in English with long team names. The browser tests check this on every tap. City names
   are never cut short: on the ride's departures board one that doesn't fit wraps onto a second line.
   A bigger map stays inside its box (`.boardwrap.zoomable` clips it); a trade's two sides stack on a
   phone under 360 px.
2. **Nothing runs off the big screen.** It fits at 1600×900, 1366×768 and 1280×720, sized from the
   screen itself. The column beside the table shrinks its cards when they're taller than the room, in the
   game and at the end (`FitColumn` in `Fit.tsx`).
3. **The night.** The characters are drawn in navy ink: on the night they need the thin paper
   edge (`--face-edge`), or poles and legs disappear.
4. **Reduced motion.** The game's own switch stops every animation. The system's "reduce motion"
   setting must stop any new long or looping animation too (see the finale's block in
   `styles.css`). Animation is decoration only: the numbers, cards and log always say everything.
5. **Smooth on a mid-range Android.** With the CPU slowed 4×, the finale held about 57 frames a
   second (`npm run perf` measures the board). Animate `transform` and `opacity`; avoid big blurs
   and filters, and anything that redraws every frame for long. The falling paper cost the most,
   so phones get 24 flat pieces and the big screen 44 tumbling ones.
6. **Taps land where they're meant.** A new question ignores taps for 350 ms (`.settling`), so a
   tap meant for the last one can't answer it; the quiz's pop-up too. Buttons are 50 px tall, and
   nothing you tap is under 44 px: small text buttons, the top bar's menu and full-screen buttons,
   the pills (language, map size, poster or photo), a setting's whole row, the lobby's QR toggle, a
   trade's cities (`tests/e2e/phone.spec.ts` checks every key screen at 390x844, 375x667 and 320x568).
   Nothing looks tappable that isn't: answers are buttons only where they can be given. Text a player
   needs (labels, tags, the tab's count) is 12 px or more; only printed things go smaller.
   **What a team has to answer is always on top and never covered.** It's always first in the play
   window, above the arrival card, the turn's card, the world's news and the travel news (`PARTS` in
   `ui/Game.tsx`: one order that never changes; moving the question up only on the team's own turn,
   Preact now and then left it under the news, 11-28). On a phone held sideways the quiz's pop-up and
   the world's news come down over the board, never over the column with the play window. A first
   visit's landing scene keeps off the play window on every phone: it plays in the free part of the
   screen beside it (the board's column held sideways or on a wide screen, the top of an upright
   phone) and gives way to Rio's lesson (`useBeside` in `ui/Touchdown.tsx`; it used to cover the
   whole screen, so a tap on 掷骰子 under it only skipped it). `tests/e2e/decide.spec.ts` plays the demo
   held both ways with the news in force and taps each question's button where it shows. And a tap
   is never lost to a dead connection: one the room doesn't answer
   within 3 s, or one tapped while the connection is down, opens a new one at once and goes again on
   it if the room still waits for it (`client/net.ts`, `tests/net.test.ts`). (11-28 Steve: 结束回合
   and 掷骰子 sometimes did nothing.)
7. **The waiting teams' quiz pops up at the top**, in the same place every time, over everything on
   a phone but a party forfeit, the landing scene included (only the forfeit and the speed test's
   readout, which takes no taps, are stacked higher: `tests/trivia.test.ts` holds every layer in
   `styles.css` to that): over the board when the phone is held sideways (the answers side by side;
   the column with the play window stays clear, 11-28), top centre on a laptop, at the head of the "now" column on the big screen. All of it shows
   without scrolling: `tests/e2e/quiz.spec.ts` checks 390x844 on the phone's own turn and another's,
   375x667, a phone held sideways, a 320 px iPhone SE in English with the longest question the bank
   allows, and the big screen at 1366x768. Only a phone that can answer gets the pop-up (with
   这题不答 to pass); others read it in their play window.
   **It comes rarely, and with a landing**: once eight minutes have passed since the last question
   (four since the game's start, for its first), the next team to land on a city brings the teams
   waiting a question about that city. It comes up when the move has played and the stamp is down, 4.5 s after the throw, or
   10 s after it on a team's first visit, when the landing scene plays first (on a big screen, for
   everyone). A question that popped up at the start of every turn kept
   covering the play window. While a big screen is on, the question isn't the one its arrival card
   answers (the fact behind the city's rule, printed there).
   **It needs someone there to answer.** With only computer teams waiting (a person playing the
   computer, on their own turn) it waits until that turn is over: the person is asked about the city
   they've just been to, while the computer teams move. On one phone for every team it never comes
   up over a move: between two turns, before the next team throws, or while a computer team moves.
   **It never covers what the landing asks of the table.** It waits for the team to decide whether to
   buy, and for an auction, a vote or Rio's dance and scores; after one the waiting teams took part in,
   it leaves them 4.5 s to see how it came out. One that had to wait doesn't come up over another
   team's move either: 4.5 s after the throw at the soonest.
   **First come.** Once a landing has brought a question, it keeps it until it comes up, even when
   that team moves on (doubles, a card, Immigration) or others land meanwhile: it's about the city
   the team has just been to. Taking it over with each newer landing would start its wait again
   each time, and where teams play fast it never came. Only one waiting for someone to answer it
   gives way to a newer landing.
8. **Never colour alone.** Each region's cities have a shape (on the board, the stamps and the city
   lists) and each team a letter and a character, for colour-blind players (tokens sharing a space
   wear their letter too).
9. **Our own work.** No photos, fonts, sounds or maps we can't license. Posters leave out modern
   buildings whose designs are still protected, and trademarks. The credits page lists every source
   and licence.
10. **The keyboard never covers what you type.** A phone's keyboard covers the bottom of the screen
   without making the page shorter (iPhones, Chrome on Android): while it's up over a field in a sheet
   or the play window, they sit on top of it and the field scrolls into sight (`keyboard.ts`, from the
   visible part of the screen, `visualViewport`). Fields in the page itself the browser brings up.
   Sheets keep their title and close button at the top while what's in them scrolls.

Then run `npm run typecheck`, `npm test` and `npm run test:e2e`. GitHub runs them on every push,
in Chromium and in WebKit (the engine in iPhone Safari and WeChat on iOS). Speed is held in
Chromium only: GitHub's WebKit draws without a GPU on two shared cores, nothing like an iPhone, so
there the tests hold what happens, not how fast (a real iPhone's numbers: the menu's 测速, in the
playtest).

## Photos and recorded city sounds

Every city has a real photo and a few seconds of a real recording made there. All are free to use
(public domain or CC0, CC BY, or CC BY-SA; no NC, no ND). `src/client/media.ts` says where each one
comes from and who made it, and the credits page lists them all.

* **Photos** come from Wikimedia Commons. `src/client/media/photos/<id>.webp` is 1280×720 and
  `<id>-s.webp` 640×360, both cropped to 16:9. They sit alongside the posters rather than replacing
  them. In a city's sheet the photo fades in over the poster once it has loaded, and a switch goes
  back and forth between the two, with the photo's credit beside it. On the big screen's arrival
  card the photo comes in 2.6 s after the poster, with its credit in the corner (not in the narrow
  one-column card, whose poster is small and upright). A photo that can't load leaves the poster.
  Each has an alt text in both languages.
* **Recordings** come from Freesound. `src/client/media/sounds/<id>.mp3` is about 5 s, mono,
  levelled to about -20 LUFS, 64 kbps. A city's recording is fetched when its touchdown starts and
  plays instead of its sketch in the browser (`CITY_SOUND` in `sound.ts`). The sketch plays when the
  recording hasn't loaded, or can't (the demo opened from a file or in an artifact).
* **They ship beside the game**, at `/trip/photos` and `/trip/sounds`, and are fetched only when a
  city comes up, so the first load and the one-page demo stay as small as before.
* **Choosing another.** Read the file's own page for its licence and author, not the search
  result. Leave out photos with recognisable people, logos and trademarks, and recent buildings in
  countries without freedom of panorama (France, Italy and the UAE are among them; the Eiffel Tower
  lit at night is a known case). Leave out recordings with clear speech or music someone else
  wrote. Say what was changed (cropped, cut, levelled) on the credits page.

## The map's size

A phone or a laptop draws the board at the size the player picks (`prefs.mapSize`, kept on the
device): in the menu (地图大小: 小, 中, 大), or with the round button in the board's top right corner,
which goes round the three, its marks saying which it is (over the bar's right end now that the table
fills the screen). The big screen always fits the whole board.

* **Small** shows the whole board in what's free of the screen. **Medium** draws it 1.5 times as big and
  **large** 2.2 times (`ZOOM` in `ui/mapView.ts`); the screen shows part of it, which a finger (or the
  mouse) drags round, a flick gliding on, a little past the edge and back. A drag never opens a city; a
  tap still does.
* **Who starts where.** A phone (under 600 px the short way) starts at medium: the whole board is only
  about 290 to 370 px across there, which puts the airport codes at 7 to 9 px and the tokens at 20 px.
  A tablet or a computer starts at small: its board is 560 to 640 px already.
* **Where it looks.** The view follows the token of the team on turn, in step as it walks (it never
  shows where a token will land before it gets there), and stays on the board's edge rather than show
  the night past it. With the play window up over the bottom of the board, the token stands in the
  middle of the part the window leaves, as far as the board's edge lets it (`cover`: measured as the
  window is laid out, and again as it grows or shrinks). The window is no taller than its question
  needs, and never more than about half the screen (54%: a longer question scrolls inside it, its
  answers held at its foot): your roll takes about 225 px of an iPhone 13's 664, the dice with one
  line under them (shaking, and where building is; "your turn" is the banner over the board's). A drag leaves it where the player put it until
  the turn passes or a size is picked. A big rent pushes in on its city for 2.6 s, to 1.6 times at
  least, even at the size that shows the whole board (`look`).
  Moving it is one CSS transform on `.board-pan`, a frame round `.board-view`, written on the animation
  clock and a layer of its own only while it moves (standing still, it's drawn sharp).
* **Whose turn it is.** As the turn passes the view pushes in on the team now on turn, slowly, and
  comes back, as a camera would (`TURN_PUSH` in `ui/mapView.ts`): an eighth closer at the most,
  starting 0.35 s after the turn passes (the view is on its way over to them first) and staying in
  3.2 s. It goes in and comes out smoothly, two eases in a row (most of the way in by 1.7 s, out by
  2.5 s), so it neither starts nor stops suddenly, and a turn passing in the middle of one (the
  computer teams play quickly) only dips it. By the clock, where frames come slowly too. Not at the
  size that shows the whole board, which stays still; not with reduced motion; a finger on the map
  ends it; this phone's own move takes the view over as pushed in as it is and gives it back at the
  size's own (a turn that passed meanwhile gets its push then). With the 3D board the camera is the map's, so the travelers and the table come closer
  with it. (Under a test robot it's off, the tests measuring a map at rest, unless one asks:
  `window.__turnPush`.)
* **Two fingers.** On a phone two fingers do what they do on a map app (`onSize`, `onTurn`, `onLean` in
  `ui/mapView.ts`, worked in `ui/Board.tsx`). Pinched, the map grows or shrinks under them, the point
  between them staying between them, up to a little past large; let go, it settles on the nearest of
  the three sizes, kept as if picked from the menu, the view staying where the fingers left it.
  Twisted past 12°, the table turns with them as a lazy Susan does, about its middle, and stays turned
  until the turn passes (then it turns back to where it rests, as it always does). Both moved up the
  screen together, the board leans back further (seen from lower down, so the travelers, the houses
  and the landmarks stand up off it), down, it lies flatter: 12° to 50°, half a degree at a time,
  kept on the phone (`prefs.tilt`, `bt.tilt`; 26° untouched). Both along together, the bigger map goes
  with them. The game's page never scrolls (`.game` is `overflow: clip`), so every finger on the table is
  the map's; Safari's own page pinch stays off the board (`gesturestart`). On a laptop, Ctrl and the wheel (a
  touchpad's pinch) zoom about the pointer the same way. Not on the big screen, and nothing during a
  move (its camera has the view). Gestures move the view at once: nothing eases or slides.
* **Your own move.** The ride's camera takes the view over where the map is (`release`): the dice
  tumble over the map as it was, the camera pushes in from there, and pulls back out to the map's size
  over where the token landed (`adopt`). One camera, no jump at either end, and nothing is drawn again
  at the throw. Flat (reduced motion, first-person off) the view goes along with the token as it walks;
  with reduced motion it holds still and is over the landing once the token is there.
* **Which way to hold it.** It plays either way, and is best sideways: a phone held upright is told so
  once a visit, as a game starts (`ui/Turn.tsx`); on Android a tap on that turns the page.
* **Where else it shows.** Held sideways, the board is in what the card on the right leaves. Other teams'
  tokens walk and stamp on the bigger map (their stamp is inside the frame that moves). The one-phone demo
  plays the same.

## Being there: the local hit, the arrival's local part, local money

Issue #44's parts 2 and 3 (its part 1 was the real world in the middle of the board, from NASA's
satellite pictures; it gave way to the islands on 12-22).

* **The arrival card says where you are, right now**: the city's hello in its own script, how to say
  it (谐音 for a Chinese reader, a respelling with the stressed part in capitals for an English one;
  none where the reader can read it already) and what it means; the local time (`Intl`, the city's
  IANA time zone, `art/places.ts`); the weather now (`weather.ts`); the local money and what $1 comes
  to there; and on a landing that paid rent, the rent in that money. Small and quiet, under the city's
  name. On the big screen the money rides on the hello's line, so the card still fits its column at
  1600x900 without shrinking (at 1366x768 `FitColumn` takes it to 94%).
* **Prices in local money** sit beside the game's: in the buy prompt and the auction (`CityBrief`), and
  in a city's sheet (price, rent now). Smaller, muted, in brackets: "$250 (≈ ¥39,000)", "$250（约 3.9 万日元）".
  Rounded to two figures: it says roughly how much, never more. A fixed rate table with its date
  (`local.ts`); nothing for Las Vegas and New York, where the game's $ is the money already.
* **A first landing plays the city's recording; landing there again plays a local hit** from just
  after the stamp until the team's turn ends (or it moves on: doubles, a card, Immigration), then
  fades out over 2 s. The 30-second preview loops with a 1.5 s crossfade. A city's songs come round in
  turn (each landing there moves them on by one, from a place of each game's own), so the same one
  doesn't play twice running. No song for a team the computer is playing: its turn is over before its
  token is down on the screens.
* **One device plays it**, so a room never hears the same song from several phones a little out of
  step: the big screen when one is on (as with the city recordings and Rio's band), otherwise the
  first online phone of the team that landed, otherwise the host's. Every other screen shows "Now
  playing" and where it plays ("大屏正在播放", "Mia 的手机正在播放"). A phone's is a row across the bottom
  of the arrival card; the big screen's sits under the standings, clear of the arrival card.
* **Under the game's own sounds.** Every sound the game makes ducks the song (to 30%, back over 0.6 s
  after it ends, `sound.ts`), and it's held down altogether through a pause, Seoul's ten seconds of
  silence and Rio's samba lesson. Nothing is fetched or played while the sound is off on the device
  that would play it; its "Now playing" says so, with a button to turn the sound on.
* **Apple's terms for previews**: the song is looked up when it plays (the iTunes Lookup API, in the
  storefront it was found in), streamed from Apple and never stored; "Now playing" names the song and
  its artist and links to it on Apple Music ("在 Apple Music 听完整版"); the credits page lists every
  song. The preview URL found when the list was made is the fallback if the lookup doesn't answer.
* **The record turns** while the song is on, 33⅓ turns a minute; it stands still with reduced motion.

## The music

The game's own music, written for it: **"Boarding Call" (登机广播)**, a medium swing in the manner of a
1930s small band, the decade of the posters, and its ending for the results.

* **The tune.** A 32-bar AABA song in F: the A is a riff that climbs to the top of the chord and comes
  back, answered a step higher (I-VI-ii-V, the blue seventh on the way home); the bridge goes round the
  cycle of dominants (A7 D7 G7 C7), a figure two bars long a fifth lower each time. Two choruses, 64 bars
  at 125 a minute, 122.88 s, written to go round: the last bar turns back to the first.
* **The band.** Clarinet (the tune), muted trumpet (the first chorus's bridge, then a second voice under
  the clarinet), piano (sparse comping on the offbeats, three high notes where the tune rests, sixteen
  bars of solo), rhythm guitar (four even strokes a bar, root, seventh and third), upright bass (in two
  for the first sixteen bars, then walking), brushes (a swirl on every beat, a tap or the ride's "ding,
  ding-a ding", the hi-hat on two and four, the bass drum felt more than heard; a fill at the end of each
  eight). The first chorus is the tune; the second has the piano's sixteen, the clarinet's own bridge
  and the shout, both horns together. Swing at 0.64 of the beat, each player a little uneven in their own
  way (the clarinet a hair behind, the bass on top), all of it the same every time it's made.
* **The ending** (11.3 s): the riff by everyone over two bars, three high piano notes alone, the band's
  last chord on four, held, a cymbal swelling, and the final stroke. It starts with the exit stamp, so
  the last chord comes as the paper falls.
* **Made in code, played by samples.** `scripts/music/score.mjs` is the score (notes, voicings, the bass
  line's search for its smoothest walk, the drums, the players' timing); `npm run music`
  (`scripts/music.mjs`) has FluidSynth play each instrument alone with the GeneralUser GS SoundFont (S.
  Christian Collins, its licence lets the music made with it be used freely, commercially too; fetched
  at a fixed version, never committed), and ffmpeg mix them: a little EQ each, the balance measured where
  each one plays, one room they all send to (an impulse response made in the script), levelled to -20
  LUFS, true peak under -1.5 dBTP. The files: `theme.mp3` (stereo, 112 kbps, 1.7 MB) for the big screen,
  `theme-mono.mp3` (64 kbps, 1.0 MB) for a phone, `finale.mp3` (155 KB); `tests/bgm.test.ts` holds their
  sizes.
* **The loop is the music going on.** The theme is played twice round and a bit, and the file is cut from
  the second time round with a second either side; the player loops between those two points
  (`bgm.json`), sample for sample the same music on both sides of the join (the script checks the second
  time round against the third: -139 dB). 125 a minute makes a beat 0.48 s, a whole number of samples
  and of milliseconds, so the join is exact.
* **One device plays it** (`ui/bgmPlan.ts`): the big screen when one is on, otherwise the host's phone,
  otherwise the first phone online; in the one-phone demo, that phone. A phone gets the mono file: about
  24 MB once decoded, half the stereo one's.
* **When.** From the game's start to its end, going round; nothing in the lobby. It fades in over 2.5 s,
  sits at half volume under the game's sounds (each of which ducks it, `sound.ts`) and under the local
  hits, and comes down out of the way: right down for a local hit (it's music too), Seoul's silence, Rio's
  samba from the ready card to the scores, a party forfeit (one of them is humming a song) and a pause;
  to 30% for a first visit's city recording. Then the ending, once.
* **The menu's 背景音乐 / Music** turns it off on this device (`prefs.music`, on unless turned off); with the
  sound off it's off too. Nothing is fetched or played while it's off, and nothing before the game starts.
* **Cheap.** Fetched when it's about to play, never in the first load; scheduled on the audio clock; no
  work on any frame.

## The board without 3D

Not every screen can have the 3D table: many televisions' browsers and old phones have little memory or
draw it too slowly (`ui/want3d.ts`), and a phone set to less motion doesn't want it. Until 12-22 they had
another game's look: ink characters from the thirties on a satellite map in the dark. They have the same
one now, as pictures.

* **The same things, photographed.** `node scripts/toys/flat.cjs` (10 s) stands the 3D board's own toys and
  islands (`media/3d/*.toy`) under the room's light and takes their pictures into `media/flat`: each of the
  six from head to base in each of the six moods, at its most telling moment (36 pictures, 6 to 10 KB); the
  islands from right above (640 px, 86 KB); each city's landmark, and the bank's chest, standing up (23,
  2 to 4 KB). Each is cut to what's in it. Where it goes, from the foot of what it shows, and where each
  city's plate is on the map, it writes into `art/flat.json`. After a change to a toy or an island, run it
  again: `tests/flat.test.ts` fails until then.
* **On a table too.** Behind the board is a photograph of the 3D one's table with nothing on it, out of
  focus: 320 pixels across, 2 KB (`BARE=1 npx tsx scripts/photo.cjs`), so where the board is dragged to or
  leaned to never shows as wrong. On a move the room beyond goes dark, for what's written there.
* **What stands up.** A toy stands on a base in its team's colour with a pale rim. A city somebody has gets
  a plate in the owner's colour on its island, its landmark on it and a flag, half down with a mortgage;
  one just bought springs up after its stamp (`Sights` in `RouteMap.tsx`). They stay upright as the table
  turns, and the ones nearer the viewer stand in front.
* **Never a hole.** The board is there before any picture is: the sea's blue in the middle, the bases in the
  teams' colours. A toy keeps the face it has till the next one's picture is in (`Figure` in
  `characters.tsx`). Once the islands are in and it's quiet, the faces these teams may pull and all the
  landmarks are brought in one after another (`bringAll` in `flat.ts`, some 240 KB for four teams), so
  nothing is asked for in the middle of a move (not on a phone set to save data: there each comes as it's
  wanted). A phone with the 3D board asks for none of it (`Seen`).
* **Cheap frames.** The islands are a picture on a layer of its own under the board (`.islesmap`), turned by
  the browser; the ring over it is drawn again without them. A move on a slowed-down phone page
  (`scripts/ride-perf.mjs`, 12-22) takes the page about 15 ms a frame where it took 23 with the satellite
  map and the mask over it, and shows 60 % more frames.
* **Flights** (`RouteMap.tsx` `FlightPath`; the 3D islands' airliner goes the same way). When a team lands
  in another region, its own toy, happy, takes off from the last city once its token is down on the ring
  (nothing tells the landing before the stamp), climbs and comes down on the new city in 2.6 s, its shadow
  keeping to the ground, the trail drawn behind it, then steps off the map, leaving the route. Where the
  straight way would pass over the bank's island it goes round it, on the side it would pass it. Every
  screen takes off at the same moment, a quarter of a second after the stamp (the thrower's as its camera
  pulls back out), timed from the stamp as that screen itself plans it (`noteStamp` in `ui/ridePlan.ts`):
  worked out afresh from the server's clock, a better reading of it arriving mid-move once had the plane
  leave half a second before the token was down. The big screen's sound goes with it, and a first visit's
  touchdown there waits for it to land. With reduced motion the route is simply drawn.
* **A page without the game's files** (`dist/demo.html`, opened from a folder: `served` in `base.ts`) still
  draws everything itself: the ink characters, and the world from above the North Pole with its night side
  and the flights along the great circles (`art/geo.ts`).
* **The ring's colours.** Each city's space is washed in its region's colour, mixed into the navy as light
  mixes (20%, `tint` in `RoundBoard.tsx`), so the ring reads as the regions' posters round the world; the
  names stay at 4.4:1 or more against it.
* **Each city's name on its space** is in the player's language: its airport code in English, its
  Chinese name in Chinese (`BOARD_ZH` in `art/stamps.tsx`: two characters at 25 board units, three or
  a name on two lines at 18, in ZCOOL QingKe HuangYou with a thin stroke of its own ink so it holds up
  small). Both are outlines made by `scripts/board-type.mjs` (`CODE_PATH`, `ZH_PATH`), simplified to
  the board's sizes so the file stays small. The boarding pass on a question and the quiz card say
  the same (`placeTag`); the departures board on a move keeps the codes on its flaps, as an airport's
  does, with the name beside them in the player's language. Corners, the band of each region and everything else
  printed are as they were.

**The two bits of fortune without 3D:** the belt is a picture lying on the board, the suitcases and what's in
them pictures standing on it (`scripts/toys/bags.cjs` takes them all from the 3D ones), moved by the
same sums; the heap at the lounge is a picture in three sizes with its sum on a tag.

## Your move, first-person

From the press on the dice to the question after the landing, in beats every screen plays from the
server's moment of the throw (`ui/ridePlan.ts`; the beat sheet's clock is `room/beats.ts`):

| ms from the throw | what happens |
| --- | --- |
| 0 | the dice are thrown (on the thrower's phone they're in the hand from the finger's first touch, and wait there for the server's answer) |
| 600 | they settle, the number jumps out; the camera pushes in for 300 ms, without turning |
| 900 | the walk: 290 ms a space, a long move steps along (3 s at most), never under 230 ms a space: each space can be counted as it's stepped on (12-22, Steve: slower; it was 200 and 150) |
| land | the stamp comes down (80 ms; the 3D board's real one has been falling for 300), holds (120 ms), lifts and leaves its ink; Immigration's gate +400 ms |
| land + 80 | the stamp touches the page (`BEAT.touch`): its thump is booked for this moment, the phone buzzes, the camera's knock is at its deepest, the traveler's dip is at its lowest; from here the traveler turns to the table |
| land + 350 | the question is back, while the camera pulls out (500 ms, without turning) |

A card that sends the token on pauses 300 ms on its space, then walks 230 ms a space, or fades
(500 ms) when it's more than six spaces. Later turns go quicker (pace 0.85 from a team's 4th turn,
0.7 from its 11th; a second throw after doubles at 0.85 at most), never past 230 ms a space. A tap
on the board skips to the stamp, a second past it. Worst case, from the press to the question: 5.3 s
(`tests/ride-oracle.test.ts`, 10,000 throws), against 1.7 s before the ride existed.

The server waits by the same sums (`beats.ts` `playMs`): computer teams decide nothing (a purchase, the
end of their turn, the next throw) until the last token is down on every screen and what came of it is
showing (`room.ts` `movedAt`), so two moves never play on top of each other, and nobody's turn comes,
taking every camera over to them, while a computer's token is still walking. Its throw also waits for
the thrower's own camera to be home after a person's move (`backAt`): begun under it, the dice were
over before anybody saw them. The waiting teams' question never comes sooner than 6 s after a throw.

**Computers don't keep people waiting** (2027-01-01). Alone against three of them, a person used to
spend about 70% of a game watching: 15 to 17 s between two turns of their own as a rule, 140 at the
worst. Now it's 10 (one in ten longer than 20, 45 at the worst).
* A computer's throw is brisk (`Quick` 1 in `beats.ts`): a space still takes 230 ms or more, as
  everybody's does; the dice, the pushes, the stamp and the pauses round the walk are shorter. It
  thinks for 450 ms before a throw and 250 before it ends its turn (`botRoll`, `botEnd`).
* **快进 · Fast forward**: while a computer is on turn, the big round button at the bottom is 快进 (the
  host's phone, or the one phone everybody shares). On, a computer's whole throw is over in under a
  second, a round of three in under three, until it's pressed again; from one game to the next. Nobody's
  moves go quicker but the computers'. The roll event carries how quick it goes (`q`), so every screen
  plays it in step with what the server waits for.
* **An auction ends when nobody is left in it.** 不要了 (I'm out) on every phone; with no person left the
  computers settle it at once at the price they would have got to; with nobody able to outbid the
  leader it's going, going, gone in 1.1 s. Computers call a good part of the way to what they'd pay, in
  tens, not ten at a time.

* **One camera move at a time** (motion sickness). On a phone the table rests with the team's own
  token at 9 o'clock. Push in and pull out without turning. In between, the 3D camera follows a
  point 0.6 of a space ahead, easing in over the first space and out over the last (no lead on a
  single step). The table turns at most 60 degrees a second. At 230 ms a space the walk uses 40
  of that, and the camera pans to carry whatever lead the turn can't. Over the last space and a
  half it comes 6% closer and 3 degrees lower, holding there for the stamp and pulling out from
  there. With the stamp the picture dips 3 CSS px and comes back in 160 ms. The big screen gets
  half the lead, approach and dip. All three follow the walk's clock (`ui/rideCam.ts`).
  The drawn board follows by turning only. Other turns of the table have the same speed limit,
  with a 0.5 s fade past 60 degrees (`art/RoundBoard.tsx`). Those turns come to rest on their goal
  however slowly the screen draws (`art/turn.ts`, `turnStep`: the turn is worked out in steps of a
  240th of a second, by the clock, not a frame at a time). Taken a frame at a time, the speed that
  just stops in time overshot on a long frame: on a screen drawing fewer than thirty frames a second
  (a phone saving power draws thirty) the table went past its goal and back by a quarter of a
  degree every frame and never stopped, the board drawn again each frame for nothing and the map
  that follows the team on turn never still either (12-04; `tests/turn.test.ts`, and a phone at ten
  frames a second in `tests/e2e/phone.spec.ts`).
* **Three ways to play it** (`ui/Ride.tsx`). "fp": the thrower's phone, first-person, the board
  leaning back with the departures board flipping up each city passed in the corner, over the dark
  room beyond the table. "flat": the same beats on the board as it rests (leaning back as on a table, and no
  further), for reduced motion, the menu's 第一视角走棋 off, or a throw that stays put. "tv": the big screen pushes in 1.4× and pans 55% of the way to the
  token, leaning as its board rests (with the 3D board in its room, from lower down and closer: the
  3D layer's section), with its own departures board beside the board
  (`ui/Departures.tsx`). Every other phone walks the token on its board as it rests, in step, and
  stamps the landing with the thrower's.
* **The board stays sharp under the camera.** No mask goes on it: a mask on a picture in perspective makes
  Chromium paint it at one pixel to each of its own whatever the zoom, and the camera's 2.4× push-in
  blew the names, icons and lines up soft and stepped (11-29). (The far side of the drawn board used to
  fade into a night sky by a mask on its flat frame. Once the table filled the screen, on 12-21, that also
  cut the board off in a straight line where the frame ended; gone on 12-22, the board ends at its rim on
  the table.) For the same reason a phone's or a laptop's board is drawn twice as big as it shows and
  shrunk back last in its own transform (`DRAW` in `ui/Board.tsx`, `data-draw` read by `viewBoard`):
  leaning back at rest under a map made bigger, the map had come out in blocks. The dice parked in the
  big screen's corner stay clear of its rounded corner.
* **Dice are thrown like dice** (`die-throw`, `die-spin`, `die-shadow` in `styles.css`): up from the
  thrower's side, then three hits on the table, each lower, the spin dropping at each (28% of the
  turns left at the first, 7% at the second), and a last rock a hair past the face before it settles.
  CSS only, the same 0.95 s (0.53 s on a ride), the same faces on every screen.
* **A token walking** on a board at rest hops a space at a time (`HOP` in `art/RoundBoard.tsx`): up
  22 board units, stretched a little in the air while its shadow stays on the board and shrinks
  under it, a quick push off each space on the way and a squash onto its feet as it lands. Its own
  hop on the spot waits while it walks.
* **A traveler on foot doesn't hop**. Every team takes one stride per walk (`src/client/stride.ts`),
  speeding up over the first space's time at most, keeping an even pace through the middle and
  slowing into the last. The 2D hops and ticks keep their timing. A ride takes the traveler from
  the first frame, stepping onto its line in 0.45 s while the dice are in the air. For everyone
  else `RoundBoard` shares the walk's clock and slot in `stage.walks`. Once sent flying, the
  traveler follows its token across the board. On foot it leans forward into a run (up to 7°),
  banks inward (4°) and leans back under braking (4°). At the last space it dips 5% in 90 ms and
  rises in 220 ms with a small rebound. Its base spreads 12% and returns in 300 ms, kicking up
  a dozen specks of paper that fade within half a second. A soft patch under each base shrinks
  and fades with lift, drawn for all teams together even with shadows off (`world3d/gait.ts`).
  Come to the end of its walk it stands at once (its speed is a slow readout, for the blend
  between a walk and a run: left to that, it ran on the spot for 0.4 s after its last step). It
  walked in with its back to the table: it plants its weight for 90 ms (`PLANT_MS`: the stamp
  comes down in that time), then turns round to face the viewer as a person does (`turn`: a
  critically damped spring, off slowly, 465 degrees a second at its quickest, nine-tenths round in
  0.56 s, never past from rest, the same on a slow screen). It used to spin round in a tenth of a
  second, still in its running pose, while the stamp came down. Every standing turn is that turn
  (to the viewer as the table turns, to a traveler it talks with, to whoever it pays); one still
  coming to a stop (the last frame of its walk, a pause on a card's space) doesn't turn yet.
* **Each space answers a token**, as a tile does in the phone games (`pressSpace` in
  `art/RoundBoard.tsx`). On a move's walk (`ui/Ride.tsx`) each space the token comes down on lights
  up for 0.4 s and ticks (`sfx.step`; the departures board's flap is for its rows); where the move
  ends the space lights gold, sinks 10% and comes back up, and a ring spreads out from under the
  token. Another team's hops on a phone's board at rest get that landing only: they come often, and
  a space that sinks is drawn again every frame (its city, marks and buildings with it), which cost a
  phone at 4× slowdown 4 to 8 frames a second when every hop did it (`npm run perf`). A space passed
  while the ride skipped ahead, or before this screen heard of the move, doesn't light.
* **Every screen in step.** Each screen keeps the server's clock from the quickest of its last views
  (`store.ts`), and plays the move from the server's moment of the throw: in tests the planned
  landing agrees to within 3 ms across a phone, another phone and the big screen.
* **Cheap frames.** The camera moves a frame round the drawing (`.board-view`), one CSS transform;
  the board's words are outlines (`art/boardType.ts`, made by `scripts/board-type.mjs`), because
  text in an SVG is laid out again whenever anything above it moves. The stamp is placed once and
  played by the browser's own animation; sizes are read once, never in a frame; the arrival card
  (a poster) is drawn once the stamp is down. `node scripts/ride-perf.mjs` measures it on a Pixel 5
  page at 4× CPU slowdown; the menu's 测速 shows the same numbers on a real phone.
* **What waits for it.** The question, the cash in the top bar and its coins come back with the
  stamp; a first visit's touchdown once the camera is back up (on the big screen, once the plane
  has landed on its island too). Nothing tells the landing before
  the stamp, on any screen (`moveInPlay`): the dice under the board show when they settle, the
  log's lines from the throw on and what the table is waiting for when the token lands, the
  standings and every team's cash with the question. The waiting teams' quiz question about the
  city, when the landing brings one, is held back on the server until the move has played.
* **What it gives way to** (`rideUrgent`). An auction or Shanghai's quiz for this team cuts it short
  and brings the question straight back; a table vote waits for it unless that would leave less
  than 15 s to answer. A shake doesn't throw again while it plays.
* **The page stays still.** The leaning board is drawn bigger than its box, which clips it
  (`.boardwrap.on-ride`): the phone never scrolls sideways.

## The board in 3D: toy travelers

The 3D layer draws the board's face itself (since 2026-12-20; `bt.w3d.print` set to `0` in local
storage turns that off). `world3d/print.ts` takes the paper and bands
from the board's own SVG once, before the travelers appear. The unlit face sits under the room's
light and shadows. A separate sheet of outlines supplies the names, signs and owners' chips,
turned upright by the camera, and the layer lights the spaces as people move. The hidden wedges
still take taps. The page keeps the occasional stamps, news and celebrations. Turned off,
or if the print fails, the page draws the board as usual under the transparent canvas. Why: a
board the page draws is painted again, all 433 nodes of it, whenever anything in it changes, in
WebKit on the CPU at three pixels to one (100 repaints in 48 frames of a move, measured 12-10);
printed, a whole move writes some 40 attributes under `.roundboard` and paints none of it. The
face's 2048 x 2048 canvas gives its memory back once the picture is on the graphics card. Which of
the two a phone had goes with its frame report (`ui/frames.ts`: "printed", "page board" or "print
failed" and the step).

Each team's token is a vinyl toy standing on the board, in real light (`world3d/main.ts`, its own
bundle `world3d.js`, loaded only where it's wanted by `ui/World3D.tsx`). They were realistic people from
12-02 to 12-22; Steve then asked for cute cartoon figures. They are the same six, made again as blind-box
figures: a head over half their height, little legs, everything fat, round and glossy, cousins of the
site's own toys (`site/scripts/toy`), so the game looks like the rest of changle.ca:

| team (colour) | who | wears and holds |
| --- | --- | --- |
| Click (slate) | a girl with a blunt black bob | a blue bucket hat pushed back, a hoodie, a camera round her neck |
| Snooze (purple) | half asleep all day | a bear onesie, a nightcap that flops, a yellow neck pillow |
| Flaggy (crimson) | a tour guide with a big wine-red afro | a hairband with a bow, a pink dress, a pennant on a pole |
| Packy (teal) | a boy with teal spikes and a fang | a padded jacket, a pack as big as he is with a rolled mat |
| Trunky (amber) | a gentleman with a handlebar moustache | an amber suit, a wide hat, a suitcase on wheels |
| Globey (blue) | a granny with a silver bun and round glasses | a blue coat, a ribbon, the world on her palm |

* **Readable as pieces.** Each stands on a base of its team's colour with a pale rim, as a board
  game's piece does; on its turn a soft light breathes round the base. The 2D token's letter badge
  isn't needed: the base says whose. The board is looked at from above, and a toy is mostly head, so
  each shows its team's colour from every side (a hat, a head of hair, a ribbon), hats are pushed back
  off the face, and standing it lifts its face to whoever is looking (`above` in `toy.ts`).
* **Alive.** Between moves they breathe, shift their weight, blink and face the table's near edge (the
  viewer). They go from space to space in bounds, one to a space, off one foot onto the other: each
  space can be counted, and the board gives under each. The way along is still `stride`'s even one
  (`stride.ts`), the bound is timed by the clock (`bound`), so what goes up comes down at its own pace
  however the walk slows. The base slides along under them. On a ride the camera follows from behind.
  Sent straight over the middle they fly flat out, arms ahead (flailing, on the way to Immigration). A
  new mood plays its gesture once, standing, and its face stays while the mood does: happy, two hops,
  arms up; smug, hands on hips; sad, sagging and crying; shock, up in the air and then stuck there
  shaking; curious, a hand to the chin. A turn coming waves (the hand that's free). Rio's lesson: samba,
  at its hundred beats a minute, right round every eighth.
  Standing about, now and then one looks round, or does what it alone does: Click takes a picture,
  Snooze nods off and wakes with a start, Flaggy waves the flag, Packy hitches up the pack and
  stretches, Trunky tips his hat, Globey spins the world. Travelers standing about near one another
  (within 1.6 m of their size: on the same space, or the next) have a word: they turn to each other,
  one puts a hand to its chin or nods, the other nods or shakes its head a moment later, and after four
  to six seconds both turn back to the table (never the team on turn's, nor anyone moving on).
  Hopping across to another place on its space, or onto the line of a walk, a toy keeps facing the table.
* **How they move.** A pose is thirty numbers (`P` in `toy.ts`: joints in degrees, where the arms
  point), a move writes the pose it wants at a moment, and springs chase it, a little too keenly: any
  move turns into any other at any moment, and nothing has to be blended or loaded. What's held stays
  upright whatever the hand does; hands keep out of the head and the belly; what's on the head (hair, the
  nightcap's pom-pom) lags behind and swings past. `tests/toy.test.ts` plays every move on every toy
  and checks that its legs stay under it and that it ends standing.
* **What they cost.** A toy is one mesh of 8 to 12 thousand triangles with 13 joints, its colour, shine
  and shading carried by its points, so it's one draw and one more in the shadows (a realistic one was
  thirteen parts, 15 thousand triangles, 52 joints). A file is 80 to 105 KB with its twelve faces
  (it was 290 to 350, and 195 more for the moves). The face is a cell of a sheet laid on the front of the
  head: changing it is changing two numbers.
* **Buildings.** A city's houses and hotel stand on its space as little models facing out to the
  table's edge: green houses with a dark roof, a door and a lit window; a coral hotel of three lit
  floors with its owner's colour on the sign. `world3d/town.ts` draws all houses in one instanced
  mesh and all hotels in another, with one shared pool for building dust.
  They come up out of the board as they're built
  (overshooting, settling, a puff of the board flying up), sink back when sold, and jump when rent is
  paid there. The 2D buildings step aside; they still say what stands where (`.bldg[data-at]`).
* **"Been here" is stamped for real** (`world3d/stamp.ts`; every landing, on every screen with the 3D
  board). A rubber stamp, turned wood with a brass collar, drops out of the air beside the token from
  300 ms before it lands, its shadow running to meet it, and touches the board at `BEAT.touch`: the
  drawn stamp's moment, so the thump, the buzz and the camera's knock are its own. It's held 120 ms,
  throws up a ring of drops in the ink's colour (`Sparks.stamp`) and lifts away over the viewer's right
  shoulder. Its ink lies on the board, the city's own passport stamp, the right way up for whoever was
  looking and a little askew, until the next landing. It goes on the inner band where the dice lie, at the
  token's own space or up to 28 degrees along, clear of the other tokens and the dice (`beside`). What it prints is painted
  onto a canvas from the page's drawing (`ui/stampPaint.ts`: shape by shape and letter by letter, because
  a picture of the drawing couldn't use the page's fonts; 2 ms), while the token is still on its way. The
  drawn stamp and ink stay away (`realStamp`), and come back wherever the 3D board isn't up. With reduced
  motion only the ink appears.
* **Money changes hands on the board** (`world3d/coins.ts`). When the page plays a payment
  (`ui/Moments.tsx` notes each one in `stage.pays` with the moment it plays: rent, a card's payment,
  a deal's cash, and the bank's salary, bonus and fines), coins cross the 3D board at that same
  moment: from the payer's traveler at chest height to the receiver's, one after another, 70 ms
  apart and 0.6 s in the air each, turning over as they fly, the arc's top over the higher end by a
  traveler's reach, each bowing up to 12 to its own side so they don't fly in a file. Four coins for
  a small payment, two more for every $150, twelve at most. The bank is the treasure chest in the middle:
  its coins fly out of it or into it, and its lid jumps. The payer turns to whoever it pays till its last coin has
  left; as the last one lands there is a glint of gold and the receiver cheers once (the mood's own
  clip), unless it is walking. One instanced draw for every coin in the air (a pool of 48 that never
  grows: more wanted are not thrown), no shadow, and with none flying nothing is drawn or sent. On
  the big screen the page's banknotes flew the same way, token to token, over the coins: with the 3D
  board up they stay away (`realCoins` in `ui/stage3d.ts`), the amounts still float off at each end
  and the till rings as the first coins land. A big screen with the drawn board flies its banknotes
  as ever. A phone's own money still flies between its wallet and the board, and its cash counts as
  it did.
* **The board at night.** The room goes from afternoon to night to morning over a game
  (`world3d/room.ts`: `lamp` is 0 by day and 1 under the lamp at night), and the board answers it with
  its own lights. Forty street lamps stand round the ring (`world3d/night.ts`), one on each line
  between two spaces, 336 from the middle: just inside the spaces' inner edge, clear of the ring the
  travelers walk. A brass post and a glass head, no taller than a house, unlit by day. When the
  room's lamp is 0.35 on they light one after another from the Departure space round, the whole ring
  in two seconds; back under 0.25 they go out the same way (between the two marks nothing changes,
  so a dusk that wavers doesn't flicker them), and a game joined at night finds them on. Lit, a head
  glows in the room lamp's colour and lays a soft pool on the board, 46 wide of the middle, half as
  strong as the print under it at most, so the names stay readable. The houses' windows (one on
  every wall, so a lit one shows from anywhere round the table) and the hotels' floors are dark by
  day and glow at night, each building at its own moment across the dusk, from its place round the
  ring (`glowAt` in `world3d/town.ts`: a street lights up along itself, a hotel's windows a little
  after its sign). A pin's head glows with a third of its owner's colour at full night, less as it
  is laid flat and not at all lying there (`headGlow` in `world3d/pins.ts`). All of it is glow, none
  of it a light: no light source, no shadow caster, no pass over the picture. The lamps are two
  instanced draws (one by day: the pools aren't drawn), the night reaches the windows and the pins
  as one number each, and nothing is uploaded after the start but two numbers while a wave runs.
* **Landmarks.** Each city's landmark stands on its space as a little toy, past the end of its name
  and just in from its set's sign (out of the islands' file: `isles.ts`, `scripts/toys/marks.mjs`): the
  pyramids and a camel, Table Mountain under its cloud, the Obelisk, the Pyramid of the Sun, Christ the
  Redeemer, the Blue Mosque, the Gateway of India, Burj Khalifa and the sail-shaped hotel, the Las Vegas
  sign and a die, Science World under the mountains, the Statue of Liberty, Tokyo Tower, the Temple of
  Heaven, the Oriental Pearl, Wat Arun, the Opera House, Marina Bay Sands, the Campanile and a gondola,
  the Eiffel Tower, Big Ben and a red bus, N Seoul Tower among cherry trees, the Bank of China tower and a
  junk. Each route's space has an airliner parked nose-first along the ring. Small on purpose: the names
  and set signs stay clear.
* **Faces.** A team's face everywhere off the board (the chips, the lobby, the reactions, the big
  screen's lists, the winner's medal) is its traveler's portrait, on every screen, with the 3D board or
  without (`TeamFace` in `ui/common.tsx`): chest up, a little from the
  side, in a round of the night lit by its team's colour with a ring of it. Each mood is
  its gesture at its most telling moment (happy: arms up; shock: hands out; sad: crying; curious:
  a hand to the chin; smug: hands on the hips), six to a strip (`media/3d/portrait-<key>.webp`, 160 px
  each); a big happy face (over 56 px: the medal) has its own 384 px picture (`-hero`). Made from the
  shipped travelers (`scripts/toys/portraits.cjs`).
* **The islands in the middle** (`world3d/isles.ts`; every screen's 3D board; Steve picked toys over
  photographs on 12-22: the real-world globe that was here looked out of place among them, and its
  dome hid the far side of the table). A toy sea in a pale tray with a line of gold, an island for each
  region as near as can be to its cities on the ring, and the bank's own in the middle. It says how the
  game stands:
  * **Who has what.** Each city has a round plate on its region's island: small and cream while it's for
    sale. Bought, the plate goes out to its full size in its owner's colour, the city's landmark springs
    up on it (past its height and back, a little sand flying) and the owner's flag after it. Sold to
    another team, it jumps right round and changes colour; mortgaged, the flag is halfway down and the
    colour greys; given up, it goes. Rent paid, it hops. What's bought before the board comes up is
    simply there. It's told by the pins' own list (`OwnerIn`), so it all happens as the pin goes in.
  * **Sets and turns.** An island that's all one team's has a ring of its colour in the water round it.
    So has, brighter and breathing, the island the team on turn is by: worked out from where its traveler
    is on the ring, so on a walk each island lights up as it goes past. The balloon drifts over toward it.
  * **Money.** The bank is the open treasure chest: coins fly out of it and into it, and its lid jumps.
  * **Flights.** A team landing in another region: a little airliner (its tail in the team's colour)
    flies over the sea from the one city's plate to the other's in `FLY_MS`, puffs of the team's colour
    behind it; round the bank's island where it would pass over it. On the board without 3D the toy flies.
  * **A new game**: the islands come up out of the sea one after another, the bank's first, as the board
    shows (0.9 s after, 0.16 s apart), in the opening shot on a phone. Once a game; not with reduced motion.
  Everything with a front (the landmarks, the flags, the chest, its palms) turns to the viewer, a little
  behind the table's own turn. Two boats and four small clouds go round, low over open water where they
  hide nothing. After dark its windows and lamps are lit, up with the room's lamp.
  *The water* is one flat circle with a program of its own: pale over the sands and deep between, a net of
  light on the bottom, two lines of foam coming in to every shore, all from a chart in the file (how far
  each point is from the nearest shore, and whose: 128 x 128). *Everything else is one mesh*
  (`media/3d/isles.toy`, 256 KB, 43,000 triangles, made by `scripts/toys/isles.mjs` and `marks.mjs` out of the travelers' own
  blocks), each thing on a joint of its own, so the whole middle is two draws. The ring's landmarks and
  parked airliners are the same shapes on joints of their own: one more (they were twenty-odd). With the
  file not there the page keeps its flat map in the middle and the ring its old landmarks (`landmarks.ts`).
  To change a landmark: `marks.mjs`, a dozen lines each; `node scripts/toys/sheet.cjs` photographs them.
* **The sea goes on round it, printed** (`print.ts` `paintChart`, `--chart-*`): where the travelers walk
  the board was black; it's a sailor's chart now, deep blue, its depths in thin lines, a compass's points
  round the tray and little waves. Only on the 3D board, which prints its own face.
* **What was there before** (the globes, the satellite map, the realistic travelers' models) went on 12-24,
  Steve's call. The last commit with them is `b6778c2a`.
* **What they hold** stays upright as it was held standing (`prop-up` in the models): a flag stays a
  flag, a suitcase hangs, whatever the arm does.
* **The camera is the board's own.** `ui/Ride.tsx` `viewBoard` puts each camera it sets in
  `stage3d.ts`; `cameraFor` works the same lean, turn, zoom and the phone's map zoom out as a view
  and a projection, so a traveler's feet are on its space at rest, while the map is dragged, pinched,
  turned or leaned by two fingers (above, "The map's size"), and on every frame of a ride.
* **The 2D board still says where everyone is.** The tokens stay in the page (hidden while the 3D
  shows, `.boardwrap.w3d`; the layer fades in over them once its travelers are all there, and they
  step aside when it has: `--dur-emphasis`): the layer reads each one's spot, size and mood, and the ride's token from
  `stage3d.ts`. Everything else on the board (buildings, stamps, lit spaces) is still the 2D board's.
  A token's walk writes where it is as it goes (`data-x`, `data-y`); a walk cut short by the next move
  puts the token where the board has it now (`data-hx`, `data-hy`, its own spot as last drawn), so
  neither it nor its traveler is left part of the way, or on another team's spot.
  Out of sight the tokens hold still: no animation runs on a hidden one (`animation: none`,
  styles.css). The hop of the token on turn, and a waiting token's nod, went on under the 3D
  picture, and each had the browser restyle, lay out and repaint the whole board every frame, all
  the while the game waited: 60 restyles, 33 layouts and 62 repaints in 60 frames at rest, and 3, 0
  and 0 in 86 without (Chromium's own trace, 12-10). A move still redraws the 2D board under the
  picture every frame (each space turning as the table turns, the steps lighting, the map
  following: 100 repaints in 48 frames); that ends when the 3D layer draws the board itself.
* **The board is a thing on a table, in a room** (`world3d/room.ts`). A real edge goes down from its
  rim (its top a lit line) onto a round wooden table some two boards across (1180 units: 1.4 m;
  planks of oak, their grain drawn once: no picture file), which takes the board's real shadow and
  the travelers'; the 2D board's drawn edge and shadow step aside. The board turns on the table as a
  lazy Susan does: the room stays put on the screen (the table, the light and the things on it are
  turned with the camera each frame). A traveler's things lie round the board where a phone's
  corners show the table: the game's two decks off the near corners (below), a cup of tea at the
  far left, a passport on a boarding pass (护照 PASSPORT, 登机牌 BOARDING PASS) up the left side.
* **The room beyond the table** (`world3d/backdrop.ts`; on the big screen too). Three chairs drawn
  up to the table's far side, their slatted backs showing over its edge; the floor (dark boards, a
  rug under the table) 75 cm down; and a wall that curves round the far side three metres off,
  painted soft as things that far behind a board game are out of focus: a console with a lamp, two
  pictures leant on it and two suitcases beside it, a plant and a lamp on a stand, a tall window
  with its curtains, a bookcase and a door further round. The wall takes the day's light: its paint
  in the room's colour (`wall`), the sky in its window (`out`: blue, gold, rose, night) with the
  town's lights in it after dark, its lamps lit as the table's is, and toward sunset the low sun's
  panes thrown across it. All painted in code where a move's camera looks (from a little under the
  table's top to some way over it, left of straight ahead). A move's camera comes down lower with
  the room there (`CAM.low`, 62 degrees from overhead, to the drawn board's 52) and looks across
  the table into it: the tea cup, a chair, the wall. Behind the canvas `.ride-sky` still wears
  the wall and the window's glow (`--room-wall`, `--room-glow`, as they are when the move begins:
  `stage.room` in `ui/stage3d.ts`), and the board's middle is its own dark base, not a hole to the
  map under it.
* **Polish.** The table's wood and the board's lacquer shine: seen low across them, on a move or the
  opening shot, they show the room's far window and its lamps where the eye's ray, turned up off the
  table, meets the wall (worked out for each pixel in the wash from the wall's picture of its lights:
  no second drawing of the room), the more the lower the eye, and hardly at all from overhead, where
  the names are read; from above, at night, a glint of the lamp over the table. Not on the big
  screen, which has no room to show.
* **The air.** Dust drifts in the sun: some 260 specks adrift over the table, each lit only where the
  window's light falls through it (the same panes as on the table), twinkling as it turns, gone
  with the sun. And the tea is hot: three wisps of steam rise off the cup, widening and fading,
  seen best against the dark of the room at night. Neither keeps the scene from resting (it still
  draws 30 frames a second when nothing else moves).
* **A pin in every place a team owns** (`world3d/pins.ts`), as a traveler marks a map: a ball-headed
  pin in the owner's colour stuck in at the rim of the space (479 from the middle, three tenths of
  the space's width to one side of its landmark and its set's sign), leaning outward a little, each
  its own way. It comes down into the board when the place is bought (0.42 s, a little past and
  back), is pulled and the new owner's put in when the place changes hands, and lies flat along the
  rim, its colour mostly gone, while the place is mortgaged. On a board first seen they're all in
  already. The 2D board's own mark, the chip with the team's letter, stays as it is: the layer reads
  the owners from it (its colour, and the space's `mort`), so the pin is never the only sign of who
  owns what. Two meshes for all of them. `tests/pins3d.test.ts`.
* **Sparks** (`world3d/sparks.ts`). A pin put in while watching throws a handful of sparks as it
  strikes the board (36, in the owner's colour and gold, up and out, gone in a second): a place
  bought, won at auction or handed over. A set made (`ui/Sets.tsx`; the board tells the layer:
  `cheer`) sets off fireworks over the middle as its spaces light up: five shells one after
  another over the islands, 130 sparks each, in the team's colour, the set's and gold. All of them
  are one set of points (1400 at most), each flying its own way worked out on the graphics card
  from when it was thrown (thrown, slowed by the air, falling), light added to what's under it;
  nothing is stepped frame by frame. A test sets fireworks off (`window.__w3dCheer`) and counts
  what has gone off (`window.__w3dSparks`).
* **A game's opening shot** (`ui/Board.tsx`, `OPENING`; on a phone: the big screen's board just
  comes up).
  When the 3D board comes up on a new game (40 s old at most), the camera goes out and down from
  where the board rests, round the table by 58 degrees and down to 63 from overhead (0.66 s, as the
  layer fades in), then rises back in 3.7 s: the whole board small on its table, the passport in
  front of it, a chair and the wall beyond. The camera is the one going round: the room turns with
  the board for it (`stage.orbit`), where a table turned by two fingers turns in a room that stays
  put. Once a game (`bt.opening` in sessionStorage: not again on a reload); a move, or two fingers
  on the board, ends it; a screen that joins later just sees the board. Off under a test robot
  unless a test asks (`window.__w3dOpening`).
* **Light, and the time of day.** The room has a day of 24 minutes (`DAY_MS`), on the game's own
  clock (from when it started: every screen in a room is at the same moment): early afternoon, a
  golden hour, sunset, dusk, a night under the lamp over the table, dawn, morning, round again
  (`DAY` in `room.ts`, `lightAt`: nothing jumps, `tests/room3d.test.ts`). A quick game sees the sun
  go down; a long one, the morning. By day the sun comes through a window behind the viewer's right:
  the scene's one shadow-casting light, so the travelers' shadows grow long and warm as it sinks; at
  night that light is the lamp. The board's face is the page's own, under the canvas, so the room's
  light reaches it as a wash drawn over it and over the table alike: the window's six panes of sun
  with the bars' shadows between them (kept on the board, where a phone looks: low on the right in
  the afternoon, in long shafts across to the left by sunset), the lamp's pool, and a tint of shade
  where neither reaches (most at night, when the table's corners go dark). The sun shows stronger on
  the wood than on the board, whose names stay easy to read at every hour. The air (a sky light from
  above, the table's warmth from below), the blue rim light and the exposure follow the hour too.
  A test can hold the hour (`window.__w3dDay`, 0 to 1) and read it (`window.__w3dRoom`).
* **The grade** (`world3d/room.ts`, `GRADE`, `gradeAt`; `tests/room3d.test.ts`). Three things laid
  over the picture, each following the room's day. The panes of sun glow: their light spills past
  their edges and over their bars (a quarter of their own light, fading over some 170 units), as a
  bright thing does in an eye or a lens. The frame's corners are a little darker than its middle
  (the room's own shade, 14% by day to 30% at night, from half way out to the corners), so the eye
  goes to the board; on the big screen too. And while the
  sun is low and still up, its light leaks in from the window's side of the frame (up to 13%, in
  the sun's colour then), wherever the window is on the screen as the camera stands. All of it is
  drawn in the layer's own pass (one quad over the frame, under a card held up to be read): no
  second pass over the picture. At the least a screen draws (`QUALITY`'s last step) the quad is
  left out: one whole layer of the picture less to lay down.
* **The dice are real** (`world3d/dice.ts`): a move's throw is two ivory dice (one for jet lag), the
  one and the four red as on the drawn ones (`--die-face`, `--die-pip`, `--die-red`), 54 units to
  an edge, thrown from the viewer's side of the table up and over onto the board. They lie on the
  board's inner band (231 from the middle, between the toy sea's tray and where the tokens stand),
  beside the team that threw: the nearest stretch clear of every token, the viewer's side for
  choice. They hit the board three times, each lower (340, 540 and 640 ms after leaving the hand:
  the ride's two clacks are the first two), spinning freely in the air and losing spin at each hit,
  a corner touching the board and never going through it, flat on the roll by the last and still
  at 720 ms. Everything falls as things do (a unit is 0.6 mm). Where a die is comes from the time
  since the throw (`dieAt`), not from stepping frames: a screen that comes in late sees it where it
  is by then, and the throw is the same on every screen (laid out from the move's key, `layThrow`;
  `tests/dice3d.test.ts`). The ride tells the layer the throw (`stage.dice`), and the layer says
  where the dice lie (`stage.diceAt`): the sum pops just over them and stays with them, kept inside
  the frame once the camera has left them behind, and the drawn pair doesn't show (nor the pair that
  tumbles while the server answers). The sum fades over the walk's last 200 ms and is gone as the
  token lands: the stamp comes down beside the token, often right where the sum floats, and the two
  lay over each other for a fifth of a second (the drawn pair, in its corner, still goes after the
  landing). Doubles: the two hop toward each other and glow. They stay
  where they lie while the token walks, the camera coming down beside them, and shrink away when the
  move is over.
* **Every throw is thrown with them.** A throw no ride on this screen plays is told to the layer by
  the board (`ui/Board.tsx` `useToss`, `stage.toss`): another team's on a phone, and one that moved
  no token or that no ride played (the third doubles, a car permit's, one with something on a
  clock up). Its dice fly in beside the thrower the same way, and its sum stands over them on a
  little sign that faces the viewer (the page's `.dice-sum` drawn in the room: the board's paper,
  its ink round it; "7", or "7 → 0"), 36 px high on a phone and 58 on the big screen whatever the
  camera, popping out 760 ms after the throw; they stay 2.8 s (doubles 3.6 s, the two knocking
  together at 980 ms with the page's call) and shrink away. The drawn pairs (`.roll-moment`,
  `.tv-dice`) then show only the doubles' call and the police lights (`realDice()`), the big
  screen's call higher up, clear of the dice.
* **In the hand.** From the tap (or the shake) until the server answers, this phone's dice shake in
  the air beside its team: the two going round each other, tumbling, 170 units back toward the
  viewer from where they'll lie (`stage.hand`; `ui/throwing.ts`). The throw is let go from where
  they are (`layThrow`'s `held`), eased out of the shake in 150 ms; the hand opening with nothing
  thrown (a lost connection: 1.5 s), they shrink away. A game on one phone answers in the same
  breath and never shows it (a test holds it open: `window.__w3dHand`).
* **The decks are real, and a card is drawn from one** (`world3d/cards.ts`; on the big screen too,
  below). Two piles lie on the table off the board's near corners: the
  journey cards on the right (a gold compass rose on the night's blue), the postcards on the left
  (the game's coral, written on as a postcard's back is: a stamp, a postmark, lines for the
  address). A card is 144 by 98 units, a postcard to the travelers' scale. Drawn, the top card
  leaves its pile with its back up (170 ms), comes up to the viewer turning over (by 660 ms) and
  is held facing them in the middle of what the page leaves free of the screen (`stage.free`), 70% of
  its width (no wider than 330 px; another team's 58%), a soft shade behind it; what the page lights on
  the board goes out meanwhile (`.card-up`), or it would shine through the card.
  Its face is printed here, in the page's language: cream paper and navy ink (`--print-paper`,
  `--print-ink`), the deck's name on a strip in the deck's own colours with whose card it is at the
  strip's end (the team's letter on its colour, its name before it), the title in the display
  face as big as fits, the text under it (Chinese breaks between characters, English at spaces:
  `wrap`); its own colours whatever the room's hour, like the dice's sign. This phone's own card
  (the play window's: `ui/Moments.tsx` `CardFace` tells the layer, `stage.draw`) goes down out of
  the frame toward the window at 1.4 s, and the page's card is there as it lands (`.drawn-card.real`:
  no pile and no turn of its own, in at 1.48 s). Another team's (`ui/Board.tsx` `useOthersDraw`)
  comes off the deck as their token gets to the card's space (`cardDrawnAt`: before a card's own
  move), is held to 1.9 s for this phone to read, and goes back onto its pile by 2.3 s. The beats
  are in `world3d/beats.ts`, plain numbers the page reads too. A card held up is drawn after the
  dice's sign, which would otherwise show through it. A test holds a draw at a moment
  (`window.__w3dDraw`) and reads the card (`window.__w3dCard`); `tests/cards3d.test.ts`.
* **On the big screen** it's the same room: the same table with the cup, the passport and the two
  decks on it, the same light, the same room beyond, edge to edge. A card drawn, anyone's, comes off the
  real deck as the token gets to its space and is held up for the room to read: three fifths of what the
  plates and the side leave free, whatever the screen's size, whose it is on its strip, till the next throw or
  5.6 s at the most, then back onto its pile in half a second (`useTableCard` in `ui/Moments.tsx`,
  `far` in `world3d/cards.ts`); the page's own card and its disc don't come up over the middle of
  the board meanwhile, unless the middle is showing something else (an auction, a quiz, the
  silence, the turn clock: then the page's). A move's camera comes down as it pushes in, 24
  degrees lower and 1.7 times as close (`TV` in `ui/Ride.tsx`): a camera at the table's edge,
  looking across the board at the travelers and the dice and into the room beyond; the drawn
  board's (no 3D layer) pushes in 1.4 times as it leans, as before. What's read in the picture is
  sized for a room (a throw's sum 58 px).
* **When it shows.** The setting (Settings, "3D board and toy travellers": on unless turned off;
  off on a phone with little memory or data saver unless turned on), WebGL, motion not reduced, a
  leaning board. Frames that follow a drawn frame taking more than 30 ms on average over four
  seconds, it draws less, a step at a time (`QUALITY` in `world3d/main.ts`: two pixels to the
  screen's, then one and a half and a smaller shadow map, then one and no shadows; a light phone
  starts a step down), the step kept for the visit (`bt.w3d.q`); still more than 48 ms with nothing
  left to give up, it gives way to the 2D tokens for the visit. Only when the drawing is what's slow:
  the frames that follow one the layer didn't draw (a calm scene holds frames back on a screen quicker than 30 a second; a busy one
  is asked to hold six back when the camera next rests, or after thirty frames anyway, `probe`) say what a frame takes on this page
  without it, and frames as slow as those (within a quarter) are the browser's doing, not the
  drawing's, and nothing is given up for them: a phone saving its battery draws 30 a second
  whatever is drawn, a window out of sight fewer (a desktop app's hidden browser pane held the page
  to ten a second, then one, without calling the page hidden). A frame held back half a second or
  more doesn't count at all. It also gives way whenever WebGL is lost or a file doesn't load. Under a test robot
  it's off unless a test turns it on (`bt.w3d` = "1"; `bt.w3d.keep` = "1" stops the frame-time
  check, `window.__w3dDebug` lists each traveler's state: `tests/e2e/world3d.spec.ts`).
* **Weight.** Each traveler 8 to 12 thousand triangles and 81 to 104 KB, the islands and every landmark
  43 thousand and 256 KB, `world3d.js` 218 KB gzipped (the room, what's beyond the table, the dice, the pins, the cards, the water and the sparks are drawn in code: no files), all loaded once the game is up (the islands' file
  waited for up to 6 s, so they're there from the first frame); a
  team's traveler loads only if it plays. A team's portraits 26 to 44 KB, loaded where its face
  first shows (the lobby); the big happy one only at the medal. Drawn at the screen's pixel ratio up to 2 (1.5 on a light phone), shadow map 2048 (1024),
  30 frames a second when nothing but breathing moves.
* **What a frame does** (`world3d/pace.ts`). Every frame draws while something moves. With only
  breathing left, a frame is drawn no sooner than 28 ms after the last: every other frame of a
  screen at 60 a second, every fourth at 120, and every frame of a phone held to 30 (saving its
  battery), which used to get every other one, 15 a second. The lamp's shadow map, the scene drawn
  a second time (144 of a frame's 285 draw calls with four teams), is drawn again once in four of
  those frames, and every frame as soon as anything moves (`renderer.shadowMap.autoUpdate` is off:
  the frame loop asks). The pins go to the graphics card when one moves or who owns what changes, not
  every frame.
* **How it runs on real phones** (`ui/frames.ts`). Nobody can measure a player's phone from here.
  The layer counts how long each frame took to come after a drawn one (on a move, and otherwise),
  after one it held back (the browser's own pace) and the script's share, and tells the server once
  a visit has seen a couple of moves, and again on leaving if it played on: a line with its
  numbers rounded to a few steps, so phones that run alike say the same ("3D 60Hz q0: ride 17/33
  ms, late 10%; else 17/17 ms, late 0%; script 6 ms": the screen's pace, the quality step, the
  middle and the 95th-percentile wait for a frame, the share that came over a frame and a half
  late), and the counts behind it. `npm run reports` lists them. Not from a test robot's browser.
* **Nothing made in the middle of play.** The browser makes a drawing program (a shader) the first
  time something using it is drawn, and the page waits for it: 0.9 s in all for the 44 made as the
  board came up, on a Windows computer with built-in graphics (measured), while the drawn board is
  still what shows. Eleven more used to be made later, each as its thing first showed: three at the
  first throw (the walls a ride looks at, the sign for the dice's sum), three at the first card, two
  at the first place bought, one at the first spark. Now what first shows later has its programs
  asked for as the board comes up (`renderer.compile` once every traveler is in, `world3d/main.ts`:
  the browser has them built by the time they're drawn), and the pins' heads have their colours'
  store from the start (`world3d/pins.ts`: getting it with the first pin made their programs anew).
  A throw, a ride, a place bought, a set's fireworks make none (`tests/e2e/world3d.spec.ts` counts
  them over the first throw). One is still made in play, as the first card is drawn, where the
  layer can't come up in stages (below): the program that draws a held card's shadow (shadow
  programs are only made as a shadow is drawn). The time
  of day makes none (the lamps and the sun are turned up and down, never off). The cost: about a
  fifth of a second more as the board comes up on a real graphics card (a second where everything
  is drawn in software: the tests' browsers).
* **Coming up without holding the page** (`world3d/warm.ts`, the stages in `world3d/main.ts`).
  The 0.9 s above was with the browser's cache warm. With nothing cached (a first visit, or the
  first after a release) the same computer stood still for 3.9 s as the board came up, in three
  goes: 0.7 s making the room's reflections as the layer was made, 1.25 s at its first frame, 1.8 s
  as the travelers arrived (measured 12-04: 45 waits of up to half a second each, all of them for
  a program to be built; pictures, 0.06 s; everything else, nothing to speak of). A browser builds
  a program off to one side once it's asked for (`KHR_parallel_shader_compile`: Chrome, Edge,
  Firefox, Safari), and three.js waits for it as it first draws with it. So the layer asks for
  everything first and draws nothing until it's all built, the drawn board showing and the page
  going on meanwhile:
  1. the programs that make the room's reflections: the maker (three's `PMREMGenerator`) draws as
     it goes, so it's run once with the renderer only asking for what it's given (`askOnly`), and
     for real once those are built;
  2. once every traveler is in, every program of the scene, hidden things too, ten things' at a
     time (`askScene`: working a program out takes the page's time as well, a tenth of a second for
     them all at once), for two fifths of the time since the last frame, 6 ms at the least and 24
     at the most (`sliceFor`: a fixed 6 ms would have a slow screen come up seconds late);
  3. then the shadows' programs, which three only makes as a shadow is first drawn: the shadow
     pass is run with the renderer drawing nothing, each thing it would draw asked for as the pass
     would draw it, hidden things and things out of the light's sight included (`askShadows`).
     That takes in the held card's shadow, the one program still made in play before;
  4. while the browser builds them, the same share of each frame: each program is looked into as
     it's built (`open`: its errors, its uniforms, what three does at a program's first use), and
     the scene's pictures go to the graphics card (`pictures`). A first look at a program has to
     hear back from the graphics card, which answers once it has done everything sent before it:
     in a first frame, the drawing just sent with the program before, and a card takes a
     twentieth of a second over a program's first drawing. Looked into one after another as they
     drew, built as they were, they still held the page 0.6 s (measured with the first three
     stages live). Looked into beforehand, with nothing sent, each answers at once. Pictures not
     sent 0.3 s after the programs are ready go with the first frame;
  5. the first frame; and the layer shows once the graphics card has done with it (a mark sent
     behind it, `fenceSync`, looked for each frame; 2 s at the most), not while it's still at its
     first drawings, when the tokens would have stepped aside for a picture that wasn't there.
  A stage that takes more than 4 s (the reflections) or 8 s (the rest) is given up on, and what
  isn't built is built as it's used, as before. Where the browser can't build aside, none of this:
  the layer starts as it always did (the tests' browsers; `tests/e2e/world3d.spec.ts` has one test
  where the browser is made to say it can, and that a program takes 0.3 s: none is used before
  it's built, and neither the first throw nor a card held up makes one; `tests/warm.test.ts` for
  the parts). What coming up took is noted for a
  test or a measurement (`window.__w3dStart`, with `__w3dDebug`: the waits, the asking, the first
  frame, ms). The same computer, the page held in all and the longest go, with nothing cached:
  4.25 s and 2.1 s before; 1.29 s and 0.64 s with the first three stages (#1310); 0.57 s and 0.25 s
  with all five (#1311), the longest now the press on Start itself, the layer's own 0.14 s. With
  the cache warm: 0.98 s and 0.63 s; 0.49 s and 0.23 s; 0.42 s and 0.21 s. Waiting for programs:
  3.65 s, 0.60 s, 0.06 s. The layer shows about half a second later than it did, the drawn board
  there meanwhile. On the big screen the board's layer then held the page for nothing over 50 ms;
  what was left was the globe's, gone since.
* **Making them.** `scripts/toys/README.md`: everything about a toy is a formula (how far a point is
  from its surface), meshed, painted and weighed by a script; nothing comes from outside. How the
  realistic travelers before them were made is in `scripts/travelers/`.

## The moments, and the phone in your hand

* **Your turn.** The edge of the screen glows gel twice, with the airport chime and a buzz. On the
  big screen the chime is the next team's boarding call, its flight number on the departures board.
* **The dice are in the hand** the moment a finger is on the button, not when it lifts (`useHold` in
  `ui/throwing.ts`): the two go round each other in the air on the viewer's side of the token, and rattle for as
  long as the finger stays (every 185 ms, with a tick in the hand). Lifted, they're thrown from
  there; slid off the button and lifted, they're put down again. A tap is the same, only quick. The finger may
  move about meanwhile (`touch-action: none` on this one button: as a tap's, 14 px was a scroll to the browser, which
  took the finger away and the dice with it), and a slide off never throws, even where the phone makes a click of
  it (an iPhone's switch, under the button for its tap back, goes over as a finger crosses it). What's said about them (the hint,
  whose turn it is) fades while they're in the hand: on a small phone it lay in front of them. So there's
  something to do with a throw besides making it, for whoever likes to: three throws say so under the
  button, or until it's been tried. Where the hand is is chosen once, as it closes, and the throw lies where it aimed
  unless the token is off to that very place (chosen anew each frame, the hand jumped across the board as the
  answer came: the token counts as there already). On the drawn board they shake in the middle and fly from there, seen from the first
  frame (`.ride-dice.handed`). They clack twice as they land, and their number comes up with a tick.
  The drawn ones are cubes (`art/dice.tsx`, CSS 3D) that come to rest as dice do on a table seen from a chair: the
  number on the top face, two sides showing, their shadow on the table under them, staying there while
  they're in the air.
* **The round button grows where it stays** (and goes the same way). Come up from below as a card does, it slid on 64 px
  from under a finger that was quicker, and a hold begun then was let go beside it. Down on it and up on it is a
  throw, wherever it was meanwhile and whatever the browser makes of it. A card, though, takes no tap for its first 350 ms from when it's
  *seen*: its question is known while the move still plays, and a second tap to skip the move found a choice under it.
* **What's answered leaves as it was** (`useLeaving` in `ui/held.ts`). The round button, or a card with its
  question, goes out with what was on it. The next question is known by then, the dice still in the
  air: it used to show on the way out for a tenth of a second, and told the landing.
* **Doubles** (`ui/Doubles.tsx`): as the dice settle they knock together and light up, and the call
  pops up: 双数！再掷一次 in gold (out of Immigration: 免费出关, no second throw). The third in a row
  is speeding: 连掷三次双数！超速 in red with the police lights, red at the screen's left edge and
  blue at its right taking turns 1.6 times a second for 1.6 s (well under three flashes a second),
  a siren, and then the gate (`JailFx`, 1.5 s on). In a move's ride over the board's far side, clear
  of the departures board; on a phone's throw that doesn't move and the big screen's under the dice.
* **A city bought, on its island** (3D, the phone that bought it): the map goes over to the city's plate
  on the islands in the middle, close (`NEW_CITY` in `ui/Board.tsx`), and half a second in the landmark
  springs up out of it in a puff of sand and a crown of sparks in the team's colour, then the flag
  beside it, with a sound that climbs as it grows (`sfx.grow`); two seconds, and back to the table. The
  first-visit postcard leaves as the city is bought, so nothing is in front of it. A turn that passes
  ends the look. Whatever is bought should be *seen*: it's the moment the money was for.
* **The wrong suitcase** (`ui/claim.ts` has its clock, `ui/Bags.tsx` the page's part, `world3d/claim.ts` its
  times and places, `world3d/carousel.ts` the 3D one). Once the token that came to the airport is down and
  the camera is home, the islands go down into the sea and a baggage belt comes up in their place,
  a splash round its rim, its buzzer going, and twelve suitcases drop onto it one by one, all in
  their owner's colour with its letter on. On every screen the map goes to it, as near as shows all twelve:
  each is at least 44 px under a finger on a 320 px phone (`tests/claim.test.ts`). A button lies over each
  as it goes round; the nearest has a light round it till somebody taps one. A tap: the latches click
  at once and the case stays pressed down till the server says what's in it (nobody's page knows
  before), its lid flies up and the thing comes out and hangs over it. The card under it counts what's
  out, three places a kind; two alike and that place shakes. Three alike fly to a row over the
  middle, each goes once round, and they burst as the coins leave their owner. Up to the last case
  0.95 s, then as quick as fingers go; what's asked next waits till it's gone (2.8 s). On other phones
  a strip says whose cases they are and counts along, and its owner's is told so; the big screen has it in
  the column. A computer opens one every 0.38 s; in 快进 there's nothing of it but the coins.
  Made of a few simple shapes in the browser, under 30,000 triangles, nothing to fetch; its programs are
  asked for ahead, once the board is up and calm (`warm.ts`), so the first one doesn't hold the page up.
* **What lies at the lounge** (`world3d/pot.ts`, `ui/Pot.tsx`): gold coins in stacks on its space, one
  for every $25, and a sign behind them with the sum. Money paid to the bank flies there and drops
  onto it once its token is down. Within a throw of it (2 to 12 spaces) a chip under the top bar says how
  many spaces on it lies; tapped, the map shows where. Taken, it goes off the top while the coins
  cross to the traveler, 休息室奖池！ and the sum over the board, and the bank's $100 is put down again.
* **Parcels from the sky** (空投: `room/drop.ts` has the fall, `world3d/fall.ts` where that is on a screen,
  `world3d/rain.ts` the 3D one, `ui/Drop.tsx` the page's part, `ui/falling.ts` its clock). The one moment
  when everybody's hands are busy at once. A toy plane crosses the screen, its word under it (2.3 s:
  time to look up and pick up the phone), clouds come down along the top, and out of them parcels
  under striped parachutes, near ones bigger and quicker, turning and swinging, seen from below while
  they're up there and from above as they go by. Everything that floats over the table steps aside for it.
  A finger *down* has one, never on lifting: it swells and is gone in a fifth of a second, its sum
  floats off it, three coins fly out of it and then all to the count at the top, which counts each as it
  gets there; each in a run is a note higher. The crate takes three knocks, its lid further open at
  each. Where a thing is is a sum both sides work out (the layer that draws it and the page that finds it
  under a finger), so what the eye sees is what the finger gets, 13 px of forgiveness round it. Along the
  bottom a column for each team grows as it catches: who's ahead, without a word to read, and live, since
  each phone tells the room four times a second. All down, the columns come to the middle, the
  highest gets its crown and the $50, and the coins go to the teams as the table comes back (3.2 s). A phone
  that has never caught one has a ring round the first. The big screen shows the same sky and says to look at
  the phones; a catch bursts there in its team's colour. Nobody can throw meanwhile, and a question that was
  due gives way. Nor is the team to throw asked while one is about to come: quick hands threw first, and
  put it off turn after turn. It comes as soon as the last move has been seen (`DROP.after`, 0.9 s from its
  token down; 2.7 s with a new stamp's postcard; at once when the turn ended with a press). With reduced motion nothing falls: each is in one place while it lasts.
  It's drawn after the table with a light of its own and no perspective (a unit is a px), in the
  colours things are made of, untoned: a toy on a sky, not a thing in the room. Under 60,000 triangles,
  nothing to fetch; without the 3D layer the same models' pictures (`scripts/toys/drop.cjs`, 130 KB,
  fetched once the game is a few turns old). Around Chinese New Year: red envelopes printed in gold, red sky.
* **Nobody waits for nobody.** A wait that's for people (a friend's samba, ten seconds of silence round a table) is
  there when there are people to have it; when a computer is the one dancing, or the only ones to keep quiet, it's
  over as soon as the person has done their part, or turns into something to watch (one of them sneezes). And what
  only came in with something (sparks, dust, a ring) is taken off the board when it has settled: an unseen
  finished animation still costs every frame.
* **我的护照, a passport that fills up** (`album.ts`, `ui/Album.tsx`, `album.css`). The one thing that is still there
  tomorrow, so it's made of things that last: a red leather cover pressed with gold (the count is foil, a dot of gold
  for each city, in its region's row), a tray of green felt with ten pairs of dice in it, the ones not earned yet
  only their hollow in the cloth, and a page of passport paper for each region, its rings in the region's ink.
  Everything says what's missing by showing its place: a city still to go to is its stamp, faint. One
  line of words, always the nearest goal with the prize beside it ("再去开普敦，就得乌木骰子"). A stamp that's new
  comes down, with its thump, when its page is first seen, not before anybody looks.
  In a game it keeps out of the way: a postcard from a city that's new to it says which one it is, and a region filled
  is told after the postcard, when nothing else is up: the pair tumbles in over a turning light, 3.6 s, a tap
  sends it off. It's thrown from the next throw on: the one that earned it stays what it was.
  The dice are the board's own with other faces (`world3d/dice.ts`: grain, veins, a potter's rings, confetti are
  drawn on them; the gold is half a metal), the red one and four kept wherever the colours let them; on the
  page, pictures of those very dice, or the page's cubes in the same colours when they tumble. Ivory
  stays the commonest on the table: a computer never has anything else, so a special pair is somebody's.
* **Every space of a walk has its note** (`sfx.step`): up the five notes of the theme's own scale, the last
  one the home note, so a throw is a little tune that ends where the token does.
* **A city bought:** the owner's mark stamps down, its ink spreads out round it and sparks fly out of
  it, in the team's colour and gold; its chip comes down onto the board with its shadow coming in
  under it. **Mortgaged**, the chip turns over like a card and lies face down (ink on paper), and
  turns back when it's paid off.
* **Sold, broke** (`useBoardFx` in `ui/Board.tsx`): a city won at auction is stamped 成交 SOLD on its
  space in the winner's colour for 1.8 s, struck by the auctioneer's gavel as it lands (wound up, down
  at 0.29 s with its knock, `sfx.bid`, a bounce off it, then lifted away: `Gavel`). A team gone broke
  is stamped 破产 BROKE where its token stood, once its move's token is down there (it walks there
  first), and its token wobbles, tips over on its feet, lies there a moment and fades (2.4 s, to four
  notes sliding down, `sfx.broke`). Then its cities go, one after another: to the team it owed, each
  chip turning over to that team's colour and letter as in a deal; to the bank, each chip lifting off
  the board and flying into the middle, shrinking (`chip-off`); the money it had left flies from where
  its token lies. On every screen. Only what happens while the board is up: what was in the log when
  it first drew is old news. With reduced motion the stamp simply stands there for its 1.8 s, the
  chips simply change, and new buildings are simply there, with no dust and no sparks.
* **Rent** (`useRentFx` in `ui/Board.tsx`, `rentSpace` in `art/RoundBoard.tsx`): once the token that
  pays it is down on the city, what stands there bounces on the spot, its door and windows lit and its
  front catching the light (a city with nothing built: its owner's chip bounces). A big one, $500 or
  more (the size the party forfeit calls huge), bounces twice and sends a ring of gold out round the
  city, and a phone's map pushes in on it (unless it's the phone's own move, which its ride shows). On
  the big screen with the till: a bright ring over a coin's chink, a big one ringing twice (`sfx.rent`).
* **A deal** (`ui/Deal.tsx`): 成交！ comes up over the board with the two teams, and what changed
  hands under it, one thing after another: each city turning over from its old owner's colour to its
  new one's (as its chip turns over on the board, 0.16 s apart: `hand` in `art/RoundBoard.tsx`), the
  money with who got it (on the big screen it flies token to token). Two hands clap and two notes go
  up, on the big screen and the phones of the two teams, with a buzz; every phone sees it, over a
  sheet too. A full set the deal made comes after it (`late` in `ui/Sets.tsx`), and so does one a team
  gone broke handed over.
* **Money:** banknotes fly from whoever pays to whoever is paid, once the token is down, as a board
  game's bank pays: in the bills that make the sum (`notesFor` in `ui/notes.ts`: 500, 100, 50, 20,
  10, 5 and 1, each its own pastel on printed paper with its value in an oval, `--note-…` in
  `art/art.css`), a round sum changed into smaller ones so that at least three fly ($200 is a 100
  and two 50s), never more than eight. Each leaves the hand at its own slant 70 ms after the last,
  flutters as paper does over the top of its arc (never above the top of the screen: a phone's
  wallet is right under it), and a riffle plays as they go (`sfx.riffle`). On the big screen, every
  payment, token to token (the bank is the middle of the board).
  **On a phone the cash in the top bar is the team's wallet** (`wallet` and `Cash` in
  `ui/Moments.tsx`): every dollar in or out of its own team, the bank's too, flies into it or out of
  it. In from the token that paid, Departure's corner (the salary), the token's city (a stamp's
  bonus), a space (a building sold, a mortgage); out to the token paid, the city bought (a building:
  its row in 我的 when that's open), the middle of the board (a fine, a tax). An end off the screen
  comes in from its edge. The cash counts as the first notes land in it or leave it, bumping up in
  gold as money comes in and dipping as it goes, the change floating off below it, with the till or
  the pay sound (a city bought or a building has its own). Several payments at once set off 0.28 s
  apart. With reduced motion the cash simply changes, with its sound. Each move's money shows with
  its own token's stamp, even where one move comes before the last has played (a quick person's throw):
  `useHeld` keeps a step for each move, and the wallet's notes come in
  batches the cash counts with, one each (`batchesAt`).
* **A card** (`CardFace` in `ui/Moments.tsx`) comes off its deck: it lies face down on top of the pile
  (the deck's own backs: the journey cards' stripes, the postcards' in the gel), lifts off it at a
  slant, turns over on its way to you and settles, while the pile sinks away under it (1.1 s). On a
  phone, in the play window, as the window comes back up after the team's own move (drawn while it
  was away, it would turn over with nobody watching); on the big screen, in the middle of the board
  once the token is there. With reduced motion it's simply there, face up, and no deck.
* **Where a question would take you** (`ui/aim.ts`, `AimMarks` in `art/RoundBoard.tsx`): while a
  question about a space is up, that space is lit on every screen, once the move that brought the
  question has played: it glows gold under what's on it, with a bright edge and a glow off it, breathing
  three times as the question comes (a ring spreading each breath) and then holding lit. Beijing's
  中轴线 lights the space straight across, with a dashed path to it from the token through the middle
  of the board (the axis), its dashes marching toward an arrow; a car permit, the three spaces it can
  take the token to, as thrown first and brightest, with a path round the ring; an Air Miles card,
  the four routes; an auction, the city up for sale; New York's vote, the city whose rent it's about;
  a card's free house (or a typhoon, a sale) and Mumbai's dabbawalas, the team's own cities it can go
  on or come off. On a phone the map goes to the space (one question, one place: not for a choice
  spread round the board), above the play window, zooming in to the middle size at least so it can
  reach either side of the board (`aim` in `ui/mapView.ts`); on the phone asked, even after a drag.
  With reduced motion it's lit and still.
* **What the others are asked.** While a team answers a question, the phones waiting and the big
  screen say what it is, in the words the team reads, after its name: 「电脑 · 稳健 · 中轴线：跳到正对面
  的开普敦？」 (`pendingSummary` in `ui/Decision.tsx`). The small print in brackets at the end of a
  question is the asked team's alone (a tango's "if they refuse, they pay you $50") and is left off. A
  throw or the end of a turn is still just 「等 X …」.
* **A city tapped on a phone** (`ui/spot.ts`): one tapped in 我的 (its row, or build, sell, mortgage,
  redeem), the cities ticked in a trade being made (the one just ticked brightest), an offer's cities
  as it comes in for the team, as the trades are opened, and as it's tapped. The board lights them as
  it lights a question's space, but only for 2.6 s (`flash`: two breaths, then out), and the map looks
  at the first for as long, pushed in to the middle size at least, above the sheet. A house built from
  我的 has been looked at as it was tapped: the map doesn't look again as it comes up. On a phone held
  upright 我的 and the trades are half-height sheets (at most 55% of the screen, `Sheet half` in
  `ui/common.tsx`), the board above them neither dimmed nor blurred, so the light shows; the play
  window, under the sheet anyway, steps aside meanwhile, and the map keeps what it follows above the
  sheet (`cover`). The menu, the log and a city's card are whole sheets as before. With reduced motion
  the light is there for the 2.6 s, still.
* **A token sent straight to a space** (`straight` in `art/RoundBoard.tsx`, `straightMoves` in
  `ui/Board.tsx`) flies there over the middle of the board in one long hop (1.1 s), rather than
  walking half the ring: Beijing's jump (along the path the question showed), an Air Miles card's
  route, a tango's partners changing places, a team sent to Immigration (on another team's phone,
  its token walks to where the throw took it with the throw, stands there a moment, then flies on).
  On the phone whose own token flies, the table turns to its new resting place only once it's down.
* **Amounts that would float off one spot** (several teams paying this one at once, their tokens
  off one edge of a phone's map) stand one under another (`stackLabels` in `ui/Moments.tsx`).
* **A full set** (`ui/Sets.tsx`): the moment a team owns a whole group (rent there doubles, and it can
  build), its spaces light up in its colour one after another, 0.18 s apart once the owner's stamp
  is down, then glow together twice and go out by 3.2 s (`.set-lit`, Istanbul with them when it
  stands in for a Europe city). A call comes up over the board, ringed in the group's colour with its
  shape: 集齐北美！ and its cities lighting up in it in the same order (a phone's play window may be
  covering the board), and 租金翻倍，可以盖房了; another team's says whose. A brass call with a bell
  (quieter for another team's on a phone) and a buzz for the phone's own. Only sets made while the
  screen is up.
* **Sent to Immigration:** the gate comes down over the board.
* **Rio's samba** (`ui/Samba.tsx`). A team that says it will dance gets a ready card, the whole of its
  phone: stand up, leave room for a step, what comes next, one big Start, and a button for the sound when
  it's off and the band would play on this phone. The
  other phones and the big screen say whom they're waiting for. Nothing starts until Start is
  pressed; left alone for 60 s it starts by itself (the card counts its last 15 s; never in the
  one-phone demo). Then every screen counts down 5 4 3 2 1 from the server's moment, a whistle to
  each numeral, and plays the same 40 s lesson (protocol `TIMING` and `DanceView`): eight figures
  of eight beats at 100 a minute (slowly, the step, bounce, to the side, hips, hands up, shoulders,
  all together) and a pose. The teacher is a carnival dancer drawn as a person (hair and feathers,
  a face, a top and skirt in the team's colour, arms with elbows, legs with knees, shoes) and a
  mirror of you: the spot under the foot to move lights up, and the figure's word is on screen and
  spoken a little ahead of the beat. She is a paper puppet: each part is drawn once, on a layer of
  its own, and a frame only moves the layers (a CSS transform each, the compositor's work). Nothing
  is painted again as she dances but the two ribbons while they fly, and the words beside her when
  they change. Full screen on the dancing team's phone, small over the judges' buttons (which light
  up when it's over: their 25 s start then), big over the big screen's board, where the band plays
  (or on the dancer's phone when there's no big screen). A computer team, or one the computer is
  covering, has nobody to get ready or to teach: it dances a short one at once (10 s: two figures
  and the pose). The room's song is hushed from the ready card to the lesson's end.
* **A city's New Year** (`client/midnight.ts` when, `ui/Midnight.tsx` the words, `world3d/year.ts` the
  show). As the real clocks of a city on the board come to midnight on December 31, it has its New Year on
  every screen, in a game, before one and after one: Sydney at six in a Vancouver morning, New York at ten at
  night. The last ten seconds are counted under the bar along the top (on the big screen over the middle of
  the board, a hand tall), a tick each; a phone's map turns to the island from five seconds before, the camera
  comes down to the table, the room's day runs on into the night, the lamp goes out, and the city's landmark
  comes up on its island whether anyone owns it or not. Then the hour strikes: the city's name and "Happy New
  Year" as it's said there, the year in the site's own foil balloons (`media/year/`), its space lit gold, and
  fireworks over the island for seven seconds (peonies, rings, gold willows that hang: `shellsOf`, the same on
  every screen), each lighting the table in its own colour as it bursts, heard as it goes up, bursts and
  crackles (`sfx.newYear`; for London and Vancouver the city's own recording, a clock striking). The morning
  after comes up and the room is back at the time of day it had. The midnight the people at the screen have
  themselves (`atHome`: by their device's time zone) goes on for fourteen seconds, with a crowd and the old
  song on a musical box. The game goes on under it: nothing in it can be tapped, no rule knows of it. On the
  flat board the photograph and the ring go dark and the fireworks are drawn; with reduced motion there are
  only the count and the words. A throw made meanwhile takes the camera from wherever it is, and it goes
  back to the island after (`COME_ALONG` in `ui/Ride.tsx`). Filmed at 30 frames a second of the page's clock,
  Vancouver's, the longest: over a quarter of a 10-degree field at most 2 flashes a second on the big screen
  and 3 on a phone (WCAG allows 3; four a second reach 11% of one). Test robots are half a year
  away from it unless they set `window.__yearShift` (ms added to the clock it's told by).
* **世界大动荡** (world upheaval, `engine/world.ts`, `ui/World.tsx`, the board's part `WorldMoment` in
  `art/RoundBoard.tsx`). Every 20 minutes (once, at 8, in a 15-minute game) something happens to the whole
  world, three bad and three good, each once before any comes round again: a financial crisis, a meteor,
  a terror attack, the AI revolution, a new invention (the supersonic airliner), a travel boom. It comes at
  the start of a turn, once the last throw has played and with no question up, and the table waits for
  its moment (7 s). The board plays it first, for about three seconds, on every screen: the crisis's chart
  falls in vermilion across a darkened map with −15%; a meteor comes in over the rim onto its city, one
  flash, a shock wave, debris; slow blue rings round the city locked down (no explosions, no red, no
  people); the AI's cyan circuits spread from the middle, +$50; the airliner crosses with its contrail and
  a sonic boom; the boom's fireworks, ×1.5. Then the 号外 card comes in, printed like a newspaper's extra
  (paper and navy ink, its masthead vermilion for bad news, green for good, the event's own picture): the
  headline, what happened (the city it struck, the hotel it took and the insurance; on a phone, what the
  crisis took from your team) and what it does for two rounds. On a phone over the top of the board (tap
  to put it away); on the big screen across the foot of its board, bigger, the map above it in sight. With
  its sound: the big screen's, or each phone's when there's none. While it lasts, a banner like the travel
  news says what it does and how many rounds are left (the play window; the big screen's side), and the
  city struck wears a tag, 陨石坑 or 戒严, a meteor's crater where its buildings stood. Nothing in it
  flashes more than once, and the rings come under twice a second. With reduced motion the board plays
  nothing and the card is simply there.
* **Reactions** (表情, `ui/Reactions.tsx`). A team's player taps the round button beside the map's and picks
  one of five: its own character in a mood, with its word (好耶！ 不会吧！ 呜呜… 嗯？ 嘿嘿). No typing, so
  there's nothing to watch over. Every screen in the room shows it at once for 2.8 s: on a phone a pill in
  the team's colour beside the board; on the big screen a speech bubble from under the team's plate, with a
  small sound. On the 3D table the team's traveler acts it out, on every screen (`said` in
  `world3d/main.ts`: the moods' own gestures). One a player every 1.5 s (the room drops quicker ones),
  never kept, and drawn on a layer of its own, so one arriving mid-move redraws nothing else. Not in the
  one-phone demo; with reduced motion they fade in and out in place.
* **Vibration** (`controls.ts`) works where a page is allowed to vibrate: Android. It buzzes on
  your turn, your press on the dice (or any answer), the landing, money in and out, a city bought, a
  card, Immigration, an auction, a trade offer and going broke. iPhones can't buzz from a page: the
  buttons that matter most (the dice, buying, dancing) are a hidden switch inside a label, which
  Safari answers with its own light tap (`HapticBtn`), and the glow and the sounds carry the rest.
* **Shake to roll** (`controls.ts`, `ShakeToRoll` in `ui/Decision.tsx`): while the dice are up,
  three firm jolts within 0.6 s throw them. Android sends a page motion without asking. An iPhone
  sends none until it has asked the player (运动与方向, Motion & Orientation), and it asks only when
  the page asks straight from a tap: 开启摇一摇 under the dice, or 允许读动作 in the menu, call
  `requestPermission` before anything else in the tap. Safari keeps the answer until it's closed, so
  the page also asks as it opens, without a tap: that brings back a yes or a no it already has (and,
  with none, fails without asking anything). A yes turns shaking on at once. After a no Safari won't
  ask again until it has been closed and opened, so where the button was, 摇一摇没开，怎么开 says how
  (open by itself after a tap that brought no yes, or no question at all).
* **The screen stays on** (`wake.ts`): a phone set down between turns and the big screen keep a
  wake lock, asked for again when the page comes back.
* **Full screen** (`fullscreen.ts`). Android, iPads and computers use the browser's own: the
  corner button in the top bar and the menu. A phone keeps the way it was held when it went full
  screen (one put down flat doesn't flip its board). An iPhone doesn't let a page go full screen,
  so the button there explains how to add changle.ca to the Home Screen; the game page's manifest
  (`app.webmanifest`) starts that web app at changle.ca, the table, not at an old game.
* **Watching on a TV** (menu, 旁观): any device can become the room's big screen in place, keeping
  the sound it was allowed to play; one opened straight on the board asks for a tap to turn sound on.
* **Photosensitivity** (WCAG 2.3.1 and 2.3.3). Measured on films of every screen through a throw
  and a turn call: at most 2 flashes a second over 25% of a 10-degree field (3 with a stricter
  field a quarter of the screen across), no red flashes. Rio's samba, from the countdown to the
  pose, filmed at 30 frames a second of the game's clock on all three screens: over 25% of a
  10-degree field, at most 1 flash a second on the dancing team's phone and on a judge's (2 a
  second reach 23% of one) and 2 on the big screen (3 a second reach 19% of one); with the
  stricter field, 3 on the phones and 2 on the big screen; nothing anywhere flashes 4 times in a
  second, and nothing red. Reduced motion (the phone's setting or the menu's) plays every beat flat
  and still: no leaning into the night, no push, no tumble, no hops, and a teacher who stands still
  while she waits and counts, then holds each beat's pose for the whole beat. (The board keeps its
  lean at rest, which never moves; new buildings are simply there and sold ones simply gone.)

Also still to do: the ten-minute playtest on real phones (the script and record sheet are in the
beat sheet's document), with people who haven't seen the game.
