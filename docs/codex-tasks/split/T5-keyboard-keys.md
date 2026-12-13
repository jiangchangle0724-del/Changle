# T5: the keyboard's 下一项 and 完成 keys do what they say

**From:** the T3 report, `docs/codex-tasks/split/T3-touch-audit-report.md`: items K1, K2, K3, K5.
**Files:** `site/src/split/Ledgers.tsx` (K1), `site/src/split/AddExpense.tsx` (K2, K3),
`site/src/split/SettleView.tsx` (K5), and at most one small helper in `site/src/split/` if two or
more places need the same thing: `AddExpense.tsx` has `doneLeaves` already, reuse it or move it,
don't write it twice. If the helper is pure, a test of it in `site/tests/` and its line in
`.github/workflows/site.yml`.
**Command:** `npx tsx tests/split-screens.test.ts`, then everything CI runs (README in this folder).

## What to do

1. **K1** New ledger: Enter in 账本名 goes to 你的名字; Enter in 你的名字 goes to 还有谁. 还有谁 keeps
its own submit.
2. **K2** 详情's text fields (备注 and the others marked `enterKeyHint="next"`): Enter goes to the next
one shown; the last one shown is `enterKeyHint="done"`, and Enter there closes the keyboard (blur).
3. **K3** 小费 and 税: Enter closes the keyboard, as the payers' and shares' amounts already do.
4. **K5** A reminder's phone: `enterKeyHint="next"`, Enter goes to the email; the email:
`enterKeyHint="done"`, Enter closes the keyboard. Enter never sends a reminder.

Every Enter handler does nothing while an input method is composing (`e.nativeEvent.isComposing`,
or `keyCode` 229): typing Chinese, Enter picks the words. Nothing a player reads changes, and no
words are added.

## When it's done

The command passes, CI is green, and the PR lists what each field's Enter does now.
