# The site's Christmas songs

Nine carols arranged and recorded for changle.ca (Dec 24, 2026; Steve: 「圣诞节的皮肤和配套的音乐」). From
December 17 to Boxing Day the background music is these and the two that 木头人蹦迪 has (`jingle`, `bells`):
the same song at the same moment on every phone and TV (`src/lib/carols.ts`). Instrumental, no words. The
youngest of the nine tunes is from 1857, so they are anybody's.

| File | What it is |
| --- | --- |
| `songs.py` | the songs: notes, chords, drums, which instruments play them |
| `make.py` | writes `public/sounds/xmas/*.mp3` and `src/lib/carolFiles.ts` |

They are played and mixed in the studio of [木头人蹦迪's songs](../freeze_songs/README.md) (`studio.py`,
`session.py`), which says what to install; Surge isn't needed here. `python make.py silent noel` makes those
two again (about 20 seconds each), `python make.py` all nine, `--wav=folder` keeps the uncompressed ones too.

Each has a beginning and an end that rings out, about a minute in all, so one follows another. A new
recording has a new name (its hash), because phones keep a file for good. A new carol also wants a place in
`CAROL_POOLS` (`src/lib/carols.ts`): which hours suit it. `tests/carols.test.ts` says what's missing.

## How loud

The lively ones are mastered to -14 LUFS, the quiet ones (`calm`) to -17 with little compression. The player
evens them out: the everyday station comes to about -22.6 LUFS at the site's output and so do these, with
`CAROL_VOLUME` (`src/lib/music.ts`) at 0.46 and the quiet ones 1.3 times that.

## How they were checked

By measuring, since nobody could listen while they were made: every section of every song has its parts
sounding, nothing clips, the ends ring out, and in a browser one follows the other on the beat. It can't tell
whether an arrangement is lovely: ears can. To leave one out, take its id out of `CAROL_POOLS`.
