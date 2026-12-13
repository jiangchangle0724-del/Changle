# T10: 每周好物合集: the week's group buys and new shops as one Xiaohongshu post, for the site's owner

**Files:** `tools/tuan/src/engine/weekly.ts` (new), `tools/tuan/tests/weekly.test.ts` (new),
`tools/tuan/src/client/ui/Weekly.tsx` (new), `tools/tuan/src/client/ui/poster.ts` (a new exported
`drawCover` only; `drawPoster` unchanged), `tools/tuan/src/client/ui/XhsSheet.tsx` (the title and text
fields with their copy buttons may move into an exported component; the sheet works as now),
`tools/tuan/src/client/my.tsx` (one route), `tools/tuan/src/server/worker.ts` (its page's line in
`page()`, next to `/tuan/my/owner/growth`'s, and its line in the list of addresses at the top),
`tools/tuan/src/client/ui/Owner.tsx` (one link, after the growth link), `tools/tuan/src/client/i18n-my.ts`
(only the keys named below, after `xhsTagsGroupBuy`), `tools/tuan/src/client/styles.css` (rules for the
new classes, after the `.xhs-body` rules), `tools/tuan/scripts/build.mjs` (`src/client/ui/Weekly.tsx` in
`MERCHANT` only), `tools/tuan/tests/api.test.ts` (`/tuan/my/owner/weekly` in the list of pages the first
page test opens, only), `tools/tuan/tests/e2e/weekly.spec.ts` (new). Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then
`CI=1 npx playwright test --project=chromium tests/e2e/weekly.spec.ts tests/e2e/merchant.spec.ts`.

Why (Steve, 2026-12-13): Steve posts on Xiaohongshu. Once a week, one post that shows every shop's
group buys brings buyers to all of them. A page makes it in one go: a cover and a picture for each
group buy (or new shop), and the words, all ready to copy. Everything on it is public already (home,
a group buy's page, a shop's page); like 发小红书 (T9, `src/engine/xhs.ts`), no code, no link, no
address and no contact details on the pictures or in the words.

## 1. The picks and the words (`src/engine/weekly.ts`): rules only, no browser

```ts
export const WEEKLY_MAX = 8;       // pictures after the cover
export const WEEKLY_PER_SHOP = 2;  // group buys of one shop
export const WEEKLY_DAYS = 7;      // "this week": what opens within it; new shops made within it
export function weeklyPicks(home: HomePage, now: number): { buys: HomeOffer[]; shops: HomeShop[] };
export function weeklyPost(input: WeeklyInput, words: WeeklyWords): { title: string; body: string };
```

- **Picks** from home's data (`HomePage`): group buys taking orders now (`opensAt` null), the soonest
  to close first, then those opening within `WEEKLY_DAYS` (`opensAt` ahead), the soonest to open
  first; none that closes before `now`; at most `WEEKLY_PER_SHOP` from one shop. New shops: `since`
  within `WEEKLY_DAYS` of `now`, newest first. Together at most `WEEKLY_MAX`: a new shop with a group
  buy picked isn't picked again (its group buy shows it); group buys first, then the new shops left,
  while there's room.
- **Input**, as the page has it: `{ from: string; to: string` (the week's first and last day, as the
  page writes days) `; buys: { shop: string; title: string; when: string; places: string[] }[]`
  (`when` filled, "截单 12月15日 周一 20:00" or "12月16日 10:00 开团"; `places` each pickup point's name and
  address joined by a space, and the delivery areas' labels) `; shops: string[]` (new shops' names) `;
  kinds: ShopKind[]` (of every shop picked) `}`.
- **Words** from the page, filled: `title(n)` (n: how many shops), `short` (the title without the
  count), `intro`, `buyLine(shop, title,
  when, places)` (`places`: the city words joined by `and`, or ""), `newShops(list)` (the names, each in
  「」 in Chinese, joined), `find`, `and`, `city: Record<CityId, string>` (as T9's), `tags: { always:
  string[]; kind: Record<ShopKind, string[]> }`.
- **The title**: `title(n)`; if that's longer than `XHS_TITLE_MAX` (from `xhs.ts`), `short`.
- **The text**, blocks with an empty line between them: `intro`; one `buyLine` a group buy (cities
  from `citiesOf` in `xhs.ts`, each once, in the order found); `newShops` when there are new shops;
  `find`; the tags (`#` and the word without spaces, each once, the kinds' first tag of each kind
  picked, then the cities', then `always`, at most `XHS_TAGS` (from `xhs.ts`), cities dropped from the
  end first). Every name and title goes through `xhsText` (from `xhs.ts`). Longer than `XHS_BODY_MAX`:
  group buy lines dropped from the end until it fits.
- **Never** an address, a pickup point's name (only the cities found in them), a link or contact
  details; nothing says "best" or "first" or the like.
- `tests/weekly.test.ts`: the picks (open ones by closing, coming ones within the week by opening,
  not those further ahead or already closed, two per shop at most, eight at most, new shops newest
  first, a new shop with a group buy picked not picked twice); the post (the title and its short
  form, the lines in order, the new shops' line, the tags capped with `always` kept, no address, no
  point's name, no "http", no "changle.ca", too long a body losing group buy lines from the end).

## 2. The cover (`drawCover` in `poster.ts`)

`drawCover({ title, dates, count, photos, brand, find }): Promise<Blob>`, 1080×1440 like a poster and in
its look (`look()`, the light from above in the tools' amber, the same fonts): `title` (Weekly's
`weeklyCoverTitle`) large at the top, `dates` and `count` under it, up to four of the week's pictures
(`photos`: photo ids, as `picture()` reads them) in a 2×2 grid of rounded tiles (a missing one a quiet
tile with the first character of its shop's name, as the poster's cards do), and the foot as a
poster's without its code (`code: false`): the brand, and `find` under it. No code, no link.

## 3. The page (`Weekly.tsx`, at `/tuan/my/owner/weekly`)

- Its line in `page()` beside `/tuan/my/owner/growth`'s (the page itself, `shell(env, url, null,
  200)`); `my.tsx` shows `<Weekly />` there; the owner's panel (`Owner.tsx`) links to it after
  `growthLink`, as `btn btn-quiet`, with `weeklyLink`.
- Signed in as the site's owner (`getMy()`, `me.owner`), else `weeklyOnlyOwner` (signed out: the way to
  sign in, as the other merchant pages do, `TroublePanel` with `signin`). A bar back to 我的团, a hero
  with `weeklyTitle` and `weeklyLead`.
- It reads home (`getHome()`), picks (`weeklyPicks`), and for each pick its own page (`getOffer(id)`
  for a group buy, `getShop(slug)` for a new shop) to draw its picture as its poster with `code: false`
  and `find` (`xhsFind` with its shop's name): a group buy's goods that can still be had (`left` null
  or at least `least`), their price and unit, their first picture, as `MyOffer.tsx`'s `offerParts` does
  for a merchant's page; a shop's with `shopParts` (`ShopPoster.tsx`). Then the cover (`drawCover`),
  with the first four pictures of the picks. One at a time, `weeklyBusy` saying which.
- Then: the pictures in order, the cover first (`poster-img`, `alt`: the shop's name, or the cover's
  title), `weeklyHold` as a hint; outside WeChat, `weeklySaveAll` (`navigator.share({ files })`, all the
  pictures, where `navigator.canShare` says it can) and each picture's own 保存图片 as the poster sheet
  has; and the title and the text as 发小红书's sheet has them (editable, copied as they are now, with
  `xhsHint`), from `weeklyPost`.
- Nothing picked: `weeklyNone`. A picture that won't draw: left out, the rest shown.

## 4. The words (`i18n-my.ts`), zh / en

`weeklyLink` 每周好物合集 / Weekly roundup; `weeklyTitle` 每周好物合集 / Weekly roundup;
`weeklyLead` 把这一周开着的团和新开的店做成一篇小红书：一组图和一段文字，你发出去，所有的店都被看到。 / This
week's group buys and new shops as one Xiaohongshu post, its pictures and words: post it, and every
shop gets seen.; `weeklyOnlyOwner` 只有站长能用这一页。 / Only the site's owner can use this page.;
`weeklyNone` 这一周还没有开着的团，也没有新开的店。 / No group buys open and no new shops this week yet.;
`weeklyBusy` 正在画第 {n} 张，共 {of} 张… / Drawing picture {n} of {of}…; `weeklyHold` 长按每张图保存，按顺序发，
第一张是封面。 / Press and hold each picture to save it, and post them in order, the cover first.;
`weeklySaveAll` 全部保存 / Save them all; `weeklyCoverTitle` 本周温村好物 / This week on Van Finds;
`weeklyCoverDates` {from} 至 {to} / {from} to {to}; `weeklyCoverCount` {shops} 家店 · {buys} 个团 /
{shops} shops · {buys} group buys; `weeklyPostTitle` 本周温村好物｜{n} 家店在开团 / Van Finds: {n} shops open
this week; `weeklyPostShort` 本周温村好物 / This week on Van Finds; `weeklyIntro` 这周大温的小店在开这些团，
都能直接下单： / This week's group buys from small shops around Vancouver, open to order:;
`weeklyBuyLine` 「{shop}」{title}，{when}{places} / {shop}: {title}, {when}{places}; `weeklyPlaces`
（{places}） / " ({places})"; `weeklyNew` 新开的店：{shops} / New shops: {shops}; `weeklyFind` 都在温村好物
Van Finds，搜店名就能下单 / All on Van Finds: search a shop's name to order; `weeklyTags` 温哥华美食 温哥华团购
大温 温村好物 / VancouverFood VancouverGroupBuy Vancouver VanFinds.
The cities and the kinds' tags are T9's (`xhsCity…`, `xhsTags…`); places are joined by `chainAnd`.

## 5. Styles (`styles.css`): tokens only

Read `docs/DESIGN.md`. Use the classes there are (`.page`, `.bar`, `.hero`, `.panel`, `.stack`,
`.poster-img`, `.hint`, `.row`, `.btn`) and add only what they don't give: the pictures one under
another with room between them (`.weekly-pics`, a column, `gap: var(--space-4)`). Tap targets at least
44px. `tests/design.test.mjs` must pass.

## 6. Tests

- `tests/weekly.test.ts` as above.
- `tests/e2e/weekly.spec.ts` (with `test.afterEach(putAway)` as the other specs): a group buy from
  `start(request)`; the site's owner (`SESSION.owner`) on /tuan/my taps 「每周好物合集」, and the page shows
  the cover and at least one more picture (`.poster-img`, all drawn), the title field holds at most 20
  characters, the text holds the group buy's title and 「#温村好物」 and no "http"; 「复制正文」 copies the
  text (`catchCopies`, `copied`); `fits`. The leader (`SESSION.leader`) opening the page sees
  「只有站长能用这一页。」.
- `tests/api.test.ts`: `/tuan/my/owner/weekly` among the pages the first page test opens.

## Done when

The command passes, and the PR says what changed in two lines, pastes the test output, and has two
pictures: the page on a phone (390 wide), and a drawn cover (the 1080×1440 PNG).
