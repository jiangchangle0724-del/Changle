# T43: 新店先成交: two ways to start, and a look as a buyer before sharing

**Files:** `tools/tuan/src/client/ui/My.tsx` (a new shop's first steps only), `tools/tuan/src/client/ui/Editor.tsx` (the first
good's done step only), `tools/tuan/src/client/ui/Shop.tsx` (the merchant's preview banner only), `tools/tuan/src/client/ui/Sell.tsx`
and `tools/tuan/src/client/i18n-sell.ts` (the free-shop wording only), the words in `tools/tuan/src/client/i18n-my.ts`; tests in
`tools/tuan/tests/e2e/merchant.spec.ts`, `tools/tuan/tests/e2e/editor.spec.ts`. Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: Steve decided on 2026-12-13 (R1 decision 4): opening a shop and taking orders are free; only new time-saving
tools may cost money later, after asking shops what they'd pay for, and nothing is charged automatically.
[R1](../../audit/tuan-codex-review-2026-12-13/README.md) proposal 10: a new shop's first step sends everyone to start a
group buy, though many want to list a jar of jam to sell any day.

## What to build

- A new shop's first card on `/tuan/my` gives two actions: 「平时都卖 / Sell any day」 (the shop's always-open shelf,
  starting or continuing it, as `StoreStart` does) and 「这次开团 / Start a group buy」. A store never asks for a
  closing date.
- The first good counts as listed only when it can really be ordered (a good with a price and at least one way to get
  it). Then the editor's done step offers 「用顾客的眼睛看看 / See it as a buyer」 (opens the shop page with a small
  merchant-only banner) and 「复制店铺链接 / Copy the shop's link」. Drafts and previews never count as selling.
- The sell page (`/tuan/sell`) and the merchant pages say it plainly, both languages: opening and taking orders are
  free, no cut of sales; nothing is charged without asking first. Remove any line that promises or implies a
  membership to open a shop.

## Tests

`merchant.spec.ts`: a new shop sees both actions; 平时都卖 leads to the shelf with no closing date; the first real good
shows the two done-step actions, the preview banner is seen only by the merchant. `editor.spec.ts`: a draft good or a
good with no way to get it doesn't count as listed. The sell page in both languages says free, no cut.

## Done when

The command above passes in full, the tests above are in (in describe blocks of their own, placed before an existing
describe in the middle of each file, not at the end), and nothing outside the files above changed.
