# The autopilot

Plays the party games the way somebody would who has never seen them: it looks for what can be pressed and
presses it. It knows nothing about any one game, so it goes on working when a screen changes (the older
Python walks in `scripts/` name the buttons they press, and many of those names have changed since). Made
for the check before a party (Steve, 2026-12-24: 「深度的全站检查」).

It can tell whether a game opens, goes on, ends and leaves nobody stuck, and whether anything breaks on the
way: an error in a page's code, a page wider than the screen, a button off its side,
somebody's name cut by the screen's edge, 「这里出了点问题」. It can't
tell whether a game is any good, and it isn't a test of the rules (`tests/engine.test.ts` is).

Both local servers first (HANDOFF.md, Run the site locally): the rooms server on 8787, the site on 5173.
It refuses any other address, because it presses whatever it sees.

```sh
cd site
node scripts/autopilot/solo.mjs                    # every one-phone game, a minute each
node scripts/autopilot/ways.mjs                    # every way out of a one-phone game: back, 大厅, and is the front page alive
node scripts/autopilot/tables.mjs                  # every game of a table: a big screen and four phones
SIT=16 node scripts/autopilot/tables.mjs 40 谁是卧底  # with sixteen more people who only sit: a full table of twenty
node scripts/autopilot/evening.mjs                 # one table all evening, game after game, its memory weighed
SAY=1 node scripts/autopilot/ears.mjs              # who makes a sound with a big screen at the table: only the big screen may; what each played
node scripts/autopilot/accidents.mjs               # no signal, reloads, somebody late, the host gone
node scripts/autopilot/bare.mjs                    # styles a screen asks for and never loads (it lists, you decide)
node scripts/autopilot/film.mjs 60 kings-game      # a picture of every new screen of a one-phone game, on one sheet
node scripts/autopilot/film.mjs first 国王游戏       # the first screen of a table's game: host, guest, big screen
```

The first argument is the seconds for each game, the second the games (`accidents.mjs` takes only the
games, or `all`). `SIT=6` makes a table of ten in the evening and the accidents too, `SAY=1` prints what each phone
pressed, `PHONES=6` seats more of them, `COPY=1` has the ones who only sit do what the second phone does, each a moment later (a vote for somebody else, words of their own), so a full table gets to every page of a round; `ENGINE=chromium` plays in
Chrome's engine instead of Safari's. `TV=852x342` is an iPhone on its side mirrored to the television, `PHONE=320x568`
the smallest phone there is, `IN=en` a table that reads English.

Quicker, and without this computer: put the label `autopilot` on a pull request, and GitHub's machines play all of it
at once, about half an hour (`.github/workflows/autopilot.yml`; on a computer with two cores one round of the table
games alone takes that long).

`film.mjs` breaks nothing and judges nothing: it is for whoever looks (`local-shots/film/`, one sheet a game). Changed
a game's screens? Film it before and after. A sheet holds eighteen screens; `FROM=18` plays on past those and shows the
next ones.

`tables.mjs` leaves a picture of the big screen and of the host's phone
for each game in `local-shots/autopilot/`, and one of what was wrong as it saw it (`wrong-…`): look at them, the script can't. Seven pages with 3D in them on a machine
without a graphics card are slow (`still for 15 s`): that is the machine, not the game.
