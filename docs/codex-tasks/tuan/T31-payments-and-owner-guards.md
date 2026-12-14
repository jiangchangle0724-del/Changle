# T31: 收款和站长误操作 from R1: only clear deposits are ticked; re-saving a shop changes only what was changed

**Files:** `tools/tuan/src/engine/reconcile.ts`, `tools/tuan/src/client/ui/Payments.tsx` (the ticking only),
`tools/tuan/src/client/ui/Owner.tsx`, `tools/tuan/src/engine/shop.ts`, `tools/tuan/src/server/store.ts` (the owner's shop
save only), `tools/tuan/src/server/worker.ts` (`/api/admin/shops` only), the words in `tools/tuan/src/client/i18n-my.ts`;
tests in `tools/tuan/tests/engine.test.ts` (or the reconcile tests next to it), `tools/tuan/tests/api.test.ts`,
`tools/tuan/tests/e2e/merchant.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

From [R1](../../audit/tuan-codex-review-2026-12-13/README.md). Failing test first, then the fix.

1. **B4, 转出也被预选为到账**: `readNotices` / `matchNotices` (`engine/reconcile.ts:55–82,119–141,214–226`) mark a bank
   line `sure` when its code and amount match, even when it says the money went out (`E-TRANSFER SENT`, a debit
   column) or is still waiting (`Your funds await!`). Only a line that clearly says money came in and was deposited,
   with a code and an amount that match one order alone, is ticked for the merchant. Sent, pending, cancelled,
   declined, reversed and refunded lines are never ticked; unknown wording and amount-only matches stay "check it
   yourself". Keep what works now: one payment for several orders, the duplicate warning, the near matches. The green
   「对上了」 hint, the ticking and the success sound all follow this one judgment. Tests: English, French and Chinese
   samples of each kind (Interac and the big Canadian banks' wordings, made up), each with the right result, and three
   more: one transfer pasted first as a pending notice and then as deposited (only the deposit is ticked); sent and
   received lines in one paste; a bank line whose words contradict the payment's memo (not ticked). The bank's text still never leaves the phone.
2. **B10, 站长重存会改变营业资格**: `POST /tuan/api/admin/shops` (`server/store.ts:987–995`) treats a save of an
   existing slug as a full replace: a form that leaves out `status` and `demo` makes a paused demo shop `live` and
   `demo = 0`, and replaces its members. Make creating and changing separate: creating with a slug that exists is
   `409`; changing updates only the fields sent; `status`, `demo` and the member list change only when sent on
   purpose, and `Owner.tsx` shows what will change and asks once before it does. Tests: renaming a paused demo shop
   leaves it paused, demo, and with its members; creating over an existing slug is refused.

Other cards (T28–T31) run beside this one and add tests to the same files: put yours in `describe` blocks of their own
at the end of each file, with their own small helpers if needed, and touch no one else's.

## Done when

The command above passes in full, each fix has the test that failed before it, and nothing outside the files above
changed.
