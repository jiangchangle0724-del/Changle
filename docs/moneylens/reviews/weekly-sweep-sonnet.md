# SEC-9 review: the weekly sweep (ARCH-10) — Claude Sonnet

2 December 2026. The non-author review (SEC-9) of the weekly sweep: once a week the registry's alarm asks
the accounts service which accounts it still has (`Handoff.exists`) and erases, as the deletion notice
does, the data of those it does not. The reviewer read commit 888ebf46 (`sweep.ts`, `registry.ts`,
`worker.ts`, `tests/sweep.test.ts` and the shell and door tests) and ran the tests.

**Verdict: approve with changes.** No blocking defect: every answer the sweep cannot read stops it with
nothing written, an account is erased only when two sweeps at least six days apart find it missing, and
erasing goes through the same steps as the notice (new stamp, erase, forget). Findings 1 to 3 to be done
before merge.

## Findings, and what was done

1. **Medium: a sign-in did not clear the missing mark.**
   - An account wrongly found missing, then signing in, kept its mark, so a second wrong answer a week
     later would erase it with no further wait.
   - **Done.** `noteAccount` (every sign-in goes through it, after the service traded the code) deletes
     the mark. Tested: an account signing in after being noted is noted afresh, not erased, when it is
     wrongly missing again a week on.

2. **Medium: the "too many missing" guard could stick.**
   - It counted every missing account, those noted at earlier sweeps included. Once more than half of the
     registry was noted, every sweep after stopped, and none of them could ever be erased.
   - **Done.** Only the newly missing (no mark yet) count toward the share. Tested with a case the old
     rule stopped: three of six noted, a fourth newly missing, believed; the three erased a week after.
   - The meaning of the error it logs, and the manual route for a genuine mass deletion whose notices
     were all lost (the accounts service sends `Internal.accountGone` again), are in the brief.

3. **Medium/low: an empty answer from the service, for a small registry.**
   - Under four accounts the share is not looked at, so an empty answer, the likeliest look of a fault,
     would have marked everyone missing at once.
   - **Done, then redone after the second look (below):** an answer that every account is missing is
     believed, but at such a sweep only an account missing for four weeks (less a day) is erased, and an
     error is logged each time. The trade-off for registries under four is in the brief.

4. **Note: scale.** One call to the service per hundred accounts plus up to twenty-five erasings per
   waking; a registry of about a hundred thousand would reach a Worker's limit on calls in one waking.
   **No change**; recorded in the brief and the assessment.

5. **Note: `deleteAll` and the vault's own alarm.** Whether emptying an account's object also clears an
   alarm it had set predates this change (the notice does the same). **No change**; noted for the
   erasing's next review.

6. **Test gaps.** Added:
   - The registry's alarm through the shell: set by the first account noted; after a sweep it wakes a
     week later, or a day later when the service gives no answer.
   - An account deleted at changle.ca whose notice was lost: noted by the first sweep, erased by the
     second a week on, with a new stamp first, and the account still there untouched.
   - The share exactly at four asked (two missing believed, three not); an answer naming an account twice;
     a page of a hundred and one asks twice; an empty answer.

## The second look (commit 4b1a787c)

The same reviewer read the changes above and ran the sweep and shell tests (55 of 55) and the typecheck.
**Verdict: approve with changes.** Findings 1 and 2 fixed; the first fix of 3 made a new way never to
erase a gone account.

1. **Medium: an empty answer is also the true answer when every account on a page is gone.** A registry
   of one to three accounts all deleted, or a last page of one account that is gone, would have stopped
   every sweep, retrying daily, never erasing.
   - **Done.** An empty answer is an answer again. When every account asked about is missing (the shape a
     fault takes, and the truth once the last of a few accounts is deleted), the sweep notes them but
     erases only those missing for `CONFIRM_ALL` (27 days), and logs an error each time. A page that is
     all gone while others are not is believed like any answer. Tested: a lone account whose notice was
     lost is erased at the fifth sweep and not before; a last page of one gone account is erased a week
     on; and a fault answering everyone missing just after half the registry went erases nothing for two
     weeks, then, mended, only those really gone.
   - Found while making this change, and closed by it too, a gap in the first fix of finding 2: with half the registry noted, a fault making
     everyone missing counts only the other half as newly missing, which is not more than half; the four
     weeks hold there too.
2. **Low: the sign-in that clears the mark was tested only on the registry's function.** **Done.** A
   shell test signs in through the worker an account the service wrongly left out, and the mark is gone.
3. **Checked, no issue:** a sign-in racing a sweep can at worst note the account again later; the share
   test fails under the old rule; the alarm test covers both reschedules; duplicates and paging are fine.

Tests: 1025 on Node (`npm test`), 21 against the real worker (`npm run test:server`).
