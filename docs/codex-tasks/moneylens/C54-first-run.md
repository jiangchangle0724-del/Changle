# C54: the first run in fewer steps

Written by Claude Code for Codex, 2026-12-13. Start from `main`. One branch, one PR: `codex/moneylens-c54-first-run`.
Read `AGENTS.md`, `tools/moneylens/README.md`, `tools/moneylens/DESIGN.md`, this folder's `README.md` and
`docs/moneylens/improvement-plan-2026-12.md` first. Steve wants MoneyLens easier than the best finance apps; this card
is the path from signing in to a first useful home, where every extra tap loses people.

## What to build

1. **Consent** (`web/app/ui/Consent.tsx`): above the five boxes, one "全部同意 / Agree to all" box that ticks the five
   (and unticks them); each of the five stays visible, separate and untickable on its own, and none starts ticked
   (CON-1 is unchanged: what the person agrees to is still recorded box by box). The button that goes on stays in sight
   at the bottom of the screen while the page scrolls, enabled once all five are ticked. Nothing else on the screen
   changes, and no optional consent is ever ticked by "agree to all".
2. **How to get a statement** (`web/app/ui/Import.tsx`): under the file picker, a closed `<details>` "怎么从网银下载账单 /
   How to download a statement from your bank": in a few short steps, sign in to your bank's website (not the app),
   open the account, look for "下载交易 / Download transactions / Export", choose CSV (or OFX/QFX), the dates you want,
   save it, then choose it here; on a phone, the bank's website in the browser often has the same button. Name no bank
   (Steve's decision: every bank is welcome).
3. **After saving** (the "存好了" screen in `Import.tsx`): when lines are left unsorted, the main button is
   "现在分一分（{n} 笔）/ Sort them now ({n})" into the quick sort (`Sort.tsx`), and "好了 / Done" becomes the quiet one;
   with nothing to sort it stays as it is.
4. **The empty home** (`web/app/ui/Dashboard.tsx`, the state with no lines): under "导入第一份账单", a quiet link
   "先看看演示 / See the demo first" to `/demo` (same tab; the demo's own banner already says it is made up).
5. **The export reminder** (`Dashboard.tsx`, VAULT-5): keep it, but after the month card, the unsorted prompt and the
   budgets, not before them, and as one line with its button, not a block.

## Don't

- Don't change what the consent records, its texts in `legal/`, the import's reading or saving, or `src/vault/` and the
  server.
- Colours, sizes, spacing and timings only from `web/app/tokens.css`; tap targets at least 44px (48 where several sit
  close together); every new word in Chinese and English; the demo keeps working (it has no consent or import save).

## Tests

`scripts/check-app.ts`: "agree to all" ticks and unticks the five, each can still be unticked alone, the button is in
sight before scrolling; the help opens; after saving with unsorted lines, the main button opens the quick sort; the
empty home's demo link goes to `/demo`; the export reminder comes after the month card. In `tools/moneylens` (Node
22): `npm ci`, `npm run typecheck`, `npm test`, `npx tsx --test tests/design.test.ts`, `SHOTS=<a folder outside the
repo> npm run test:app`. Look at the new pictures. Paste the outputs in the PR (Chinese and English). Don't merge,
don't push to `main`.
