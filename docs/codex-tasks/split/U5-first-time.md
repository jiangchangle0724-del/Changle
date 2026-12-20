# U5: 第一次来: the empty page sells it, a sample ledger to play with, a new ledger shows the way

**From:** Steve, 2026-12-19 (beat every app like it; simple enough for a primary-school kid). Since U3
every 结清图 carries a QR code to `changle.ca/split?from=poster`, so the empty page is now the first
thing most new people see. Today it's an icon, 还没有账本 and two sentences.
**Files:** `site/src/split/Ledgers.tsx` (the empty list), `site/src/split/LedgerPage.tsx` (an empty
ledger), `site/src/split/SplitApp.tsx` (the sample's address), a new `site/src/split/sample.ts` (the
sample ledger, pure data built by a function), a new `site/src/split/FirstTime.tsx` if the empty page
wants its own file, `site/src/split/words.ts`, `site/src/split/split.css`, and a test for `sample.ts`
in `site/tests/split-screens.test.ts` or a new `site/tests/split-sample.test.ts` (with its line in
`.github/workflows/site.yml`).
**Command:** `npx tsx tests/split-screens.test.ts` (and the new test), then everything CI runs
(README in this folder).

## What to build

1. **The empty list says what this is in three seconds.** Signed in or not:
   - At the top, a small scene made of the app's own pieces, not a picture: a ledger card like the
     list's (a name, three faces, 你该收 $42.50 in green), and the 两清 seal stamping onto its corner
     once, 600ms after the page shows (`--ease-pop`; reduced motion: already stamped).
   - The line `firstTitle` zh `一起出去玩，钱的事交给两清`, en `Out together? Leave the money to us`.
   - Three steps in a row, each an icon and two to four words: `firstStep1` zh `边玩边记`, en `Note as
     you go`; `firstStep2` zh `朋友扫码加入`, en `Friends join by link`; `firstStep3` zh `最后转一次`,
     en `Settle in one go`.
   - The main button as today (登录，开一个账本 / 开一个账本), and under it a quiet one,
     `trySample` zh `先看看示例`, en `See an example`.
2. **A sample ledger to play with**, at `/split/sample`, made by `sampleLedger(lang, now)` in
   `sample.ts`: 惠斯勒周末 / Whistler weekend, five people (you and four friends), seven expenses over
   three days (food, gas, lodging, lift tickets, groceries, one paid by two people, one in US
   dollars), one transfer already marked paid. It opens like a 查看链接 does today (everything to look
   at, nothing to change: `viewing`), with a band at the top: `sampleBand` zh `这是示例，随便点`, en
   `An example: tap around`, and its button `sampleStart` zh `照这样开一个`, en `Start one like it`
   (to 开一个账本, signing in first as today). Nothing is saved, sent or counted as a ledger; the
   phone's back returns to the list.
3. **A new, empty ledger shows the way.** Instead of 还没有账 and two sentences, three steps as a short
   checklist, each a row you can tap: `doFirst` zh `记第一笔`, en `Add the first expense` (opens
   记一笔); `doInvite` zh `叫朋友进来`, en `Bring your friends in` (opens the invitation); `doSettle`
   zh `最后看结清`, en `See who pays whom` (the 结清 tab). A step is ticked once done (an expense
   exists; someone besides you has joined or the invitation was copied or shared; 结清 was opened); the
   list leaves once the first two are ticked.

## Rules

- Tokens only, night colours, taps at least 44px (48 in the step rows), every word in both languages,
  short and plain. Reduced motion: nothing stamps or moves.
- The empty page stays light: no new library, nothing big to download first (the home page budget in
  `site/scripts/budget.ts` is unaffected; this is the split's own chunk).
- The sample has no real people; its names are the ones the tests already use.
- Today's behaviour for signing in, starting a ledger and invitations stays as it is.

## When it's done

The command passes and CI is green. The PR shows the empty page (signed out and in), the sample
ledger (账目 and 结清) and a new ledger's checklist at 390x664 (Chinese) and 320x568 (English).
