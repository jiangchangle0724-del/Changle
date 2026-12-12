# hc-C1: rooms under stress, and what a screen keeps too long

**Area:** 藏在人群里 · Hide in the Crowd, `games/hide-crowd`. Read `games/hide-crowd/README.md`, the
top of `games/hide-crowd/DESIGN.md` (the rules) and `src/room/protocol.ts` (what each screen is
told) first.
**Files:** `games/hide-crowd/tests/stress.test.ts` (new) and helpers under
`games/hide-crowd/tests/stress/` (new). A file under `games/hide-crowd/src/engine/` or
`src/room/` only to fix a bug the test found (see "If it finds a bug"). Nothing under `src/client/`,
`src/server/`, `tools/`, `wrangler.jsonc`, or outside `games/hide-crowd`.
**Commands** (Node 22, in `games/hide-crowd`): `npm ci`, `npx tsx --test tests/stress.test.ts`,
then `npm run typecheck` and `npm test` (everything, 136 tests today) before the PR. Paste the
outputs into the PR. No browser is needed for this card.
**Branch and PR:** one branch `codex/hide-crowd-c1-stress`, one pull request against `main`. Do not
merge, do not push to `main`.

## Why

On 2026-12-10 we found that from a match's second round on, every screen was silent: no calls, no
notices, no sounds (#1353). Each round numbered its events from 1 and the screens waited for a
number past the first round's last. It had been there for weeks, because every test plays one
round, with players who never leave. Real evenings are a match of three places, eight phones, one
that drops off the Wi-Fi mid-round and another that joins late. This card plays those evenings,
thousands of them, and checks what must always hold.

## Part 1: the stress test (code)

Drive the room exactly as the server does: `Room.create`, `join`, `presence`, `handle`, `advance`
(every `SIMULATION_STEP_MS`), `view` (see `src/server/worker.ts` for the order the server calls
them in, and `tests/room.test.ts` for how tests set a room up). No network, no timers, no real
clock: time is a number the test moves forward. All randomness comes from one seeded generator
(write a small one, e.g. mulberry32); a failure prints the seed and the tick, and
`STRESS_SEED=<n> npx tsx --test tests/stress.test.ts` replays exactly that evening. In CI it runs a
fixed list of seeds and stays under about 15 seconds; `STRESS_ROUNDS=<n>` runs more locally.

An evening, generated from the seed:

- 2 to 8 players and 0 to 2 big screens join; some join after the round began, some with the same
  name; one more than the room holds tries to get in.
- The host changes the settings a host can (`match` on or off, `penalties`), phones `vote`, the
  host `start`s. Play whole matches (several places in a row) and single rounds, then `start`
  again from the results, and `lobby` and `start` again. With enough players the room runs a
  knockout (read `room.ts` for when): play those through to a champion too.
- While a round is on, every phone sends what a thumb would, and what a thumb wouldn't: `move`
  with values in and out of range (NaN, Infinity, 1e9, strings where the type allows the wire to
  carry them: `handle` takes what `JSON.parse` gave), `punch` far more often than the cooldown
  allows, `blend`, `distract`, `lights`, `ears` from phones and from screens, messages from ids
  that never joined, messages during the results.
- People come and go as they do at a party: `presence(id, false)` then `true` again mid-round
  (also the host, also someone who has just been tagged, also during overtime, also everyone at
  once), `leave` mid-round, a screen reloading (`join` again).
- Time runs in the server's steps, and now and then in one long jump (a room the platform put to
  sleep: `advance` with a gap of 2 s, 30 s, 10 minutes).
- Twice in an evening, at a random tick, the room is saved and restored the way the server does it
  (`worker.ts` stores `room.st` with `ctx.storage.put`, a structured clone, and builds the room
  again with `new Room(saved)`: so `new Room(structuredClone(room.st))`), and the evening
  continues on the restored room.

After every `handle` and every `advance`, for every online member (each phone, each screen), take
`room.view(id, role, now)` and check:

1. **Nothing throws**, ever, from `handle`, `advance`, `view`, `join`, `presence`.
2. **A frame is sound.** It survives `JSON.parse(JSON.stringify(view))` unchanged; every number in
   it is finite; every body is inside the arena or within the margin the rules let a leaving
   passer-by walk off by; `remainingMs` and the like never go negative or backwards without a
   reason the rules give (overtime, a new round).
3. **Nobody is given away.** This is the game: `DESIGN.md` says nothing marks a player on the big
   screen or in any phone's data. While a round is on (`phase` is `playing`):
   - on a big screen, no body has `me`, `n`, `w`, `by` or `k`;
   - on a phone, only that phone's own body has `me`; `by` appears only on the frame of the player
     who was just tagged, only on their tagger's body, and for no longer than the engine's
     `TAGGER_SHOWN_MS`; `n`, `w`, `k` on nobody;
   - the list of bodies is the same on every screen at the same tick (same length, same order,
     same `x`, `y`, `f`, `vx`, `vy`, `p`, `o`), so nothing can be learnt by comparing two phones
     (if the rules make two screens differ somewhere on purpose, say where in the PR and narrow
     the check to what must match);
   - an event tells a screen who did it only where `protocol.ts` says it may (`who`, `whom`,
     `name`, `byYou`, `onYou`: read their comments and check each against the engine's event:
     `byYou` only on the actor's phone, `onYou` only on the target's, a decoy or a lights event only
     where the comments allow).
   Write the allowed fields down as a table in the test, from `protocol.ts`; a field the table
   doesn't know fails the test (so a field added later has to be thought about).
4. **The numbers add up.** In a round: a player's `runs` entry has `streak <= tags` and
   `best >= streak`; the tag events' calls follow the engine's `tagCall` for the run and count at
   that moment; a tag raises the tagger's score by one and nobody else's; scores never go down
   within a round; a match's totals are the sum of its rounds as `room.ts` defines them.
5. **Events only go forward.** In every view, event ids rise strictly; across rounds of the same
   room every id is above every id of the round before (`EVENTS_A_ROUND` in `room.ts`); the same
   event has the same id on every screen.
6. **Every round ends.** From `start`, `phase` reaches `over` within the round's length plus
   overtime plus a second, whatever the players do or however many have left; a match reaches its
   last place and names its winner; a knockout ends with exactly one champion and every other
   player eliminated exactly once; a player eliminated or offline can't score.
7. **The same evening twice is the same evening.** Run a seed twice: the sequence of views
   (serialised) is identical. Then run it once with the save-and-restore steps and once without:
   identical too (a restore must change nothing a screen can see).

Keep the checks in small named functions with one-line comments saying what would go wrong for a
player if the check failed. Prefer checking through `view` (what screens get); reach into
`room.st` only for what no view shows (the truth about who is a player, for check 3).

### If it finds a bug

It probably will. For each one:

- reduce it to the smallest evening you can (fewest players, fewest ticks) and add that as its own
  named test in `stress.test.ts`, with a comment saying in plain words what a player would have
  seen;
- if the fix is small and plainly right (a guard, a missing reset, a field not cleared), make it in
  `src/engine/` or `src/room/` in its own commit, one bug a commit, and keep every existing test
  passing;
- if the fix isn't small, or the rules don't say what should happen, don't guess: leave that
  named test marked `todo` (`test.todo` / `{ todo: true }`), and describe the case in the PR with
  the seed, the tick and the frame.

Don't change a rule to make a check pass, and don't weaken a check that fails: say in the PR which
check failed and why you think the check, not the game, is wrong.

## Part 2: what a screen keeps too long (read only, a list in the PR)

The #1353 bug was in the client: state kept in a hook's `useRef` across a boundary the author
didn't think of. Read (don't change) `games/hide-crowd/src/client/**` and list in the PR
description every place where a screen's state can outlive, wrongly:

- a round (the play screen `Play.tsx` and the big screen's `TvRound` in `Tv.tsx` stay mounted from
  one round into the next, through the results: see `Room.tsx`);
- a match's next place (another arena, same mounted screens), a knockout's next stage (some
  phones are now watching, not playing);
- a reconnection (`net.ts`: the socket closes and opens again, the views start again) and a phone
  coming back from the background or the lock screen (`visibilitychange`);
- the big screen's replay, then the next round; the lobby demo on the big screen, then a real
  round; practice (`practice.ts`), round after round.

Look at every `useRef` and module-level `let`/`const` that holds something about the round, the
arena, the events, the player, a timer or the sound (`sound.ts`, `predict.ts`, `fresh.ts`,
`ui/roundFx.tsx`, `ui/replay.ts`, `ui/Arena3D.tsx`, `ui/ArenaFallback.tsx`, `ui/Controls.tsx`,
`ui/cinema.ts`, `ui/Play.tsx`, `ui/Tv.tsx`, `ui/Room.tsx`, `ui/Result.tsx`, the coach and the
lobby). For each finding give: `file:line`; what a player would see or hear go wrong, and after
which boundary; how sure you are (certain, likely, maybe) and why; the smallest fix you'd make.
Order them by how much a player would notice. Say also which files you read and found nothing in,
so we know what was covered. Don't open a second PR for these and don't fix them in this one:
Claude takes the list from there.

## Done when

- `tests/stress.test.ts` runs the fixed seeds in CI time, every check above is in it, and
  `npm run typecheck` and `npm test` pass (a bug you couldn't fix is a `todo` test, described in
  the PR);
- the PR description has: the commands' outputs, the bugs found (seed, what a player would have
  seen, fixed or not), and Part 2's list.
