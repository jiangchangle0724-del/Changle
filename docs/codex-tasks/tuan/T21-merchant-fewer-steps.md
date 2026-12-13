# T21: 商家少走几步: add the next good without reopening, the first pickup point inline, a short shop page, a link that suggests itself

**Files:** `tools/tuan/src/client/ui/Editor.tsx` (the item sheet's buttons and the first pickup point),
`tools/tuan/src/client/ui/ShopEdit.tsx` (its layout and save), `tools/tuan/src/client/ui/Apply.tsx` (steps 2 and 3,
the link), `tools/tuan/src/client/ui/MyOffer.tsx` (the bulk moves' selection only), `tools/tuan/src/engine/slug.ts`
(new) with `tools/tuan/tests/slug.test.ts` (new), `tools/tuan/src/client/styles.css` (tokens only),
`tools/tuan/src/client/i18n-my.ts` (the keys below), `tools/tuan/tests/e2e/editor.spec.ts`,
`tools/tuan/tests/e2e/merchant.spec.ts` (new tests; existing ones changed only where a step changed on purpose).
Nothing else; nothing in `src/server/` or the buyer's pages.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`, `npm test`,
`node --test tests/design.test.mjs`, then `CI=1 npx playwright test --project=chromium`.

Why: the flow audit (`docs/audit/tuan-2026-12-13/README.md`, T19) counted 17 taps for a first group buy with two
goods and one pickup point, and found the shop's page one long form (6,300 px on a phone). Its suggestions 1 to
5 and 9 are merchant steps that can go.

## 1. 保存并继续添加 (`Editor.tsx`, the item sheet)

Beside 确定, a quiet button `itemSaveNext`: it adds the good and keeps the sheet open, empty again but for the
section and how it's sold, the name field focused, and a toast `itemAdded` with the name. Only when adding, not
when changing a good.

## 2. The first pickup point inline (`Editor.tsx`, 时间和取货)

With no pickup point yet, its three fields (name, address, time) sit right in the step; the point is kept as it's
typed. 加自提点 (the sheet) is for the second and later ones. A group buy that is delivery only can leave them empty.

## 3. 装修店铺, shorter (`ShopEdit.tsx`)

- The page becomes sections a merchant opens one at a time (`details`/`summary` styled as the panels are, the
  first open): 门面 (style, colour, font, cover, logo, album, the page's parts), 店铺资料 (name, kind, line, about,
  hours, WeChat, Instagram, phone, email), 收款和许可, 集点卡和邀请有礼, 公告, 每日小结, 店员 (as rights allow, T12).
  Each summary says what's set in a few words (「手作暖调 · 翡翠 · 有封面」, 「现金、e-Transfer」).
- 保存 sits in a bar fixed at the bottom (above the safe area), shown once something has changed; saved, its
  toast has 查看店铺 (`shopView`) to the shop's page.
- A small live preview of the shop's head (cover, logo, name, line) stays at the top of 门面 while it's open.

## 4. A link that suggests itself (`slug.ts`, `Apply.tsx`)

`suggestSlug(name, kind, taken?)`: Latin letters and digits from the name, lower case, words joined with `-`;
a name with none (all Chinese) gives the kind's English word and four letters from the name's characters' code
points (`bakery-k3fm`), deterministic for the same name; 3 to 30 characters as `SLUG_RE` wants. Apply fills the
link with it while the merchant hasn't typed one, and says it can be changed (`applySlugSuggested`). The link
field moves under the name on the same step; step 3 (联系与收款) folds into step 2 as an optional section, so the
asking is three steps.

## 5. Bulk moves keep their orders (`MyOffer.tsx`)

After a bulk 确认 or 已收款, the same orders stay ticked with a line `bulkKeep` (「还是这 2 单」) so 已取货 is one tap;
完成 clears them.

## 6. The words (`i18n-my.ts`)

`itemSaveNext` 保存，再加一个 / Save and add another; `itemAdded` 加好了：{name} / Added: {name}; `shopView` 查看店铺 /
View shop; `applySlugSuggested` 先帮你起了一个，可以改 / Suggested for you; you can change it; `bulkKeep` 还是这 {n} 单 /
Still these {n}; and each section's title as named in §3, in both languages.

## 7. Tests

`tests/slug.test.ts`: Latin names, all-Chinese names, mixed, too long, the same name twice gives the same link.
`tests/e2e/editor.spec.ts`: two goods with 保存，再加一个 and one pickup point inline (fewer taps than 17; say how
many in the PR); `tests/e2e/merchant.spec.ts`: 装修店铺's sections open one at a time, the save bar shows after a
change and its toast leads to the shop; apply suggests a link for 周末烘焙; bulk moves keep their orders; `fits`.

## Done when

The command passes, and the PR says what changed in two lines, pastes the test output, and has three phone
screenshots (390 wide): the item sheet after 保存，再加一个, 装修店铺 with one section open and the save bar, and
apply's first step with its suggested link.
