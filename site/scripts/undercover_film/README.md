# Pictures and a film of 谁是卧底, for a post

Made for the 小红书 post of 2026-12-22 (the Project's `claude/xiaohongshu-drafts-2026-12.md`, no. 9). Six pictures (3:4,
1242 × 1656) and an upright film (1080 × 1920, 60 frames a second, 33 s), all of it the real game on the local site, so
they can be made again when the words, the hats or the looks change. Nothing here is part of the site.

Needs Python with `playwright` and `Pillow`, `ffmpeg`, a Chinese font with a black weight (Noto Sans CJK SC), and the site on port 5173:

```
cd site && npx vite --port 5173 --host 127.0.0.1 &
python3 scripts/undercover_film/pictures.py            # the six pictures, a minute
python3 scripts/undercover_film/takes.py 60            # films the six takes, ten minutes (12 instead of 60: a rough one, one minute)
python3 scripts/undercover_film/cut.py film.mp4        # cuts them together with the sound
```

Everything lands in `site/local-shots/undercover-film/` (not for committing).

* `camera.py`: opens a game half way (what `useKeepProgress` keeps), people with names, colours and hats of our choosing.
  `Film` stops the page's clock and every CSS and Web Animations animation, moves them on by one frame, takes a picture,
  and so on: smooth at any size, however slow the computer. It writes down each sound the game asks for and when.
* `scene.html` (`scene.tsx`): the stage alone, told what to show from Python (`window.__set({cast, looks, shot, light, free})`).
* `sound.html` (`sound.ts`): plays those sounds, with the game's own `sfx` and `ucSfx`, and a little band in F minor at 132
  beats a minute, into a file (an OfflineAudioContext). The cuts are on the beat.
* `takes.py`: hook, deal, talk, catch, more, end: what happens in each, the captions and the speech bubbles.
* `cut.py`: puts them together. `--stems` measures how loud each instrument is.

For 小红书: no web address and no QR code in a picture or the film; say it was made with AI's help.
