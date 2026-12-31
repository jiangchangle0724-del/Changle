# Pictures and a film of 一本正经, for a post

Made for a 小红书 post (the Project's `claude/in-all-seriousness-2026-12.md` has the words). An upright film
(1080 × 1920, 60 frames a second, about 37 s) and seven pictures (3:4, 1242 × 1656), all of it the real game on the
local site with a word, people and parts of our choosing, so they can be made again when the looks change. Nothing
here is part of the site.

Needs Python with `playwright` and `Pillow`, `ffmpeg`, a Chinese font (Noto Sans CJK SC), and the site on port 5173:

```
cd site && npx vite --port 5173 --host 127.0.0.1 &
python3 scripts/serious_film/pictures.py            # the seven pictures, a minute (CARD=gn-touqing: those for the Lunar New Year)
python3 scripts/serious_film/takes.py 60            # films the six takes, nine minutes (10 instead of 60: a rough one, two minutes)
python3 scripts/serious_film/cut.py film.mp4        # cuts them together with the sound
```

Everything lands in `site/local-shots/serious-film/` (not for committing).

* `stage.py`: opens the game half way. `ROUND` plays a round with the real engine until 老王 has the meaning and Kelly is
  the judge, and leaves it where a take begins (what `useKeepProgress` keeps). Another word: `CARD`, the lines in
  `takes.py`, the answers in `pictures.py`, and `WORDS` (every character set in the 宋体).
* `takes.py`: hook, table, means, book, blank, end. The game counts three, two, one every 760 ms: that is two beats, and
  every cut and tap is on a beat. The question comes first and the rules last: whoever scrolls past guesses along.
* `sound.ts`: a small band (C minor on tiptoe, C major once the honest one is out) and the game's own sounds, played
  into a file. `cut.py --stems` measures how loud each instrument is.
* The clock that stops, the frames and the finger are `../undercover_film/camera.py`'s.

For 小红书: no web address and no QR code in a picture or the film; say it was made with AI's help.
