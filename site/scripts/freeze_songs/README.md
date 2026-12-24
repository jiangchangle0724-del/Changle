# 木头人蹦迪's songs

Twenty songs arranged and mixed for the game (Dec 23, 2026): tunes everybody can hum, all old enough to
be anybody's (their composers died before 1950, or nobody knows who they were), and five of our own. Each
is one loop of 24 to 33 bars with three or four sections, every one opening on a tune, because a round can
start on any of them and stops without warning.

| File | What it is |
| --- | --- |
| `songs.py` | the songs: notes, chords, drums, which sounds play them |
| `studio.py` | the notation, the instruments, the drums, the mastering |
| `session.py` | one song's tracks: their loudness, place, echo and room, the kick pushing them down |
| `make.py` | writes `public/sounds/freeze/songs/*.mp3` and `src/party/freeze/songFiles.ts` |

`python make.py swans jig` makes those two again (about 20 seconds each), `python make.py` all of them. The
page plays them in `src/party/freeze/tape.ts`. A new song also wants a line in `FREEZE_SONGS`
(`src/shared/engine/games/freezeRound.ts`) and a name in `src/party/freeze/songs.ts`; the engine test says
what's missing.

## What it needs

* Python 3.11 or later with `numpy scipy soundfile pedalboard pyloudnorm pyfluidsynth`, and `ffmpeg`.
* FluidSynth and the FluidR3 orchestra (`apt install fluidsynth fluid-soundfont-gm`; `FREEZE_SF2` if it's
  not at `/usr/share/sounds/sf2/FluidR3_GM.sf2`).
* [Surge XT](https://github.com/surge-synthesizer/surge)'s Python binding, built from source (some 20
  minutes on two cores), in the folder `FREEZE_STUDIO` names:

```sh
cd "$FREEZE_STUDIO" && git clone --recursive https://github.com/surge-synthesizer/surge
cmake -S surge -B sbuild -G Ninja -DCMAKE_BUILD_TYPE=Release -DENABLE_LTO=OFF -DSURGE_BUILD_PYTHON_BINDINGS=TRUE \
  -DSURGE_SKIP_JUCE_FOR_RACK=TRUE -DSURGE_SKIP_VST3=TRUE -DSURGE_SKIP_ALSA=TRUE -DSURGE_SKIP_STANDALONE=TRUE \
  -DSURGE_SKIP_WERROR=TRUE -DSURGE_BUILD_TESTRUNNER=OFF
ninja -C sbuild surgepy
```

## How the sounds were chosen

By measuring, since nobody could listen while they were made. Every fitting sound of Surge's and the
orchestra's was tried as the lead of two of the songs, then the best dozen in each song's own mix, and
[audiobox-aesthetics](https://github.com/facebookresearch/audiobox-aesthetics) (a model trained on what
listeners said) scored ten seconds of each. The new songs come out at 7.4 of 10 for enjoyment on average,
the nine played live in the browser at 6.8. It can't tell whether a song suits a party: ears can.
