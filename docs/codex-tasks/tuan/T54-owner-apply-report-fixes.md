# T54: 站长、开店申请、周合集、报表数字的 bug（QA 报告 A01–A04、V03、V04、R06–R09）

**Read first:** `docs/audit/tuan-qa-2026-12-15.md`, items **A01, A02, A03, A04, V03, V04, R06, R07, R08, R09**.
**Files:** the owner's pages (shops admin, import, applications, weekly picks, growth: their components under
`tools/tuan/src/client/ui/`), the apply and sign-in pages (`Apply.tsx`, `SignIn.tsx`), the sales report page
(`Report.tsx`), the matching server handlers in `tools/tuan/src/server/worker.ts` and `store.ts`, a migration if
needed (next free number), the matching rules in `styles.css`, and tests. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

## What to fix

1. **A01** The owner's shop address field takes the full 40 characters, like the apply page and the API; nothing is cut
   without a word; editing an existing shop goes by the exact address, never a shop whose address starts the same.
2. **A02** Approving an application checks it hasn't changed since the owner opened it: if it has, the approval is
   refused and the owner sees the new version to approve.
3. **A03** Importing a shop from a file keeps `demo` and `status` (paused stays paused, a demo stays a demo), or the
   preview says plainly it will be a live shop taking orders and those fields are ignored.
4. **A04** The weekly picks leave out demo shops' group buys.
5. **V03** The sales report's total fits a 320-wide phone at $10,004.65 (smaller figure or wrapping, no clipping).
6. **V04** The growth page's money and buyer count never touch, on 320.
7. **R06** A sign-in error is translated when the language changes.
8. **R07** When applying finds the sign-in expired, the page offers signing in again right there and then says which
   fields to fill again.
9. **R08** The weekly title's counter counts what the field holds (emoji count as one each) and the limit is the same
   for typing, pasting and copying.
10. **R09** A reload of the owner's home asks for the owner tasks once.

## Tests

A failing test first for each item (API tests for A01, A02, A03, A04; e2e in a new `tests/e2e/owner-qa.spec.ts` for the
rest). Made-up data only.

## Done when

The command above passes in full, each item has its test, and nothing outside the files above changed.
