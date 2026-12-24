# A film of 戏精大赏's stage, with its own sound

For showing what a story looks and sounds like, and for a post. All of it is the real game on the local site: the big
screen (16:9) or the host's phone (9:16), its clock, its animations and its audio held and moved on one picture at a time
(`../tune_film/tape.py`), so nothing stutters however slow the computer. Nothing here is part of the site.

* `table.js`: a whole table inside the page. The rooms server's own rules (`src/shared/engine/room.ts`) sit behind a
  WebSocket that never leaves the page, so no server is asked and any story can be put on: `__table.sit(people)`,
  `__table.play("love-rainy-umbrella", ["p1", "p2", "p3", "p4"])`, `__table.action()`, `__table.next()`.
* `takes.py`: which stories, how many are on, and what happens when.

Needs Python with `playwright`, `ffmpeg`, and the site on port 5173 (`cd site && npx vite --port 5173 --host 127.0.0.1`).

```
FPS=6 python3 scripts/drama_film/takes.py tv                  # a rough one of every story in it, a minute each
FPS=30 python3 scripts/drama_film/takes.py tv show-talent-mute
```

Everything lands in `site/local-shots/drama-film/` (not for committing; `OUT=` for another place): a picture and a sound
file each. For 小红书: no web address and no code in the picture (`takes.py` hides them); say it was made with AI's help.
