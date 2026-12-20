# U1: 一眼看懂: every row and every ledger says what it means for you

**From:** Steve, 2026-12-19: the screens, motion, touch and look can be much better; 两清 is to beat
every app like it and be smarter. The best idea of the best apps (Splitwise) is that each row says
what it did to you ("you lent $34.00", "you borrowed $16.30"). Ours doesn't yet, and the ledger list
says little more than a name.
**Files:** `site/src/split/LedgerPage.tsx` (the hero and `ExpenseList`), `site/src/split/Ledgers.tsx`
(`LedgerCard` and the line under the list), `site/src/split/lines.ts` or a new `site/src/split/glance.ts`
(pure helpers only), `site/src/split/categories.ts` (the one kind-to-gel map), `site/src/split/words.ts`,
`site/src/split/split.css`, a new `site/tests/split-glance.test.ts` with its line in
`.github/workflows/site.yml`, and the screens that show a kind's icon if they need the shared map.
**Command:** `npx tsx tests/split-glance.test.ts` and `npx tsx tests/split-screens.test.ts`, then
everything CI runs (README in this folder).

## What there is today

- The ledger page's hero says 你该收 / 你欠 / 两清 (`standing` in `lines.ts`) over a big white number.
- A row (`ExpenseList`) has a faint outline icon of its kind, its name, "阿美付 · 5 人平分" and the
  amount in white. Nothing on a row says what it did to you.
- A card on the ledger list has the name, "6 个人 · 共花 $387.50", your standing in plain bold text,
  the avatars, and the 两清 seal when you're square. Under the list, a two-line paragraph explains
  the cloud and the invite.

## What to build

1. **Your part on each row.** Under the row's amount, one short line in `--text-xs`, tabular figures:
   - you paid, and others had parts: `rowLent` zh `借出 {amount}`, en `you lent {amount}`, in
     `--color-success` (the others' parts);
   - someone else paid and you had a part: `rowBorrowed` zh `借入 {amount}`, en `you borrowed {amount}`,
     in `--gel-coral` (your part);
   - only you had a part of what you paid: `rowOwn` zh `自己的`, en `just you`, `--color-text-3`;
   - you weren't in it: `rowNone` zh `没你的事`, en `not you`, `--color-text-3`;
   - a transfer you sent: `rowSent` zh `你转出`, en `you sent`; one you got: `rowGot` zh `你收到`,
     en `you got`; both `--color-text-2`, no amount (the row's amount says it).
   - Several payers, refunds, items and other currencies: the amount is what the row moves in your
     balance, in the ledger's currency, from the same arithmetic `balances()` uses
     (`site/src/split/core/ledger.ts`, read it, don't change it). The test proves it: over 200 random
     ledgers (several payers, refunds, items, a second currency, transfers), for every person, the rows'
     lent minus borrowed (plus sent minus got) add up to their balance exactly.
   - No line when there's no "you" (a view link, someone just looking).
2. **Kind tiles.** The row's icon sits in a 40px square tile, `--radius-md`, filled with the kind's gel
   at 16% (`color-mix(in oklab, var(--gel-…) 16%, transparent)`), the icon in that gel: food
   tangerine, groceries lime, transport blue, lodging violet, fun pink, shopping cyan; other is the icon
   in `--color-text-3` on `--color-raised`. Transfers keep their own icon on the neutral tile. One map in
   `categories.ts`, used by every place that shows a kind's icon (the rows, the kind statistics, the
   kind picker in the details).
3. **The hero speaks in colour and moves.** The big number is `--color-success` when you're owed,
   `--gel-coral` when you owe, `--color-text` when you're square. When it changes while the page is
   open (you saved, or someone's change arrived), it counts from the old value to the new over
   `--dur-emphasis` with `--ease-out`: requestAnimationFrame, formatted every frame with the ledger's
   currency (`format.ts`), whole cents only, tabular figures so nothing beside it jumps. With reduced
   motion it just changes. Screen readers hear only the new value.
4. **The row you just saved glows once.** After 记好了, that row's background goes from `--gel-amber`
   at 14% to nothing over twice `--dur-emphasis`; it's scrolled into view as today. Reduced motion: no
   glow.
5. **Ledger cards lead with you.** Your standing becomes the card's big line, `--text-lg`, coloured
   as the hero (the seal stays for square). The line under the name says the people, the total and
   when the last change was, short and relative (`lastChange`): zh `刚刚` / `5 分钟前` / `2 小时前` /
   `昨天` / `12月3日`, en `just now` / `5 min ago` / `2 h ago` / `yesterday` / `Dec 3`. Each ledger
   gets its own soft hue, one of the six gels above picked by a stable hash of its id, as a wash in the
   card's top-left corner (a radial gradient from that gel at 14% to transparent over about 60% of the
   card's width). The paragraph under the list becomes one quiet line, `--text-sm`, `--color-text-3`.

## Rules

- Tokens only (`color-mix` of tokens is fine). Taps at least 44px. Night colours. Every new word in
  both languages in `words.ts`. Reduced motion: nothing counts or glows.
- Long names and big amounts never break a row: a 30-character name ends in an ellipsis on one line,
  and the right column (`$1,234,567.89` with its line under it) never wraps, at 320px wide too.
- Nothing about what anyone owes, what's stored or the server changes.

## When it's done

The commands pass and CI is green. The PR shows before and after pictures of the ledger page and the
ledger list at 390x664 (Chinese) and 320x568 (English), and says how the hero's count is stopped when
the page goes away mid-count.
