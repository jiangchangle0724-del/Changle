# T9: 发小红书: a group buy or a shop as a Xiaohongshu post, its picture, title and text

**Files:** `tools/tuan/src/engine/xhs.ts` (new), `tools/tuan/tests/xhs.test.ts` (new),
`tools/tuan/src/client/ui/XhsSheet.tsx` (new), `tools/tuan/src/client/ui/poster.ts` (`PosterParts`
and the foot of `drawPoster` only), `tools/tuan/src/client/ui/PosterView.tsx` (the picture and its
buttons may become a component of their own, exported; `PosterView` keeps its props),
`tools/tuan/src/client/ui/ShopPoster.tsx` (the parts it draws may move into an exported function),
`tools/tuan/src/client/ui/MyOffer.tsx` (the acts, the `sendOn` sheet, `PosterSheet`'s parts),
`tools/tuan/src/client/ui/My.tsx` (`ShopPanel`'s acts only), `tools/tuan/src/client/ui/icons-my.tsx`
(one new icon), `tools/tuan/src/client/api.ts` (`sourceNow` only), `tools/tuan/src/client/i18n-my.ts`
(only the keys named below, after `posterFile`), `tools/tuan/src/client/styles.css` (rules for the
new classes, after the `.poster-img` rules), `tools/tuan/tests/e2e/merchant.spec.ts`,
`tools/tuan/tests/e2e/flow.spec.ts` (the 订单从哪来 test only). Nothing else.
**Command:** in `tools/tuan`: `npm ci`, `npx wrangler types`, `npm run typecheck`, `npm run build`,
`npm test`, `node --test tests/design.test.mjs`, then
`CI=1 npx playwright test --project=chromium tests/e2e/merchant.spec.ts tests/e2e/flow.spec.ts`.

Why (Steve, 2026-12-13): merchants find buyers on Xiaohongshu. A tap should give them a post that
is ready to go: a 3:4 picture with no code on it, a title that fits, and the text with its tags.
Xiaohongshu holds back posts with QR codes, links or contact details (站外导流), and posts that read
as templates, so: no code, no link and no contact in the picture or the words, and the words can be
changed before they're copied.

## 1. The words (`src/engine/xhs.ts`): rules only, no browser

```ts
export const XHS_TITLE_MAX = 20;   // Xiaohongshu's title, in characters (code points)
export const XHS_BODY_MAX = 1000;  // its text
export const XHS_GOODS = 6;        // goods named, the rest counted
export const XHS_TAGS = 8;
export function citiesOf(places: readonly string[]): CityId[];
export function xhsPost(input: XhsInput, words: XhsWords): { title: string; body: string };
```

- **Cities.** `CityId` is one of: `north-vancouver`, `west-vancouver`, `port-coquitlam`,
  `port-moody`, `new-westminster`, `richmond`, `burnaby`, `coquitlam`, `surrey`, `delta`, `langley`,
  `white-rock`, `maple-ridge`, `vancouver`, matched in that order, each by its English name (any
  case) or its Chinese one: 北温, 西温, 高贵林港, 满地宝, 新西敏, 列治文, 本拿比, 高贵林, 素里, 三角洲,
  兰里, 白石, 枫树岭, 温哥华. A place (a pickup point's name and address together, or a delivery
  rule's label) is the first city it names; `citiesOf` gives each city once, in the order found.
  (So "8888 Westminster Hwy, Richmond" is Richmond, "北温哥华" is North Vancouver.)
- **Input**, as the page has it:
  `{ shop: string; kind: ShopKind; title: string | null` (a group buy's title; null for a shop) `;
  line: string` (the shop's tagline, else the first sentence of its `about`, else "") `; goods:
  { name: string; price: string }[]` (as the page writes them, in its order) `; when: string | null`
  (filled: "截单：12月15日 周一 20:00", or "随时都能订" for a shop's own goods) `; pickup: string[]` (each
  pickup point's name and address, joined by a space) `; delivery: string[]` (the area rules'
  labels) `; posts: boolean` (it has a mail rule) `}`.
- **Words**, given by the page in the merchant's language, filled: `buyTitle(shop, title)`,
  `shopTitle(city: string | null, kind, shop)`, `thisTime(title)`, `goodsHead`, `more(n)`, `how(ways)`,
  `pickup(places | null)`, `delivery`, `post`, `find(shop)`, `and` (between places), `ways` (between
  ways), `city: Record<CityId, string>`, `tags: { always: string[]; kind: Record<ShopKind, string[]>;
  groupBuy: string[] }`.
- **The title**: a group buy's `buyTitle(shop, title)`; if that's longer than `XHS_TITLE_MAX`, the
  title alone; if still longer, its first 19 characters and "…". A shop's: `shopTitle(first pickup
  city's word or null, kind word, shop)`, then the shop's name alone, then cut the same way.
- **The text**, blocks with an empty line between them, each block only when it has something:
  1. `line`.
  2. A group buy: `thisTime(title)`; a shop with goods: `goodsHead`. Then up to `XHS_GOODS` goods, one
     a line, "name price", and `more(n)` for the rest.
  3. `when`, then `how(ways)`: the ways joined by `ways`: `pickup(cities joined by and)` (or
     `pickup(null)` when there are points but no city in them), `delivery` when there are area rules,
     `post` when it posts.
  4. `find(shop)`.
  5. The tags, each `#` and the word with any spaces taken out, one space between: the kind's, the
     group buy's (a group buy only), the cities' (in their order), then `always`; each once; at most
     `XHS_TAGS`, cities dropped from the end first, so `always` is always there.
  If the text is longer than `XHS_BODY_MAX`, goods are dropped from the end (and counted in
  `more`) until it fits, then `line` is cut.
- **Never** in the title or the text: an address or a pickup point's name (only the city words
  found in them), a link, anything from `contact` or `pay`. Nothing says "best" or "first" or the like.
- `tests/xhs.test.ts`: the cities above (English and Chinese, North Vancouver not Vancouver, Port
  Coquitlam not Coquitlam, Westminster Hwy in Richmond, none found); a group buy's title, its
  fallback and its cut; a shop's, with and without a city; the blocks in order; 6 goods then
  `more`; a body over the limit; the tags (no spaces, each once, at most 8, `always` kept with many
  cities); an address and a point's name never in the text; no "http" and no "changle.ca" anywhere.

## 2. The picture (`poster.ts`)

`PosterParts` gains `code?: boolean` (default true) and `find?: string`. With `code: false` the foot
has no code and no link: the brand as now, and `find` under it (the body font, 700, 32, up to two
lines, the full width), the foot 150 tall in place of the code's 280, the goods given the room.
Everything else draws as it does now.

## 3. The sheet (`XhsSheet.tsx`)

`Sheet` titled `xhsTitle`. While the picture draws, `posterBusy`; if it fails, `posterFailed`. Then:

- The picture, as `PosterView` shows it (the same picture component, hint and buttons): the group
  buy's or the shop's poster parts as their posters have them, with `code: false` and
  `find: t("xhsFind", { name: shop })`.
- `xhsTitleLabel` over a one-line text field (`maxLength` 20) holding the title, its count ("12/20")
  beside the label, and `CopyButton` `xhsCopyTitle` copying what the field holds now.
- `xhsBodyLabel` over a text area (about 10 rows) holding the text, and `CopyButton` `xhsCopyBody`
  copying what it holds now.
- `xhsHint` as a hint, then `CopyButton` `copyLink` (with its link icon) copying the link with
  `from=xhs` set on it (as `scanned` in `poster.ts` sets `from=poster`).

Where it opens, each an `act` with the new icon (`IconNote`: a page with three lines, 22, stroke 2,
drawn like the icons around it; no app's logo) and `xhsButton`:

- `MyOffer.tsx`: the acts, right after 海报 (when `shared`), and the `sendOn` sheet, after 海报. A
  group buy: its parts (title, closes or opens as its poster says them, its goods that can still be
  had, `pickup` from its points, `delivery` from its area rules, `posts` from its mail rules). A
  shop's own goods page: the shop's (below).
- `My.tsx` `ShopPanel`: the acts, right after `shopPoster`, when it isn't pending. The shop's:
  `getShop(slug)` as `ShopPoster` reads it; its goods as on its poster; `when` = `xhsAnyDay` when it
  has its own goods taking orders, else none; places from `store` (its points and rules) when there
  is one.

## 4. Where an order came from (`api.ts`)

In `sourceNow`, `?from=xhs` is `"xhs"`, checked right after `poster`. In `flow.spec.ts`'s 订单从哪来
test, one more order comes in through the group buy's link with `?from=xhs` (in a fresh context),
and the report's sources then count one more `xhs`.

## 5. The words (`i18n-my.ts`), zh / en

`xhsButton` 发小红书 / Xiaohongshu; `xhsTitle` 发小红书 / Post on Xiaohongshu; `xhsTitleLabel` 标题 / Title;
`xhsBodyLabel` 正文 / Text; `xhsCopyTitle` 复制标题 / Copy title; `xhsCopyBody` 复制正文 / Copy text;
`xhsHint` 图上没有二维码，文字里也没有链接：小红书会少推往外引的笔记。发之前改成你自己的话更好。 / No code
on the picture and no link in the text: Xiaohongshu shows posts that send people elsewhere to fewer
people. Put it in your own words before you post.;
`xhsFind` 在温村好物 Van Finds 搜「{name}」就能下单 / Search "{name}" on Van Finds to order;
`xhsBuyTitle` {shop}开团｜{title} / {shop}: {title}; `xhsShopTitle` {city}{kind}｜{shop} / {shop}, {kind} in {city};
`xhsShopTitleNoCity` {kind}｜{shop} / {shop}, {kind}; `xhsThisTime` 这次开团：{title} / This group buy: {title};
`xhsGoods` 店里有： / In the shop:; `xhsMore` 还有 {n} 样 / and {n} more; `xhsAnyDay` 随时都能订 / Order any day;
`xhsHow` 怎么拿：{ways} / Getting it: {ways}; `xhsPickup` {places}自取 / pickup in {places};
`xhsPickupSome` 可以自取 / pickup; `xhsDelivery` 可以送货 / delivery; `xhsPost` 可以邮寄 / by mail;
`xhsWays` ； / "; ".
Cities: `xhsCityNorthVancouver` 北温 / North Vancouver, `xhsCityWestVancouver` 西温 / West Vancouver,
`xhsCityPortCoquitlam` 高贵林港 / Port Coquitlam, `xhsCityPortMoody` 满地宝 / Port Moody,
`xhsCityNewWestminster` 新西敏 / New Westminster, `xhsCityRichmond` 列治文 / Richmond, `xhsCityBurnaby`
本拿比 / Burnaby, `xhsCityCoquitlam` 高贵林 / Coquitlam, `xhsCitySurrey` 素里 / Surrey, `xhsCityDelta` 三角洲 /
Delta, `xhsCityLangley` 兰里 / Langley, `xhsCityWhiteRock` 白石镇 / White Rock, `xhsCityMapleRidge` 枫树岭 /
Maple Ridge, `xhsCityVancouver` 温哥华 / Vancouver.
Tags (space between words): `xhsTagsAlways` 温哥华 大温 温村好物 / Vancouver VanFinds;
`xhsTagsKitchen` 温哥华美食 温哥华私厨 / VancouverFood HomeKitchen; `xhsTagsBakery` 温哥华烘焙 温哥华甜品 /
VancouverBakery VancouverDesserts; `xhsTagsHandmade` 温哥华手作 手作饰品 / VancouverHandmade Handmade;
`xhsTagsCare` 手工皂 温哥华好物 / HandmadeSoap VancouverFinds; `xhsTagsFarm` 温哥华农场 新鲜蔬果 /
VancouverFarm FreshProduce; `xhsTagsLeader` 温哥华团购 / VancouverGroupBuy; `xhsTagsOther` 温哥华好物 /
VancouverFinds; `xhsTagsGroupBuy` 温哥华团购 / VancouverGroupBuy.
Places are joined by the existing `chainAnd`. The kind's word is `kindWord`.

## 6. Styles (`styles.css`): tokens only

Read `docs/DESIGN.md`. Use the classes there are (`.stack`, `.field`, `.field-label`, `.hint`, `.row`)
and add only what they don't give: the label row with the count at its end (`.xhs-label`, flex, space
between, the count `--color-text-2`, `--text-xs`, tabular numbers), and the text area's height
(`.xhs-body`, `min-height` from a token, `resize: vertical`, `--leading`). The fields are text fields,
so they can be selected; nothing else is. Tap targets at least 44px. `tests/design.test.mjs` must pass.

## 7. Tests

- `tests/xhs.test.ts` as above.
- `tests/e2e/merchant.spec.ts`: a group buy from `start(request)` (its points are in 温哥华 and 本拿比,
  its first point's address 「下单后发具体门牌」): on its page in /tuan/my, 「发小红书」 opens a dialog
  「发小红书」 with the picture; the 标题 field holds at most 20 characters; the 正文 holds a good's
  name (「五常大米」), 「温哥华」, 「本拿比」, 「#温村好物」, and not 「下单后发具体门牌」, 「温哥华西区」 or
  "http"; 「复制标题」, 「复制正文」 and 「复制链接」 are there; change the 正文 and 「复制正文」 copies the
  change (`catchCopies` and `copied` in `help.ts`); `fits`. Then on the leader's home, the
  shop's 「发小红书」 opens one for the shop (its title has the shop's name). `fits`.

## Done when

The command passes, and the PR says what changed in two lines, pastes the test output, and has two
pictures: the sheet on a phone (390 wide), and a drawn picture (the 1080×1440 PNG).
