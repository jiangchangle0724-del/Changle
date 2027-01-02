# party-server · changle.ca/party

The room server and pages of 一起跳 · Dance Along. It wires the shared base in `games/party-base`
(types, clock sync, calibration, scoring, the room state machine: pure functions, read its
`CONTRACTS.md`) and the move library in `games/dance` (35 real steps, 6 dances, and `session-flow.ts`,
which lays a dance out beat by beat) to a Cloudflare Worker, one Durable Object per room, and its
pages: the TV's 3D stage, the phones, one phone by itself, the moves to practise. The plan is `docs/dance-along.md`; the brief (what's done, what's next) is
`docs/briefs/dance.md`. (打碟 · DJ Booth was planned on this base too; it was built in the site
instead, `site/src/party/dj/`.)

## What's here

- **Rooms**: `src/server/worker.ts` (the Worker and the `PartyRoom` Durable Object) around
  `src/server/session.ts` (the session: pure, tested). Every page message from the host becomes a
  party-base `RoomEvent`, stamped in speaker time, through `reduce()`; the new state is stored and
  sent to every page. A page that drops gets a grace period (speaker 8 s, phone 45 s) before it
  counts as gone. The host gone for good ends the room for everyone, the TV too (Steve, 12-04: not
  handed to the next phone): their page says goodbye as it goes (`{t:"bye"}` on `pagehide`: closed,
  or another page) and the room ends `HOST_BYE_MS` (8 s) later unless the page is back (a reload);
  a dropped connection without a goodbye, after the 45 s. What the pages and the room say:
  `src/shared/protocol.ts`.
- **The room's one clock** is the speaker page's (`pageClock()` in `src/client/common.ts`: its
  `performance.timeOrigin` plus `performance.now()`, so a reload of the page doesn't move it). The speaker pings the room
  every second, works out its offset to the room's clock (party-base's `estimateClockOffset`) and
  reports it; the room answers every phone's ping with `{ speakerAt }`. Phones send 8 pings on
  joining, 3 more every 15 s, and count their clock as set after 6.
- **A dance** (`src/shared/catalog.ts`, `src/shared/show.ts`): the host picks one of the 6 dances
  and "learn it first" or "just dance". The room puts the warm-up's first beat 3 s ahead
  (`RoutineInfo.leadStartAt`); every page lays the dance out from the same data (session-flow's
  warm-up and cool-down, the lesson of `src/shared/lesson.ts`, a 4-beat count-in, the dance), so they
  agree on every beat with nothing else sent. When the lead runs out the
  room moves into the dance by itself (`LEARNING_DONE`, a Durable Object alarm), putting the dance's
  beat 0 (`RoomState.routineStartAt`) exactly where the lead already had it. The host can skip
  ahead to the dance, go back to the start of the 8-count being heard (这一段再来), see the results
  once the dance has been heard (看结果, skipping the cool-down), or stop. While the warm-up or the
  dance plays, each of those buttons acts only once held for 0.7 s (it fills in as it's held), and
  the end of the room isn't there: the host dances with the phone in hand, and a palm brushing the
  screen mustn't pause or stop the song for everyone (`Hold` in `src/client/phone/bits.tsx`). Paused, plain taps.
- **A lesson takes every move apart** (Steve, 12-22: people who have never danced should learn it),
  the way a beginners' class does (`src/shared/lesson.ts`): 先看 watch it once; 只练脚 just the feet, hands
  on hips, at 60% of the dance's speed; 只练手 just the hands, standing; 手脚合起来 all of it
  slowly; 原速 all of it as fast as the dance; and after every second move the two run together. Each
  part is eight counts after four to get ready, counted 5, 6, 7, 8. Only moves with something to take
  apart get the feet and the hands by themselves (`twoHalves`: a real step under arms that do something
  else, 61 of them, with the words for each half in `src/shared/halves.ts`), and feet learned once aren't
  drilled again; one that's over in a count or
  two is watched and danced (`quick`). A song teaches its most danced moves, as many as fit in about
  three and a half minutes, a practice dance all of its own. What the TV shows (`LessonView` in
  `tv/hud.tsx`): what to do now at the top, the steps for this half at the left with the count lit up (and
  the usual mistake while they put it together), the move's four pictures and the parts it goes
  through at the right, and along the bottom the eight words as a teacher calls them, each number in its
  foot's colour. The camera goes down to the teacher's feet or in on the hands (`Moment.focus`, as
  close as that move allows: `reachOf`, `handsOf`), everyone else stands aside, and the steps lie on
  the floor as numbered footprints (`stage/prints.ts`: yellow the right foot, white the left; a whole
  print takes the weight, a ball or a heel only touches, an outline is in the air; the next one is bright,
  a ring closing in on it as its beat comes). The host has 再来一遍 (this part again; just begun, the one
  before) and 会了，下一个 (the next move; after the last, the dance): `LESSON` in `session.ts` moves the
  lesson's start, so every page follows. One phone by itself with the camera on goes back once by itself
  when less than 45% of the slow part was danced (`onceMore` in `join.ts`).
- **The teacher speaks** (`src/client/speech.ts` what and when, `voice.ts` the files, `synth.ts` the sound):
  the move's name and how it goes while they watch, a word for whoever got the last one, 只练脚！ and
  "seven, eight" to come in on, then a word on every count (右、点、左、点), and over a tune of our own the
  next move's name just before it. Over a song's video only the count-in. Two voices in each language, a
  woman's and a man's, whoever teaches the song (`manTeaches`); the music steps back while they talk; the
  teacher's mouth goes with it (`Moment.mouth`). The host can turn it off (老师开口喊拍, `VOICE`). The words are made
  beforehand and served as files (`assets/voice`: 10 MB in all, a lesson fetches about half a megabyte), by
  Kokoro, a small open speech model, on our own computer: `scripts/voice-lines.ts` lists every line from the
  same text the screen shows, `scripts/voice.py` says them, cuts the short ones apart, has a recogniser
  read every one back, and writes `src/client/voice-times.ts`. New or changed words: run both again (the
  top of `voice.py` says how; `tests/lesson.test.ts` fails when one is missing). A word that isn't there
  in time, or a browser that can't play it, is only quiet: it's all on the screen too.
- **The beats**: each phone judges its player's moves against the beat as the room hears it (the
  speaker's grid plus the TV's delay; `src/shared/taps.ts`, party-base's scoring windows) and sends
  the dance's beats a bar at a time (`beats`); after a dropped connection it sends them all again
  (the room keeps the newest of each beat, so twice does no harm). A move is a peak of the phone's
  motion (the motion sensor, phone in hand) or a beat the camera judged (the camera mode, below):
  there's nothing to tap while a dance plays (Steve, 12-04). (The checks make
  moves with `partyDebug.tap()`. The host's TV-delay measurement still taps along to the TV's clicks.) The room keeps the beats (`src/server/tally.ts`), sends the speaker the floor together
  after each bar (the streak bar; full at 32 beats: fireworks), and at the end works out the
  results: each dancer's participation (party-base's `summarize`), and 最稳 (closest to the beat),
  最嗨 (the longest run on the beat), 最努力 (moved on the most beats). Easy dances show only the
  awards; medium and hard also the scores. The room looks after its dancers there too (the plan's
  safety rule, docs/dance-along.md): every 3 dances it finishes, the results on the TV and the
  phones say to have some water; half an hour after the first dance since the last such word
  (from its start, chats between dances counted), to sit down for a few minutes and have some
  water (`Results.remind`, `finish()` in `src/server/session.ts`). A word, not a lock: the host can
  start the next dance at once.
- **Gold moves** (as in the dance games): the last beat of every 64 of a dance (8 eight-counts, the
  end of a long phrase) and its very last beat, none in the 16 before the last (`isGoldBeat` in
  `src/shared/show.ts`). The TV and the phones say it's coming four beats ahead (「金色动作还有 3
  拍」, then 「就是这一拍，用力！」) and light the count gold; on it the coach lights up all over. A
  player who moves on it (on the beat at medium and hard, near it on easy: `goldOk`/`goldHit` in
  `src/shared/taps.ts`) gets 「金色！」 on the phone for a moment and a buzz (phones that can; not
  iPhones), and their dancer sparks and a gold word. The phones' pulses say when their
  verdict is on a gold move (`g`); once every dancer's has come (or a second after it was heard)
  the TV cheers beside the floor's combo, 「金色动作！N 人跳中」, with fireworks when half or more
  got it. The results count each dancer's (`PlayerResult.gold` of `Results.golds`); none in the
  metronome.
- **Beats to stand still on** (`src/shared/held.ts`, 12-30): the counts a teacher calls 停 and the silent
  ones after them (闪身步's two after it stops dead, the Cha-Cha Slide's after each stomp), and the second
  half of every position in the school exercises. A phone in a still hand used to be marked down for
  them. Now such a beat (`ShowBeat.held`) counts as the beat before it did (`src/shared/taps.ts`; the
  camera sees the pose and judges it as ever), and a gold move that would fall on one goes to the last
  thing done before it (`goldBeats` in `src/shared/show.ts`).
- **A page older than its room** (`src/client/fresh.ts`): every page works a dance out for itself, so a TV
  left open while a new version goes live would teach another lesson than the phones. A new version drops
  every socket; when one comes back the page asks for its own address again, and if `src/shared` has
  changed (the `show` meta, `scripts/build.mjs`) it loads itself anew, between dances only.
- **A reconnect that hangs** (`KNOCK_MS`, `src/client/common.ts`, 12-31): at the edge of the Wi-Fi, or between
  that and mobile data, the browser takes a minute or two to say an attempt came to nothing, and the page sat
  at 正在重连 for as long. Not through in 6 seconds it's given up and begun again (then 9, then 14: a network
  that slow still gets in), as the site's own tables do.
- **The camera mode** (as Just Dance 2026's Camera Controller, which is solo; here every player can
  have their own): 开摄像头 on a phone, which then stands 2 to 3 m away facing its player, and its
  camera watches the whole body. The pose model is MediaPipe's Pose Landmarker (its lite model,
  `assets/camera/pose_landmarker_lite.task`, Apache 2.0, from Google's model store) run on the phone
  by the `@mediapipe/tasks-vision` package's WebAssembly (with SIMD, and without for older phones);
  the build copies both to `/party/camera/`, and the phone page loads `/party/camera.js` with them
  only when its player turns the camera on (about 0.2 MB of script, 11 MB of WebAssembly and 6 MB
  of model the first time; the page itself stays as small). The picture never leaves the phone.
  `src/client/camera/`: `sense.ts` opens the camera, runs the model on each frame (GPU, else CPU),
  keeps to the player it saw first when others walk through, draws the body on the preview (the
  front camera as a mirror) and says whether it sees all of them (头到脚都在 / 往后退一点);
  `body.ts` turns a body into its bones' directions (upper arms, forearms, thighs, shins, feet and
  the back, with the coach's sides: the player's right is the coach's R, everyone's mirror; towards
  the camera counted half), the coach's worked out from its Pose with the rig's own sizes, turns
  and bends (`coach/sizes.ts`), a player's from the model's landmarks; `match.ts` judges each beat:
  where the player's moves from half a beat before it to a quarter after best line up with the
  coach's (poses, and how each part moves: the same way as the coach's, and at least a share as
  much, so standing still or a shaky picture isn't dancing; weighted to the parts the move is
  about, those held away from just standing too), and if
  alike enough (`ALIKE`: 0.55 easy, 0.62 medium, 0.7 hard; guesses to tune with real dancers) the
  beat was danced then, else not. Whoever hasn't done a fifth of the coach's moving over the last four
  beats isn't dancing, however alike they stand (`dancing()`; where the coach holds still, nobody has
  to move): standing still is 0 to 3% in every dance (`tests/camera.test.ts`). It tells the page's judge beat by beat (`BeatJudge.decide` in
  `src/shared/taps.ts`), which settles each beat a little later for it (`lagMs`), and from there all
  is as with the motion sensor: the verdicts, the bars, the TV's floor, the results. The phone shows
  像老师 N% while a dance plays. In WeChat the camera may not open: the page says to open it in
  the browser.
- **On the TV as they really dance** (the camera mode): a camera player's phone sends their joints
  a dozen times a second (`{t:"pose"}`: 15 joints across and up in cm, `camera/body.ts liveJoints`,
  scaled to the coach's size and stood on the floor; the room passes them to the speaker at most
  every `POSE_GAP_MS`, keeps none), and on the TV their own dancer moves by them, eased
  (`stage/live.ts`), instead of by the coach's move. The parts a beat got wrong (`offParts`: those
  the move is about, less than 0.4 alike) go red a moment, on the TV and on the phone's preview, as
  Dance Central shows what to fix.
- **The stage** (`src/client/stage/`, three.js, its own file `/party/stage.js`, loaded behind the
  page): one scene from the lobby to the results, so nothing on the TV ever cuts to an empty page.
  `world.ts` is the room: a ring of neon that beats, the turntable the coach stands on, a floor of
  tiles that mirrors everyone, beams, dust, confetti, New Year lanterns, in the song's colours
  (`src/shared/themes.ts`, as the site's own card). `show.ts` runs it: given a `Moment` (which scene,
  whose song, what the coach does, the beat, the players, how much of each side the words take) it
  puts everyone in their place (`places.ts`: the coach in the middle of what the words leave free,
  the players at both wings, one class on the right in a lesson, a line at the bow) and moves the
  camera. The coach is one of two teachers, 小乐 and 小常, whoever the song suits (`outfits.ts`: which
  suit, its colours, hair, eyes), each suit a file of its own (`assets/coach/<suit>.gz`, 0.5 to 0.65
  MB, made by `art/coach/`; `suit.ts` reads it), fetched when a song wants it and kept while the next
  few play (`wardrobe.ts`); their two heads are files too (0.33 MB each, `head.ts`), fetched once. `teacher.ts` is what they wear
  (cloth, satin, denim, knit, metal, sequins: `attire.ts` the words for it; `weave.ts` the folds, seams, threads and patterns of the
  clothes, worked out from where each pixel is on the body, so the files stay as light), `skin.ts` the skin, light going a little way into it,
  `hair.ts` the hair, strips with strands drawn on them that let through what's between, `makeup.ts` paints the face's picture (brows, lids,
  lips, cheeks, freckles) for each costume and `face.ts` says which shapes a look is made of, `body.ts` the skeleton that takes
  a pose, `fingers.ts` and `hands.ts` the hands, `solve.ts` what keeps hands, arms and legs out of
  each other, the head and the body (below). The glowing hand is the one to follow. The players are
  one lighter model (`dancer.ts`, `bones.ts`, `dress.ts`; `assets/dancer/dancer.gz`, 0.45 MB, from
  `art/` in Blender; `pack.ts` reads it), their arms kept out of their big heads by the same solver.
  `troupe.ts` is the players: each one's 团子 in their colour, moving as hard as their phone does.
  `stickers.ts` photographs the coach's own poses for the card of moves, four moments each (`moments.ts`: where the
  hands have stopped and look least like the picture beside them).
- **Nothing goes through anything** (`solve.ts`): a move says where the wrists and feet should be; every
  frame the arms look for the nearest way to do it with the elbow turned aside, then the hand moved
  out, then the wrist bent along what it touches, against capsules of the trunk, the head (and its
  hat), the legs, a skirt and the other arm; palms that clap meet skin to skin, a hand laid on a hip
  lies on it, crossed feet go one in front of the other. It starts afresh from the pose each time, so
  the same moment always looks the same. `tests/touch.test.ts` dances every move of every song in
  that song's own clothes, an eighth of a beat at a time: nothing more than 2 cm into anything, no
  arm that jumps, and the clap's palms together. A new move that fails it says where: give crossed
  hands different depths, or say which way the fingers point (`hand()`, `clapAt()` in `coach/kit.ts`).
  The players' 团子 go through the same solver (`bones.ts`), but their heads are big and their arms short: an
  arm asked to go over the head goes up beside it (`World.beside`), up to 14 times over instead of 9 (it stops as
  soon as nothing is in the way). Live, an arm whose way round something is suddenly the other way round crosses as
  fast as a hand moves instead of blinking over (`Way`, the teachers' too).
  It starts without holding the page up (`Show.warm`): every shader it will ever want, a firework's and
  the lanterns' too, is started on before the first picture and waited for while the page goes on
  (`World.prime`; `scripts/shaders-check.cjs` checks that none is made later), and the light everything
  shines with comes worked out (`assets/dancer/env.gz`, 52 KB, `scripts/env.cjs`).
  It watches its own speed and leaves things out when a TV is slow (`Show.pace`: the mirror first,
  then the glow, then sharpness); a device without a graphics chip gets the words, the move card's
  drawings and the list of results on a plain neon background (`goFlat` in `screen.ts`). `?gl=any`
  draws it in software at the lightest level (the checks), `?gl=full` with everything (pictures).
  Reduced motion: the dancing stays (it's the lesson), the camera, beams, confetti and flashes don't.
- **And nothing is thrown out of anything** (`coach/detours.ts`, 2027-01-01): between two counts a hand would go
  straight there, and where the other arm, the chin or a hip is in between, the solver threw it aside at the last moment.
  So it goes by on the free side, a few centimetres out of its way, before it gets there. The ways round are worked out, not
  written: `npx tsx scripts/detours.ts [a move's id …]` looks through every move in the clothes of every dance
  it's in and writes them down. Run it for a move you add or change; the tests say when you must.
- **The results**: everyone comes to the front with their stars over their head (more than nine: a
  list down the left), the star of the night in the middle on the turntable, their name on a gold
  plaque. With a camera player it's the highlight (本场高光): while a dance plays the TV keeps each
  camera player's joints and ratings as they come (`coach/clip.ts`: at most `TAKE_FRAMES`, cleared
  as the next dance starts), picks the best eight beats in a row anyone danced (PERFECT 4 down to
  MISS 0, a gold move got one more) and has their dancer do them again in slow motion. Without one,
  the dancer with 最嗨 (or 最努力, 最稳) shows the dance's best moves. With reduced motion, their best
  moment stands still.
- **Stars** (as the dance games): with the results everyone gets 0 to 5 stars from their score
  (`src/shared/stars.ts`: 15, 35, 55, 75 and 90 take a star; 95 and up is 超级巨星 SUPERSTAR). The TV
  lights them a star at a time with a rising pop each (all at once when the results come back on
  screen, or with reduced motion); on easy nobody is ranked and no scores show. While a dance plays
  each dancer's stars so far fill under their name. Each phone shows its own.
- **The whole floor PERFECT together**: when every dancer dancing now (two or more) gets the same
  beat PERFECT (their words within 450 ms), the floor's line says 全场完美！, the lights flash a third of
  a second (brighter, no strobing) and there's a boom; then not again for six seconds. And a
  dancer's run of beats on the beat shows beside their word from five on (完美 ×12).
- **分两队比赛, the team battle** (Steve, 12-12): the host turns it on between dances, in a song's
  sheet or under the players (`TEAMS`), and everyone is dealt into 红队 Red and 蓝队 Blue, as even as
  can be (`src/server/teams.ts`, Codex's card C9: Red has the extra dancer; someone new joins the
  smaller team, someone gone leaves theirs, and between dances a team its last dancer left gets
  the last to come in on the other, not the host). The host can deal them again shuffled
  (`TEAMS_SHUFFLE`, the tally starts again), move someone across (`TEAM_SWAP`, ⇄ on their name) or
  turn it off; not while a dance plays. A team's score is the average of its dancers' (so 2 against
  3 is fair), over those there for at least half the dance, each from when they came into it
  (the room's record, `danceArrive`: someone who came in late isn't marked down for the beats
  before; someone there from the start who only moves later is counted from the start; someone who
  leaves early, even for good, still counts, with the beats they missed: sitting out or leaving
  can't help a team; someone back after their seat had gone dances for the same team); level scores
  go to the team that hit more of its beats, then a draw. The host can't move the only one on a team
  across. (Codex and Gemini reviewed the rules.) The phones show their team by their name;
  the TV dresses each team's dancers in its colour, shows a tug-of-war bar of
  the two scores so far while the dance plays (over the beats every phone dancing has sent: a bar
  on its way doesn't dip it), and with the results who won (红队赢了！), the two scores and the dances
  each has won (红队 2 : 1 蓝队). Not for the metronome. The state carries `teams` and `teamWins`, the
  floor `teams`, the results `teams`.
- **战报卡, the share card** (`src/client/share.ts`, words `src/shared/card.ts`): after a dance, 晒一下我的战绩 (Share
  my result) on the phone makes a picture: the player's 团子 on the song's own stage colours, stars,
  what they won, the team result, and a ticket with a QR code to Dance Along (`?from=qr`). Long-press
  to save it, or share it on phones that can. The link of an ended or missing room leads to Dance
  Along on changle.ca to start another game.
- **A word over every dancer, every beat** (as the dance games): 完美 PERFECT, 超棒 SUPER, 不错 GOOD,
  还行 OK, 错过 MISS, 金色！GOLD! on a gold move got (`ratingOf` in `src/shared/taps.ts`: a hit by how
  near the beat, and with the camera by how like the coach too; the TV's language). A pulse with a
  verdict carries it (`r`) and the parts wrong (`o`). Only for the show: scores and awards go by the
  verdicts.
- **`/party/screen`**, the speaker (`src/client/screen.ts` works everything out; `src/client/tv/hud.tsx`
  and `tv.css` are the words over the stage, in units of a full-HD pixel so every screen has the same
  layout): it opens its room as it loads (a
  reload goes back into its own: the code is in the address) and has nothing to press (Steve,
  12 Nov: the phones pick the songs and start them; the TV speaks the host's phone's language,
  `lang` in the state message). It asks for a tap only to set itself up, in the lobby: a browser
  plays a page's sound only after a tap on it, so the first tap anywhere starts the audio and keeps
  the screen on (Chrome come from a tap on /party's link may need none); on an iPhone, an iPad or in
  Safari, one more on a video it shows for that (YouTube's player wants its own tap, once).
  The lobby: a ticket with the QR code (520 px of a full-HD screen: read from a sofa) and the code;
  the coach shows off the songs one after another in their clothes, two moves each (`tv/demo.ts`,
  `src/shared/signature.ts`), the ones guests asked for first, New Year's in season; music that grows
  as people come in; every new player walks on, waves, and moves when their phone does, so everyone
  sees the phone works before a song starts. What a guest would like to dance is in a bubble over
  their head.
  The TV's delay when the host measures it from their phone (校准电视延迟, in the lobby: 8 clicks
  1.2 s apart, the host's taps in speaker time, `calibrateFromTaps()`; three tries; the host can
  skip). Nothing waits for it: a dance starts as soon as it's picked. A room that hasn't measured it
  learns it as each dance finishes instead: people move to what they hear, so when the moves sat late
  by the same amount beat after beat (at least 32 of them, half within 80 ms of their middle, 40 ms or
  more off), the room hears that much later (`learnedShift` in `src/server/tally.ts`, party-base's
  `DELAY_LEARNED`), and the next dance is flashed and judged by it. `?timing` shows the clock
  readout for the field test.
  暂停 / 继续 (the host, while the lead or the dance plays): `RoutineInfo.pausedAt`; nothing plays
  on the pages while it's set (`anchorsOf` gives none), the song's video holds where it is, and
  nothing ends; 继续 moves everything later by the pause plus 1.5 s (`RESUME_LEAD_MS`), so the
  last moments before it play again first (party-base's `RESUMED` for the dance's beat 0).
  A song starts with its name in lights and the coach coming on in its clothes. While it plays: the
  coach in the middle; at the top right one card, the move's name, four pictures of it over the
  8-count, the count, and in its foot what comes next with its picture and a countdown; the song and
  how far it is along the bottom; the video at the top left. In a lesson, what to do on each count
  under the video (`src/shared/steps.ts`: how to stand, each count, a tip), the count being danced lit
  up, and whose turn it is.
  A phone can be the stage, mirrored to the TV: sideways it's the same picture (the video never under
  200 px high, YouTube's rule); held upright it asks to be turned (an iPhone's page can't turn itself;
  Android's Chrome goes full screen and sideways with the setup's tap). It's never a player.
  Sounds for the room (`synth.ts`): a pop for a hit (a note higher for each in a row), bells every 8
  beats of the floor's streak, a boom with the fireworks, a fanfare for the results.
- **How the coach moves** (`src/client/coach/`). Since 2026-12-22 the library is real steps, as a
  beginners' class, a party and a square (广场舞) dance them (where each was looked up:
  `docs/dance-along.md`). A step is written as a step sheet has it, which foot comes down on which
  count, where, with the weight or without (`basics.ts`: `R(0, "step", 0.25), L(1, "touch", 0.08)`),
  and `footwork.ts` makes the rest follow: the weight goes over the standing foot, the hips and
  the bounce with it, a foot swings round the other leg and never through it. What the arms do is key
  frames over that (`pose.ts`). A song danced as its own video dances it (since 2026-12-31) is a file of its own in
  `dances/`, move after move along the song, as many as the video has (江南Style and APT.: 25 each): `routine.ts`'s
  `move(id, falls, manner, hits)` takes what the arms and the body do on each count, `[count, a pose, how long it takes]`,
  and gets there in the last half beat and stays, so every beat has its hit, at the song's own speed; the words are in
  `src/shared/dances/` (`spread.ts`). `hits.ts` has six songs' own moves and the arms-only ones,
  `moves.ts` a few more; `huagu.ts` 花鼓灯's (闪身步, 浪子踢球), and the three school exercises: `exercise.ts`
  七彩阳光's, `exercise-wd.ts` 舞动青春's, `exercise-ff.ts` 放飞理想's, each figure written once, started to
  the left, and mirrored for the one started to the right, on what `drill.ts` gives them (a straight arm stays
  straight and swings round its shoulder; a kick is a straight leg; a lunge's hips go over its front leg;
  `joins`: a figure that goes on from the one before it); the older songs' are key frames all through (`songmoves.ts`,
  `partymoves.ts`, `newyearmoves.ts`), but the feet of those that really step are on the same
  footwork since 12-23 (`songfeet.ts`: no more sliding on the spot). Every move starts with the right foot free and gives it back
  free, so any runs into any other: `flow.ts` sets off for the next one a little before the change, and
  a foot that's standing stays where it stands till its next step (`tests/steps.test.ts`: no foot slides,
  no hand jumps, the hands are there on count 1). `style.ts`: faces and how big, per song (a hand laid on the
  face or the body stays where it's laid, `exaggerate` in `pose.ts`);
  `holds.ts`: the handkerchiefs and ribbons (`stage/cloth.ts` moves the cloth). The stage's teachers
  and the camera mode's judge (`sizes.ts`) read the same poses. It's everyone's mirror:
  what it does on the screen's left, the players do on their left. (`crowd.ts` draws the
  flat fallback's small dancers and the move card's figures there; `rig.ts`, `stage.ts`, `lights.ts`
  and `replay.ts` are the coach of before 2026-12-22, no longer built into any page.)
- **The practice dances' tunes** (`src/client/tunes.ts`): each of the seven has a
  song of its own, written there as notes (简谱: a melody, two chords an 8-count, a bass line, how
  the chords are played, drum patterns) and played on the beat by `src/client/synth.ts`'s Web Audio
  instruments (no audio files): 广场初体验 a 笛子 over a plucked 古筝-like arpeggio, 坐着也能嗨 a
  whistled hook with electric piano and hand claps, 秧歌扭起来 a 唢呐 over a 笙 drone with the 锣鼓
  (大鼓, 镲, 大锣, 小锣), 流行踏步派对 disco house, 广场摇摆串烧 big 广场舞 dance-pop, 派对舞步时光机
  EDM, 闪身步·浪子踢球 a 唢呐 over 花鼓's own 隆咚哐 with a dance floor's kick. (That one isn't in
  `games/dance`: `FLASH_STEP` in `src/shared/catalog.ts`.) Gentle in the warm-up and cool-down, lighter in the teaching, everything in the dance (a
  fill, a crash, a riser every 4th 8-count; a harmony on the second time round); bells where a
  move starts, in the tune's key. A dance without a tune (the checks' test dance) gets a plain
  four-on-the-floor groove. A song's lesson, where its own video can't play, has one of these
  bands under it without the melody (`bandFor` in `tunes.ts`), all of it once a move is at full speed.
  `scripts/tunes-preview.cjs` renders each to an MP3 to listen to (and, with `STEMS=1`, how loud each
  part is: the parts are balanced to about the same loudness in every tune).
- **Songs** (`src/shared/songs.ts`): famous songs played on the TV from YouTube's own player
  (`src/client/tube.ts`: in sight in the top left corner, never covered, never downloaded; the
  same rules as 打碟's player). Each has its dance laid along the song (`Song.dance`). Seventeen are
  danced to their own famous dance: the three sets of 第三套广播体操 (below), 江南Style's horse dance, Macarena, 科目三, 最炫民族风, 爱你, APT., the
  Cupid Shuffle, the Cha-Cha Slide, Y.M.C.A., Watch Me, the Ketchup Song, Gee, 海草舞; their moves are
  `src/shared/songmoves.ts` (the coach's key frames: `src/client/coach/songmoves.ts` and, for the
  eight added 11-12, `partymoves.ts`), each taught count by count (`src/shared/steps.ts`). A caller's
  song (`Song.calls`: the Cha-Cha Slide, and the Ketchup Song's 12-beat lines) keeps each part as long
  as it needs, counted from where it starts, and teaches only its basic steps (`Song.teach`).
  江南Style's and APT.'s were worked out from their official videos half a beat at a time, scene by scene, the whole
  song long (12-31: until then a few moves went round and round, APT. at half its speed): the horse with a knee up on
  every beat, the lasso, "Eh~ Sexy Lady"'s hips, the boy's popping chest, the bus, the man in the lift, the wave and the
  lineup; APT.'s stacking fists, the monkey, the star glasses, the megaphone, the shimmy, the twist.
  Gee (its dance version), 爱你 (its dance version), Uptown Funk (its video), Dynamite (BTS's mirrored practice room),
  極楽浄土 (its own dance video, mirrored), Gentleman, Waka Waka and Levitating (their videos) followed the same evening,
  each the whole song long, 14 to 25 moves (`src/client/coach/dances/`, the words in `src/shared/dances/`, how to write
  one in `coach/routine.ts`); and, by midnight, Y.M.C.A. (its video), 海草舞 (the seaweed of its video, the choreography
  everybody learnt) and 最炫民族风 (王广成's square dance, from his own demonstration).
  科目三 was watched again half a beat at a time on 12-30, in the video that started it: the ankles tip on
  every beat under all of it, and the hands go round a phrase of 48 (`src/shared/kemusan.ts` has it in
  words). The three sets of 第三套全国中小学生广播体操, 七彩阳光 (primary school), 舞动青春 and 放飞理想 (secondary
  school), are their own teaching films, every section of each, looked at half a beat at a time
  (`src/shared/exercise.ts`, `exercise-wd.ts`, `exercise-ff.ts`: the figures' names, steps and calls,
  written with `figure.ts`; the ones started to the right are the same words with left and right changed
  over). Their sections each go at a tempo of their own, 117 to 146, and count 1 is where the voice in the film
  says 一: `Song.tempos` says where each starts and how fast, `songTimes` gives every beat its time, and the
  room and the pages turn beats into times and back with `msAt` and `beatAt` (`show.ts`), never by one
  tempo.
  Their parts were placed from the songs' timed lyrics. Six party anthems without a famous dance
  (`Song.anthem`: Dynamite, Gentleman, Levitating, Waka Waka, Uptown Funk, Can't Stop the Feeling) do what their own
  videos do, from the first beat to the last, since 12-31 (`coach/dances/`, a file a song). Five New Year songs
  (12-12: 恭喜发财, 好运来, 拜新年, 欢乐中国年, Celebration; `Song.festive`) have dances made from
  their words, 17 moves of their own that can all be danced sitting down (拱手拜年, 招财进宝, 搓麻将,
  敲敲门, 吃饺子, 举杯, 放烟花…; `coach/dances/newyear.ts`, full size since 2027-01-01, and `newyearmoves.ts`), sharing a
  few with the other songs (a shared move looks like the first song that dances it). Since then they have whole
  dances as well (`coach/dances/`): 好运来 and 欢乐中国年 the squares' own, count for count, 拜新年 the squares' chorus
  and band, 恭喜发财 steps between the singer's own gestures, Celebration its band, an instrument a move. From December
  to February the phones list them first, as 新年舞. 好运来 puts in a two-beat bar twice a verse, so
  its parts keep to its lines (`calls`); 恭喜发财 stops for half a phrase after its choruses. Celebration
  was played by hand and slows by a whole beat over its second half: its `Song.drift` says how late
  its beat comes at points through the dance, and the TV adds that when it tells the room where the
  beat is (`songDrift` in `songAt`), so the dance slows with the band. Every song's beat was
  measured in its video (the video played silently in a browser, its onsets fitted to a grid: the
  tempo, and beat 0 to within ~10 ms; the six on 12 Nov), so a song starts the moment it's picked:
  nobody taps along to find its beat. Fast songs at half their tempo. The host picks one
  like a dance (first a row of what everybody's dancing just now, `HOT` in `songs.ts`; then the ones with their own dance). The room waits for the speaker to have the video held at its start (`songReady`; on
  Safari not before someone has tapped the video once, so it can play with sound), then the video
  plays from its start: its intro, a count-in on its last 4 beats (every song's first beat is at least
  4 beats into its video), the dance. While it plays, the
  speaker reads the video's clock every 4 ms (`src/shared/videoclock.ts`: the player's page hands on
  a copy of it a few times a second, late when the TV is busy, so the earliest 0:00 of the last three
  seconds is the true one) and tells the room where the song's first beat really is (`songAt`); more than 20 ms off, the room moves the dance's beat there (party-base's
  `BEAT_MOVED`, however far: a video a minute late is followed too) and every page follows. When
  the video should be playing and hasn't for 1.2 s (stalled, an ad, stopped till someone taps it:
  `Tube.stuckMs`), the speaker says so (`songStall`) and the room holds the dance
  (`RoutineInfo.heldAt`: the coach and the phones stop, the TV says why, nothing ends); once the
  video plays, the speaker measures it for 0.6 s and the dance picks up from where it is. When the
  dance is over the video fades out over 2.5 s and stops (`Tube.fadeOut`), so the song never plays
  on without the coach. YouTube refusing the video (`songFailed`): back to the lobby, and the phones
  say why. No 这一段再来 in a song.
- **`/party/moves`** (`src/client/moves.tsx`): every move danced by the coach on the TV's own stage:
  48 real steps in groups (`STEP_SHELVES`: what to learn first, the square's, the party's, the next
  level, in a chair) and each song's own: all of it, only the feet or only the hands, at half, seven tenths
  or all of its speed, from the front or from behind, with its footprints on the floor, what's called on
  each count, and the teacher saying how it goes and then calling it; what to do on each count, the
  rhyme to say (口诀) and the usual mistake (`src/shared/realsteps.ts`: the
  feet and the hands apart): to learn at home before a party. `?move=<id>` picks one, `?half=feet`, `?half=hands`,
  `?behind`; `?still=<beat>` stops it there, and `window.coachShow(id, beat)` is for photographing it.
- **`/party/join`**, a phone: `src/client/join.ts` is its clockwork (the clock, the sensors, the beats,
  what's true now as one `PhoneView`), `src/client/phone/` what it looks like (`ui.tsx`, `bits.tsx`,
  `phone.css`). Coming in: pick a 团子 (21 of them, `src/shared/looks.ts`; its colour is yours all
  evening, here and on the TV), a name if you like, one button; that tap also turns the motion sensor
  on. Between dances: your 团子 moves as your hand does, so you see the phone follows you; the songs are
  shelves of pictures (`assets/covers`, the coach in each song's clothes). The host taps one and a
  sheet asks 先学再跳 / 直接跳; a guest taps one to ask for it (`{t:"want"}`), which shows on the host's
  card and on the TV. While a dance plays the phone is a glow stick: the whole screen in your colour,
  a pulse of light on each beat the room hears, your 团子 dancing with you, the word for each beat big
  enough to read at arm's length; the host has 暂停 / 停下 along the bottom, held for 0.7 s, and in a lesson
  再来一遍 / 会了，下一个 over them. After it:
  your stars, what you won, the share card, and the next song. Sheets follow the finger, and close with
  a drag, the phone's back button or Escape. Each phone tells the room its language (`lang`): the TV
  speaks the host's. The host's 「⋯」: the language, the camera, measuring the TV's delay, ending the
  room; `?timing` adds the 120 BPM metronome for the timing test in `docs/field-notes/2026-11-01.md`.
- **One phone by itself, `/party/solo`** (a tablet or a laptop too): `solo.html` is the TV's page with
  `class="solo"` (`SOLO` in `src/client/tv/solo.ts`): the stage, its room, the video, the sounds. The
  phone's page (`/party/join?solo`) lies over it in a frame of its own, see-through where it shows
  nothing, and joins that room as its only player and host, so a dance is judged, scored and drawn
  exactly as it is with a TV. The two talk directly only for what a room can't do (`window.partySolo`):
  a tap on the phone's page turning the stage's sound on, the next song's video got ready, how much of
  the screen the phone's page takes. **What opens first**: `solo.html` draws the page before any script
  (`.boot`: the ring of light, the songs' sheet waiting, with the measures of the real ones, in the
  phone's language); the phone's page is in the same HTML, so its songs are up without waiting for the
  stage's script or for a room (a song tapped by then starts once there's a room); the stage, heavy to
  make, comes after them, around the same ring. What it shows is `src/client/phone/solo.tsx`:
  the songs under the coach showing them off (a tap on the stage picks the one it's showing); getting
  ready, with the camera: the phone stood up, its player far enough back to be seen head to toe (said
  out loud too, by the browser's own voice, as they're across the room), **both hands over the head for
  0.9 s to start** (`raised` in `camera/body.ts`), so nobody runs back from the phone; a bar while it
  plays, with what the camera sees; the results, where nobody has to walk over either: said out loud, how
  it went and the two signs for what's next, **both hands up for the same dance again, one hand
  (`oneUp`) for the next song**, which starts by itself (1.5 s, from 5 s in: people cheer first; arms
  really up, as hands resting on the head aren't; the same two are big buttons for a tap). Without a camera, or by choice, they follow along unscored. An iPhone
  or Safari asks for one tap on the first song's video, before the player steps back. The camera's files
  (17 MB, about 9 over the line) start coming when a song is tapped, and the page says how far along they
  are; the camera rests 30 s after nobody needs it. A practice dance's minute of winding down is cut
  short after 9 s: its player can't reach 看结果 from there.
  Upright (`src/client/tv/solo.css`): the video across the top (never under 200 px, nothing over it: the
  frame is only a bar while a song plays), the move and what's next under it, the coach head to toe in
  what's left (`Moment.heights`, measured from the page), the bar. On its side it's laid out as the TV.
- **`/party`** (`src/client/start.tsx`): on this device by itself, or on the TV with everyone; whichever
  this device is better at comes first.
- **The stars each song has had** on this phone are on its cover, kept in its own storage and nowhere
  else (`phone/best.ts`); the results say 新纪录 when they beat it, and one phone by itself counts them
  all at the top.
- **The pictures** are the stage's own dancers, photographed: `node scripts/covers.cjs [ids…]` (software
  3D in Chromium, half a minute) draws `assets/covers/<song>.webp` and the 21 players' portraits,
  `assets/people/<look>.webp` (face), `-a` (waving), `-b` (cheering), from `art/covers.ts`. Add a song:
  give it its two lobby moves and its cover pose in `src/shared/signature.ts`, then draw its cover.
- **Our own counter** (`src/client/track.ts`, grow-C1): the TV counts a dance started (`start`, later
  ones `again`), a phone coming in (`join`: scan or code) and a card shared (`share`); one phone by
  itself counts as `one` instead of `tv`. Nothing about anyone.
- **What the pages may load** (`scripts/build.mjs`, the `content-security-policy` in `dist/client/_headers`):
  our own files, YouTube's player, Cloudflare's visitor statistics, our counter. Something new from
  outside has to be let in there. The build also gives every file an address with a mark of what's in
  it, so browsers keep it for good, and writes a plain line before each style older browsers can't
  read (`older()`: `color-mix()`, `dvh`).
- **From a changle.ca table** (the site's `site/src/party/dance/link.ts`): the phones come with
  `?table=` (kept in the address as they join) and the stage too; both pages then have 回到桌子 /
  Back to the table in their top bar (a phone to `/t/TABLE`; the stage to the page that sent it,
  `/tv/TABLE` for the TV, else `/t/TABLE`: `tableUrl` in `src/client/common.ts`). When the room ends,
  1.5 s later each page goes back there, leaving `sessionStorage["dance.over"]` = the code (the stage
  `"dance.over.tv"` too), so the table takes everyone back to its lobby. `GET /party/api/rooms/CODE`
  says how the room is going (`{ exists, phase: "lobby" | "playing" | "over" }`), which the table
  asks every 8 s while its players are away.
- **测量 / Timing**: the speaker's clock in big digits, for the field test (a photo of the two
  screens side by side shows the error); on a phone its button, on the speaker page `?timing`.

The words the pages show are in `src/client/words.ts`.
- **A dance lent to another game, `/party/act`** (2026-12-30, King's Game's first: an order can be a dance): `act.html`,
  `src/client/act.tsx`, `src/client/tv/act.css`. The game shows it in a frame over its own page, with no room and nobody
  scored: the title, two moves taught, the best 22 to 40 seconds of the song (`CUTS` in `src/shared/act.ts`; a song added to
  `songs.ts` needs its line there, `tests/act.test.ts` says so), the last cheer, and it's gone. `?tv` is laid out for a big
  screen, without it for a phone either way up. The people called dance beside the coach as their own 团子, in the colours and
  hats the game gives. The two pages talk directly (`src/client/act-link.ts`): the game says what to dance, with whom, and lends
  the sound it already has, so nobody taps for it. The song is YouTube's player in sight, from the middle of the song; no
  YouTube within nine seconds, and the coach's own band plays its beat. By itself, to look at:
  `/party/act?dance=song-gangnam-style&who=Ann,Ben,Cat` (`&lang=en`, `&quick`, `&tv`).

## Run it

Node 22, in this folder:

```
npm ci
npm run typecheck && npm test          # the session, the shows, songs, tunes, the tally, the judges, the highlight, the stars, the teams, the New Year songs, the stage, the video's clock, the sign to start, the lesson and its voice, the line to the room: 251 tests
npm run dev                            # http://127.0.0.1:8787/party (the TV: /party/screen, a phone: /party/join, one phone by itself: /party/solo)
BASE=http://127.0.0.1:8787 node scripts/timing-check.cjs
```

`scripts/timing-check.cjs` plays the metronome in Chromium on one machine (a speaker page, three
phones): each phone's clock error against the truth, calibration with taps 180 ms after the
clicks, the flashes against the beats, a phone reloaded mid-dance, the end. It prints the
numbers and OK or FAILED. Results: `docs/field-notes/`.

`scripts/song-check.cjs` plays a whole dance the same way: the short test dance (two moves, 16
beats), learned (热身够了，开始学 on from the warm-up, 再来一遍 in the first move, the teacher saying both) and then
danced, Ann tapping on every beat, Bob 90 ms late, Cat watching; the
results, the same dance again with 这一段再来 in the middle while Bob's connection drops for 2.5 s
(his bar from then must still get there), the end. The test dance starts only
when the Worker runs with `ALLOW_TEST_SETTINGS` (never set on Cloudflare), so run the Worker as
`npm run build && npx wrangler dev --var ALLOW_TEST_SETTINGS:1`. About two and a half minutes.

`scripts/song-yt-check.cjs` (the same Worker) dances a song from YouTube with a pretend YouTube
player (real YouTube won't play in a data centre's browser: error 150). It starts 300 ms late and
its clock answers four times a second, like the real one's; the pretend TV plays everything
150 ms late. Checked: the speaker page opening its room by itself with nothing to press, asking
for a tap where a browser wants one before it makes a sound (and the tap anywhere turning it on),
speaking its host's language and following it; the host measuring the TV's delay from the lobby;
a song starting straight from the host's pick, the room waiting for the video, the beat moved to
the video's (within 25 ms), Ann tapping on the video's real beats on the beat, 暂停 holding the
video and 继续 picking it up 1.5 s before where it stopped (the beat with the video again), the
video stalling for 4 s (the dance held, the TV and the phones saying so, then picking up on the
video's beat), the song fading out at the dance's end, the video gone in the lobby; and a song
with its own dance starting on its measured beat (within 25 ms). About a minute and a half.

A new song needs its beat measured before it goes in (`src/shared/songs.ts`; nothing finds it at a
party): in a desktop browser that plays YouTube, `scripts/beats/record.js` plays the video
silently and records how loud it is, and `scripts/beats/fit.js` fits the beat grid to it and shows
where the music starts, breaks and ends (how to run them: the top of each). A data centre's
browser can't play YouTube, so it's done on a computer at home (the built-in browser of Steve's
Claude app, for the first twenty). When that computer is asleep, look for the very same film on Bilibili: its
own page plays in a data centre's browser, and the same two scripts' way of listening works there (舞动青春
and 放飞理想, 2026-12-31; check that both uploads are one film: the same length, the same picture at the
same second, and how far apart their clocks are). A film where a voice counts: count 1 is where it says 一,
not the loudest beat before it. The first of the three was a beat early all through for that.

`scripts/motion-check.cjs` (the same Worker) dances the short test dance with the motion sensor:
Ann's phone gets a pretend hand (a bump of acceleration on every beat she hears), Bob taps late,
Cat stands still; the speaker page draws the 3D stage in software (`?gl=any`). Checked: the pulses
reach the TV, Ann's moves count on the beat, Cat is in no results. It saves screenshots of the TV
in the folder given. About a minute and a half.

`scripts/teams-check.cjs` (the same Worker) plays 分两队比赛 with five phones: the host turns it on in
a song's sheet, Red dances on every beat and Blue on every other one. Checked: each phone's team in
its own language, the host moving someone across and back (⇄ a 48 px target), the TV's line and
team names, its bar while the dance plays (Red ahead), who won on the TV and on the phones and the
tally, the TV's results fitting the screen (nobody scrolls a TV; `W=1280 H=720` for a short one),
the tally kept in the lobby, turning it off, and no page errors. About a minute.

`scripts/solo-check.cjs` (the same Worker) dances on one phone by itself with a pretend YouTube player and
a pretend camera. Checked: one player, the host; it waits for the sign, and both hands up start the
song; the video in sight, 200 px high or more, with nothing of ours over it; a word and the stars for the
beats; a player like the coach scores; after the results both hands up dance it again, and one hand
starts the next song, the one offered; the kept stars on the covers; a lesson gone on with by a tap, whose
slow part comes once more by itself when nobody danced it; every button of the strip under the stage within
reach in a lesson, once the camera has said something and paused, in both languages; a slow network (the sign given early
counts), a next song that won't play here (another one), a room that takes its time (the songs are up
all the same), no YouTube at all (it says so); Safari's one tap on the video asked for before the first
song, with its player still by the phone; no page errors. About five minutes.

`scripts/fit-check.cjs` (the same Worker) looks at everything there is to touch on the phones' pages: a host's
and a guest's beside a TV and one phone by itself, in every state from the songs to the results, on six
screens (320×568 to 430×740, and two on their side), in Chinese and in English. Checked: nothing off the
screen or out of reach, nothing smaller than 44 px, no button over more than two lines or with one
character alone on the second, no song's or move's name cut. Run it after any change to these pages'
words or styles: until 12-31 a lesson paused on one phone had its last button off the screen's side. Six
minutes; pictures of what's wrong go in the folder given; `ENGINE=webkit` for Safari's engine.

`scripts/fresh-check.cjs` (the same Worker) plays a new version going live in the middle of a dance: the
TV, the phone and one phone by itself each load themselves anew once nothing plays, back in the same
room, and never go round and round. About two and a half minutes.

`scripts/shaders-check.cjs` (no Worker: `npm run build` first) draws the stage through every scene, in
software, with everything it has and with the least: no shader is made after the first picture.

`scripts/share.cjs` draws the picture a shared link shows (`assets/share.jpg`, every page's `og:image`)
with the TV's own stage (`art/share.ts`): run it again after a costume, the dancer or the stage changes.

`scripts/camera-check.cjs` (the same Worker) dances the short test dance in the camera mode: Ann's
and Bob's cameras are pretend ones (no camera, no model: `partyDebug.camera`), Ann dancing the
coach's moves and Bob standing still; Cat's is Chromium's fake camera playing `CAMERA_Y4M` (a
picture of someone, e.g. the coach from /party/moves mirrored, made a .y4m with ffmpeg) through the
real pose model, opened from the button. Checked: Ann on at least 80% of the beats, Bob moved on at
most 35%, Cat's camera sees head to toe, the TV (1920×1080) draws Ann and Bob from their own joints
with a word over Ann, the results' highlight is Ann's (played back), Ann's five stars lit, no page errors. Screenshots of the phones in the folder
given. About a minute.

`scripts/ios-look.mjs` plays a short dance in Apple's own Safari, the Mac's as the TV and an iPhone
simulator as the host's phone, then as one phone by itself (a lesson's feet and hands too), and photographs each step (that last one is
filmed too). It needs a Mac: put the label `party-look` on a pull request and GitHub runs it
(`.github/workflows/party-look.yml`); the pictures are the run's artifact. Nobody can tap a simulator
from a script, so pages built with `LOOK=1` play themselves (`scripts/ios-look-page.js`: a scene a
visit). On anything but a Mac the same scenes play in Playwright's WebKit (`npx playwright install
webkit`), Safari's engine without the iPhone around it: two minutes, where the queue for GitHub's Macs can
be an hour. The TV's pictures are that run's: on GitHub's Mac its page only plays along, because Safari there
puts no canvas on the screen, not even a plain one on an empty page (12-31).

Everybody's models are made by code, in Python 3.11 (`pip install bpy numpy pillow scikit-image numba`).

* **The teachers** (`art/coach/`): two people who don't exist. Their faces and bodies are mixed (`who.py`) from MakeHuman's base
  mesh and its shapes, which its authors gave away as CC0 (`human.npz` is the part of them we use, `fetch_human.py` takes it out of a
  checkout; none of its program is here), and stood on the moves' own bones (`human.py`): how long an arm or a leg is never changes,
  the camera compares people with it. `head.py` makes the two heads (sixteen shapes the looks are blended from, lids that
  close over the ball, lashes, teeth), a file each; `hair.py` grows every hairstyle strand by strand from the scalp; `bare.py` is what shows of
  the skin in each suit, and the socks. The clothes are cut as distances round a plain clay figure (`figure.py`, `clothes.py`,
  `hats.py`, `hand.py`), lapels, collars, pockets, sashes and the like as real sheets of cloth (`tailor.py`), every hem and every sleeve's end turned in
  (`turned_up` in `clothes.py`), belts and ribbed hems drawn tight round whatever they hold (`Belt`), which comes out from under them along a clean line (`cinched` in `suit.py`), and carried to the two bodies by one smooth field
  (`fit.py`), trouser legs and sleeves then falling straight instead of following the limb in (`Fall`). What's sewn on tells the painter how far each of its points is from
  its edge, and `teacher.ts` draws the stitches there; jeans' pockets, seams and worn places are all drawn (`jeans` in `weave.ts`), and prints are
  laid out as on the flat cloth a piece is cut from (`cutFrom`). Shoes (`shoes.py`) are made of a shoe's own pieces: an upper over a last, a surface
  that's known everywhere (`Last`), its caps, stays, counters and stripes cut out of that with their stitches, laces from side to side, a sole with its wall
  and its tread, or a thick one with a band over a bare foot (`SLIDE`); they keep clear of each person's own foot, what's in them isn't drawn (`hides`),
  and the skin or the sock that comes out of them goes with them whatever the ankle does (`holds`). Simplified
  (`thin.mjs`: `npm install --no-save meshoptimizer` here first), given their light in the folds, hung on 64 bones (`rig.py`) and packed
  (`suit.py`). `art/coach/all.sh` makes both heads and every suit, two at a time, in about a quarter of an hour; `all.sh <suits…>`
  only those, half a minute each (`PYTHON=` for the Python to use). `python head.py girl quick` tries a face in two seconds. `build.py` lists
  who wears what. A new song: a suit there is, in other colours, in `src/client/stage/outfits.ts`, or
  a new one in `build.py`. When the bodies change: their sizes in `SHAPES` (`src/client/stage/body.ts`) too, and `npx tsx scripts/detours.ts`.
* **The players** (`art/*.py`, Blender): `python art/pack.py` models, rigs, dresses and packs them all
  into `assets/dancer/dancer.gz` in about 6 minutes.

After either, `npm test`, then redraw the pictures (`node scripts/covers.cjs`, `node scripts/share.cjs`). After a change to the
teachers' clothes or bodies, `node scripts/through-check.cjs` too (no Worker, ten minutes; a song's name for only that one): it looks at
every move of every dance from the front and from behind for anything worn underneath that comes through what's over it.

## Live

Connected to Cloudflare on 1 November 2026: like 随便, merging into `main` deploys it. The Worker
`party` (Workers Builds; the name must match `name` in `wrangler.jsonc`): root directory
`/games/party-server`, build command `npm run build`, deploy command `npx wrangler deploy` (it
also runs the Durable Objects' migrations: `v2` made a songbook for songs' tapped beats, `v3`
deleted it on 18 Nov, once every song's beat was measured), build
watch paths `games/party-server/*`, `games/party-base/*` and `games/dance/*` (the pages and the room
read the move library; `games/dance/*` added on 6 November), API token "suibian build
token". Builds for preview branches are off (`wrangler preview` needs a `previews` block, and the
Durable Object isn't in previews), so PRs get no failed Cloudflare check. No secrets, no database
(the Durable Object comes with the deploy). `changle.ca/party/screen` and `changle.ca/party/join`
answer.

It runs on the free plan (SQLite-backed Durable Objects). The speaker's clock report every second
stays in memory; the room writes to storage only when something changes, and the dance's beats at
most every 3 seconds.
