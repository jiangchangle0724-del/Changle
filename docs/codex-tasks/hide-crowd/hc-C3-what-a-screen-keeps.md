# hc-C3: what a screen keeps too long, fixed

**Area:** 藏在人群里 · Hide in the Crowd, `games/hide-crowd`. Read `games/hide-crowd/README.md` and
`src/room/protocol.ts` first, then the table under "Part 2 · What survives a boundary" in pull request
#1422's description (github.com/jiangchangle0724-del/Changle/pull/1422): this card fixes the rows
named below, which that review found by reading the code.
**Files:** under `games/hide-crowd/src/client/`: `fresh.ts`, `predict.ts`, `ui/roundFx.tsx`,
`ui/Room.tsx`, `ui/Play.tsx`, `ui/Controls.tsx`, `ui/Coach.tsx`, `ui/ArenaFallback.tsx`, `ui/Tv.tsx`,
`i18n.ts` (only if a fix needs words: Chinese and English both); new small modules under
`src/client/` for logic a test can reach; tests under `games/hide-crowd/tests/` (unit) and
`tests/e2e/` (browser). Nothing under `src/engine/`, `src/room/`, `src/server/`, or outside
`games/hide-crowd`.
**Commands** (Node 22, in `games/hide-crowd`): `npm ci`, `npm run typecheck`, `npm test` (171 tests
today), `npm run build`, and the browser tests as `README.md` says (`wrangler dev` with the test
settings, then `npx playwright test --project=chromium`) if your environment can run them; if it
can't, say so in the PR and Claude runs them. Paste the outputs.
**Branch and PR:** one branch `codex/hide-crowd-c3-boundaries`, one pull request against `main`, one
commit per fix. Do not merge, do not push to `main`.

## Why

The #1353 bug (every screen silent from a match's second round on) was a screen keeping something
across a boundary it never noticed: a round ending, a reconnect, a phone locked and unlocked. #1422
read the whole client for more of the same and listed what a player would notice. These are the ones
it was sure of, and the ones a player would notice most.

## The fixes (each its own commit, smallest change that does it)

1. **A "fooled" or overtime notice that never goes** (`ui/roundFx.tsx` around 410–423 and 453–469):
   expire each shown notice by its own id in an effect of its own, and clear them when the round
   changes, so a later event can't cancel the timer that would have hidden it.
2. **Old hits played again after a reconnect or an unlock** (`fresh.ts` and its callers in
   `ui/roundFx.tsx`, `ui/Play.tsx`, `ui/Tv.tsx`): the first frame after a gap in the line (the
   session going offline and back, or the page hidden for more than a few seconds) marks every event
   in it as already seen, instead of buzzing, speaking and showing them all at once as if they had
   just happened. An event that really is new in that frame is lost: that is the trade, say so in a
   comment. Keep the rule that an empty list forgets nothing, and that a list numbered lower is a new
   round's.
3. **A queued call that speaks over the next place, the replay or the results**
   (`ui/roundFx.tsx` around 315–361): clear the queue, its timer, the busy flag and the banner when
   the round changes, when the session changes, and when the big screen's replay takes over. The last
   call of a round may still finish while the results land.
4. **A dropped line that looks live** (`ui/Room.tsx`, `ui/Play.tsx`): from going offline until the
   first frame on the new line, the phone shows the reconnecting banner (it already exists) and its
   buttons and stick send nothing; the big screen shows the same banner over its picture. Today the
   banner shows only while offline, and the first moments after the socket opens show a frozen frame
   as if it were live.
5. **A stick that outlives the page** (`ui/Controls.tsx`, `predict.ts`): when the page is hidden, the
   round or the player's role changes, or the line comes back, let go of every input (thumb, keys,
   gamepad), `forgetStick()`, and send a stick only once there is one to send. A phone unlocked
   mid-round must not walk on by itself or snap back.
6. **Practice tips that come back** (`ui/Coach.tsx` around 44–53): once the tips have all been shown,
   or dismissed, they stay gone for Play again too.
7. **A stall that stays lit, a shake that sticks** (`ui/ArenaFallback.tsx` around 113–131): clear
   the lit stall and the shake class when what lit them goes away, not only on their timers.
8. **The big screen lobby's highlighted step** (`ui/Tv.tsx` around 155–173): one expiry, keyed to
   the step and the demo round, so a newer highlight isn't cleared early and an old one doesn't stay.
9. **A line said twice** (`ui/Play.tsx`, `useNotice`): `if (mine.t === "foul" && mine.onYou) key =
   "crowdHit";` appears twice; keep the first.

## Tests

- For 2, 3 and 5, move the decision into a small function a unit test can call (for example
  `freshAfterGap(events, seen, gap)`, a call queue with `reset()`), and test it: a reconnect frame
  with old events plays nothing; the next frame's new event plays; a round change empties the queue.
- If the browser tests run where you are: one test in `tests/e2e/room.spec.ts` with two phones, where
  one goes offline (`context.setOffline(true)`) for a few seconds mid-round while the other scores,
  then comes back: it shows the reconnecting banner while away, and nothing it missed is shown or
  played as new when it returns.
- Everything else must keep passing as it is.

## Done when

The commands pass; the PR says, per fix, what a player saw before and sees now, and what wasn't
fixable within these files. Claude reviews it, checks it on a phone, and merges it.
