# Task cards for Codex: 两清 · All Square (`site/src/split`)

One card, one branch, one PR. Each card names the only files to change, what it starts from, the
test, the command and when it's done. The plan behind them is `docs/split.md` and the chat's brief
is `docs/briefs/split.md`; you don't need either for a card.

两清 splits a group's bills: who paid what, who owes whom, and the fewest transfers to square up.
Its screens live inside the site (changle.ca/split, `site/src/split/`); its arithmetic is
`site/src/split/core/`, plain TypeScript that the phone and (later) the server both run.

Always:
- Node 22, in `site/`: `npm ci`, then the card's command, then before the PR every step CI runs
  (`.github/workflows/site.yml`: `npx tsc --noEmit`, each `tests/*.test.ts` it lists, `npm run
  build`, `npx tsx scripts/budget.ts`). Paste the output into the PR.
- Money is a whole number of the currency's smallest unit (cents; one yen for yen). No fractions,
  no floating-point money, anywhere.
- Don't touch `site/src/split/core/` (the arithmetic: if a card finds it wrong, say what and why in
  the PR and leave the fix to Claude Code), `site/worker/`, any wrangler config or secret, or
  another card's files.
- Everything a person reads exists in Chinese and English. Short and plain: the site's voice, no
  exclamation marks.
- Tests never use the network.

| Card | What | Files |
| --- | --- | --- |
| [C1](C1-second-opinion.md) | A second, independent implementation of the arithmetic, and a test that runs both over the same 10,000 ledgers | `site/tests/split/second.ts` (new), `site/tests/split-second.test.ts` (new) |
| [T1](T1-photo-view.md) | A receipt's photo seen whole: pinch, pan, double tap, swipe away | `site/src/split/zoom.ts` (new), `PhotoView.tsx` (new), `Photos.tsx`, `site/tests/split-zoom.test.ts` (new) |
| [T2](T2-row-swipe.md) | An expense's row slides aside: 再记一笔 and 删除 behind it | `site/src/split/swipe.ts` (new), `SwipeRow.tsx` (new), `LedgerPage.tsx`, `AddExpense.tsx`, `draft.ts`, `site/tests/split-swipe.test.ts` (new) |
| [T3](T3-touch-audit.md) | Every screen read for how it feels under a finger: a report, no code | `docs/codex-tasks/split/T3-touch-audit-report.md` (new) |
| [U1](U1-glance.md) | Every row and every ledger says what it means for you: your part, kind tiles, the hero in colour and counting | `LedgerPage.tsx`, `Ledgers.tsx`, `lines.ts` or `glance.ts`, `categories.ts`, `site/tests/split-glance.test.ts` (new) |
| [U2](U2-smart-add.md) | 记一笔 guesses names and who pays next, shows each part as you type, and speaks up when something looks off | `AddExpense.tsx`, `smart.ts` (new), `site/tests/split-smart.test.ts` (new) |
| [U3](U3-poster.md) | 结清图 as a poster with the seal and a QR code; shares counted; links carry `?from=` | `paint.ts`, `picture.ts`, `invite.ts`, the sheets that share |
| [U4](U4-motion.md) | The settle picture draws itself; what changes while you look says so; nothing waits | `SettleView.tsx`, `Ledgers.tsx`, `LedgerPage.tsx`, `parts.tsx`, `split.css` |
| [U5](U5-first-time.md) | 第一次来: the empty page says what it is, a sample ledger to play with, a new ledger's three steps | `Ledgers.tsx`, `LedgerPage.tsx`, `SplitApp.tsx`, `sample.ts` (new), `FirstTime.tsx` (new) |
| [U6](U6-sentences.md) | 一句话记账 reads how people really say it: a corpus first, then the parser | `site/tests/split/sentences.ts` (new), `sentence.ts`, `SENTENCE_SAYS` |
| [U7](U7-nudges.md) | 两清 notices for you: the currency where you are, and when it's time to settle | `smart.ts`, `AddExpense.tsx`, `LedgerPage.tsx` |
| [U8](U8-look-audit.md) | Every screen looked at as the best designer would: a ranked report with screenshots, no code | `docs/codex-tasks/split/U8-look-audit-report.md` (new) |
| [U9](U9-finger-first-screen.md) | the finger always lands where it means to, and the first screen shows what happened (audit #1, #2, #3, #6, #8) | see the card |
| [U10](U10-sheets-at-320.md) | every sheet and 记一笔 fit a small phone, with nothing hidden or on top of something else (audit #4, #5, #7, #20, #21, #22, #23) | see the card |
| [U11](U11-lists-receipts-people.md) | the list, the receipts and the people say the right thing in the right place (audit #9, #11, #12, #13, #14, #19, #24) | see the card |
| [U12](U12-picture-recap-turns.md) | the 结清图, the recap and the page turn, finished to the last detail (audit #10, #15, #16, #17, #18) | see the card |

The U cards are the upgrade round of 2026-12-19 (Steve: beat every app like it, and be smarter), done with Codex's newest model. The T cards are the touch round of 2026-12-12. They stand on `site/src/split/gesture.ts` (the
arithmetic of a drag: speed, rubber band, where a thrown thing rests, the spring home) and
`site/src/split/move.ts` (what runs it on the page): use those, don't change them.

Since the screens went in, `npx tsx tests/split-screens.test.ts` also checks how they're written,
and a card that touches them must keep it passing:
- Nothing a person reads is written in code: every word is in `site/src/split/words.ts`, in both
  languages, the two different, and every word there is used. (Comments may be in either.)
- No colours and no `style={…}` in `.ts`/`.tsx`. What follows a finger is set from code
  (`el.style.transform = …`); everything else is a class.
- `split.css`: every length, timing and font size is a token from `site/src/styles/tokens.css`
  (hairlines of 1 to 3px aside); class names are `split-…`, `is-…` or the shared components'
  `ui-…`; anything that animates says what it does under `prefers-reduced-motion`.
- Anything pressed is at least `--tap` (44px) each way.

What to send Codex, one card at a time (each in a fresh clone of its own, on a branch of its own:
other chats' agents work in this repository at the same time):

```
按 docs/codex-tasks/split/T1-photo-view.md 做。先读 docs/codex-tasks/split/README.md。
只改卡上写的文件，跑卡上的命令通过后再开 PR，PR 里贴上测试输出。
```
