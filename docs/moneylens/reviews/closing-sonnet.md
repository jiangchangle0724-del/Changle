# SEC-9 review: closing MoneyLens, and shutting it at once (ADM-5) — Claude Sonnet

3 December 2026. The non-author review (SEC-9) of commit 55c1b564. The change adds a `CLOSING` day: sixty
days' notice on every signed-in screen, export kept working, no new vault, then everyone's data erased by the
registry. It also makes a shut gate take the session's cookie.

The reviewer read the diff with `gate.ts`, `account.ts`, `registry.ts`, `sweep.ts`, `worker.ts`, the app's
`door.ts`, `Closing.tsx` and `App.tsx`, and the tests. They ran the closing, shell, sweep and settings tests
(78 of 78) and the typecheck.

**Verdict: approve with changes.** No path erases data before the later of the day and sixty days after
the server first saw it. The findings were about honesty, availability and robustness.

Checked with no issue:
- The cookie is cleared only after the origin check, so another site cannot clear it, and only the
  session's cookie is touched.
- A malformed day reads as no closing.
- A past day in 2026 is safe, because of the sixty days.
- A new stamp comes before each erasing, as in the sweep.
- Export is untouched: only `vault/start` is refused.

## Findings, and what was done

1. **Should fix (honesty): the notice showed the day set, not the real time.**
   - The real time is the later of the day and sixty days after the server first saw it. A day set under
     sixty days away showed an earlier date than the real one.
   - After that date, the screen said "closed" and dropped the export hint while the data was still there.
   - **Done.** When a screen asks where it stands, the vault's object asks the registry for the real time
     (`Registry.closingAt`). The sixty days are taken to the next midnight in Vancouver, so the day on the
     screen is the day.
   - If the registry cannot answer, the screen shows the day set. That is never later than the real time,
     so nobody waits too long to export.
   - "Closed" on the screen goes by that real time.
   - Tested: a day already past shows sixty days from the first sight, at 08:00 UTC.

2. **Should fix (export): a shut gate did not hold the erasing.**
   - With the gate shut during the notice, nobody could export, yet everything would go at the time.
   - **Done.** Nothing is erased while the gate is shut. The registry looks again daily while anyone's data
     is left, and stops once nobody's is. A sign-in, which needs the gate open, sets the alarm again.
   - The days the gate was shut still count; the steps say to set a later day to give people time again.
   - Tested: shut, nothing erased and a look a day later; open again, everything erased.

3. **Should fix: failures could starve the rest.**
   - The erasing always began at the first account, so twenty-five that kept failing would hold up all
     the others.
   - **Done.** Each waking begins at a different account (`windDown`'s start). Tested with twenty-five
     failing accounts.

4. **Should fix: an alarm could be lost.**
   - When a sweep began before the time and ended after it, no alarm was set.
   - **Done.** The alarm is set unless the closing itself ran. A sweep that ran past the time sets it for
     that time, so it fires at once.
   - Found while testing, and fixed too: a log line that fails no longer changes when the registry wakes
     next. The time is set before the line is written.

5. **Nit: setting removed and put back with the same day before the registry was reached keeps the first
   sight.** **No change**: that notice was shown. Written in the assessment.

6. **Nit: the first sight can be noted by an old open page that does not show the notice.** It errs late,
   which is safe. **No change.**

7. **Nit: weekly wakings after the closing; a write on every sign-in when not closing.**
   - **Done.** With the gate shut and nobody left, the registry stops waking.
   - Forgetting a closing now writes only when there is one to forget.

8. **Nit: erasing an account drops its queued letters.** That is meant: everything goes. **No change.**

Tests: 1038 on Node (`npm test`), 21 against the real worker (`npm run test:server`), 90 pictures in the
browser with axe (`npm run test:app`), typecheck clean.
