# 打碟 · DJ Booth: the contracts

Read this and your task card; not the whole plan. The plan is `docs/dj-booth.md` (Steve's brief);
where this file and the brief differ, this file says how the brief is being done. The types are in
`types.ts` beside this file.

## What it is, so far

A table opened at **changle.ca/dj** is a DJ booth. That big screen (a Mac or iPad mirrored to the
TV) is the **speaker**: the only device that makes a sound. Phones sit down the way they do at any
table; every phone is a **beginner deck** (everyone DJs at once, below) with a 🔥 button, and the
host also gets the night's controls. The music is the **stand-in DJ** (`site/src/party/dj/fake/`):
12 styles at 125 BPM in A minor, recorded on the speaker itself with the site's own instruments,
on two decks in step. At one of the site owner's own tables, Lyria RealTime takes over from it
(A2, a private test: "Lyria" below); everywhere else the stand-in plays. The booth is on the home
page's list (Nov 1): its card sends a computer to changle.ca/dj and tells a phone where to go.

It is built inside the site, not as its own project: the rules run on the site's rooms server
(`site/worker`, a Durable Object per table) and deploy with it; there is no new setting or secret.

## Where things are

| What | File |
| --- | --- |
| Shapes everyone shares | `site/src/shared/dj/types.ts` |
| The energy curve (pure) | `site/src/shared/dj/curve.ts` |
| The room's rules | `site/src/shared/engine/games/dj.ts` |
| What a phone or screen is sent | `DjView` in `site/src/shared/protocol.ts` |
| The speaker's player (audio thread) | `site/src/party/dj/speaker/player.worklet.js` |
| The speaker's sound chain and clock | `site/src/party/dj/speaker/speaker.ts` |
| The stand-in DJ | `site/src/party/dj/fake/` (`sections.ts` house, `styles.ts` the other 11, `arrange.ts`, `render.ts`, `FakeDj.ts`) |
| The beginner deck: shared rules (pure) | `site/src/shared/dj/deck.ts` |
| The beginner deck on the speaker | `site/src/party/dj/deck/driver.ts`, the sounds in `speaker/fx.ts`, the screen in `deck/TvDeck.tsx` |
| The phone (Dec 21) | `site/src/party/dj/phone/`: `DeckPad.tsx` the page (three tabs over the player), `SongBox.tsx` 点歌, `ask.ts` a song asked for, `QueueList.tsx` 歌单, `TossPad.tsx` 甩表情, `DanmuPad.tsx` lines and photos, `SoundBoard.tsx`, `Player.tsx`, `PartySheet.tsx` the host's; styles `site/src/styles/dj-remote.css` |
| The TV's scenes (Dec 21) | `site/src/party/dj/tv/Stage.tsx` (the record with the code, the screen, the song under it, what's next), `tv/Toss.tsx` (thrown faces, 全场沸腾), `Poster.tsx` and `album.ts` (今晚这张唱片); styles `site/src/styles/dj-tv.css` |
| What phone and TV both show | `site/src/party/dj/now.ts` (what plays, its place), `tint.ts` (a song's colours, off its picture), `art.tsx` (pictures and records), `meter.ts` |
| Party songs by mood, their videos known | `site/src/data/djSongs.ts`, `site/src/shared/dj/moods.ts` |
| The sound board: its list, its files, the TV's player | `site/src/shared/dj/sfx.ts` (the kinds and the sounds, made with the files by `site/scripts/sfx_make.py` from `sfx_catalog.py`), `site/public/media/sfx/`; `site/src/party/dj/sfx/player.ts`, the kinds' icons `sfx/look.ts` |
| The 12 styles' Lyria presets | `site/src/shared/dj/presets.ts` (C1) |
| The speaker's screen | `site/src/party/dj/TvDj.tsx` (in the big screen, `site/src/tv/TvApp.tsx`) |
| The phone | `site/src/party/dj/NetDj.tsx`, `site/src/styles/dj-phone.css` |
| Lights and dancers | `site/src/party/dj/Floor.tsx` (the lights, the drawn floor), `Floor3D.tsx` (the crowd in 3D) and `crowd/` (the 骰子团子: their steps, the 3D one, the drawn one), `robot3d.ts` (what they share with the coach); the dancer on the left: `Coach.tsx`, `Dancer3D.tsx` and `dancer/` (her and her dances, made by `site/scripts/dj-dancer/`), `Coach3D.tsx` and `coach/` (the robot where she can't be shown), `site/src/styles/dj.css` |
| The speaker on its own (no table) | `site/src/party/dj/TestPage.tsx`, at changle.ca/dj/test |
| Lyria: the relay on the rooms server | `site/worker/lyria.ts` (in the table's Durable Object, `index.ts`) |
| Lyria: the speaker's side | `site/src/party/dj/lyria/` (`LyriaDj.ts`, `prompts.ts`, `beat.ts`), switched in `useBooth.ts` |
| A fake Lyria for local runs | `site/scripts/fake_lyria.mjs` |
| A whole song from YouTube on the speaker | `site/src/party/dj/TubePlayer.tsx` (the screen), `tube.ts` (the one player: ready, on the bar) |
| Finding a song's video (phone, rooms server) | `site/src/party/dj/phone/youtube.ts`, `site/worker/youtube.ts`; the link box in `phone/DeckPad.tsx` |

## The night (`RoomState`, the rules in `games/dj.ts`)

```
wait ──speaker: live──▶ warm ──15 min──▶ build ──15 min──▶ peak ──host──▶ cool ──15 min──▶ end
                         ▲  the host can move it to warm, build, peak or cool at any time  │
                         └───────────────── host: again (back to wait) ◀────────────────────┘
```

- **Opening.** A big screen that opens a table for the DJ booth (`screenHello(..., "dj")`) starts
  the game at once (`GameDef.auto`): the booth is on before anyone sits down, and it stays on when
  every phone has left (the music plays on for whoever comes next). The first phone to sit down
  hosts. The host can close the booth (back to the lobby, the booth still up front) and open it
  again from there. On the home list its card plays at its big screen (`speaker: "/dj"` in
  `site/src/games/registry.ts`): no one-phone mode, and a table's spin never lands on it.
  Its phones make no sound at all: no start sound, no table sounds (`useTableSounds`).
- **wait.** No music yet. Nothing moves until the speaker says it is playing.
- **The set** starts when the speaker sends `live`: `liveAt` and `capAt` are set (12 hours on; on
  Lyria 4, its cost cap, or 4 from when it comes in), and with them the timers `wind` (cap minus
  15 min: to `cool`), `cap` (to `end`) and `idle`: no phone touched for 3 hours and nothing asked for
  left to play, it ends by itself. (Until Dec 21 every set was cut off at 4 hours, songs and all: a
  party from eight o'clock ended at midnight.)
- **Each stretch** has `phaseAt` (when it began) and `nextAt` (when it moves on by itself, 0 when it
  waits for the host). warm and build last 15 minutes from when they began; peak lasts until the
  host winds down or the cap comes near; cool lasts 15 minutes. Nothing runs past `capAt`.
- **The host** (`phase`) can take the night to `warm`, `build`, `peak`, `cool` or `end` at any time
  once it has started (each with a fresh clock), and after the end start another set (`again`):
  back to `wait`, a new `set` number, the night's 🔥 kept. The host's phone has no buttons for
  `phase` since Nov 13 (Steve: the host's card keeps 报幕 alone, "仅保留 announcement on"): the
  night moves on by itself, the peak winding down 15 minutes before the cap (the TV's line under
  the curve says when); the browser checks send it (`window.__djHost.phase`, the dev build only).
- **Everyone** can press 🔥 (`fire`): a phone sends at most one per 400 ms (faster taps only burst
  on the phone), and the room takes one per 300 ms a phone (the network bunches taps up). The room
  keeps the latest 40 presses (`fires`, who and when) and a count per player for the night
  (`total`), and tells every screen at once (an `fx` event `fire` with the player's id).
- **🔥 is a light change** (`api.light()`, `Output.light`): the rooms server sends the fresh table
  at once but stores it only with the next real change or after 10 seconds, so a party pressing
  all night doesn't write to storage on every tap. Losing the last few seconds of 🔥 counts if the
  table is evicted is fine.
- **读场, reading the room** (the plan's DJ brain: "🔥 多就加密度加亮度，❄️ 多就降"): the last
  minute's 🔥 against its ❄️ (`heatLean`, −1 to 1, damped while there are few: six 🔥 and no ❄️
  lean it halfway) moves the stretch's density and brightness by up to 0.15 (`mixFor`), which
  Lyria plays. The room reads the floor again every 15 s while it reacts (the timer `heat`, on a
  fixed 15-second grid so presses in between don't move the alarm) and goes back to the stretch's
  own energy a minute after the floor goes quiet. The stand-in's recordings don't change with it;
  when ❄️ is well over 🔥 (a lean of −0.3 or less) the hints on the TV and the phones say what to
  do (`hintFor`'s `cold`: change the style and drop into it; on the host's songs, ask for one
  everyone loves), and the TV shows the minute's ❄️ beside its 🔥 (with Lyria, what the DJ read).
- **报幕** (the plan: "偶尔用语音报幕「下面这首来自 Jackie」"): as the countdown into a song asked
  for starts (the drop goes to the deck it's on), the big screen says who it's from in its own
  language ("下面这首来自 Ben", "Next up, a request from Ben"), once a song, with the browser's
  own voice, the music dipping about 8 dB under it (`Speaker.duck`, after the ceiling), and shows
  it across the floor for 3.2 s (`.dj-drop.is-say`). No voice for that language (a Cantonese one
  doesn't count for Chinese): only shown. **An iPhone or iPad never speaks it, only shows it**
  (`voiceSafe`; Steve on Nov 14: the shared phone's music stopped by itself and a tap didn't bring
  it back): there the page's voice stops the page's other sound (WebKit bug 218815) and the sound
  can stay stopped whatever the page does (bug 273511). The first tap on the page lets it talk later
  (`primeVoice`, where a voice is safe); the host turns it off from their phone (`voice`).
- **今晚回顾, the night's recap** (the plan's C8): the deck keeps what went on the air and when
  (`aired`: a style, the host's songs `mine`, or `off` when a set ends) and the songs asked for that
  played (`heard`, the latest 30; a typed name shows only to its player and the host, as in the
  line). Another set carries both on, like the night's 🔥 and perfect drops. At the end the TV and
  every phone show the same recap (`recap.ts`): minutes of music, 🔥, the styles played longest,
  the songs asked for, who was most fired up, the perfect drops, whether the sound held up (the
  speaker's `stats`, now in the view as `speaker`); a phone adds the player's own line.
- **The dancer on the big screen** (till Nov 14 跟着跳's coach: Steve on Nov 2, "电视那边是要玩家进行与
  舞蹈相匹配的舞蹈"; on Nov 14 he took 跟着跳 out, "把跟着跳的功能也删了", and made her a bar's dancer
  lifting the room, "她更像一个在酒吧跳舞的角色来烘托气氛的", standing, "她也不需要坐着了", only her
  with no card or words, "仅保留人物"). On the left of the TV all night (`Coach.tsx`), whole songs
  too (over a song's video filling the TV: a little smaller, down in its corner, under the 弹幕,
  letting taps through to the video): the dancer in 3D (`Dancer3D.tsx`, `dancer/`; since Nov 18,
  Steve on Nov 14 "我要跟真人看起来一样…包括动作这些方面都需要去深度优化": the design he chose made 3D with
  its photos on it, dancing real dancers' motion capture from Mixamo, `site/scripts/dj-dancer/`); a
  robot made in code (`coach/robot.ts`, `coach/poses.ts`) where she can't be shown; Name That Tune's
  drawn performer while they load and on a screen with no graphics chip for them (no WebGL, WebGL
  drawn in software, where three.js isn't even downloaded, or frames under 20 a second in the first
  seconds). **Since Dec 24 she's a film first** (`DancerFilm.tsx`, `film/`; Steve: "人物模特还可以优化，
  我要这是你见过最逼真惊艳的模特，长相造型细节人物还原度要大幅提升"): the same figure in the same dances, drawn ahead of time by a
  path tracer (`site/scripts/dj-dancer/film`), one file a dance and outfit (`public/models/dancer/film/`),
  its frames small pictures, not a video (many TVs play one video at a time, and that's the song's), picked
  by the speaker's beat, she being drawn between two of them from how far each place goes to the next. Which
  film when: `film/films.ts` (the look's dances near the song's tempo, never one all song, eight bars each; a
  song keeps one outfit). No WebGL, a film that can't be had, its picture program lost (an iPad
  lets go of it while another app's in front), or a TV that can't read the pictures in time (every other one
  first): a small animated picture of the same film (`DancerLoop.tsx`, made by `film/loop.py`), and the film
  tried again, never an older figure (Steve on Dec 25: "为什么老的模特又出来了？"; those are only for the checks,
  `Coach.tsx` `OldCoach`). Since Jan 1 her films come as video too (`film/tape.ts`, WebCodecs: an iPad's Safari, Chrome,
  Edge; a TV's own browser keeps the pictures), and six outfits and four dances only so; what she wears to a song is `WARDROBE`'s,
  the next of it with each `wear`. **And she comes up to the glass** (Steve: "可以让人物前进后退类似的，感觉人物像是能走出屏幕撩你的感觉"):
  `ACTS`, filmed by a camera that stood still, so she grows as she nears; by herself once a song between two of her dances, and on the
  next bar when a phone says `closer`. The song's video slides aside for it (nothing may lie over YouTube's player); it waits
  while that fills the TV, while somebody sings or the song's paused. She dances on the speaker's own beat (a whole song's own beat while one plays, found on
  the TV; nothing about it goes to the room now), a beat of the song a beat of the dance: in 3D one
  of her dances (`dancer/dances.ts`: those of her look within a quarter of the song's tempo, at
  least two, eight bars each, the same on every screen; with no song, standing easy). **Her looks**
  (Steve on Nov 18: "要根据不同风格的歌跳不同的舞，比如快节奏就跳街舞sexy一点的，抒情的感情歌就要穿的像初恋纯真一
  样的短裙，跳温柔柔和一点的。不同的曲风设计不同的衣服，不同的舞蹈，包括背景的灯光"): a whole song's own tempo
  says which (`lookOf`: under 90 BPM `sweet`, from 115 `club`, between `party`); with the DJ, or a
  song whose tempo wasn't found, the stretch (the cool-down `sweet`, the warm-up `party`, the build
  and the peak `club`); since Dec 24 the DJ warming up with no song on is `sweet`: the room meets her in
  the gown, in its slow dances (at half the DJ's tempo; `slow` in `DANCES`). Each look its outfits
  (`OUTFITS`; made over on Dec 22, six cuts since Dec 24: `cloud`, a gown of silk and tulle to the floor
  with floating sleeves, a short tulle dress, a sequin slip, a satin evening gown, a leather set and a
  qipao, `fig/<cut>.fig.gz`, three colours each, `COLOURS`; a dance a cut isn't worn in, `NOT_IN`; herself in `fig/person.fig.gz`, once for all of them), a song wearing one of them (`outfitFor`: its id, the
  same song the same outfit; no song, the first), fetched the first time it's wanted and changed into in a flash of light (an
  iPhone or iPad as the speaker keeps one at a time), its dances, and while a song plays whole the
  stage's lights (`look-*` on `.dj-stage`: the ballad's soft pink and gold, the beams slow and dim,
  no flashes; the party's gold and orchid; the club's pink and cyan, the beams quick and bright).
  Her long hair hangs in sixteen locks that swing as she moves and lie on her chest and back
  (`dancer/springs.ts`, kept off her by `solid.ts`'s `Field`), her skirts and wide sleeves are cloth (`cloth.ts`),
  what's brightest on her spills a little light (`glow.ts`, the first thing a slow TV is spared);
  her back, neck and hips turn as far from how she stands as the captured dancer's did (Dec 23,
  `mocap/trunk.ts`); her face is the same in every outfit; she blinks every two to six seconds,
  smiles, and looks at the room, her eyes resting and jumping as a person's do (`alive.ts`, Dec 24; the
  stage's air too, which moves her hair and what she wears: none with reduced motion); she walks the stage (Nov 20)
  while someone is on the floor and no song's video is in the middle (`roam`): now and then, at a
  new dance, to a spot a few steps away not behind a floor dancer, in her look's walk (`WALKS`, a
  step on each beat or on every other), her canvas sliding along behind the floor's dancers; back to
  her place when a video comes, in her place over one in the corner and with reduced motion; the robot and the drawn one dance the routine, nine simple standing moves
  (`shared/dj/dance.ts`, `DANCE_MOVES`), which and in what order following the stretch (`ROUTINES`,
  `moodOf`; a slow song, under 90 BPM by its own tempo,
  the gentle ones), 16 beats each (`moveAt`). The phones have nothing of hers. Gone with 跟着跳
  (Nov 14): the phones' dance pad and its motion sensor, the room's `dance` and `songbeat` (an older
  page's are taken as nothing), the dancers' counts, the floor's combo and its fireworks, the
  meters under the dancers, the recap's best on the beat.
- **The TV's layout** is `tv/Stage.tsx`'s since Dec 21 (the section at the end of this file). Before (Steve on Nov 14): up top, only the song asked for that's up next (`UpNext`,
  `deck/TvDeck.tsx`; the decks, crossfader, build-up meter, the song on the air and the mixer round
  it are gone); a song from YouTube in the middle, big (840 wide), the floor moving to its right
  under the code to scan while one is up next or playing (`has-tube` on the stage; the 3D floor
  lays itself out again to its box); no night's curve at the bottom, the 🔥 count on the right.
- **The speaker** is a big screen, so it has no seat: it talks to the game through
  `RoomEngine.screenAct` (the rooms server passes a screen's game actions there; only games with a
  `screen` handler listen, and a screen can never act for a seat). A screen can't be kicked and
  anyone with the code can open one, so only what the game takes counts as a change (`screen`
  returns whether it took it); anything else costs nothing. The booth takes two: `live` (the music
  started; taken only while waiting; the speaker says it every 3 seconds until the room has heard
  it) and `stats` (stalls, times the sound had to be woken, and seconds played since the last
  report, at most one report per 30 seconds and a minute's worth each, added up in `speaker` for
  the night's recap; kept across sets).

`energy` in the view is the stretch's density (0 to 1); `mix` is what the speaker plays (with
Lyria, it becomes the prompts and config; `ENERGY` in `curve.ts` sets density and brightness).

## Commands (`DjCommand`)

A phone sends a command as a game action: `act({ a: "g", g: { x: "fire" } })`, which
`useRoom().g("fire")` does. The room takes and keeps every command below; the DJ acting on them
comes later (knobs, ❄️ and drops: A4; songs: A5). The phone's controls for the new ones are task
card C4, the big screen's C5 (`docs/codex-tasks/dj/`).

| Command | Who | What the room does |
| --- | --- | --- |
| `fire` | anyone | 🔥, as above. |
| `cold` | anyone | ❄️ (冷场 on the phones, beside 🔥), the other side of 🔥: the latest 40 in `colds`, an `fx` event `cold`. One 🔥 or ❄️ per 300 ms a phone, shared. Light. Both are read by the room (读场, below). |
| `knob` `{ style, value }` | anyone | The player's knob for one of the 12 styles, −1 (less) to 1 (more) on a 0.25 grid; 0 takes it back. Kept in `knobs[pid]`. Light: while a finger drags, send at most one every 250 ms and the last on release. |
| `drop` `{ c? }` | anyone | DROP, pressed in a drop's countdown (the beginner deck, below): counts once a phone, graded by `c`, the phone's estimate of the server's clock (never later than now, never more than a second earlier); the latest 20 that counted in `drops`, an `fx` event `drop` (`data: [1]` when perfect). Anything else is quiet. Light. |
| `pad` `{ pad }`, `charge` `{ n }`, `vote` `{ style }`, `fader` `{ value }` | anyone | The beginner deck, below. |
| `sfx` `{ i }` | anyone, and the speaker (the shared phone's 音效, as the table's: `SHARED_BY`) | One of the sound board's sounds (音效, below): its place in `SFX`. Not after the end; a phone sends one per `SFX_TIMES.gapMs` (600 ms) and the room takes one per `takeMs` (500 ms: the network bunches presses), the same sound once for the room per `roomGapMs` (1.5 s: two people on one sound at once is one). Kept for that in `sfxAt` and `sfxLast` (the latest 20); an `fx` event `sfx` (`data: [i]`). Light. |
| `grid` `{ at, bar, bpm }` | the speaker | Where its bars fall, below. |
| `ask` `{ text, style? }` | anyone | A song described in 2 to 120 characters (one line, invisible characters taken out; an emoji or a Chinese character is one), with a style if they picked one: a `Track` added to `queue` as `queued`, an `fx` event `ask`. One waiting song a player, 12 for the table; more is ignored. |
| `unask` `{ id }` | its player, or the host | Takes back a song while it is `queued` (or `refused`, `failed`); once it is being checked or made it is the song pipeline's. |
| `phase` `{ phase }`, `again` | the host | As above. |
| `live` `{ source }`, `stats` `{ stalls, resets, seconds }` | the speaker | As above. |
| `src` `{ source }` | the speaker | Its music changed hands mid-set (Lyria took over, or the stand-in came back): `source` follows, so every phone shows which DJ plays. Only while music plays, only a real change, at most once a second; the speaker says it again every 3 seconds until the room has it. |
| `mine` `{ on }` | the host, or the speaker | The night on the host's songs, or back to the stand-in (below): `mine` in the view; the speaker switches once it has songs. |
| `pause`, `play` | anyone, or the speaker | The phones' player (Steve on Nov 12: "一键播放，切歌，暂停，上一曲"), below: 暂停 holds the room's music (`deck.paused`, the server time it was held), 播放 carries it on. Only while music plays; again, nothing more. |
| `next`, `prev` | anyone, or the speaker | 切歌: the song playing ends now and the next is on at once (none playing, the one up next now; one coming on already, the one after it goes in on that bar instead); 上一曲: the one before plays again (on the bar of a switch already on its way), the one that was playing and the one up next back first on the 歌单. Not while a switch with a countdown is on its way, nor within `DECK.ctlGapMs` of the room's last (two phones at once skip one song). |
| `songskip` | anyone, or the speaker | An older page's 切歌: the same as `next`. |
| `seek` | anyone, or the speaker | 快退 and 快进 30 秒 (Steve on Nov 18), below: the song playing whole jumps `by` seconds (the phones send -30 or 30; at most `DECK.seekMaxS`), never to before its start; paused, it stays paused there. Since Dec 21 also `to`, a place in it in seconds (the bar dragged). Only while a song plays whole. |
| `len` `{ id, s }` | the speaker | How long the song playing whole is, once YouTube's player (or the file) says: `deck.song.len`, for the bars on the phones and the TV. |
| `dress` `{ id, to?, note?, bday?, sing?, yt? }` | whose song it is, or the speaker for the table's | A song already on the 歌单 dressed: 点给谁, 我来唱 (with its karaoke video), or undressed. |
| `bump` `{ id }` | the host, or the speaker | That song plays next. |
| `redo` `{ id, key? }` | anyone, or the speaker | A song played tonight asked for again, as theirs. |
| `toss` `{ k, n, px, v }` | anyone | 甩表情: `n` faces (1 to 4) of kind `k` (`TOSS_FACES`), from `px` across the phone, thrown `v` hard (both 0 to 1). An `fx` event `toss` (`data: [k, n, px × 100, v × 100]`), counted in `total`, in a singer's `cheers`, and in the meter (`shared/dj/boil.ts`): full, an `fx` event `boil` and `boil` in the view, then 40 s of rest. |
| `first` `{ yt }` or `{ id }` | anyone | 跨年 (below): this player wants a song as the new year's first, one they put forward (`[video id, title, singer]`, word-filtered) or one that is already (its video's id). One vote each; a song nobody wants any more goes; 12 at most. `first.list` in the view. |
| `newyear` `{ key, yt? }` | the speaker | Midnight, as it counted it (`nye2027`, `cny2027`; only near that date, once each): the song on now ends and the new year's first goes in (`first: key` on it): the most wanted, else the next on the 歌单, else the speaker's own (`yt`). `first.done` is the key. |
| `midnight` `{ on }` | anyone (since Dec 24; till then the host) | The countdown on (the default) or off: `first.on`. |
| `here` `{ off }` | anyone | Near a new year: what this phone's clock is ahead of UTC, in minutes. The table's is what most say (`first.off`). |
| `plan` `{ songs, name?, say? }` | anyone, and the shared phone | DJ 配歌 (below): the DJ's list for tonight, `[video id, title, singer]` each (12 at most, checked and word-filtered as a song found on YouTube is; none twice, none heard tonight or waiting), `name` in both languages, and `say`, the DJ's line for it. In place of the one before, whose songs waiting go. One a second a phone; an `fx` `plan`. |
| `unplan` `{ yt? }` | whoever had it picked, the host | One song off the list, or all of it (its songs waiting go too). |
| `tap` `{ on }` | the speaker | It wants a tap (its YouTube player's on the video before it plays with sound, an iPhone's or Safari's, the night's first song; or its own sound stopped, a phone's screen locked or a call), or doesn't any more: `deck.tap`, which the phones pass on. Gone with the song. |
| `still` | a big screen | Since Dec 23: the night's on and this screen plays nothing: its page was opened again (a browser plays no sound till it's pressed), or it takes the place of a TV that went. Taken from the screen that played (the same browser's id) at once, from another only once that one's line has been closed `DECK.goneMs` (8 s); never while one plays. `deck.still`: the music holds where it stopped (`paused`, from the moment the TV's line closed), nothing comes up, the phones' player rests and says to press 接着放. Over with `play` from that screen, or its `grid` (an older page). Since Dec 25 a page opened again says both by itself, a moment apart ("The night opens by itself", below); only one that can't start waits. Since Dec 26 a song somebody had paused before the screen went (`keep`, the room's own) stays paused when one is back; `play` with `press` (a finger on 接着放 there) carries it on. |
| `voice` `{ on }` | anyone (since Dec 24) | 报幕 on the big screen, on (the default) or off: `voice` in the view (below). |
| `dancer` `{ on }` | anyone (Dec 24: beside 视频铺满电视 in everybody's player; till then the host) | The dancer on the big screen (Steve on Nov 18: "需要有个按钮可以关闭模特跳舞"), on (the default) or off: `dancer` in the view; another set keeps it. Off, the big screen lets go of her (her model and its drawing). |
| `closer` | anyone (Jan 1), once in 40 s for the room (`CLOSER`), where the big screen has said she can (`walks`) | 叫她过来: she comes up to the glass. An fx for the big screen, and `closer` (when) in the view, for the phones' key. |
| `wear` | anyone (Jan 1), once in 4 s | 换一套: she puts on the next of what goes with the song, for every song from now on: `wear` in the view, how many times; another set keeps it. |
| `walks` `{ can }` | the speaker (Jan 2) | Whether her films play as video here, so that she can come up to the glass: `walks` in the view; no phone offers 叫她过来 or 换一套 till it says so. |
| `shuffle` `{ on }` | anyone (Dec 24, Steve: "为什么只有我能看到shuffle 和设置，应该所有人都能看到"; till then the host), or the speaker | The 歌单 in a random order (随机) or first come, first played (按顺序, the default): `shuffle` in the view. Another set keeps it. |
| `juke` `{ on }` | the speaker | 点歌模式 (the jukebox, Steve on Nov 5: "关闭 drop ... 当成一个点歌器，播放完一首歌，下一首歌就自动播放"), the booth's only way since Nov 12 ("不需要drop了": on in a new booth, and once in one saved before, `rev` 2). Off (the build-up and DROP, still in the engine) only from the speaker's word, which no page sends: the engine's tests use it, and the big screen switches a booth an older page turned off back on. Another set keeps it. |
| `full` `{ on }` | anyone, or the speaker | The song's video over the whole TV, or back in its corner (the default): `full` in the view. Another set starts in the corner. |
| `dance` `{ bar, n, of }` | anyone | 跟着跳's bar, until Nov 14 when Steve took 跟着跳 out: an older phone's is taken as nothing. |
| `songbeat` `{ id, off, bpm, slow }` | the speaker | Where a whole song's beats fall for 跟着跳, until Nov 14: an older speaker's is taken as nothing, nothing stored. |
| `song` `{ by, id, code, local? }` | the speaker | How a song file sent from a player's phone went (below): an `fx` event `song` for that phone; one the TV had already (`there`, `local` its id): on that player's 歌单 too. |
| `nosong` `{ id, out? }` | the speaker | YouTube won't play a song's video here, getting it ready or as it came on: it comes off that song (`lost`) and another is found by its name (`find`, then `found`), once a song (Dec 22), one to sing up to `singTries` videos in all, and one of the DJ's own choosing (`auto`) makes way for another of its songs (Dec 26); one that had already come on goes back up next, off tonight's record. None found, that one refused too, or a song from another app's playlist: with `out` (YouTube's 101 and 150: it keeps the video to its own site) it plays there (Dec 25, "Songs only YouTube itself plays" below); else up next it plays as the DJ's remix (`ytNo`), on the air it's over. Said again, nothing more. |
| `req` `{ text, song?, yt? }`, `unreq` `{ id }` | the speaker | The shared phone's own 点歌 (below): a song asked for as the table's (`SHARED_BY`), up to the table's 30 (not three); only its own taken back. |

- **Nothing a player types reaches anyone else unchecked.** In a phone's or screen's view, a song's
  `ask` is null for everyone but its player and the host until it has passed the text check
  (`CHECKED`: status `making` or later); a refused song shows only to them, with `why`. The big
  screen is nobody, so it sees what the table sees. Until the song pipeline (A5) exists every song
  stays `queued`: the big screen can show that someone's song is waiting, never what it says.
- **Another set** keeps the night's 🔥 counts, everyone's knobs, the songs, the decks' styles and
  the night's perfect drops; ❄️, drops, pads, the build-up start empty.
- **Quiet** (`api.quiet()`): a command the room turns away (any of them: a 🔥 too soon, a knob
  already where it is, a song too short or one too many, a take-back that isn't allowed, the deck's
  own), or a tap it keeps to add a moment later, sends and stores nothing (the engine's
  `Api.quiet`; the rooms server then writes nothing at all, not even its alarm); what it kept goes
  out with the next change. A light change that moves a game timer still re-arms the alarm, and the
  alarm itself always sets the next one.
- **Knobs of players who left** stay in `knobs` (they may come back): the DJ and the screens count
  only the seats at the table.
- A booth saved before a field existed gets it empty (`norm` in `games/dj.ts`): add new fields the
  same way.

## The speaker

One sound chain on its own AudioContext at 48 kHz with `latencyHint: "playback"` (opened from a
tap, which iPhone and Safari require). **An iPhone's or iPad's runs at the rate the phone plays
at** (`ownRate`, `newContext`; also `lib/primeAudio.ts`; Steve on Nov 14: the shared phone
stuttered): one held at 48 kHz comes out distorted once the phone's sound goes somewhere at another
rate, AirPlay to the TV or Bluetooth (WebKit bugs 258864, 259899); the player resamples the stream.

```
PCM chunks → player (AudioWorklet) → master gain → glue compressor → limiter (−1.5 dB) → speakers
                                                                    ↘ analyser (45–140 Hz, the lights)
```

- **In:** planar Float32 chunks at the stream's rate (48 kHz), any length; the stand-in sends a
  quarter second at a time and keeps 5 seconds waiting. Lyria's chunks (16-bit little-endian
  stereo, interleaved) go through `pcm16ToFloat` (`speaker/pcm.ts`) or `Speaker.pushPcm16`.
- **The player** keeps a 16-second ring. Nothing sounds until 2.5 s are waiting. If it runs dry it
  fades out over the last 40 ms (no click), counts a stall, waits for 1.5 s to build up, fades in.
  `flush` drops what is waiting (a new stream). Too much at once drops the oldest. A stream at
  another rate than the device's is resampled (cubic).
- **Reports**, about 23 a second: at audio time `time` the next frame out is stream frame `pos`;
  `written` frames have arrived; the state (`waiting`, `playing`, `buffering`), stalls, drops.
- **The clock:** `heardFrame()` is the stream frame the speakers sound right now (from the reports
  and the context's output timestamp, smoothed). The beat is `(heardFrame − origin) / 48000 ×
  BPM / 60`, where `origin` is the stream's first downbeat. The stand-in starts every stream on a
  downbeat, at 125 BPM (a beat is exactly 23,040 samples). WebKit's `getOutputTimestamp`
  reports `performanceTime` at another pace than `performance.now()`, so it is used only when the
  two agree.
- **Energy:** the 45–140 Hz band against its own recent loudest, 0 to 1: the lights pulse with the
  kick at any volume.
- **Stopped sound:** an iPhone or iPad stops it when the screen locks or a call comes in; the
  screen then shows one button that wakes it, and any tap on the page does too (one tap is a touch
  and a click: one wake, `WAKE_ONCE_MS`). Stopped means: not running; running while its clock stood
  still for 5 s (nudged at 3: suspend and resume); or its clock running more than 3 % off the page's
  over 8 s (`DRIFT`). A tap wakes it (`resume`), but makes a **fresh sound** instead (`renew` in
  `useBooth.ts`, a new context made inside the tap) when it's an iPhone's stuck "interrupted"
  (WebKit bug 273511: `resume` does nothing), when its clock stood still or drifted, or when a tap
  already woke it and it stopped again. Whichever DJ played goes on into the fresh one from a new
  stream (Lyria starts again by itself), the old one closed; what holds the speaker follows it (the
  sound board's player, a song from a phone carrying on from where the room is, the DJ giving way
  under a YouTube song).
- **An iPhone's one sound** (Dec 24, Steve's iPhone mirrored to a TV: "为什么放一会会自动停下来"): an iPhone or
  iPad gives its sound to one page at a time, YouTube's inside ours too. So while a song's video has it, no
  sound of ours is started: the DJ's own (`speaker.lend`: no nudge, no wake, not called stopped), nor the
  rest of the site's (`lendSound` in `lib/audio/core.ts`, as long as the TV page is up). Before, a tap, the
  window's focus coming back from the video, or the little sound of someone sitting down started one, the
  phone took the sound from the song, and the room took that for a hand on the video and paused.
  `scripts/dj_iphone_sound_check.py` walks it.
- **A song that stops by itself plays on** (`tube.ts`, `on`): paused with no click on the video and nothing
  from the room (a call, another app, a browser saving power), it's asked to play on every second, the room
  none the wiser. A click on the video (`touched`), or a stop within 6 s of playing on (a remote's or a headset's
  key, which no page is told of), is meant: the room pauses. It won't play on (6 s on an iPhone, 45 s elsewhere:
  it may be an ad): the room pauses, and plays on by itself once the page is seen again (a phone unlocked).
  Nothing moving for 45 s with nothing said: loaded again from where it was, twice a song at most.
- **A finger on an iPad's video** (Dec 26, Steve: "视频点了暂停过一会却会自动播放，正常播放的情况下过一会又会暂停"): a page
  nobody has touched yet hasn't the focus on an iPhone or iPad, so a finger on YouTube's page inside it blurs nothing,
  and nor does any after it (seen on Apple's simulators, Dec 31: no `blur`, `document.activeElement` the frame, till the
  page takes the focus back). A pause there was taken for a stop by itself and undone a second later. `TubePlayer` looks
  instead whether the focus has gone in there, every 120 ms, and takes it back. With that known, a stop with no finger is played on twice there before it counts as a headset's key; and
  a video that plays on by itself while the room's on 暂停 (its sound handed back after a call) is held again, unless a
  finger was on it, or it was a stop nobody meant that paused the room. The room's answer to a stop here that comes when
  somebody has pressed the video on again doesn't stop it once more: the room goes on with it (`toldAt`).
- **Quick fingers** (Dec 31; a simulated iPad, pressed twice: the room stood on 暂停, the song played on, and no phone could
  stop it): whatever comes after what, the video ends up where the last finger put it, and the room with it. `tube.ts` goes by
  the player's own words for that (`onStateChange`, `turned`), since a press on and off again is over between two looks a
  tenth of a second apart. One finger does one thing: the first one seen that no word has answered yet is the one that did it
  (`fingers`, `byFinger`; seen up to 130 ms after it lands, so sometimes after its word), and what this page asks the player
  for itself is nobody's (`ask`). So a video played on with a finger, and stopped by the iPad a moment later, plays on; and a
  finger on a video that already stood still plays it, and doesn't pause the room (it did, on the live page: "点了电视那一端
  也不行"). On 暂停 the player is still watched: it plays by a finger's doing, the room goes on; by nobody's, it's held again.
  A video that stands isn't stopped once more, nor one that plays asked to, for the room's sake: that could undo a press
  made right then. `npx tsx scripts/dj_fingers.ts` presses hundreds of screens at once, their words and the room's late, and
  must say none wrong (`phones`, `own`, `desk`, `next`; the page before this: 110 of 400). After any change to how `tube.ts`
  pauses and plays, run it. The stand-in players (`dj_tube.py`, `dj.test.ts`, this one) do what YouTube says of its own: a
  cover asked to pause is paused, one sent to a place plays.
- **One per page** (`useBooth.ts`): the speaker and the stand-in DJ (with what it has recorded)
  live as long as the page, not the screen showing them. When the host closes the booth and opens
  it again, the music comes back without another tap on the TV; a double tap on start makes one
  speaker, not two.

## The stand-in DJ

Six 8-bar sections (`sections.ts`): warm1 and warm2, build1 (a snare roll and a riser before the
drop), peak1 (opens with a crash) and peak2, cool1 (a breakdown, the kick back halfway). Each is
recorded on the device with an OfflineAudioContext (`render.ts`, no tap needed, before anyone
presses start) as exactly 8 bars plus 2 seconds of ring-out, levelled to its own loudness (warm
−19 dB RMS up to peak −15). They're recorded dry: WebKit keeps every offline context that had a
reverb (a convolver, or a loop of delays) in memory for good, 5 to 12 MB a recording, and a night
records one every half minute or so. The speaker adds the room instead (`Speaker.setRoom`): one
reverb on the mix above 350 Hz at 0.12, about as loud as the recordings' own was, for the stand-in
only (Lyria and the host's songs bring their own). A recording that has gone is recorded over by
the next (its memory reused). Recording is kept quick, since the night can't move on until the next
section exists: the drums are recorded once as a kit and played back hit by hit, every sound is
written in a beat before it plays, the first section of every stretch is made before the rest
(`renderOrder`), and a recording that takes over 90 seconds is given up on and asked for again
later. Until the next section is ready the last one plays again. At the end of each section the
next is picked for the phase (`arrange.ts`): the phase's own in turn, from its first when the phase
has just changed, so a change of phase lands on the phrase. The ring-out of one section is laid
over the start of the next. The end of a set fades out over 3 seconds. `heardSection()` says which
section (and so which stretch) the speakers are sounding now: the big screen puts the stretch's
name across the floor the moment the music gets there, not when the host tapped (that can be up to
a phrase, 15 seconds, earlier).

**Songs** (`fake/tracks.ts`, Steve's ask on Nov 1: "it's always the same song"). Every 8 sections
(about two minutes) the night moves on to a new song: the same sections over another chord
progression in A minor (12 of them), with the melody turned its own way. Every part the styles
wrote over Am, F, C, G is moved bar by bar along the A minor scale onto the song's chords, so
everything stays in key and both decks play the same chords at the same time (any two styles
still blend). A song is a number (`trackOf`; 0 is the night as written), recorded as sections of
their own (`sectionOf(style, base, track)`); the next song's sections are recorded while this one
has two sections left, and the night moves on once they are (until then this song plays on). A
song asked for by name gets its number from the name (`trackFor`: the same name, the same remix)
and comes in at the next section once its sections are recorded (`playTrack`).

## The beginner deck (Nov 1: everyone DJs at once)

Steve's ask: beginners can DJ too. His choices: everyone presses at once; effect pads, a build-up
and drop, a pick for the next style, two decks and a crossfader; hints on the screens. The rule
that makes it safe: **everything lands on the beat**, and the room keeps everyone's presses in
order, so nothing a beginner presses can trainwreck.

**The decks.** Deck A and deck B (`DeckState` in `types.ts`, the rules in `games/dj.ts` with the
pure parts in `deck.ts`). The stand-in plays both in step: the same section of the night, frame for
frame on the same bars, each in its own style, and every style at 125 BPM in A minor over the same
four chords (`fake/styles.ts`: the other 11 as kits, house as it was), so any two blend in key and
on the beat (like a game that fits every song to one tempo and key). The speaker's player holds
both and blends them at equal power as they play (`xfade`), so the crossfader answers at once
however far ahead the music waits. A deck that changes style changes at its next section (8 bars),
once that style is recorded; until then it plays on in the style it had. A deck with nothing of
its own yet (B before its first style is recorded) sends nothing: the player plays deck A alone
there, wherever the fader is (never silence), and B comes in on its section's first bar at the
fader's blend; its last section's ring-out fades under A rather than cutting. The section after
the one going out is recorded first. Lyria plays one stream: the fader there blends the two
styles' prompts (C1's presets) instead, a few seconds behind.

| Command | What the room does |
| --- | --- |
| `pad` `{ pad }` | One of the twelve (`PAD_IDS`, in their order on the phones): `echo`, `sweep`, `horn` (气笛, the air horn), `brake`, `siren`, `laser`, `scratch`, `rewind` (those four Steve's ask on Nov 1, for more club sounds), `vinyl`, `bassdrop`, `reverse`, `whistle` (Steve on Nov 2: "more DJ sound effects like airhorn blasts, vinyl record"), while music plays. Over a whole song from YouTube (真歌时间, below) only the pads that are a sound of their own (`OVER_SONG`: `horn`, `siren`, `laser`, `vinyl`, `bassdrop`, `reverse`, `whistle`; Steve on Nov 2: the effects to hype the floor over the song too); the others wait. A hand on a phone's record sends the moves too (`scratch`, `rewind`, `brake`, below). A phone sends one per 600 ms and the room takes one per 500 ms (the network bunches presses), the same pad once for the room per 150 ms (two people on the horn at once is one horn); a move of the music itself (`MOVES`: the brake, a scratch, a rewind) once per 4 s for the room (`brakeAt`) and never while a drop is on its way. Kept in `pads` (latest 12), an `fx` event `pad` (`data: [index in PAD_IDS]`). Light. The speaker plays it from its next beat. Since Nov 13 no phone sends it (the sound board took the pads' place, below); the room and the speaker still take it from a page opened before. |
| `charge` `{ n }` | Taps on the build-up (a phone sends what it has every 250 ms, 8 at most, and a last `0` once its taps stop, so nothing is left waiting). Added a few times a second (`foldMs`), and only then told (quiet in between): 0.03 a tap, never faster than 0.25 a second for the room, falling back 0.12 a second after 1.5 s without a tap (`chargeNow`). Light, except the tap that fills it: that arms the drop and sets its timer, a real change. |
| `vote` `{ style }` | A phone's pick for what plays next (the same again takes it back; one per 300 ms a phone; none while a drop is on its way, which lands on the deck the floor had cued, and the phones show the picks waiting). The most picked (a tie: the one picked last) goes on the deck **off the air** (the one the fader leans away from), unless it's what's on the air. Picks start over whenever the decks swap. |
| `fader` `{ value }` | 0 (all A) to 1 (all B), on a 0.01 grid, only while deck B has a style. Whoever moves it holds it for 1.2 s after their last move (`faderBy`, `faderAt`); the others' moves are quiet till then. A phone sends at most every 120 ms while a finger drags, and the last on release. Light. `mix.weights` follows the decks and the fader (`deckWeights`). |
| `req` `{ text, song?, yt?, to?, note?, bday?, sing?, out? }` | A song asked for by name (below); `to`, `note` and `bday`: 点给谁 and 生日模式, `sing`: 唱歌模式, and from the speaker `auto`: 歌单空了自动续歌 (below): `song`, the song list's id when they picked it from the suggestions (then the list's title and artist, not what was typed); `yt`, its video on YouTube, `[video id, title, channel]`, every field checked (the whole song plays on the big screen after its drop: 真歌时间, below). Together they are the night's **歌单** (playlist; Steve on Nov 2: "很多人点歌要把它们放到一个playlist，可选择随机排序或按顺序"): 30 each (`DECK.reqEach`, waiting or up next; three until Nov 12, Steve: "一个人一次性可以至少点24首歌"), 100 waiting for the table (`reqMax`), a phone's taken once a second, none after the end. First come, first played, but one player's two songs 10 minutes apart (the plan): a player whose song came on the air in the last 10 minutes (`reqOn`) waits behind the others' songs, and alone theirs still plays (`reqOrder`; the phone says why it waits). The host's 随机 (`shuffle`): the next is any of the waiting ones (of the rested players', while there are some). Every phone shows the list (`phone/DeckPad.tsx`, `Playlist`): up next, then the waiting ones in their order; its player or the host takes one out (`unreq`); the big screen says how many more. An `fx` event `req`. |
| `unreq` `{ id }` | Its player, or the host: takes back a song waiting or up next (the next one comes up). One whose remix plays already stays. |
| `import` `{ yt }` | A player: 导入歌单 (below), a YouTube playlist's songs (each `[video id, title, channel]`, checked as a `req` of its own) onto the 歌单 at once, in its order, as many as they have room for (`reqEach`); one a second, as for a song; one chip on the TV. |
| `autonext` `{ on }` | Anyone (since Dec 24): 歌单空了自动续歌 on or off (below; on in a new booth and one saved before). Off: the speaker's pick waiting goes. |
| `cheer` `{ k }` | Anyone at the table while someone sings (唱歌模式, below): 👏 🔥 ❤️ 🎉 (`k` 0 to 3), one per 250 ms a phone, counted on the song, flying up the big screen (`fx` `cheer`, light). |
| `decks` `{ a, b }` (the speaker) | The styles its two decks really sound now (`sounding`; `b` null while B has nothing of its own): a new style plays from its deck's next section once it's recorded. Taken at most once a second; the speaker says it again every 1.5 s until the room has it. |
| `mix` `{ knob, value }` | One of the mixer's four knobs (below; `MIX_KNOBS`: `low`, `mid`, `high`, `filter`) to `value`, −1 to 1 on a 0.05 grid (0: as the music plays), while music plays. Whoever moved it holds it for 1.5 s after their last move (`mixer.knobBy`, `knobAt`); the others' moves are quiet till then. A phone sends at most every 100 ms while a finger drags, and the last on release. Light. |
| `mixfx` `{ fx, on }` | One of the mixer's four effects (`MIX_FX`: `pump`, `gate`, `flange`, `crush`) on or off, while music plays; a phone switches once per 400 ms (`mixAt`, with `mixoff`). Kept in `mixer.fx` with who and when; it goes off by itself a minute on (`MIXER.fxMs`, 32 bars at 125 BPM: the room's timer `mix`). An `fx` event `mix` (`data: [index in MIX_FX, 1 on or 0 off]`). |
| `mixoff` | The whole mixer back to as the music plays, when something is turned or on. An `fx` event `mix` (`data: [-1, 0]`). |

**The drop.** When the build-up fills, the room aims the drop (`aim`): the first bar that's a
multiple of 2 at least 17 beats away on the speaker's bars, the **cue** one beat before it. The
screens count 8, 7 … 1, two beats each (about a second at 125 BPM), then DROP on the cue's beat
(`countdown`): about 8 seconds, Steve's ask on Nov 1, so the whole table can get ready (the early
numbers sit smaller on the TV). The speaker's build-up climbs through the count (the high-pass and
the riser the rest of the way up, the snare roll in eighths, sixteenths in the last two bars). A
press counts from the count's 1 until it reaches the room 120 ms before the bar (so the room's
word reaches the speaker in time; a word that reaches it a moment late lands at once, not a beat
later); before the 1 it's "not yet". A phone judges its own press as the room will, counting 80 ms to get there
(`pressBy`): a press counts until about 280 ms after the cue (people press a moment after they see
DROP), the phone says "now" only while a press still counts, and a press after that is late, not
early. Within a quarter beat of the cue it's
**perfect**, else good (`grade`). At the bar (a room timer) it lands (`last`, the night's
`perfects`): the fader jumps to the deck the drop was for, the build-up and the picks start over.
It swaps to the deck off the air when the floor has **cued** its pick there (`cued`: loaded there,
and the speaker says that deck really plays it; with Lyria, loaded is enough); a pick still
loading shows as such and the drop stays on the deck that's on. Which deck it lands on is decided
when the build-up fills. Nobody pressed: another whole countdown (`reaim`: the next 2-bar line at
least 17 beats on), and that one the DJ drops by itself (`auto`). The end of a set clears it.

**The speaker's bars** (`grid`). The speaker tells the room where its bars fall: bar `bar` of its
stream starts at server time `at` (when it's *heard*), at `bpm`. It compares them with the room's
every second and says them whenever the room's put the next bar more than 0.06 of a beat from where
it hears it (a new stream, its DJ changed, a drift, a stall, a word lost or turned away), at most
every 1.5 s, countdown or not; and every 10 s anyway, which shows the room it's still the speaker.
The room takes the bars from one screen (`gridFrom`, at most once a second), and the speaker's
`stats`, `src` and `decks` only from that screen too; another screen can take over once that one
has said nothing at all for 30 s (`speakerAt`, kept in memory: whatever it says counts, taken or
not). It ignores the same bars within a twentieth of a beat. A drop on its way keeps its bar and
its presses when the same stream is corrected (its time moves with it, except in its last 200 ms:
then it stays put, and the speaker lands it on its own bar anyway); only new bars (a new stream)
start its countdown over. Phones count down on the server's clock (`useRoom().now()`), so every
phone, the TV and what the room hears agree.

**On the speaker** (`deck/driver.ts`, the sounds in `speaker/fx.ts`), every effect at an audio
time on the beat grid (`BoothDj.beatFrame`, `Speaker.timeOfFrame`):

```
deck A ┐                                                               ┌─ echo send (¾ beat, dying away) ─┐
       ├ player (crossfader, brake) → mixer → high-pass (build-up) → low-pass (sweep) ─────────────────┴→ master
deck B ┘                                                                 horn, riser, roll, impact ────────┘
```

- **The drop on the speaker** is one per bar of a stream, however its time is corrected, and the
  speaker holds its fader jump until the room says the drop landed (3 s at most). If the room
  moves that drop to new bars instead (a new stream), the build-up comes back for its countdown.
- **echo:** a bar of the music repeating every ¾ beat, dying away. **sweep:** the music closes
  down to a murmur over a bar and opens over the next. **horn:** the club's three blasts on the
  eighths (bwap, bwap, bwaaap; re-made Nov 2, Steve: "airhorn blasts"): a two-tone can horn, two
  reeds a major third apart (440 and 554 Hz), each three saws ±7 cents apart wobbling at 5.5 Hz,
  driven hard through the horn's bands (1.65 and 3.1 kHz up, under 220 Hz and over 7.2 kHz cut),
  with a rush of air at each blast; each bends up into its note, the long one sags. **siren:** a
  dub siren, a square wave whooping up and down twice a beat for two beats. **laser:** three zaps
  on the sixteenths, each a quick fall from high to low. Each plays from the speaker's next beat;
  one of a kind at a time. The siren, the laser and the whistle went up 14 to 17 dB on Nov 2 (they
  were under the music; the horn and the bass drop set the level).
- **The club pads** (`speaker/club.ts`, Nov 2): **黑胶 vinyl**, two bars of an old record, crackle
  and hiss under the music with the music darker (the sweep's low-pass at 3.4 kHz, so not while a
  sweep runs); **低音炸弹 bass drop**, a sub boom diving from 120 to 32 Hz with a thump, an octave up
  so a TV's speakers carry it; **反向镲 reverse**, a crash played backwards swelling for two beats,
  cut on the beat after next; **口哨 whistle**, a samba whistle, two short blasts and a long trill on
  the eighths. One of each at a time. The air horn bends up into each blast now.
- **The moves of the music itself**, in the player (`player.worklet.js`), each back exactly where
  the stream has got to (the player's own clock never stops): **brake**, the music slows to a stop
  over ¾ of a beat (pitch with it), quiet until the next bar line, back on its downbeat;
  **rewind**, it slows, spins backwards faster and faster (3.5 times) for a beat, fading, quiet
  until the next bar line, back on its downbeat; **scratch**, a hand on the record: the music back
  and forth twice in a beat (up to 2.6 times as fast), the sound cut where it turns, back on the
  next beat. One at a time.
- **The build-up:** the high-pass rises with the charge (the bottom falls away), a noise riser
  climbs, and a snare roll runs on the grid (quarters, eighths, sixteenths as it fills; sixteenths
  in the countdown). **The drop:** at its bar everything lets go at once with a boom, a crash and
  a whoosh, and the crossfader jumps with it. The big screen celebrates when the room says it
  landed: a perfect one with confetti and the names.
- **The phone** (Steve on Nov 12: "把截图2 3功能去掉，不需要drop了，把dance along 放到最下面，手机上点完歌后
  可以直接在玩家手机上一键播放，切歌，暂停，上一曲"): no turntables, mixer, crossfader, build-up, DROP or
  picks any more (they were the phone as a DJ controller, Nov 2), nor the card with the night's
  stretch above them (Steve's next message: "去掉最上面的暖场部分"). At the very top the player
  (`phone/Player.tsx`): what the TV plays and whose (no song: what the DJ plays, the host's song or
  its styles and tempo), what's next, then 上一曲, 暂停 or 播放, 切歌 (keys of 72 px, never grey while
  a song is coming on), under them 快退 and 快进 30 秒 (Nov 18; 48 px, while a song plays whole), the
  video over the whole TV, and the TV's word when it wants a tap. Then
  the song box, 从手机传歌, the 歌单 and the sound board (音效, below; the twelve pads until Nov 13),
  🔥 and ❄️, 弹幕, the host's card (报幕, 弹幕 and the TV's dancer on or off; at the end, 再来一场: its stretches and
  结束这一场 gone on Nov 13); 跟着跳 at the very bottom until Nov 14.
- **The look** (Steve on Dec 2: "在界面美观设计和动画交互上也进行升级"): the player has a record that
  turns while the music plays (still while it's paused), the title coming in when it changes, and the
  card's edge and a few bars lit on the music's beat (`phone/beat.ts`: the speaker's bars for the DJ;
  a whole song's own tempo from its start, as the TV's dancer counts it), so every phone at the table
  pulses with the TV. A song asked for comes into the 歌单 with a little rise; the one up next is lit
  along its edge, a light running across it. On the TV the song up next drops in with its record
  turning, and a song asked for coming on sends a band of the room's light across the screen (the
  video too). With reduced motion: no turning, no pulse, no sweep, fades only.
- **The screens:** the TV shows the song asked for that's up next (the two decks, the fader and the
  rest of the board round it went on Nov 14), who played which sound, and a line (`jukeText`: what
  comes next, 暂停 held, or a floor that's dragging between songs told to ask for a song everyone
  loves). With the build-up and DROP
  on (the engine's tests only), its meter, the countdown, the landed drop and `hintFor`'s hints.

**弹幕** (Steve on Nov 13: "再加一个玩家可以发弹幕的功能，可以推荐几个弹幕表情之类的，也可以自定义";
`shared/dj/danmu.ts`). Every phone has a card under 🔥 and ❄️ (`phone/DanmuPad.tsx`): twelve ready
ones (`DANMU_READY`: emoji and short lines, each screen showing them in its own language) and a line
of one's own (`DANMU.chars`, 24 characters). `say` (`p`, a ready one's number, or `t`, the words):
one per `DANMU.gapMs` (1.5 s) a phone, light (sent at once, stored with the next save), the words
cleaned to one line with the worst ones starred out (`maskDanmu`: slurs and the crudest swearing in
both languages, whatever the spacing or dots; none that's part of an everyday word). The room keeps
the latest `DANMU.keep` (30), numbered; the view has the ones under `DANMU.freshMs` (5 s) old, so a
screen opened later doesn't fly old ones. 派对设置 has its switch (`danmu`, on by default, anyone's
since Dec 24; off, the lines on their way go too, and the phones say they're off); another set keeps
the switch and the count. The big screen (`DanmuLayer.tsx`) flies each new line from the right edge
across everything, the video too, with the sender's face and name: six rows, every line at one
speed (an empty one would cross in 8 s), a row's next line once the last one's tail is in; a flood
waits for a free row, 8 s at most, then is dropped. With reduced motion a line stands at the left,
fading in and out over 4 s.

**音效, the sound board** (Steve on Nov 13: "首先对我的这些音效进行细致的分类…玩家看到的会先是这些分类
进去之后才可以播放音效。把你的音效全部替换掉", and three more he sent: "再加这三个"). Steve's own sound
files took the twelve made-up pads' place: 87 of them in nine kinds (`SFX_CATS` in `shared/dj/sfx.ts`:
DJ 音效, DJ 喊麦, 高潮, 搞笑, 震惊, 失败, 嘲讽, 神曲, and 粗口 · 慎点 for the swearing ones), each with its
name in both languages. Every phone (`phone/SoundBoard.tsx`, last in `DeckPad`) shows the kinds first
(a tile each, 84 px, with its icon and how many); one opens its sounds (two to a row), ‹ 分类 or the
phone's back button goes back to the kinds; a tap sends `sfx` (above), with a small buzz, and the
board's line says who just played what (and who asked for a song). Nothing waits for the beat or
for a song: a sound plays at once over whatever is on, paused or not, a whole song or the DJ.
- **The files:** `site/public/media/sfx/<id>.mp3`, 5.5 MB together (one mono MP3 at 96 kb/s each,
  44.1 kHz, no tags), made by `site/scripts/sfx_make.py` from Steve's folder (`sfx_catalog.py` says
  which file is which sound, its kind, names and where it's cut): silence at the start cut, 20 s at
  most (faded out over 0.8 s), the tail under −60 dB cut, and every one at the same loudness (its loud
  part at −17 dBFS, peaks under −1 dBFS: a quiet clip and a blasting one land alike). The room knows a
  sound by its place in `SFX`, so new ones only go on the end (`tests/dj.test.ts` checks every one has
  its file and no file is left over, the names in both languages, 20 s at most, 8 MB at most for all).
- **No TV on** (`room.screens` 0; Steve on Nov 14: "手机在没有连接电视的时候也可以在自己的手机上播放
  音效"): the board says so and a sound plays on the phone that pressed it (`sfx/here.ts`, through the
  site's own sound, `lib/audio/engine.ts`: quiet when that phone's sound is off); the room still
  takes it, so the others' phones say who played what.
- **The TV** (`sfx/player.ts`, in `TvDj.tsx`; made in the effect that lets it go, not in a memo:
  a page shown again kept one already let go, and the board went silent): fetches every file 3 s
  after its sound is on, one after the other, and keeps them as they came (compressed); a sound is decoded the first time it plays and kept
  decoded while there's room (60 s of sound, about 11 MB; the oldest let go); it goes straight out of the speaker's
  own sound (not through the DJ's chain, so a held room or a song doesn't hold it), four at most at
  once (a fifth stops the oldest, faded). A chip on the TV says who played what in the kind's colour.
- **The old pads** stay in the engine and the speaker (`pad` above, `speaker/fx.ts`, `club.ts`) for a
  page opened before the change; no phone shows them.

**The mixer** (混音台, Steve's ask on Nov 2: pro mixing, to make the music more electronic, with
knobs). One mixer for the table (`MixerState` in `types.ts`), under every phone's deck: anyone
turns or switches anything while music plays, and every phone and the TV show the same.

- **The knobs** (`mix`): 低音 Low, 中音 Mid, 高音 High are the EQ's bands (a low shelf at 200 Hz, a
  peak at 1 kHz, a high shelf at 4 kHz): −1 cuts the band out (−36 dB, a DJ's kill), 1 lifts it
  6 dB (`eqDb`). 滤波 Filter is one knob for two filters: to the left a low-pass closes down to
  300 Hz (darker), to the right a high-pass climbs to 2.5 kHz (thinner), more resonant the further
  it goes (`filterOf`). The speaker moves them at once, with a 30 ms glide.
- **The effects** (`mixfx`), each switched on the speaker's next beat: 泵感 Pump, the music ducks
  on every beat and swells back (as under a sidechained kick); 切片 Gate, the music cut into
  sixteenths to a pattern over the bar (`GATE_STEPS`); 镶边 Flanger, a short delay swept back and
  forth (once every 8 beats) mixed in; 低保真 Lo-fi, a copy at a lower sample rate and bit depth
  mixed in (`dj-crush` in `player.worklet.js`). Each goes off by itself a minute on, so nobody
  leaves the night crushed by accident.
- **Back to normal:** a drop puts the knobs back to 0 on its bar (it hits whole; the effects stay
  on); the end of a set puts everything back; `mixoff` (复位 Reset on a phone) does it any time.
- **On the speaker** (`speaker/mixer.ts`, `MixerChain`): between the player and the deck's own
  effects, so it shapes whatever plays (the stand-in, Lyria, the host's songs, a clip):

  ```
  player → EQ → low-pass → high-pass → (music + lo-fi copy) → (music + flanger) → pump → gate → high-pass (build-up) …
  ```

  The driver (`deck/driver.ts`, `mix`) turns the knobs at once (a drop's bar sets them back
  itself), switches the effects at the next beat (`nextBeat`), and writes the pump's ducks and
  the gate's sixteenths 1.5 s ahead, beat by beat on the speaker's grid, so they stay on the beat
  however late the room's word arrives; a new stream starts them over on its own beats.
- **The screens:** a phone has 混音台 under its deck: the four knobs as sliders (0 in the middle,
  snapping to it close by; one somebody else holds shows who), the four effects as switches, and
  复位. The TV shows the mixer under the build-up's meter while anything is turned or on (the knobs
  turned as bars, the effects lit), and who switched what with the pads' names.

**Songs asked for by name** (`req`, Steve's ask on Nov 1: "players type the song they want, and it's
remixed into the next track"; his choice: a new song in that song's style, not the song itself).
The booth can't have the whole song (someone's recording): the DJ makes the next track in its
style, named for whoever asked, and since Nov 2 plays the whole song from YouTube first (below). A phone types a song or an
artist and gets suggestions from the site's song list (`src/data/songs.ts`, loaded the first time
someone types: it's big). The room works out the style (`requests.ts` `styleForRequest`: words that
name a genre or an artist first, then the list's language and kinds, then the script the name is
written in) and the stand-in's song for the remix (`trackFor`). The requests wait in `reqs`; the
oldest goes **up next** (`up`) once music plays and no drop is on its way: its style goes on the
deck off the air, the picks wait for it (they're quiet), and the deck is loaded for it even in the
style on the air (`loaded`: its remix is a new song). The next drop onto that deck (or the fader
across the middle) puts it on the air (`now`, named on the screens for 90 s, or until the decks
swap away or the next one plays); the speaker plays its remix from the stand-in's next section. If
the table hasn't dropped into it 40 s after it went up, the DJ starts the countdown itself (an
`auto` drop: anyone can still press for a grade), once that deck really plays it (else 5 s later).
A drop that didn't go into it (its deck was still loading) gives it another 40 s. The end of a set
puts the one up next back at the front of the line; another set keeps the line. What shows: a song
picked from the list shows its title and artist to everyone (they're the list's); a name typed in
only to its player and the host: the others, and the big screen, see that a song was asked for
(`ReqView.text` null). Nothing a player types reaches the big screen unchecked.

**点给谁 and 生日模式** (Steve on Dec 2). Under the song being asked for, a phone can say who it's
for and a line to them (`phone/GiftFields.tsx`: both left out if they like; ready lines, and 🎂 生日歌).
The room keeps them on the request, one line each, cut at `GIFT.to` and `GIFT.note` characters and
through the 弹幕 word filter (`maskDanmu`); `bday` from the 🎂, or from a line that says 生日 or
birthday (`BDAY_WORDS`). Unlike a typed song name they're for everyone, the big screen too: the
point is to show them. The big screen's 报幕 says them (下面这首来自 Mia，祝 Steve 生日快乐); its up
next says who it's for; when it comes on the air (`now`) the big screen shows a card over everything
for 9 seconds (`GiftCard.tsx`: who asked, who it's for, the line, the song if it shows; after a
drop's party, if a drop brought it), and a birthday song adds the cake, 生日快乐 and confetti. Every
phone's player shows who the song on the air is for and the line, and a birthday song lights a
祝 … 生日快乐 banner on every phone while it plays. With reduced motion the card only fades.

**唱歌模式** (Steve on Dec 2). A phone's 我要唱 switch on the 点歌 form (kept on for its next songs,
in the browser) asks YouTube for the song's karaoke video, its lyrics on it: a Chinese name with KTV,
any other with karaoke (`phone/youtube.ts` `karaoke`; the same search, the same cost), and sends the
song with `sing` (only with a video: the DJ's remix has no words). Up next says who sings it; the
报幕 calls them up (下面有请 Mia 演唱). When it plays, the room puts its video over the whole TV
(`full`, marked on the song: back in its corner after, unless a phone moved it meanwhile; the music
stopping puts it back too). The big screen names the singer in its corner with the cheers counted
(`SingLayer.tsx`); the dancer goes up to the top right, small, and the 弹幕 keep to the top, off the
lyrics. Every other phone's player has four cheers, 👏 鼓掌 🔥 好听 ❤️ 爱了 🎉 安可 (`cheer` `{ k }`,
CHEER: one per 250 ms a phone, not while paused, only while someone sings), each flying up the big
screen's right side (an `fx` event `cheer`, light) and counted on the song (`song.cheers`); the
singer's phone says the lyrics are on the TV and counts them. When it ends (or is skipped) the room
keeps who sang it and the count (`sung`), and the big screen says 唱完了 for 5 s. Timed lyrics of
our own would need a paid licence (Steve's to decide); the karaoke videos carry their own. With
reduced motion the cheers don't fly (the count goes up), and nothing slides.

**KTV 模式** (Dec 25). Steve at his party, of the phone's 点歌 page: "应该也要有一个KTV 模式这样搜索的每首歌都是ktv用的，如果没有搜到的话你要告诉用户没有找到ktv
版本只能原版". A switch under the search box, on that phone, for that table's night (`useAsk`'s `ktv`, kept by the table's
code). On:

* Every song asked for goes on the 歌单 in its KTV version, theirs to sing (`sing`, so its video is over the whole TV with
  their name on it). `ytKtv` (`phone/youtube.ts`): one search (the song, its singer and KTV, or karaoke for one that isn't
  Chinese), and of what it finds a video that says it's made to be sung to (`isKaraoke`: its title or its channel; one song, not
  an hour of them) and has the song's name on it, the singer's first. YouTube always finds something: none of it that, and
  there's none.
* None, and the original plays, sung over; the card after a song's tap says 没找到 KTV 版，只有原版 first. The day's searches
  used up, or no connection: the original too, and which (`NO_KTV`). 我来唱 on any song goes the same way (before, it took
  whatever came first).
* A name typed that the site's list hasn't: YouTube is searched for versions to sing to, and only those are listed; none, it's
  said over the originals, and a tap on one searches no more (`Pick.ktv`). A song shared from another app is asked for in its
  KTV version at once; a pasted YouTube link plays as it is; a playlist from another app comes as `sing`, and the speaker
  finds each one's KTV version as it's up next (`find.ts`), or its original.
* A song on the 歌单 already in its original (the DJ's own pick, say) can still be asked for to sing.
* Now and then YouTube's player refuses a video the Data API and oEmbed both call playable (error 150): its owner keeps it to
  YouTube's own site or from this country, or YouTube is wary of the line the screen is on ("this content isn't available":
  the cloud machine our tests run on gets that for any song, for minutes at a time, which is how the first one tried live
  failed). So the big screen tries the song's next version, `DECK.singTries` videos in all, the original last (`tries`, `find.ts`, `REFUSED` in `out.ts`), and only
  then opens it on YouTube. They're all from the one search, which looks at 12 videos instead of 6 for the same price.
* A song nobody asked for (`auto`: the one that opens the night, 自动续歌, the DJ's list) that YouTube won't play here is dropped
  for another of the DJ's (`nosong`): no search, no 去 YouTube 放 page. Four refused in a row, and the DJ picks no more till one
  plays (`REFUSALS`, `out.ts`).
* 唱完了 and its applause only for a song that was on for 20 seconds (`DECK.sungMs`): one that wouldn't play had some too.
* It costs one of the day's searches a song (the rooms server keeps each answer). To do: the KTV versions of our own party
  songs, found once and kept with them, so the songs people sing most cost nothing.
* `scripts/dj_ktv_check.py [zh|en] [--axe]`; what counts as a KTV version, `tests/dj-party.test.ts`.

**照片墙** (Steve on Dec 2). A phone's 照片上墙 (`phone/SendPhotos.tsx`, under 从手机传歌; while a big
screen is on) takes a photo or picks a few (six at once), makes each smaller there (1280 px at most,
a JPEG) and sends it in pieces through the table like a song file (songwire.ts, `type` image/jpeg:
the rooms server checks it, says whose it is and keeps nothing). The big screen puts it back
together (`PhotoWall.tsx`), keeps it on its page for the night (40 at most, never anywhere else),
shows it big as a polaroid with a flash and its sender's name for 7 s (over a song's video filling
the TV: smaller, in the corner), then in a little fanned stack of the latest three on the right, and
tells the room (`photo` `{ by }`, from the speaker, for a player at the table): `deck.photos` counts
each player's, and their phone says how many of theirs are on the wall. With reduced motion: no
flash, no flight, a fade.

**今晚回顾海报** (Steve on Dec 2). When the set is over the TV's end card is the night as a poster
(`Poster.tsx`, numbers from `poster.ts` `posterOf`): the day, the songs that played and the minutes of
music, 🔥, the cheers (or the photos, with no singing), tonight's 麦霸 (the singer the table cheered
most, all they sang together: the room keeps each sung song's cheers on the night's list as it ends,
`heard[].cheers`), the 点歌王 (the most songs asked for that played, two or more; the TV's own picks
not counted) and who had a birthday song; on its right the wall's latest five photos as polaroids
dropping in one by one (with none, the recap's lines). The logo, the card to scan and 我的歌 step
aside while it's up. Every phone's recap has 存下今晚的海报 (`phone/PosterSave.tsx`): the same
numbers drawn as a picture (1080 × 1350) on the phone, with the photos that phone put on the wall
(kept on its page, never anywhere else), shared with the phone's own share sheet where it has one,
else downloaded. With reduced motion: fades only.

**导入歌单** (Steve on Dec 2). A YouTube playlist's link pasted in the 点歌 box (…/playlist?list=, or a
link with `list=` and no video in it; not a mix YouTube made for one person) shows its songs that can
play on the TV instead of a search (`phone/ImportList.tsx`; the rooms server's `/yt/list`: the
playlist's name and its first 50 videos, public or unlisted and embeddable, three calls of the Data
API, a unit each, cached an hour). The first ones the player has room for are ticked; 加进歌单 sends
them with `import`, theirs, in the playlist's order. Without YouTube's key it says importing needs
it; a private or gone playlist, and a day's lookups used up, are said too. A 网易云音乐, QQ 音乐 or
Spotify playlist works the same way (Steve on Dec 2: "上两个可以先做"): its link, or the app's share
text with the link in it (`shared/dj/playlists.ts` `listLinkOf`; a share link is followed by the rooms
server, only to the app's own hosts), shows the first 50 songs' names and singers (`/yt/other`,
`worker/playlists.ts`: the apps' own web pages' unpublished interfaces and Spotify's embed page, no
key and no cost, and any of them can stop working; Spotify's official interface no longer reads other
people's playlists for an app like this one, and needs Premium). 加进歌单 sends `import` `{ from,
names }`: each song by name, word-filtered (the 弹幕's filter) and for the whole table, its video
still to find (`find`). Once it's up next, the speaker searches YouTube for it by its name and singer
(`party/dj/find.ts`, one search a song that plays) and says what it found (`found` `{ id, yt? }`); the
room waits `DECK.findMs` (8 s) for that before its switch, then it plays whole, or as the DJ's remix
with nothing found. A word that comes after its switch has started is let go.

**One song's link, or an app's share text of one** (Dec 22; Dec 24, Steve: "Spotify的链接放进来也听不了？"): its name
and singer from the text itself (`sharedSong`) or the app's page (`/yt/other`), and it's on the 歌单 as soon as
its video's found, nothing more to tap; a YouTube link too. It's looked for by its name and its first singer
(`wordsOf`), and only a video with that name on it is its (`namesSong`): the singer's other songs come under
it, never in its place. 网易云 stars out a rude word of a name ("**** The World", in its own interface too): the
word is left out of the search and is any word in the match. None that can play here: why, by the ones the
search left out (`/yt/search`'s `out`: only for signed-in adults, not in Canada …), and a button to where a
phone sends the song's file. A song by name on an imported 歌单 prefers a video with its name on it too.

**歌单空了自动续歌** (Steve on Dec 2; since Dec 21 from our own party songs first, `pickKnown`, whose
videos are known: no search; and not while the DJ has a list for tonight, DJ 配歌 at the end). When the 歌单 runs out while the night plays (a song asked for
heard tonight already: the DJ opens the night; not on a night of the host's own songs, not while
paused), the screen playing the night's sound picks the next song like tonight's from the site's
song list (`shared/dj/autonext.ts` `pickNext`: the language most of tonight's songs were in, else
the screen's; singers heard lately first, never the one just heard twice in a row; then the songs
that were on the charts, the same kinds, the same years; a little chance among the best dozen;
never one heard tonight), finds its video with one YouTube search (`party/dj/autonext.ts`) and
sends it as the table's (`req` with `auto`, from the speaker only, with a video, one at a time). It
goes up next while the song on now plays, so it's ready when that one ends. Every song asked for goes
before it, 随机 too: one asked for while it's up next takes its place, and it waits after. The
screens call it DJ 猜你喜欢 (no "点了一首歌" chip; the 报幕 says 下面这首，DJ 猜你们会喜欢). `autonext` in 派对设置
turns it off. A search that finds nothing waits for the next song heard.

**The whole song, from YouTube** (Nov 2: Steve first asked for the song itself, not just its remix;
then, since Apple's terms keep its 30-second previews to promoting the songs, "换成 YouTube 放整首").
A phone finds a song's video on YouTube (`phone/youtube.ts`, through the rooms server:
`worker/youtube.ts`): a pasted link (any kind: watch, youtu.be, shorts, music.youtube.com) by its
id, its title and channel from YouTube's oEmbed, no key needed; or a search, once the owner has set
`YOUTUBE_API_KEY` in Cloudflare (six embeddable videos, cached a week at the edge; `{ nokey }`
without a key, or with one that can't search; `{ quota }` once the key's day is used up).

- **Searching spends the key's day** (a search is a hundredth of it): the phone searches YouTube
  as you type only when the site's song list has nothing for what's typed (900 ms after the typing
  stops); a song picked from the list is searched once, when it's sent (its title and artist; three
  seconds at most), and the same song again costs nothing at the edge.
- **No video found** (no key, the day used up, nothing found or too slow) and the song doesn't go
  in yet (Steve on Nov 4: a song picked from the list played as the remix, not the song): the phone
  asks for its link (`NeedLink` in `phone/DeckPad.tsx`), says why, has a button that opens
  YouTube's own search for it (its app, on a phone that has it), a box for the link copied there
  (a 粘贴 button reads it off the clipboard where the browser lets it), looked up as it's pasted;
  with it, the song goes in by its name with the video (`req` `{ song, text, yt }`); or 不用链接 sends
  it as the DJ's remix alone, or the box is closed.
- The request carries `yt` (the video) and `ytT` (its title on YouTube); a found song's name shows
  only to its player and the host, as a typed one's does (the big screen's deck board says a song
  was asked for, until its player shows it).

**On the big screen** (`TubePlayer.tsx`, `tube.ts`; Steve on Nov 4: the video took seconds to load
after the drop, and the two didn't meet). One YouTube player for the page (youtube-nocookie), made
the first time a song from YouTube is up next and kept all night; YouTube's IFrame API loads as
soon as one is asked for.

- **Up next** (`up` with `yt`): it waits in sight in a corner of the TV (top right, under the code
  to scan), loaded, its start buffered: played muted until its own picture moves (an ad YouTube
  shows first plays out there, muted), then held at 0:00 with its sound back on. The note under it
  says how ready it is.
- **Its drop:** once someone has pressed in time, or the DJ drops it itself (a drop into the deck
  the song's on: `drop.to` off the air), the TV knows it starts on that drop's bar, at the moment
  the speaker plays the bar (from its own beat, `barTime`, not the room's clock): the video rolls in
  muted a little ahead (what it took to start the last few times, plus 0.12 s: a tenth of a second
  or so of the song's very start goes by unheard) and its sound comes on on the bar; the speaker
  lets go on that bar (`Speaker.giveWay` from an audio time, 0.12 s, after everything else, so the
  lights still read the music), the drop's boom, crash and whoosh ringing on over the song's start
  through the pads' own way out (`overSong`). A drop on its way that nobody has pressed in time yet
  rolls the video muted just before its bar anyway (`expect`): a press that reaches the TV a moment
  before the bar (as they do) still starts it right on the bar; no press, it's held at its start
  again 0.7 s after the bar. The player stays in its corner once the song is heard (or the room
  says it plays), over the whole TV while `full` is on; the drop's celebration goes up top, with no
  style named.
- **What a browser allows:** Chrome lets it start with sound once the page has had a tap or a key (`Tube.again`). Safari,
  and every browser on an iPhone or iPad, wants one tap on the video itself first (`tapFirst`):
  ready in its corner, the note asks for it (it plays a moment, then is held at its start again);
  after one tap the same player starts every song by itself all night. A song that won't start by
  itself (untapped, or the browser said no) asks for a tap on the video, big, and the DJ plays on
  meanwhile, never silence; when it's heard, the DJ gives way. It waits under YouTube's own cover of the song, its play
  button in the middle (`wait`: cued, from where the room is), not held paused where the browser stopped it: on an iPad
  that was a black picture a tap didn't start (Dec 26). The word that Safari stopped it may come only after the player has
  said that it plays, with its sound on (the simulators show those few milliseconds; on a slow iPad they're longer): heard for
  the first time and stopped within 2.5 s with no finger on it is that too, not a song somebody paused (`firstAt`; till Dec 31
  it stood black for six seconds then, and the room went on 暂停). Nothing but a finger starts a cover: YouTube's player
  *plays* a cued video that's sent to a place, an iPad stops that, and it's the black picture again. So 暂停 and 播放 on a phone
  leave it as it is, to start where it was to and not where the room's clock has got to over it, and a phone's jump only moves
  where it'll start (`goTo`, cued anew). If it's black after all, its cover's back 2.5 s later (`COVER_MS`). A finger that
  comes while the first song is still getting going, muted, is that tap already. A tap that only brings up the player's buttons has still let it
  play: 0.7 s later it's asked to. Another song put on meanwhile shows its own cover at once, without a try that would only
  stop too (`refused`), and an iPhone or iPad that stopped one today isn't tried again for 12 hours (`changle.dj.tap`).
  Till the tap the song's clock stands (`usePlace`).
- **Can't be played here** (YouTube's error: removed, private, kept from this country, or its owner
  keeps it on YouTube), getting it ready or as it comes on: the speaker says `nosong`, the room takes
  the video off the song and has the speaker find another by its name (Dec 22; `lost`, `find`), once a
  song. With a song on, that's between the two (one player, one video), the quiet switch on its way:
  the switch is called off, the DJ plays on, and it goes in as soon as the other video's found. None
  found: it plays as the DJ's remix (`ytNo`). Two found that YouTube refuses as well, and it isn't the
  videos: no more are looked for on this screen till one plays (`lostN`; a search is the whole site's).
  Till then four of the party songs weren't playable in
  Canada and came on as a remix, or not at all.

When the drop into it lands, **真歌时间**: the room sets `song` (the video, whose it is, and `at`, the
drop's bar). The deck waits: no build-up, no fader, none of the pads that work the music (the room
turns them away; the phones say why and show who it's for); a drop that was due waits for it. The
pads that are a sound of their own still play (`OVER_SONG`): the speaker plays them at once (the
DJ's beat isn't the song's) at a club tempo, through their own way out past the fade, under its own
ceiling, which takes over as the DJ fades and hands back as it returns. When it ends (or can't be
played), the big screen says `songdone` and the DJ comes back over three seconds, the remix in its
style carrying on; anyone skips it from their phone (`next`); 12 minutes of it at most (the timer
`song`, which a pause stops). Then the DJ has its turn (Steve: "歌和 DJ 轮流"): the next song on the 歌单, up
next already, waits at least a minute (`DECK.songGapMs`) before the DJ drops into it by itself; the
table can build up and drop sooner. A big screen opened again mid-song picks the song up where the
room is. `song.at` follows the video (Dec 22): an ad before it or in it, or a slow start, holds the
video back, and the speaker says when the song really started (`place`, once they're 0.6 s apart), so
the phones' bar, what comes next and the floor's beat are right; a jump (`seek`) sends the video to
the place itself. The video plays in the same corner it waited in (Steve on Nov 5: the floor and the coach in
sight), over the whole TV while `full` is on (anyone's switch on their phone: `full`). On an iPhone
or iPad as the speaker (`device.ts`; Steve on Nov 14, the shared phone reloaded as the video went over
the TV or the next song came on) the player stays 640 by 360 inside and is drawn to its corner or the
whole TV, so YouTube streams one picture size, up to 1080p, and loads nothing again when it goes over
the TV; the booth's 3D is drawn at one pixel per point there. The shared phone's 点歌 and 音效 sheets
load a few seconds in (a page that first asks for one of its files after the site was updated reloads
itself, `lib/freshness.ts`, the music with it).

**点歌模式** (`juke`, Nov 5; the booth's only way since Nov 12): no build-up, no DROP and no picks (the room turns
`charge`, `vote` and DROP on its switch away; the phones and the big screen show the mode instead).
A song asked for goes up next as always, and `DECK.jukeWaitMs` later (a moment for the big screen to
get it ready) the DJ's switch into it is set on the first bar `DECK.jukeBeats` beats on: an auto drop
with `quiet` (no countdown, no boom, no build-up on the speaker, no celebration; `last.quiet` when
it lands), into the deck off the air without waiting for the DJ to have the song's style (it plays
whole, the DJ quiet under it). A song asked for while one plays waits for it to end, and is on that very
moment (`straight` in `games/dj.ts`; Steve on Dec 24: "我要每首歌结束后就自动放下一首歌，不需要停顿"; till then about
5 seconds of DJ between the two, which an iPhone as the TV played as silence). The big screen doesn't wait
to hear of it: the moment a video ends it goes on with the one up next (`Tube`'s `next`), its sound on from
its first moment, so what's left between them is YouTube's own second or so of loading; the room, told the
first is over (`songdone`, said again every 4 s while the room still has it on), puts the same one on and
finds it going. An ad before it is muted within 0.7 s, and the
song starts over after it. A browser that won't start it with its sound up (nothing in 3.5 s, or it says so) gets it
muted till its picture moves, as the night's first song, and so from then on. The DJ still comes
between two (`DECK.jukeGapMs`, then a switch as above) when the next one's video isn't known yet or the last
one never played, and at midnight. 报幕 is said over the new song's first moments, its sound down under the
voice; 唱完了 (唱歌模式) goes small to the top while the next one plays. With none waiting the DJ plays on. A song with no video (the DJ's
remix) still waits for the DJ's deck to have its style. The speaker's clip player (`clip/clip.ts`, a clip on the drop's bar over the deck's drums)
has no source now: Apple's previews are gone.

**The phones' player** (Steve on Nov 12: "手机上点完歌后可以直接在玩家手机上一键播放，切歌，暂停，上一曲"),
anyone at the table's and the shared phone's. **暂停** (`pause`) holds the room's music: `deck.paused`
is when; the big screen pauses the song's video where it is (`Tube.pause`) and the DJ gives way too,
so nothing sounds; nothing comes up next (the timer `req` waits) and the song's 12 minutes stop; a
switch already on its way still lands (the speaker has it on its bar), its song held from its start.
The pads that work the music wait; the ones that are a sound of their own still play. **播放**
(`play`) carries it on: the song's `at` moves on by the time it was held, so the big screen plays it
on from where it stopped (one it hadn't started yet, from where the room says it is), the DJ back
unless the song plays on, and what's up next comes up a moment later. **切歌** (`next`, or an older
page's `songskip`): the song playing ends now and the next is on at once; none playing, the one up
next is on at once too; nothing up next, the DJ plays on. **上一曲** (`prev`): the song before the one playing
(none playing: the last one played, `heard`) is put up next again (a new id) and comes on the same
way; the one that was playing (a new id) and the one that was up next go back on the 歌单 first,
marked `back` (`reqOrder` puts them first, 随机 or not), so they come after it as they did; `heard`
steps back with them, so each song is on the night's list once. A song coming on already (点歌模式's
quiet switch, its bar set on the speaker): 切歌 skips it too and puts the one after it in on that bar
(none after it: the switch goes to the DJ), 上一曲 puts the last one played in on it, the coming one
back first on the 歌单 (Steve on Nov 12, "播放下一首全程没办法使用": the keys were grey while a switch
was on its way, and one stuck there kept them grey). A switch with a countdown is turned away, and
any of them within `DECK.ctlGapMs` (1.5 s) of the room's last, so two phones pressing at once skip
one song. Every one of them clears a pause. The end of the set clears it too. **快退 and 快进 30 秒**
(`seek`, Steve on Nov 18: "手机控制端也要有一个快进和快退30秒的功能"): the song playing whole jumps `by`
seconds: its `at` moves so the room is that much further in (or back, never to before its start),
its 12 minutes counted from there; paused, it stays paused there and 播放 carries it on from there.
The big screen's video jumps as far as the room's place moved (`Tube.jump`, from where the video is:
an ad that put it behind the room's clock doesn't add to the jump; 播放's move of `at` isn't a
jump); a song file from a phone plays on from the room's new place (`PhoneSong`); past its end, the
song ends as it would have. Each press is a jump (two phones at once: two). **A quiet switch
keeps its moment:** new bars from the speaker don't put it off (the countdown's do: they start it
over); a phone whose sound had stopped kept sending bars that drifted with the clock, so the
switch was put off for good. The speaker doesn't send its bars while its clock stands still either.
**The tap:** an iPhone's or Safari's YouTube player wants one tap on the video before it plays with
sound (the night's first song), or the big screen's own sound stopped (a phone's screen locked, a
call: 声音停了); the big screen says so (`tap`), the phones show it under their player, and the shared
phone's 点歌 sheet closes so the tap lands. Any tap on the big screen's page wakes a stopped sound,
not only its button.

**The shared phone** (公用手机, Steve on Nov 11: "公用手机（投屏电视）另外进入这个页面之后手机自动旋转屏幕到
横屏，直接开始播放音乐，并且这个手机是可以在YouTube上点歌的"): one phone everyone shares, its screen
mirrored to the TV, is the speaker. On a phone, the game's card offers it first (`home/GameSheet.tsx`:
公用手机（投屏电视）; on a computer, 这台电脑当音箱). Its one tap wakes the sound (`lib/primeAudio.ts`: an
iPhone lets a page make sound only inside a tap; the speaker takes that context), asks for full
screen and sideways where a page may (Android; an iPhone can't be turned by a page) and opens the
booth, which starts the music with no other tap (点歌模式: nobody needs to be at the table). (The booth opened at its own address starts by itself too, since Dec 25: below.) On any speaker, a 点歌
button at the right edge, in the page's own pixels (`SharedPhone.tsx`), opens a sheet with the phones'
own player, song box and playlist (`SharedSongs.tsx`, `phone/Player.tsx`, `phone/DeckPad.tsx`), and
under it (Steve on Nov 14: "点歌按钮的下面也设置一个音效按钮") an 音效 button opening the phones' sound
board (`SharedSounds.tsx`; the `sfx` action, below), playing here at once: on the TV when the phone
is shown there, from the phone itself when it isn't. The room takes them from the speaker only
(another screen with the code can't) as the table's,
`SHARED_BY` (`~shared`), named 公用手机 / Shared phone wherever the booth says who asked
(`names.ts`): up to the table's 30, its own taken back, 暂停, 播放, 切歌, 上一曲, 快退 and 快进, 随机 switched, the
video over the whole TV. Everyone reads its songs' names (they were typed on the
screen everyone watches). A phone held upright on the booth is asked to turn sideways (the TV shows
the phone as it's held): how, for an iPhone (Portrait Orientation Lock) or not (Auto-rotate), or
keep it upright.

## A night of the host's songs (`local`, Nov 2)

Steve's ask: "can I connect Apple Music, like rekordbox does". Apple only lets the DJ apps it has
deals with mix its songs (rekordbox, Serato, djay, Engine DJ), and MusicKit can't put effects on
them; so the booth plays the host's own song files instead (bought ones, CD rips: not a music
app's protected downloads), on the big screen's computer. Nothing is uploaded: the files stay
there, and only their names reach the room.

**On the TV** (`local/LocalPanel.tsx`): 我的歌, files or a folder (or dropped in). Each is decoded
once at 22,050 Hz and listened to (`local/beats.ts` `analyzeSong`): its tempo (the onsets, the low
end counted more, a rough period from how they repeat, then every tempo and phase near it tried
against the whole song: within a hundredth of a beat a minute on the checks' songs, a few ms per
beat), its first downbeat (the beat of four the low end hits hardest), its loud part (`cue`: the
first 8 bars nearly as loud as the loudest 8, on a 4-bar line from the first downbeat when one is
loud too, leaving 40 s), where it stops being worth playing (`end`) and how clear its beat is
(`sure`). Named from its tags (an MP3's ID3, an M4A's iTunes tags) or its file name ("Artist -
Title"). 200 songs at most, 45 s to 15 minutes each. 用我的歌放 makes the night theirs: the host's
wish is the room's (`mine`, from the TV's 我的歌 or the host's phone, below; kept with the next set),
and the speaker, once it has songs, says so as the source (`live`/`src` with `local`); the stand-in
comes back with 换回试音版 DJ.

**From the phones** (Nov 2, Steve: "this should work on the phone too", the host's phone; since
Nov 13 everyone's: "要允许所有玩家都可以上传自己的歌上去，不仅是host", and the host's 我的歌 card with
its switch to them gone from the phone). Under the song box on every phone, 从手机传歌
(`phone/SendSongs.tsx`): songs on the phone sent to the TV, each going on the sender's 歌单 the
moment the TV has it, played whole when its turn comes (below). A file goes in pieces over the
phone's own line to the table, as binary messages (`shared/dj/songwire.ts`: "SONG", the header's
length, a JSON header `{ id, i, n, size, name, type }`, 256 KB of the file; 200 MB a file at most
since Dec 22):
the rooms server takes them from anyone seated at a DJ booth, 300 MB a minute a phone at most,
checks each (its length right for where it falls in the file), marks it as theirs (`by`, never the
phone's word) and passes it straight on to the big screens; it keeps nothing. The TV puts the file
back together (six at a time at most; one that goes quiet for a minute is given up on), says back every
few pieces how far it's got (`encodeGot`: the phone stays at most 16 pieces ahead), keeps it (2 GB a night;
and since Dec 22 in the TV's browser for a week, `local/shelf.ts`: 3 GB, 200 files, so a page opened again
still has them), listens to it like one chosen on its own computer, and keeps whose it is (`LocalSong.by`).
A video (since Dec 22; 5 s to 30 minutes) plays with its picture in the middle (`PhoneVideo.tsx`; its own
sound, or where the browser wants a tap first, muted with its sound from `PhoneSong`): `deck.song.video`; then it tells the room how it went (`song` `{ by, id, code, local? }`,
`SONG_SENT`: added, not a sound file, too short, too long, can't be played, no room, already
there) and the room tells that phone (an `fx` event `song`, `data: [code, the file's number]`). The
phone sends one file at a time, a megabyte waiting on its line at most and under the table's
minute, and says each one's word back (on the playlist; or that the line dropped, or the TV didn't
answer in 90 s). A song's name comes from its file: the room stars out the worst words in it, as in
弹幕's (`maskDanmu`).

**The room** (`games/dj.ts`): the speaker's list as `crate` (`{ x: "crate", songs: [id, title,
artist, bpm, seconds, the phone that sent it or ""][] }`, once a second at most, from the speaker;
kept with the next set too; a song new to it from a phone at the table goes on that player's 歌单
at once, their 30 counted, no second's gap; a song the list no longer has leaves the 歌单, and one
playing whole ends),
fetched by the phones over HTTP (`GET /room/CODE/data`: it's big, so it doesn't come with every
view; the view has `crateN` and `crateV`, and `onDecks`, the two songs on the decks by name). On a
night of them (`deck.local`) each deck has one of the songs (`deck.songs`): the one on the air
keeps its own, and the deck off the air the next, one not played tonight (`played`; all played,
they start over), or the one asked for (`req` with `local`: named for everyone; a name typed in
isn't taken). Any other night a song file asked for (from a phone) plays whole like a YouTube one
(`deck.song` with `local`, no `yt`; `phone`'s player names it, with no video to put over the TV): on
the speaker `PhoneSong.tsx` plays it in the page's own sound (no tap: the music's on already) from
the room's moment for it, the DJ giving way under it and coming back after (`songdone` at its end);
the next one from a phone is decoded while the one before plays; 暂停 stops it where it is, 播放
carries it on from there; a corner card where the video sits says whose it is and what. The floor
dances to its own beat, heard when it came (`beat.first`, `beat.bpm`). There are no styles to pick. A drop swaps to the deck off the air
once the speaker says it has that song (`decks` with `sa`/`sb`: `cued`). The speaker says when the
song on the air is nearly over (`ending`, 40 s before its end): the DJ starts the countdown into the
next itself, once that deck has it (else 3 s later).

**On the speaker** (`local/LocalDj.ts`), two decks in step like the stand-in, streamed a few
seconds ahead: the night's bars are the first song's (it plays at its own speed from its top). A
song that comes in after plays a little faster or slower so its beats fall on the night's (up to
8 % either way, the pitch with it, as a DJ's pitch fader does; half or twice its tempo counts), or,
too far off, at its own speed, and then the night's bars become its bars once it's on the air (a
new `epoch`: the room takes the new bars). A deck off the air waits at its song's start (the player
plays the other deck there, never silence) until the fader leans towards it (it starts on the next
bar line) or a drop is on its way into it: the driver tells it the drop's bar as the countdown
starts (`BoothDj.cue`), and its loud part lands on that bar, the bars before it played into it
unheard. The song on the air run out with nothing after it: its loud part again, on the next bar.
Songs are decoded at 48 kHz when they're on a deck, the latest three kept (about 90 MB a
four-minute song). No room reverb (`setRoom` off): the songs bring their own.

## Styles and Lyria RealTime

The 12 styles (`STYLE_IDS`) each get a `Preset` (task card C1, `presets.ts` beside this file). What
Lyria RealTime takes, from Google's pages as of 2026-11-01 (both last updated 2026-09-17; the
model is `models/lyria-realtime-exp`, experimental, and every output is watermarked):

- **Prompts:** a list of `{ text, weight }`; a weight can be anything but 0 (1.0 is the usual
  start). To move between mixes smoothly, send weights in between rather than jumping. Preset
  prompt texts come only from the guide's keyword lists, saved as
  `site/tests/fixtures/dj/lyria-prompt-words.json`.
- **Config:** `bpm` 60 to 200; `density` and `brightness` 0 to 1; `scale` one of the `Scale`
  values (`SCALE_UNSPECIFIED` lets the model choose); `guidance` 0 to 6 (default 4); `temperature`
  0 to 3 (default 1.1); `top_k` 1 to 1000 (default 40); `seed`; `mute_bass`, `mute_drums`,
  `only_bass_and_drums`. Changing `bpm` or `scale` needs `reset_context()`: the stream goes on
  with a hard cut, so the DJ only does it on a drop.
- **Out:** raw 16-bit PCM, 48 kHz, stereo (what `Speaker.pushPcm16` takes).
- The pages say nothing about price, quotas or how long a session can last: A2 checks before
  anything is switched on.

## Lyria (A2): the private test

**Why private.** Lyria RealTime is an experimental model (`models/lyria-realtime-exp`). Google's
terms keep experimental and preview models out of production use, it has no published price, and
Google can change it or take it away without notice. Steve decided (Nov 1, 2026) to connect it as
planned but only for his own tests; everyone else hears the stand-in. Lyria 3.5 (stable, $0.08 a
song) was the other road, left for later.

**Who.** A table where one of the site owner's accounts (`ADMIN_EMAILS`, which takes in
`MASTER_EMAIL`) has a seat. The hub says so when a phone sits down (`Admit.owner`); the table
keeps it on the seat (`SeatData.owner`, `setOwner`) and never shows it to a phone; the booth's view
says only `lab: true`. A phone that locks keeps its seat, so the music stays; leaving the table, or
signing out of that account, ends it.

**How.**

```
TV (speaker) ──/room/CODE/lyria?sid=<its screen id>──▶ the table's Durable Object ──wss──▶ Google
             ◀── Google's audio, untouched ────────────  (worker/lyria.ts)           ◀── Lyria
```

- The stand-in always starts the night (instant sound). With `lab`, the speaker asks the table's
  relay; the relay checks (a big screen at this table, the booth up, an owner seated, a key, under
  the month's cap) and answers `{ t: "no", why }` or opens the one session for the table: setup
  with the model fixed on the server, the key from Cloudflare (`LYRIA_API_KEY`, else the avatars'
  `GEMINI_API_KEY`), never seen by a browser (Lyria takes no short-lived browser tokens: they work
  only with the Live API). It's a plain socket, not a hibernating one: a table stays awake while
  its stream plays.
- The speaker sends `{ prompts: [{ text, weight }] }`, `{ config: { bpm, density, brightness,
  scale, guidance, … } }` and `{ play: "PLAY" | "PAUSE" | "STOP" | "RESET_CONTEXT" }`; the relay
  turns them into Lyria's own messages only if they're inside its ranges (`toGoogle`: 8 prompts of
  120 characters at most, weights never 0, every setting clamped), at most 10 a second. It answers
  `{ t: "ready" }`, `{ t: "state", s: "reconnecting" | "live" }`, `{ t: "filtered", text, why }`,
  `{ t: "end", why }`, and passes Google's `serverContent` messages (base64 16-bit stereo,
  `audio/l16;rate=48000;channels=2`) straight through.
- **The speaker's side** (`LyriaDj`, same face as the stand-in's `FakeDj`): once 3 seconds are in
  hand the stand-in steps aside and Lyria plays after what the speaker already has (no gap, a cut).
  It keeps 4 seconds in the speaker; Lyria sends faster than real time, so it pauses Lyria above 8
  seconds in hand and plays it again under 3. The stretch of the night becomes prompts and config
  (`lyria/prompts.ts`: house in the guide's words, a mood per stretch, the curve's density and
  brightness; C1's presets and A4's choices come later), sent the moment the host moves the night;
  the screen takes the new stretch as heard about 1.5 seconds after the first music Lyria makes
  after it. The beat: 125 BPM as asked, its place found from the kick drum (`lyria/beat.ts`).
  `src` tells the room when the music changes hands.
- **When Lyria stops for good** (not one of the owner's tables, no key, the month's cap, the set
  over, the connection gone after 4 tries), the speaker gets `no` or `end` with the reason and the
  stand-in comes back with a fresh stream (2.5 seconds quiet). A reason that won't change by trying
  again isn't tried again at that table until it stops being the owner's and becomes it again.
- **Guards.** One session per table. The month's hours (`DJ_LYRIA_HOURS`, default 20, every table
  together) are counted by the hub every minute while a session is open; at the cap the session
  ends and new ones are refused. The set's 4-hour cap and its end close the session, and so does
  the booth closing. Google's side dropping is reopened (after 0.3, 0.8, 1.6, 3.2, 6.4 s) and set up
  the way the speaker last left it; the speaker dropping keeps the session 20 seconds. At most 12
  new sessions a table in 10 minutes (a speaker opening and closing in a loop gets `busy`). The key
  goes in a header (`x-goog-api-key`), in the URL only if Google won't take it there, and never into
  a log. Google may answer in binary frames: the relay asks for them as bytes (a Worker's default is
  a Blob, which reads only asynchronously) and passes them on as text.
- **Local runs** never reach Google: `node scripts/fake_lyria.mjs` speaks the same protocol (music
  twice as fast as real time, a kick on every beat 137 ms in), and `DEV_LYRIA_URL=ws://127.0.0.1:8790`
  with `DEV_LYRIA_ANYONE=1` in `site/worker/.dev.vars` points the rooms server at it and lets any
  table try.
- **Not yet:** a change of tempo or key (needs `RESET_CONTEXT`, a hard cut: A4 does it on a drop);
  a smooth hand-over from the stand-in; Lyria's own price (Steve's tests and Google's bill will
  tell). A Workers WebSocket message is at most 1 MiB; Lyria's chunks are far below.

## The lights and the dancers

Every frame, from the speaker's clock (no React renders): `--pulse` (the kick), `--flash`,
`--beat` and `--spin` on every `[data-lit]` element (the sky, the beams, the flash, the records, the
meter: only they use them; set on the stage itself, all of its four hundred elements were worked out
again every frame, half of a slowed phone's time: Steve on Nov 14, the shared phone stuttered), and
a transform on every `[data-dancer]`. Feet land on
the beat (each dancer keeps one of four moves); how big they move follows the stretch's energy. A
flash fires on a strong kick, **never more than three a second** (the usual line for flashing
light), only in the build and the peak, and not at all with reduced motion. Anything that changes
every frame changes only opacity or a transform.

**The dancers in 3D** (`Floor3D.tsx`; Steve on Nov 5: the players "跟着音乐的节奏跳舞和有感情的唱歌",
as smooth as the coach, and he chose little robots). Where the robots can be drawn (the coach's
checks: a graphics chip, 20 frames a second or more in the first seconds, the model loaded; one
load of three.js for both, `robot3d.ts`), everyone at the table is the little CC0 robot (the
coach's own until Nov 14, when the coach got its own humanlike one), its body in their own colour (their avatar's), their face and name over its head, the host's
ringed. On the speaker's beat each one's animation is stretched to whole beats and set to where the
beat is every frame, as the coach's: easy moves in the warm-up and the wind-down, the full set in
the build, the big ones at the peak, the move
changing every two bars, each robot starting at a different place in the list. A 🔥 makes its owner
jump (its tag going up with it); someone away sits down, greyed. Over a whole song from YouTube,
which the page can't hear, they dance to the song's own beat (Steve on Nov 12: "机器人没有跟着音乐一起
跳"; before, they only stood at a microphone singing): its tempo from the rooms server
(`/api/yt/bpm`: the video's title, from YouTube's oEmbed, looked up in Deezer's catalogue, no key, up
to three ways (`songQueries` in `shared/dj/youtube.ts`: the title, then the singer and the song by
one name each, "Jay Chou 晴天" for a title naming both in two scripts), the singer's own tracks
first and the next when one has no tempo, then a cover's, five tracks at most (`tracksOf`); none:
`{ bpm: null, why }`, `video`, `match` or `tempo`; `danceBpm` folds the tempo into 70 to 140),
the DJ's until it's there or when there's none, counted from the song's start (`song.at`), whether
or not the page's own sound is running, the lights kicking on its beats (the dancer on the left on
the same beats). A microphone on a stand
rises in front of each, brows up as a line opens out and knitted on its long notes, notes in their
colour going up from them; the song over, back to the DJ's beat. Paused, they stand easy. More than 8: two
rows, the back one on a step behind and between (its edge lit in the booth's pink), its tags over
the heads, the front row's under the feet. With reduced motion they stand easy (no dancing,
jumping or swaying; the notes stand still). The drawn floor stays until the robots are dancing,
and is back if they can't be. While a song's video covers the whole TV, none of the floor is drawn
(the coach is, over the video: one 3D picture at a time on a phone playing the speaker).

## Limits

- One stream per table, from the speaker. A second big screen on the same table would play it too:
  open the booth on one screen. (A2 sends the stream to one screen.)
- A set on Lyria ends 4 hours after its music starts, any other after 12 (or 3 with nobody at it, above). Lyria stops at 20 hours a month, all tables together.
- Nothing is uploaded or streamed from a music service: the music is made here (the stand-in, Lyria), or it's the host's own song files, played from the big screen's computer (a night of them, above: 200 songs, 45 s to 15 minutes each; a music app's protected downloads can't be played). The one exception: a song asked for from YouTube plays whole in YouTube's own player on the big screen, never downloaded or mixed. Song files the host sends from their phone pass through the rooms server to the big screen and aren't kept on the way.

## Tests

- `npx tsx tests/engine.test.ts`: the room's rules (`dj: ...`), the commands above included, the
  beginner deck (pads on a leash, the build-up, the countdown, DROP on the cue, misses and the DJ's
  own drop, picks, the fader held, new bars), songs asked for by name (the 歌单: 30 each, a hundred in all, 随机 or 按顺序; up next on the deck
  off the air, the drop or the fader plays it, the DJ's own drop into it, taking back, the end of a
  set, who reads a typed name), the sound board (`sfx`: a phone's gap, the room's for one sound, a
  number that isn't one, none after the end), and the private Lyria test's `lab` and `src`.
- `npx tsx tests/dj.test.ts`: the player on a pretend audio thread (prebuffer, fades, stalls,
  resampling, flush, overflow, reports, two decks and the crossfader, the brake), Lyria's PCM
  format, the stand-in's sections and order, every style's sections, the two decks in step;
  Lyria's side without Google: what the relay lets through, the beat from the kick, the prompts
  for each stretch (every word from the guide), the Lyria DJ (hand-over, seconds ahead, pausing
  Lyria, the stretch heard, reconnecting, stopping with a reason); the sound board's files (every
  sound's there and none left over, named in both languages, 20 s at most, 8 MB at most in all).
- `npx tsx tests/dj-presets.test.ts`: the 12 Lyria presets (C1).
- `python3 scripts/dj_dancer_check.py [chromium|webkit]`: the TV after Steve's Nov 14 trim, in
  browsers, a TV and two phones: up top only the song up next; no night's curve; the dancer on the
  left, only her (no card, no words), drawn and dancing where there's no graphics chip; the phones
  without 跟着跳; a song from YouTube in the middle, big, the floor moving to its right and back once
  it's skipped; the recap without dancing; then a TV told to take any WebGL: her in 3D, standing
  easy with no song, one of the peak's dances on a song's beat at the peak, light to draw.
  `tests/dancer.test.ts` has her file and her dances (each loads, loops whole bars, keeps her feet
  down and her hips over her spot) and which dance when; `tests/dj.test.ts` has the routine;
  `tests/engine.test.ts` that an older phone's `dance` and an older speaker's `songbeat` change
  nothing.
- (Retired on Dec 24, in git's history: the eleven browser checks written for the pages from before Dec 21, `dj_check.py`
  and `dj_{danmu,floor,floor3d,local,lyria,mine,player,sfx,shared,youtube}_check.py`; `dj_party_check.py`, `dj_rough_check.py`,
  `dj_film_check.py` and `dj_midnight_check.py` go through the pages of now.)
- (Retired on Nov 12 with the deck they drove, in git's history: `dj_turntable_check.py`, the phone
  as a DJ controller and the four club sounds measured; `dj_mixer_check.py`, the mixer measured;
  `dj_deck_check.py`, the build-up, the countdown and DROP from three phones. `tests/dj.test.ts` and
  `tests/engine.test.ts` still have the mixer's sound and the room's side of all of it.)

## The pages made over (Dec 21)

Steve asked for a full look and a big upgrade ("我希望这是你见过世面的最惊艳的产品"). What changed, and
why, for whoever works here next:

- **One tap asks for a song.** Party songs by mood, their videos known (`data/djSongs.ts`: no search,
  so none of the day's 100), go on the 歌单 at one tap; the rest (我来唱, 点给谁, 撤回) comes after, on the
  song itself (`dress`, `unreq`). A tap carries its own mark (`key`), so it's shown as done only once
  the room has it, and the same tap said twice counts once. A song's name is for the whole table at
  once now (word-filtered): the TV says it.
- **A phone's page is three tabs over the player**: 点歌, 歌单, 气氛. The page and the TV take the song's
  colours, read off its picture (`tint.ts`; YouTube's pictures allow it).
- **The TV has two scenes** (`tv/Stage.tsx`). No song on: a record as big as the stage, the code on its
  label, from the first second (开始 stands beside it, focused for a remote). A song on: the video as the
  stage's screen (952 wide), its name, whose it is and its place in it once, underneath; what's next
  down the right. The video over the whole TV: its name for a few seconds, whose comes next in its last
  22, the code in the corner with both. This screen's own buttons come up when the mouse moves, and
  stay on a touch screen. Nothing said twice: no 下一首 line, no hint line, no 🔥 count.
- **Everyone is a 骰子团子** (`crowd/`), made in code: their face's colour, something of their own on their
  head (the host a crown; red hats in December), one routine on the beat for all, mirrored from one to
  the next; a slow song sways, a light in the hand. What someone does shows on theirs: a throw makes it
  jump and the face flies up from it, a sound says its name over its head, away it sleeps. The drawn one
  (no graphics chip) does the same steps. Players with a drawn figure of their own keep it there.
- **甩表情 replaces 🔥, ❄️ and the singer's cheers** on the phones; an older page's `fire`, `cold` and
  `cheer` still work. The meter is worked out on every screen from the `toss` events, so it costs no
  message; the room only says when it's full.
- **The night ends as a record** (`album.ts`): a groove for each song in its colours, the same on the TV
  and on the picture each phone has drawn by itself. The code on both is `/g/dj-booth?from=poster`.
- **Checks**: `scripts/dj_party_check.py` plays a whole night on the new pages (Chinese or English, the
  TV in Chromium or WebKit, `--axe`). The older `dj_*_check.py` press the pages of before Dec 21; what
  they check of the room's rules is in `tests/engine.test.ts`.
- **Toys, not emoji** (`toys.tsx`, docs/ART.md; drawn by `scripts/art/party.py`): what's thrown, the
  moods, the sound board's kinds, the emoji in 弹幕 and the ready lines, the cake, the mic. Many a TV
  has no emoji, or old ones; these are the same everywhere.
- **跨年 and 春节** (`shared/dj/midnight.ts`, `party/dj/midnight/`). From five the evening before, 点歌
  has a card: put a song forward as the new year's first, vote with a tap. From eight the TV shows the
  time left and the song ahead. The last ten seconds take over the TV (the record with the number on
  it, a hit a second made in the page, everyone's 团子 jumping, the song's sound down) and every phone
  (the same number, in its owner's colour), counted on the rooms server's clock to one midnight, so they
  change together. Whose midnight (Dec 22): each phone says what its clock is ahead of UTC (`here`, near a
  new year only; put right for B.C. and Alberta by `src/lib/here.ts`), and the table goes by what most of
  them say (`mostSay`, `first.off` in the view); until one has, a device goes by its own. A TV's own clock
  isn't asked: one on old time zone tables is an hour behind in Vancouver all winter, and a box from China
  is on Beijing's. At midnight the year, fireworks, and that song. It's marked on the
  night's record (2027 第一首). The host's switch is in 派对设置, that evening only. Local runs move a
  page's clock with `?now=` and start the rooms server with `--var DEV_ANY_DAY:1`;
  `scripts/dj_midnight_check.py` plays it through, both new years, both languages, `--calm`.
- **DJ 配歌** (`shared/dj/plan.ts`; the phone's `PlanSheet.tsx`, the TV's `PlanCard.tsx`). Someone says a
  few words about tonight, or taps a few ("爸妈也在，先吃饭再唱 K"), and gets eight songs with a name; what
  they keep of them goes to the room (`plan`) and plays whenever no song asked for waits: `takePlanned`
  makes each a request of the table's (`auto`, `plan`), so everything that puts asked-for songs first
  holds for it. One of them asked for is that player's from then on. `plan` in the view is what's left;
  its name stays after the last is taken, for the songs still on. For members the picking is `POST /api/ai/songs`
  (`worker/aiSongs.ts`: Haiku, over `ai.ts`'s gate; Steve on Dec 22: what an AI does is the members'):
  it gets the words, our song list by number (under the heading each song belongs to) and the numbers
  heard tonight, says who's there and what mix that wants, and answers with numbers and four spares, so
  only songs we know come back, two by one singer at most unless they asked for that singer. The words are
  kept nowhere. Everyone else has the list from the rules on the phone (`planOf`), with the way to
  membership under it, and so does a member when the AI is off, slow or wrong. The rules know the kinds
  people say (who's there, what for, a mood), a singer of ours by name or nickname (`singersIn`), rock, a
  broken heart, half and half (turn about), which new year by the day (`onDay`); no song about breaking up
  at a birthday, a wedding or with children. Every list has a line of the DJ's (`say`): the phone shows it, the TV shows it with the
  list and says it (`announce.ts` `usePlanLine`, the 报幕 switch); the list's first song then comes in
  without a 报幕 of its own.
- **Finding a song** (Dec 22; `SongBox.tsx`, `Singers.tsx`, `songs.ts`). By kind; by singer (歌手: a face
  each, from a video of theirs, `faces.ts`; a tap for all we have of theirs); by typing: a name, a singer's
  name or what people call them (all of theirs, `singerTyped`), pinyin or its first letters (`gbqq`,
  `data/pinyin.ts`, made from our song lists and loaded with them). A search of YouTube costs one of the
  site's hundred a day, so it's made only when we have nothing, or by its own button: never by the
  keyboard's search key over songs of ours, and never for pinyin (`wordsFor`: the name it stands for).
- **The party songs** (`data/djSongs.ts`) are made by `scripts/dj_songs/make.ts` from `wanted.txt`: add a
  line, run it, look at what it found. It asks `/yt/look` about every one: gone, kept from Canada, not a
  song's length. Run it once a month.
- **A found video is asked about once more** (Dec 22; `worker/youtube.ts` `lookedAt`, one unit of YouTube's
  day): `/yt/search`, `/yt/info` and `/yt/list` leave out what can't play in Canada, on another site or
  without signing in, and say how long the rest are (`YtHit.s`, seconds). A search puts what's longer than
  a song (`LONG_S`, ten minutes) after the songs, and names what it left out and why (`out`, Dec 24); the phones show each one's length, a long one in amber,
  and a pasted playlist's long ones start unticked. Answers kept from before have no lengths.
- **Some names find nothing at all on YouTube's search**, whatever is asked with them and with nothing left out: 辣台妹, by
  頑童MJ116 (Steve on Dec 26: "我搜辣台妹就没有，辣台 就能找到辣台妹的歌？"). `/yt/search` then asks once more by a little less
  (`lessOf`: each Chinese word of three characters or more less its last), and what has the whole name comes first. Another
  hundred units, only when the first found nothing.
- **The page opened at /dj is the page at /tv/CODE** (`router.ts` `readdress`). Till Dec 21 the first
  sheet closed on it (the shared phone's 点歌) took the page for another one and started it over, the
  music with it.

## Songs only YouTube itself plays (Dec 25)

Steve on Dec 25: "想办法，我希望这个网站可以放所有的音乐，不需要自己上传的那种". Nearly every song has a video that plays in the
booth's player. The rest YouTube shows on its own site or in its app alone: to signed-in adults (`age`), or because the
owner keeps it off other sites (`site`). The booth doesn't get round that. It hands the song over: `SongReq.out`, and
`deck.song.out` when its turn comes.

- **On the phones.** A link of such a video asks for the same song from another video, by itself (Steve on Dec 26:
  "得帮我想个办法饶过youtube 成人类视频的限制"; the restriction isn't got round, the song plays all the same). Its name less what the
  cut calls itself (`plainTitle`: Unrated, Uncensored, feat. …), our own list first, else one search with none left out for
  its words (`/yt/search?…&free=1`), and of what it finds the song as its singer made it before anyone's cover, a teaser or an hour of it (`standIns`). The card says the video was
  changed and why (`Pick.kept`, `IN_PLACE`); 要原来那个 under the list puts that very one on instead. None that plays here, or no
  search left: why, and 照样点 puts it on the 歌单. A link that's gone or kept from Canada goes the same way, less the 照样点.
  A named song (another app's link) with no video that plays here is looked for once more, with nothing left out
  (`/yt/search?…&any=1`, another hundred units: `ytNamed` in `phone/youtube.ts`), and offered the same way; so are songs
  picked from the site's list and an imported playlist's (`find.ts`), only when there'd be nothing for them otherwise. A
  search of YouTube lists two of them at most, last, saying what they are, and has a button for that second look.
- **On the TV** (`out.ts`, `tv/OutScreen.tsx`): in the video's place, a button that is a plain link to
  `https://www.youtube.com/watch?v=…` in a new tab, so a phone opens its YouTube app with whatever account is signed in
  there, and this page stays as it was. The DJ plays on till the tap, and is quiet after it. Back on the page (`visibilitychange`)
  10 s or more later (`OUT_BACK_MS`), it's over: `songdone`, and the next song goes straight on, with none of the DJ
  between; sooner, the button's there again. A page the phone dropped meanwhile remembers it (`sessionStorage`), and goes
  on after 接着放. Nobody taps for a minute (`OUT_WAIT_S`): on to the next.
- **In the room.** 暂停 and ±30 s do nothing (nothing of it is here); 切歌 and 上一曲 work. `deck.tap` while it waits for its
  tap, which the phones pass on; after it they say where it plays, and not that the TV is gone.
- `scripts/dj_out_check.py` goes through all of it.

## The night opens by itself (Dec 25)

Steve at his party, of the page a TV opened on (the record, its code, 开始派对): "不需要这个页面，直接开始进行".

* `TvDj.tsx` starts the booth as its page opens, in the middle of a night too: `live` (or `still`, then `play`), no press.
  Not a page the browser gets ready out of sight, till it's looked at.
* **The DJ opens with a song** (`party/dj/autonext.ts`): one of our own party songs, its video known, on at once
  (`straight`). The first song somebody asks for takes its place at once (`cutIn`): 点一首，马上放. Nobody having
  heard any of the DJ's, it isn't on the night's list. From then on the DJ's picks wait their turn as before, and a list
  someone had the DJ pick is somebody's. 自动续歌 off: no opening song, the record with the code instead.
* **One tap where a browser insists**, and one thing asked for at a time. An iPhone, an iPad and Safari play a video with
  sound only once it's been tapped: the video waits under its cover with 点一下视频，开始放歌 on it. Any other browser: a tap or a key
  anywhere. With no video on its way, 点一下屏幕，打开声音. While it waits the song's time doesn't run out (`tap`, no
  `len`), and the phones say so. The site's own word about full screen comes after, for 14 seconds: an iPad's tap is on the
  video, and with no start button to press it would lie over the players' names all night.
* **No tap at all** (Steve on Dec 26: "能不能你创造一个程序每次刚打开你都手动去点一下"): no page can press for him, and an iPad's
  Safari has no setting for it. The booth always tries with sound first, so it needs none where it's allowed: Edge with
  Media autoplay set to Allow, Safari on a Mac with Auto-Play allowed for the site, Chrome started with
  `--autoplay-policy=no-user-gesture-required`, an iPad app that shows the page with sound allowed (a kiosk browser; not tried).
* **One screen plays.** The one that says `live` is the speaker from then on (`gridFrom`), before it has given any bars.
  `view.other` tells a big screen that another one's line is open and it's the speaker: a page opened then doesn't start,
  it says where the music is, with a button. So does a tab opened at a table of its own while another tab of the browser
  plays (`party/dj/alone.ts` asks it). The same table in two tabs is the newer one's: the room lets go of the older.
  A second screen doesn't start by itself when the first goes: it holds the music (`still`) and has 接着放.
* Lyria (the owner's private test) starts once this page's sound has run, not before.
* Tried by `scripts/dj_rough_check.py` (opened again, a second screen, the first one gone), `dj_party_check.py` and
  `tests/engine.test.ts` ("straight into the party").

## 禁词接歌 · Don't Sing It (Dec 24)

Steve sent a page of party games ("是不是可以把这个游戏加进去"): two teams take turns singing a line with the round's
word in it; there's a word they mustn't sing, which may be told to the audience, never to whoever sings; sing it, or run
out of songs, and the whole team pays. In the booth's own state (`RoomState.relay`, rules in `relay.ts`, cards in
`src/data/djRelay.ts`), the music held while it's on and carried on after.

* **Two forbidden words, one a team**, and only the other team is told each: nobody sits out to judge, and two people are
  enough. Someone in neither team knows both, may call them, and may set the round's words (`set`).
* **Never sent where it mustn't be**: `relayView` leaves a team's own word out for its phones while it can still be sung,
  and both out for a big screen or anyone without a seat. `tests/dj-relay.test.ts` looks through the whole view for it.
* `{ x: "relay", do }` from a phone, with `do`: `start` (`a`, `b`: ids; `pace`, `win`, `deck`), `swap`, `set`, `go`, `sung`
  (`to`: who's next), `caught`, `nope`, `help` (three other songs), `hear` (`i`: one of them listened to), `undo`, `next`, `join`, `stop`. A press about a line carries `who`: whoever sang
  it, so one that comes late can't land on the next. The line before can still be called for `RELAY.lateMs`.
* Timers: `relay` (reading over, a line's time, the match's end) and `relaysip` (the team drinks once everyone has seen
  why: the table's own penalty; taken back in time, nobody does).
* A line's time is `lineMs`: less each time round, never under `leastS`.
* **Three songs to sing from with every line** (Steve on Dec 25: "确保每次都有提示三首歌，点一下也可以听一下这首歌高潮的片段";
  till then 救命, once a round): `help` in the state, sent with its songs only to the phones of the team whose turn it is
  (everyone is told that one was listened to: the clock has 10 s more for it, for three songs a line at most). Each song
  has the word in a line that's sung more than once (or in its name), and not the word that team mustn't sing. None comes
  twice in a round. They're looked up on the rooms server only (`shared/dj/relayHints.ts`), in `src/data/relayHints.ts`:
  ids, a bit for each forbidden word that line has too, and the second the song's best part starts. No words of any song
  are in the repository. Words someone sets themselves: songs with them in their name.
* A listen (`party/dj/relay/clip.ts`): Apple's half minute, streamed from that second for 12 s, in one `<audio>` started
  inside the tap (an iPhone plays nothing else, and it's heard on silent), with a link to the whole song (LICENSES.md).
* The phone's page is as tall as the screen and nothing is laid over anything: the sign takes the room that's left
  (`.rl-stage`, container units). `dj_relay_check.py` measures it at five sizes, down to a small iPhone in Safari.
* Adding a word: a line in `djRelay.ts` (its bans from rare to common; `like` when it's a kind of thing), then
  `scripts/dj_songs/relay_hints.py --card` for its songs. The test counts.
* Phones: `party/dj/relay/`. TV: `party/dj/tv/Relay.tsx` (the floor, the video and what's next step aside; the dancer
  stays). The check: `scripts/dj_relay_check.py [zh|en] [--axe]`.
