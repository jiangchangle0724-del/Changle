# 藏在人群里 · Hide in the Crowd: design

How the game looks and moves, where each part of the look lives, where every picture comes from,
and what a design change has to keep. How to run and deploy it is in [README.md](README.md).

## The look

It is one of changle.ca's games, so it wears two looks, one inside the other:

* **The frame is changle.ca's.** Top bar, buttons, chips, switches, sheets, the penalty stamp and
  type are the site's night room (`docs/DESIGN.md` and `site/DESIGN.md` in the repository): night and
  dusk panels with a hairline, Unbounded headings and Figtree text, pill buttons, sheets that rise
  with a handle and close on the phone's back button, a bilingual title with the reader's language
  leading. `src/client/tokens.css` is a copy of the site's `site/src/styles/tokens.css`
  (`tests/design.test.ts` fails if they differ), and the stylesheet uses only its `var(--…)`.
* **The game's gel is #7be55c**, a leaf green: the empty gap in the site's spectrum between
  Limbo's lime and the mint. Its main button on each screen glows in it, your own chip and score
  are lit in it, your marker in the crowd is drawn in it, and it spills down from the top of the
  screen as the room light. The site's registry has the same value (`tests/design.test.ts` checks).
  On the home page its card is in the online kind (aqua), like 到此一游 and 神回复.
* **The arenas and the crowd keep their own art** (below): three bright daytime places and a crowd
  of real 3D people in twelve looks, inside the night frame. Their colours are not the site's; they are
  listed as the game's own art colours (`--arena-*` and `--look-*` at the top of `styles.css`, the
  looks' full outfits in `src/client/people.ts`), as the design rules allow for a game's props.

## Screens

| Screen | What it shows |
| --- | --- |
| Phone, lobby | Either way up (a guest scans the code with the phone upright and is in at once); sideways, who's in on the left, where to hide on the right. The table's code, and how to open the big screen or how many watch; the places at the table (`ui/Seats.tsx`: eight, and from then on one more than there are people), each player's 团子 with their name, yours glad and with a swap on it (a tap changes its flavour), and in the first empty place a plus, 叫人来 (Asking someone in, below); the whole-match and penalty switches (the host's; lines for everyone else); on an iPhone in Safari, a line about playing full screen; the four places as pictures (`ArenaVote`: the 团子 of whoever picked each stand on it); how to play in three little films (`ui/Frames.tsx`). Start under the thumb (the host; one short, it reads 还差 1 人，叫人来 and opens the same sheet) or "waiting for the host". With a big screen up, a stick and a fist either side of it (`ui/WarmPad.tsx`): you're already in the crowd there (Warming up, below). |
| Phone, a round | Sideways, the only way it's played: the arena fills the screen. Along the top everyone's 团子 with their points (`ui/Heads.tsx`: you first, or in a knockout in their order with the cut as a line; the leader crowned; a face glad after a tag, dizzy after being spotted, asleep while its phone is away; a point flies up into the chip it goes to), the clock with what the round's played to under it, the menu and full screen. The stick under the left thumb, Punch (big, the gel, a ring round it when it would reach someone), Blend in and Distract under the right (`ui/Controls.tsx`). The foot of the screen, between the thumbs, is the one place the game talks to you: the crowd's order as a moment comes (停下，看海 · 渡轮鸣笛了, a line running out with it, `ui/Order.tsx`), how you did once it's over (跟上了, or 大家都停着，就你在动), a word about you (打到路人了，愣一下), the side quest's four spots while you're at one, a first round's tip; a second one stands on the first. Over the crowd, high up, only the calls: who got whom. Your own body has your 团子 over it (below). |
| Phone, upright in a round | The same picture, lying on its side in the page (below, "Held upright"), and for three seconds a word over it: 手机横过来拿, with a phone turning. A phone that turns its page by itself is then as if it had been held sideways all along. |
| Phone, the full-screen guide (an iPhone in Safari) | Safari on an iPhone can't make a page full screen (an iPad's can: there the full-screen button does it), so the game shows the two ways round it (`ui/HomeScreen.tsx`): quickest, Safari's page menu (the three lines at the left of the address bar, aA or ··· on older iOS) and Hide Toolbar, which leaves a sliver of address and gives the game the rest; all of the screen, changle.ca on the Home Screen. A little iPhone acts out the four taps to the Home Screen (Share, Add to Home Screen, Open as Web App and Add, the Home Screen with the new icon), two and a half seconds each, and the step it's on lights up beside it; with reduced motion it holds the first scene. It opens from the lobby's line, the menu and the full-screen button (until 2026-12-21 it opened by itself over an iPhone's first lobby, before its owner had seen what they'd come to). Inside WeChat or another app's browser, a first step says to open the page in Safari. Added from the game, the Home Screen gets changle.ca itself (the site's manifest, icon and name 开席), never the room. |
| Phone, a round in Safari's bars (an iPhone) | When Safari's toolbar and tab bar take part of the screen (held sideways, the page is over 60 points shorter than the screen), a line under the top bar (in 木头人 at the foot, between the thumbs: the big dumpling's face is up there) shows the page menu's icon and says to choose Hide Toolbar, with More ways (the guide) and a close button. It comes once the round's count is over, and goes when the bars do, after 15 s, or for good when closed (Steve, 2026-11-12, from an iPhone in Safari). |
| Phone, joined mid-round | The arena and the scores, and "you're watching this round, you're in the next one". |
| Phone, end of a round | The last blow lands in slow motion; when someone won, the crowd makes a ring round them and dances while the camera comes round to their face (4.3 s in all; 1.4 s without a winner). Then the penalty stamp (when the host has penalties on: whoever takes it as their 团子, dizzy and swaying, the word, how much), then the result **over** the party, which goes on beside it: who won, big, over the picture, with whom you spotted and who spotted you as 团子; and one card, best first, a face, the round's title (火眼金睛 Eagle Eye, 隐身大师 Ghost, …) beside the name it belongs to, tags as pips, how often spotted (and the match's points). It plays in quickly; a tap shows it all at once. Under it the host's next round, the button saying where it goes (下一场 · 列治文夜市), 换个场地, and the poster; for the others "waiting for the host" and the poster. Sideways the card stands on the right and the winner dances on the left; upright the card is at the foot and the winner over it. |
| Big screen, lobby | A 1920 x 1080 stage over a game being played: four computer players hide in the places behind it, round after round (Steve, 2026-12-02: bold; `openDemo` in `practice.ts`, 45-second rounds run in the page, silent; none with reduced motion). Since 2026-12-21 each place stands there as its own title picture (`titleShot` in `ui/cinema.ts`): the camera low by the crowd, drifting, what's behind the place in sight, from sunset into the night; the middle of the place shows between the title and the code to scan, the crowd between the title and the players. The title, how to play in three little films, one line on what the round's played to and what the last one takes; the QR code, big, with the table's code under it; along the bottom the places at the table, the four arenas with who picked each, "waiting for the host" and "click for sound" until someone has clicked (a browser plays nothing before). Once someone's in, the crowd behind it is theirs to warm up in (below): while anyone plays, the title steps back into its corner, the films and the goal wait, and the floor has the middle of the screen. |
| Big screen, a round | The arena at the screen's own size, and over it: the clock in the middle of the top with what the round's played to, the players either side of it (their 团子, big, names, a pip a point); along the bottom the crowd's moment, or "nobody is marked" for a round's first eight seconds; in a knockout, the tricksters in the corner with the punches each has drawn. In the drill, the stage's count big over the back of the crowd; a player's distraction turns the camera towards the swing for a moment. The announcer's calls, big, high over the crowd (see "The announcer"). |
| Big screen, end of a round | The last blow in slow motion, the ring round the winner with the word 胜利 / VICTORY over it, the crowd's cheer and a dance tune, the round's best moment again, the penalty stamp for seven seconds, then the results over the party the way a phone has them: who won on the left over the winner dancing, the card on the right, what's next under it (but nothing about who spotted whom). |
| Phone, the menu (⋯) | Language, sound, music, reduced motion, full screen (on an iPhone: the full-screen guide instead), this device as the big screen, where the art comes from, the way back to the table (in a round too; the host's asks first, since it takes everyone back), and the rules. |
| Practice (`/hide/practice`) | One phone against computers hidden in the crowd (`src/client/practice.ts`: a room of its own in the page): the game card's one-phone button. Three parts, on tabs in the top bar (upright, on a line of their own under the title). **闯关 Levels**, which it opens on: the map (`ui/Levels.tsx`; see Levels below). **今日 Today**: the day's level (`/hide/today` opens on it; see 今日一关 below), a dot on its tab until it's been got through. **自由玩 Free play**: what to play, five cards in a row, and the four places as tall picture cards under them (`PracticePick` in `ui/Lobby.tsx`); a tap on a place starts there. At the end, Play again keeps both and 换个玩法 comes back here, the place just played tagged 刚玩过 Just played. `?level=5` on the address starts that level at once, `?arena=market` 混战 there, `&play=statues` something else (the tests and the capture scripts use them). No penalty. A round by yourself waits for you (⏸): see Levels. |
| Credits (`/hide/credits`, and the menu) | Where every picture and model comes from. |

The big screen is laid out on a 1920 x 1080 stage scaled to the screen (`Stage` in `ui/Tv.tsx`),
so a 720p TV shows exactly the same picture, smaller; its type is half as large again as the
phone's (`html.is-tv`), to read from across a room. The arena underneath is drawn at the screen's
own size, not scaled. `tests/e2e/tv.spec.ts` checks that nothing leaves the screen at 1920 x 1080
and 1280 x 720.

## Everyone's a 团子

Steve, 2026-12-21: 「设计美观，触摸交互，用户体验，是否使用简单轻松易懂」. Until then a player was a name and
the gel, the same green for everyone: on the big screen you couldn't tell whose point it was, on a phone
you hunted for a small green 你 after every fall, and the calls were three lines of text. Now each player
is one of fifteen 团子 (`src/client/dango.ts` has the drawing, the site's mascot 骰子团子's cousins: an
original, drawn in code), and it's the same one everywhere:

* **A colour and a flavour**: 草莓, 汽水, 芒果, 抹茶, 香芋, 橘子, 椰蓉, 巧克力 (`--seat-0` to `--seat-7`), and for more
  than eight people 蓝莓, 山楂, 薄荷, 毛豆, 黄豆粉, 薰衣草, 芝麻 (`--seat-8` to `--seat-14`), whose foreheads show a
  die's two instead of its one: no two are told apart by colour alone. Each is given
  by the room as you sit down (`Member.seat`), kept while you're in it, never two alike. In the lobby a
  tap on your own takes the next free one.
* **A face** for what's happening: calm, glad, dizzy, fierce, sly, asleep. In the lobby, along the top of
  a round, in the calls (whoever made it on the left, glad; whoever they got on the right, dizzy), on the
  penalty, beside every name in the results, over the two a replay is about.
* **It is you, on your own phone** (`ui/marker.ts`): your 团子 floats over the head of the body you're
  hiding in, a ring of its colour round your feet, drawn over everything. A round opens with it diving
  into the body you were given; tagged, it's knocked out of that one, dizzy, and flies in an arc over the
  crowd to the new one while the camera leans that way: you follow it with your eyes instead of
  searching. And while a punch would reach someone, a thin ring under them says whom (a player or a
  passer-by: it can't tell, and only your phone shows it).
* The data only says which colour goes with which *name* (`seat`, `whoSeat`, `whomSeat`), never which
  body: nothing on a screen marks a player (below).

## A round opens, and the first one teaches

* **Four seconds to find yourself** (`READY_MS`, engine `gettingReady`; `ui/Ready.tsx`). A round used to
  be on before the camera had come down. Now the place's name and its two rules come up as the camera
  sweeps in and your 团子 dives, then 3, 2, 1, 开始！ The crowd strolls and your stick works; nobody can
  punch, blend, distract or taste yet, and the clock stands at 3:00.
* **One line at a time, when it's needed** (`ui/Coach.tsx`, `tipFor`), said by your own 团子 beside what
  it's about: push the stick, stroll and stop, whom the ring says you'd hit, the four spots. Each goes
  once you've done it, and a phone that has learnt one never sees it again (`hc.tips`), whether the round
  was practice or a table's. (Until then practice showed three paragraphs with a button to tap away,
  and a table's rounds explained nothing.)
* **The rules are three little films** (`ui/Frames.tsx`, drawn by `tools/studio/`): in the lobby, on the big
  screen, at the top of the rules sheet; the rest folds away under 细说. The game's own people act them out:
  your 团子 dives into one of five passers-by and pops out again; three walk along, one of them you; you
  spot someone, punch, and their 团子 is knocked out of the body, +1. By day, at sunset and by night, as a
  round goes. (Until 2026-12-22 they were three flat drawings.) A film is its drawings in one file, stepped
  through by CSS; with reduced motion each holds the drawing that says the most.
* **You learn the moments by doing them**: the order says what to do, and after it your phone says how
  you did (`addStep`, `verdictOf`; only yours).

## Held upright: the picture turns itself

A round is played sideways, and many phones never turn their page: most people keep theirs locked upright, and
WeChat's pages don't turn until its settings say they may. Until 2026-12-23 one screen covered the round and asked
to turn the phone, which on those phones led nowhere. Now the round's picture lies on its side in the page, a
quarter clockwise (`src/client/turned.ts`, `ui/Sideways.tsx`: `is-turned` on the root), and whoever plays turns the
phone in their hand. The lobby and the map stay upright; the results lie on their side too on a phone that has never
turned its page by itself (it's still held sideways).

(The veil behind a sheet is turned back, to lie as the page does: Chrome blurs only half of what's behind an element
that is turned.)

It's the same picture to the pixel (`tests/e2e/turned.spec.ts` compares the boxes), as long as nothing asks the page:

* sizes by the screen are `calc(… * var(--dvh))` and `var(--vw)`, its edges `--safe-top`, `--safe-right`,
  `--safe-bottom`, `--safe-left`: never `dvh`, `vw` or `env()` in `styles.css` (`tests/turned.test.ts`);
* a rule about the screen's width, height or way up is written once, as for a page held sideways: the build says it
  again for the turned picture, asking the other side (`scripts/turn-css.mjs`);
* in code, where a finger is and an element's box come from `inPicture`, `boxOf` and `wide`, not from `clientX`,
  `getBoundingClientRect` and `innerWidth`.

## Held sideways on an iPhone: the island and the bars

What a phone's screen measures isn't what a page gets. Held sideways, an iPhone keeps 62 px at either side (its island,
its round corners) and 20 at the foot, and Safari's address and tabs take 110 of the height: of 874 x 402 a page has
750 x 272 to put things in. Apple's simulator showed it (2026-12-24, `scripts/ios-look.mjs`): the room's code and the
first face lay under the island, the day's leaf over its name, the fourth player under the results' buttons.

* `.page`, the dock, the results and the stamp keep to `--safe-left` and `--safe-right`, less what a wide screen's own
  margins leave anyway (`--wide` is how wide a page gets).
* Under 388 px of height the day's picture is a strip: its leaf stands beside its name, and the days running are said in
  the line under it. Under 360 the title of 自由玩 goes, so that the places to tap show; under 340 the results' rows are
  closer, so that four players show.
* `tests/e2e/island.spec.ts` has Chromium keep the same sides free, and looks for anything to read or tap under them.

## The stick

It comes up wherever the left thumb lands, anywhere on the screen's left side, and trails a thumb that
wanders off. **Its middle walks at the crowd's pace** (`push`, `STROLL`: from 0.42 to 0.8 of the way out
is the passers-by's 7.4, held): walking like a passer-by used to mean holding a stick at exactly 57 %.
Out past the inner line is a run, its rim and knob turn amber, and a run shows. The keyboard and a gamepad
drive the same knob.

**A thumb is followed by the browser's touch events, never by pointer events** (`src/client/fingers.ts`,
2026-12-23): with several fingers on the glass, once Chromium has taken one of them for a swipe it can stop
sending the page pointer events for good, and the stick and the fist died together until the page was loaded
again. Every touch also says which fingers there are, so a lift nobody heard is made good at the next one. A
thumb that never left the glass while the controls went away and came back (the line dropped, the next stage)
goes on walking, and one already resting there as they come up has the stick. Phones give a click to the first
finger only, so what the other thumb taps while the first holds the stick (the menu, full screen) is clicked for
it (`secondFinger`). A button that acts as it's pressed is spread with `onPress`; a new stick uses `holdOn`.

**The phone's back button in a round never leaves the page** (`useBackFromRound`): on many phones a swipe in
from the edge of the glass is one, and that's where a thumb on the stick starts. By yourself it leads back to the
map; with friends the menu comes up, where leaving is a button, and the round goes on.

## The arena: floor, camera, the rules' marks

How a round looks in 3D (`ui/Arena3D.tsx`, `camera.ts`). Steve's report of 2026-11-04 (half the
screen empty and out of reach, a blurry background, a double tap that zoomed) was fixed on 2026-11-11:

* **A real floor, always.** The floor is drawn by the game's code on a canvas: the seawall's mown
  lawn, the transit hall's stone tiles with terracotta lines, the courtyard's flagstones with a few
  blossom petals, in daylight colours (`--arena-lawn` … `--arena-sea` in the game's block), and the
  night market's parking lot after dark (`--arena-asphalt` … `--stall-3`). It stays
  when the set arrives (the sets have no floor of their own) and reaches past every edge of the screen.
* **What lies on the floor** (2026-11-18, the big upgrade: the floor filled most of the screen and read
  as one flat colour; `ui/floorArt.ts`). One canvas, drawn once from fixed dice, over the part of the
  floor any screen sees in front of the set (29 x 13.6, `FLOOR_ART_AREA`; `tests/camera.test.ts`
  checks it reaches every edge of a phone, a tablet and a TV), laid just over the floor and under the
  rules' marks and the people's shadows. The seawall: its paved path along the railing with a cycling
  side and a walking side, a gravel footpath across the lawn, the lawn lusher and thinner in patches,
  November's leaves. The transit hall:
  the yellow guide strip along the front, the way out at both sides on dark arrow-shaped plates
  (出口, EXIT, a yellow arrowhead pointing out; in front of the hall's columns and above the stick, so a
  phone 2:1 or wider shows all of it), steel drain covers and scuffs. The courtyard: a path of big slabs from the gate to the stage, a carved lotus in
  the middle (under the spotlight), drain grates and moss by the side galleries,
  ginkgo leaves. The night market: puddles from the rain holding the stalls' colours and their bulbs,
  the lot's repairs, its worn arrows and 慢 SLOW, oil stains, tyre marks, cracks, a manhole, the
  litter of a good night (a few napkins and skewers, not a snow of white squares). Its colours are
  `--arena-path` … `--arena-grime` in the game's block.
* **Each place has its own light, and it changes through the round** (the next section). The 3D view's
  edges fall a little into the night (a soft vignette, CSS), so the eye goes to the crowd.
* **Everyone stands on the floor.** The people's shadows are darker in the middle, where the feet are
  (0.42), and lie above the transit hall's walkways: until 2026-11-18 they were under the belts there,
  so nobody had one.
* **The walkways look like walkways**: steel pallets grooved the way they travel (the belt slides with
  the room's drift, as before), a yellow line along each edge, and a comb plate at each end where the
  belt goes under the floor. Belts, rails, lines and plates are one draw each (they were twelve).
* **No stretched backdrop.** The three AI pictures (1536 x 768) used to be wrapped round the scene as a
  360° panorama: about six times their size on a phone, so blurry, and their painted lawn looked like
  floor that nobody could reach. Nothing draws them any more: the lobby's pictures were crops of them until
  2026-12-21, and are the game itself since.
* **The camera frames the floor** (`frameFloor` in `camera.ts`): a fixed tilt (50°) and field of view
  (24°), moved back just as far as it needs so the front row's feet sit on the bottom margin, everyone
  is inside the sides, and the back row's "you" marker is under the top bar; whatever room is left goes
  to the top, where the far side of the place shows (the railing and the sea, the train, the stage).
  The rules' 100 x 58 floor is drawn at the same scale both ways (0.175 a unit), so a step looks as long
  across as it does deep. Phones and big screens have their own margins (the big screen's overlays).
  `tests/camera.test.ts` checks it at phone and TV shapes.
* **The rules' marks are always drawn**, whichever set is up: the transit hall's moving walkways under
  the whole crowd, sliding the way the room carries everyone; the courtyard's spotlight over the rules'
  28 x 34 zone where you move faster; the sea beyond the seawall's railing; the warm pools of light
  before the night market's four stalls, each with a painted box round where you can taste
  (`ui/market.ts`). The courtyard's set sits 0.65 further back, so the front of the stage is behind
  the back row, not under it.
* **Sharp on a phone.** The frame-rate budget starts at up to 2.25 times the screen's pixels (it was
  1.65, which drew the 3D view soft on a phone whose screen has 3), then lowers it if frames run slow.

## The four places, from the afternoon to the night

Steve, 2026-12-21: 「我希望这是你见过世面的最惊艳的产品」. The places were boxes and cones from a Blender
script, lit the same from a round's first second to its last, and once the camera came down to the winner
there was nothing behind them. Now all four are modelled anew, all the way to the skyline, and a round
goes from the afternoon to the night.

* **What each place is** (`tools/places/`). The seawall: a railing with lamp posts and flower baskets, a
  hot dog cart, bikes, geese, sailboats and a ferry on the water, a white-sailed convention centre, the
  city with its mountains and a lit bridge behind. The transit hall: a train at the platform with its
  riders, a coffee stand, ticket and snack machines, tall windows onto the street. The courtyard: an opera
  stage under a tiled roof (大隐于市, and a couplet on its pillars: 藏进人群无处觅，露出马脚有人知), a drum, a gong,
  stone lions, garden walls, bamboo, a pond, a blossom tree. The night market: four stalls with their
  snack on the roof, a claw machine, a ring toss, tables under umbrellas, a gate, a turning wheel, a
  roundabout, the train going by. Everything a person could reach stays off the floor (scene |x| under
  8.6, behind z -4.9): the rules don't know the sets.
* **Toys, all of it.** Rounded edges, a few big shapes, one material: each point has its own colour, how
  open the air is over it (the soft dark in corners, `bake.c`), and what the place's lamps throw on it by
  night. No pictures inside: the letters on the signs are shapes too. A set is 44,000 to 75,000 triangles in
  three draws (near; overhead; far, only drawn when the camera is low enough to see it), and each boat,
  cabin and train one more; its shadow is cast by a plainer copy of a fifth of the triangles (`shade`,
  `pack.mjs`).
* **The hours** (`src/client/daylight.ts`). `hourAt(place, t)` is the light at each hour: the sky's, the
  sun's or the moon's, the glow at the horizon, the stars, the lamps. A round starts in the afternoon, the
  sun goes down at about two thirds, and the last half minute is by night; a match's last place and a
  knockout's final start at sunset; overtime and the results are always at night (`roundHour`). The night
  market opens at dusk with its lights on. Every screen works it out of the same clock, so nobody sees
  more than anybody else, and it stays bright enough to play at every hour (`tests/daylight.test.ts`:
  never under a floor of light, nothing jumps, the sun is down before the moon is up). With reduced motion
  the light changes and nothing twinkles.
* **The lamps come on one after another, from the left** (`ui/night.ts`). What they throw on the place and
  its floor is worked out beforehand, shadows and all: per point in the set, and for the floor a small
  picture (`*-floor.webp`: the pools of light in its lower half, the soft dark round everything that
  stands on it in its upper). The people, the bike and everything else that moves are lit by the same lamps in
  their own shader, up to 24 of them, so whoever walks under one lights up. No light of three.js's is ever
  added during a round, so nothing is built again. A round's end adds one more: a spotlight on the winner.
* **The sky** (`ui/sky.ts`) is a dome: its colours at that hour, the sun's glow, the moon, stars. The sea
  mirrors it, and by night the lamps draw streaks on it (`ui/ambience.ts`).
* **The people have a toy's shine** (`SHINE` in `people.ts`): hair, eyes, shoes, a raincoat and a puffer
  jacket show the sky and the sun a little, so dark hair has a shape by night too. The same for every body.
* **Always there when a round opens** (`src/client/placeFiles.ts`): while everyone's in the lobby or on the
  results, the phone fetches the place most have picked (or a match's next one), then the others, once.
* **To see an hour or stand somewhere:** `?hour=0` to `1` holds the light, `?look=x,y,z,x,y,z` stands the
  camera at the first point looking at the second (practice or a big screen). The lobby's pictures are
  taken that way: `tools/places/pictures.mjs`.

## The people

Steve's report of 2026-11-04 said the people moved crudely ("粗糙"): they were a sheet of flat
pictures. From 2026-11-12 they were 3D bodies on a skeleton, but shop-window mannequins with small
heads and no real clothes: from the play camera a crowd of them read as pegs. **Since 2026-12-21 they
are little toy people sculpted for this game** (`tools/people`, `src/client/people.ts`), moved the way
big animated games move theirs:

* **Toy proportions.** About three heads tall: a big round head (the face and the hat are what you
  see from above), short legs and arms, mittens for hands. The camera looks down at them, so everyone's
  chin is up a little. Sculpted in code from scratch as distance fields (`sculpt.py`: shapes melted
  together, cut and hung round the body, then turned into a mesh whose light comes from the exact
  field, so few triangles still look round), with the creases baked dark.
* **A wardrobe, not two bodies.** 56 pieces: hair eleven ways (and the same hair cut to fit under a
  hat), hats, hoods, headphones, glasses, eleven tops with real thickness (a down jacket's rows, a
  hoodie's hood, a raincoat's bell), bottoms, shoes, bags, and things to hold (bubble tea, coffee, a
  phone). A look names its pieces, a print for the chest and back (`prints.py`: stripes, a zip, 88,
  flowers, a badge…) and a colour for each part; the game puts it together into one draw. **32 looks,
  no two alike**, so a full arena never holds the same person twice, and "黄雨衣那个" means one body.
  `tests/people.test.ts` holds a look to 7,000 triangles, two units of height, and shoes on the floor.
* **A face with bones** (each eye, each brow, the mouth, its corners, and the mouth wide open): it
  reads in the close-ups, and from the play camera it's the hats, the heights and the colours that make
  the crowd a crowd.
* **A punch you can see from the sofa.** The fist grows as it goes out and the whole body leans into
  it; the rules' own timing is unchanged (it lands when the clip's arm is straight).
* **Room for the heads.** Two bodies stand at least 3 units apart (it was 2.4), so heads don't sink
  into each other.
* **A rim light, and a lens's corners** (2026-12-02, the look one step up). Everyone's edges catch a
  soft light, as a stage's back light catches them (`setRim` in `people.ts`, worked into the people's
  one shader): the place's light with a touch of its colour, 0.28 to 0.32 by day, 0.46 in the night
  market. It lifts the crowd off the floor on a big screen and a phone, and since every body has it,
  it gives nobody away. The arena's frame darkens a little towards its corners (a CSS vignette over
  the canvas, free on a phone), so the eye goes to the middle and the scores and buttons read better.
* **Real shadows, the big screen's glow, and the places' small life** (2026-12-03, Steve: 画面还要往上).
  The key light casts real soft shadows (PCF, `shadow.radius` 3): the people's bodies, the trees,
  benches, stalls, stage and train cast them, and the floors and every solid lit thing take them
  (`shade` in `Arena3D.tsx`: see-through things only take them; the glows, confetti and marks
  neither; the seawall's sea neither, or the railing's posts would stripe it). The soft blobs under
  the feet stay, lighter (0.3), for where the body meets the floor. The map is 2048 on the big screen
  (1024 when it can't keep up) and 1024 on a phone (512 when it can't, drawn every other frame);
  only its size changes, so no shader is rebuilt mid-round. With real shadows the seawall and the
  courtyard take a sunnier balance (less sky, more sun: 2.2 and 3.8, 2.15 and 3.8). On the big screen
  only, the picture goes through a glow (`bigScreen`: drawn into a four-sample buffer, its brightest
  parts bloom, then the tone and colours): by day only the brightest things glow (from 1.1 to 1.25,
  a linear light level), at the night market its bulbs, string lights and lanterns (from 0.86, above
  the firecrackers' smoke; strength 1.1). It goes when the big screen's chip can't keep up. The
  seawall's sea shimmers: bands of light roll over it and sparse glints come and go where a wide swell
  is up, bright enough to glow on the big screen; the night market's stalls steam over their
  counters (`ambience.ts`). With reduced motion the sea holds still and there's no steam.
* **Where the chip can't compare depths, hard edges** (2026-12-24, `ui/softShadows.ts`). The soft edge is the graphics
  chip's own work (`sampler2DShadow`). One that can't doesn't say so: every comparison fails, and the whole place lies in
  shade, a third darker, nobody with a shadow of their own. Apple's iPhone simulator is one (a phone's own chip has done
  it since the iPhone 6s), and it had shown the seawall that way for two walks before anyone put it beside the real
  picture. So it's tried once, on a picture of a single dot, while the lobby is up; where it fails, the shadows are
  three.js's plain ones, and the back office hears of it (`oops`).
* **Clips blended by what the body does.** Standing (three ways: arms down, arms folded, on the
  phone), walking (two ways), a slow jog at a player's top speed, all on one stride clock that
  follows the body's real speed, so planted feet keep still at the crowd's pace (the test walks a
  body and measures it). A body leans into a start and into its turns, and a glancing body (a player
  blending in, a passer-by looking around) turns its head. When the busker plays, anyone standing
  still dances (each a little out of step with the others), and so does the winner at the end.
* **The moments that matter.** A punch's fist is out when the rules land it (the clip is timed to
  the wind-up); a tagged body turns to the blow, is knocked off its feet and is up again by the time
  the rules let go (1.15 s, then they slip into the crowd); a puncher who hit a passer-by recoils
  without falling. Every one-off move crossfades in and out over the legs, never snaps.
* **Faces and heights** (2026-11-18; on bones since 2026-12-21). The face moves between five shapes (a
  blink, an open mouth, a smile, brows up, brows down) by what the body is doing: a blink every three to
  five seconds, each on its own beat; a shout with brows down as it punches; a gasp when it's knocked
  down, then eyes shut on the floor; a wince at a foul; a grin as it dances; and by what's around it
  (`Mood`, worked out in the arena from where the body stands): "ooh" with the head tipped back at the
  fireworks, a start (a quick recoil, mouth open) within 2.6 units of a firecracker's bang, brows up at
  the horn and the gong; and some faces smile a little more than others when nothing is happening.
  Every body is 6 % taller or shorter than the next, by its place in the crowd (the same on every
  screen), and strides to its own legs.
* **More moves** (2026-11-19; five clips from Quaternius's second pack, the same rig bone for bone,
  taken out by `tools/moves/build_crowd_moves.py` with plain Python). Anyone
  standing about nods or shakes their head now and then: after a second and a half standing still,
  each on its own beat nine to eighteen seconds apart, never while busy, watching or eating, the same
  for every body (a player standing still nods like anyone). At the night market anyone standing at a
  stall eats, the hand up to the mouth: a player tasting and a passer-by waiting alike (the same rule
  as the tasting: `stallAt`).
* **People beside the place** (`ui/extras.ts`): two leaning on the seawall's railing, looking at the
  sea; two holding paper lanterns out at the front corners of the courtyard's stage; two eating at the
  night market's tables. They're off the crowd's floor, out of everyone's reach, in no rules, the same
  on every screen, with their shadows in the floor's art (`tests/camera.test.ts` keeps them off the
  floor). One draw each (a lantern two more).
* **The same for everyone.** Every body is made and moved the same way whoever steers it: what gives
  a player away is what they do. With reduced motion the bodies still walk (that's how the crowd moves),
  but nobody leans, and the camera doesn't shake.

Until the people's file arrives (it is fetched with the arena's code, while the lobby is up) the
crowd is simple stand-ins in each look's colours, and the flat arena (no WebGL) draws them as before.

## The crowd and the feel (after the Steam original)

Steve, 2026-11-12: polish the details the way the Steam party game this one was modelled on does
them (PR #5 studied its trailer). What makes that game work, and what this one does now:

* **Passers-by punch too.** About every 12 seconds outside crowd moments, one swings at someone
  in reach. It looks like any other punch. Both go down on a hit, nobody scores or changes bodies,
  and only the person hit learns it was a passer-by.
* **Passers-by who move like people** (`crowdStep` and `nextPlan` in `src/engine`). Each has a plan:
  walk somewhere at its own pace (three kinds of people, from strollers to the ones in a hurry), stand
  a while (looking around, or at whoever is closest, as if chatting), tag along behind someone walking
  by (never a queue), and now and then break into a run as fast as a player. They ease into their
  stops and turn gently. Every plan rolls the passer-by's own dice from the round's seed, so a round
  always plays the same (the tests replay one). The old crowd walked one 6.8 s beat in square turns.
  Because passers-by run too, running alone no longer gives a player away; what does is running at
  the wrong moment, punching, and ignoring the crowd's moments.
* **Moments the whole crowd reacts to** (`crowdMoment`): by the seawall the ferry horn and the bike,
  taking turns (the horn 9 s in, then one or the other every 14 s; the bike has its own section
  below), in the transit hall the busker and the lights going out, taking turns (the busker 8.8 s in,
  then one or the other every 18 s; the lights have their own section below), at the theatre the
  drill, the opera gong and the follow spot, taking turns (12 s in, then one every 17 s; the drill
  and the spot have their own sections below). For 2.6 s every passer-by
  stops and turns to the sea or the stage, each a beat after the sound (0.1 to 0.6 s: people don't
  all turn at once). Players aren't made to stop: that's the test. A light nudge up turns a player to
  the sea or the stage too. In the transit hall a busker strikes up (8.8 s in, then every 18 s, always
  while the walkways rest) and for 2.7 s everyone standing still dances on the spot: players too, so
  the way to blend in is to stop; whoever walks on stands out. The computer rivals in practice stop
  and turn with the crowd (a beat after the sound, like everyone), and grow suspicious of anyone who doesn't;
  running makes them suspicious only when it goes on longer than a passer-by's run (1.8 s). After a
  punch a rival lies low for 3 to 6 s, walking off like a passer-by (see "Longer rounds" below); an
  idle player's practice round lasts about two and a half minutes (`tests/practice.test.ts` plays it
  out).
* **A knockdown draws looks** (`commotionFor`): anyone knocked down, a player or a passer-by, makes
  the passers-by within 15 units stop and turn to stare for a second or two, each a beat after the
  fall. It's what people do, and a player walking past a fall without a glance is one more thing to
  notice. The rivals in practice stare too.
* **A punch that lands, felt** (`ui/Arena3D.tsx`, `people.ts`): a beat of stillness (a hit-stop, 95 ms
  for a tag), the camera's kick toward the floor, sparks where the blow lands, the body turning to the
  blow and flying off its feet, dust where its back hits the floor, then up again. A passer-by who is
  punched by mistake goes down too, so everyone sees the mistake (the puncher recoils, and stands there dizzy: below). The
  round's last blow plays in slow motion before the results cover it. With reduced motion: none of the
  stillness, kicks, sparks, dust or slow motion.
* **And harder** (2026-11-19, the big upgrade's third part, the feel; `ui/shake.ts`, `people.ts`,
  `ui/effects.ts`): the camera's shake is trauma: every blow adds to it (a tag 0.78, a foul 0.52, a
  swing 0.3, a bang 0.66, the stage's call 0.42, the end 0.5), it drains away on the real clock (2.1 a
  second, so it settles through a hit-stop) and the shake is its square, so a swing barely nudges, a
  tag punches and two blows close together add up; it moves as a few waves at unrelated rates, with a
  little roll, never a buzz. Anyone knocked down (a player, a passer-by, a firecracker's victim) is
  lit white for 90 ms, squashes and springs back (and again when they hit the floor), and a comic
  burst pops over their chest; a fist going out stretches the body a little. The same for every body.
  A point pops into the scoreboard's pips (and into your own score), and the blows' sounds are a
  little higher or lower each time. With reduced motion: no shake, flash, squash, stretch or burst.
* **Sound** (`src/client/sound.ts`, all made in the page, no files): a whoosh for a punch, a cartoon
  bonk when it lands, a thud on the floor, a sheepish two notes for a foul, a slide when you're
  spotted, the ferry horn, the busker's riff, the gong, the stage's count (three drum beats rising,
  then a deep hit under the whole crowd's swish), ticks in the last five seconds, a whistle to start,
  a little fanfare at the end and the crowd's cheer for a winner. Everything goes through a limiter, so
  several big sounds at once stay clean; the music dips while the announcer speaks, and he's set nearer
  to the rest (measured on the big screen's end of a round: 26 dB over the music before, 18 after). A phone plays only its own player's moments (and the horn, the
  busker, the gong, the count, the clock), so a table of phones doesn't become a din; the big screen
  plays the whole room (one whoosh however many punch at once) and a light loop for the place (a
  stroll by the bay, a busy concourse, a woodblock at the theatre), as does a phone in practice. The
  loop follows the round (`setMusicMood`; Steve, 2026-12-02: bold): in the round's last half minute
  it tenses (8% faster, a crash coming in, the hats on every step, the bass pulsing an octave up, an
  extra kick, a riser into every fourth bar); in overtime it drops to a heartbeat (lub-dub twice a
  bar), a clock ticking and a low drone; in a knockout's final it's bigger throughout (a crash every
  eight bars, a tom fill into every fourth, the tune doubled an octave up). A change comes in on the
  next bar (overtime on the next beat). The menu's Sound switch turns it all off (it is remembered, and a phone sent in from a
  table brings the site's own sound setting with it), and its Music switch the loop alone; the game
  plays the same without them. Being spotted also buzzes an Android phone.
* **Titles at the end** (`roundAwards`): each player gets one at most, the first that fits: 火眼金睛
  Eagle Eye (spotted the most), 隐身大师 Ghost (never spotted, never punched a passer-by), 误伤专业户
  Friendly Fire (punched the most passers-by), 空气拳手 Air Puncher (punched the most air, two or
  more), 人肉沙包 Punching Bag (spotted the most, two or more), and at the night market 夜市吃货
  Foodie (tasted the most, three or more; it comes second, after Eagle Eye, whose count leaves out
  the feasts' points). They come only with the result, so nothing during the round tells who did what.
* **Faces.** Every body has two dark eyes now, so the crowd reads where everyone is looking.

## The night market (列治文夜市 Richmond Night Market)

Steve, 2026-11-13: more ways to play, more places, more of the big games' 3D. The fourth arena
borrows the Steam original's side quests (in some of its places, collecting things scores points);
here the collecting gives a player away while they do it:

* **The side quest, 尝遍四样 Taste all four** (`taste` in `src/engine`). Four snack stalls stand behind
  the back row: 烤鱿鱼 grilled squid (red), 咖喱鱼蛋 curry fish balls (teal), 珍珠奶茶 bubble tea
  (purple), 旋风薯塔 tornado potato (amber). A player who stands still (no stick) in front of a stall
  they haven't tasted (4.5 either side of its middle, up to 6 in from the floor's edge: the painted
  box) tastes it after 1.2 s. All four is a feast: 2 points, and the four start over. Every bite lights
  that stall up on every screen (a flash of its colour on its pool of light, sparks off its counter, a
  bell on the big screen), so the others know someone at that stall is a player; only the taster's
  phone knows it was them (`byYou`). A feast also sends up a rocket from the stall.
* **Company at the stalls.** About a third of the passers-by are at a stall at any time (`browse`
  plans: they walk up, stand a few seconds looking it over, and glance about), so a player tasting is
  never alone there. Only a player's bite lights a stall.
* **The crowd's moments: firecrackers and fireworks**, taking turns (the firecrackers first, 10 s in,
  then one or the other every 16 s). The firecrackers have their own section below. For the fireworks
  (2.8 s) five rockets go up from behind the stalls and burst over the back of the crowd, each lighting the whole lot in its colour for a
  moment; every passer-by turns round to watch, a beat after the first, like the horn. With reduced
  motion the bursts open where they are, nothing flies and the light doesn't flicker.
* **The set** (`tools/places/market.py`): four stalls with striped awnings, counters and trays, a sign
  with a big snack on top of each, bulbs along the awnings, string lights on poles, paper lanterns,
  tables with umbrellas at the sides, a gate, a wheel and a roundabout behind. The game adds the pools of
  light before the stalls and the fireworks (`ui/market.ts`). The lot is asphalt with its parking lines
  worn almost away.
* **On the phone**, the quest strip (four snacks, a ring filling while you taste) and a word when you
  taste one ("bubble tea! 3 to go") or feast ("tasted all four! +2"). Practice rivals browse the stalls
  like everyone and taste like a player, and grow suspicious of whoever stands at a stall as it lights
  up (the fewer there, the surer). The flat arena draws the four stalls along its top, lit when tasted.
* **Sound:** a crunch and a bell for a bite (each stall its own note), the four bells running up for a
  feast, each rocket's whistle, boom and crackle, each firecracker's throw, landing, fizzing fuse and
  bang, and a bright pentatonic loop for the market.
* **Who was who, at the end** (`Room.view`): once a round is over, every screen gets each player's name
  on the body they were (the next round shuffles the crowd again, so it gives nothing away), and the
  winner's body dances. Everyone stops where they are.

## Every place's side quest

The Steam original gives several of its places a side task (collect things, then score); since
2026-11-25 (Steve's list) every place here has one, the night market's rules for all (`STALLS`,
`taste` in `src/engine`): four spots along the back, 4.5 either side of x 20, 40, 60, 80 and up to 6 in
from the back edge; a player standing still at one they haven't done does it after 1.2 s; all four is 2
points and they start over; every one done flares on every screen, and only the doer's phone knows it
was them. Each place dresses its four in the stalls' colours (red, teal, purple, amber, as on the
phone's chip), with its own words (`ui/quest.ts`), sound (`sfx.bite`) and title:

| Place | The quest | The four | When one's done | Title |
| --- | --- | --- | --- | --- |
| Night market | 尝遍四样 Taste all four | the stalls (`market.ts`) | its pool flashes, sparks | 夜市吃货 Foodie |
| Seawall | 拍遍四景 Snap all four views | photo frames at the back of the lawn: 狮门大桥, 北岸群山, 水上飞机, 加拿大广场 | a camera's white flash, then its colour | 打卡达人 Shutterbug |
| Transit hall | 等遍四扇门 Wait at all four doors | the train's four doors, a lamp strip over each | the lamp lights, a chime | 老乘客 Regular |
| Theatre | 点亮四盏灯 Light all four lanterns | lanterns hung before the stage: 福, 禄, 寿, 喜 | the lantern glows, a whoomp | 点灯人 Lamplighter |

* The frames, lamps and lanterns are `ui/questSpots.ts` (three draws for the four); the flat view marks
  the four at the top edge, as it does the stalls.
* About a third of the passers-by are at one of the four at any time (`browse`, in every place now), so
  a player doing one has company. Players never start a round on one (`createMatch`): standing still
  there would do it and light it up.
* Over a whole match the title is 副任务达人 Side-quest star.

## The camera's big moves, and Distract

Steve, 2026-11-13, the second half of "more of the big games' 3D": the camera moves the way a big
game's does at the start and the end of a round, and players get the Steam original's distraction.

* **The opening shot** (`ui/cinema.ts`). A round that has just begun (within 2.5 s of its start:
  a phone that comes in late gets none) opens low across the place, looking at its far side, and
  swings up into the game's view in 2.4 s. The round is already on: the crowd walks and the stick
  works while the camera settles.
* **The winner's ring** (`ui/party.ts`, `ui/cinema.ts`; Steve, 2026-12-21: 「我希望这是你见过世面的最惊艳的产品」).
  A round used to end on a table of numbers with the winner somewhere behind it. Now, 0.75 s after the
  last blow, everyone left on the floor walks into a ring round the winner (up to three circles, open
  towards the camera, nobody crossing: each goes round to the place nearest to where they stood) and
  dances; the winner turns to the camera and dances in a soft light of their own colour. The camera
  comes down to their face (1.1 s) and swings slowly from side to side; confetti bursts, then keeps
  raining; the results stand beside it all (`aside`: the winner is drawn off the middle, clear of the
  card). The rules have stopped: every screen works the same ring out of the same last frame. The crowd
  cheers as it closes in (`sfx.cheer`), and the screen with the music plays the place's own notes as a
  dance tune, sixteen bars and a last chord (`startMusic(arena, true)`). The penalty and the results wait
  for it (`useLanded`: 4.3 s with a winner, 1.4 s without). With reduced motion nobody goes anywhere: the
  winner dances where they stand.
* **The replay** (精彩回放, `ui/replay.ts`; Steve, 2026-12-02: "大胆一点"). Then the big screen plays
  the round's best moment again, before the penalty and the results. While a round is on it keeps the
  last few seconds of the crowd as they came (every update, twenty a second); a called tag (first
  blood, a double kill and up, a shutdown), a punch a trickster drew, or a tag in overtime keeps the
  2.6 s before it and the 1.4 s after as the round's clip, if it beats the clip kept so far (rampage,
  penta, quadra, triple, double, a trickster's, first blood, a kill; a shutdown above its call,
  overtime's above that; a tie goes to the later one). Played back at half speed, about eight seconds: a flash, bars
  top and bottom, 精彩回放 / REPLAY with a blinking red light, the HUD gone; the arena slows its
  animation to match and the camera eases down low and near to the blow (halfway between the one who
  threw it and the one it hit, `focusOf`) from its clearest side (`clearSide`: nobody in the way, the
  two side by side), drifting slowly round it, the two of them named over their heads; as it lands again
  the hit-stop, the kick and the confetti come back, the call is said again ("First blood!"; a
  trickster's gets the sad trombone) and stands along the foot of the picture, clear of the blow. Phones go straight to
  their results; with reduced motion, or a round with no tag, there's no replay.
* **Distract** (分心, `startDistract` in `src/engine`): twice a round, a player can draw every eye
  elsewhere. A passer-by at least 22 from them throws a punch at nothing (the wind-up, the punch, a
  beat standing), exactly as a player's punch looks, so whoever is watching for punches looks there.
  Only the player who did it hears of it ("someone across the crowd swung at nothing"); no screen
  marks it, and nobody is hit. The phone's button sits over Blend in with its count; on a computer
  it's E, on a gamepad Y. The practice rivals use both (the first 12 to 70 s in, the second 40 to 80 s
  later) and are fooled by a passer-by's swing as a person would be.
* With reduced motion the camera doesn't move and no confetti falls.

## The theatre's drill, the glance, and the little effects

Steve, 2026-11-13: the 3D animation and the interaction, compared with the Steam original once more.
What it does that this game didn't, and what this one does now:

* **The drill** (一起出拳, `crowdMoment` and `resolvePunch` in `src/engine`), after the original's
  gym, where the instructor counts and every robot punches. At the courtyard theatre the drill and
  the gong take turns (the drill first, 12 s in, then every 17 s). The stage counts three beats
  (0.6 s apart) and on the fourth, the call, every passer-by throws a punch, nearly together (each up
  to 0.11 s late). A player's punch that lands from a little before the call to a little after it
  (1.35 to 2.45 s into the drill: pressed 0.16 s earlier) is one of the crowd's: it goes through the
  passers-by (no knockdown, no foul, not even a miss) and still tags a rival in reach. So the drill is
  a chance to hit someone while looking like everyone, and whoever doesn't punch stands out.
* **On screen**: the banner says what's coming (台上喊口令：三、二、一，全场一起出拳！), and the count
  comes up big over the back of the crowd, where the stage is: 三, 二, 一 in a disc, then 出拳！ in the
  gel, each beat popping in (a phone counts on its own clock between the room's frames, so the beats
  land on time). Punch gets a ring while the stage counts and pulses from just before the call until a
  press would land too late. On the call the camera takes a small kick, as for a blow.
* **The glance** (`glance` in the room's view, `cinema.glance`): someone's distraction now does what
  the original's does, it pulls the camera away. Every screen but the distracter's turns part of the
  way towards the passer-by's swing and moves in a little (0.4 s there, a moment's hold, 0.6 s back,
  1.5 s in all), the big screen too. Nothing says whose it was.
* **The little effects** (`ui/effects.ts`, one draw each): every punch leaves a swoosh, a crescent
  ahead of the fist with a bright core and dark edges, so it reads on the theatre's pale stone and
  the night market's asphalt alike, drawn over the bodies for the quarter second it lasts; a
  passer-by's punch leaves the same, so a swoosh gives nobody away. Three stars circle the head of
  anyone stunned (a tagged body, a passer-by knocked down, a puncher who hit one), following the head
  as it falls and gets up. A run (a passer-by's, or a player at full speed) kicks up soft puffs of
  dust behind it.
* **Words go when they should.** A phone's word about its own punch ("missed", "new body, find
  yourself") and the big screen's feast line now leave after their time; before, the next frame
  stopped their timer, so a word stayed until another replaced it.
* **Sound**: the count is three drum beats, each a little higher, then a deep hit with the whole
  crowd's swish, in time with the screen even for a screen that came in late.
* **Practice**: the rivals punch on the call with everyone (at whoever they suspect, if they're in
  reach, the punch going through the passers-by), and grow suspicious of a body that stands through
  the call as of one that punches at the wrong time; a punch during the count still gives a body
  away. Played out on the fake clock, a player who stands through every drill is spotted six times
  in ten rounds, one who punches with the crowd once (`tests/practice.test.ts`).
* With reduced motion: no glance, no kick, no swooshes and no dust (all of them move or fly); the
  count and the cue come up without popping or pulsing, and the stars hold still round the head.

## The night market's firecrackers, and the tag's confetti

Steve, 2026-11-13 (继续, "go on"): the 3D animation and the interaction, after the Steam original once
more. Its arenas throw things at the crowd (bombs that fall among the people and knock down whoever
is near), so a player has to react the way a passer-by would; and a hit player goes out with a burst.
What this game does now:

* **The firecrackers** (鞭炮, `throwCrackers`, `crackerFlight` and `blast` in `src/engine`). At the
  night market they take turns with the fireworks (the firecrackers first, 10 s in, then every 16 s).
  Someone behind the stalls throws five firecrackers into the crowd, one after another (the first
  lands 0.65 s in, the rest 0.23 s apart, each after 0.55 s in the air). Each is aimed at someone, a
  passer-by or a player, where they'll be when it lands, the five at least 14 apart; it fizzes on the
  asphalt for 1.5 s and bangs.
  Everyone on their feet within 6.5 of the bang goes down, thrown away from it and stunned as long as
  a tagged body; the fall stops their punch and their blending in. Where the five land is the round's
  dice, so every screen sees the same five. Knocked down by a firecracker is not a tag (no point to
  anyone).
* **The crowd gets clear.** A passer-by near a fizzing firecracker runs from it a beat after it lands
  (at a run's pace, sliding along a wall rather than into it); one in seven freezes a moment too long,
  so about one passer-by goes down each time. Those a little further off (within 15) stop and stare
  at it; the rest walk on. So a player has
  to get clear too: one who stands at a firecracker is knocked down for all to see, and their phone
  says so ("Knocked over by a firecracker. Everyone saw!"). Only the player knocked down hears of it
  (`onYou` on the room's `blast` event; nobody else's phone, and no screen, says who fell).
* **On screen** (`ui/crackers.ts`): the pill (有人扔鞭炮：快躲开！ Firecrackers! Get clear!); each
  firecracker, a red tube with a gold band, tumbles in on an arc and lands; a ring on the floor the
  size of its bang glows fuller as the fuse burns down, sparks spitting off the fuse; then the bang: a
  flash, a ring of shock going out, sparks, a cloud of smoke, red paper flying up and fluttering down
  to lie on the asphalt a while, and the camera jolts. The flat arena (no WebGL) draws each landed
  firecracker as a ring with a red dot that flashes on its bang.
* **Sound**: for each firecracker a whoosh as it's thrown, a tick as it lands, the fuse's fizz, then
  the bang: a deep thump, a crack and a string of pops. The music ducks under them. A phone plays them
  too (they're the place's, like the horn).
* **Practice**: the rivals grow suspicious of every body a firecracker knocks down, as of one that
  stands through the drill (a passer-by who froze too long looks the same).
* **The tag's confetti** (`cinema.pop`): a tagged player, as they go down, bursts into confetti in
  the room's colours, out and up from the chest, raining round the body as it falls, on every screen.
  It gives nothing away: the scores already say a tag landed, and the player gets up in another body.
* With reduced motion: a firecracker doesn't fly (it is there once it has landed) and its ring holds
  still; no flash, shock, sparks, smoke or jolt; the red paper lies on the floor; no confetti.
* The browser tests now close every phone and screen they open (`tests/e2e/helpers.ts`), so one test
  doesn't slow the next on a busy machine.

## The seawall's bike

Steve, 2026-11-18 (the big upgrade, its fourth part: an event for each place, after the Steam
original's arenas that throw something at the crowd). The seawall has a bike path; now and then a
cyclist cuts through the crowd instead.

* **The bike** (`rideBike`, `bikeX`, `bikeDodge` and `runOver` in `src/engine`). By the seawall it
  takes turns with the ferry horn (the horn first, 9 s in, the bike 14 s later, then one or the
  other every 14 s). Its bell rings as the moment begins, with the bike still out past a side of the
  floor (48 units out); it comes in along one straight line across the whole floor at 34 units a
  second (a player's top speed is 13), reaches the floor about 1.4 s in and is gone out the other
  side about 6 s in. The line and the way it rides are the round's dice (the same on every screen),
  somewhere with 9.5 units of floor either side of it. Everyone on their feet within 3 of its line as
  its front wheel comes through goes down, thrown on the way it was going and off the line, stunned as
  long as a tagged body. Not a tag: no point to anyone (`biked` counts it).
* **The crowd steps aside.** A passer-by within 6.5 of its line steps straight off it at a run once
  it hears the bell (0.1 to 0.6 s), then everyone stands and watches it go by (they turn to it); one in
  four hears it late (1.4 to 2.8 s), so about one passer-by in four bikes goes down. A player has to
  step aside too: one who stands on its line goes down for all to see, and their phone says so
  ("Knocked over by a bike. Everyone saw!"). Only the player knocked down hears of it (`onYou` on the
  room's `bike` event); every screen hears the crash (anyone can be in its way).
* **On screen** (`ui/bike.ts`): the pill (自行车来了：快让开！ A bike's coming! Get out of the way!);
  its line glows on the floor from the bell until it's through: chevrons in the warning colour on a
  dark rim, running the way it rides, from its front wheel to the far side, so a phone sees where not
  to stand. The bike is a city bike in teal with mudguards, a wicker basket and a baguette, its wheels
  and cranks going round at its speed; the rider is one of the crowd's bodies in a helmet the bike's
  colour (so nobody takes them for someone in the crowd), sat on the saddle by hand each frame: the
  legs reach for the pedals and the hands for the grips (two-bone reaches after the body's own clips),
  the back leaning on the bars. It wobbles when it knocks someone down, and the camera jolts (a crash
  shakes 0.58). Its shadow is the people's. The flat arena (no WebGL) draws its line as a striped band
  and the bike as a short bar on it.
* **Sound**: the bell, a thumb's quick trill twice as it sets off and again as it comes onto the
  floor; a crash for each knockdown (a skid, a clank, the bell knocked, a thud).
* **Practice**: the rivals step aside and watch it go by like the passers-by, grow suspicious of
  every body it knocks down, and of anyone still walking once the last passer-by has stepped aside
  (3.3 s in).
* With reduced motion: the chevrons hold still and the bike doesn't wobble; it still rides (it's the
  rules' bike) and the camera doesn't shake.

## The transit hall's lights

The big upgrade's fourth part, its second event (an event for each place; see the bike above).

* **The lights go out** (`BLACKOUT_MS` in `src/engine`). In the transit hall they take turns with the
  busker (the busker 8.8 s in, the lights 18 s later, then one or the other every 18 s), always in one
  of the walkways' quiet spells, like the busker: for 3.1 s the hall's lights flicker off, stay off,
  and flicker back on. Every passer-by stops where it is a beat after they go (0.1 to 0.6 s, like the
  horn) and nobody dances. Players aren't made to stop: that's the test.
* **Phones in the dark** (`people.ts`, `ui/lights.ts`): anyone standing still in the dark looks at
  their phone (the phone idle, whatever the look's own idle) and its screen lights their face; a player
  standing still lights theirs too, by the same rule. So whoever walks on is a dark shape among lit
  faces. The screens and their glows are two draws for the whole crowd.
* **On screen**: the pill (灯黑了：路人都停下看手机 Lights out: the crowd stops and looks at their
  phones) with a struck-through bulb; the hall's three lights drop to a little of the sky's blue
  (`DARK_KEEPS`), flickering off and back on (`blackoutDark`, on the screen's own clock). The flat
  arena (no WebGL) goes dark. The floor's exit signs stay readable, as real ones do.
* **Sound**: a deep clunk as the power goes, the crowd's murmur in the dark, the lamps' starters
  ticking as they come back on, with a hum. The music ducks under it.
* **Practice**: the rivals stop in the dark with the crowd and grow suspicious of anyone who walks on
  (the same tell as the horn's).
* With reduced motion: the lights fade out and back instead of flickering.

## The transit hall's light switches

The Steam original has switches its players can work; this is ours (Steve's list, 2026-11-25): the
transit hall's lights, on demand.

* **Where**: one on each route sign just off the floor's sides (`LIGHT_SWITCHES` in `src/engine`), a
  grey box with a red lever and a lamp (`ui/switches.ts`: four draws for both; in the flat view, a box
  and its lamp at each side).
* **Pulling**: standing within 8.5 of one (`SWITCH_REACH`: at the floor's edge, by the sign), a
  player sees 关灯 Lights pop in over Distract, with its count: twice a round (`SWITCHES`; F on a
  keyboard, B on a gamepad). The walkways carry you off it like anyone. A pull puts the hall's lights
  out for everyone 0.6 s later (`SWITCH_DELAY_MS`), exactly as when they go by themselves (the same
  rules for the passers-by, the same screens and sounds), and the walkways stop with the power. A
  moment of the hall's own due during it, or within 2 s after, doesn't come (`momentAt`). Nobody can
  pull while any moment is on, or until the lights are back and the switches have reset for 12 s
  (`SWITCH_RESET_MS`).
* **The risk**: every screen sees which switch went: its lever drops and its lamp turns from green to
  red with a flash, lit in the dark, until the reset (`GameView.lights`). Only the puller's phone is
  told it was them (你拉了电闸，灯马上黑 You pulled the switch: lights out) and hears the lever's clack;
  the big screen hears it too. Passers-by go and read the route signs now and then (a browse plan), so
  a body by a switch isn't proof; one walking away from it in the dark is.
* **Why pull it**: you know when the dark comes; the others find out with the crowd, and whoever's
  caught walking stands out.

## The theatre's follow spot

The big upgrade's fourth part, its third event (an event for each place).

* **The spot sweeps** (`sweepSpot`, `spotAt` and `inSpot` in `src/engine`). At the theatre it takes
  turns with the drill and the gong (the drill 12 s in, the gong 17 s later, the spot 17 s after that,
  then round again). From the rigging over the stage a follow spot sweeps the floor for 4.4 s, from
  past one side to past the other on a wave (which way, how high and how it waves are the round's
  dice, the same on every screen); it lights 9 units round its middle.
* **Caught in the light, freeze.** A passer-by the spot lands on stops where it is and turns to the
  stage until it has passed; the rest of the crowd carries on. A player it lands on has to freeze too,
  or they're the one moving in the light. The spot is faster than anyone can walk, so outrunning it
  doesn't work.
* **On screen** (`ui/spot.ts`): the house lights go down (to 38 %) and a beam comes down from the
  rigging to a bright pool on the floor, with a real spotlight in it, so whoever it lands on is lit:
  three draws while it sweeps, none otherwise (the light stays in the scene, dark, so nothing
  recompiles). The pill (聚光灯扫过来了：被照到的人都定住 The spotlight's sweeping: whoever it lands
  on freezes) with a lamp-and-beam icon. The flat arena (no WebGL) draws its pool.
* **Sound**: the big lamp's shutter clacking open, its hum while it sweeps, and the clack shut.
* **Practice**: the rivals freeze when it lands on them and grow suspicious of anyone moving in its
  light (a strong tell, nearly a punch's).
* With reduced motion: it doesn't flare in or out; the house lights fade.

## Longer rounds, and practice's picker

Steve, 2026-11-13, from a practice round (电脑 3 won 3 to 0 before he had landed a punch): let the
player pick the place as soon as they're in, and each place's round felt too short.

* **The round**: 3 minutes and first to 5 tags (`MATCH_MS`, `SCORE_TO_WIN`; it was 75 s and first to
  3). Every line that says so follows the numbers: the rules sheet, the big screen's lobby, the
  practice picker's line, and the online table's rules on changle.ca (`site/src/party/hide/NetHide.tsx`).
* **The clock** reads in minutes and seconds (3:00 down to 0:00) on the phone and the big screen, red
  in the last ten seconds as before.
* **Practice's rivals lie low after a punch** (3 to 6 s, `LIE_LOW_MS`): they walk off like a
  passer-by instead of going straight after the next suspect. Measured on the fake clock: before, the
  rivals punched each other in a chain (every punch made the puncher the next target) and a practice
  round was over in 45 s at the median, whatever the player did; with the longer round alone it was
  62 s; with lying low too, about 2.5 minutes for a player who stands still or stops with the crowd,
  a little over 2 for one who walks about, 2 at the theatre and the night market (more happens there).
  They use both their distractions now, spread over the longer round.
* **Practice opened on the picker** (`PracticePick`, `ui/Lobby.tsx`; since 2026-12-22 it's the free half, beside the levels): the four places as the lobby's
  cards, a line about each (渡轮一鸣笛，全场停下看海 and so on, kept short for the cards; a Chinese
  line breaks between its clauses, never inside one), and a tap starts the round there (the room's
  vote and Start in one; the room waits in its lobby until then). After the round, Play again keeps
  the place and Pick another arena comes back to the picker with the place just played marked. Held
  sideways the four sit in one row, so none is below the fold even on a small phone (667 x 375).
* A room already lets everyone pick: the lobby's vote, and Pick another arena after a round. When a
  round ends with one button under Play again (practice, or a room without a table), that button now
  takes the whole row.
* Cost: a 3-minute round with four players is about 600 requests to the room (it was about 250), so
  the free plan's 100,000 a day now covers about 150 such rounds a day (README, Cost).
* The browser tests now watch for a quick swing in every view a page receives (not by polling), and
  the test room's stall setting starts the other players away from every stall: both used to fail
  now and then on a busy machine.

## A wrong punch (2026-12-24)

Steve: "打错人后的迟钝时间要长一点，不然大家只会去一直乱打". Whoever hit a passer-by used to stand still for 0.62 s, less
than any punch takes to be ready again (0.82), so it cost nothing. Measured with make-believe people in 混战, sixty
rounds each: one who walks up to whoever is nearest and punches, over and over, among people who look first.

| who's playing | the masher comes first: before | standing still for longer, up to 4 s | now |
| --- | --- | --- | --- |
| one masher and three who look | 83% of rounds | 25 to 48% | 3% |
| two mashers and six who look | 96% | 58 to 70% | 40% |

(By luck alone: 25% each time.) A longer wait alone doesn't do it: long enough to stop a masher, it's no fun for
someone who made one mistake. What does is a fist that's no use for a while, and for longer each time in a row.

* **They stand there dizzy** for two seconds (`DIZZY_MS`): the stars, a sway from the feet up like a top running
  down, arms hanging, eyes half shut (`people.ts` `sway`; with reduced motion no sway). They're on their feet, so
  anyone can hit them (`isDown`): the ring lights round them like round anyone. Hit, they go down like anyone, and
  get up in another body.
* **Their fist is sore** for four seconds from the blow, six if it's the second passer-by in twenty seconds, eight
  from the third on (`SORE_MS` and the rest). It goes with them into another body. The seconds count down on the
  punch button where the fist was, over the slice that closes, and the line says it: 打错人了！4 秒不能出拳.
* **A passer-by who hits someone stands dizzy just as long**, so being dizzy gives nobody away. Data on the wire
  says who is dizzy (`z`), never whose fist is sore.
* **With the hot dumpling in hand** there's the dizziness and no sore fist: its fuse is price enough, and they have
  to be rid of it. **In the lobby's warm-up** a short daze, as before: that's for fooling about.
* **With six or more hunting it's four, eight, twelve and sixteen seconds** in a row, remembered for forty
  (`SORE_CROWDED`, 2026-12-30): in a full crowd there's always somebody close by, and the ones who are dizzy get
  hit. One masher among eight comes first in 17% of rounds then (by luck alone 13), two among eight in 28 (25).
* The computers pay it too. The levels were measured again (sixteen tries each, forty for the last): on the whole
  they are as hard as they were (a beginner gets through 70% as before, someone with the idea 79%, a good player
  79%), but the last one, the gauntlet against seven sharp ones, is a last one now: a beginner gets through 55%,
  not 90. One of the days' (nine punches at the theatre) had become too hard, and has twelve.

## Nobody is marked

The game is about not being found, so nothing a screen is sent may tell a player from a
passer-by (`Room.view` in `src/room/room.ts`, tested in `tests/room.test.ts` and
`tests/e2e/tv.spec.ts`):

* Every body is sent the same fields (position, facing, speed, pose) and nothing else: no ids, no
  names, no "player" or "passer-by", no top speed. Only once the round is over does each player's
  body get a name (and the winner's a mark): the next round shuffles the crowd again.
* The crowd's order is shuffled when a round starts (`createMatch`). Every screen draws by that
  order (each place keeps one of the twelve looks and a height), so players are spread among the looks and the
  places in the list like everyone else.
* A phone's own body is marked (`me`) on that phone only; the big screen gets no `me` at all.
* One exception, on one phone, for a moment: whoever just tagged a player is named over the body
  they punched from (`by`), on the tagged player's phone only, for 2.6 s (`TAGGER_SHOWN_MS`: while
  they're down, and a moment after they slip away), and only while that body is still theirs (if
  they're tagged in the meantime, it isn't). The punch gave them away anyway, to anyone watching;
  this makes sure the one it hit knows who it was (Steve, 2026-11-25). The tag's event carries the
  other name too, on the two phones it concerns. The results tell each phone who spotted it and
  whom it spotted (`mine`); the big screen gets neither.
* What gives a player away is what they do: punching, being knocked down, walking on through the
  ferry horn or the busker's dance, running on and on, walking past a fall without a look. That is
  the game.

**A tagged player slips back into the crowd.** When they get up (after 1.15 s), they swap who
they are with a passer-by at least 24 units from whoever tagged them; every body stays where it
is, so no screen sees anyone jump, and the passer-by gets up where the player fell. Without this a
player could keep hitting the same rival as soon as they stood up. On their own phone their 团子 flies
over to the new body.

## A whole match

The Steam original plays several places in a row to a points total; so does this, unless the host
turns it off in the lobby (`settings.match`, on by default; practice is always one place at a time).
With four or more players it's a knockout instead (next section); with two or three, a match of
three places (`MATCH_PLACES`): the lobby's pick first, then two it hasn't been to, in an
order from the room's seed. Each round is a round as ever (first to five, three minutes, its
penalty); the points add up (`RoomState.match.totals`, `PlayerView.total`).

* During a round, the title's second line says which place it is (先到 5 分 · 第 2/3 场).
* After one: "第 2/3 场结束", the table ranked by the points so far with a 总分 column (the crown on
  the round's winner), and the host's 下一场 with the place it goes to under it (or 换个场地, which ends
  the match).
* After the last: the match's winner as the title (你赢了整场！), the crown on them, the match's
  titles instead of the round's (the round's titles worked out over everything done in the match,
  `matchAwards`), and New match.

## The knockout (晋级赛)

Steve, 2026-11-26: rounds felt short; with eight players, five go through, then three, then one
wins. With the whole-match switch on and four or more players at the start, the game is a knockout
(`RoomState.knockout`, `KNOCKOUT_FROM`); the lobby's switch says its road (晋级赛：8 → 5 → 3 → 1).

* **The road** (`knockoutCut`, `knockoutPath`): about three in five of a stage's players go through;
  with three or fewer it's the final and one wins. 8 → 5 → 3 → 1, 7 → 4 → 2 → 1, 6 → 4 → 2 → 1,
  5 → 3 → 1, 4 → 2 → 1. A place per stage: the lobby's pick, then ones it hasn't been to.
* **A stage** is a round that runs its whole three minutes (`createMatch` with `scoreToWin: null`: no
  first to five), points from zero, the rules as ever (tags, the side quest, the penalty). Its order
  (`stageRanking`): the most points, then the least spotted, then whoever got their last point first,
  then a coin flip from the round's seed. Steve picked points over hiding (2026-11-26).
* **Overtime (加时赛)** (Steve, 2026-12-02, instead of the coin): when time's up and the last one
  through and the first one out are a dead tie (the same points, as often spotted, no point between
  them: `deadTie`, most often a final at nothing each), the stage plays on. Every passer-by heads for
  an edge at once (`leavesAt`: all gone within `OVERTIME_CLEAR_MS`, 4 s, walking faster), the place's
  moments and switches are over, and it ends the moment the tie breaks, a tag either way. With nobody
  left to hide among, the next tag comes soon; if a minute passes (`OVERTIME_MS`) the coin decides as
  before. On screen: 加时赛！ in the middle for three seconds (打平了！路人都散了，下一分定冠军 in a final),
  the clock says 加时 in red, breathing (OT in English; still with reduced motion), the title's second
  line says 加时 · 下一分定冠军 (or 打破晋级线上的平局为止), the results label 决赛结束 · 加时, and the
  announcer says "Overtime!" on the big screen and the phones still playing.
* **The floor stays the size it is** (Steve's pick): a full room has fewer passers-by instead
  (`crowdFor`: 18 up to four players, 14 with eight), in every round, knockout or not.
* **On screen while it's on**: the title's second line says 第 1 关 · 前 5 名晋级 (决赛 · 只有一人胜出
  in the final); the standings stand in their live order with a dashed 晋级线 under the last one going
  through (numbers, no pips: no target). With more than five players the rows shrink so eight fit
  above a phone's buttons, and the big screen shows at most four titles.
* **After a stage**: 第 1 关结束, this phone's lot as the title (你晋级了！ / 你被淘汰了; the big screen:
  前 5 名晋级), the table in the stage's order with 晋级 / 淘汰 stamped by each name and the dashed line
  under the last one through, no titles (who's through is the news), and the host's 下一关 / 开始决赛 with
  where it goes and how many go under it (列治文夜市，5 人加 3 个捣蛋鬼). The stage's crown is its best, if they
  scored.
* **Out** means playing on as a trickster (below); one that joined during the knockout is a trickster
  from the next stage too. One who leaves is out; if one is left, they win it.
* **Tricksters (捣蛋鬼)** (Steve, 2026-12-02: "大胆一点"; out players used to watch for six minutes): from
  the second stage, everyone here who isn't in it plays it in a passer-by's body (`createMatch`'s
  `tricksters`, kind `"trickster"`; they take passers-by's places, so the floor is no fuller, leaving at
  least `MIN_CROWD_LEFT` passers-by). They steer like players (a player's pace, Blend in), but their punch
  is a feint: it lands on nobody, and on every screen it looks like any punch at nothing. They score by
  drawing punches: one that lands on a trickster knocks it down as it would a passer-by, the puncher is
  dizzy and sore as for a passer-by, and the trickster gets a point (`fooled`) and gets up in another body far
  away, as a tagged player does. They're never ranked or in a tie, never walk off, and stay through
  overtime (the passers-by go; the tricksters are what's left to fool you). In the final, half the
  crowd can be tricksters.
  On screen: the trickster's phone opens on 你是捣蛋鬼 (what to do, six seconds), its punch button says
  假出拳 in orchid, its pill says 骗到 n, no distractions or light switches; the title's line says
  捣蛋鬼 · 骗他们打你. A drawn punch: 骗到 Steve 了！+1 on the trickster's phone, 那是捣蛋鬼 Ann！ on the
  puncher's (each named on the two phones it concerns, as a tag is), and on the big screen 被骗了！ with
  the trickster's name, never the puncher's, over a sad trombone. The big screen lists the tricksters
  and their points under the standings; the results list what each drew (捣蛋鬼骗到的拳); at the end
  their bodies' names say 捣蛋鬼 Ann. The next stage's line says how many tricksters (· 2 个捣蛋鬼), and a
  phone that just went out reads 下一关你当捣蛋鬼. The knockout's titles crown whoever drew the most:
  捣蛋鬼王 (`trickster`, after the multi-kills); one who came during the knockout and only ever played
  it as a trickster can have this title and no player's (`MatchStats.tricksterOnly`).
* **After the final**: 冠军：Ann (你是冠军！ on hers), the crown and a 冠军 stamp, the knockout's titles
  (worked out over every stage, `matchAwards`), and 再来一场晋级赛.
* **The announcer**: "Final round!" as the final starts (the big screen and the finalists' phones);
  as a stage's results come up, each phone hears its own lot ("Qualified!", "Eliminated!",
  "Champion!") and after the final the big screen says "Champion!".

## More to play: three other ways, and the gauntlet (2026-12-22)

Steve, 2026-12-22: he likes how it handles, but the games are too short, there's too little to get through and
not enough to play; perhaps a knockout challenge, or more ways to play. So a room now picks **what to play**
(`settings.play`, the host's, five cards in the lobby and in practice: `PlayPick` in `ui/ModeCard.tsx`): 混战, which
is everything above, three others, or 淘汰挑战赛, which goes through all of them. The rules are `engine/modes.ts`;
a round of one opens on a card (`ModeCard`, `CARD_MS`, 4.6 s before the count): its little film, its name, what it
is in two sentences, how it's won. A computer takes any empty place (`room/computers.ts`: three levels, named after
the flavours), so all of it can be played alone, with a friend, or by eight (more than eight: the next section).

* **烫手团子 Hot Dumpling.** A burning 团子 lands on someone; its fuse (18 to 26 s) runs for everyone to see, whose
  hands it's in is said by name, and which body that is only on their own phone. They feel where the nearest player
  is: a ring of fire round their feet, its tongue pointing the way (one of eight), all round once somebody is right
  beside them. A punch that lands hands it on and both slip into other bodies; it can't come straight back for 4.5 s,
  and handed on late there's still 6.5 s. They run a little faster than anyone. In the last 3.5 s every screen shows
  the body. 砰！ and a life is gone (three for two players, two up to four, one from five); out, they're a trickster.
  The last one in wins.
* **抢皇冠 Crown Grab.** A crown lands on someone, seen only by them; every second under it counts, and every 6.2 s it
  glints for everyone. A punch takes it, and both slip away. First to 45 s wins.
* **木头人 Statues.** Everyone starts on the left among passers-by and walks to the chequered line. The big dumpling
  has its back to them, a die's five; it calls 一、二、三 with a hop each, now quick, now slow, and swings round. The
  passers-by stop within half a second; a player who moves after 0.65 s is seen (its look goes out to them, 动了！)
  and goes back to the start. Three times across, the first one home wins. A punch sends someone back too, but not
  while it's looking. It stands on the floor's back edge, in front of everything at every place (`GIANT`,
  `STATUES_TOP`): behind the back row the train and the stalls hid it.
* **Standing about** in the first two for 6.5 s makes you sneeze, for all to see.
* **淘汰挑战赛 The Gauntlet** (`room/gauntlet.ts`): eight in it, whoever is missing played by computers; five stages,
  8 → 6 → 4 → 3 → 2 → 1, each another way to play in another place, all four coming up, never one twice running;
  about ten minutes. The road is a row of marks on the card and the results (`Road`). The evening falls over the five
  stages (`clockOf`). The next stage starts by itself 16 s after a stage ends (20 with a big screen up:
  `NEXT_STAGE_TV_MS`), or when the host says. Between two stages the big screen's replay is only what's right round
  the blow and its penalty stands 4.5 s, not 7: with both at full length the next stage began before the results
  ever came up (found 2026-12-30, `tests/replay.test.ts`). Every countdown counts from when the room said it, not
  from when the results came up.
* **复活 A comeback** (`comebacks`): the first time one of the people doesn't make it through, they stay in, in the
  place of the last computer that did. A first evening against computers used to be able to end in its first stage.
  The card says whether yours is still there. Not in the final, and not once only people are left.
* **When the last of the people goes out** the computers don't play on for nobody: 芒果 赢了，人类全军覆没.
* **The penalty**: in a gauntlet, whoever didn't make it through a stage (a comeback costs a sip); in the others the
  last of the people.
* **What a phone may know** stays what it was: no view says which body anyone's in but your own, and the
  dumpling's holder, the crown's wearer and the tricksters are told apart by name only (`tests/modes.test.ts`, and
  the list of every field a view may have in `tests/stress/checks.ts`).
* **On the floor** (`ui/modeFx.ts`): the ring of fire, the burning 团子, the burst, the crown and its glint, the big
  dumpling, the two lines, the bubbles. Without WebGL, plain marks (`ui/ModeFlat.tsx`).

## A whole table: up to fifteen (2026-12-30)

On Christmas night there were fifteen people at Steve's table and a television, and this game wasn't played once: it
took eight, and the table's menu leaves out what not everyone can play. Now everyone at the table is in it, all the
time (`MAX_PLAYERS` 15), without the round itself getting any bigger.

* **Eight hunt at a time** (`FIELD`), everyone else is a trickster in the crowd, and the next round's eight are
  whoever has waited longest (`Room.field`). Measured with make-believe people: with all fifteen hunting at once,
  walking up to whoever is nearest and hitting them wins 93% of rounds, and a round is over in 22 seconds. With eight
  hunting and seven tricking a brawl lasts about 134 s, the hot dumpling 204, the crown 160, and one who hits whoever
  is nearest comes first in 15% of rounds (13 by luck).
* **The floor holds 26 bodies at the most** (`FLOOR_FULL`): eight hunters, seven tricksters and eleven passers-by.
* **Up to twenty since 2026-12-31** (Steve: every game that can take twenty does; `MAX_PLAYERS` 20). Fifteen or fewer play
  exactly as before. Past that nobody hunts more than eight at a time either: the others are more tricksters, and there
  are still eleven passers-by beside them all (`floorFor`: 31 bodies for twenty people). 木头人 takes all twenty and the
  first eight home go on (20 → 8 → 6 → 4 → 2 → 1). Five more 团子: avocado, red bean, sea salt, peach, purple yam.
* **木头人 takes them all** (`fieldFor`): nobody has to be told from anybody there. About 90 s.
* **淘汰挑战赛 starts with it** when they're more than eight: everyone walks across twice, the first eight home go on
  (15 → 8 → 6 → 4 → 2 → 1), then four more stages. 8 to 11 minutes, as before.
* **The way back** (`wildCard`): in a stage four or more go through from, the last place is for the trickster who
  drew the most punches; with none drawn it's whoever's it would have been. So the seven who went out in the first
  two minutes have something to play for: it happens in about half the stages that allow it. The bar's line
  (前 N 名晋级) says one fewer as soon as a trickster has it (`cutNow`), the trickster's phone says 复活名额是你的！, the
  big screen has them in the light, the results put them in the last place over the line (复活, 骗到 2 拳), and whoever
  it would have been is 被顶掉.
* **One way to play by itself**: 混战 with the whole-match switch on is all four places instead of a knockout, so
  everyone hunts about twice; a tag is a point and so is a punch a trickster draws, and everyone stands in the one
  table. Between rounds a phone says 下一场你上场 or 下一场你当捣蛋鬼，再下一场上场; the big screen names the next eight;
  the lobby says 捣蛋鬼 under whoever begins as one.
* **A time across is walked** (木头人): whoever reaches the far line runs on off the floor and in again at the near
  side (`goRound`), and whoever's sent back walks back. They used to swap bodies with a passer-by at the start, and
  with nobody standing there the next time across counted as they stood: 11% of them with eight people, 29% with
  fifteen (`NOT_YET`; now none). The levels that walk are as hard as they were.
* **On screen**: more than eight in the lobby stand five to a row (eight on the big screen, whose warm-up floor
  makes room for the second row); walking across, the top bar is a face each with how far they've got under it, and
  on the big screen the eight who'd go on stand left of the clock, the others right; results of more than eight rows
  scroll on a phone and stand closer on the big screen, all in sight; the poster has three columns.
* **What it costs**: a frame is 5 KB before it's compressed (4 with eight people), twenty a second to each of sixteen
  screens; the room's step and its sixteen frames take about a millisecond.

## Levels: 闯关 (2026-12-22)

The third part of Steve's "关卡太少了": something to get through by yourself. Thirty-two levels on one phone, a
chapter of eight at each place, from one beginner in a park to the whole gauntlet against seven sharp ones.

* **A level** (`room/levels.ts`) is a round of one of the ways to play with a twist to it, and **three goals, a star
  each**. The first is what it takes to get through; the other two are for doing it well, and may come in different
  tries. It's over the moment there's nothing left to win or to lose (`settled`), so a try is half a minute to two
  and a half. Goals are to reach (rivals spotted, the side quest, passes, seconds with the crown), to come out on top
  of (first, or in the first so many), or not to go over (hits taken, passers-by hit, times caught, punches, seconds).
* **What's odd about one**: everyone in the same clothes (全场撞衫: a rival can't be followed by a red coat); the
  station's lights going out every 13 s (老停电); half the crowd, or the floor packed; quick calls; a short fuse; only
  so many punches; nothing to do but hide until time's up; three lives.
* **Who's against you**: four kinds of computer. The first levels' (-1) go after nobody, swing at thin air and walk on
  through every moment. The sharper ones punch more, so they're easier to spot and harder to hide from: it's lives
  and time that make a level hard, not how many to spot.
* **How hard**: measured with three make-believe people who see what a page shows (a beginner, one with the idea, a
  good player), sixteen tries each: a beginner gets through nine in ten of the first five levels and a bit over half of the last chapter's,
  a good player four in five nearly everywhere. Change a level's numbers only with a measurement like it.
* **The map** (`LevelMap`): each chapter is its place from the air with nobody in it (`map-*.webp`, taken in the game
  by `tools/places/maps.mjs`), at its own hour, so the day goes by from the first level to the last. The eight stand on
  its floor along a dotted trail: a round plate in the colour of how it's played, its number, its stars. Not open yet:
  a night plate with a lock, only its rim in that colour. Your 团子 stands on the one you're up to, and hops on when
  you're back from getting through it. Held sideways the chapters stand side by side, each as tall as the screen;
  upright and on a computer one under another (upright: two rows of four, there and back).
* **What it asks** (`LevelSheet`): a tap on a plate opens a sheet: the film of how it's played (a level about the four
  spots or about staying hidden: the crowd walking, and a line about that, `howOf`), the three goals, what's
  odd about it, who's against you, how long. No scroll on a phone held sideways. Start goes straight to the count;
  going on from the results shows the same on the opening card instead (`LevelCardText`).
* **While it's on** (`LevelGoals`): one line under the clock: lives and punches if there are only so many, the main goal
  and how far along it is, three stars as they stand (hollow: still to be had; lit; red: gone). The other two are
  spelled out for the first seconds and whenever one changes, then make room for the crowd.
  In 木头人 the big dumpling's words come from its other side, so that neither covers the other.
* **At the end** (`LevelResult`): the stars stamped on one by one, a note higher each, what each was for, the next level
  under the thumb. Lost: one line on what to try (`hintFor`).
* **Nobody's stuck**: lost three times, the next one opens all the same (`LET_BY`).
* **A round by yourself waits** (`now.ts`, `usePause` in `ui/Room.tsx`): the menu (⏸ in the corner), the rules, the phone
  held upright or the page put away hold the page's own clock, and everything with it. The phone's back button leads
  out of the round to the map, not off the page.
* **While a place is still coming in**, its picture from the air lies over the arena (`arena__cover`) until the place and
  its people have been drawn, or the clock starts.
* **Kept on the phone** (`hc.levels`, `client/levels.ts`), nowhere else. Only practice can play a level: a room on the
  server takes no notice of the message.
* **Hats** (`ui/Hats.tsx`): a whole place got through gives your 团子 the hat that goes with it: 船长帽 the captain's cap
  (the seawall), 列车长帽 the conductor's (the station), 状元帽 the scholar's with its two wings (the theatre), 灯笼帽 the
  lantern (the night market). It's on at once, and goes with you into friends' rooms: in the lobby, along the top of a
  round, over your own head, on names, results, the shared picture and the big screen, so what's won alone shows in
  company. Only for show: no body in the crowd ever wears one, which would give its player away. In the corner of a
  chapter's picture the 团子 sleeps under its hat, how many of the eight are through beside it, and wakes up once it's
  yours; a tap shows all four (in a room: the menu, once there's one to put on). The phone keeps which is on
  (`hc.hat`) and tells the room (`hat`), which takes its word. Drawn in `dango.ts`, up to 13 of its 58 units over the
  square it stands in, so nothing around it moves; a crown goes on in its place.

## 今日一关: a level a day (2026-12-24)

Something to come back for, and something to send: one level a day, the same for everyone, and what counts is how long
it takes. `changle.ca/hide/today`, or the tab in the middle of playing by yourself.

* **The day's level is worked out from the date** (`room/daily.ts`), nobody keeps it anywhere: twenty-eight measured ones go
  round and round, never the same place two days running nor the same way to play three. A day begins at midnight in
  Vancouver (UTC-7 all year: AGENTS.md). Everyone's first go meets the same crowd, everyone's second the next
  (`crowdOf`), so a time says how somebody played, not whom they met.
* **Its first goal is always something to reach**, and ends it: about a minute. The other two watch how (cleanly, fast)
  and never keep a round going. Measured like the levels, fourteen tries each: someone with the idea gets through two in
  three or better, a beginner a third or better, and the quickest star is had one time in seven to seven in ten.
* **The page** (`ui/Today.tsx`): the place, large, with the day's leaf from a calendar stuck on it; how it's played, in its
  little film and a line; the goals; what's odd; who's against you; Start always under the thumb. Held sideways nothing
  is cut off: what doesn't fit beside the picture scrolls. Under it seven days, a disc each: a star for one got through
  (gold with all three), its date for one that wasn't. One that was missed can still be played, but the days running
  (连续 3 天) are the ones got through on their own day. The day the list began, the strip shows the days to come.
* **While it's on** a stopwatch stands where the clock was, to the tenth, red over a level's last ten seconds.
* **At the end** (`TodayResult`): the time, as large as it goes, then what it means: through for today, so much quicker,
  or so much off your best; and against whoever dared you. Got through, the friend comes first; lost, another go does.
* **发给朋友** (`ui/TodaySheet.tsx`): a sheet with the time as a picture and as a link. Both hold the time itself
  (`room/challenge.ts`: the day, the tenths, the stars, the name, and a check, so a link cut short is none), and open a
  friend's page on that day's level with a ribbon: whose time it is to beat. Good for a week. The Worker puts the same
  words where a chat looks for them (`server/today.ts`).
* **The picture** (`dayPoster.ts`, on the board the match poster has too, `posterBoard.ts`): the day's place, its leaf,
  the time as large as it goes, and the code. A challenge's link is long for a code: it's drawn larger, with fewer spare
  squares, and still scans with the picture squeezed to a third (checked with a decoder at 100, 60, 45 and 35%).
* **In WeChat**, whose pages have no share sheet and save no files, the picture is pressed and held and the link copied;
  the page's own address becomes the link too, for the ··· menu.
* **Kept on the phone** (`hc.today`, `client/today.ts`): each day's best, stars and goes, for ninety days.

## The announcer

By the rules of Honor of Kings and League of Legends (Steve, 2026-11-25; every tag since 2026-12-04:
"击中了都要显示哪个玩家有了一杀", "也要显示谁杀了谁"): every tag is called, and every phone and the big
screen show it high over the crowd for 1.9 s on a dark band: whoever made it on the left, their 团子
glad, whoever they got on the right, dizzy, a name under each (你 on your own phone), and between them the
call, big in the player's language and small in the other (a screen reader hears Steve 击杀了 Mia), with a
stab that grows with the moment (`sfx.callout`); the one who made it feels it too. A tag's call (engine `tagCall`) is as big as
the tagger's tags this round, and named two ways:

* the round's first tag: 第一滴血 First Blood (red);
* a clean run, every tag of theirs this round without being spotted between, however far apart:
  二连杀 Double Kill (green), 三连杀 Triple Kill (amber), 四连杀 Quadra Kill (red), 五连杀 Penta Kill (a
  gel-to-red gradient: in a match, five in a row is five points and wins it);
* spotted somewhere along the way, the count still stands (Steve: "杀了两个人被终结后还是可以有大杀特杀"),
  named as Honor of Kings names a streak: three tags in the round 大杀特杀 Killing Spree (amber), four
  杀人如麻 Rampage (red), five 无人能挡 Unstoppable (red), six 横扫千军 Godlike and seven or more 天下无双
  Legendary (the gradient; a knockout's stage runs its whole time, so a clean run past five is named
  from here too);
* a first or second tag that is neither: 一杀 Kill (green, a size down);
* a tag on someone with a run of two or more ends it (`SHUTDOWN_FROM`, the event's `ended`): 终结
  Shut Down (white) is called first, with whose run it was under it (终结了 Mia 的三连杀), then the
  tagger's own call. Their count stands.

Calls queue (`useCallout`): one after another, 1.9 s each, never more than three waiting, so two tags
at once are both heard. (Until 2026-12-04 a double needed its tags within ten seconds of each other,
so a second tag later on was only "打中了", and a tag with no call showed nothing to anyone else.)
Naming who got whom tells nobody anything that lasts: everyone sees the score go up and the body
fall, and the one spotted gets up in another body. The best run of the round is a title of its own
(双杀 to 五杀), ahead of the others.

**Every round, not only the first** (Steve, 2026-12-04: "第二局就没有声音"). A screen acts on the
events numbered past the last it saw (`src/client/fresh.ts`: the calls, the notices, the sounds, the
big screen's replay), and the play screen stays open from one round into the next (a match, or
playing again from the results). A round numbers its events from one, so from the second round on
every screen waited, silent, for a number past the first round's last. A frame now numbers them
through the whole room (`EVENTS_A_ROUND` in `room.ts`), and a list that ever comes numbered lower is
taken as a new round's (`tests/room.test.ts`, and the second round of `tests/e2e/room.spec.ts`).

**The voice** (Steve, 2026-11-26: "like League of Legends", in English on every screen). Each call is
said by an announcer: an original English line spoken by the open Kokoro speech model (Apache 2.0,
voice am_onyx, the deep one Steve picked, pitched down a semitone), compressed, doubled and echoed round a stadium, over a
stinger made with it (a riser, a hit, a sub drop, a brass stab whose chord climbs with the tier, a choir
and a crash at the top), the stinger ducking under the words. `tools/voice/make.py` makes them (the
model is downloaded beside it, never committed); they ship as `art/voice/*.mp3` (seventeen, about 530 KB:
the calls, "Enemy slain!" for a kill since 2026-12-04, Killing Spree, Rampage, Unstoppable, Godlike and
Legendary for the count, and Final Round, Qualified, Eliminated, Champion and Overtime for the
knockout), fetched once the sound is unlocked, which the first touch in the lobby does (`useSoundReady`
in `Room.tsx`: before 2026-12-10 only a touch during a round did, so its opening whistle was often
missed and the first calls came before their lines; `loadVoices`, `say`; a line whose fetch failed is
asked for again with the next call). The big screen says every call, and with one in the room the
phones make no sound at all, they buzz (Steve, 2026-12-26: one room, one loudspeaker; `setElsewhere`);
with none, every phone says every call. A big screen tells the room once its sound is unlocked and on
(`ears`, the view's `speakers`): until then the host's phone says 大屏还没有声音：去点一下大屏. Until the files
have loaded, the synthesised stab plays instead. An iPhone leaves the sound "interrupted" after a call,
the lock screen or a moment in another app: the next touch brings it back (`unlockAudio` resumes
whatever isn't running, not only what is suspended).

## The crowd leaves at the end

As in the Steam original, the crowd thins out at the end of a round, so the last players standing
have fewer bodies to hide among. In a round's last 30 s (`THIN_MS`, rounds of a minute or more):

* About half the passers-by (`LEAVE_SHARE`, a seeded stride over their numbers, so 50 to 61 % every
  round, a different set each time) set off one by one over the first 18 s, at a brisk walk,
  straight out past the nearer side (the transit hall's EXIT signs are on those sides). On the
  floor, a moment or a fuss stops a leaver like anyone, first; one already past the edge keeps
  going. A push never pulls one back to the edge (`edgeX`).
* Once 38 units past a side (`EXIT_PAST`: past the edge of every screen, a 21:9 one included,
  measured with `frameFloor`), a passer-by is gone (`gone`): nobody can hit it, hide in it or bump
  it, and every screen stops drawing it (`AvatarView.o`). Players never leave: walking with the
  leavers is a way to blend in, until the edge stops you.
* Every phone and the big screen say 最后 30 秒：路人开始散场 / Last 30 seconds: the crowd is leaving
  for 5 s (`GameView.thinning`; after a moment's own banner, when one is up), with a door icon and a
  station's three-note chime (`sfx.thinning`).

## The penalty

Every round ends in a penalty moment, as on the rest of changle.ca:

* **Whoever was spotted (tagged) the most takes a sip**; a tie, all of them. **If nobody was
  spotted at all, the whole table drinks** (nobody hunted). `roundPenalty` in `src/engine`.
* It is shown the way the site shows every penalty (`site/src/ui/PenaltyCard.tsx`): the names, the
  word slammed down in Stop Red, how much, a glass that drains, the reason (spotted N times, the
  most), Continue. On the big screen it holds for seven seconds and leaves by itself.
* **The table's own penalty** (set by the host on changle.ca) comes with the game: the host's
  phone sends it when it opens the room. Then the stamp shows that penalty instead of the drink,
  without a glass, and no line or button in the game says drink.
* **The host's switch** in the lobby turns the penalty off for the table (as 到此一游's host
  switches its party forfeits). It is on by default: changle.ca is a party site.

## The match poster (战报)

The one thing a party keeps. The share button on the results draws it on the phone (`src/client/poster.ts`,
`ui/PosterSheet.tsx`): 1080 x 1350, the winner's ring photographed in the arena at that moment
(`takePhoto` in `Arena3D.tsx`, `portrait` in `cinema.ts`: the camera low in front, confetti in the air; on the
flat arena a plain gel instead), who won with their 团子 crowned, everyone's points and titles, the date, and
the foot every changle.ca poster has: the address, a line and a code (`/g/hide-in-the-crowd?from=poster`).
It is a JPEG of about 250 KB, shared from the phone's own share sheet (WeChat, 小红书) or saved; nothing is
uploaded.

## Warming up (热身, 2026-12-22)

Waiting for the last few to scan the code used to be waiting. Now whoever comes in drops into the crowd on the
big screen at once (the Steam original's menu is a place to run round in; Steve's list): their 团子 falls out of
the sky onto a passer-by near the middle, sparks fly, and their name stands over that body with a ring in their
colour at its feet. On their phone, in the lobby's dock, their 团子 is the knob of a small stick and there's a
fist beside it, both in their own colour. They walk about, punch a friend, and the friend goes down dizzy and
flies to another body, as in a round. So by the time the host presses Start everyone has found themselves, knows
the stick (it is the round's own: a stroll all through its middle, a run at its rim) and has been laughed at.
Nobody hides and nothing counts: no clock, no points, no moments, no side quest.

* **The camera** (`ui/Arena3D.tsx`, the prop `stage`; `frameFloorIn` in `camera.ts`): the lobby's title picture
  stands until someone drops in or plays, then the camera flies up in about a second until the whole floor lies
  between the title, the code to scan and the players along the foot, whatever the screen's shape; 14 s after the
  last push or punch (7.5 s after someone came in) it comes back down to the title picture, the films and the goal.
  It can turn round halfway.
* **The place voted for comes up as it's voted** (1.2 s after, so a few taps in a row don't flick through them),
  everyone dropping into it: a vote shows what it's for.
* **The crowd walks in the big screen's own page** (`src/client/playground.ts`, by the engine's `createWarmUp`,
  taking over the demo's crowd where it stood), 20 steps a second. The room only passes the sticks and punches on
  to it and a knock-out back to the two phones it's about (`Room.takeRelays`): nothing is stored and no view goes
  out, so a full lobby at play costs the server a few short messages.
* **The phone** hears of a knock-out as in a round: a buzz, 打中了 小美！ or 被 Steve 打中了 between stick and fist,
  the 团子's face dizzy while they're down; the bonk itself only if no big screen can be heard.
* None of it with reduced motion on the big screen, nor without one: the lobby is then as it was.

## Asking someone in (叫人来)

A host alone in a lobby had a grey Start and a line saying "one more player needed", with the code to read
out across the room. Now the first empty place is a plus, and Start itself says how many are missing; both
open one sheet (`ui/InviteSheet.tsx`): the room's QR code, big, for whoever is in the room; the code; the
phone's share sheet for whoever isn't (`?from=friend`), and copying the link.

## What is counted

The site's own counter (AGENTS.md, "Counting what people do") adds up starts; the game adds two from its own
pages, item `hide`: `again` (a round after a round) and `share` (a poster or an invitation sent), with `one`
(practice) or `net` (`src/client/track.ts`). 今日一关 counts apart, item `hide-today`: `start` (a visit's first go),
`again`, `share`, and what becomes of a time sent on: `open` (its link opened), `fill` (its level got through), `set`
(the time beaten). Only on changle.ca, never from a test browser, and nothing about
anybody.

## Where each part lives

| File | What |
| --- | --- |
| `src/client/tokens.css` | changle.ca's tokens, copied from the site. Don't edit here: copy the site's file over it. |
| `src/client/styles.css` | The game's own colours (the gel, the arena and the crowd) at the top, then the frame: room light, top bar, buttons, panels, switches, sheets, the lobby, a round on a phone (upright and sideways), the result, the penalty stamp, the big screen, the flat arena. |
| `src/client/fonts/` | The site's two fonts, subsets copied from `games/been-there` (SIL OFL 1.1, licences beside them). |
| `src/client/dango.ts`, `ui/Dango.tsx`, `ui/marker.ts`, `ui/Heads.tsx`, `ui/Seats.tsx`, `ui/Hats.tsx` | The 团子: the drawing with its hats (for the page and for a canvas), over your body in the arena, along the top of a round, round the lobby's table; the hats won in 闯关, to put on. |
| `src/client/ui/party.ts`, `ui/Result.tsx`, `src/client/poster.ts`, `src/client/posterBoard.ts`, `ui/PosterSheet.tsx`, `ui/snapshot.ts`, `ui/InviteSheet.tsx`, `ui/Qr.tsx`, `src/client/track.ts` | The winner's ring and its light, the results, the match poster, asking someone in, the QR code, the counter. |
| `src/client/ui/Ready.tsx`, `ui/Order.tsx`, `ui/Coach.tsx`, `ui/Frames.tsx` | A round's opening count, the crowd's orders and how you did, a first round's tips, the rules in three little films. |
| `src/client/ui/chrome.tsx`, `ui/Rules.tsx` | Top bar, bilingual title, icon buttons and line icons, the switch, the sheet; the rules. |
| `src/engine/modes.ts`, `src/room/gauntlet.ts`, `src/room/computers.ts` | The other ways to play, 淘汰挑战赛, and the computers in empty places. |
| `src/room/levels.ts`, `src/client/levels.ts`, `src/client/ui/Levels.tsx`, `src/client/now.ts` | 闯关: the levels and how a goal is judged; what a phone keeps of them, and the goals in words; the map, the sheet, the goals by the clock and the stars; the page's clock, which a round by yourself can hold. |
| `src/room/daily.ts`, `src/room/challenge.ts`, `src/client/today.ts`, `src/client/ui/Today.tsx`, `ui/TodaySheet.tsx`, `src/client/dayPoster.ts`, `src/server/today.ts` | 今日一关: which level a day has and its crowd; a time in a link; what a phone keeps; the page, the stopwatch and the results; sending it on, and its picture; what a chat shows with the link. |
| `src/client/ui/ModeCard.tsx`, `ui/modes.tsx`, `ui/modeFx.ts`, `ui/ModeFlat.tsx` | Picking what to play, the opening card and the road; the calls, the lines and the sounds; what's on the floor, in 3D and flat. |
| `src/client/ui/Lobby.tsx`, `Play.tsx`, `Controls.tsx`, `Result.tsx`, `Penalty.tsx`, `Menu.tsx` | The phone's screens. |
| `src/client/ui/Tv.tsx` | The big screen. |
| `src/client/playground.ts`, `ui/WarmPad.tsx` | The lobby's warm-up: the crowd on the big screen's page, and the stick and the fist on the phone. |
| `src/client/ui/Arena.tsx`, `Arena3D.tsx`, `floorArt.ts`, `ArenaFallback.tsx` | The arena: loaded when needed, the 3D scene (its floor and what lies on it, the rules' marks, the light of the hour), and the flat arena without WebGL. |
| `src/client/daylight.ts`, `ui/night.ts`, `ui/place.ts`, `ui/sky.ts`, `src/client/placeFiles.ts` | The light at each hour of a round, the lamps and what they light, a place's set (its materials, the boats, the wheel, the train), the sky, and fetching the places ahead. |
| `src/client/ui/market.ts`, `src/client/fireworks.ts`, `src/client/ui/crackers.ts`, `src/client/ui/cinema.ts`, `src/client/ui/effects.ts`, `src/client/ui/shake.ts` | The night market's lights, pools and fireworks (with the fireworks' timing, shared with the sound); its firecrackers (the throw, the ring, the fuse, the bang, the red paper); the camera's opening sweep, the glance at a distraction, the winner's shot, the confetti for the winner and for a tag; the punches' swooshes, the blows' bursts, the dizzy stars, the dust and the bangs' smoke; the camera's shake. |
| `src/client/people.ts`, `camera.ts`, `renderQuality.ts` | The people (their looks, their clips and how they blend), the camera's framing (`frameFloor`, and `frameFloorIn` for a part of the screen), the frame-rate budget. |
| `tools/people/` | The scripts that sculpt the people and their clothes, draw the prints and pack the clips (`build_people.py`, `sculpt.py`, `prints.py`, `pack.mjs`). |
| `tools/places/` | The four places: a kit of toy shapes (`kit.py`, `things.py`), each place (`seawall.py`, `transit.py`, `courtyard.py`, `market.py`), the light worked out beforehand (`bake.c`, `place.py`), packing (`pack.mjs`), the lobby's pictures (`pictures.mjs`). |
| `tools/studio/` | The studio the how-to-play films are drawn in, by the game's own people: hiding, walking, punching, and one for each of the other ways to play. |
| `tools/blender/`, `tools/moves/` | The scripts that trimmed Quaternius's clips, and the one that built the sets the game used until 2026-12-21 (kept, with its files, in `tools/blender/source/`). |
| `tools/voice/make.py` | The announcer's calls: Kokoro speech, made big, over a stinger, to `art/voice/*.mp3` (model files downloaded beside it, never committed). |
| `src/client/fingers.ts` | The thumbs on the glass: a stick's finger, a button pressed as it's touched, a second finger's tap. |
| `src/client/oops.ts`, `src/client/parts.ts`, `scripts/where.mjs` | What goes wrong on somebody's page, told to changle.ca's back office (数据 · 出错); a split-off part of the page that didn't come; reading a stack back to the source. |
| `src/client/turned.ts`, `ui/Sideways.tsx`, `scripts/turn-css.mjs` | The round's picture on its side in an upright page. |
| `src/client/ui/HomeScreen.tsx`, `device.ts` | The iPhone's full-screen guide and its line in a round, and what kind of phone this is. |
| `src/client/i18n.ts` | Every word, in Chinese and English (`tests/strings.test.ts` checks both exist, no em dashes, no curly quotes). |

## The art: where it comes from

| File | Size | What | Where it comes from | Licence |
| --- | --- | --- | --- | --- |
| `thumb-*.webp` | 25 to 40 KB each | The lobby's pictures of the four places, 520 x 390 | Pictures of the game itself, taken by `tools/places/pictures.mjs` (until 2026-12-21 three of them were AI-made) | ours |
| `day-*.webp` | 49 to 72 KB each | 今日一关's page: the same four, large, 1080 x 810 (only the day's is loaded) | Pictures of the game itself, taken by `tools/places/pictures.mjs … day`, which holds the drawing at its clearest (`?look=`) | ours |
| `how-*.webp` | 7, 49 and 40 KB | How to play: three little films, 440 x 264, eight drawings side by side (the first is one) | The game's own people, drawn by `tools/studio/` (`node tools/studio/frames.mjs http://127.0.0.1:8790`) | ours |
| `map-*.webp` | 28 to 44 KB each | 闯关's map: the four places from the air with nobody in them, 1280 x 560; also over the arena until a place is in | Pictures of the game itself, taken by `tools/places/maps.mjs` | ours |
| `share.jpg` | 107 KB | What a room's link looks like in a chat, 1200 x 630 (and `site/public/og/hide-in-the-crowd.png`, the game's page's) | A picture of the game itself: `tools/places/pictures.mjs`, `share` | ours |
| `crowd-toys.glb` | 237 KB | The crowd: a 31-bone skeleton at a toy's proportions and the wardrobe (heads, hair, hats, clothes, shoes, bags, things to hold), meshopt-packed | Sculpted from scratch in code by `tools/people/build_people.py` (Python: numpy, scikit-image, fast-simplification); the skeleton's joints are Quaternius's mannequin's, shortened | ours; the skeleton CC0 1.0 |
| `crowd-clips.bin` | 84 KB | The sixteen clips everyone moves with (three ways of standing, two walks, a jog, a punch, a fall, a get-up, a recoil, a dance, a nod, a shake of the head, eating, leaning on a rail, a lantern held out), each bone's turns as 16-bit numbers, 15 a second | Quaternius's Universal Animation Library 1 and 2, trimmed by `tools/blender/build_crowd_people.py` and `tools/moves/build_crowd_moves.py` (their files, with the mannequins the game used until 2026-12-21, are in `tools/people/source/`), brought to the toys' proportions by `build_people.py` | CC0 1.0 (public domain) |
| `crowd-prints.webp` | 20 KB | What's printed on the clothes: sixteen tiles, front and back | Drawn in code by `tools/people/prints.py` | ours |
| `seawall.glb.gz` | 280 KB | The seawall: what the section on the places says, its lamps and their glow | Made from scratch in code by `tools/places/` (Python: numpy, scikit-image, and a C program for the light), no outside models or pictures. The letters on the signs are cut from Noto Sans CJK Black and Unbounded | ours; the letters SIL Open Font License 1.1 |
| `transit.glb.gz` | 151 KB | The transit hall | The same | the same |
| `courtyard.glb.gz` | 222 KB | The courtyard theatre | The same | the same |
| `market.glb.gz` | 242 KB | The night market | The same | the same |
| `*-floor.webp` | 5 to 8 KB each | Each place's floor: the light its lamps throw there, and the soft dark round what stands on it | Worked out by `tools/places/bake.c` | ours |
| `voice/*.mp3` | 26 to 36 KB each, 530 KB in all | The announcer's seventeen English calls, each with its stinger | **AI-made**: spoken by the open Kokoro speech model (kokoro-v1.0, voice am_onyx), then pitched, echoed and given stingers synthesised by `tools/voice/make.py`; no recordings from any game | Kokoro is Apache 2.0; the calls are ours |
| `fonts/unbounded.woff2`, `fonts/figtree.woff2` | 30 KB, 23 KB | Unbounded and Figtree, Latin subsets | Google Fonts, via `games/been-there` | SIL Open Font License 1.1 |

The floors and what lies on them, the walkways, the spotlight, the sky and the sea are drawn by the game's own code. But for
the announcer, there are no sound files: every sound is made in the page (`src/client/sound.ts`). The code libraries (Preact, three.js, qrcode-generator, all MIT) are
listed with their licences in `dist/client/hide/licences.txt`, which the build writes and the
credits page links to.

`tests/arenaAssets.test.ts` holds every file to a budget and checks that each one is credited here and on
the credits page.

**The places** are rebuilt from the game's folder (half a minute; what it needs is at the top of the file):
`python3 tools/places/build_places.py [seawall transit courtyard market] [--quick]`. Then take the lobby's
pictures again: `node tools/places/pictures.mjs http://127.0.0.1:8790`.

**The people** are rebuilt the same way from Quaternius's two packs (free, CC0; where to get them and
the command are at the top of `tools/blender/build_crowd_people.py`). The script picks and trims the
clips, thins the bodies, paints the parts, makes the gear, and writes both files small: turns as
16-bit numbers, normals as 8-bit (`KHR_mesh_quantization`, which three.js reads). After a rebuild,
`npm test` checks the clips, the walk's feet, the punch, the fall and the recoil.

**The extra moves** are rebuilt with any Python 3 from the game's folder:
`UAL2_GLB=".../Unreal-Godot/UAL2_Standard.glb" python3 tools/moves/build_crowd_moves.py` (its
`MOVES` table says which clips, under what names).

**Adding art.** Record where it comes from and its licence (here and in `ui/Credits.tsx`), say
plainly when it is AI-made and by what, leave out anything with someone else's character, logo or
trademark, and keep it within the budgets. Look at it in the real crowd on a phone held sideways.

## Speed on a phone

* **The first download is small.** `app.js` (28 KB gzipped) and a shared chunk (19 KB) draw the
  lobby; three.js and the 3D arena (`Arena3D-*.js`, 182 KB gzipped) are a file of their own, fetched
  while the lobby is up with the people's two files (297 KB, 128 KB gzipped), so a round starts at
  once. The stylesheet is 14 KB gzipped.
* **A round needs about 0.6 MB of art**: the people (once) and one place (150 to 280 KB, fetched while
  everyone's still in the lobby); the floor is drawn on the phone. The lobby's four pictures are 134 KB.
* **A phone keeps what it has.** The art, the fonts and the split-off scripts are kept for a year
  (`dist/client/_headers`): each address carries a mark of what's in the file (`art()` in `base.ts`, written by
  `scripts/build.mjs`), so a release sends again only what it changed. Until 2026-12-21 every file was asked
  after again on every visit. `app.html`, `app.js` and `app.css` are still asked after each time.
* **Every place has a canvas of its own, and leaves nothing behind** (2026-12-22): the people are kept from round to
  round, and until then each change of place left their shapes and pictures on the graphics chip, about 150 buffers
  and six textures a round, until the page was closed: a gauntlet's five places on an old iPhone is where that ends
  in a reload. Now the old canvas gives the chip back everything at once (`forceContextLoss`). The canvas itself
  still stayed, and the page around it (found 2026-12-24): three.js has a renderer listen to everything it has
  drawn, so whatever's kept for the next round keeps every renderer there has been. So whoever keeps something
  lets go of it when a round's picture is over (`ui/letGo.ts`, `PeopleKit.letGo`): disposed of, it's still good,
  and is sent again to the next canvas. `tests/e2e/memory.spec.ts` asks Chromium what's still alive after two
  places: anything new that's shared between rounds and forgotten there shows up as a canvas left. And when the browser
  takes the chip away (short of memory, a computer waking up), the flat arena takes over and a fresh canvas is
  tried 1.2 s later, up to four times a minute; it used to stay flat for the rest of the round.
* **The frame-rate budget** (`renderQuality.ts`) measures every second and lowers the pixel density
  (2.25, 1.6, 1.15) when frames run slow, and with it the key light's shadow map; at the lowest the
  shadows are redrawn every other frame and the big screen's glow goes. Each quality also has a pixel
  budget (2.2, 1.5 and 1 million pixels): a bigger picture is drawn at a lower density and scaled up,
  the words over it staying sharp. Measured on Steve's computer (2026-12-12, built-in laptop
  graphics, the big screen's page): about 6 ms a frame and 6 ms more for every million pixels, so a
  density cap alone never helped a big screen (its density is 1): a 4K television ran at about 17
  frames a second, an ultrawide monitor at 30, at the lowest quality. A step up taken straight back
  within six seconds doubles the wait before the next try (5 up to 80 s), so a screen on the edge
  settles instead of going up and down with a hitch each time. A step down that gained nothing is
  taken back: an iPhone in Low Power Mode, or a laptop saving its battery, gives a page 30 frames a
  second whatever it draws, and until 2026-12-22 that looked like a slow chip and got the softest
  picture for good (measured on Steve's computer: 4.6 ms of drawing in every 33). It's drawn at the
  middle quality now. The big screen asks for the
  computer's stronger graphics chip where it has one (`high-performance`). Each person is one skinned body
  (about 2,600 faces, 23 bones, skinned on the graphics chip) with their hair, bag and eyes in it: one
  draw each, so a whole round is about 36 to 62 draws (it was 101 to 115; the night market, with its
  lights and stalls, is the most). `?fps=1` on a room's address shows
  the meter on a real phone: frames a second, frame times, the quality, the draws, and how long the
  page itself takes a frame (moving everyone and handing the picture over; the rest is the graphics
  chip's).
* **Every shader is built while the round opens** (`warmUp` in `Arena3D.tsx`): the whole scene,
  hidden things included (the bike, the follow spot, the phones, the firecrackers, the confetti), and
  again when the people arrive; their textures go up too. The place's set, if it comes later, is shown once
  its own shaders are ready (`compileAsync`, at most 3 s). three.js otherwise builds a material's
  shader the first time it draws it, and on Windows and phones that froze the picture for up to half a
  second just as a moment began. Anything made at first use that changes a shader (an instanced
  mesh's colours) is made at the start for the same reason.
* **Without WebGL** (an old phone, a lost GPU context) the flat arena draws the same crowd from
  above with plain elements. `?flat=1` asks for it on purpose (the browser tests use it).
* **The server sends each phone a small frame 20 times a second** (positions rounded to hundredths):
  about 2 KB a frame, compressed on the way (the WebSocket's permessage-deflate). A punch gets a
  step and a frame of its own as it begins and as it lands (`nextPunch`, `off` on the frame):
  waiting for the next step cost it up to 50 ms, twice. In a round nothing else is said between two
  steps: every frame is the whole picture, and one sent in between shows everyone where the last
  step left them (the room's own watchdog did that every five seconds).
* **A punch lands on the phone that threw it 160 ms after the press, near or far** (Steve,
  2026-12-22: 「多人联机玩起来还是会有延迟」; before, 200 to 250 ms at home and over 300 on mobile data). Each
  phone knows how late it sees the room (`line.ts`: its round trip, and how late frames usually are
  on top) and says so now and then (`line`); the room gives its punches that much of their wind-up
  back, all but the last 40 ms (`WINDUP_LEAST_MS`: a line of 120 ms is made up for whole), and
  throws them from where that phone draws its own body, a trip ahead (`asItsPhoneHasIt`), so a quick
  turn and a punch hit as surely from far away. 木头人's stare waits as much longer. **None of it gives
  anyone away**: a passer-by's punch, a computer's and a distraction's begin anywhere between two
  steps too, and wind up as long as one of the phones here (`asFromAPhone`); in the theatre's drill,
  where the whole crowd punches at once, a player's waits for the beat with it. (A test plays ten
  rounds and checks that on the big screen no kind of punch can be told from another by when it
  begins or how long it winds up.)
* **On the phone, nothing of your own waits** (`moves.ts`): a press winds the fist up, sounds,
  starts the button's ring and puts on your 团子's fierce face in the next picture; the fist flies out
  and comes back by the phone's own clock; blending in shows at once. The room's word goes where it
  knows better (knocked down first, a punch turned down), and a wind-up a line brought late isn't
  played twice. A press up to 220 ms before the punch is ready again is kept and thrown the moment
  it is. The stick goes out at once as it's pushed, let go of or turned sharply (`stick.ts`), the
  rest of a thumb's wandering 20 times a second. Someone else's fist whose blow lands before its
  wind-up is through catches up in a picture or two (`people.ts`).
* **A line that's lost is looked for at once** (`net.ts`). An attempt that isn't through in 5 s is begun again: nobody
  says when one has come to nothing, and a phone at the edge of its Wi-Fi sat at 正在重新连接 for good (2026-12-24). The
  next ones in a row have 8 s and 12: a network so slow that 5 s aren't enough still gets in. A phone that wakes, or says
  its network is back, asks its line for anything at all and gives it 2.5 s; an open line that brings nothing for 6.5 s
  is dead too.
* **A ninth phone waits at the door** (a table seats fifteen, this game eight). It says so, asks the room every five
  seconds, and goes in by itself when somebody has left (`useRoomSession`); when the host takes everyone back to the
  table, it goes along. The room says it's full by the same rule it lets people in by (`leftBehind`).
* **A slow line says so** (over 180 ms for two seconds, or every tenth frame that late): 网络有点慢 under
  the clock with its milliseconds, and in the menu, always, how the line is and what to try. One that's only slow now
  and then is 网络不稳，时快时慢, without a number: most of it comes quickly, and the number said so (until 2026-12-24
  an iPhone could read "slow, 10 ms"). A phone
  that draws fewer than 30 pictures a second isn't blamed on its line (its pongs wait their turn
  behind the pictures too); in a round the menu also says how it keeps up with them (画面: 每秒 58 张).
* **A new room is the nearest of a dozen** (`src/server/nearest.ts`). A Durable Object stays for
  good where its code was first asked for, and where that is can only be hinted at: from Vancouver,
  ten codes asked for "in western North America" were 10 to 83 ms away, ten asked for from there 28
  to 43. So the Worker, right beside whoever opens the room, offers itself a dozen codes (every
  third beside the opener, the rest somewhere in the west), asks each twice (the second answer is
  its distance) and takes the nearest free one: at once if it's within 12 ms, else once the others
  have had 220 ms more (a nearer one may only have been slower to be made).
* **Between frames, nothing waits for the network** (Steve, 2026-12-04: lag and stutter with several
  phones; `src/client/predict.ts`). Frames come unevenly over the air, so each is placed by when the
  room made it (`clock.ts`: the room's clock less the quickest frame's trip of the last two seconds;
  when that quickest frame drops out, the reading slips 10 ms a second, never in one go; read apart for
  this phone's own body, `RoomClock`, since on a busy host the beat's timer comes a steady while after
  its time, and by then the room has heard more of the stick than the step's date says), not when
  it came, and every body moves on from it at the speed it had (`coast`, at most 200 ms): a late
  frame no longer stops the crowd and then jumps it. A phone's own body is drawn a round trip
  further on (`ahead`): the room's own 50 ms steps replayed on the room's beat (a punch's own frame
  says how far into a step it was made), each by the stick this phone had sent by the step's end (a
  stick the room stopped hearing for 250 ms let go, as the room lets it go), and only the step under
  way by the stick as it is; at most 350 ms on from the frame, then the body waits for the next. It
  starts, stops and turns with the thumb, not a round trip later, and lands where the room will have
  it (in the tests, within 0.06 of the floor's 100 units, where it was within 0.12). It feels the
  crowd as it goes, as in the room (2026-12-22: `lean`, `bump`): left out, it walked on into whoever
  was in its way and every frame put it back, twenty small tugs a second, the longer the line the
  bigger. (Worked out over six rounds of walking through people: a third of what it was off, and
  half of what it was put back.) The picture carries every body on at its speed between frames
  (never past where it's drawn: a body that stops at a wall isn't carried on into it) and eases only
  what the next frame corrects, so a body walking steadily is drawn where it is, not an easing's
  length behind; after a long gap (back from the background) everyone is put straight where they
  are. A passer-by walking off at a round's end goes on past the floor's side, out of the picture
  (it was held at the edge, walking on the spot). The line (`net.ts`): one ping at a time every 2 s
  (answered by the room without waking it, `setWebSocketAutoResponse`), the round trip the quickest
  of the last six and measured afresh on every new line; an open line that brings nothing for 6.5 s
  while the page is shown is given up and opened again (timed on the page's own clock, so a device
  clock put forward drops nothing); the room's no (4004) is final. The stick counts as sent only
  when it went out, and goes out again when the line is back; any tilt of it is resent every 150 ms;
  the controls go with it let go, and come up under a thumb that's still there. `?fps=1` shows the round trip and how late the latest
  frames came (往返, 晚到). A second opinion on all this came from GPT, twice (2026-12-12, before and on
  the change; the brief has what was taken and what wasn't).

## What a design change has to keep

1. **Nothing marks a player** on the big screen or in any phone's data (above).
2. **A round is played sideways** (844 x 390, 667 x 375 with eight players, 568 x 320 with a whole table): nothing scrolls
   sideways, every button is at least 44 px, the penalty stamp fits; held upright, the picture lies on
   its side in the page and is the same one; the lobby and the results read either way up; nothing lies under an
   iPhone's island, with Safari's bars open too (`tests/e2e/phone.spec.ts`, `turned.spec.ts`, `island.spec.ts`).
3. **Thumbs never zoom.** In a round the arena and the controls are `touch-action: none` and a touch
   on the controls is kept from the browser; a button waiting for its move stays a live target
   (`aria-disabled`, not `disabled`), so a quick second tap lands on it instead of falling through as a
   double tap; Safari's pinch is off during a round.
4. **The floor fills the screen** and stays under the place's set, and what lies on it reaches every
   edge in front of the set; the rules' marks are drawn whatever set is up (above).
5. **Nothing leaves the big screen** at 1920 x 1080 and 1280 x 720 (`tests/e2e/tv.spec.ts`).
6. **Night colours only**, from the tokens; the gel carries night-coloured text.
7. **Both languages**, switchable in the menu at any time; no em dashes or curly quotes.
8. **Reduced motion**: the phone's setting or the menu's switch stops the stamp's slam and shake,
   the camera's shake, kicks, sweeps and glances, the blows' flash, squash, stretch and burst, the
   walk's bounce, the swooshes and the dust, the
   firecrackers' flight, flash, smoke and jolt, and the confetti, holds the dizzy stars, the turning phone and the guide's little iPhone still, and brings the
   drill's count up without a pop, and the 团子 is simply over the new body; the crowd still moves (that is the game).
9. **The penalty follows the table**: the table's own penalty replaces every drink word.
10. **The art stays credited and within budget** (`tests/arenaAssets.test.ts`).

Then run `npm run typecheck`, `npm test` and `npm run test:e2e`. GitHub runs them on every push,
in Chromium and WebKit.
