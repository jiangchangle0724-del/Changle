# hc-C2: passers-by throw punches too

**Area:** 藏在人群里 · Hide in the Crowd, `games/hide-crowd`. Read `games/hide-crowd/README.md`, the
top of `games/hide-crowd/DESIGN.md` (the rules, and "What a design change has to keep"),
`src/room/protocol.ts` (what each screen is told) and, in `src/engine/index.ts`, `startPunch`,
`startDistract`, `resolvePunch` and the per-body loop of `advanceMatch` first.
**Files:** `games/hide-crowd/src/engine/index.ts`, `src/room/room.ts` (only if a view needs it),
`src/client/i18n.ts`, `src/client/ui/Play.tsx`, `src/client/ui/roundFx.tsx`, `DESIGN.md` (one
bullet under the rules), tests under `games/hide-crowd/tests/` (a new `crowdPunch.test.ts`, and
existing tests only where a passer-by's punch changes what they check). Nothing else.
**Commands** (Node 22, in `games/hide-crowd`): `npm ci`, `npm run typecheck`, `npm test` (157 tests
today), `npm run build`. Paste the outputs into the PR.
**Branch and PR:** one branch `codex/hide-crowd-c2-crowd-punches`, one pull request against `main`.
Do not merge, do not push to `main`.

## Why

In the Steam original everyone in the crowd now and then punches whoever is next to them, and
whoever it lands on is simply unlucky. Two things follow, and both are the game: a punch alone no
longer gives a player away (it may be one of the crowd's), and a crowded spot has a cost. Here a
punch has so far always been a player's (or a distraction's, or the theatre's drill), so every
punch on screen is a clue. Steve asked for the Steam list one item at a time (2026-11-25); this is
the next one.

## The rule

1. **A passer-by's punch is a punch like any other.** Now and then a passer-by throws one at the body
   in front of it: the same wind-up (`PUNCH_WINDUP_MS`), reach (`PUNCH_RANGE`), arc (`PUNCH_ARC`) and
   pose timing as a player's, set up with `attackResolveAt` and resolved by `resolvePunch` in the
   same tick loop. Nothing on any screen tells it from a player's punch.
2. **What it lands on** (in `resolvePunch`, a branch for an attacker that is a passer-by):
   - nothing (the body moved away during the wind-up): nothing happens, and no event (a player's
     miss is a `swing` the room counts against them; a passer-by has nothing to count);
   - a passer-by: exactly what a player's foul does to both bodies: the target goes down
     (`STUN_MS`, recoil 12, a resting plan), the puncher is stunned `NPC_FOUL_STUN_MS` with its
     recoil, and a `foul` event with no actor. On every screen it is a player's foul: the big
     screen's "oops", the same bodies down;
   - a player, or a trickster: the same as a passer-by hit (`STUN_MS`, recoil 12 not a tag's 17, the
     puncher stunned), and a `foul` event with no actor and that player as its target, so only their
     phone has `onYou`. No score, no `spottedBy`, no run or streak change, no tagger shown, no
     hide-away (they get up where they fell: a tagged player moves away, this one doesn't), no
     `fooled` for a trickster. Their blend, punch under way and decoy are cancelled as when stunned
     by anything else.
3. **When.** Each passer-by draws from its own dice, seeded from the round's seed, its id and the
   tick (`seeded`, `idHash`): the same evening twice is the same evening, on the server and in
   practice. A passer-by may start one only when all of these hold:
   - the round is on, past its first 8 s and before its last 10 s, and not in overtime;
   - it's on its feet, not leaving (`leavingNow`), not decoying, not punching, and at least
     `CROWD_PUNCH_REST_MS` (20 s) since its own last punch;
   - no crowd moment is on (`momentAt`: the horn, the busker, the blackout, the bike, the
     firecrackers, the drill, the follow spot: the crowd is busy then), and none ends within the
     wind-up;
   - some body (a passer-by or a player) is on its feet within `PUNCH_RANGE` inside its arc, so it
     punches at someone, not at the air (punching the air is the distraction's job);
   - nobody else in the crowd started one within the last `CROWD_PUNCH_GAP_MS` (2.5 s), so they
     never come in bunches.
   Among the passers-by that may, the chance per tick is set so that a round has about one every
   `CROWD_PUNCH_EVERY_MS` (12 s) on average, whatever the crowd's size (fewer passers-by, each
   punches a bit more often). Put the three numbers together under one comment with the reasoning.
4. **Nothing else changes.** The announcer, scores, the match's totals, penalties, awards and the
   results count players only, as now; a passer-by's foul isn't a player's foul. A trickster can be
   hit like anyone; it isn't credited for drawing a passer-by's punch.

## On the screens

- `src/client/i18n.ts`: one new key for the phone of a player a passer-by knocked down, Chinese first,
  short, the tone of the others: zh 「路人一拳把你撂倒了」, en "A passer-by punched you!". Put it with the
  other notices.
- `src/client/ui/Play.tsx`: a `foul` with `onYou` shows that key (in `useNotice`; it's a bad one, so
  add it to `BAD`). A `foul` with `byYou` stays "That was a passer-by. Stunned!".
- `src/client/ui/roundFx.tsx`: a `foul` with `onYou` plays what a knock-down by the bike or a
  firecracker plays on the phone it happened to (the thud and the buzz). The big screen keeps its
  "oops" for every foul.
- Nothing in the 3D: a body whose pose goes `windup`, then `punch`, already throws a punch with its
  swoosh, and a body that goes `stunned` already falls.

## Tests (`tests/crowdPunch.test.ts`)

Drive `createMatch` and `advanceMatch` (and `Room`, for the views) the way `tests/engine.test.ts` and
`tests/room.test.ts` do, time a number the test moves on in `SIMULATION_STEP_MS` steps:

- over 20 full rounds of every place with 4 players standing still in the crowd, the passers-by's
  punches per round average 10 to 20, never two within 2.5 s, none in the first 8 s or the last 10 s
  or in overtime, none during a crowd moment, none by a stunned, leaving or decoying passer-by, and
  each passer-by at most once every 20 s;
- a passer-by's punch landing on a passer-by: both down for exactly a foul's times, one `foul` event
  with no actor and no target;
- landing on a player: the player down `STUN_MS`, not moved away after; scores, `spottedBy`, `runs`,
  `firstBlood` and the player's `fouls` unchanged; the event's target is that player, so only their
  view has `onYou`, and no view has `byYou`;
- landing on a trickster: down, not credited (`fooled` unchanged), no `fooled` event;
- the same seed twice gives the same punches at the same ticks;
- the views at a passer-by's punch are the same on every screen but for that one `onYou` (bodies,
  poses, events), so no screen learns more than another.

Run the whole suite: a passer-by's punch may land on a body an existing test expects on its feet.
Where one does, keep the test's meaning (for example, give that test a crowd that can't punch:
an option on `createMatch` for tests only, or a seed where it doesn't happen, said in a comment),
never by weakening what it checks.

## Done when

The commands pass; the PR says what each rule's number came to over the 20 rounds (punches per round,
how many landed on players, on passers-by, on nobody), and which existing tests needed a crowd that
can't punch and why. Claude reviews it, checks it in a real round, and merges it.
