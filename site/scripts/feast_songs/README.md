# The site's songs for a feast

While the site wears a skin (`src/shared/season.ts`, `skinOf`) its background music is that feast's (Steve, Dec 24, 2026:
「圣诞节的皮肤和配套的音乐」, then the New Year's and the Lunar New Year's): the same song at the same moment on every phone and TV (`src/lib/feasts.ts`).
Instrumental, no words. Every tune is old enough to be anybody's: the youngest is Nie Er's Golden Snake (1934, an old tune
played backwards; he died in 1935).

| File | What it is |
| --- | --- |
| `band.py` | what they share: drums, basses that walk, waltzes, a second voice that always sits in the chord, a last chord that rings |
| `xmas.py` | nine carols, December 17 to the 29th; the two of 木头人蹦迪 (`jingle`, `bells`) play among them |
| `newyear.py` | eleven for December 30 to January 20: Auld Lang Syne twice, what Vienna plays on New Year's morning, a toast from La traviata, a street in New Orleans; with 木头人蹦迪's `joy` and `cancan` |
| `cny.py` | nine for January 21 to the lanterns, on suona, flute, plucked and hammered strings, drums and gongs: 金蛇狂舞, 旱天雷, 凤阳花鼓, a wedding march taken down in 1884, a song about visiting on New Year's Day, and for quiet hours 老八板, 紫竹调, 茉莉花 and 新年好 on a music box; with 木头人蹦迪's `newyear` and `jasmine` |
| `make.py` | writes `public/sounds/<feast>/*.mp3` and `src/lib/feastFiles.ts` |

They are played and mixed in the studio of [木头人蹦迪's songs](../freeze_songs/README.md) (`studio.py`,
`session.py`), which says what to install; Surge isn't needed here. `python make.py newyear auld danube` makes those
two again (about 20 seconds each), `python make.py newyear` all of a feast's, `--wav=folder` keeps the uncompressed ones too.

Each has a beginning and an end that rings out, about a minute in all, so one follows another. A new
recording has a new name (its hash), because phones keep a file for good. A new song also wants a place in its feast's
`pools` (`src/lib/feasts.ts`): which hours suit it. `tests/feasts.test.ts` says what's missing.

## How loud

The lively ones are mastered to -14 LUFS, the quiet ones (`calm`) to -17 with little compression. The player
evens them out: the everyday station comes to about -22.6 LUFS at the site's output and so do these, with
`FEAST_VOLUME` (`src/lib/music.ts`) at 0.46 and the quiet ones 1.3 times that.

## How they were checked

By measuring, since nobody could listen while they were made: every bar adds up, no two notes a semitone apart are held
against each other but where the composer did it, every section of every song has its parts sounding, nothing clips, the
ends ring out, and in a browser one follows the other on the beat. The tunes were compared with public
transcriptions, note by note. It can't tell whether an arrangement is lovely: ears can. To leave one out, take its id out
of its feast's `pools`.
