# Pictures and a film of 猜歌名, for a post

Made for the 小红书 post of 2026-12-28 (the words are in the Project's `claude/name-that-tune-2026-12.md`). Four pictures
(3:4, 1080 × 1440) and an upright film (1080 × 1920, 60 pictures a second, 18 s) with the game's own sound. All of it is the
real game on the local site, so it can be made again for another season. Nothing here is part of the site.

Needs Python with `playwright` and `Pillow`, `ffmpeg`, a Chinese font with a black weight (Noto Sans CJK SC), and the site on
port 5173 (`cd site && npx vite --port 5173 --host 127.0.0.1`); the cover's scene needs Blender's Python too (`docs/ART.md`).

```
python3 scripts/tune_film/takes.py                 # films the three takes, ten minutes (FPS=6 for a rough one, one minute)
python3 scripts/tune_film/cut.py film.mp4          # puts them together
python scripts/art/how_tune.py - cover             # the cover's scene, a quarter of an hour (--draft: half the size, a minute)
python3 scripts/tune_film/pictures.py              # the four pictures
```

Everything lands in `site/local-shots/tune-film/` (not for committing), the scene in `scripts/art/out/`.

* `tape.py`: any page of the site, filmed with **its own sound**. The page's clock, its animations and its audio go forward
  together, one picture at a time: the page gets an `OfflineAudioContext` for its `AudioContext`, which plays a picture's
  worth and waits. A melody, a buzzer, a cheer, the lights that follow the music: all where the game put them.
* `takes.py`: a tune guessed, the crate flicked through, who won. What happens when, and the captions.
* `box.json`: a saved game of the music box, to open half way.

The song in the film comes from the game's music box (Auld Lang Syne: nobody's property). A real song's preview is Apple's
and stays out of a film. For 小红书: no web address and no QR code in a picture or the film; say it was made with AI's help.

## 一人一首

The post of 2026-12-28 is about 一人一首 instead: a film of 23 s and a cover, made the same way (the site and the rooms server
both up: `VITE_ROOMS_URL=ws://127.0.0.1:8787`, `npx wrangler dev -c worker/wrangler.jsonc --port 8787`).

```
python3 scripts/tune_film/ours_song.py             # our own Two Tigers, and its beat alone (numpy, scipy)
python3 scripts/tune_film/ours_covers.py           # covers for the songs in it (pip install cairocffi)
python3 scripts/tune_film/ours_cover.py            # the post's cover
python3 scripts/tune_film/ours_takes.py            # the three takes, a quarter of an hour; `end` first when the game has changed
python3 scripts/tune_film/ours_cut.py film.mp4
```

Real songs are in it by name only: the covers are drawn here, and the one that is heard we play ourselves (Frère Jacques:
nobody's property).
