# C47: evening second look by Codex

**Verdict: request changes.** Reviewed independently of Claude, the author of #1457, #1458 and #1459.
Review base: `056b0b9ff24f0d21aa0125ab4f68070b4e06959a` on fetched `origin/main` (2026-12-12).
The three merge commits are `5fad391d` (#1457), `f26d7b1c` (#1458), and `f11aa1e4` (#1459).
Only this report and `tools/moneylens/tests/review-evening-codex.test.ts` are changed. No production fix is included.
Every account, transaction, amount, date and merchant sample is invented (SEC-12). No real service or financial data was used.

## Findings

### 1. P2 — One category's excess refunds disable every category's detail link (#1457)

Location: `tools/moneylens/web/app/ui/charts.tsx:61` (also `drawable` at line 29).
The button for a category is conditional on the *whole ring* being drawable. With dining at -200 cents and groceries
at 1000 cents, the total is positive but neither category has a button. With dining at -1200 cents, neither does.
The exact net figures remain readable, but a person cannot open even the positive groceries category to inspect or
reclassify its transactions. A refund in an unrelated category therefore removes the new feature for the whole month.

Test: `C47 finding 1: a net refund must not remove drill-down from every category`. The real Ring JSX is shallow-rendered,
with deterministic hooks and its actual formatting/branches; both cases produce 0 actionable buttons instead of 2.
A separate all-positive control produces its button. This is an interaction-availability test, not a screenshot test.

Suggested fix: let the presence of `open` make every listed category actionable, independently of SVG drawability or
its amount's sign. Preserve the exact signed amount and the two-press/keyboard behavior without requiring an arc.

### 2. P2 — `keep` bypasses month and currency boundaries (#1457)

Location: `tools/moneylens/src/app/transactions.ts:96`.
`counted` checks month, currency and open-account status, but `return counted !== null || keep.has(id)` admits a kept
id irrespective of the first two. A November CAD dining transaction is reclassified, so Ledger remembers it in
`moved`. After a device sync changes its date to December, or its account to the USD account, it remains under the
November CAD heading. The heading total correctly becomes zero, making the mismatch particularly confusing.

Tests: `C47 finding 2: keep must not retain a synced line from another month` and the corresponding `currency` test.
Both use two real stores and an in-memory encrypted remote; the unexpected result contains the remembered id.
The cross-currency store edit is deliberately adversarial: this review does not claim the current UI offers such an
account reassignment. The contract should still guard `keep` rather than trust a caller's ids or a changed record.

Suggested fix: enforce month/currency membership before allowing either a contribution or a kept id. `keep` should
relax only category membership. Drop stale remembered ids after sync. A passing control verifies that a reclassified
line in the same month/currency stays visible with zero contribution, as intended.

### 3. P1 — A concurrent confirmation defeats an explicit rejection (#1459)

Locations: `tools/moneylens/src/app/transactions.ts:284`, `tools/moneylens/src/app/relationships.ts:6` and `:88`.
Start with an unsure pair, an invented -1234-cent transfer-worded outflow and a +1234-cent plain deposit. Two devices
have the same snapshot. Device A answers yes; before receiving it, device B answers no. After both sync, both records
contain reciprocal `pair` **and** reciprocal `notWith`. A yes writes `pair`; a no writes only `notWith`, so merging the
independent fields retains both. Reconciliation checks reciprocity only. The reader continues to treat the rejected
pair as a move; the plain deposit's 1234 cents disappear from income. The rejection fields survive but do nothing.
This contradicts C46's stated guarantee that either side naming the other in `notWith` keeps those two apart.

Test: `C47 finding 3: a later rejection on a stale device must invalidate a concurrent confirmation`. The actual pair
id survives where no effective pair is expected. This reproduces through `answerMove`, `openLedger.sync` and the real
transaction reader, not a replacement merge implementation.

Suggested fix: define rejection precedence explicitly and enforce it in effective-pair validation and reconciliation:
a `notWith` on either end must prevent these two from counting as a pair, and clear conflicting pair links. Writing
a cleared pair on rejection alone is insufficient if clearing an absent field does not carry a merge tombstone.
Keep explicit undo working by removing the relevant rejection from both ends. Leave other rejected partners intact.
Any follow-up touching the vault itself still needs the separate SEC-9 review; this PR does not change it.

### 4. P2 — Returning from the default month's detail can jump to a newer month (#1457)

Location: `tools/moneylens/web/app/ui/App.tsx:225` (state at lines 141–142).
The initial overview month is implicit. `overviewMonth` is updated only when the person explicitly picks a period,
not when opening a category. Start with November as the latest month, open its dining transactions, receive a December
transaction while there, then go back. The remounted overview picks December. It should return to November, the month
whose category was opened. Explicitly choosing October before opening it does retain October through back/forward.

Test: `C47 finding 4: back retains the default overview month when a newer month arrives`, enabled with `C47_BROWSER=1`.
Headless Chrome runs the actual App, Overview, Ledger and browser history. Only the account-opening/network boundaries
are replaced with an invented vault and in-memory remote; the December arrival is inserted directly into that store.
Observed month after back: `2026-12`; expected: `2026-11`. No real HTTP request is allowed to leave the browser fixture.

Suggested fix: save `share.month` in `overviewMonth` when opening the category, including the initially selected month.
The same explicit return-context rule should cover the other screens that can be laid over the overview.

## What held

- `spentOn`/`listed` agree with `overviewOf` to the cent for mixed-category splits, reciprocal paired splits (excluded),
  refunds larger than purchases, unfiled money in/out, closed accounts, CAD/USD and same-month dates after today.
  The latter are included by both calculations; the review does not invent a different future-date policy.
- Pagination does not truncate the category total. A synced category change updates classification and removes the old
  contribution while retaining a remembered line within its original month/currency.
- #1458's narrowed certainty rule holds: one-sided card-payment words stay unsure; French transfers and Interac
  e-Transfers worded on both sides are sure; OFX `XFER` on both sides is sure, `PAYMENT` between non-cards is unsure;
  money out of a credit account is a transfer. A line of credit stored as `credit` follows that existing account kind;
  IN-3 has no separate loan kind. Neither model guessing nor a new account-kind rule was introduced by this review.
- Both public merchant word orders introduced in #1458 map to Supermarket 2000 / 超市2000 on invented transactions.
- Two simultaneous no answers sharing a leg remain excluded because the other ends retain their rejections. A legacy
  `unpaired` and a rejection present on only one end also exclude a pairing candidate.
- Separating a pair, syncing, undoing and syncing again restores the pair without erasing an unrelated rejection.
- A merge chain and two concurrent merges preserve the distinct CSV layouts; a layout already equal to the survivor's
  is not duplicated. Two open accounts recognizing the same layout return a new/ambiguous result, never an arbitrary
  existing account. Reconciliation stabilizes, and subsequent unchanged syncs make zero pushes.
- Browser back and forward preserve an explicitly picked month and its category. Reload on the ledger step opens all
  transactions (3 invented lines), retaining the history step. This follows the pre-existing account-filter reload
  policy in App; category/month context is only component state. Recorded as a limitation, not a fifth defect.

## Reproduction and validation

Node `v22.24.0`. The host default is Node 24, so commands used a cached Node 22 binary and placed its directory first in PATH, then invoked the installed npm CLI
with that Node binary. This avoids Windows npm.cmd selecting the system Node. The repository and system installation
were not changed. `npm ci` was rerun under Node 22.
Browser checks use the already installed headless Chrome via the existing `playwright-core`; ordinary `npm test`
does not require Chrome. The test creates no bundle or screenshot files, and all browser requests are fulfilled or
aborted in-process. This is not the full deployed-server `test:app` walk, which was not required by C47.

In PowerShell, from `tools/moneylens`:

```powershell
$c47Node = (npm exec --yes --package=node@22 -- node -p process.execPath).Trim()
$env:PATH = (Split-Path $c47Node) + ';' + $env:PATH
$npmCli = 'C:/Program Files/nodejs/node_modules/npm/bin/npm-cli.js'
& $c47Node $npmCli ci --cache C:/Users/OWNER/Documents/Codex/.npm-cache
& $c47Node $npmCli run typecheck
& $c47Node $npmCli test
# Browser coverage (two additional cases):
$env:C47_BROWSER = '1'
& $c47Node node_modules/tsx/dist/cli.mjs --test tests/review-evening-codex.test.ts
# Optional: turn the documented TODOs into ordinary failing assertions:
$env:C47_VERIFY_FAILURES = '1'
& $c47Node node_modules/tsx/dist/cli.mjs --test tests/review-evening-codex.test.ts
Remove-Item Env:C47_BROWSER, Env:C47_VERIFY_FAILURES
```

Finding tests use numbered `todo` reasons, as C47 requires. TODOs execute their assertions; exit zero does not mean
these defects are fixed. Unmarked reproduction and complete-suite output are recorded in the PR description.
`npm ci` reported 4 dependency vulnerabilities (1 moderate, 3 high) and install-script notices for esbuild/workerd.
These pre-existing dependency results are outside the two-file scope; no dependency or lockfile was changed.

Per-change verdict: #1457 **request changes** (1, 2, 4); #1458 **approve** within the reviewed slice; #1459 **request
changes** (3). Overall: **request changes**. Claude can fix these in a separate implementation PR; no merge, main
push or deployment was performed here.

## Fixed (Claude, 2026-12-12, the PR after #1477)

All four findings were fixed; the tests above run as ordinary tests now (`C47_BROWSER=1` for finding 4's).

1. `Ring`: with `open`, every line of the list is a button, brought forward by the first press and opened by the
   second, whatever the ring can draw.
2. `listed`: `keep` relaxes only the category; a kept line must still be of the share's month, currency and an open
   account.
3. `reciprocal` (`src/app/relationships.ts`): a link is a pair only when named back and neither line names the other
   in `notWith`. A "no" outweighs a "yes" given at the same time on another device; the reconciling pass then clears
   both links. Undo still restores the pair (it takes the rejection off both lines).
4. `Overview` keeps the month it shows (`chosen`) whenever it lays a screen over itself: a category's lines, a review,
   the year report. Coming back finds that month even when a later one arrived meanwhile.
