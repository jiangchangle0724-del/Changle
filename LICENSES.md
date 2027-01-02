# Where every sound comes from (打碟 · DJ Booth), and where 一本正经's words come from

The plan's 版权台账 (`docs/dj-booth.md`, "老手会多做"): every sound the booth plays, where it comes
from and on what terms. Update it with every new source. Last checked: 2026-11-05.

| Sound | Where it comes from | Terms | Status |
| --- | --- | --- | --- |
| The stand-in DJ (试音版 DJ): 12 styles, its songs and remixes | Written as code (`site/src/party/dj/fake/`) and recorded in the listener's browser by the site's own instruments (`site/src/lib/music.ts`). No samples, no recordings. | The site's own work. | Live |
| The DJ's effects: the pads (the air horn, the record's crackle, the bass drop, the reverse cymbal, the whistle and the rest), the mixer, the build-up, the drop | Made in the browser (`speaker/fx.ts`, `speaker/club.ts`, `speaker/player.worklet.js`, `speaker/mixer.ts`). No samples. | The site's own work. | Live |
| Lyria RealTime (A2) | Google's generated music, through the Gemini API and the rooms server's relay (the key stays in Cloudflare). Every stream carries Google's SynthID watermark. | Gemini API Terms of Service and its Additional Terms, and Google's Generative AI Prohibited Use Policy. The plan's day-one check (commercial use, price) is still open: read them before Lyria plays for anyone but the owner. | The owner's own tables only (a private test) |
| A song asked for, the whole song | (A video YouTube keeps to its own site, for signed-in adults or by its owner's wish, isn't played here: since Dec 25 the big screen has a plain link that opens it there.) YouTube's own embedded player on the big screen (youtube-nocookie.com), playing the video a phone found: a pasted link (its title from YouTube's oEmbed) or a search (the YouTube Data API, with the owner's `YOUTUBE_API_KEY` in Cloudflare). Never downloaded, cached or mixed: the DJ gives way while it plays. One player all night (`party/dj/tube.ts`): while a song is up next it waits in sight in a corner of the TV, played muted for a moment to load its start and held at 0:00 (an ad YouTube shows first plays out there, muted, in sight); from its drop's bar it plays big in the middle. Between songs it's out of sight, paused, never playing. | YouTube's Terms of Service, its API Services Terms and Developer Policies: embedding through the IFrame player is allowed; the player is in sight whenever it plays (no player out of sight, III.I.09), plays only, its ads, links and branding untouched, and the search shows only videos that allow embedding. The corner it waits in is 440 px wide on the 1600 by 900 stage (its video about 410 by 230); a phone playing the speaker shrinks the whole stage, the player with it. | Live (since Nov 2; ready in a corner and on the drop's bar since Nov 5) |
| (before: Apple's 30-second previews) | Removed on Nov 2. Apple's Promo Content terms for the Search API ([performance-partners.apple.com/search-api](https://performance-partners.apple.com/search-api)) keep previews to promoting the song ("not for entertainment purposes", streamed only, with a store badge and "provided courtesy of iTunes"); mixing them into the set went past that. | | Never went live |
| 禁词接歌's hints: a listen to a song's best part (since Dec 25) | 12 seconds of Apple's 30-second preview, on the phone that taps the song, streamed from Apple's own server (`party/dj/relay/clip.ts`): never kept, never mixed, never on the big screen. Beside it "试听由 iTunes 提供 / Preview courtesy of iTunes" and a link to the song on Apple Music. Which songs have the word in them was found from their lyrics, which aren't in the site or the repository (`scripts/dj_songs/relay_hints.py`). | The same Promo Content terms as 猜歌's previews (below), which Steve chose to go on using on Nov 5, with the links. | Live once its PR is merged (2026-12-25) |
| The host's own songs (我的歌) | Files on the host's own computer or phone. Played in the host's own browser; sent from the host's phone to the big screen in pieces through the rooms server, which passes them on and keeps nothing (`shared/dj/songwire.ts`, `worker/index.ts`). | The host's: like playing music from their own phone at their own party. The site never stores, lists or shares them. | Live (from the phone: PR #113) |
| How fast our songs go (Dec 31) | `site/src/shared/dj/tempos.ts`: for each song of 打碟's list, its beats a minute. Numbers, no audio. | Facts. They were counted once, on Dec 31, by a program listening to Apple's 30-second previews in passing, and nothing of the sound was kept. Apple's terms (above) are for promoting a song and don't speak of this, so the site itself never does it and the program isn't in the repository; a new song's is counted by hand. Worth the owner's look. | Live once its PR is merged (2026-12-31) |
| The song list | Titles, artists and Apple's ids and preview addresses (`site/src/data/songs.ts`). Names and links, no audio. | Facts and links. | Live |
| The dancers on the floor (and 跟着跳's coach until Nov 14: then a robot made in code, `site/src/party/dj/coach/`, now only where the TV's dancer below can't be shown) | "Robot Expressive" by Tomás Laulhé (Quaternius), modified by Don McCurdy, as in the three.js examples (`site/public/models/robot.glb`, its own dance, wave, punch, jump and other animations; on the floor each player's copy is in their own colour). Not a sound, listed with the booth's other outside pieces. | CC0 1.0 (public domain). | Coach live (PR #129, Nov 5); the floor in its own PR (Nov 11) |
| 木头人蹦迪's films, and 林波舞's (not a sound, listed with the other outside pieces) | [Mediabunny](https://github.com/Vanilagy/mediabunny) 1.66.8 and, where a browser can't write AAC itself (Safari before iOS 26), its [`@mediabunny/aac-encoder`](https://www.npmjs.com/package/@mediabunny/aac-encoder) 1.66.8 (npm, unmodified): write the pictures drawn on the phone and their sound into an MP4 (`site/src/film/filming.ts`, `site/src/party/limbo/film/film.ts`). Loaded only when somebody asks for a film. | MPL-2.0: used as published, its source is at the link. The encoder carries FFmpeg's AAC encoder, unmodified, under the LGPL (its notices are in the package's `licenses/`). | Live once the film's PR is merged (2026-12-24) |
| 额头便利贴's kept films (not a sound, listed with the other outside pieces) | [Mediabunny](https://github.com/Vanilagy/mediabunny) 1.66.8 (npm, unmodified): reads the film the phone's own browser recorded and writes it again as an MP4 with the words drawn on it, all on the phone (`site/src/party/postit/keep.ts`). Loaded only when somebody keeps a film. | MPL-2.0: used as published, its source is at the link. | Live once the replay's PR is merged (2026-12-22) |
| The 3D figure (/me/figure, accounts; not a sound, listed with the other outside pieces) | `site/public/models/figure/` (built by `site/scripts/figure/`, README there): a man and a woman made from MakeHuman's human, with the data of [MPFB2](https://github.com/makehumancommunity/mpfb2) (commit `9de0707`, Nov 12 2026: the base mesh, the shape, face, body (height, weight, muscle) and expression targets, the Mixamo rig and its weights) and MakeHuman's system assets ([makehuman_system_assets_cc0.zip](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip): two skins, two casual suits, two pairs of shoes, the eyes and 7 of their colours, eyebrows, eyelashes and 10 hairstyles), dressed and fitted by our own code (`human.mjs`; MPFB2's own code, GPL, is not used), the logo on the shirts painted out, the suits' textures made grey to be coloured on the page, textures to WebP, meshopt-compressed, gzipped. The moves aren't in the files: 21 of them written here (站着, 摆酷, 照相, 睡觉, 挥刀, 挥手, 鼓掌, 点赞, 欢呼, 跳舞, 比心, 干杯, 打碟, 大哭, 晕倒, 鞠躬, 抱拳, 敬礼, 叉腰, 摊手, 思考) as key poses, solved in the browser for the body on screen by our own code (`site/src/account/figure/pose/`), no outside motion; the props (sword, phone, beer, shades, headphones) are made from shapes in code. The man 686 KB, the woman 639 KB, each other hairstyle its own file (73 to 247 KB), each other eye colour a 4 KB WebP (`eyes/`). | CC0 1.0 (public domain): MPFB2's LICENSE.md, part C (its assets, the targets, rigs and weights among them), and the asset pack's own files ("explicitly released as CC0 in september 2020"). No credit needed; MakeHuman is named here and in the build's README anyway. (Before Nov 14 the prototype used Ready Player Me's sample avatar and 17 clips from their animation library, licensed with their avatars only; all of it is gone from the site.) | Prototype (#503, Nov 13); our moves and props (#522, Nov 14); MakeHuman's figure, sculpting (Nov 14); the owner's /me only |
| The DJ's dancer on the TV (the bar's dancer lifting the room; made over on Dec 22; not a sound, listed with the booth's other outside pieces) | `site/public/models/dancer/` (built by `site/scripts/dj-dancer/`, README there). **Her** (`fig/`): her body is MakeHuman's human (the base mesh, shape targets, Mixamo rig and weights in [MPFB2](https://github.com/makehumancommunity/mpfb2)'s data; its code, GPL, isn't used), put on her own skeleton, reshaped and dressed by our code (`body/`; what her clothes always cover isn't in the files); her head is [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit)'s, sculpted by our code (`head/`) to four pictures of a person who doesn't exist, drawn by Google's Gemini on Steve's account, their skin laid on it, its points found by Google's [MediaPipe face landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) (Apache 2.0, run here, not on the site); her eyes, hair, clothes, shoes and their patterns are made in code. **Her dances**: 15 dances, 2 idles and 3 walks from [Adobe Mixamo](https://www.mixamo.com) (motion capture of real dancers, downloaded with Steve's Adobe account; 6 of the dances and the walks added Nov 20), put on her skeleton and cut into loops on their own beat by our code (`mocap/`), 6 to 110 KB each, fetched as she needs them. Since Nov 21 also 8 dances learnt from two dance-cover videos on YouTube Steve chose (ILLIT "It's Me", a one-take solo cover; KATSEYE "Gnarly", Lisa Rhee's cover), and 2 from a Chinese classical dance demonstration found there (身韵摇臂组合, front-on, `N2yDRrqMOmM`), and 2 of ballet from a teacher's centre adagio class demonstration found there (`kluF9swNZsk`). The dancer's body read from each frame by Google's [MediaPipe pose landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) (heavy model, Apache 2.0, run here), put on her skeleton by our code (`mocap/fromvideo.ts`); neither video nor song is kept or served. **The dances of her films since Dec 31** (`film/idol-*`, `film/idolb-*`, `film/sway-*`): real dancers' motion capture, put on her by our code (`mocap/onto.py`) and drawn. Of the stage show only the finished pictures are here, neither the dancer's files nor her motion made from them; her motion made from Rocketbox's is in `site/scripts/dj-dancer/film/dances/`, its licence with it. `idol`, `idolb`, `idolc`: the stage show ["Candy Rock Star"](https://github.com/unity3d-jp/unitychan-crs) of Unity Technologies Japan's Unity-Chan (its dancer's motion and hands; not the character, not the music). `sway`, `silly`, `cool`, `fierce`, `calm`, `tender`: party dances from Microsoft's [Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) animations; since Jan 1 `tease`, `melt`, `strut` and `closer` (her walk up to the glass): several of Rocketbox's put together, her arms, fingers and looks set by our code (`mocap/act.py`, `gest.py`). The print of her kiss on the glass (`film/kiss.webp`) is worked out by our code (`kiss.py`). (The 11 files `her*.glb.gz` beside them are the dancer before that, Nov 18 to Dec 22: ChatGPT's designs made 3D by TRELLIS.2; no page uses them any more, and git's history has how they were made.) | MakeHuman's data: CC0 1.0 (MPFB2's LICENSE.md, part C). ICT-FaceKit: MIT, "Copyright (c) 2020 USC Institute for Creative Technologies"; its notice and terms are in its LICENSE, and go for the head in `person.fig.gz`. Gemini's pictures: ours under Google's terms. Mixamo's animations: royalty-free in personal and commercial projects under Adobe's terms, not to be passed on as animation files on their own (ours are in our own format, on our own character, only for this page). The covers' moves: the songs' choreography as danced in videos Steve chose (Nov 21); only her motion, in our format, is served. Candy Rock Star's motion: © Unity Technologies Japan/UCL, [Unity-Chan License](https://unity-chan.com/contents/license_en/) 2.0, which leaves what's put on a character of another appearance to the [Asset Store's terms](https://unity.com/legal/as-terms) alone (§2.2.1: made part of a work of one's own, that may be shown, sent and sold; not passed on by itself: so it isn't in this repository). Rocketbox: MIT, "Copyright (c) 2020 Microsoft". | MakeHuman version Nov 14; TRELLIS version Nov 18; this one Dec 22 |
| 报幕 (the big screen saying who a song is from) | The device's own voice (the browser's Web Speech API). | The device's. Nothing is generated or stored by the site. | Live (Nov 2) |

## Not used

* **Commercial recordings downloaded by the site**: refused. The plan's line ("商业歌曲的 MP3 不能在网站上存、播、改"), and the 2026-11-02 decision against the site downloading songs itself. On Nov 2 Steve asked for popular nightclub remixes to be downloaded so the table can drop into them: declined for the same reason. The legal routes are the host's own songs and the stand-in's own tracks.
* **Name That Tune (猜歌)**, outside the booth, plays Apple's 30-second previews as a quiz: the same Promo Content terms apply to it. Worth the owner's look.
* **Mixamo**: the plan's 3D dancers used Mixamo's free characters and motion-captured dances under Adobe's terms; the coach became the CC0 robot above instead (Codex's card C2 superseded, Nov 5). Since Nov 18 the TV's dancer dances Mixamo's motion capture (the row above); no Mixamo character is used.

## How to check it

* No interface stores audio on the site: `grep -rn "R2\|\.put(" site/worker` finds only the room's state (the host's songs by name, never their sound) and two small caches (exchange rates, the site's status). The only audio that passes through the rooms server is the host's phone to big screen relay above.
* Every new sound source gets a row here in the same change that adds it.

# 一本正经 · In All Seriousness: the card bank

The game is in the family of Call My Bluff (BBC, 1965), Balderdash (1984) and 瞎掰王 / 9UPPER. A
game mechanic is not protected; names, card texts and art are. So (2026-11-02, the plan):

* The name, the rules' wording, every card and every picture are the site's own. Nothing is taken
  from 瞎掰王 / 9UPPER: not a term, not a definition, not a seed. `grep -rn "瞎掰王\|9UPPER" site/src`
  finds nothing but this note's neighbours.
* Each card's `definition` and `funFact` state facts found on the page named in its `source`
  (Wikipedia, Wiktionary, Oxford's word-of-the-year pages, or `editorial` when checked by hand) in
  the site's own words. A fact is not copyrightable; a sentence is, so no sentence is copied or
  lightly reworded from a source, and the card bank is not a derivative of Wikipedia's text (CC
  BY-SA). The source link is a citation, not a licence.
* The card bank lives in `site/src/data/straightface.ts`; the rules that keep it this way are
  enforced by `site/src/shared/straightface/cards.ts` and `docs/codex-tasks/straightface/C1-cards.md`.
* The pictures (pack icons, the three parts, the room behind the game, in
  `site/src/party/straightface/art/`) are **AI-made**: drawn with ChatGPT's image generation (OpenAI)
  in Steve's account on 2026-11-05, from prompts that describe only what to draw, with no other game's
  name or picture as a reference. OpenAI's terms assign the output to the user. Every prompt and file
  is listed in `art/README.md`.
* The sounds are the site's own synthesised ones (`site/src/lib/sfx.ts`, played through
  `party/straightface/sounds.ts`): no recordings, nothing to license.

# 木头人蹦迪 · Freeze Dance: the voice

The game's spoken lines (`site/public/sounds/freeze/`, 木头人！, the poses' names and the tricks, since
2026-12-21) were made by `site/scripts/freeze_voice.py` on our own computer with
[Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (English) and
[Kokoro-82M-v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) (Chinese), small open speech
models under the Apache License 2.0, run with [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx)
(MIT). The voices are the models' own stock voices, no real person's voice was cloned, and the words are
the site's own. Pitched up and mixed by the script. The nine club songs (`site/src/lib/nightset.ts`,
`site/src/lib/music.ts`) and every other sound in the game are the site's own code: no recordings.

The twenty recorded songs (`site/public/sounds/freeze/songs/`, since 2026-12-23) were arranged, played and
mixed by `site/scripts/freeze_songs/`: our own arrangements, nobody's recording or sample of a song.

* **The tunes** are in the public domain, their composers dead for over 70 years: Mozart (Rondo alla Turca),
  Offenbach (the galop from *Orphée aux enfers*), Tchaikovsky (the Dance of the Little Swans), Bizet (the
  Habanera, after Iradier, and the Toreador's song), Grieg (In the Hall of the Mountain King), Rossini
  (*Guillaume Tell*), Rimsky-Korsakov (the Flight of the Bumblebee), Beethoven (Ode to Joy), Pierpont
  (Jingle Bells), Leontovych (Shchedryk, the Carol of the Bells; not its 1936 English words); or folk tunes:
  茉莉花, 两只老虎 (Frère Jacques), 新年好 (Oh My Darling, Clementine's tune), the Irish jig, the sea shanty.
  广场舞, 漂移, 像素, 旁遮普鼓 and 桑巴 are ours.
* **The instruments**: [Surge XT](https://github.com/surge-synthesizer/surge), an open-source synthesizer
  (GPL-3.0: its code; what's played on it belongs to whoever plays it), and the FluidR3 General MIDI
  orchestra by Frank Wen (MIT), through FluidSynth (LGPL-2.1). None of the three is on the site, only the
  finished songs. The drums are made from sines and noise by our own code.

With the phone as the judge (手机当裁判, since 2026-12-22) the game finds people's outlines in the
camera's picture, on the phone itself: `site/public/models/freeze/selfie_segmenter.tflite` is Google's
[MediaPipe selfie segmenter](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter)
(the square model, float 16, 250 KB, from Google's own `mediapipe-models` store), Apache License 2.0, run
with `@mediapipe/tasks-vision` (Apache License 2.0). The picture is never sent anywhere. The lights and
the wood drawn over it are the site's own code. The people in the tests' pictures
(`site/scripts/fixtures/freeze/`) are made up: MakeHuman's figures (CC0), as in `/me/figure`.

## The face model (憋住别笑)

`site/public/models/crack/face_landmarker.task` is Google's
[MediaPipe face landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) (float 16, 3.6 MB,
from Google's own `mediapipe-models` store), Apache License 2.0, run on the phone itself with the same
`@mediapipe/tasks-vision` (Apache License 2.0). The picture is never sent anywhere. The dumplings, the tune and the
words are ours.

# 一起跳 · Dance Along: the teachers' voices

What the two teachers say (`games/party-server/assets/voice/`, since 2026-12-24: the counts, the words called on
them, how each move goes) was made by `games/party-server/scripts/voice.py` on our own computer the same way
as 木头人蹦迪's above: the same two Kokoro models (Apache License 2.0), their own stock voices, no real
person's voice cloned, the site's own words. To check them, each line was read back by
[SenseVoice](https://github.com/FunAudioLLM/SenseVoice) through [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)
(Apache License 2.0) on that computer; neither is on the site.

# 流氓十三张 · Rogue Thirteen: the host's voice and the pictures

The host's lines (`site/public/sounds/rogue/host-*.mp3`, since 2026-12-22) were made by
`site/scripts/rogue_voice.py` the same way as 木头人蹦迪's above: the same two Kokoro models (Apache
License 2.0), their own stock voices, the site's own words. 小姐's lines beside them (`lady2-*.mp3`,
since 2026-12-24) were recorded with MiniMax's speech model on Steve's own account, two voices from its library
(`wumei_yujie`, `English_AttractiveGirl`): the words are the site's, `site/scripts/rogue_lady_voices.ts` asks for
them and `rogue_lady.py` puts them together (`lady-*.mp3`, her first afternoon, are the models' above). `hi.mp3` is a CC0 recording (the
README there). The game's pictures (`site/public/art/v1/rogue/`, and 小姐 in `site/public/art/v2/rogue/`) are the site's own, modelled and
rendered in Blender by `site/scripts/art/rogue.py`, `rogue_table.py` and `rogue_lady.py`: nothing bought, nothing borrowed.

# 戏精大赏 · Drama Queens: the narrator

The narrator's lines, every scene's story and twist, a famous scene's steps and the newsboy's shout
(`site/public/sounds/drama/`, since 2026-12-22) are **AI voices**: recorded with MiniMax's speech model on
Steve's own account (voices from its library: `Chinese (Mandarin)_Humorous_Elder`, `English_Jovialman`, and
`English_Comedian` for the newsboy), the site's own words. Two things are made the same way as 木头人蹦迪's above,
with Kokoro models (Apache License 2.0) and their own stock voices: the woman who calls out the paper in Chinese
(`zf_042`), and the director of 不 NG 挑战 (`ng.mp3`: `zm_065`, and `am_eric` in English). The theme and the curtain's,
the twist's and the awards' own sounds are the site's own code.

# 接头暗号 · Passphrase: the band, the neighbours' voices and the building

Since 2026-12-31. **The band** (`site/public/sounds/passphrase/{town,motel}-*.mp3`) plays tunes written for this game:
nobody else's tune, nobody's recording. `site/scripts/passphrase_sound.py` has every note. The instruments are the
FluidR3 General MIDI orchestra by Frank Wen (MIT), through FluidSynth (LGPL-2.1); neither is on the site, only the
finished music. The knocks, the blinds, the power going, the parachutes, the vans and the rain (`fx.*.mp3`, `rain.*.mp3`)
are made there from sines and noise, and the Morse code is the page's own (`site/src/party/passphrase/sound.ts`).

**The voices** (`voice-zh.*.mp3`, `voice-en.*.mp3`: whoever is behind a window, and headquarters on the radio) were made
by `site/scripts/passphrase_voice.py` on our own computer the same way as 木头人蹦迪's above: the same two Kokoro models
(Apache License 2.0), their own stock voices made higher or lower, no real person's voice cloned, the site's own words.
Each line was read back by SenseVoice as above.

**The pictures** (`site/public/art/v1/passphrase/`: the agents, the neighbours, their rooms, the wall, the vans, the
parachutes) are the site's own, modelled and rendered in Blender by `site/scripts/art/passphrase.py` and
`passphrase_night.py`.

# 追着镜头跑 · In the Shot: what the phone says

The lines (`site/public/sounds/shot/`, since 2026-12-30) are **AI voices**: recorded with MiniMax's speech model on
Steve's own account, two voices from its library (`Chinese (Mandarin)_Humorous_Elder`, `English_Jovialman`), the
site's own words. `site/scripts/shot_voices.ts` has them and asks for them, `shot_voice.py` puts them together, with
each line read back by SenseVoice as above. The music it films to is the site's own code (`site/src/party/shot/sound.ts`).

# 戏精大赏 · Drama Queens: the stories' music and sounds

Since 2026-12-24, made by `site/scripts/drama_foley.py`, which has where each one starts and how it was changed.

**The music on stage** (`site/public/sounds/drama/tune/`, and `newsjingle.mp3` and `musicbox.mp3` in `fx/`) is by
**Kevin MacLeod** (incompetech.com), licensed under [Creative Commons: By Attribution
4.0](https://creativecommons.org/licenses/by/4.0/). Changed by us: cut to about a minute that goes round, brought to
one volume, and encoded again. The game's rules name him too. The pieces:
Airport Lounge, Bossa Antigua, Bushwick Tarantella, Canon in D for Two Renaissance Harps, Canon in D Major,
Carefree, Chee Zee Beach, Cheery Monday, Cloud Dancer, Covert Affair, Crypto, Daily Beetle, Dances and Dames,
Danse Morialta, Dark Times, Dark Walk, Deadly Roulette, Deck the Halls B, Disco con Tutti, Dream Culture, Dreamy
Flashback, Eastminster, Enchanted Valley, Finding Movement, Five Armies, Fluffing a Duck, Frost Waltz, Funeral
March for Brass, Funkorama, George Street Shuffle, Gloom Horizon, Goblin Tinker Soldier Spy, Guzheng City,
Gymnopedie No. 1, Happy Happy Game Show, Heartbreaking, Heroic Age, Hidden Agenda, Hidden Wonders, I Knew a Guy,
Interloper, Investigations, Ishikari Lore, Island Meet and Greet, Jalandhar, Jingle Bells, Local Forecast -
Elevator, Long Stroll, Look Busy, Lost Frontier, Marty Gots a Plan, Melodie Victoria, Mistake the Getaway,
Monkeys Spinning Monkeys, News Theme, Night on the Docks - Sax, Not As It Seems, Oppressive Gloom, Porch Swing
Days - slower, Professor Umlaut, Promising Relationship, Protofunk, Quirky Dog, Rains Will Fall, Raving Energy,
Ripples, Rock Hybrid, Run Amok, Sad Trio, Samba Isobel, Scheming Weasel (slower version), Senbazuru, Shades of
Spring, Shenyang, Simple Duet, Skye Cuillin, Sneaky Adventure, Sneaky Snitch, Stringed Disco, Tabuk, Take a
Chance, The Builder, The Show Must Be Go, There is Romance, Thinking Music, Touching Moments Two - Higher,
Umbrella Pants, Undaunted, Vadodora, Vivacity, We Wish you a Merry Christmas, Zanzibar, NewsSting.

**The places and most of the effects** (`place/` and `fx/`) are cut from 302 recordings on Freesound that their makers
gave to the public domain (CC0 1.0), as collected in FSD50K; which clip is which sound, and who recorded it, is in
[docs/drama-foley-sources.md](docs/drama-foley-sources.md). The rest (the telephone's ding, the heartbeat, the loon, the
mahjong tiles…: `MADE` in the script) are the site's own, added up from waves.

**The paper props** that come down as they sound (`site/src/party/drama/flyIns.ts`) are the site's own drawings.

# 戏精大赏 · Drama Queens: the famous scenes' sets, and their originals

The 48 sets of the famous scenes (`site/public/drama/classic-*.webp`) are **AI-made**: drawn on 2026-12-22 with
豆包 (ByteDance's Doubao) on Steve's account, from prompts that describe the kind of place (a beach at dawn, a palace
hall, a diner) with nobody in it, no words and no marks; every one was looked at. They are places in general, not
copies of a film's set. 看原片 plays clips other people have put on YouTube and Bilibili
(`site/src/data/dramaClips.ts`) in those sites' own players; nothing of theirs is downloaded or kept.

# 约时间 · When Works: the pictures

The four pictures in `tools/when/src/client/art/` are **AI-made**, drawn with OpenAI's built-in
image generation by Codex on 2026-11-13. The prompts describe only what to draw, with no other
product's name or picture as a reference. The prompts' main points are recorded in
`tools/when/src/client/art/README.md`.

`tools/when/src/client/art/` 的四张图片由 Codex 于 2026-11-13 使用 OpenAI 内置图片生成工具绘制，
属于 **AI 生成图片**。提示词只描述要画的东西，不使用其他产品的名称或图片作参考；提示词要点
记录在 `tools/when/src/client/art/README.md`。

# 额头便利贴 · Sticky Note: the marker pen, the paper and the pictures

* **The marker pen** the notes are written with (`site/src/party/postit/paper/marker*.woff2`, since
  2026-12-22) is [霞鹜漫黑 LXGW Marker Gothic](https://github.com/lxgw/LxgwMarkerGothic), SIL Open Font
  License 1.1 (`paper/OFL-LXGWMarkerGothic.txt`), cut down by `site/scripts/marker_font.py` to the
  characters the game writes. The font names no reserved name.
* **The paper** is the site's own code (`paper/shaders.ts`), its sounds the site's own synthesised ones
  (`feel.ts`): no pictures of paper, no recordings.
* **The figures, the pads and the notes** (`site/public/art/v1/postit/`) are the site's own, modelled and
  drawn by `site/scripts/art/postit.py`. The words in the decks are names and titles, nothing more.

# 打碟 · DJ Booth: two skills for the assistant (not the site)

Instructions an AI assistant reads while it works on the booth's sound (Nov 5; Steve asked for DJ and
music skills to be found and put in). They sit in `site/src/party/dj/.claude/skills/`, each with its
own licence file beside it, copied as published with nothing changed. The site never loads them and
no player sees them.

| Skill | Where it's from | Terms |
|---|---|---|
| `audio-design`: buses, ducking, adaptive music, varied repeats, beat sync | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills), `skills/disciplines/audio-design` (commit `19d93f9`, Oct 28 2026) | Apache License 2.0, © 2026 Abhishek Barali and the awesome-gamedev-agent-skills contributors |
| `ui-sound-design`: sounds made with Web Audio, a rulebook, recipes and a sound analyser | [dannyjpwilliams/ui-sound-design-skill](https://github.com/dannyjpwilliams/ui-sound-design-skill), `skills/ui-sound-design` (commit `6cb4be4`, Apr 8 2026) | MIT, © 2026 Danny Williams |

* The analyser (`ui-sound-design/tools/analyze-sound.mjs`) runs on the assistant's own computer only,
  on a sound file it's given, and calls `ffmpeg` for anything but a WAV; its preview page
  (`assets/sound-preview.html`) loads Google's fonts when opened. Neither is part of the site.

# Where the weather comes from: 世界时间, 到此一游 and 玩什么

* **The forecasts** are [MET Norway](https://www.met.no/en)'s (the Norwegian Meteorological Institute, the
  people behind yr.no), from its Locationforecast 2.0. They're under
  [CC BY 4.0 and the Norwegian Licence for Open Government Data 2.0](https://api.met.no/doc/License): free to
  use, commercially too, with the source named. It's named with a link at the foot of 世界时间's 城市
  sheet, in 到此一游's credits and at the foot of 玩什么, and on every picture with a temperature on it. We cut a forecast down to the temperature, the clouds and what falls
  (`site/src/shared/sky.ts`).
* **How it's asked for** is in [its terms](https://api.met.no/doc/TermsOfService): `site/worker/sky.ts` keeps
  them for 世界时间 and 到此一游, `tools/events/src/weather.ts` for 玩什么.
* **Not Open-Meteo**, which 到此一游 and 玩什么 used until 2026-12-22: its free API is for non-commercial use
  only, and a site with memberships isn't that. (约时间's weather is Environment Canada's.)
* **The skies, the rain and the cities** are the site's own drawings, in code (`site/src/tools/clock/`).
