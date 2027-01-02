# 温村好物 · Van Finds (until 2026-11-29: 跟一单 · Count Me In)

One of changle.ca's tools, at **changle.ca/tuan**. Since 2026-11-29 (Steve) it is a place for
Greater Vancouver's small shops, an alliance of micro businesses (home kitchens, bakers, handmade
jewellery, soap, farms) where each shows its goods on a page it dresses itself, laid out the way
Shopify and Uber Eats are; group buys are one of the things a shop may run. What follows was
written for the group buys, which work as before.

It began as group buys for Greater Vancouver's home kitchens, group-buy leaders and farms. A merchant posts a group buy and drops its link in their
WeChat group; buyers order from the link (signed in to changle.ca since 2026-12-22, while the owner's switch asks for it: 下单先登录, below); the merchant gets the orders, a sheet
of what to get ready and a sheet of what goes where. The money goes from buyer to merchant
directly (e-Transfer, WeChat, cash): the site carries the orders and never touches the money.

The plan is `docs/tuan.md`; where it stands and what's next is in `docs/briefs/tuan.md`.

**The first stage (A1) is built**: the Worker, its database and the API; mail to the merchant; the
pages a buyer sees (a group buy, the cart, checkout, the order); and the pages a merchant sees
(their group buys, a group buy's orders with their marks, the two sheets). **The second stage (A2)
has begun**: a merchant starts a group buy and changes one on their phone, from nothing or from
their last one, and says who the shop is (its own page, with its group buys). Since 2026-11-18 a
merchant asks for a shop themselves, on their home, and the site's owner answers there (the owner
can still set one up by hand, from a form folded away at the end of 站长; 帮人开店, below, is the usual way). Since 2026-11-14 the tool has
a card on the site's Tools tab (`site/src/tools/Tuan.tsx`), which opens home, `/tuan/`, which search
engines may list (it's in the site's sitemap). Since 2026-11-29 (Steve's call) so may the page of a
shop that's taking orders and shown on home: it carries its line as its description, its one
address (`canonical`), and what it is as schema.org data (a store, a bakery or a kitchen; its
picture, phone and Instagram where it gave them), and `/tuan/sitemap.xml` lists those shops and
their own goods' pages (the site's `robots.txt` points at it). A shop taken off home is taken out of search. Every other page
stays out of them: a group buy is for the people its link was sent to. An example shop (示例店) isn't a store anyone can
buy from, so it's in neither, and the card a link to it shows says that it's an example.

| Address | What |
| --- | --- |
| `/tuan/` | Home, for Greater Vancouver's home kitchens and group buys (its title, line, and the page's description for search engines and link previews say so): goods and nothing but (首页只有商品，店在商家, below), laid out like a food-ordering app's: a search and the kinds of shop, staying at the top (the search finds the group buys and shops on the page at once, and asks for goods: `GET /tuan/api/search?q=`, any good taking orders at a shop shown here, a picture or not, a group buy's too, each word somewhere in the good's name, option, part of the list or words, or its shop's name, the best first; found goods show as a grid with their shop and what was typed marked; what's typed stays in the address as `?q=`, so back from a good finds the same; the box open and empty shows this phone's last eight searches, to tap again or clear); 为你推荐; the group buys open now, soonest to close first, as cards with the first picture of their goods (or a strip with the shop's first character), when they close, how many orders are in, what they sell, their pickup points and delivery areas, and badges for closing within the day and free delivery, then those still to open; 限时特价; and every good there is, two across, going on as it's scrolled. Only shops that chose to be shown (all, unless they say not). The Tools tab's card opens it; `/tuan` and `/tuan/preview` (where it was before it was on the tab) lead here. |
| `/tuan/shops` | 商家, the shops (T129): the way in for a merchant (商家入口, or 我的店), a search by a shop's name, its words or what it sells, their kinds, what a shop offers (现在有位, 能预约, 能定制, 有团购, 能送货, 食安认证), the shops kept, the new ones, all of them, and 开店. What's picked stays in the address (`?q=`, `?kind=`, `?has=`). |
| `/tuan/t/<group buy>` | A group buy: the goods by section, a sheet to choose a weight, the cart, who's in, and checkout on one screen. With `?change=<order code>` it changes that order. |
| `/tuan/t/<group buy>/<good>` | One of its goods on a page of its own (`ui/GoodPage.tsx`, Steve 2026-12-01), as a shop's product page is on Shopify or Taobao: its pictures edge to edge, what it is and costs (and cost before; a sale's clock under it), how many orders had it (a good is known by its name, so every option of it counts, in any of the shop's group buys; said from three orders), its options (choosing one moves the address to it), when and where it's had, whose it is (their picture, their stars, their kind of shop: one row, and the way to their page) with a heart and a button that shares or copies its link beside it, what buyers who had it said (`GET /tuan/api/offers/<group buy>/goods/<good>`; what stands under the reviews waits for them, four seconds at most, so nothing in sight moves as they come), and the rest of the group buy's goods along the foot. The cart, the weight picker and checkout are the group buy's, so the bar along the bottom adds it to that cart, then checks out. Tiles of a shop's goods (its page, home) open here. Its link's card has its price, its words' first line and its first picture; a shown shop's own goods may be found by search engines as its page may (schema.org `Product`, the first option's page as the one address, and in the sitemap); a group buy's goods may not. |
| `/tuan/cart`, `/tuan/me` | The app's other places along the bottom (the tabs: 首页 · 商家 · 购物车 · 我的, `TabBar` in `ui/common.tsx`, on these four pages only; on a computer they're in the header). Both can open an order placed on another phone (用订单号查单). The carts: what's under way first (进行中的在购物车里, below), then every cart on this phone with something in it, what it holds and comes to (read from its group buy's page), the way to checkout and to empty it. 我的 (`ui/Me.tsx`): this phone's orders, where each stands now (`POST /tuan/api/orders/mine`, each with its last four, thirty at most; a wrong one is left out and counted as a wrong try), filtered all, under way, to review, with the way to review one; the goods kept (a heart on a good's page; 60 at most, newest first, as they stand now by `POST /tuan/api/goods/look`: what each costs, whether it can be had, one cheaper than when it was kept said so, gone ones counted and cleared with a tap); the shops kept; the reviews written. Nothing is an account: it's what this phone remembers. |
| `/tuan/s/<shop>` | A shop's own page: what it is, what it says about itself, its permit, how to reach it and pay it, the group buys taking orders (the one that closes soonest first) and the earlier ones. A group buy's page links here from the shop's name. A shop not yet opened isn't there. Its own goods read like a delivery app's store: how they get to the buyer under its name (`ui/Ways.tsx`, the same line and sheet as a group buy's), the goods by the parts of its list with its best sellers first (`src/engine/hot.ts`: the goods in the most orders that stand, two at least, four at most), a row of the parts that stays at the top and follows the scroll (`ui/Tabs.tsx`, the group buy's too), and past its name a slim bar with it. |
| `/tuan/s/<shop>/book` | Booking a table, a room or someone's time there: which, the day, how long, the time, and who (在线预约, below). |
| `/tuan/b/<booking code>` | A booking, as a ticket: when, where, the code to show at the desk, and its time to change or call off. |
| `/tuan/s/<shop>/line` | Taking a number at a shop where every table is taken: what for, how many people, and a name to call (排队等位, below). The code on the shop's door leads to its page, which starts with this. |
| `/tuan/s/<shop>/screen` | The screen on a hall's wall: which tables are free, the number called (read out loud), who waits, and the code to scan (店里的大屏, below). Nobody signs in for it. |
| `/tuan/s/<shop>/<x7k2-pool-3>` | A table's own page, by the code on it: how long they've had it, what it comes to so far, and asking for a drink, for someone to come, for more time or for the bill (桌码, below). |
| `/tuan/q/<code>` | A number in a line: how many are before it, about how long, and 到你了 when the desk calls. Opens with the phone's last four digits, as an order. |
| `/tuan/s/<shop>/custom` | Asking a shop to make something: pictures, a few words, what the shop needs to know, the day, and who to answer (定制, below). |
| `/tuan/c/<code>` | Something asked for, as a ticket: the shop's price to say yes to, how far it's got, how to pay, and what the two of them write to each other. Opens with the phone's last four digits, as an order. |
| `/tuan/o/<order code>` | An order: what it comes to, how to pay (with the code to put in the payment note), where it goes, and changing or cancelling it while the group buy is open. For an order to pick up, until it's handed over, a pickup code: a QR code of the order's place on the merchant's page (`/tuan/my/t/<group buy>?pick=<code>`), which the merchant scans with their phone's camera; drawn with `uqr`, fetched only for it (`src/client/ui/qr.ts`). |
| `/tuan/my` | 商家后台, signed in with a merchant's changle.ca account; it opens on 今天: what waits to be confirmed, paid and handed over, the next times to hand over, how it's selling (商家后台, below). An account that runs no shop sees the way in here (signed out, a line under signing in); a shop it asked for says where the asking stands. A new shop that's open has its first steps on top until they're done (dress it, put goods up, take a first order). |
| `/tuan/my/orders` | 订单: the orders of the last 30 days from all its group buys, on one list, each with the one thing it needs next. |
| `/tuan/my/goods` | 商品: the shop's own goods and its group buys, by how they stand; what's running low and what sells best; starting another. |
| `/tuan/my/shop` | 店铺: the shop's card with 装修店铺, its link, its posters; its buyers (reviews, questions, customers, coupons), its business (matching payments, the sales report), its people. |
| `/tuan/my/owner` | 站长: the site's owner alone. The shops asking to open, the panel that sets a shop up and starts a group buy from a document, growth and the week's roundup. |
| `/tuan/my/apply` | Asking to open a shop, a step at a time, the way delivery apps take a new shop in: what it does (a tile a kind, one tap and on; from the halls' page, `?book`, places people come to stand first), its name and link (the card buyers will see drawn as it's typed; a name in Latin letters gives a link to start from), how buyers reach it and pay (all of it can wait), and last a word for the site's owner and the declaration (its line, and its small print under it). A bar along the top fills a segment a step; going on, the step slides off to the left as the next comes in (a view transition), going back the other way. What's typed is kept on this phone until it's sent, the step with it. It can be filled in signed out: signing in comes last, where it's sent, and then it's sent. Sent: a tick drawn in a green circle, a burst of paper, where it stands, and the way to a first group buy (to its bookings, for a hall or a salon). An asking sent back opens at its last step, with the owner's word; an account with a shop is sent home. |
| `/tuan/my/t/<group buy>` | A group buy for its merchant: every order (who, how to reach them, what, where it goes), marking it confirmed, paid, handed over or cancelled, writing down what the scale said, and the two sheets (what to get ready, what goes where) with a button that copies each, and every order as a spreadsheet to download (CSV: one row a line, `src/engine/csv.ts`; WeChat can't save files, so there the page says to open it in a browser). Two ways to send it on: the 接龙 text for a group chat to copy (what it is, when it closes, the link, what can still be had, and the orders so far, with names only when the group buy's page shows them: `src/engine/chain.ts`), and a poster (`src/client/ui/poster.ts`: drawn on the phone, 1080 by 1440, the first goods that fit as cards and a QR code of the link, made with `uqr`, always ink on paper whatever the page's colors; fetched only when asked for; shown by `ui/PosterView.tsx`, where in WeChat it's saved or sent by a long press, elsewhere also by a button). The new-order mail's button leads here. At the pickup point, 取货核销 finds an order by its code or its phone's last digits and shows its card, to mark it paid and handed over; a scanned pickup code opens it on that order, and the address forgets the code. |
| `/tuan/my/new/<shop>` | Starting a group buy in a shop: its name, the goods, when it closes, where the goods go. With `?from=<group buy>` it starts from that one, whose page then leads to it (每周都开 below). What's typed is kept on the phone until it's sent. |
| `/tuan/my/t/<group buy>/edit` | Changing a group buy: the same page, filled in. What an order names (an item, a pickup point, a delivery area) can change but not go. Its 满减 and codes are set here too (below). |
| `/tuan/my/s/<shop>` | What a shop says about itself, for its merchant to change: its name, what kind it is, the introduction, how to reach it, how to pay, the permit, and whether home shows the shop and its open group buys. Its address and who runs it stay with the site's owner. |
| `/tuan/my/s/<shop>/run` | 送货: which deliveries go out this time and in what order, then a door at a time (送货路线, below). |
| `/tuan/my/s/<shop>/bookings` | 预约和开台: a day's bookings and every table, for the desk (在线预约, below). |
| `/tuan/my/s/<shop>/booking` | What can be booked at a shop, when, and by which rules. |
| `/tuan/my/s/<shop>/codes` | 桌上的码: what the tables may ask for, and their codes to print (桌码, below). |
| `/tuan/my/s/<shop>/customs` | 定制: what the shop's been asked to make, each with its next step, and 记一单 for one agreed on somewhere else; `/customs/<code>` is one of them, to price, turn down, make and hand over. |
| `/tuan/my/s/<shop>/custom` | What a shop makes to order, what it asks about each, and by which days and terms. |
| `/tuan/my/s/<shop>/words` | 中英对照: everything a shop wrote and how it reads in the other language, each to put its own way (商家的话，两种语言, below). |
| `/tuan/api/…` | The API (`src/server/worker.ts` lists it). |

**下单先登录** (Steve, 2026-12-22: 先逛，下单时再登录). Everything can be looked at and put in the cart by anyone; a link
from a friend opens as before. An example shop never asks: anyone may see how an order goes there. Checkout asks for a changle.ca sign-in first (`SignFirst` in `ui/Offer.tsx`, in checkout's
place: `/signin?next=/tuan/t/<group buy>?go=checkout`, and back to the cart as it was), and the server refuses an order
without one (`buyerOf` in `src/server/worker.ts`, 401 `signin`). The owner turns it on and off in changle.ca's back office
(后台 → 进门先登录, `order` in `site/src/shared/doors.ts`); a rooms server that doesn't answer never costs a shop an order.
The sign-in goes in a header of its own (`x-account`), the order keeps the account's id (`orders.account`, never shown to
the shop), and 我的 on any phone signed in to that account has its orders (`POST /tuan/api/orders/account`; the ones a phone
held before it signed in join them). An account deleted at changle.ca unties them (`Internal.accountGone`). Bookings, a
place in a line, a table's code and custom orders ask nobody to sign in.

**你的单，只认你的账号** (T174, 2026-12-26: `findMine` and `strangersPage`, `orders.sealed` from `0105_sealed.sql`). An order placed
from an account is that account's, and on a phone signed in to it its page is as it always was. Its code and the last four
digits alone, which the shop's people have too and a friend who picks it up may be given, show where it stands, what's in it,
how it's paid and where it's picked up; not whose it is (王**, no WeChat, address or note) nor what the two of them wrote.
Changing it, calling it off, writing on it, a review, a problem and its pictures are refused; 我到了 and 通知我 are for whoever
comes for it. Such a page says why (`hidden`: nobody's signed in, somebody else is, or it can't be told just now) and offers the
sign-in, which the site's own cookie may still have (`restoreSession`). An order placed with nobody signed in (the switch off, an example shop's, one a shop wrote down) opens whole
by its code and digits, as ever. One whose account was deleted is nobody's: it shows no more than that to anyone.

Every page is in Chinese and English, with a switch at the top right. A phone starts in the
language it last chose here (`tuan.lang`); else in Chinese inside WeChat, whatever the phone's
own language (group buys go round WeChat groups); else in the phone's language. What a merchant
wrote is shown translated to someone reading the other language (商家的话，两种语言, below).

## How it is made

Its own Cloudflare Worker (`tuan`) with its own D1 database (`changle-tuan`), like 玩什么
(`tools/events`), and a KV namespace (`PHOTOS`) for the pictures of the goods.

| Folder | What |
| --- | --- |
| `src/engine/` | The rules, with no browser and no Cloudflare in them: what a group buy is made of (`types.ts`), money and amounts (`money.ts`), 满减 and codes (`deals.ts`), taking and changing an order (`order.ts`), starting a group buy (`offer.ts`) and changing one (`edit.ts`), a shop (`shop.ts`), asking for a shop and the owner's answer (`apply.ts`), the merchant's sheets (`summary.ts`), a shop's best sellers (`hot.ts`), the orders as a spreadsheet (`csv.ts`) and the 接龙 text (`chain.ts`), who is shown what (`view.ts`), codes (`ids.ts`), phone numbers (`phone.ts`), Vancouver days (`time.ts`), tidying what people type (`text.ts`) and finding it however it's written (`alike.ts`). |
| `src/api.ts` | What a phone and the server say to each other: every shape, every error code. |
| `src/server/worker.ts` | The Worker: the routes (listed at the top of the file) and what each does. It serves the pages too: one file for all of them, with a group buy's name put in its page's title, and in the card its shared link becomes, with its first goods and its first picture (`og:description`, `og:image`; apps that show such cards use them, WeChat itself doesn't); a shop's card has its line (or the first line of what it says about itself) and its cover (or logo). |
| `src/server/store.ts` | Everything kept in D1, read and written here and nowhere else (bookings in `bookings.ts`, who waits for one in `seats.ts`, custom orders in `customs.ts`, what a shop's past comes to in `past.ts`). |
| `src/server/who.ts` | Who is signed in: asks the rooms server (below). |
| `src/server/words.ts`, `src/server/claude.ts` | What shops wrote, in the other language: asked for, kept, and sent with every answer to a buyer; and every question to Claude. |
| `src/server/notify.ts`, `src/server/mail.ts` | Telling a merchant of new orders by mail, through the rooms server's mail door (below). What the mail says is `src/engine/notice.ts`; the mails about asking for a shop are in `src/engine/apply.ts`. |
| `src/server/photos.ts` | Pictures of the goods: reading the two copies a phone sends, and handing them out (below). |
| `src/server/gate.ts` | The daily allowances. |
| `src/server/standing.ts` | What's the same for everybody (home, its goods, the sitemap), put together once and kept (below). |
| `src/server/schema.ts` | Applies `migrations/` (numbered files, each once, in order) when the Worker starts. Nothing to run by hand. |
| `src/client/` | The pages, in Preact: `main.tsx` (which page an address is; a buyer's pages), `my.tsx` (the merchant's pages, a script of their own), `ui/Offer.tsx` (a group buy and checkout), `ui/Order.tsx`, `ui/Home.tsx` (the goods), `ui/AllGoods.tsx` (全部商品), `ui/Quick.tsx` (a tile with its +), `ui/choose.tsx` and `ui/ChooseSheet.tsx` (在原地选: its option or how much, asked over the list), `ui/NextCart.tsx` (the next shop's order, after one), `ui/Shops.tsx` (商家), `ui/Cards.tsx` (what those two share: the search, the kinds, a shop's small card), `ui/Shop.tsx` (a shop's own page), `ui/My.tsx` (a merchant's home, and what a merchant's page says when it can't show its content), `ui/MyOffer.tsx` (a group buy's orders and sheets), `ui/sheets.ts` (the sheets as text to copy), `ui/Editor.tsx` (starting a group buy and changing one), `ui/photos.ts` (a picture made ready on the phone), `ui/ShopEdit.tsx` (what a shop says, for its merchant), `ui/Apply.tsx` (the way in, asking for a shop a step at a time, and where the asking stands), `ui/Review.tsx` (the owner answering), `ui/Owner.tsx` (the owner's panel), `ui/common.tsx` (the bar, sheets, the stepper, the copy button), `api.ts` (talking to the server, and what this phone remembers), `i18n.ts` and `i18n-my.ts` (every line, in Chinese and English), `styles.css`, and the site's `tokens.css` and fonts. |
| `scripts/build.mjs` | Builds the pages into `dist/client/tuan` (esbuild). wrangler runs it before `wrangler dev` and `wrangler deploy`. On the way the colours that never change are mixed (`mix.mjs`) and the patterns an older iPhone can't read are made another way (`older.mjs`): 旧一点的手机, below. |
| `tests/` | The rules (`engine.test.ts`), the Worker with a local database, pages included (`api.test.ts`), the design rules (`design.test.mjs`), and phones in browsers (`e2e/flow.spec.ts` for a buyer, `e2e/merchant.spec.ts` for a merchant and the owner, `e2e/editor.spec.ts` for starting and changing a group buy, `e2e/a11y.spec.ts` for every main screen read by axe as the site's are, nothing serious or critical allowed, `e2e/help.ts` for what they share). `rooms/` is a stand-in for the rooms server, with the made-up accounts in `accounts.ts`. |

### The pages

Bright, unlike the rest of changle.ca (Steve's call on 2026-11-26: clean and light, the way Uber
Eats looks). `styles.css` maps the site's tokens on `:root`: paper for the page and sheets, greys
mixed from paper and ink for cards, chips and fields, ink for text, and `--press` (ink) for the
thing to press, with paper on it. The tools' amber is kept for what wants noticing (what closes
soon, what a case still wants, the shop's dot, a new order), and as text in a deeper mix that reads
on paper (`--gel-ink`, and the same for success and danger). Headings are in the text face. The
pickup code is paper and ink whatever the page is. Depth on paper is a hairline at rest
(`--shadow-flat`) and a soft shadow mixed from ink when something is lifted.

The look's second round (Steve, 2026-12-02: the design, motion and type "还需要百分之200的提升"),
first the type and the marks: 温村好物 has a mark, the sun over the water in amber on ink (`Mark`,
`ui/common.tsx`), beside its name at the top of every page; the language is a quiet chip with a
globe. Home's kinds of shop are drawn (lucide's lines, `KindIcon`), each in its own light (no emoji,
as the site's rules say), the one chosen in ink. A price is set out as a shop prints it, the dollars
large and the sign and cents a step down (`Price`; it reads and copies as written). A good without
a picture is its shop's color, softly, with its first character; a picture has a hairline edge.
The tab bar's drawing fills in on the page you're on. A weight the face hasn't got is never put on
by the browser (`font-synthesis`): an iPhone's Chinese stays crisp at its own semibold.

Then motion and waiting. Each address is a page of its own; going from one to the next, the new one
comes up as the old one fades (a cross-document view transition, where the browser has it: Safari
18.2 and Chrome 126 on), and the tab bar stays where it is, its new tab settling with a small
spring. While a page's data comes, it shows the shapes it will have with a light passing over them
(`Ghosts`: a group buy's or a good's, a shop's, a list), not a word. A picture fades in once it has
come (`pictures.ts` marks it), rather than drawing in line by line. With reduced motion: no rising, no
light, no spring.

What's on the screen holds still while a page comes (T207, `tests/e2e/holds.spec.ts`). A page whose script isn't here yet
stands as it will be: on its own ground (white or grey), with the bar along the bottom where it has one, and with the tile's
own picture where a good's will be (`Lazy` in `lazy.tsx`, `draw` in `nav.ts`); in the back office it waits in the frame of the
page before, whose shop it is and the places (`Coming` in `Desk.tsx`). What comes with the answer, comes beside what's there:
nothing already drawn fades in again, and a line that will stand over a title has its place kept (`ShopName` in `My.tsx`).
A script that needs one of the stylesheet's durations asks `ms()` (`common.tsx`): built, 400ms is written .4s.

**A page is drawn once, with what it shows** (一页画一次, T220, `tests/e2e/once.spec.ts`). What an answer brings goes in with
it, in a layout effect or worked out as it's drawn; set in a plain effect, it comes a frame later, and the page was there
first without it (a shop's page without its goods). What waits has the shape of what comes: home's first rows and 商家's
are where they'll be (`ComingFirst`, `KindsComing`), a group buy's orders and its goods under the heading 商家后台 last read
for them (`listAsKept` in `nav-my.ts`), and a bar that isn't known yet is left empty, not lent the site's own. Nothing is
said that isn't known: 我的 says 还没有订单 only once the account has been asked. The words 正在打开 come after 0.4 seconds.
A merchant's page asks for its script with what it reads, as a finger comes down on the link (`warm` in `my.tsx`). What
lights up a change (`pack-line`, 今天's numbers) keeps still while nothing has (`useTurned`). Where a tile's picture is the
medium copy, or a page's the large one, a smaller copy this phone has just shown stands under it till it's here
(`SmallPicture`, T221).

**A sheet comes up once** (T222). One that the page draws in the place of another, the answer in or its next step, stands
where that one stood: what's behind stays dark, and it only grows by what it's taller (`lately` in `ui/common.tsx`; the same
drawing of the page has to put the one away and draw the other). Shut by whoever it's for, a sheet sinks away, and the next
comes up from the foot of the screen. One that's there before what's in it (a picture still being drawn, what was written down
last time) has `<Grows />` inside (`ui/Grows.tsx`, T234): when its words come it rises to its new height, and doesn't jump there.

**A search isn't emptied at each letter** (T223). Till the answer to what's typed is in, what was found a letter ago and what's
on the phone already stays, as far as it's called so (`calledSo` in `src/client/alike.ts`): a shop's own search, home's, 商家's.

**Nor while a Chinese word is being put together** (T231, `SearchInput` in `src/client/ui/Search.tsx`, every search there is).
A Chinese keyboard puts the letters in the field first ("zhu rou", ㄓㄨ, 速成's 竹火), and only then the word. They wait for it; left to
rest a second and a half (a third of one in English, where an Android keyboard holds every word so) are looked for as they are.
And an Enter that puts the word in isn't an answer: a handler of ours asks `isComposing`, and `keyCode` 229, which is all Safari
says of it.

**The font of its words comes with the page** (T224): asked for in the head (`index.html`), with the scripts, it's here by the
first drawing. Left to the styles, it came after it on a first visit, and lines broke anew. Headings are in it too; the site's
other face, Unbounded, is on no page of this tool, so nothing asks for it or keeps it.

**What day it is, the server says** (T225, `src/client/now.ts`). A phone's own clock may be wrong: set by hand to the hour
here with the time zone left at home's, it's most of a day out. Every answer says the time, in it (`now`) or over it
(`Date`); `heardNow` takes it where answers come in (`api.ts`), and a page that says 今天 or 明天 asks `nowish()`, never
`Date.now()`. A page or an order the phone kept for when there's no network says the time it was kept, so that isn't heard.

**What's typed or pasted is read as it looks** (T226, `asSeen` in `src/engine/text.ts`). A phone number out of an iPhone's
contacts has a mark on either side of it, a name out of a chat a space of no width in it, and nobody sees them. Names and notes
(`cleanLine`, `cleanLines`), what's compared (`asCompared`), phones, emails, codes, amounts and every reader of a pasted text
take them out first; an emoji made of several stays one. What a Chinese keyboard types wide is read for what it stands for
(`typedNumber`, `typedDigits`, `typedEmail`). A new reader goes through them too (`tests/unseen.test.ts`).

**A phone number is whose country's it is** (T237, `src/engine/phone.ts`). Ten digits are from here, and eleven that begin with 13 to 19
are a mobile number in China, however they're spaced: kept with its 86, shown as +86 138-0013-8000 and called there. It used to be
taken for +1 380-013-8000. What comes after 转, 分机 or `ext` is an extension and no part of the number: it was, so the last four
digits its buyer typed to open the order weren't the ones asked for. Whatever shows, calls or compares a number asks this file.

**Read through a browser's translator, a page still changes** (T238, `src/client/translated.ts`). Somebody who reads neither Chinese
nor English has Chrome, Edge or Safari turn a page into Korean or Persian. Chrome and Edge take every text of ours out and put a
`<font>` with their own words there, Safari a text of its own (and another again for the page as it was); Preact goes on writing in
the text it knows, which is nowhere any more. Three in the cart, and the page said 1 for ever; the language button did nothing. Now a
text that was taken out and is written to comes back to where it stood, and is translated anew. Nothing is set up till the first text
is taken, and the script is fetched once the page is there. People's names stay as they are (`translate={false}`).
`tests/e2e/translated.spec.ts` buys something and confirms an order so, each way a translator may go about it.

Then the pages. Checkout, an order, 我的 and the carts are grouped (`page-grouped`): white cards on a
soft grey, as a phone's settings and payment sheets are, checkout's name in the middle of its bar.
Nothing yet (no orders, an empty cart) is a small drawing, a bag with the sun over its water
(`EmptyArt`), and the way to go looking. A good's page has its pictures up under the bar, edge to
edge, and its words on a card with round shoulders over them, as a shop's and a group buy's pages
do. A shop's stars and how its goods reach you are one card of two lines. Home's search is filled
in grey, the way a phone app's is.

Then the sheets and the merchant's pages. A sheet comes up from the foot of the screen and goes back
down it; it has a grip at its top, and pulled down by its top it follows the finger and goes once
pulled past a fifth of its height or flicked (`Sheet`, `ui/common.tsx`; let go short of that, it
settles back; a tap on its close button stays a tap). A good's details show its price as large as
its own page does. The merchant's pages (their home, a group buy's orders, the editor, dressing a
shop) are grouped too, and what sits straight on the grey (the orders' search, the place to pick,
the sheets' switch) has a white face.

Coupons are tickets, as Chinese shopping apps have them: what it takes off and from how much on
the left, a red stub on the right to claim it, notched where it would tear, in a row to swipe. A
shop's card on 商家 says its stars, its kind and how its goods reach you in one line.

Pages open whole. Home, a group buy, a good's page and a shop's page carry what they show inside the
page itself (`boot`, a JSON data block the Worker writes into the head: exactly what the API would
give for that path, `<` written as `\u003c`), so the page is drawn complete on its first frame
instead of asking and waiting (`booted` in `api.ts`, read once; anything else, or a page it can't be
worked out for, asks as before). The tab's icon is the
mark. And a good's tile tapped (a shop's page, home): its picture grows into the good's page, where
its pictures are, as the rest of the page comes up around it (`view-transition-name: good-pic` on
the tile tapped, `Good.tsx`, and on the good page's pictures).

**Between a buyer's pages and a merchant's nothing blank shows** (翻页不闪白, T107; Steve, 2026-12-20: "还是闪白看到了吗").
Each side is an app of its own, so going from one to the other, or back, is a new document, and the browser used to
show it empty first: a third of a second of white. Now such a page holds its first frame until it's drawn
(`blocking="render"` on its scripts, which only counts in the `<head>`), and the one before stays in sight until then. The
Worker puts that on (`held` in `worker.ts`) only where the phone has the page's scripts already: on one that doesn't, the
opening screen is better than nothing moving. The phone says which it has in a cookie, `tuan-has`: a build and its pages
(`src/engine/has.ts`, written by `src/client/has.ts`; nothing about who it is, seven days). For its first frame to be the
whole page, a merchant's page now comes with its own script, as a buyer's does, and draws at once from what this tab
kept, where the sign-in is the one it was kept under (`pageNow` in `my.tsx`, `signedAsBefore` in `api.ts`). Someone who
runs a shop goes to and fro all day, so each side brings in the other's usual pages once it has nothing else to do
(`src/client/ahead.ts`), and the first time after a new version is as smooth as the next.

The browser turns the one into the other itself (`@view-transition { navigation: auto }`). That one rule stands in the page
(`src/client/index.html`) and not in the stylesheet: Chrome asks for it as the page begins, and where the stylesheet hadn't
come yet, about one time in three, it didn't turn the page at all. The page's `style-src` lets in that line, by its
hash, and no other.

Going back goes the same way backwards. From a good's page, its picture shrinks back into its tile
(`pageswap` keeps which good it was, `pagereveal` names that tile's picture, `main.tsx`); a picture
the phone already has is shown at once, not faded in again, so the tile is there to land in.
Checkout slides in from the right over the group buy, which steps a little aside, and slides back
out to the right (`document.startViewTransition` with `html[data-flip]`, `Offer.tsx`; the phone's
own swipe back is left to the phone). Home's head has a warm light in its corner, the tool's amber.
With reduced motion, none of it moves.

Under its own swipe, iPhone Safari shows a picture of the page it goes to only where that step of the history has its
scroll put back by the browser ("auto"); any other is plain white. So every step is "auto" for as long as it's looked
at, whichever way it's left (`step.ts`), and only while one is being arrived at does the page place itself. (Chrome puts the
scroll back all the same, on the page still being left: that one is put where it was before it's next painted.) Checkout
gone, the goods are where they were as it came. A page that
comes back as a new document (home, after a look at the merchants' side; a reload) is where it was left with its first
frame (`leaveMark` and `settle` in `nav.ts`), so nothing moves as the picture gives way to the page.

**A page left for another document is kept whole to go back to** (回来就是原来的样子, T124): the browser puts it away as it is
and shows it again at once, where it was, with what was typed and open. Neither Safari nor Chrome does that with a page
that says `no-store`, so on a phone that can take such a page it's sent `no-cache` and `Vary: *` (`stays` in
`worker.ts`): kept in memory, and never read again from the disk, where it would be an old version's. Which phones can is
said by one letter in `tuan-has`, once the service worker that answers for them has said that it can put such a page away
(`saysItKeeps` in `has.ts`; `sw.js` takes `Vary` off the copy it keeps for when there's no network). What's put right as
one comes back is in `src/client/back.ts`, before anything on it looks again: another sign-in, or none, and it's opened
afresh (a merchant's page isn't seen till that's known); the language chosen meanwhile; an example shop's back office is
still only looked at. Then it looks again for what's new: a merchant's page always, a buyer's after a minute, home after
five (`useLookAgain`). A page that listens for coming back uses `onReturn`, which says each return once.
`tests/e2e/kept-page.spec.ts` runs in a Chrome of its own: Playwright's Chromium is told to keep none, and its WebKit never does.

**A page left open into the next day is that day's** (T209): a tablet on a hall's counter sleeps through the night with the
board open. What a page works out from the time takes it from `useClock` (`ui/clock.ts`: the server's, carried on by the
phone's own hand; right at once when the page is looked at again, and by a new answer's own time from the first drawing
with it), and what only needs the day from `useToday`. A day or a time picked that has gone by, or been taken, isn't picked
any more. `overnight.spec.ts`.

**With no network a page says so, and comes back by itself** (T208): one that couldn't be read is a sentence with what can
be done about it (`Nothing` in `ui/common.tsx`): 再试一次 where asking again may help, and the same by itself once the phone
is on a network again (`useOnline`). It asks again for all it needs, not only for what it asks for first (`begin` in
`ui/Offer.tsx` and `ui/Book.tsx`: an order being changed, a booking being moved). What didn't go through is 连不上 when it was
the network and 出了点问题 when it wasn't (`failWord` in `api.ts`). `lost.spec.ts`.

**A merchant's move still on its way** as they go to another page (T213): that page may be read before the move arrives, so
once it has (`answeredAll` in `api.ts`), the page is read again (`useMerchant`), not a minute later when it would have looked.

**Listened to, or used by the keyboard** (T210): what a page holds is in its `<main>` (`index.html`); headings go down one
level at a time; a button is called by the words seen on it; Tab, and the arrows over an iPhone's keyboard, stay in the
sheet on top (`Sheet` in `ui/common.tsx`). `a11y.spec.ts` asks axe for these as well (`MORE`), on every main screen.

A group buy's page reads like a delivery app's menu (Steve, 2026-11-29: "高级版 Uber Eats"). The
first picture of its goods runs across the top and drifts slower than the page as it scrolls
(scroll-driven, where the browser has it); the page's card slides over it on round shoulders, and
past the title a slim bar at the top says which group buy it is and how long is left (`ui/Mini.tsx`). The sections
are words in a row with a line under the one in view that slides along to the next. Each row is
words on the left and the picture on the right, the way into the cart a paper circle on its corner
that opens out into less, how many and more (从 Uber Eats 学来的, below); an item without a picture has none, as on a menu. What's sold is in the first
screen (T139): whose it is and how many are in share a line, and what only matters once somebody has ordered (邀请有礼)
waits under the goods. The cart is a
bar of ink floating above the foot of the page. Motion, all of it skipped with reduced motion:
what's added flies to the cart on a round copy of its picture (`ui/fly.ts`), only the characters of
the count and the total that changed roll in (`Roll`, the text stays whole for screen readers and
tests), a picture tapped grows into the details sheet on a copy over everything (the sheet and its
back-button step come at once, as every sheet's do), and the details show all of the picture on a
blur of itself. A new order's page draws its tick and lets off a short burst of paper
(`ui/confetti.ts`), and every order shows its way as five steps: placed, confirmed, paid, arrived,
picked up or delivered. Above them, as a delivery app does, a line says where the order is and what
comes next (waiting for the merchant, pay with the order's code, waiting for the goods, come to the
pickup point in its hours, picked up: `stageOf` in `ui/Order.tsx`). Until it's handed over or
cancelled, the page asks again every 20 seconds while it's on screen and as soon as it's looked at
again (`LIVE_MS`), says what changed in a toast (`changeOf`), and the step that came fills in.

A shop dresses its own page (`src/engine/look.ts`, kept as JSON on its row, `migrations/0009_look.sql`;
the page to do it is `/tuan/my/s/<shop>`, 装修店铺): a style (clean, warm, bold), a color from the
site's own seven, a type (the phone's own or its book face), a cover and a logo (pictures sent the
way an item's are, each one that was sent here), a line under its name, the parts of its page in
its order (group buys while some are open, about it, an album of up to nine, its hours, how to
reach and pay it), its hours, and a WeChat ID, an Instagram name and a phone number that become
buttons. Choices come from short lists so every page stays readable on a phone; the page has a
preview that follows along. A shop's kind comes from a longer list (home kitchen, bakes and
sweets, handmade, soap and care, farm, group buys, other): the `kind` column keeps the nearest of
the first three its CHECK allows and `category` the kind itself (a table others point at can't be
rebuilt in D1 without them). Home shows the kinds as tiles and each shop as a large card wearing
its cover, logo and color, then the group buys open now; a group buy's page shows its shop's logo
by the shop's name and, where none of its goods has a picture, the shop's cover.

A good can come in a few kinds (`migrations/0011_variant.sql`: a necklace's lengths, a soap's
scents, a dish's sizes). Each kind is an item of its own, with its price, stock and orders, under the
good's name with its option (`variant`), so everything that counts items counts each kind, and an
order, the sheets, the spreadsheet and the group-chat text name it in full ("淡水珍珠项链 · 45cm",
`fullName` in `src/engine/types.ts`). Buyers see the goods of one name with options as one row, its
kinds as chips (a sold-out one struck through, each with what the cart holds of it), in the row and
in its details; a shop's page, home and a shop's poster show it as one tile at its lowest price
("起" where they differ), and links and cards name it once. In the editor, a good's sheet has its
option, and 再加一种规格 keeps it and writes the next kind right after it, everything but the option
copied.

A shop's own goods, to order any day (`migrations/0010_store.sql`), are a group buy of the kind
`store`, at most one a shop, so everything a group buy has (goods with pictures and stock, pickup
points, delivery, orders, the merchant's sheets, new-order mail) they have the same way. It is
started from the shop's card on the merchant's home (上架商品，随时接单: made empty, then filled in
the editor, which asks for no name, closing time or list of who's in) and never closes of itself:
its closing time is `STORE_CLOSES` (2100, a whole minute in Vancouver, so the editor's time field
gives it back exactly), kept with its list off whatever a change sends. It pauses rather than
closes. Its goods are the first part of the shop's page (a look saved before goods were a part
shows them first: looks carry a version), as a grid of tiles that each open the goods' page with
that item's details (`?item=`) and go into the cart from their picture's corner, a paper + that opens
into − and + (goods sold by weight: the + opens their details, where the weight is chosen). It's the goods' page's own cart, kept on the phone, so the cart bar on the shop's page opens
what's in it there (`ui/ShopCart.tsx`, below) or goes straight to its checkout (`?go=checkout`), and
back from that finds the cart as it was. Home's finds are goods with pictures from the shops shown there, a few a shop: a grid, or past four a row that scrolls sideways so the shops and group buys stay near. The
goods' page says 随时下单 where a group buy says when it closes. For the merchant, its orders open on
the ones still to hand over and its two sheets count only those (a group buy's count every order);
its group-chat text says 随时下单 where a group buy's says when it closes, and its poster is its
shop's.

The merchant's pages keep to the same look, quieter (they're for getting things done). A group
buy's page has what can be done with it as tiles, an icon over a word or two, four to a row (three
on a small phone): sending it on first (the link, the group-chat text, the poster, its page), then
running it; while it isn't taking orders, the one button to start is above them. The counts are
one card, with a thin bar under paid and picked up, and each order has a strip down its side in
its color (new amber, confirmed green, cancelled grey). On the merchant's home, starting a group
buy is a dashed empty slot in each shop's card, each group buy has a dot by its state (green when
taking orders), a new shop's card starts with its first three steps, ticked off as they're done and
gone once all are (its page dressed with a cover or a logo, `dressed` on the shop; goods up or a
group buy open; a first order), and the card ends in four tiles of its own: dress the shop, see its page, copy its
link, and its poster (only the first while the owner hasn't let the shop in yet). Posters are under
"Pictures to send on".

One HTML file for every page; the address decides what shows. A buyer's pages start in one script
(`src/client/main.tsx`, with what they all use) and each is a script of its own (T93, `ui/lazy.tsx`;
which address is which page, `src/engine/routes.ts`): the page opened first brings its own, put in by
the Worker before the app's, so it's drawn whole with the first frame; the other usual ones are
fetched once the phone has nothing else to do, so going on to them waits for nothing; those few people
open (在线预约, 排队等位, 定制, a gift, a table's own page, the 开店 page), as a link to one is pressed. A good's
own page is drawn by its group buy's (`OfferView`), so its script (`ui/GoodPage.tsx`) brings that one; a group
buy's page and its checkout do without it (T158).

Checkout (`ui/Checkout.tsx`) is a script of its own too (T189): most of who opens a group buy's link in WeChat looks at
the goods first, and what they wait for is 10 KB lighter without it. It's asked for as soon as the cart has something in
it (and with the other usual pages, once the phone is idle), so it's there by the time 去结算 is tapped. So are the cart's
sheet, a good's details and the rules of a deal (`ui/CartSheet.tsx`, `ui/Look.tsx`, `ui/How.tsx`, T242). An address that
opens at checkout (`?go=checkout`, `?go=again`, `?change=`: `buyerScript`) brings both. With no network for it, checkout says so and can be
asked for again. That takes an address of its own (`src/client/again.ts`, which every page and every sheet fetched later goes
through; a rule in `design.test.mjs` sees to it): most browsers remember a script that failed, and don't ask for it twice while the page is open (Chrome until late
in 2026). `checkout-upgrade.spec.ts` holds both pages to a weight.

A page can also be older than the site (T196): left open in WeChat for a day, it asks for scripts by names that went with
the last deploy, and no asking again brings them. So when a script won't come, `again.ts` looks whether the page's own
is still there (`HEAD`); where it isn't, the page is opened again, at the address the tap was going to, 去结算 too.
Once a minute at most (`tuan.renewed`), and never for what nobody has tapped yet. What was being written is kept
(写到一半的, below), and the cart is. `renewed.spec.ts`.

The build (`scripts/build.mjs`) sorts out the rest:

- what several pages share goes in a few files, not a crumb for every pair of them (`GROUPS`);
- the words are written in one list (`src/client/i18n.ts`) and each goes with the code that says it
  (`wordsByFile`), so checkout's troubles aren't downloaded to look at home;
- the styles are written in one file and cut to what each page can use, the same rules in the same
  order (`scripts/styles.mjs`): the first page's own, then one sheet for the usual pages, or one for
  all of them. A larger one goes in after the ones before it, never the other way round.

The merchant's pages come in a script of their own (`src/client/my.tsx`, with their words in
`src/client/i18n-my.ts`, and what each address reads in `src/client/nav-my.ts`), fetched only at
`/tuan/my…`. The build stops if any of them ends up in what a buyer downloads, and prints the sizes:
on 2026-12-22 a buyer's first page took 103 KB of scripts and styles gzipped (home; 154 KB before), a
table's own page, opened by the code on it, 65 KB (165 KB before). The scripts, styles and fonts carry
a hash in their names and are kept by phones for a year; the page itself is never read again from a phone's disk (`no-store`; 回来就是原来的样子, above),
so a new version arrives on the next visit. A content-security policy lets nothing run or load but the
site's own files (and Cloudflare's visitor statistics).

- **No account for buyers.** A phone remembers, in its own storage: each group buy's cart, the
  name, phone number, WeChat ID, address and pickup point (by name) last ordered with, and the
  orders placed from it with the four digits that open them. Clearing the browser's data forgets
  them; an order still opens anywhere with its code and those digits. At checkout, a phone that
  ordered before shows who's ordering as a card to check at a glance (改 opens the fields; so does
  anything wrong with them), and chooses the pickup point again where the group buy has one by
  that name; a WeChat ID and a note stay folded until wanted, and the goods show their pictures.
- **Counted goods** get a plus, then less and more in the row. **Anything by weight** opens a
  sheet: from the item's least, by its step, with what it comes to as an estimate.
- **What can be ordered is kept true on the phone**: no more than is left, than the limit per
  buyer, than 99. The server decides again when the order is sent; if something ran out meanwhile,
  the buyer is shown the goods again with the cart put right and told why, and nothing typed at
  checkout is lost.
- **Sheets and checkout close on the phone's back button.** Each adds its step to the history the
  moment it's on the page (a layout effect), so a quick tap or a quick back never finds one
  without the other. A link in a sheet takes the sheet's step (`markPlace` and `open` in
  `src/client/nav.ts`): back from there is the page the sheet was over, where it was, and once
  more is the page before that.
- **A merchant's pages** show nothing by themselves: the page is the same file for everyone, and
  what it shows comes from the API once signed in. Signed in means the session the site keeps in
  the phone's storage (`changle.session`): these pages are at the same address, so they read it
  and send it as `Authorization: Bearer …` to this tool's own API and nowhere else. With no
  session, or one the rooms server no longer knows, the page offers the site's sign-in
  (`/login`) and looks again when the merchant comes back to it.
- **A merchant's marks** go to the server one at a time and come back as the order now stands;
  the sums on the page are then done again from the orders (`summarize`, the same rules as the
  server), so the counts, what's to collect and the sheets never disagree with the list. What's
  to collect counts a weighed order at what the scale said; "as ordered" is said where it's that.
  The page of a group buy reads again every 30 seconds while it's looked at, and whenever it's
  come back to; the merchant's home every minute.
- **Several shops, one at a time**: an account that runs more than one (and the site's owner, who
  sees them all) taps the shop's name at the top of 商家后台 for the list of them, each with what waits
  in it; how many wait at the others is beside the name, and rings when new ones come. The pick stays
  on the phone (`tuan.myshop`); `?shop=<shop>` on any of its places picks one; else the newest. The
  toast of new orders at a shop not shown takes you to it.
- **New orders, said out loud** (`ui/ding.tsx`), as a takeaway app's tablet does: an order that
  wasn't there at the last look drops in ringed in amber (until it's confirmed), a toast says how
  many came and takes you to the first (去看看), and the home rings the group buy whose orders went
  up. With the sound on (提醒音, over the orders and on the home; kept on the phone as
  `tuan.ding`, on unless turned off) there's a chime made with Web Audio (two rising notes, no file
  to fetch) and a buzz where the phone can, and the page keeps looking while it's in a tab out of
  sight, its title counting what came in, "(2) 新订单 · …", until it's looked at. A browser plays a
  page's sound only after a tap on it: taps get it ready, and turning it on plays it once. A phone
  stops a page it isn't showing, so there it all comes on coming back.
- **The sheets' text** (`ui/sheets.ts`): a pickup line carries the last four digits of the buyer's
  phone number (such a list is often posted in the group), a delivery line the whole number and
  the address. The same orders as a spreadsheet: `src/engine/csv.ts`, one row a line.
- **Design**: `docs/DESIGN.md`. Colors, sizes, corners, shadows and timings come from the site's
  tokens (`src/client/tokens.css` is a copy; `tests/design.test.mjs` fails if it differs or if
  `styles.css` writes a color, a type size, a shadow or a duration out). A tool's color is amber.
  The same test checks that every class a page uses has styles, that no styles or lines of text
  are left over, that a class's own rule is written once (two things under one name take on each
  other's look), and that every line exists in both languages. Class names are written out whole
  in the pages (never built from parts) so the test can find them.

### Numbers

Money is whole cents. Amounts of goods are whole thousandths of the item's unit (1500 is 1.5 lb,
2000 is 2 bags), so nothing drifts. A line costs `round(price × amount ÷ 1000)` cents, and every
total is a sum of lines: the sheets always add up to the orders.

Only `lb` is weighed. A weighed line is an estimate until the merchant writes down what the scale
said; an order's `final` (goods and delivery) is empty until every weighed line in it is weighed.
An item has a `step` (weight comes by the half pound unless the merchant says otherwise) and a
`least` (a merchant who weighs by the half pound may still sell no less than a pound).

Weighed again after it was paid for, an order may come to something else (T204; `orders.had`,
`migrations/0109_had.sql`). It isn't marked paid any more, and what its buyer had paid is kept till the
shop has settled the difference: the order's card, the shop's list and its buyer's page all say which way
it goes and how much (`stillToCome`). Weighed back to just that (a slip on the keys), it's paid for as it
was; called off then, all of it is still to be given back.

An item may come only by the case (`case`: what one case holds, whole steps, more than one;
`items.case_qty`, `migrations/0007_case.sql`), as Foodsoft's "unit quantity" does. Its row on the
group buy's page has a thin bar and says what the case being filled still wants ("这一箱还差 6
lb"), counting what's in this phone's cart ("算上你的"); its details say how it goes. So the page
gets how much the orders hold (`held`), for such items only, even where the list of who's in is
off: filling a case needs it. The merchant's page says how many items' last case isn't full and
leads to the list of what to get ready, where each says how short it is; the 接龙 text says it
too. Nothing is cancelled for a case that isn't full when orders close: that's the merchant's call
(`src/engine/cases.ts`).

A delivery area has a minimum (`min`: under it, no delivery), a fee, and optionally a mark from
which delivery is free (`freeFrom`). The fee is settled on the goods as ordered, when the order is
placed or changed; weighing doesn't move it.

Since 2026-11-29 (Steve: makers mail their goods across Canada) a delivery rule is of one of two
kinds (`migrations/0012_post.sql`): an area (`area`), brought to the door, or a way of sending by
post (`post`, 邮寄: "全加拿大", "BC 省内"), mailed to a whole address, one with a Canadian postal
code (`POSTCODE_RE` in `src/engine/order.ts`; refused `postcode` without one). Everything else is
the same (minimum, fee, free from so much, a word on when), and so is the order, a delivery
(`how: "delivery"`) to that rule. Pages say which: checkout has a third way, 邮寄, with its own list,
address field and 邮费; the goods page's summary says 可邮寄; the order, the merchant's card and
sheets, the spreadsheet and the new-order mail say 邮寄; a merchant marks one 已寄出 where a pickup
is 已取货. The editor adds one with 加邮寄方式, beside the delivery areas.

A delivery's merchant can write its tracking number and carrier on its card (填快递单号: a sheet, one
line of 60 at most, `orders.track`, `migrations/0013_track.sql`; the order move `track`, "" to take it
off; a pickup has none). Written, it marks the order sent if it wasn't, the card offers the words to
send its buyer (复制寄出通知: the shop, the order's code, the number, its page), and the buyer's order
page shows it with a button that copies it.

A good can carry its price before (原价, a compare-at price: `items.compare_at`,
`migrations/0014_compare.sql`; `compareAt` in cents, kept only above the price, so one the price
has risen past goes). Buyers see it struck through after the price, said as 原价 to screen readers,
with what they save as a tag on the goods' page (`Was` in `ui/common.tsx`); a tile shows it where a
good's options cost the same.

A good can have more pictures after its first (`items.more_photos`, a JSON array of picture names,
`migrations/0015_photos.sql`; `photos`, four at most, `PHOTOS_MORE`): the item sheet adds them under
its first (更多照片, the same row as a shop's album, `PhotoAlbum` in `ui/Editor.tsx`), and its
details swipe through them all, one at a time, which one of how many on the corner (2/3). Its tile
and its row show the first, as before.

### What buyers say

Reviews (`src/engine/review.ts`, the table `reviews`, `migrations/0016_reviews.sql`; Steve
2026-11-30). A buyer reviews an order from its page once it's in their hands (handed over or sent),
once: stars from one to five, a few words if they like (`POST /tuan/api/orders/<code>/review`, with
the phone's last four as for anything else about the order). A review keeps its buyer's name short
(王*美) and what the order held; nothing public names the order. A shop's stars are added up once it
has three reviews (★ 4.8 (12) on its card on 商家 and under its name on its page; before that, how
many reviews); its page lists the latest three and all of them in a sheet, twenty at a time. Its
people answer each from their home (the tile 评价, which says how many wait for an answer), and may
change the answer; only the site's owner takes a review down (`hidden`), which leaves it out of the
sums and the lists but not out of the shop's own. The pieces are in `ui/Reviews.tsx`.

评价带照片 (Steve's "继续", 2026-12-04; `migrations/0026_review_photos.sql`): a review may have up to
three pictures. Each is sent as it's picked on the review's form, before the review goes in
(`POST /tuan/api/orders/<code>/photos`, the order's last four, its two copies as a form made on the
phone by `ui/photos.ts`, which only loads then): only while the order is in its buyer's hands and
not reviewed yet, ten a day for one order, within the site's pictures a day; kept as the goods'
pictures are, as the shop's. The review then names them (`photos`, in order, each once), and they
must be ones kept as its shop's. Each review shows them small under its words (72 px squares);
tapped, they open large in a sheet, sideways, the one tapped first.

大家晒的图 (Steve's "继续", 2026-12-04): a good's page has a row of the pictures in the reviews of
orders that had it, before its reviews (the latest twelve reviews with pictures, newest first, and
how many there are: `shots` and `shotCount` in its talk). Tapped, they all open large, sideways,
the tapped one first, with the review of the one shown under it. The shop counts its reviews with
pictures (`shots` in its page's `reviews`); its sheet of all of them then has 全部 · 有图, and 有图
lists only those (`GET /tuan/api/shops/<slug>/reviews?photos=1`).

有用 (Steve's "继续", 2026-12-04; `migrations/0031_helpful.sql`): under each review a phone can say
it helped (有用 3), and take that back. Each review has a public reference of its own (`ref`, never
its order's code), and each vote a phone's own random name kept on it (`tuan.voter`; one vote a
phone, `review_votes`, the count kept on the review): `POST /tuan/api/reviews/<ref>/helpful`, 200 a
network a day. The phone remembers what it said; its own reviews (from their order's page) show
the count instead of the button (3 人觉得有用). The sheet of all of a shop's reviews sorts 最新 ·
最有用 (`?sort=helpful`, by votes then newest, paged by how many are shown).

评价提醒 (Steve's "继续", 2026-12-04; `migrations/0034_review_ask.sql`): an order in its buyer's hands
three hours (up to three days ago), with no review, is asked about once on the phones that follow it
("这一单怎么样？", the shop and the group buy), by the timer by day only, ten phones a run
(`src/server/push.ts askReviews`, `orders.review_told`). A tap opens the order with `?review=1`: its
review form comes into sight ringed in amber, the first star ready to pick, and the address loses the
mark.

**A visit is reviewed as an order is** (T100, 2026-12-22; `migrations/0076_visit_reviews.sql`): a time booked, once the
desk has closed it (在线预约); and something made to order, once they have it (定制). A review's row has either an order's
code or a visit's name, the one its pushes use (`b:ABC234`, `c:ABC234`), so everything that lists, counts, answers or
takes down reviews has both. Its public side says what it was of (`of`): 买了, 来过 or 定做的. It's sent from the visit's own
page with its last four (`POST /tuan/api/bookings|customs/<code>/review`, its pictures to `…/shots` before that), never one
called off or missed, never at an example shop. Whoever walked in left no number: they say how it was **on the table's
page** (桌码) as its bill is closed, stars and a word, once a visit, and it's 现场的客人's; the server takes it only for the
visit they saw closed, within half an hour, and only if they were there ten minutes (`reviewTable`). 我的 lists the visits
that are over, those nobody has said anything about first (`ui/Visits.tsx`), and 评价提醒 asks about them too, within the
same ten phones a run (`askVisits`). The form is one for all of them (`ui/ReviewForm.tsx`): five stars and nothing else,
the rest once some are picked. An example shop's reviews are made up, and its page says so.

### Stock, and two people at once

Each item has a `sold` column, and the table itself refuses a row where `sold` passes `stock`.
Placing an order is one transaction (`db.batch`): the order, its lines, and `sold` going up. If
two buyers reach for the last box together, one transaction fails as a whole, and that buyer is
told what's left.

Every order carries a `rev` that goes up with each change. A change (the buyer's new lines, a
cancellation, the merchant's mark) names the `rev` it was read at; if the order has moved on, it
changes nothing, and the server reads again and retries once. So a buyer changing an order while
the merchant marks it paid can't leave the shelf and the orders disagreeing. The tests check that
they agree after a crowd of orders, changes and cancellations at once.

What a merchant reads and writes is **what's there now** (T126, `src/engine/stock.ts`), never the running total
the table keeps: 10 in the field is ten on the counter, whatever's been ordered. The page sends the total made
from it and the `sold` it saw, so an order that comes in while they type comes off it.

* **库存** (`ui/StockSheet.tsx`, `StockBar.tsx`; `GET`/`POST /tuan/api/my/offers/<id>/stock`): all of a list's
  goods on one sheet, a number each, without the editor: from 今天 (有人等到货, and what's running low) and
  商品. What's sold out and waited for comes first. A save moves the list's revision on (`items.stock`), so an
  editor open elsewhere hears before it saves over it.
* **一起涨价或降价** (T194, 2026-12-26; `src/engine/raise.ts`, `Raise` in `ui/Editor.tsx`), in the editor's one list of every price
  and stock (一起改价钱和库存): all of them, or a part of the shop at a time, so many percent up or down, each worked out from the
  price it has now and rounded the way that was written (`raised`: $22 in halves, $8.99 to another nine). A price typed by hand
  stays as typed, the same percent again puts them back, and each row says what it was. Kept with the rest when the list's saved.
* **每天早上自动补货** (`items.daily`, `0088_waits.sql`): a shop's own good that's made every morning is there
  again every morning, as much of it as ticked, whatever was left: the timer's first run of the day on
  Vancouver's clock (`fillDaily`). Sold out before then, its page says 今天的卖完了 and how much there is
  tomorrow. 先不卖 stops it. (Where buyers book a time it's so much for each day instead: 每天最多做几份, below.)
* **到货告诉我** (`ui/Wait.tsx`, `src/server/stock.ts`, the table `waits`): where the + was, on what's sold out. A row
  a phone, with where it can be told if it said yes, and nobody's name. When it can be had again (the stock
  sheet says so at once, by day; else the timer's next run), the phones that asked first are told, as many as
  there are orders to be had, once; the rest at the next look if there's still some. A phone that can't be told
  counts too: the good is kept there (收藏), and 我的 says 到货了. The shop sees how many wait: on 今天, on the
  sheet, in the morning's word and in 每日小结. A row goes once it's told, taken back, or after ninety days.

### Who may see and do what

- **Anyone with the link** sees a group buy: the goods, what's left, and the list of who's in
  (place in line, name, how many things; nameless or hidden if the merchant chose). Never a phone
  number or an address.
- **Anyone** sees a shop's own page once the shop is open (`live` or `paused`; one still `pending`
  isn't there): what the merchant wrote about it, how to reach and pay it, its permit, and its
  last 30 group buys, drafts left out. A paused shop's group buys show as paused.
- **Anyone** sees home and 商家 (`GET /tuan/api/home`, one answer for the two): the group buys open now (40 at most,
  soonest to close first) at the live shops that are shown there, those shops (60 at most, newest first), and the first
  page of 全部商品 (`GET /tuan/api/goods` for the rest). A shop is shown unless its own people untick it on its page
  (`shops.listed`, `migrations/0006_listed.sql`, which keeps the test shop of 2026-11-13 off it: its group buy is
  for those given its link); its links work either way.
- **The goods are in**: a merchant says so on the group buy's page (货到了), with a line on when
  and where if they like (200 characters at most; `offers.arrived_at`, `arrived_note`,
  `migrations/0008_arrived.sql`). The group buy's page shows it at the top, and each order's page
  says it in its line on where the order is (come to your pickup point, or it's coming as
  arranged, with the merchant's line), but not once the order is handed over or if it was
  cancelled. The merchant's page has a note to copy for the group (the group buy, the line, the
  link), a way to change the line, and one to take it all back. Nobody is messaged: buyers learn it
  from the group and the pages. A card says only what the group
  buy's own page already shows: the order count is left out where the list of who's in is off.
  The search and the kinds of shop work on the phone, over what came.
- **A buyer** who isn't signed in opens an order with its 6-character code and the last four
  digits of the phone number it was placed with (sent in the `x-tail` header; one placed from an
  account opens whole only to that account: 你的单，只认你的账号, above). A wrong code and a
  wrong number get the same answer. While the group buy is open, and until the order is marked
  paid or handed over, the buyer can change or cancel it.
- **A merchant** signs in with their changle.ca account (email code), right on the merchant's
  page (`src/client/ui/SignIn.tsx`): it asks the site's own sign-in at the rooms server
  (`https://rooms.changle.ca/api/auth/code`, then `/api/auth/verify`, as the site's sign-in does;
  changle.ca's own `/api` is the site's pages, which answer a POST with 405; the page's CSP allows
  that one address) and keeps the session where the site keeps it (`changle.session`), so the site
  is signed in too; the rooms server keeps it in its cookie as well. A merchant's page that opens
  with no session asks the rooms server for the one in its cookie first (`restoreSession`, as the
  site does: Safari wipes a site's storage after a week away), so a code is asked for only when
  there's none. An email with no account
  yet is sent to the site to make one (signing up asks for a profile). The page sends the session
  the site keeps on the phone (`Authorization: Bearer …`); this Worker asks the rooms server
  (`site/worker`) whose it is, Worker to Worker through the `ROOMS` binding (`GET /api/me`), and
  keeps the answer for five minutes under the session's fingerprint. `shop_members` says which
  accounts (by email) run which shop. Only they see buyers' phone numbers and addresses. They
  also change what the shop says about itself (`/tuan/api/my/shops/<slug>`, the same rules as
  setting it up: a name is needed, the rest may be empty); its address, whether it's open and who
  runs it are the owner's. They send pictures of the goods (`POST /tuan/api/my/shops/<slug>/photos`,
  below).
- **A picture of the goods** is made ready on the merchant's phone (`src/client/ui/photos.ts`): drawn
  on a canvas twice, once at most 1200 px across (440 KB at most) and once as a 240 px square for
  the list (58 KB), as WebP where the phone can write it and JPEG where it can't. The canvas keeps
  only the picture, so what the camera wrote about where it was taken stays on the phone. Both go
  in one form (`large`, `small`). The Worker takes JPEG and WebP only, by their first bytes, and
  nothing bigger than 450 KB and 60 KB; it names the picture by its content (the first 128 bits of
  the large copy's SHA-256, in hex), so the same picture sent twice is kept once. It keeps both in
  KV (`p/<name>`, `p/<name>/s`) and which shop sent it in D1 (`photos`). An item names its picture
  (`photo`); anyone may fetch `/tuan/img/<name>` and `/tuan/img/<name>/s`, which never change, so
  they are cached for a year. A picture no item names any more stays where it is.
- **Asking for a shop** (`src/engine/apply.ts`, `POST /tuan/api/my/apply`): an account that runs
  no shop and has never asked sends what the shop will say about itself, the address it wants
  (`/tuan/s/<slug>`), a note for the owner alone, and the declaration ticked (that they hold the
  permits the food they sell needs and answer for it; changle.ca only shows and passes orders on).
  Which wording they ticked and when is kept (`applications`; the wording's name is `DECLARATION`).
  A place people come to, a hall or a salon (`booksFirst` in `src/engine/shop.ts`, T106), is asked in its own words:
  a hall's name in the empty field, its permits first (a liquor licence; for a salon the health authority's approval),
  and a declaration about its service (`PLACE_DECLARATION`).
  The shop is made at once, `pending`: no page, its group buys hidden from buyers (404), no
  orders; its merchant gets any way to sell ready meanwhile (T108): its goods, a first group buy, what it
  makes to order. While the asking is open it can be sent again, changed, address too. The owner answers (`POST /tuan/api/admin/applications/<slug>`): let
  it in (the shop goes `live`), send it back with a word on what to change, or say no (it stays
  shut, and that account doesn't ask again). (A hall sets its bookings up while it waits: they open with the shop.) Each side hears by mail: the owner of an asking (only
  the shop's name, its kind and who asked: the rest stays behind the sign-in), the merchant of the
  answer. The owner's address is kept when the owner opens their home here (`owners`).
- **Changing a group buy** (`src/engine/edit.ts`): the merchant's page sends the whole document
  again, each item, pickup point and delivery area that stays under its id. A part with an id is
  changed where it is, so the orders that name it still do, and keep the name and price they were
  placed at; a part without one is new; a part that isn't in the document goes, unless an order
  names it (a cancelled order too), and then nothing is changed. An item an order names keeps the
  unit it was sold in, and its limit can't be set below what's ordered. A document that names a
  part that has gone since it was read is behind, and is refused whole. A draft opens with the
  change that says so; open and closed are changed only by the buttons for that.
- **The site's owner** (the rooms server's `MASTER_EMAIL`) answers the applications, can still set
  a shop up by hand (`POST /tuan/api/admin/shops`), and may look after any shop. The panel's forms can be filled in
  from a file (`src/client/ui/Owner.tsx`): a group buy's document as
  `POST /tuan/api/my/shops/<slug>/offers` takes it, or `{ "shop": {…}, "offer": {…} }` for a shop
  and a group buy in it, which adds one button that does both. The file only fills the forms in;
  nothing is sent until a button is pressed, and the server checks it all the same. A real
  merchant's catalogue made ready this way stays out of this repository (it is public): the goods
  in the tests are made up.

### Mail

A merchant is told of new orders by mail. This Worker has no mail key: the rooms server sends it,
through its named entrypoint `Mail` (`site/worker/mail.ts`, bound here as `MAIL`), to changle.ca
accounts only, and gives this whole tool 60 mails a day (by the UTC day). So they are spent
carefully (`src/server/notify.ts`):

- One mail covers every order the merchant hasn't been told of yet, in both languages: who, the
  first three things, what it comes to, where it goes. No phone number and no address: those stay
  on the order page, behind the merchant's sign-in. Its button opens `/tuan/my/t/<group buy>`.
- A group buy gets at most one mail every half hour. The first order's goes at once; later ones
  wait for the half hour to pass, and a timer (every ten minutes, `wrangler.jsonc`) sends them.
- Opening the group buy's orders counts as being told. Cancelled orders aren't announced.
- It goes to the first two accounts that run the shop, in the order the owner listed them.
- A mail that fails never fails the order. If it may work later, the half hour isn't spent; if the
  door says the day's allowance is used up, it isn't asked again until its day turns.
- Asking for a shop (`src/engine/apply.ts`): one mail to the owner for each asking, and for each
  one sent again after it was sent back (to the owner's accounts seen here in the last half year,
  the two latest); one mail to the merchant for each answer. Both languages, the button opens
  `/tuan/my`, and they come out of the same 60. One that doesn't go out is passed by: the pages say
  the same.

### Limits

| What | How many |
| --- | --- |
| Orders one network may send in a day | 300 |
| Wrong tries at orders from one network in a day (the same one again isn't another) | 30 |
| Wrong tries at one order in a day, from anywhere (then it's locked until tomorrow) | 30 |
| Sessions that turn out to be nobody's, from one network in a day | 60 |
| Mails a day for the whole tool (the rooms server's allowance); for one group buy | 60; one every half hour |
| Applications sent from one network in a day (sending one again counts); new shops asked for in a day, in all | 10; 30 |
| Standing orders one phone number may have in a group buy | 5 |
| Orders in a group buy, cancelled ones included | 500 |
| Different things in an order, and the most of one thing | 60, 99 |
| Goods in a group buy; pickup points; delivery areas | 200; 12; 12 |
| Orders a table may have that nobody has brought yet; the most of one thing in one; what one network's tables may ask for in a day | 5; 20; 1,200 |
| New pictures a day for one shop; for the whole tool (KV's free plan writes 1,000 a day, two a picture) | 150; 300 |
| In a minute, from one network: pages and answers; changes; home narrowed, and searches | 1,200; 240; 120 |

A network is told apart by its address, kept only as a fingerprint, in the `gates` table (one row
a key a day, dropped two days later).

It runs on Cloudflare's free plan. D1 allows 50 queries per request there; a `db.batch` counts as
one, and placing an order takes about seven.

### Time

Vancouver time is UTC-7 all year: B.C. stopped changing its clocks on 8 March 2026.
`src/engine/time.ts` has the offset once (the same rule as 约时间).

A time of day is written as each language does (T186): "20:00" in Chinese, "8 pm" and "2–4:30 pm" in English, on the pages,
in mail and on a phone's notifications. The engine asks which (`clockOf(ms, lang)`, `spanOf`, in `src/engine/slots.ts`); a page
uses `clockText`, `clockSpan` and `minuteText` from `src/client/i18n.ts`, which know the reader's language and never let a line
end between "8" and "pm". A clock's own face keeps its minutes ("8:00 pm"); an exported file has 24 hours in both.

## Run it

Node 22.

```sh
cd tools/tuan
npm ci
npm run typecheck      # the server (Workers runtime) and the pages (DOM): two tsconfigs
npm test               # builds the pages, then: the rules and the Worker (Workers runtime, local D1), the design rules
npm run test:e2e       # phones in browsers (first: npx playwright install chromium; or PW_CHROME=1 for this computer's Chrome)
npm run dev:alone      # http://127.0.0.1:8795/tuan/ with a stand-in rooms server: the accounts in tests/accounts.ts
npm run dev            # the same address, bound to the real rooms server running beside it (below)
npm run build -- --watch   # rebuild the pages as they change (wrangler dev reloads)
```

`npm run dev:alone` is the quick way to see the pages: start it, then make a shop and a group buy
through the API as the tests do (`tests/e2e/help.ts`, `start()`), with
`Authorization: Bearer test-session-owner-0000000`; or sign in as the stand-in's owner in the
browser's console (`localStorage.setItem("changle.session", "test-session-owner-0000000")`) and
use the panel on `/tuan/my`. The browser tests start their own copy on
port 8793 with an empty database (`playwright.config.ts`); on GitHub they run in Chromium and in
WebKit, the engine inside iPhone Safari and WeChat on iOS.

`npm run dev` keeps its own local database in `.wrangler/`. Signing in and mail need the rooms server: run
it locally too, first (in `site/`: `npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip
127.0.0.1 --var DEV_SHOW_CODES:1`, see `site/README.md`), and wrangler connects the two (the
`ROOMS` binding shows `[connected]`); add `--var MASTER_EMAIL:<the email you sign in with>` there
to be the owner locally, and `--var DEV_MAIL_URL:http://127.0.0.1:8791/emails` with
`node scripts/fake_mail.mjs` running there to see the mails. Without the rooms server, everything
a merchant does answers `503 down` and no mail goes out. The tests don't need it: they run a
stand-in that knows a few made-up accounts and keeps the mails it is asked to send
(`tests/rooms/worker.ts`, `tests/accounts.ts`).

## Live

Connected to Cloudflare on 13 November 2026: merging into `main` deploys it. The Worker `tuan`
(Workers Builds): root directory `/tools/tuan`, no build command, deploy command
`npx wrangler deploy`, production branch `main`, build watch paths `tools/tuan/*`, API token
"suibian build token", preview builds off (as for the other Workers: a PR gets no extra check).

- The first deploy made the D1 database `changle-tuan` by itself (it's in `wrangler.jsonc` without
  an id) and bound the rooms server (`ROOMS` → `changle-rooms`); the Worker made its tables on its
  first request. No secrets.
- Since the same day it also binds the rooms server's mail door (`MAIL` → `changle-rooms`, entrypoint
  `Mail`) and has one timer (every ten minutes).
- Since 2026-11-19 it keeps pictures of the goods in a KV namespace (`PHOTOS`), which the first
  deploy with it made by itself, as it made the database (no id in `wrangler.jsonc`).
- A table changes only through a new numbered file in `migrations/`, added to the list in
  `src/server/schema.ts`: a file that has been applied on the live database is never edited again.
- The pages need no setting on Cloudflare: `wrangler deploy` builds them first (`build.command` in
  `wrangler.jsonc`), and they are published with the Worker as its static assets.
- The site knows `/tuan` is another Worker's (one line each): `site/src/router.ts` (`elsewhere`),
  `site/scripts/sw.template.js` (the offline cache leaves it alone), `site/public/robots.txt`
  (`Disallow: /tuan/api/`) and `site/vite.config.ts` (the local proxy). Since 2026-11-14 also its
  card, `site/src/tools/Tuan.tsx` (one line in `site/src/tools/ToolsTab.tsx`, after 随便), and home
  in the sitemap (`site/scripts/postbuild.ts`).

## 满减 and codes

A group buy (or a shop's own goods) may have up to ten deals (Steve, 2026-12-01; `src/engine/deals.ts`),
set in its editor:

* **满减**: from so much goods, so much off (less than the goods it needs). Several steps; an order
  gets the biggest it reaches. The group buy's page shows them as tags, the cart says what it gets
  and what a little more would ("再买 $6.00 减 $3.00"), and the cart's total is after it.
* **Codes**: 3 to 20 letters, digits or dashes, kept in capitals (typed in any case or width): so
  much off or a share off (1 to 90 percent), from so much goods or any, for so many orders or any
  (a cancelled order gives its use back), once a phone number or not. They stay with the merchant:
  the page only says it has some (`codes`), so checkout has a place to type one, checked by
  `POST /tuan/api/offers/<group buy>/code` (wrong ones are counted: thirty a day from one network,
  there and as orders) and again as the order goes in; a code's last use can't go to two orders at
  once (the insert itself keeps to it).
* **Coupons** (领券, Steve's "继续", 2026-12-02): a code the merchant ticks 公开领券 is shown as a
  ticket on the group buy's page, the shop's page (its own goods) and a good's page (`coupons`: the
  code, what it takes off, from how much, and whether its uses are gone). A tap keeps it on the
  phone (`localStorage` `tuan.coupons`, by group buy); checkout puts the best kept one the cart
  reaches in the code's place by itself, until the buyer types or takes away a code, and an order
  that used it takes it off the phone. It's still a code: checked and counted as above.
* **凑单** (Steve's "继续", 2026-12-04): the cart says what it's a little short of (`fillGoal`): the
  next 满减 up, or a coupon claimed on the phone the goods don't reach yet that would take off more
  than the best one they reach ("再买 $16.50 就能用减 $5.00 的券"), whichever needs less. Under it, a
  row of goods not in the cart yet that can be had (`fillOrder`): the ones one tap of fills it
  first, the nearest above it first, then the biggest short of it, eight at most; each picture has
  its + on it. Reached, the row says what goes with the cart (再加点什么, T242).
* **我的券** (Steve's "都要", 2026-12-03): 我的 lists the coupons kept on the phone, as they stand
  (`POST /tuan/api/coupons/look`, the last 40 group buys with any, ten codes each): each a ticket
  with what it takes off, from how much, whose it is (the shop, and a group buy's title and the time
  left to order), and 去使用 to its group buy's page or the shop's; the ones to use first, the
  soonest to close first. One that can't be used any more says why (已抢光, or 已结束 once its group
  buy takes no orders), faded, and 清掉 lets those go, with the ones whose group buy or code is gone.

Both are reckoned on the goods as ordered (not delivery; an estimate for what's weighed), add up,
and never come to more than the goods. An order keeps what it got (`orders.off`, `orders.deals`,
`orders.deal_code`), so changing the deals doesn't change orders placed; a buyer changing an order
has it reckoned again, its code with it. What's to collect is after it everywhere: the order's page,
the merchant's order and sums, the new-order mail, the spreadsheet (a column 优惠 before 应收), the
merchant's home and pulse.


## 限时特价

A good may have a sale price for a while (Steve's "继续", 2026-12-02; `src/engine/sale.ts`), set in
its sheet in the editor: the price (under the good's price), when it starts and when it's over, a
month at most (filled in as now and a day on once a price is typed; a sale that's over opens empty,
so keeping the good drops it). Kept as `items.sale_price`, `sale_from`, `sale_until`.

* **Buyers** see it wherever the good is: the server sends the price as it is at that moment
  (`pricedAt`): on sale, the sale's price, with the good's price as the price struck through (and
  what they save), and the sale itself (`sale`) while it's to come or on. A tile and a row say
  "限时 · 还剩 5 小时"; the good's page and its details have a band counting down to the second
  (on the server's clock, `now`), or say when one to come starts and its price. The group buy's
  page and the shop's read their goods again a second after a sale starts or ends.
* **On home** (Steve's "都要", 2026-12-03): a 限时特价 row under the kinds, of what's on sale now at
  the shops shown there and can be had, a group buy's while it takes orders and a shop's own any
  day (`saleGoods` in `src/server/store.ts`): the soonest to end first, four a group buy at most
  (a good's options one tile), 24 sent. A group buy that closes before its sale ends ends the sale
  then, for its buyers, and the row says so. Beside its title, the next to end counts down to the
  second (`SaleClock`); as each ends it leaves the row, and the clock counts the next. A good in
  the row isn't shown again among 好物 below it.
* **An order** is priced at the moment it goes in (`priceAt` in `takeOrder`), the same rule. Each
  line says what the phone showed for one unit (`lines[].price`); a price that has moved since (a
  sale over, the merchant's change) is refused (`409 price`, with what each costs now), and the page
  reads it again and says so, rather than charging what the buyer didn't see. A buyer changing an
  order has it priced again.
* **Elsewhere**: the 接龙 text gives the sale's price while it's on ("限时特价，原价 $38.00，… 截止"),
  the editor's list says "限时 $29.80", and a good's page tells search engines the sale's price,
  good until the sale's end (`priceValidUntil`).

## 多件优惠

A good sold whole may make every so-many-th one cheaper (Steve's "继续", 2026-12-03, as Taobao's
多件优惠; `src/engine/multi.ts`): 第二件半价, 买一送一, 买二送一, 第二件 8 折 and the like, picked
from a list in its sheet in the editor (not for goods by the pound). Kept as `items.multi_n` (which
one, 2 to 10) and `items.multi_pct` (how much off it, 5% to 100%, in fives).

* **Buyers** see it as a red tag on the good's tile, row and page. The cart says under the good how
  many more make it ("再加 1 件 · 第二件半价"), then what it saves ("第二件半价 · 省 $6.75"), and the
  cart's total, the shop page's bar and the cart page are after it.
* **An order** takes it off first, on each good's price at that moment (a sale's, on sale), each
  option on its own; the 满减 and a code then go by what's left (a coupon's and a code's minimum
  too). It's kept among what the order got (`orders.deals`, kind `multi`, with the good's name), so
  checkout, the order's page, the merchant's order card and the export say it, and it stays when
  the merchant changes it. A phone says which it showed (`lines[].multi`): one changed since is
  refused as a moved price is.
* **Elsewhere**: the 接龙 text and the editor's list say it.

## 补货和上新

我的 says what's new for the buyer on this phone (Steve's "继续", 2026-12-03):

* **New at the shops kept** (`POST /tuan/api/shops/news`, `shopNews` in `src/server/store.ts`): for
  each shop kept on this phone that's open, its own goods put up in the last week (a row of tiles,
  eight at most) and its group buys opened in the last week that still take orders, newest first;
  a card a shop with news, at the top of 我的, its head the way to the shop. When a good was put up
  is `items.created_at` (`0021_news.sql`; goods from before it have none, and are never new).
* **Back in stock**: a kept good that was out (sold out or closed) the last time 我的 looked and
  can be had now says "到货了" in green on its tile for three days (`markLooked` in
  `src/client/api-me.ts`, kept on the phone with the good).

## 最近看过

A good somebody looked at yesterday and can't find again (T177, 2026-12-25): 我的 has the last thirty goods whose own
pages this phone opened, for a month, the latest first (`seenGoods`, `seeGood` in `src/client/api.ts`), in a row that
scrolls sideways.

* They're kept on the phone alone (`tuan.seen`), no account and nothing on the server; the privacy page says so. 清除
  clears them, and 撤销 puts them back for five seconds.
* A good with options is there once, by the one looked at last, and opens at that one.
* Each stands as it is now: 我的 asks once for the goods kept and the ones seen (`POST /tuan/api/goods/look`, 60 at most;
  nothing is written down). Sold out says so; less than when it was last looked at says 比上次看便宜; one that's gone
  isn't there, nor one that's kept, which stands on the same page already. An example shop's says 示例, there and among the goods kept (`LookedGood.shop.demo`, which is also how the
  timer knows whose goods have no news).
* A word at the foot of 我的 and of the carts stands over the tabs, not on them (`.page-tabs .toast-wrap`).

## 照上次的来一份

Somebody who has ordered at a shop finds that order over its goods, one tap from the cart (T187, 2026-12-26;
`ui/LastTime.tsx`, `src/engine/again.ts`): on the shop's page, and in its next group buy, where last week's goods are known
by their names. It says what was in it, what that comes to now (with 多件优惠 and 满减, as the bar under the page and
checkout say it) and what of it can't be had.

* It's there once the last order is over with: handed over, or three days old where nobody marked it (`OVER_AFTER`). Not in
  the very group buy that order was in, nor while there's something in the cart as the page is opened, nor for a gift, a
  shop on its days off or a page that's only looked at.
* No more of a good than there is, in whole steps of it. A good that's gone, sold out, or sold by another unit now is named
  under the strip. Where the shop has more goods than its page has at first and one wasn't found among them, nothing is
  said to be gone, and the tap goes by way of 再来一单, which has the whole list.
* The phone keeps what was in the latest order at each of twenty shops (`tuan.last`, written as the order's page is read;
  the privacy page says so), so the strip is there from the first drawing and nothing moves. An order from before this is
  asked for once, for the next time. The server knows nothing of it.
* The bar under a shop's page takes the 满减 off its sum as well (`priceCart`, as the cart and checkout do). Until T187 it
  said 已减 $5 under a sum that hadn't. A group buy's bar says 再买 $12 减 $5 too now, as a shop's has.

## 为你推荐

The first row on home, over the kinds and the days, for everybody (T113; Steve, 2026-12-22: 「把为你推荐放在最上面，因为
以后这个是用来给vip做推广的」; it stood after 限时特价 from 2026-12-04, and only for a phone that remembered something).
One row with everything in it, a good once, each tile saying what it is (`homeRow` in `src/engine/foryou.ts`):

* **At its front, what sold best and what merchants put there** (热门 15, below), marked with a medal or 推广.
* **Then what this phone may like**, from what it remembers (its orders, each with its last four as 我的 asks
  them, a wrong one counted as a wrong try; the shops and goods it kept): the goods taking orders now at those shops
  that can be had (`POST /tuan/api/foryou`, `forYouGoods` in `src/server/store.ts`, the rules in
  `src/engine/foryou.ts`). Each says why beside its shop: 你买过 (bought before at that shop, by its name), 你收藏过,
  特价, 新品 (put up in the last two weeks), 收藏的店 or 买过的店, in that order; among equals one with a picture first,
  then the one most of which went. Four a shop at most, a name once a shop. A phone that remembers nothing asks
  nothing; the server keeps nothing of what it's told. While the answer is on its way its place is kept, after the front.
* **Then goods of the shops shown**: one of each shop's in turn, the real shops before 示例店 (their tiles say 示例),
  only ones with a picture that can be had; twelve tiles in all, or six after a front that's long
  (`FOR_YOU_AFTER`). What's in 限时特价 is there only, but for the front's.
* **Last, 放你的商品**: the way there for a merchant, to 开店's page.
* What's picked under it, a kind or a day, leaves it as it is, so nothing moves under a finger. Searching, it steps
  aside. `homeFirst` in the Worker asks early for its first picture, where the server can know which it is.

## 首页只有商品，店在商家

Steve, 2026-12-24 (T129): 「商家也许在下面开第四个分类。这样首页就只有各种商品」. Along the bottom: 首页 · 商家 · 购物车 · 我的
(in English Browse · Shops · Cart · Me, as "Home" at the top is changle.ca's own).

* **全部商品** (`ui/AllGoods.tsx`), home's last part and most of it: every good that can be had now at the shops shown, their
  own and their group buys', two across on a phone. One of each shop's in turn, in the shops' order (`inTurn`: 勋章多的店
  first, then the newest; one that's away today after the rest), so no shop fills the page; of a shop's, the most sold
  first, then as its merchant put them. Those without a picture come after all those with one, and 示例店's after all the real ones'. A good that's in the
  shop's own list and in a group buy of its too is there once, as its own; its options are one tile (`goodsInTurn` in
  `src/server/store.ts`).
* **A page of it** is 24 tiles. The first comes with home; the next (`GET /tuan/api/goods?from=24`, with home's `kind`,
  `day`, `area` and `method`) is asked for as the last one's end comes near, before anybody waits for it. What came is
  kept while the app is open, ten minutes, so back from a good finds the list as long as it was, at the same place. No
  network: a button to try again. At the end, the way to 商家.
* **A + on each tile** (T130, `ui/Quick.tsx`; in 为你推荐, 限时特价 and a search's goods too): into the cart from where it
  stands. Its picture flies to 购物车 along the bottom (`flyToCart` in `ui/fly.ts`; in the header on a computer), and − 1 +
  stands where the + was. It's the same cart as on its shop's or its group buy's page, one each, so 购物车 has a card a shop.
  A sold-out one has none. 购物车 along the bottom counts the different goods in all of them, and follows as they change,
  here or in another tab (`hearCarts` in `src/client/api.ts`).
* **在原地选** (T133, `ui/ChooseSheet.tsx`, on a shop's page too): the + of one with options, or by the pound, asks in a
  sheet over the list: which one (what each costs, where they differ; a sold-out one struck through), how much, and what it
  comes to after its 多件优惠. Added, the sheet sinks away, it flies to the cart, and the list is where it was; asked again,
  the one in the cart is on show, to change or take out. The sheet is a script of its own, fetched while the phone is idle
  where a tile will want it (`ui/choose.tsx`); where it can't be, the good's own page asks. The only option a good has is
  said in its name on the tile, and goes in at once (`tilesOf` in `ui/Good.tsx`).
* **The kinds** are those with a good to be had (`all.kinds`). Once their pictures are scrolled out of sight they stand under
  the search by name; one picked there starts the list under them.
* **Searching on home** finds goods, group buys, and shops as small cards, which come first where a shop is called that. A
  good in its shop's own list and in a group buy of its is found once, as the shop's own; the group buy's too where it
  costs less, comes in another size, or the shop's own is gone (`onceAShop` in `src/engine/foryou.ts`). Nothing found: a
  button back to everything.
* **商家** (`ui/Shops.tsx`) finds a shop by its name, its words, or what it sells, and by what it offers (`?has=`: `free`,
  `book`, `make`, `group`, `door`, `health`; only what some shop has is there to pick). Both pages draw from one answer, so
  going from one to the other asks nothing.
* `tests/goods.test.ts`, `tests/e2e/shops.spec.ts` and `tests/e2e/quick.spec.ts` go through them.

## 进行中的在购物车里

What this phone ordered, booked or asked to have made, and isn't over, is on the cart's page, over what isn't ordered yet
(T113; Steve, 2026-12-22: 「进行中的订单搬到购物车里面」; on home before). `src/client/going.ts` says what counts, as the
phone last saw each; the page asks where they stand. Over a cart with something in it two orders show, the rest at a tap.
The cart's tab says how many goods are in the carts; with none, a green dot says something's under way. A number in
a line (排队等位) is on home too, over everything: it's minutes from its turn. 我的 still has them all, and the ones before.

## 一家接一家

Goods of several shops in the cart make an order each, each paid to its shop (T131; since home's tiles have a +, that's the
usual cart). `ui/NextCart.tsx`, on the page of an order just placed (`?new=1`):

* **The next one**: a bar at its foot says how many orders are still to place, whose the next one is and what it comes to,
  with 接着下单 straight to its checkout, where the name and number typed for the first are there already. A cart that
  can't be ordered from any more isn't offered.
* **The ones before it**, under how to pay it: those placed from this phone within the hour, each with what it comes to, a
  tap from its page and how to pay that one (这次一共 3 单).
* 购物车 says over two carts or more that they're ordered and paid for separately. `tests/e2e/next.spec.ts`.

## 送礼物

An order can be for somebody else (T158, 2026-12-25). At checkout a button on the ticket's head says so (送给别人; what's
asked of one is `ui/GiftPart.tsx`, a script of its own, fetched as it's ticked): who it's for, the card, the wrapping paper. Then
either

* **让 TA 自己选**: its giver gets a link to send (`/tuan/g/<gift>`, `ui/Present.tsx`). Whoever it's for finds it wrapped,
  taps, and sees the card and what's in it, never a price. They say when and how they'd like it (brought too, where its giver
  said they'd pay for that) and how the shop reaches them. Only then is there an order: in its giver's name, theirs to pay,
  priced as it stands then (`takePresent` in `src/server/worker.ts`, by the same `putIn` as every order). A code that was used
  up meanwhile is let go rather than keep them from having it.
* **我来定**: an order like any other, with who it's for, their number if that's given, and the card.

The rules are `src/engine/present.ts`. Gifts by a link are kept in `presents` (`migrations/0099_presents.sql`,
`src/server/presents.ts`), who an order is for in `orders.present`. One waits for so long, or until its group buy closes, and is
gone altogether some time after. If two take it at once, the first has it. Nothing is held for it: what has sold out meanwhile
is said on both sides, and it's still there once there's more. How much one number may buy (每人限购) is looked at as it's
wrapped, with what it gave that's still waiting counted, so nobody unwraps what they can't have; and one that's been taken isn't
one more of its giver's own orders.

Who sees what: anybody with the link, who it's from, the card and what's in it. The number, address and note of whoever takes it
are for the shop alone; its giver's order says "To the address they gave the shop". Its giver is known by a key only their phone
has (`x-key`), whoever took it by their number's last four digits, as on an order. The card takes no links, isn't translated and
never goes to an AI. While nobody has it, its giver can see it as they'll see it, take it back, and ask to be told once it's taken.

The shop reads whose it is, how to reach them and what goes on the card: on its list and the order's card, the packing list, the
label (their name, and 礼物 where what's owed would be) and the driver's stop, which never asks for money at the door. Its giver's
name still finds the order, and so does theirs. At an example shop one can be tried like an order: nobody is told.

## 一起点

One order that several people fill, each on their own phone (T169, 2026-12-25): one delivery fee, one trip to pick it up, and
what each of them owes worked out. Somebody starts it from their cart (叫朋友一起点) or from the sheet that sends a group buy or a
shop on, says what friends call them, and sends its link or its picture (`/tuan/p/<token>`, `ui/Party.tsx`). Whoever opens it
picks from the same goods (`…/pick`: the page of goods as it always is, its button 放进去 where 去结算 would be) and is asked for
a name, nothing else. Their part can be changed, or taken out, until it's ordered. Everybody's page shows who put in what as it
happens, round a table: a plate each, with what they had on it. Whoever started it can take somebody's part out, call it off, or
check everybody out (`…/pay`: the usual checkout, with everybody's goods in it). It's open a few days, or until its group buy
closes.

The rules are `src/engine/party.ts`. `sharesOf` says what each one's share comes to, to the cent: their own goods; delivery split
evenly; a 多件优惠 by whose goods it was for; other discounts, the tip and money given back by what their goods came to; tax by
whose goods are taxed. What rounding leaves over is its host's, so the shares always come to what the order does, and they move
along as the shop weighs a good, changes the order or gives something back (`tests/party.test.ts` tries thousands of made-up
orders). The host's page has the bill to send to the chat and a tick for each one who has paid them back; everybody else's says
what they owe and whether it has been had.

They're kept in `parties` (`migrations/0101_parties.sql`, `src/server/parties.ts`): everybody's part, with a number that goes up
at each change. A part goes in only if nothing has changed since it was read (or it's put in again on top of what has), and the
order only if it's of what the host saw: something put in meanwhile is shown first, the way a changed price is. One order of it
goes in, however often the button is pressed. It's one order for the shop's rules too: 每人限购 holds for all of them together,
and so do the least for a delivery and free delivery. What can't go in (sold out, over the limit) is said as it's put in, and
the cart put right.

Who sees what: anybody with the link, the names and what each picked and owes. The name, number and address the order is placed
with are for the shop alone; the others see the area or the pickup point. A phone is known by a key only it has (`x-key`). The
names aren't translated and never go to an AI, and go some time after (`隐私` says when).

The shop has one order (`orders.party`), and reads whose is whose to pack it by person: on its list and the order's card (分开装),
on the labels (one for each person, with whose order it's in), in the packing list and the export's notes. At an example shop
two made-up friends have picked something already, and the page says that they're made up.

## 预约时间

A group buy, or a shop's own goods, may let buyers book the time they pick up or get their order,
as a delivery app schedules one (Steve's "继续", 2026-12-04). The merchant turns it on in the
editor's 预约时间 panel: the days of the week, from when until when (to the quarter hour; until
00:00 is midnight), each time's length (15 minutes to 2 hours), how many orders a time takes (or no
limit), how much notice (none to two days) and how far ahead (today only to 14 days); under them,
how many times a day and the soonest a buyer could book (`SlotPlan` in `src/engine/slots.ts`, kept
in `offers.slots`). At checkout the buyer picks a day, then a time (`OrderInput.slot`, its start);
a full one can't be picked, and one is needed unless it's mailed. The order keeps its time
(`orders.slot_at`, `slot_end`); a time's limit holds in the same batch that writes the order, so two
buyers can't both take its last place (`insertOrder`, `replaceOrder`), and the one too late is told
`slotfull`. Changing an order keeps its time, even one too soon to book now; cancelling frees it;
taking the plan away leaves orders' times as they were. The time is on the buyer's order page and
on 我的 while it's under way, on the merchant's order card, in the new-order push and mail, and in
the spreadsheet's 预约时间 column.

预约提醒 (the next "继续", 2026-12-04): each run of the timer (every ten minutes, night or day), an
order whose time starts within the hour tells the phones that asked to hear of it, once
("快到你约的取货时间了 · 温哥华西区 · 11:00–11:30"; `remindSlots` in `src/server/push.ts`,
`orders.slot_told`). Not one booked less than an hour and a half before its time (its buyer knows),
nor one cancelled or handed over. Once the goods are in, the order page and its push say the time
booked rather than the point's hours. The merchant's list of orders goes by booked time when there
are some (each time heads its orders, those with none last; or 按下单顺序), with the next time that
has orders to hand over above it, a tap away (`slotGroups`, `nextSlot`).

只选哪天 (T157, 2026-12-25): a kitchen that's home all afternoon doesn't mind when somebody comes. 每段多长 has 只选哪天:
the plan then has one time a day, from its first hour to its last (`oneADay`: its length is the whole stretch), 每段最多 is
每天最多, and buyers pick the day and nothing else ("选哪天取 · 14:00–18:00 之间来都行"). A full day says 已满 on its own
button. Today can still be booked after its first hour, while there's as long left as the shop's notice; once it's picked, it's
said from when (`Slot.from`, on the quarter hour). The order, the ticket, the calendar file and the pushes keep the whole stretch.

## 在线预约

A shop may let people book a table, a room, a court or someone's time (T80; Steve, 2026-12-21: a
friend's billiards hall, 人来了没位置). It says what can be booked (kinds: 中式八球 six at $18 an hour,
斯诺克 two), when it's open each day of the week (past midnight too: 11:00 to 02:00 is one evening; at a
place open round the clock, 00:00 to 24:00, a booking runs over midnight into the next day, each side at its own
day's price: `lastEnd`, T102), how long a booking may be and by which rules (`BookingPlan` in `src/engine/booking.ts`, kept as JSON
in `shops.booking`; the bookings in their own table, `migrations/0070_bookings.sql`,
`src/server/bookings.ts`). Each booking holds one of its kind, so a time is full only once every one
is taken; the table it's put at is the one that fits best, and the shop may move it. Where every kind
is done at the same chairs (美甲: whoever is free does any of them), the plan says how many chairs
there are (`shared`) and the kinds are full together. A hall whose tables have numbers of
their own painted on them, or a KTV with a room 301, types them once (`labels`, T88: "7-12", "A1 A2 A5";
`readLabels`, `labelOf`), and the board, its words and the wall say those. Two that stand never hold one place at one
time: that's checked in the same statement that writes it. The site takes no money: it says about
what it comes to, and people pay there.

* **On the shop's page** (`ui/BookCard.tsx`), first of all it offers: how many are free this minute
  (a mark a table), the next times free, and the way to book. Home marks the shop 可预约.
* **Booking** (`/tuan/s/<shop>/book`, `ui/Book.tsx`): which kind, the day, how long, every time it
  could start with how many are left, then a name and a number. Theirs at once, or once the shop
  says so where it asks to (`ask`). At most three to come for one number at a shop.
* **A booking's own page** (`/tuan/b/<code>`): a ticket with the day on its stub, the way there, a
  file for the phone's calendar, a word to the phone an hour before, and its time to change or call
  off until it starts. It opens with the last four digits, as an order does; 我的 and home show those
  still to come.
* **The board** (`/tuan/my/s/<shop>/bookings`, `ui/Board.tsx`; the right `handle`): every table as a
  tile. A free one tapped is opened for whoever walked in, with no set end or for one, two or three
  hours; one in use shows its time running and what that comes to, and is closed with the bill
  (结台). Someone due, late, or waiting for the shop's yes is over the tables with one button. 时间表
  is the day across all tables, 名单 the day's list; 记一笔预约 is for someone who called. Nearly
  everything can be taken back. The customer's code scanned opens their booking (`?see=<code>`). It
  reads again every fifteen seconds, and rings for a new booking.
* **Who's been before** (T92, `Past` in `src/engine/booking.ts`, `pastOf` in `src/server/bookings.ts`): beside whoever
  is still to come the board says 第一次来, 来过 6 次 or 放过 1 次鸽子, by the number they book with (a year back for
  coming, half a year for not). A shop picks whose booking waits for its word: nobody's, everyone's, or theirs who
  booked and didn't come (`wary`); theirs says 等店里确认 like any other that waits, and not why.
* **What it costs** (`piecesOf`, `bookingPrice` and `billOf` in `src/engine/booking.ts`; T89, T90): so much an
  hour, or one price where a kind takes a set time. It may be another price at some times (分时段价格, `rates`:
  平日白天 till six, 周末, any other; the upper one counts where two overlap): a stay over two of them is
  charged each for its own, by the evening it began. Time goes by the minute, or by the shop's rule
  (`billStep`, `billLeast`: 不满半小时按半小时, an hour the least). Whoever books sees what the hours of the day
  picked cost, and under each time what it comes to from then, the least lit; the bill says how it was worked out,
  a line a price, and what else they had (桌码). Where something else was taken (a discount) 改一下 writes that in
  its place.
  Each booking keeps the prices it was made with, and once closed what it came to
  (`migrations/0074_billed.sql`): a price raised tomorrow changes neither.
* **Its settings** (`/tuan/my/s/<shop>/booking`, `ui/BookSetup.tsx`; the right `page`): the first time
  it asks only what kind of place it is, the likely ones first, and fills in what's usual there (`presetPlan`). It also
  draws a sign for the door, a large code to scan (`drawSign` in `ui/poster.ts`). The first save opens it for bookings,
  so a sheet says what to do next (`Opened`, T106): the sign, the page as customers see it, the board; at a shop still
  waiting for the site's owner, that it's ready.
* **With nobody left to come today** the board has the next day somebody booked a tap away, and 今天 names whoever comes
  next, whatever the day (`later` in `boardsToday`, T106): a salon's next booking is often tomorrow's.
* **有位告诉我** (T128; `src/engine/seats.ts`, `src/server/seats.ts`, the table `seat_waits`; `ui/SeatWait.tsx`): a time
  that's full can be tapped. Right under its row: the nearest free ones, that time for a shorter stay or for another
  kind, and a bell. A day with nothing left has the bell too, for any time of it. A row a phone, with where it can be
  told if it said yes, and nobody's name. When a place frees up (somebody called off, moved or left early, or the shop
  put in another table: `seatsFreed`, at once; and the timer's every run), the phones that wait for it are told in the order
  they asked, as many as there are places; if it's still free ten minutes later, the next in line hears too. Nothing is
  held for anybody. Taken again, they all wait again. Not from eleven at night to eight, unless it's for the next three
  hours. The notification opens the page with that time picked, or, where somebody was faster, with the card open.
  我的 has 在等空位, each with how it stands (`POST /tuan/api/seats`), for phones that can't be told too. Whoever books
  there that day waits no more. The board says how many wait for that day's times (`SeatsWaiting`). A row goes once its
  time is past.
* **An example shop's board** is played with: its bookings are made up from the date, the same for
  everyone (`sampleBookings`, nothing kept), and what's done on the board stays on that phone.
  Bookings visitors make at an example shop go after seven days, as their orders do.

## 排队等位

For whoever is at the door while every table is taken (T85): 在线预约's other half, for shops that turn
it on in its settings (`BookingPlan.line`, 满了可以取号排队; on from the start for a pool hall, KTV, board
games, a restaurant and courts). They take a number on their own phone and may wait anywhere; the desk
calls them in (`src/engine/line.ts`; `migrations/0073_line.sql`; `src/server/line.ts`).

* **A number** is the shop's next one that evening (1, 2, 3…), given in the statement that writes it,
  for one kind of table: each kind has its own line, first come first called; where every kind is done
  at the same chairs there's one line. One waiting for a phone number at a time; none in the last half
  hour before closing. A line is an evening's (`lineDay`), past midnight with the shop open, and over
  when it shuts.
* **On the shop's page** (`WaitHere` in `ui/BookCard.tsx`; `line` in `BookingNow`), and on the page to
  book on for today: how many wait for what, about how long, and the way to a number. With one free
  and nobody waiting there's no number to take: it says to go in.
* **About how long** (`aboutWait`): from when each table comes free, booked ones kept for whoever booked
  them, and everyone before them staying two hours. Not said past four hours, nor where the shop
  doesn't put its walk-ins on the board (`live` off).
* **Nobody books past the line** (`lineHolds`): the next tables to come free are the line's, so the
  times to book on the site start after them. The desk isn't held to that.
* **Waiting** (`/tuan/q/<code>`, `ui/Line.tsx`): the number, large; a figure for everyone before it,
  who step up as one goes in; what's left of the wait. Read again every twelve seconds. Called, the
  ticket lights up with a sound and a buzz (`ringTurn` in `ui/sound.ts`) and how long the place is
  kept. On the tool's other pages `ui/LineWatch.tsx` looks every fifteen seconds and says it over
  them; 我的 and home show the number too. A phone that takes pushes is told that it's next, and that
  it's its turn; an iPhone's Safari and WeChat can't be, and the page says so.
* **The desk** (`ui/BoardLine.tsx`, on the board's 现在): who waits, for how long, and 叫号, 入座 (which
  table, and its clock starts under their name), 过号 and 排回来. The one whose turn it could be is lit
  (`turnsNow`); a table just closed offers it in its bill, and a free one in its sheet. 帮客人取号 writes
  down someone with no phone in hand. 发短信 opens the phone's own messages with the words written.
  It rings for a new number, and the shop's phones hear of one.
  On a tablet or a computer (900 px and wider) whoever waits stands beside the tables; on a phone, where the
  tables come under the line, only the next three are over them, and the rest a tap away.
* **An example shop** plays along: the kind it has the fewest of is always taken (`fullKind`), two
  people wait for it, and a visitor's number is called after some seventeen seconds. Visitors' numbers
  go after seven days.

## 店里的大屏

What hangs on a hall's wall (T87): a TV, or an old tablet by the door, showing which tables are free, the number
the desk calls, who waits, and the code to scan (`ui/Screen.tsx`; the rules, `src/engine/screen.ts`; its words,
`i18n-screen.ts`). It comes with the merchant's pages, so no buyer downloads any of it, and nobody signs in for it.

* **Its address** is `/tuan/s/<shop>/screen`, short enough to type on a TV, which leads to
  `/tuan/my/s/<shop>/screen`. The shop's booking settings lead there too, and say what it's for the first time
  (`?intro`). `GET /tuan/api/shops/<slug>/screen` answers anyone: the page people book on, with the numbers called
  and those that wait. Numbers only: no name, phone or ticket's code is in it.
* **A call** (叫号 on the board) comes up as large as it goes, with a chime (`notes` in `ui/sound.ts`), and is
  read out loud in the screen's language and then in the other, by the voices the device has (`speechSynthesis`).
  A browser lets a page make a sound only once somebody has touched it, so until then the screen asks for a tap.
  Called again, it's said again; seated or passed over, it goes; forgotten there, it goes after twenty minutes.
  What was up before the screen was turned on isn't said.
* **It looks** every eight seconds while people wait or are called, every twenty-five with nobody waiting, and
  once a minute while the shop's shut. It keeps the screen from going to sleep where the browser can.
* **It fills what it's on**: laid out once lying down (1280 × 720) and once standing (720 × 1080), and drawn as many
  times larger as fits (`useFit`, `--k`). The tables take the largest size there's room for, down to a line a kind
  (`useSize`). On a phone it's a page to scroll. Its keys (full screen, the language, the way back) go out of sight
  when nobody touches it. Most of its words are there twice, in the other language smaller.
* **At an example hall** number 10 is called every minute, so whoever looks hears how it goes.

## 台面

The back office of a shop that takes bookings (T86). One that lists no goods (`booksOnly` in `ui/Desk.tsx`: a
hall, a KTV, a salon) used to find one row on its home and a report that asked it to start a group buy; its
tables are its sales (`src/engine/floor.ts`, pure rules over the bookings; `floorToday` and `floorSales` in
`src/server/worker.ts`).

* **On 今天** (`Floor` in `ui/Today.tsx`): how the tables stand this minute, in the board's own words and bar
  (`FloorBar`), what waits for a yes, who waits in line, and the next three to come, each a tap from their
  booking on the board. A shop with goods has it among its orders' tiles.
* **What today and seven days came to** (`Tables`), as a shop with goods has its sales; and the first steps of
  such a shop (`FirstSteps`, below): its bookings are open, a sign for the door (`…/booking?sign=1` opens it), someone
  has booked or taken a number, its page is dressed. It has no 订单 place: its orders are its board, and the
  orders page opened by its address says so.
* **In 销售报表** (`FloorPart` in `ui/Report.tsx`): what the tables came to by day, week or month against the
  stretch before, how many times one was opened and for how long, by kind, and the hours of the day people come
  (the busiest three lit); a spreadsheet of it. Under the goods for a shop that has both.
* **How it's counted** (`rowsOf`, `floorRowsOf`): what each came to when it was closed, by its clock, its prices
  and the shop's rule for time, or as the shop then wrote it; one in use, what it would come to now; nothing for
  someone who didn't come or called off. A day is an evening: till six in the morning it's still the one before.
  What else a table had is in it once it's on the bill (桌码), listed under the sums; tax isn't, and it says so. A
  hall with no prices set gets times and hours.
* **An example hall's** is made up from its days as its board has them (`sampleFloor`), the same whenever it's
  looked at.

## 桌码

A code on every table (T91): whoever plays there scans it, and never has to walk to the desk (`src/engine/table.ts`,
the rules; `src/server/table.ts`; `migrations/0075_tables.sql`; the words, `i18n-table.ts` for the table's page and
`i18n-book.ts` for the shop's side). For any place that takes bookings: rooms, courts, chairs and desks too.

* **A table's page** (`ui/TableTop.tsx`): the table as it is in the room, its number on a ball; the clock, running, and
  what it comes to so far (a tap says how: the time, and what they had); its last quarter of an hour counted down. Under
  it 叫人过来, 想加时, 结账, one tap each, and the shop's list, each thing with a price: sent, it says 马上来, then
  送到了 or 没有了. Nobody signs in, no money is taken, and it knows nobody's name. Whoever booked finds it on their
  ticket once they've come. Closed, it says what it came to for ten minutes more; the next ones start with nothing.
* **Its address** has four characters in it (`mark`) that only the codes say, so nobody orders to table 3 from home by
  counting. They stay the same whatever is changed; 换一套码 makes new ones, and the old codes stop working.
* **The desk** (`ui/BoardWants.tsx`, on the board's 现在): what's wanted, a table at a time, the longest waiting first,
  with a chime and a notification on the phones that have them on. 送到了 puts it on the bill of whoever has the table
  (`bookings.extras`; 撤销 takes it off again); 没有了 is said in the table's own sheet, which can also put something on
  the bill that was asked for out loud. 加时 and 结台 see to what was asked for of the kind; 换台 takes the rest along.
  One table asks for the same thing once until it's seen to, and what nobody saw to goes after six hours.
* **Its settings** (`/tuan/my/s/<shop>/codes`, `ui/TableSetup.tsx`; the right `page`): the list (up to 60 things, each
  marked 没有了 with a tap), and the codes, six to a sheet of Letter paper with lines to cut along (`drawCodes` in
  `ui/poster.ts`): all of them in one PDF made on the phone or the computer (`client/pdf.ts`), or a sheet at a time as
  pictures, which is what WeChat can keep. They carry `?from=qr`.
* **At an example hall** what's asked for comes by itself in five seconds, on that phone only, and its board has two
  tables that want something (`sampleWants`).

## 定制

A shop may make things the way someone wants them (T83; Steve, 2026-12-21: 「私厨蛋糕店会有定制蛋糕做客户想要的样子」):
cakes, bouquets, bracelets, a table for thirty. It isn't an order, whose goods and prices are known: someone says
what they have in mind, the shop names a price, and only a yes to that price makes it a deal
(`src/engine/custom.ts`; `migrations/0072_customs.sql`; `src/server/customs.ts`).

* **What a shop makes** (`CustomPlan`, JSON in `shops.custom`; `/tuan/my/s/<shop>/custom`, `ui/CustomSetup.tsx`, the
  right `page`): up to eight kinds, each with a price it starts from, pictures of pieces it made, and what it asks
  (pick one, pick any, or write it; a choice may add to the price). How many days ahead, how far ahead, which
  weekdays, days off, how many a day, a usual deposit, picked up or delivered. The first time it asks one thing,
  what it makes (what a shop of its kind likely makes first), and fills in what's usually asked about that. The first
  save opens it, so a sheet says what to do next (`ui/Opened.tsx`, T108): its link to send, the page as customers see
  it, the list; at a shop still waiting for the site's owner, that it's ready.
* **Asking** (`/tuan/s/<shop>/custom`, `ui/Custom.tsx`): pictures first, with the shop's own to point at (想要像这个);
  words; the shop's questions; the day, on a calendar that says why a day can't be had (满, 休); who to answer. What
  it comes to at least is over the button. What's typed is kept a day on the phone. The request goes first and its
  pictures after it, one by one. At most five going for one number at a shop, 30 a day from one network.
* **Back and forth** (`moveCustom`): 等报价 → 报价了 → 说定了 → 正在做 → 做好了 → 拿到了; or the shop can't make it, or it's
  called off (by whoever asked, until it's being made). A price holds one, three or seven days and may name another
  day; a yes is to the price that was seen, and only while its day has room, checked in the statement that writes it.
  The shop can say yes for someone who said so on WeChat, mark the deposit and the rest as in, and go back a step.
- **What they had paid stays what they had paid** (T205; `customGot`, `customOwed` and `customBack` in `src/engine/custom.ts`;
  `customs.got` and `back_at`, `migrations/0110_custom_got.sql`). Priced again after its deposit was in, the money that's in counts
  towards the new deposit and the new price, whatever they are, and what's too much is to go back. Called off with money of theirs
  still at the shop, it stands under 有钱要退 till the shop says 退好了, which they're told, or 说好不退; their own page says so too.
* **Messages** (`ui/CustomTalk.tsx`, `custom_notes`): the two of them write on it, with pictures. An unread one is on
  the shop's 今天 and on the asker's 我的. Phones that asked to be told are pushed a price, a yes, that it's ready and
  a first unread message, never the words themselves.
* **Pictures** (`custom_photos`; KV under `custom/<id>`): only the two of them can open them, by the last four digits
  or the shop's sign-in (`servePrivate`), never at the address the shop's own pictures have. Six for what it should
  look like, three a message, 24 a day from each side; gone after 400 days. Nothing anyone asks for or writes is
  translated or sent to an AI; the shop's own questions are translated like its other words.
* **The shop's side** (`/tuan/my/s/<shop>/customs`, `ui/CustomDesk.tsx`, the right `handle`): what wants a price
  first, then what's to be made by the day it's for, each with its next step as its one button, then what waits for
  a yes. A helper who may not see customers sees no name, number or address. The way to it stands on 今天 and over 订单
  (`Waits`), whose place along the bottom counts what waits for the shop's word; a request that comes in, or an
  answer, rings and is said on any of the back office's places, a tap away (T108).
* **An example shop** answers a visitor by itself, a few seconds after each step (`exampleMove`), and shows made-up
  requests to try (`sampleCustoms`, nothing kept). A visitor's own go after seven days; what they wrote and sent is
  never shown in the back office anyone may look into.
* **记一单** (T84, `ui/CustomWrite.tsx`; `POST /tuan/api/my/shops/<slug>/customs`): one agreed on somewhere else,
  WeChat or the phone, written down by the shop: whose it is, what, the day, the price and what's in already, with
  the pictures it was sent. It goes straight among the ones to be made (`readWritten`), on any day from today, and
  its day counts as taken for whoever asks next. With a number, whoever it's for opens it like any other; without
  one, nobody but the shop can.
* The money goes from one to the other, as everywhere here: the site writes down the price and whether the shop has it.
  One said yes to is a sale on that day (`customs.agreed_at`), in the sales report, among its goods and in the week's
  numbers. Once it's collected, whoever asked for it can say how it was.

## 字调大了

Many people here have made the words bigger in WeChat (设置 → 字体大小, or 关怀模式), older ones most of all. On an iPhone WeChat
writes a percentage on the page's body, on Android it does the same to every font from outside: each font grows, and
nothing else does. A line of ours used to take the iPhone's back; since T161 (2026-12-25) both are let be, and the pages
hold: at 140% nothing is cut off, no word lies over another and no page is wider than the phone, in both languages
(`tests/e2e/big-text.spec.ts`, which puts the percentage where WeChat does). So a box that holds words has no height or
width of its own that counts on their size: `min-width`, `min-height` and wrapping, and `white-space: nowrap` only where it may end in "…".

## 旧一点的手机

An iPhone 7 stays at iOS 15.8, and an Android's WeChat at the browser it came with. Nobody there sees an error, only a shop that looks
broken or a page that says it can't connect, and nobody tells us. Since T219 (2026-12-31) the pages are whole from iOS 15 and
Chrome 86 on. Three things stood in the way, and the build takes care of the first two, so write them as you like:

- **A pattern that looks behind itself**, `(?<=…)` or `(?<!…)`, came with iOS 16.4. One of them stops the whole script it's in there: 贴清单,
  贴名单, 收款对账 and the 开店 page's 先试试 never opened. What reads pasted text has over a hundred. `scripts/older.mjs` has each made by
  `src/engine/older.ts`: `new RegExp` where the phone can; where it can't, the text is marked at every place that has the thing behind it, and
  the pattern, made over to step across the marks, asks for a mark ahead. The phone still does all the finding, so it finds the same, three times
  slower. `tests/older.test.mjs` asks both ways about every list the readers' tests have, pattern by pattern, and looks through the built scripts for
  any that was missed. (Two things can't be marked, and fail there: `\1`, and looking ahead from behind.)
- **A colour mixed on the page**, `color-mix()`, came with iOS 16.2 and Chrome 111; a browser without it drops whatever uses one, and two colours
  in three are mixed from ink and paper. `scripts/mix.mjs` works out those that never change (212 of 304); one of a colour known only on the
  page, a shop's own or a kind's, keeps its mix, with the nearest plain colour behind it in `@supports not`.
- **Newer names**: a canvas's `roundRect` (iOS 16: every poster and picture, `rounded` in `ui/brush.ts` draws it by hand there), `AbortSignal.timeout`,
  `.at()` and `Object.hasOwn` (`src/client/since.ts`, first in both apps). The same test has a list of them, and finds one that's used without asking.

Nor did anybody see what an Android phone does that has websites made dark for it: our buttons are dark on light, and it turned
them into light on light. The pages say `color-scheme: only light` (T235), and are left as they are.

What an older iPhone goes without: a page turning into the next, notifications, and reading an Excel, Word or PDF file (it says so, and to copy the
rows instead). `tests/e2e/older.spec.ts` buys, pastes and draws as an iPhone 7 each time; `OLDER_PHONE=1 npm run dev` shows
the pages that way, `OLDER_PHONE=1 npx playwright test` runs everything so (`scripts/older-phone.mjs`).

## 买家页在电脑上

Every buyer's page was a phone's, 560 px down the middle of a white screen. From 900 px (T99, the last section of
`styles.css`; the merchant's own is under 商家后台) a page is `.page-room`, up to 76rem wide:

* **One header** that stays: the name, the app's places (`Places` in `ui/common.tsx`, which are the bar along a phone's
  foot), the other language. Home's search starts beside its words, under the sun, and is in the header once the page
  has gone by (it's sticky; where the browser can, it makes room for the language on the way).
* **Home and 商家** in rows: group buys two or three across, goods four or five (three or fewer: words beside the picture),
  shops two or three. Scrolled down, the search is in the header, and home's kinds are a small bar under it.
* **A shop, a group buy, a good**: what it is and how it's had in sight at the left, what there is to choose down the
  right (`.room-main`, which on a phone is `display: contents`: nothing of its own, so a phone's page is the same to the
  pixel). A good's buttons stand under its words instead of over the page's foot.
* **Checkout, 在线预约, 定制, 排队** (`.page-form`): what's asked at the left, what it comes to at the right with the button
  under it (`useWide` puts it there; narrower, it's along the foot again and nothing typed is lost). **An order**: its
  ticket stays beside the rest. What's this phone's own, a ticket or a table's page is one column in the middle
  (`.page-mid`).
* **A row that slides** gets an arrow under the mouse at each end that has more (`ui/arrows.ts`, fetched only where there's
  a mouse). Pages fade into each other rather than slide; a good's picture still grows out of its tile.

`tests/e2e/room.spec.ts` goes through them at 900, 1280 and 1920 px.

## 商家后台

(A sheet that's a script of its own, like 休息几天's or a pasted list's, is fetched while the phone is idle, once its button
is on the page; a tap that comes first shows on the button that it's on its way: `ui/soon.ts`.)

The merchant's side as an app of its own (T81; from the scan Steve asked for on 2026-12-21: "是否使用简单轻松
易懂"). Until then everything stood on one long page, a shop's panel after another, and an order was found by
first knowing which group buy it came in.

* **Its places** (`ui/Desk.tsx`) stand along the bottom, as a phone app's do: 今天, 订单, 商品, 店铺, and 站长 for
  the site's owner; at a shop that takes bookings its floor too (台面, 房间, 场地; 预约 at a salon; T106), which opens the
  board, with how much waits there. An account sees the ones it has a right for (`placesOf`). They all draw from the merchant's
  home, read once and kept, so going from one to the next draws at once and finds each where it was scrolled to.
* **今天** (`ui/Today.tsx`): three tiles, what waits to be confirmed, to be paid and to be handed over, each a tap
  from the list of them; how its tables stand, for a shop that takes bookings (台面, above); the next booked times to hand over; today's
  and the week's sales; what's on sale; what's running low and who waits for an answer. Nothing waiting: it says
  so. A shop still asking to open, or new, has that first.
* **等你回的** (`ui/Waits.tsx`, T159): under the tiles, everything somebody waits for the shop's word on, in one list, a line each
  and a tap from where it's answered: messages on orders, those who say they've paid, what it's asked to make, orders with a
  problem, questions, reviews; and a group buy that put itself up, to be sent on. They stood in four places on the page, each
  in a look of its own.
* **订单** (`ui/MyOrders.tsx`; the rules, `src/engine/desk.ts`; `GET /tuan/api/my/shops/<slug>/orders`, the last 30
  days, 400 at most): every group buy's orders on one list. 要处理 puts the most pressing first: a buyer waiting at
  the pickup point, a problem, to be confirmed, to be weighed, handed over today, to be paid, later. A card has
  one button, the next thing the order needs (确认, 收到 $26, 交货了; under 待交货, both at once for someone who pays
  as they pick up). Done, it ticks itself off and folds away; a payment or a hand-over is taken back from the
  toast. 全部确认 asks first. Search finds a name, a number's last four, an order's number or a good. A card opens
  its order (`/tuan/my/t/<group buy>?order=<code>`), and going back finds the list where it was. A long list is drawn
  forty at a time, more as its end comes near (`useSome` in `ui/some.ts`, T212; 顾客名单 too), and counted and searched whole:
  three hundred cards drawn again for each letter typed were most of a second on a slow phone.
* **商品** (`ui/MyGoods.tsx`) and **店铺** (`ui/MyShopTab.tsx`) hold what used to follow on the long page.
* **几种卖法** (`SellWays` in `ui/Lists.tsx`, T108): its goods any day, a group buy, 定制 and 预约, a tile each. A new shop
  has all four on 今天, the likely ones for its kind first (`LIKELY`), and so has one still waiting for the site's owner,
  to get ready meanwhile; one that's on says so and is the way to change it. 商品 has the same four while there's nothing
  there; then its goods and group buys and what else is on, and what it hasn't tried in a line under them. A hall or a salon
  starts with its bookings alone.
* **开张三步** (`FirstSteps` in `ui/Today.tsx`): open one of them, have somebody order, ask or book, dress the shop; each
  way has its own thing to send out or put up next: the shop's poster, the link to 定制, the sign for the door.
* **On a computer** (900 px and wider; T84): the places stand down the side and stay there, 今天, 商品 and 店铺 have
  their parts in two columns (`Columns` in `ui/Desk.tsx`), and the orders are two or three in a row. Every page a place
  leads to keeps them at its side too, in the very same spot (T96: `ui/Rail.tsx`, which a phone never fetches, in the
  frame of `ui/Frame.tsx`; `PART_OF` says which place a page is part of): the report, payments and an editor have
  their parts beside each other (`.beside`), customers and a group buy's orders are two in a row, and what waits to be
  saved stays at the page's foot. The board keeps the whole screen: it's the front desk's own.
* **顾客手机上的样子** (T97; 1200 px and wider): beside 装修店铺 stands the shop's own page in a phone, wearing every
  look, word and notice as it's picked or typed, before anything is saved (`ui/Mirror.tsx`, fetched only there). It is
  the real page, `/tuan/s/<shop>?mirror`, the one page our own site may frame; it's told of each change and where on
  it that shows (`SHOWS` in `ui/ShopEdit.tsx`), and goes there. It can be scrolled, not tapped, and isn't counted.
* **An example shop's** (示例店, `src/client/look.ts`) can be tried by anyone: a card is confirmed, paid and handed
  over on that phone alone, and nothing is sent. Read in the other language, its words are translated as they are
  on its page (商家的话, below); a shop's own people see what they wrote. It never goes stale: once a day
  (`src/server/demo.ts`) its weekly group buy closes within the coming week again, what's 即将开团 stays a week off, a
  sale runs on and what's running out is filled up; visitors' orders there go after a week. What it says of itself is in
  the migrations (`0087_examples.sql`), and should agree with what it does: its hours are the times one can book.
* **Its sample orders are this week's** (T145, `src/engine/samples.ts`): from nine in the morning to nine at night, every two
  hours, `freshenSamples` moves them, the newest to this very hour and the oldest to last week, each with when it was paid
  for and handed over, its steps, what was written on it, and its booked time by whole weeks (still to come, or the last
  one gone where it was handed over). The last number of a list is its newest. What's said of it and asked moves by whole
  weeks, so the newest is never older than one (`freshenTalk`, once a day). Before this week its 销售报表 is made up, of the
  samples over again (`soldBefore`: the same for the same day, fewer the further back), and the page says so. Its reviews
  and questions are in `0092_example_days.sql`, in both languages.

**An order's card on its group buy's page is brief** (T137, `OrderCard` in `ui/MyOffer.tsx`), as a card of 订单 is: who and
when, what it comes to and how it stands at its top; where, any note, and the ways to reach its buyer (called or their WeChat
copied at a tap, a delivery's address copied by tapping on it); what's in it; and what's next in one row. 更多 (the three dots)
opens the rest: the number to read, the pickup point's own address, each line's price and how it adds up, a tracking number,
undoing, cancelling, 订单动态. It was twice as tall. In a sheet (取货核销) and on a page of its own (`?order=`) it's whole, as before.

## 商家的话，两种语言

Steve, 2026-12-21: "我选的是英文，但是里面商家填写的信息还是只有中文，你需要翻译" (T82). A merchant writes
everything once, in Chinese or in English. Someone reading the other language is shown it in theirs, on every
page a buyer sees: the shop's name and words, its goods, options and allergens, pickup points and hours, group
buys, bookings, and the latest reviews and questions on it.

* **What's translated** (`src/engine/words.ts`): a text with a Chinese character in it into English, one with an
  English word in it into Chinese; not a size, a code, an email or a street address in English letters. A
  translation must keep every number, email, link and ID of the text (`keepsFacts`), or the merchant's own words
  are shown instead.
* **When** (`src/server/words.ts`): right after a shop saves something, after the answer has gone (`sayAfter` in
  `worker.ts`), and every ten minutes for what's left (`sayDue`). Claude Haiku is asked a few texts at a time,
  names first, so what's written about a dish calls it the same (`translateWords` in `claude.ts`). It counts
  with the site's other questions to Claude (400 a day in all) and has 40 a day a shop of its own. Each text is
  asked about once and kept by shop (`words`); a shop with something still to say is in `words_due`. Without the
  key (`ANTHROPIC_API_KEY`) everything shows as it was written.
* **On the page**: any answer to a buyer carries the translations of the texts in it, by text (`saying`,
  `wordsOn`), whichever language it's read in, so the switch at the top right turns the whole page at once. The
  data itself stays as the merchant wrote it: names are compared, kept in the cart and sent back unchanged, and
  an order says what the merchant will look for on the shelf. `src/client/saying.ts` says every piece of text
  about to be drawn (`options.vnode`), so a page never has to think of it; only words put together into a longer
  string are said by whoever does it (`said`, `listSaid` in `i18n.ts`). `translate={false}` keeps a merchant's
  own words as they are.
* **As it was written**: a line under a merchant's words says they're translated, and shows the original with a
  tap (`Translated` in `ui/common.tsx`). A shop's own name stands under its translated one, and allergens are
  always there in the shop's own words too.
* **The shop's own wording** (`/tuan/my/s/<shop>/words`, from 装修店铺): each text and how it reads, to put
  another way or give back to the translation. Its own wording is never written over, until the text itself changes.
* The searches look in the translations too: home's ("dumplings" finds 手工水饺) and, since T127, a shop's own ("cake"
  in 云朵烘焙).
* **What's said away from the page** (T103) is in its reader's language too: a buyer's notifications (`inTheirs` in
  `src/server/push.ts`: the names are found in the line by `lineIn`, by the language the phone asked to be told in; a
  shop's own people read them as the shop wrote them), a calendar's event (`?lang=`), and the card a link becomes and
  its page's title (`cardWords` in `worker.ts`, by the `accept-language` of whoever asks). Where nobody says what
  they read, as a search engine or a group chat's own server doesn't, a shop's title has both names (云朵烘焙 Cloud
  Bakery), and its data for search engines has the other as `alternateName`.

What's sent to Claude is the shop's public words, and the words of public reviews and questions: no names, numbers,
addresses or orders (the privacy page says so).

## 搜索，怎么写都找得到

One word is written two ways here and one thing has several names: 餃子 and 饺子; 土豆, 薯仔 and 马铃薯 (T127, 2026-12-24;
`src/engine/alike.ts`). Until then a search in traditional characters found nothing by itself, and waited for Claude.

Letters with a mark are found by the letters they are, and the other way round (T228, 2027-01-01): creme and Crème, banh mi and
Bánh mì, pho and Phở; an iPhone's own apostrophe is the plain one. `asCompared` takes the marks off both sides; the database is
told which they are for the letters typed (`MARKED` in `src/engine/alike.ts`, the commonest on a menu here).

* **Both are compared in simplified characters**, what's typed and what it's looked for in, one character for one, so
  what was found can be marked where it is. A character that's a word of its own in both (面 and 麵) counts as one: it
  finds a little more, never less.
* **Other names** (`NAMES`): what the mainland, Hong Kong and Taiwan each call it, one line a thing, food nearly all.
  The longest name in what's typed counts (牛油果 is no butter), and what has the typed name itself comes first. A name
  that's missing is one more line there.
* **In pieces** (`src/engine/pieces.ts`, T230, 2027-01-01): Chinese runs its words together, so what's typed for
  手工猪肉白菜水饺 is 猪肉水饺 or 猪肉饺子, and no name holds that as it stands. Three characters to ten are looked for in pieces of
  two or more, in any order, near each other; the last may be one, what it's made into (牛肉|面). They come after the names
  that hold it whole. Home's asks the database for the goods with all its characters and looks at those in the Worker
  (`piecesOfIt`), only where fewer than eight were found. In English one of them is found by more (cookies, Cookie box: `singles`).
* **On the server** (`findGoods` in `src/server/store.ts`): the database puts the simplified character in place of each
  traditional one that matters to this search (`comparedWith`), 28 at most, as an expression may be a hundred deep. A
  shop's own search (`catalogPage` in `worker.ts`) reads its goods and compares them in the Worker (`seeker`).
* **On the phone** (`src/client/alike.ts`): home's group buys, 商家's shops, and a merchant's orders, customers and words (陈
  finds 陳小姐). The table is 16 KB, so it's a script of its own, fetched once somebody types Chinese in a search.
* The table was made once, from Open Chinese Convert's dictionaries (`STCharacters.txt`, `TSCharacters.txt` of
  opencc-data 1.4.2, Apache License 2.0: `src/engine/alike-licence.txt`, and `licences.txt` on the site).

What a phone can't work out by itself, pinyin or a thing described, is still 聪明搜索's (`seeAlso` in `worker.ts`).

## 集点卡

A shop may give a stamp card (Steve's "继续", 2026-12-04), as a tea shop does: in its settings
(集点卡), how many orders fill a card (2 to 10), what its coupon takes off and, if it says, from how
much; a preview shows the card as buyers will (`src/engine/stamps.ts`, `shops.stamps` and
`stamps_since`, 0029). An order counts once it's in the buyer's hands (handed over, not cancelled),
by its phone number, from the day the card started; each full card is a coupon, used on a next
order at the shop as the code 集点卡 (one an order, beside any 满减), and given back if that order
is cancelled. The card's terms are a tag on the shop's group buys and its page; 我的 shows a card
per shop the phone ordered from (dots filled as orders count, then its coupon and 去使用), and
checkout puts the coupon on by itself when it takes more off than a claimed one. Knowing someone's
number isn't enough to spend their coupon: an order using it must show the code of an earlier order
of that number at the shop, one this phone holds (`OrderInput.stampProof`; 我的 gives it), and the
coupons a number has used are counted as the order goes in, so two at once can't both have its
last. Turning the card off ends its stamps and coupons.

## 已售 and 回头客

A good says how many orders have had it (Steve's "继续", 2026-12-04), as a shop window does: on its
tile (home, 限时特价, 为你推荐, search, a shop's page) and its row on a group buy, once there are
10 (`SOLD_SHOWN`), rounded (87, 300+, 2000+, 1万+; `roundedCount` in `src/engine/hot.ts`); its own
page says it from 3, rounded too. It counts the orders that stand at its shop with a good of its
name (an option of it too) from any of the shop's group buys (`soldCounts` in
`src/server/store.ts`, `ordered` on a good and an item; an item's `sold`, how much of it went, stays
the merchant's). A shop's page says how many of its buyers came back, once it has 10 buyers (phone
numbers with an order that stands): "33% 的顾客回头买过" (`repeatOf`, `repeatShare`, `again`). Both
are kept, not counted each time (单子再多也不慢, below): to the order up to 300 orders, a few hours
old at the most in a shop with thousands.

## 勋章

A shop's badges and a buyer's (T75; `src/engine/badges.ts` has what each level asks, `ui/Badges.tsx`
draws them). Nothing of them is kept: they're read off what the shop has done, so one can't be out
of date or bought. A shop has the ones it can earn (T105): 订单, 陈列 and 图文俱全 for one that sells
goods, 接待 for one that takes bookings (a visit counts once it's over, booked or opened on the spot),
定制 for one that makes to order (once collected). 销售额 adds up all three; 回头客 are the numbers
that had anything there twice. 回得快 is how soon it answers (below), from ten answers on. An example hall's visits
are made up, as its board is.

## 一般多久确认

How soon a shop answers, for whoever is about to order and whoever is waiting (T188, 2026-12-26;
`src/engine/answers.ts`, `ui/pace.ts`), as an ETA is on Uber.

* What counts is the shop's first word on an order or a booking that waits for one: confirmed, called off, marked paid or
  handed over, from its page, a notification or many at once (`noteWaits` in the worker). Not what its buyer calls off,
  nor what the shop wrote down itself. An order its buyer changed waits from the change.
* Only 9 in the morning to 9 at night counts, Vancouver: an order placed at midnight and answered at breakfast was
  answered at once.
* The shop's row keeps the latest, in minutes (`shops.answers`, "12,5,40,"): one short write an answer, and nothing to add
  up when a page is read. It says what two in three of the latest twenty took, in round amounts (10 minutes, half an hour,
  an hour, three, a day), from five answers on. Slower than a day, it says nothing.
* Said at checkout beside 现在不用付钱 (and until when it's still the buyer's to change or call off: `buyerMayChange`), with the shop's contact, and while an order or a booking waits: 「一般半小时内确认，
  大约 15:20 前」, worked out from when it was placed. Past that it says it's taking longer and to ask the shop (an example
  shop never does: nobody's there).
* 回得快 has three levels: within an hour, half an hour, ten minutes. A shop that gets slow loses them. An example shop's
  answers are made up, and stay as they are.

## 单子再多也不慢

D1's free plan reads five million rows a day and writes a hundred thousand, for all of changle.ca
together, and since 2026-09-01 a query past that fails. A page that adds up a shop's orders reads
every one of them each time it's opened, and a hall's board, asking every fifteen seconds, read
every booking the hall ever had. So nothing that's opened or asked again all day reads what came
before (T104, 2026-12-22, `migrations/0077_tallies.sql`):

* **Counts are kept as things change**, by triggers in the database, so no code can forget one: how
  many orders a group buy has and what they come to (`offer_tally`), a shop's stars and reviews
  (`review_tally`), its visits and what it made to order (`came_tally`, `0078_came.sql`). A trigger's own writes count in D1's `meta.changes`: test it with `> 0`, never
  `=== 1`, and count what was deleted with `RETURNING`.
* **What takes the whole past is worked out once and kept** (`shop_facts`, `src/server/past.ts`):
  已售, 回头客, what sells best this month. It's worked out again when something in it has changed,
  and in a shop with more than 300 orders no more often than every two seconds for each of them.
* **没变就不重读**: `shop_revs` counts every change at a shop. A merchant's page that looks again
  sends the count its last answer came with (`x-since`), and while it's the same it's told only that
  (`{ same: true }`): three rows instead of hundreds. The whole of it is read again after two
  minutes anyway, for what goes by the clock. `onlyNew` in `worker.ts`, `lookAgain` in
  `src/client/api.ts`. Something new that such a page shows, kept in a table of its own, needs a
  trigger of its own.
* **按下去读过的就算数** (T136): a link of 商家后台 asks for its page's reading as the finger comes down on it, and the
  page takes that answer, once, within three seconds (`asPressed` in `src/client/api.ts`), as a buyer's page always has
  (`buyerRead`). Where the answer was in before the finger was up, every page of 商家后台 used to be read twice.
* **Indexes of only what matters now**: bookings that stand, orders still to be paid or handed over,
  not yet told of, with a code. SQLite takes such an index only when the query says its condition
  word for word; where it might choose another, the query names it (`INDEXED BY`).
* A group buy's public list has its latest hundred orders, with the count of all of them.

`tests/rows.test.ts` puts five months of orders and bookings behind a store and a hall and fails when
an address reads more than it may; `tests/holds.ts`, in every test that changes a shop's data, checks
that the kept counts are what counting again gives and that no change goes uncounted. The pages opened
now and then (顾客, 销售报表, 收款对账, 发券, the owner's 增长) still read each order a few times.

Once 0077 is in, the code from before it can't come back: it tests `meta.changes` for exactly 1.

## 一样的只算一次

Home is the same for everybody who opens it, and was put together for each of them: about 1,400 rows with
four shops, 41,000 with sixty shops and 1,800 goods. Since 2027-01-01 it's put together once and stands
(`standing`, `migrations/0111_standing.sql`, `src/server/standing.ts`): whoever opens home or 商家 next is
given that, by the clock of the moment, in one trip and a row for each shop. So are the pages of 全部商品
(each from where the one before it ends) and the sitemap.

* It's put together again the moment anything at any shop has changed (`shop_revs` counts that), and every
  two minutes at the most for what goes by the clock alone: a sale that ends, a table that's free again.
  What home shows that isn't a shop's own (推广商品's places, the best sellers) says so itself (`anew`).
* However many ask at that moment, one of them puts it together and the others have the last one.
* It belongs to its release (`env.VERSION`): the next one may put it together another way.

Home by a day, an area or a way, its goods so narrowed, and the search are put together for whoever asks:
120 a minute for one network (`SEEKS` in `wrangler.jsonc`). A picture has one address: what's written after
it makes no other copy at the edge.

## 一趟问完

The database is one place, a way off from wherever the Worker answers: some tens of milliseconds there
and back, each time it's asked. Home asked it fourteen things one after another and a shop's page
seventeen, so half a second went by before a phone heard anything (measured live, 2026-12-24). Since T125
(`src/server/together.ts`) what reads asks for as much as it can at once:

* **What's asked for at the same moment goes in one trip.** A page, a GET and the looks that are sent
  as a POST (`LOOKS` in `worker.ts`) get a database of their own for the request, `together(env.DB)`:
  the `SELECT`s asked before anything else happens are put in one `batch`, a question asked twice is
  asked once, and a statement that writes goes by itself, after which everything is asked anew. The
  functions that read are written as ever; what matters is that they don't wait for each other.
* **So nothing waits that doesn't have to.** `Promise.all` for what belongs to the same step; a
  parameter that's a promise where only the last line needs it (`homeBook`'s `when`); a shop's role,
  plan or shelf looked up by its address along with the shop, not by its id after it (`atShop`,
  `memberBySlug`, `planAt`, `storeAt`).
* **A Worker just started looks at its tables along the way** (`reading` in `schema.ts`), in the first
  trip and not before it. Right after a release with a migration, it's put in and the page read again.

Home, 商家 and a shop take four trips, a group buy and a good three, a merchant's home two.
`tests/together.test.ts` counts them and fails when a page takes more.

## 商家发券

A shop's people can send its buyers a coupon (Steve's "继续", 2026-12-04), from their home
(给顾客发券): who (everyone with an order that stands, those with two or more, those of the last 30
days, each with how many it reaches, the latest 500 at most), what it takes off and from how much,
7, 14 or 30 days (through the end of the last), and a line; the ticket as buyers will see it; at
most 3 sendings a day, each listed with how many were used (`src/engine/gifts.ts`, `gifts`, 0030,
`/tuan/api/my/shops/<slug>/gifts`). Each number reached gets a coupon, 店铺券: on 我的券 for a
phone holding an order of that number at the shop (the soonest to run out first), and put on at
checkout by itself where it takes the most off. One order that stands a coupon, kept by a unique
index (`orders.gift_id`); a cancelled order gives it back; as 集点卡, it needs an earlier order of
that number this phone holds (`OrderInput.proof`). The timer tells, by day, the phones that asked
to hear of that number's orders at the shop ("大米团 送你一张券").

## 拼单

A buyer sends their group buy to friends from their order's page (Steve's "继续", 2026-12-04; 邀朋友一起拼:
as a picture with the link in its code, or the link: "Pictures to send on"). The link is the group
buy's with the order's public name (`?from=<ref>`, `migrations/0032_invites.sql`: never its code,
which with the last four opens the order). Opened, the group buy's page says whose it is, the name
kept short (王*美 邀你一起拼), and how many ordered from it (`GET /tuan/api/offers/<id>/invites/<ref>`);
the phone keeps it for that group buy a week, till an order goes in from it, and a phone's own
orders' links invite no one there. The order placed from it keeps whose it was (`orders.invited_by`;
not for the same phone number, a cancelled order's link, or another group buy's), and the phones
that asked to hear of that order are told at once ("李* 跟你一起拼了"). The order's page shows who
came, as faces with their names kept short; the friend's says whose link it was. The merchant's
order cards say whose link each came from and how many each brought.

An order of a shop's own goods sends the shop's page (`/tuan/s/<shop>?from=<ref>`, T143; `useInvite` in `ui/ShopParts.tsx`
is both pages'), which says at its top who sent them (its place is there from the first, so nothing moves as the name comes);
the words then are of the shop, not of a group buy (李* 从你的链接下单了, 是 王*美 推荐你来的). A shop has one front: the way back from such an order, and the link and
the text its people copy for those goods, go there too, not to the goods' own page (`/tuan/t/<store>`), where old links
still lead.

## 邀请有礼

A shop may thank buyers whose link brings it a new customer (Steve's "继续", 2026-12-04; the shop's
page for its people, 邀请有礼, by 集点卡: what the coupon takes off, from how much, 7, 14 or 30 days,
and the ticket as it's got; `src/engine/invite.ts`, `shops.invite_gift`, `0033_invite_gifts.sql`).
When a friend's order from the link is handed over, and it's the friend's first order at the shop
that stands, the number whose order the link was gets a coupon (店铺券, one for each friend's order,
its sending `invite:<code>`, once by a unique index; not the same number's; at most 10 for one number
at a shop in 30 days). It's on that number's 我的券 like any shop's coupon, its line said in the
phone's language (谢谢你邀请朋友来下单), and the timer tells by day. The group buy's and the shop's pages
have a tag (邀请有礼 · 邀来新朋友送 $5.00 券); an order's 邀朋友一起拼 says what a friend brings and how
many coupons friends brought. The shop's coupon sheet counts them apart from its own sendings
(邀请有礼：送出 3 张，用了 1 张), and they're not among its three sendings a day.

## 顾客名单

A shop's people see its customers (Steve's "继续", 2026-12-04; `/tuan/my/s/<shop>/customers`, from
their home's 顾客名单; `src/client/ui/Customers.tsx`, `GET /tuan/api/my/shops/<slug>/customers`), as
a store's own customer list: each phone number with an order that stands once, the latest first (500
at most): the name of their latest order, their number to call and the WeChat they last gave, how many
orders and what they came to (less what deals took off), their latest, the friends their links
brought (拼单) and the shop's coupons they hold unused; how many customers in all and how many came
back. Found by a name, a number or a WeChat ID, sorted by the latest, the most orders or the most
spent. Some picked (or all shown), 给他们发券 opens the coupon sheet for just them (`who: "picked"`,
the numbers' last ten digits, only the shop's own customers reached).

Since T101 (2026-12-22) whoever booked a time or had something made is a customer too (`HAD_OF` in
`src/server/store.ts`): 来过 5 次 counts the times they came and what each was billed, 定做 2 次 what they
agreed to and its price; someone still on their way says 还没来过, someone who has only asked for a price
问过定制, and who didn't come or was called off isn't there. Only those with an order can be picked: a
coupon is for goods, and goes to a phone that holds an order there.

## 顾客备注和标签

A shop's people keep their own word about a customer (Steve's "继续", 2026-12-04; a tap on one in
顾客名单; `src/engine/customers.ts`, `customer_notes`, `0035_customer_notes.sql`,
`POST /tuan/api/my/shops/<slug>/customers/<number>`): up to five tags (each a line of twelve
characters at most, the same one once; typed, or one of the shop's own or a few ideas: 熟客, VIP,
忌口, 送上楼) and a note of a few lines. Only for a number with an order at the shop; nothing kept
for none. The list shows each one's tags and note, finds them by a note too, and has a row of the
shop's tags (each with how many have it) to see one group, to pick them and send them a coupon. The
group buy's order cards show the tags and note of their number (`MyOfferPage.notes`). Buyers never
see any of it.

Since T101 (2026-12-22) the same note is read and written wherever the person turns up
(`ui/CustomerNote.tsx`: `Known`, the slip it stands on, `NoteForm` and `NameTags`): from a booking's
sheet on the board, whose rows have the tags after the name (`BoardPage.notes`, by the number's last ten
digits), and from something made to order (`ShopCustomPage.about`). Any number that has booked, come or
not, or asked for something can have one. Both are sent only to those with the right to see customers
(`customers`); a helper at the desk without it sees the booking and no note.

## 商品问答

As Taobao's 问大家 (Steve's "继续", 2026-12-04; `src/engine/questions.ts`, `questions` and `answers`,
`0036_questions.sql`). Anyone may ask about a good from its page (问大家 · 我要提问: a line of 100
characters, from the phone's own word for itself; ten a day from one network;
`POST /tuan/api/offers/<id>/goods/<item>/questions`); a question is about the shop's good by its
name, as its group buys come and go. The shop's people that asked to be told are told at once
("有人问：五常大米"). A question shows on the good's page once it has an answer (`GoodTalk.questions`,
the latest 20, three on the page and the rest in a sheet, three answers each, the shop's first); the
phone that asked sees it before, waiting. The shop answers from its home (问答 · 2 个等你回答, its desk:
those waiting first; `GET /tuan/api/my/shops/<slug>/questions`, `POST /tuan/api/my/questions/<id>`),
changes its answer or takes it away, and hides a question or a buyer's answer
(`POST /tuan/api/my/answers/<id>`). A buyer whose order is in their hands answers from its page (买过的人来回答:
up to three questions about its goods it hasn't answered, the least answered first;
`POST /tuan/api/orders/<code>/answers`), once an order, their name kept short (李*).

## 记一单

An order a shop got somewhere else, in a WeChat group, by phone or at the door, written down by its own people (Steve's
"继续", 2026-12-25, T146; `src/engine/write.ts`, `src/server/write.ts`, `ui/WriteOrder.tsx`, `migrations/0093_written.sql`).
Till then only half of what a small shop had to make was here, and its sheets, its labels and its round knew nothing of the
rest. 定制 has had the same since T84.

* **From 订单**, beside its search, or a group buy's 更多工具 (`ui/WriteDoor.tsx`). Two steps on one sheet
  (`GET /tuan/api/my/shops/<slug>/write`: the shop's own goods, and its group buys still open or closed within two weeks):
  what's in it, a tap a good; then whose it is, how they get it, paid or not, gone or not, and what the shop takes off for a
  regular. It's priced on the phone by the rules the server keeps it by (`writeOrder`, which is a buyer's `takeOrder` with the
  list as it stands for the shop itself). A number isn't asked for; what a shop asks of buyers (the least for delivery, the most
  each may have, a day's notice, a list that has closed) doesn't hold it to itself. What's on the shelf does.
* `POST /tuan/api/my/offers/<id>/write` keeps it (the right `handle`; sent twice, once): confirmed, with a
  step in its 订单动态 by whoever wrote it, 已付款 and 已交货 too where they said so. From then on it's packed, labelled, brought
  round, matched to the bank's notices and added up like any other. What the shop took off is a line of its own (店家少收), and
  an order with one is the shop's to change, not the buyer's.
* **With a number**, whoever it's for opens it with its last four digits, as any order; 复制给客人 has the words to send, which
  say no digits, since they may well be pasted in a group. **Without one** nobody but the shop can open it, so nothing that
  needs them to is offered (a message, tracking words); 查取货码 finds it by name.
* **Buyers aren't told of it.** 已售, 回头客, 勋章, 热门 15 and 卖出第一单 leave these orders out (`source = 'shop'`, `own = 1`),
  or a tap would make a shop look busy; the group buy's 接龙名单 has them without their names, since nobody was told theirs would
  be shown. The report has them as 店里记的单.
* **An example shop's** can be tried: it goes on that phone's list, and nothing is sent.

## 贴名单

A 接龙 in a group chat is a page of orders, and typing thirty of them out was an evening's work. 记一单's first line takes the whole
roster, pasted (Steve's "继续", 2026-12-25, T147; `ui/ChainSheet.tsx`, a script of its own with its words, `i18n-chain.ts`).

- **It's read on the phone, by rules** (`src/engine/chain-read.ts`), against the list's own goods, and sent nowhere: a roster is
  people's names and numbers. It knows WeChat's numbered rows, the goods numbered over them, messages copied out of a chat, and a
  spreadsheet's; a good by any part of its name, its other names and traditional characters (`alike.ts`), or the letter or number
  the list above gave it; `大米2`, `2袋大米`, `大米x2 鸡蛋x1`, `各1份`, `全要`, `一磅半`, `半打`, `同上`; and beside them where
  they'll get it, an address, a number, 已付, when they'll come, no onions. A number between two goods is whichever's it stands
  closer to, or is counted by, or as the rest of the row is written (`isLast`).
  Where a name may run into a good (`老孙头小贝 四份`) the row is read both ways, and the reading that leaves no number over is kept.
- **What isn't clear is asked, never guessed at**: 饺子 where there are three kinds, 豆腐 where there's none (it's read as a
  thing too, so its number doesn't go to the good beside it: `others`), 冬瓜排骨汤 where the soup is 玉米排骨汤, kilos of what's
  sold by the pound. The rows to be asked about come first, a tap to answer; the words each person wrote stand under what was read in them;
  any row opens as 记一单 does, to be put right. What the first ones take is off the shelf for the rest.
- **An option by its own name** (T164, 2026-12-25): a pasted list makes kinds and sizes a good's options, and people order those
  alone: `抹茶2`, `3 pork`, `6寸一个`, `2 boxes of 6`, `half dozen` (`kinds`, `kindAt`), or a word at a time on either side of the good
  (`白L 1`, `白色T恤 M`: `parts`, `byParts`). `凉皮2，微辣特辣各一` is two of them. `芋泥、抹茶各一杯` used to be read as one of every
  good on the list, `红烧肉（大份）4份` as two.
- **What isn't on the list is never taken for what is**: 酱牛肉 isn't 牛肉酱 (a name's characters in its own order), nor `olive oil`
  the olive focaccia (`inEnglish`), nor `酸辣粉 微辣` the 凉皮 that comes 微辣. `tests/chain-many.test.ts` makes up two thousand rows,
  written the many ways people write them and half of them with a stranger in, and lets none be read as anything they don't say:
  each is right, or asked about. Run it before and after a rule is changed; when it's to be widened, its lists and `WAYS` are the place.
- **Whatever number they wrote** (T216, 2026-12-31). People number themselves: two of them are 3, somebody skips to 9, somebody
  writes none. Such a line used to be taken for more of what the one before wants, so her order went to him. Now a line with a
  name and what that name wants is a row of its own (`isSomebodys`), after any number (`2.`, `2。`, `#2`, `No.2`, `1️⃣1️⃣`) or none; a
  line under somebody that only goes on (`还要 鸡蛋1`, an address, `不要葱`) stays theirs, and `3.2楼张太` is 张太 on the second floor.
  When someone said it, in a chat, is a day or an hour behind a name (`WHO_WHEN`), and no phone number. `共$56` is what an order comes
  to, not a price in the list (`ALL_TOLD`). 大米五袋 is five where the good is 五常大米; 三杯鸡 is no three of anything.
- **What came into nobody's row is said** (`readRoster`'s `left`): a line that says how many of something and couldn't be given to
  anyone stands at the top of the sheet, under 没读进去的 n 行, as it was written. The goods' own list isn't counted in it.
  `tests/chain-read.test.ts` writes rosters from orders it knows, numbered by the people themselves, and wants each of them back.
- **Nobody is written down twice.** Each line is sent under a key made of its own words (`rowKeys`), so a second tap after the
  signal dropped, or the same roster pasted tomorrow with more people in it, from any of the shop's phones, adds only what's new. Who's
  in the list already (`GET /tuan/api/my/offers/<id>/write`, for those who may see the shop's customers) is left unticked. The same
  name twice in a roster is offered as one order. A shop's own goods are sold for ever, so there the day is in the key too.
- They're sent one after another through 记一单's own address, in the roster's order. At the end: how many, what there is to get
  ready, and 复制每人多少钱, the text a group's leader otherwise works out by hand.
- **One read wrong** goes into `tests/chain-read.test.ts` first, with made-up names, then into the rules.

## 单子图和收据

An order as a picture (Steve's "继续", 2026-12-25, T149; `ui/bill.ts` draws it, `ui/BillSheet.tsx` shows it, a script of its own with
its words, `i18n-bill.ts`): a bill until it's paid, a receipt from then on.

- **The shop's**: 单子图 or 收据图 under an order's 更多 (`?order=<code>&bill=1` opens it at once), for whoever ordered in a chat. An
  order written down with no number can't be opened by anybody, so its toast offers the picture in place of the link. Until the
  goods are in their hands it has the pickup code, the ticket's own, which the shop scans; and until it's paid, how to pay.
- **The buyer's**: 收据 under the sums on their order's page, once the shop has marked it paid and nothing is left to weigh.
- What's on it is what a GST registrant's receipt is asked for ([SOR/91-45](https://laws-lois.justice.gc.ca/eng/regulations/SOR-91-45/section-3.html),
  section 3): the shop's name, the date (paid, or placed), the total; its GST number and the tax; the buyer's name, whether it's
  paid, and each thing with how many at how much. PST has a line of its own. The labels stand in both languages, and a good's
  translation under its name. No phone number and no address is on it.
- It says the shop issued it, and an example shop's says, across the top, that it isn't real.
- Drawn on the phone, 1080 dots wide and as long as the order, and kept by 存图, by the phone's own share sheet or by a long press.
- A weighed line on the buyer's page now comes to what the scale says, as its total did (`buyerOrder`).

## 催付款

Whoever sells in a group chat asks there for the money too, and works out who still owes what by hand. 待收款 (and 发到群里催 on a
group buy's own page) writes it for them (Steve's "继续", 2026-12-25, T148; `ui/OwedSheet.tsx`, opened by `ui/OwedDoor.tsx`, a script
of its own with its words, `i18n-owe.ts`).

- The text (`ui/owing.ts`): each person's place in the list, name and amount, how the shop is paid (its ways, the e-Transfer
  address, and its own words), and that anyone who has just paid may ignore it. Somebody's several orders, by name and number, are
  one line with what they come to together, since they pay once. What's still to be weighed says so instead of an amount.
- A group buy's own page can write everybody out, with what they want and who has paid; 贴名单 ends with the same text.
- **Names**: in full where the list shows them to buyers. A list that doesn't (`roster`, and a shop's own goods) starts with the
  first character of each, since the chat would see what the page keeps to itself; the merchant may choose either. The number's
  last four, which open an order, are never in it.
- It's copied, and pasted by the merchant: nothing is sent from here. The phone keeps when each list was last copied
  (`tuan.asked`), so nobody's asked twice in a day unawares.

- Whoever says they've paid (below) isn't asked: they stand on a line of their own, 说付过的，我在核对.

## 我付好了

No payment goes through this site, so a buyer who has sent an e-Transfer had nobody to tell, and the shop couldn't see from its
list who had (Steve's "继续", 2026-12-25, T150).

- **The buyer** taps 我付好了，告诉店家 under how to pay, on a confirmed order (怎么付 $X at the top of the page goes there). It's
  订单留言's ready line `paid`, kept beside the messages as well (`order_talks.said_paid_at`, `0094_said_paid.sql`), so what's
  written after it doesn't hide it. The page then says when the shop was told. Where a shop takes only cash or cards there's no
  button, nor while the goods are still to be weighed.
- **The shop** has it first in 订单, after whoever's at the door, wrote or has a problem: 说付过了，核对一下
  (`desk.ts` `saysPaid`, part `claimed`), with 收到 $X as the button. 今天 counts them apart from messages, and the phone says 第 N 单说付过了.
  Marked paid, the message counts as answered (`sawPaid`).
- **Not in?** 没看到，问一下 opens the messages with 还没看到你的钱，麻烦看看发到哪里了 first. Sending that takes the claim back: the order is to be paid
  again, and the buyer's button returns.
- 收款对账 lists those who say they've paid and whose payment isn't in what was pasted.
- One sample order of each example shop has a buyer who says so, to be tried from its back office.

## 要备的货

What a kitchen's prep sheet says (Steve's "继续", 2026-12-25, T152; `src/engine/prep.ts`, `ui/PrepSheet.tsx`, a script of its own with
its words, `i18n-prep.ts`). A group buy has its 备货单, but a shop that sells every day has orders for many days on one list, and
added up tomorrow's in its head.

- 要备的货, on 订单's 待交货 (`ui/PrepDoor.tsx`) and beside 接下来交货 on 今天 (`?prep=1`): the orders still to be handed over, by the day
  they're booked for, then a list at a time for the ones with no time, and at the end those nobody ticked off on their day.
- Each has how much of every good, those inside the 套餐 counted in; the 套餐 to put together; and what people asked for.
- A thing is ticked as it's ready. The tick remembers how much there was (`readiness`), so what's ordered after it takes it off again and
  says 勾完又来了 2 袋. Ticks stay on the phone (`tuan.prep`, the last forty lists).
- It's worked out from the list the page has already (`DESK_MAX` orders), which now carries each order's note and what's in its 套餐;
  the note stands on its card as well. A visitor to an example shop's back office sees only the samples' notes.
- **打印** (T236, 2027-01-01; `ui/Paper.tsx`), here and on the 分拣单: the list on paper for the kitchen's wall or the pickup table, a box
  to tick before each line, and nothing else of the page. Where the app on an iPhone's home screen can't print, it's a PDF
  (`ui/paged.ts`; On the home screen, below).

## 订单批量操作

On a group buy's orders (Steve's "继续", 2026-12-04; `MyOffer.tsx`), 批量处理 puts a box on each order
that stands; 全选 picks those listed (as filtered and found). A bar along the bottom says how many are
picked and confirms them, marks them paid or handed over together (`POST /tuan/api/my/offers/<id>/orders`,
`{ do, codes }`, 200 at most): each as from its own card (`applyMove`: its buyer's phones told, 邀请有礼's
thanks), one already so, cancelled, or another group buy's passed by and counted ("确认了 2 单（1 单本来就是，
或已取消）"). 完成 puts the boxes away.

## 订单有问题

As a delivery app's "something's wrong with my order" (Steve's "继续", 2026-12-10; `src/engine/issue.ts`,
`issues`, `0037_issues.sql`). A buyer whose order is in their hands (handed over or sent, within two
weeks) says from its page what went wrong (这一单有问题？: 少了东西, 坏了或不新鲜, 给错了 or 别的问题, which of
its goods, a few words, up to three pictures sent first as a review's;
`POST /tuan/api/orders/<code>/issue`, `…/issue/photos`), once an order. The shop's people that asked
to be told are told ("订单有问题 · 本周大米团", "第 8 单：少了东西 · …"; a tap opens the group buy's orders at
that one, `?issue=<code>`); the group buy's row at their home counts them (2 单有问题), its orders have
a 有问题 filter, and the order's card shows what was said, tinted until it's settled. They answer from
the card (`POST /tuan/api/my/orders/<code>/issue`: words, what they gave back, settled or not; as often
as they like), and the buyer's phones that follow the order are told. What was given back is a note
both sides read (no more than the order came to): the money itself goes however the shop pays it; it
comes off what the order comes to (退款入账, below). The buyer's page shows the problem with its answer,
and keeps itself up to date while it waits.

## 有一样没货了

Something in an order ran out after it was placed. Till 2026-12-26 all a shop could do was call the whole order off; a delivery
app's shop takes the one good off, or puts something else in, and the rest goes ahead (T198; `src/engine/short.ts`,
`ui/ShortSheet.tsx`, `migrations/0107_short.sql`).

* **On the order's card** (under 更多 in a list) 缺货，改这一单 opens the order's goods: 没货了 on one, how much of it there still is
  (counted by whole ones; what's weighed is there or it isn't), and 去掉 or 换成别的 out of the same list. What it comes to then is
  said before it's sent, worked out by the same rules on the phone and on the server. An order that waited for its shop's word
  is confirmed by it. With nothing left of it, it's an order to cancel, and the sheet says so. It's the right `cancel`, till it's
  handed over; after that, what wasn't in it is 订单有问题.
* **It only ever comes to less.** The 满减 and the code they had stay theirs (they did order enough), 多件优惠 goes by how many there
  are now, delivery costs no more, and the taxes and the tip follow. What's put in is never dearer than what it stands in for:
  its price is brought down to it (`shorten`).
* **The shelf** moves with it. 店里也标成卖完 (on to begin with): there's no more of what came off, so nobody else can order it;
  unticked, it's back on the shelf. A good that's so many for each day (每天最多做几份) isn't marked: that's a count of its own.
  A list being edited meanwhile hears of it.
* **Paid for already**: it stays paid, and what's too much is written down on the order till the shop says 退好了 (asked twice:
  its buyer is told). Until then it's a part of its own among what's to be done on 订单 (有钱要退). The money goes however the shop
  sends it. Marked paid anew, or not paid after all, there's nothing to give back. **An order that was paid for and is called
  off** goes the same way, for all it came to (`calledOff`): the sheet that asks says so, and so do its buyer's page and phone.
* **The buyer** sees what was changed right under where their order stands, with the shop's own line and what it came to before;
  their phone is told, if it asked to be, and 我的 has 店家改过 on it. The shop has a text to send whoever's in WeChat (复制给客人).
  It isn't what they ordered any more, so while it isn't paid they may cancel it, its list closed or not. If they change it
  themselves, it's theirs again and nothing's said of it.
* **万一有一样没货** (T199): with two goods or more, checkout asks what they'd like then: 先问我 (as it is when nobody says), 去掉它,
  换差不多的, or 整单不要了 (`orders.if_out`). It's on the order's card, and the sheet opens with it said, and with 换成别的 chosen where
  that's what they said. It's a wish and not a rule: nothing happens by itself.

`POST /tuan/api/my/orders/<code>` with `{ do: "short", lines: [{ itemId, qty, put? }], words, out }`, `qty` how much there still is and
`put` what goes in its place, and `{ do: "gaveback" }`. 订单动态 has both.

### 有一样不够

The same for every order at once (T200; `src/engine/enough.ts`, `ui/NotEnough.tsx`): 25 bags were ordered and 17 came. Which good,
and how much of it there is; it goes to whoever ordered first (`waitFor`, `without`), someone in the middle gets what's left, and
those after are listed with what each comes to then: less of it, 换成别的 as far as that goes, or, with nothing else in it, called off.
What each of them said they'd like (万一没货) comes first. Any of them can be left as it is by a tap. Orders booked for several
days are asked about a day at a time.

* **The ways in**: 备货单, under the sheet of goods; 货到了, before anybody's told (it goes back there after); and an order's own
  缺货，改这一单, where a good that ran out says how many other orders have it.
* The phone sends them one by one, as each from its own card, so there's nothing new on the server. Those done leave the list; one
  that didn't go through stays on it, to be tried again, and those done want nothing more (told again of the same amount, nobody's
  left without). After it there's a text for the group chat, with their places in the list and no names.

## 告诉温村好物

A buyer tells the site itself that something's wrong with a shop, as on any marketplace (T201; `src/engine/reports.ts`,
`src/server/reports.ts`, `migrations/0108_reports.sql`). What's wrong with an order is the shop's to put right (订单有问题); this is for
what the shop won't, or can't: it isn't who it says it is, it took money and sent nothing, its photos are somebody else's, what it
sells isn't safe, it's abusive, or it doesn't answer.

* **The ways in** (`ui/ReportDoor.tsx`): a quiet line at the foot of a shop's page and of a good's, not on an example's; and under a
  problem with an order that its shop hasn't answered in two days. One reason, a few words (needed for 别的), and how to be answered,
  if they'd like to be.
* **Who sees it**: the site's owner alone, under 站长 (有人反映), and an email says that there is one, about which shop and why, without
  the words or who sent them. The shop isn't told. They're deleted after half a year.
* **What's done about it**: 处理好了 takes it off the list. 先停掉这家店, asked twice, stops the shop there and then: its page stays and
  nobody can order; its own people see that it's been stopped and where to write; 让它重新开张 puts it back.

`POST /tuan/api/shops/<slug>/report` and `POST /tuan/api/orders/<code>/report` (`{ why, words, reach, good? }`); the owner's are
`GET /tuan/api/owner/reports` and `POST …/<id>` with `{ do: "close" | "stop" | "open" }`.

## 订单留言

As a delivery app's order has a way to write to the other side (Steve's "继续", 2026-12-24, T144; `src/engine/talk.ts`,
`src/server/talks.ts`, `migrations/0091_talks.sql`). Till then an order's buyer could only leave for WeChat or the phone, where
the shop gave either.

* **On the order's page** 给店家留言 stands under the ticket, in one row with 通知我, the map and the calendar
  (`ThereAndThen`; a booking's and a custom order's pages have the same row). It opens a sheet
  (`ui/OrderTalk.tsx`, a script of its own; `ui/Chat.tsx` is what it shares with 定制's messages): what's been written, the lines
  said most as a row of buttons (我会晚一点到, 可以换个时间取吗？), and a field for the rest. A tap on a line sends it, and each of the
  two reads it in their own language (`READY`); which are offered follows the order (`readyFor`: pickup or delivery, paid or not,
  the answer first where one's waited for). Words somebody typed stay as they were written: nobody translates them, and no AI
  sees them. After that the last message stands there instead (`ui/TalkStrip.tsx`), and one from the shop nobody has read goes
  over everything else on the page, onto 我的's ticket, and to the phone that asked to be told of the order.
* **The shop** finds it first on 订单's 要处理 (顾客留言了, `partOf`), with the message on the card and 回一句 as its button; on 今天, in
  the count over 订单 and on the app's icon; and on the order's own card, where it may write first too. The sheet says whether the
  buyer's phone will be told, or that a call is faster. It's the right `handle`.
* Whoever writes has looked. Opening it is reading it, and the other sees 对方看过了. A phone is told once while there's something
  unread, again after five minutes; a ready line is in the notice, typed words never are. A shop none of whose phones is told
  gets a mail once a message has been unread ten minutes (`notifyTalks`: one a shop a day, 12 of the day's in all, whose orders
  and never the words).
* It's open till two weeks after the order was handed over or called off (120 days for one nobody ticked off), 100 messages an
  order, 40 a day from each side. `order_talks` holds where each order's writing stands, a row for each that has any: the lists
  read only that. All of it goes 180 days after the last word.
* **Pictures** (T162, 2026-12-25; `0100_talk_pictures.sql`): either of the two may send up to three with a message, with words or
  without: what a transfer came to, what's wrong with something, which door to come in by. Once a buyer has said they've paid,
  their order's page has 发转账截图给店家: the picture picked there is in the sheet as it opens, a tap from being sent. The phone
  makes them ready (`ui/photos.ts`: smaller, and nothing of where they were taken goes along). Each is kept before its message
  goes (`POST …/pictures`, in KV under `talk/`) and belongs to one order, its sender and one message (`order_pictures`). No
  address opens one: the buyer asks with their order's last four (and as the account it's from), the shop's people with their sign-in (`ui/PrivatePicture.tsx`).
  The lists say [图片] and a notice says 发来了图片; neither shows it. They go with the messages, out of KV too, and one whose
  message was never sent goes the next day. Tapped, a picture opens over the whole page (`PhotoSheet` is drawn on `<body>`), and
  a private one is as tall as there's room for: a phone's screenshot is there to be read.
* **An example shop** answers a visitor by itself. In its back office two sample orders have something written on them; whoever
  looks around may answer, and nothing is sent; what a visitor typed on an order of their own isn't shown there.

## 退款入账

What a shop wrote down as given back for an order's problem counts (Steve's "继续", 2026-12-10, as a
shop admin's refunds; `orders.refunded`, `0040_refunded.sql`, written with the answer in one go and
filled in for answers from before). `dueOf` (`src/engine/summary.ts`) is what an order comes to less
that, never below nothing (`grossOf`: before it, which is also the most that can be given back), so
it's off everything that adds orders up: the order's card (已退回 −$13.50 above 应收) and the page's
sums (应收, 已收款, with 已退回 said beside them; `Summary.refunded`), the group buy's row at home, the
shop's 生意 numbers and its morning mail (on the order's own day), what a customer has spent (顾客名单),
the export (a 退回 column before 应收), and the buyer's own page (商家已退回) and list.

## 店铺的第一屏

What a shop sells is on the first screen of its page, however much else it has to say (T140, `ui/Shop.tsx`,
`tests/e2e/shop-first.spec.ts`; a bakery with everything had its first loaf 833 px down in Chinese and 923 in English).
Over its goods stand, a row each and no taller than it needs: its name, its tagline, its notice (three lines, the rest where
it's tapped), one row of pills (定制 first, in the shop's color; then what vouches for it, then what it tells of itself),
the slip (how few are left beside the time) and what it gives. 定制's door, with its pictures, comes after its first
shelf, and the first shelf's name is only read out: it's right under itself in the row of shelves (a group buy's first
section too). In another language the way to the words as written (看原文) stands beside the shop's own name.

Where some of its goods aren't had every day (哪几天有), the days are the first button of that row (T159, `DayPick` in
`ui/Days.tsx`): the day picked, and behind it a sheet of the days, each with what's only had on some. They were a row of their
own, 50 px over the first dish and gone once it was scrolled past; now the day can be changed all the way down. A menu with no
parts has no such row, so its days still are one. A part tapped is the lit one also where the page ends before it can come up.

## 在店铺页就能看购物车，返回就是刚才那一页

What's in the cart opens over the shop's own page (T141, `ui/ShopCart.tsx`, `tests/e2e/shop-cart.spec.ts`), as on a group
buy's (`ui/CartSheet.tsx`, one for both): more or less of each, what a little more would take off and the goods on the page
that fill it, all of it out and back in, and checkout. Before, the bar went to another page of the same goods, whose own bar
had to be tapped to see it.

Back goes where a person came from. 去结算 tapped on another of this app's pages (a shop's, the carts', an order's) is that
tap's own step (`tapped` in `ui/Offer.tsx`: the step says which page was before it), so back from checkout is that page; a link
from outside still has the goods behind it. An order placed takes checkout's step: back from it is the shop or the group buy,
not a checkout with nothing left in it.

## 从 Uber Eats 学来的

Steve recorded himself ordering on Uber Eats ("从全方位的角度去学习他们专业的软件", 2027-01-01). It was gone through a frame
at a time beside our own pages. What was better there is here now, in our own look: its manners, never its pictures, words or
marks. What was as good already stays (a page comes up from the foot and a step towards paying from the right; back is the
same the other way, and the list is where it was left). What makes people wait wasn't taken (grey shapes for a second or two
at every tap: ours opens with what's known). `tests/e2e/browse.spec.ts`, `tests/e2e/extra.spec.ts`, `tests/also.test.ts`,
`tests/hints.test.ts`.

- **How many, on the picture** (T240, `ui/PicStepper.tsx`; home, a shop's page, a group buy's). The + is small (36 px drawn,
  44 to tap), so the food is what's seen. Tapped, it opens along the picture's foot into less, how many and more, the + still
  under the finger; the last one's less is a bin. Once the page is scrolled on, that folds to the number in ink, and a tap on
  the number opens it again. It doesn't fold while a keyboard is on it, nor in the moment after a tap, when the page may be
  moving the tile clear of the cart's bar (`fly.ts`).
- **The way back, at the top left** (T241, `WayBack` in `ui/common.tsx`, `ui/Mini.tsx`), for who came from a page of ours: over the
  picture, and in the slim bar that says whose page it is, which a good's page has as well. An app on a phone's home screen has
  no arrow of its own. Who came by a link has our name there, and a computer's browser has its own arrow.
- **再加点什么** (T242, `goesWith` in `src/engine/also.ts`): where nothing's short of a deal, the cart says what goes with what's in
  it. First goods of another part than the cart's, and no dearer than its dearest (a soup or a side, with the dumplings); then
  what most people have had; then as the shop lists them. One of each name, and only what can be had on a day all of the cart can.
- **结算前再看看** (T249, `ui/Extra.tsx`; Steve asked for it, 2027-01-02): 去结算 comes by a page of pictures first, 再加点什么？, each a
  tap away, with the way on at its foot (不用了，去结算; the total, once something's in).
  - *What's on it* (`extrasFor`): goods of the same shop that have a picture and can be had on a day all of the cart can, one of
    each, six at most: what goes with the cart; where the next 满减 or a claimed coupon is no further off than the cart comes
    to, what reaches it first. Fewer than two, and there's no such page. Nobody can pay to be on it. What's had on some days
    only (哪几天有) says which and comes after the rest, in the cart's row too, since with it the order is for one of those.
    Where a time is booked, it's what can be had on a day the cart can be, or on the one picked over the shop's goods.
  - *Once a cart* (`extraSeen` in `api.ts`): kept with the tab, and an emptied cart forgets it. Never for 立即购买, an order that's
    changed or had again, 一起点, nor the next shop's order after one just placed.
  - *Its place*: it's checkout's own step of the history (`Offer.tsx`, `extras`), so back from it and back from checkout are both
    where 去结算 was tapped. A good's details open over it and close alone. Its script is checkout's.
  - *Two quick taps are one* (`useFresh`): 去结算, its own way on and 提交订单 stand in the same place, one after the other. For
    the first 0.6 seconds of a screen its button takes no tap, so none of them is passed by unseen, and no order is placed
    unmeant. (Where a turn slides over the page it did that for the most part; a phone without one didn't.)
  - On a simulated iPhone, with a finger from the edge at each step: `scripts/ios/plays/extra.mjs` (`ios-plays: extra`; `press`
    beside it asks whether each page feels the first press on it).
  - How often it came up, and how often something of it went along, is on 站长 · 增长 (`extrasee`, `extraadd`), and the privacy page
    says it's counted.
- **The search says what there is** (T243, `ui/Hints.tsx`, `hintsOf` in `src/engine/hints.ts`): home's empty field says a word of its
  own, then the names of goods that are really here, one a shop in turn, each for three seconds; the search key looks for the
  one it says. It stays while the field is in use, and with reduced motion it says only its own.
- **回到顶部** (T244, `ui/Up.tsx`; home, 商家): two screens down, and only on the way back up.
- **Checkout** (T245, T246): each way says what it costs where it's chosen (免费, +$8, +$5 起, or 看地区 where some areas are free), and
  all that came off stands in green beside the total. Nothing is said where nothing costs anything, or nothing came off.
- **All of a menu's parts** (T247, `ui/Tabs.tsx`): from seven on, the row ends in a button for a list of them, with how many goods
  each has. One chosen there comes up under the row, as from the row itself.

## 店铺封面

A shop's page opens on its cover (店铺装修). One with no cover of its own now wears its goods'
pictures instead of a flat color (Steve's "继续", 2026-12-12; the plan's 好看: the photos are the
star, `ui/Shop.tsx`): up to three, its own goods first (those still to be had before the rest, in its
order), then its group buys' first pictures; three as one big and two small, two side by side, one
across. With no picture at all, its color as before.

## 开团三步

A new group buy is written a step at a time, as the plan's bar asks ("a grandmother who can't use a
computer can open one", Claude doc「温村好物 升级与赚钱方案」; Steve's "继续", 2026-12-12,
`ui/Editor.tsx`). Changing one already put up, a draft or a shop's own goods stays one page
(改商品和团, below).

- **The steps**, across the top, each a tap away, the one being written lit and those before it
  ticked: 商品 (the goods, one by one or a list pasted, or the last one to start from; then its name, which may be
  left out, and a note), 时间和取货 (when it
  opens and closes, pickup points, delivery and post, 预约时间), 发布 (one look at what it comes to,
  each line back to its step; the deals, codes and who's in folded under 更多设置, none of it
  needed; 存成草稿 too).
- **One button is the dark one** (T159): 加商品 while there's nothing on the list, then the one at the bottom.
- **The thumb's button** stays at the bottom (下一步, 上一步, then 开始接单 or 发布预告). 下一步 says
  the first thing missing in this step or one before it and stays; the server's reasons for refusing
  (`STEP_OF`) take the page to their step.
- **The phone's back button** is a step back, as in an app: past the first step the page's history
  holds one step (`wiz`) for all of them; a sheet over a step adds its own, and back closes the sheet.
- **Put up**, its page opens on sending it on (`/tuan/my/t/<id>?new`, which the address then
  loses): 「开团了！发到群里吧」 with the group-chat text to copy, the poster and the link.

## 改商品和团

Changing a shop's goods or a group buy that's up, on one page (`/tuan/my/t/<id>/edit`, `ui/Editor.tsx`; T95). It had
every setting open one under another, 3,000 px of them with the save at the very end, and a good's sheet had how
much there is of it, what changes most, near its foot.

- **What changes most comes first**: a group buy's name and closing time, then the goods. The rest is a row each
  (`Fold`): 取货和送货, 预约时间, 满减和优惠码, 说明, 接龙名单, each saying what's set in it, so nothing set is out of
  sight. A row opens by itself when what's wrong is in it (`PART_OF`), and 取货和送货 starts open while there's
  nowhere to pick up or bring to yet.
- **A good's sheet** the same way: its picture and name, how it's sold, its price beside how much there is, a line
  about it, allergens where the shop sells food (`sellsFood`); then 份量、分类、更多照片, 款式, 优惠, 套餐 and
  限购、整箱、税. Once it's ordered how it's sold can't change, so nothing about that is asked.
- **套餐's photo** (T182): a set seldom has one of its own. Where two of the things in it at least have a photo, 用里面几样的照片
  拼一张 makes one of theirs, on the phone: two side by side, a large one and two, or two by two (`ui/mosaic.ts`). It's then a photo
  like any other. (The example shops' two sets have their shop's cover: `migrations/0104_example_sets.sql`.)
- **It starts with the likely answer** (T138): a good is first sold by what its shop's kind mostly sells by (`usualUnit`: dishes
  by the portion, cakes, soap and beads by the piece, the rest by the box), the price typed holds from one such unit to another,
  and a pickup point's name or address says which area it's in (`src/engine/area-of.ts`: "本拿比 Metrotown", "V6Y 2B6"), until
  one is picked by hand. A group buy nobody named is called by its goods and the day it closes (`src/engine/title.ts`:
  "红烧狮子头等 3 样 · 12月31日截单"), and one started from it by its own.
- **先不卖** takes a good off sale without taking it out: there's as much of it as is ordered already, so buyers see
  卖完了. Tapped again, it has back what it had.
- **The save stays under the thumb** once anything has changed, with 不要了 beside it. Changes are kept on the phone
  until they're saved (`KeptChange`, for that version of it only), so a call or a closed page loses nothing; a tap on
  the way to any other page asks first. A draft has its 开始接单 there.

## 把接龙搬过来

Whoever sells in a group chat already has the list: names, prices, until when, where to pick up. Typing it all again, a
good at a time, is what kept a new shop empty (T120, after the "move your shop" tools of Taobao and Shopify). So the
second thing an empty editor offers, after 加商品, a new group buy's and a shop's own goods', is to paste it whole
(`ui/PasteSheet.tsx`, which comes with its words, `i18n-paste.ts`, when it's wanted).

- **The goods** (`src/engine/paste.ts`) are read by rules, on the phone, and the text is sent nowhere. It knows the ways
  people write them: `$22`, `22刀`, `22元/盒`, `8块一份`, or no sign at all where the list has none, or only here and there (the number a
  line ends with); a name with its price on the line below; `原价$20 特价$16`, `$22→$18`; `50个/袋`, `2个一份`, `约2lb一块`,
  by the pound or the 100 g; sizes on one line or under one name, which are its options; 第二件半价, 买二送一; 限量, 每人限,
  售罄; 过敏原 and 规格 lines; headings as sections; rows copied from a spreadsheet, by their headings or without. Other
  people's orders after the list (WeChat's 接龙) are left alone (贴名单 reads those), and so is what isn't goods. What can't be made out is
  shown as left out, never guessed at.
- **Read as people really write it** (T163, 2026-12-25). A word that ends as a unit or a currency does is a word (`Green tea`
  isn't "Green t" each, `Garlic $2` keeps its c). One thing on several lines, a size, a kind or an amount on each, is one good
  with options (`asOptions`): a shop's list has each name once, and the later of two used to put the earlier one out without a
  word. So are its kinds, where a list says them: `奶茶：原味5刀，芋泥6刀`, `口味：薰衣草、玫瑰`, `（微辣/特辣）`, `Sauce: marinara / pesto`
  (`led`, `inKinds`; what's in a set, `（鸭脖、鸭翅各半斤）`, isn't one). Sizes may stand across the top with the prices under
  them, or follow one another with no money sign (`巴斯克 6寸 45 8寸 65`). `热菜：` and `周一：` before goods on a line are their
  heading. Numbers with nothing after them count the goods where the lines go one, two, three. `10个起订`, `+$1`, `3 for $60`
  under several goods and `满50减5` aren't goods or how much one is; `$80起`, `$120+` and `from $80` are said of the good.
- **However it's written** (T165, 2026-12-25). `tests/paste-many.test.ts` makes up shops and writes their lists every which way: a dozen
  ways to write a price, ten things between it and the name, numbers and marks, options in a row, under the name, in brackets or in
  pairs (`6寸/8寸 $45/$65`: `byPairs`), notes, headings, and what a chat says around them. Every good has to come back by its name, its
  option and its price, and nothing else may. Six lists in ten lost something without a word before it was there. What it
  taught the rules: a marked name with no price has the unmarked lines under it for its options (`kindsUnder`); `每份16刀` and `一磅$7.99` are
  the price of one (`PER_FIRST`); a list has money signs if its goods have (`hasSign`), whatever a delivery costs; a line that forgot
  its sign is a good like the rest; one good a line is how a list goes, if most of its lines do (`asKinds`). Numbers that begin at one
  again are a new part under a heading, or one thing's sizes; else they're people's orders (`goesOn`), and those with a price on them are
  shown as left out. Its `MONEY_ZH`, `join` and `how` are the place to add another way of writing; then the rules.
- **Nothing beside the price is a price** (T215, 2026-12-31). Lists written from goods we made up, a form at a time and then all
  mixed, came back with one good in nine wrong, two in five of those at a wrong price. What several come to, beside what one does,
  is said of it (`besides`): `10盒55`, `2 for $16`, `（两袋$40）`, `5磅以上 11.99`, `$20 for two`, only where the sum fits. What a line says
  another way is first written the plain way (`saidPlainly`; `SAID_PLAINLY`, and `SAID_BARE` for lists with no signs): `2块5`, `22一袋`,
  `一磅15`, `12个/$15`, `12.5（原价17）`, `27→21`. Sizes may stand behind their prices: `$16（小份）$27（大份）`, `$12/$22（半只/整只）`, or in
  the heading over them, `饺子40个/80个`. A name with 半只 and 整只 under it has those for its options, whatever good comes next
  (`sizesUnder`). `跨年菜单 12.31`, `Week 2` and `摊位12` have a day or a number in them, and no price; WeChat copies its pictures as
  words, `[礼物]`, which aren't in the name. All of it is tried on text made to be slow: a paste can't keep a phone busy.
- **Nothing is dropped without a word** (T232, 2027-01-01). `奶茶 原味/芋泥`, a good with no price on it, used to become a heading, or a
  word about the good over it: now it's shown as left out (`comesIn`). Of two prices on a line one went: `酱牛肉 $12/$15` has both, as 规格 1
  and 规格 2, to be named in the sheet, and `$15 $12` is what it was and what it is (`unsaid`; `12/15` with no sign, where the list has
  none, only if it can't be a day: `paired`). Of two goods with one name the earlier went: 粽子 $4（咸蛋黄） and 粽子 $3（红枣） are told apart
  by what's said of each (`byWhatsSaid`). A line that forgot its money sign though it begins otherwise than the rest is a good too
  (`SOLD_ONE`). And a number to call, whoever's, is in nobody's description (`REACH`).
- **A menu that's a picture** (T160): the phone takes the words off it (WeChat's 提取文字 on any phone, the iPhone's own in its
  photos; the sheet says how, and so does 先试试), and they're pasted like any list. What comes off has its prices on lines of
  their own: under each name, over it, or a column of them after a column of names. `fromPicture` puts each back with its
  name, knows the menu's own title and its parts (热菜, Soups), and leaves out the numbers that only count. Where there
  aren't as many prices as names it can't tell which is missing, so none is used and the sheet says so: a price short
  would otherwise put every other one on the wrong dish.
- **A price list that's a file** (T190, 2026-12-26): 选文件, or dropped on the box on a computer, here and on the 开店 page. Excel's
  .xlsx, Word's .docx, a .csv in any of the characters Excel writes one in, and the web pages many a system calls .xls. It becomes
  the text its rows would be if they had been copied (`src/engine/table-file.ts`: no library, a zip of XML files, `office.ts`; fetched
  with its words, `ui/table-text.ts` and `i18n-file.ts`, once a file's been chosen), and goes on from there. Nothing of it is sent.
  What's hidden in it stays hidden, a column, a row or a sheet. An old .xls, a scan, a picture, Numbers and a protected file each say
  what to do instead.
- **One that's a PDF** (T192, 2026-12-26): a price list saved from Excel, a menu printed from a page or laid out by a designer. A PDF
  says where each letter goes and nothing else, so its rows are made again. `src/engine/pdf-file.ts` takes the file apart (its
  objects, looked for rather than looked up, since the file's own table of them is often wrong), `pdf.ts` finds what's written on each
  page and where (its fonts, turned pages, what's cut off by a window), and `pdf-rows.ts` puts it in rows: as a table, by the gaps no line
  crosses; as a menu, one column of the page after the other; each photo's words together. It tries every way, and keeps the one
  `readList` makes the most goods of. A price at the right of its column beside a `$` at the left of the next, a name that goes on
  on a second line or is cut off by the next column, a kind in the middle of its rows, page numbers and a title said on every
  page, `⻥` for `鱼`: each has a test in `tests/pdf-list.test.ts`. No library (the usual one is half a megabyte): 13 KB, fetched when a PDF is
  chosen. Beside pdf.js on the 272 of Mozilla's own test files that have something to read, 216 say the same, and none stops it.
  A long list is known by its first pages, and a page that doesn't say its columns goes on with the table before it.
  Where a font doesn't say what its letters are, nothing can be read, there or here.
- **The photos in it** (T191, 2026-12-26) go to their goods, and from there are sent as the ones picked by hand are. Excel keeps one
  floating over the cells, by the corners it's held at (it belongs to the row its middle is in), or in a cell, which it and WPS
  each write in their own way (`src/engine/table-pictures.ts`); Word's are in its table's cells or between its lines, over their goods or
  under them; a PDF's are beside their words or over them, all to the same side (`marked` in `pdf-rows.ts`), and come out as the JPEG they
  were or as a .bmp (`pdf-pictures.ts`). In the text one is 〔3〕, where it stands: `readTable` and `withPictures` give a good its number,
  and one that's nobody's, a logo, isn't kept. One in a hidden column stays hidden; one that would be blurry is said to be. On the 开店
  page they're in the shop it would be, and wait on that phone with the list (`keepPictures` in `src/client/list.ts`).
- **Which column is which** (`readTable`, `COLUMNS` in `paste.ts`): by its heading, in either language, or by what's in it where
  there's none. The heading may stand under a title; a line across the table, a kind said once, or the heading over the names
  (`热菜 | 价格`) is a part of the shop; sizes may each have a column, also under one `价格`; two lists side by side are read one after the
  other. What it cost the shop (进价, 批发价, `Cost per item`) is never taken for a price where there's another, and the sheet says it was left
  out. A list of who ordered what is no list of goods. It knows the files Shopify, Square and WooCommerce write: options on rows of
  their own, a sale price beside the regular one, pictures' rows, and fifty columns nobody reads (`bareRows`).
- **What else it says** (`src/engine/terms.ts`), each a line with a tick: the group buy's name (on a line of its own, or in the
  brackets most lists start with: `【周末家常菜】周六自提`), when it closes (the next
  such day in Vancouver; the time that stands by the word), pickup places with their area and hours, what bringing it
  costs, area by area where the list says so. A home kitchen's street and number goes where only confirmed customers
  read it (门牌, T111), not on the public page. A page that has places already is offered them unticked.
- **When, where and for how much, as people write it** (T164, 2026-12-25). A day may be said twice (`Wed Dec 30`), after its
  hour (`8 PM Dec 28`), with a dot (`12.28 晚9点`), with its hour in words (`晚八点`, `noon`), or be before one (`周四前`).
  Places each have their own time (`周日取货（上午10-12点 列治文 / 下午2-4点 温西）`), or stand a line each under `取货地点`. A fee
  goes with every area named before it (`温哥华、本拿比$5，列治文$8`), and `其他$5` with the rest. What isn't one day or one price
  (`提前一天截单`, `每天截单`, `5km内$5，10km内$8`) isn't put in: there's no box it would be right in.
- **Whichever way it's put** (T217, 2026-12-31). `tests/terms-many.test.ts` makes up notices, when it closes, where, for how much, in the
  many ways people write them, on lines of their own or all on one, and wants each back as it was. Before it was there, three closings in ten,
  four places in ten and one fee in five were read wrong or not at all: an hour that's off closes a group buy on people who would
  still have ordered. Days and times are read piece by piece (`SAID`, `TIME`, `whensIn`): a date with its year, a slash, a dot, a dash
  (`6-30截单`; `2-5点` is from two to five) or a day of the week in brackets, its hour before it or after it, 平安夜, 跨年夜, 元旦前.
  `接龙时间：周一至周五晚8点` closes on Friday. A date that's over is over; a weekday is the next one. A line that says two or three things is cut where
  they part (`clauses`), at a space in Chinese, never between a day and its hour: what stands between two words goes to the nearer one,
  or to the one that still wants it. Each sum goes to the areas it's said of (`costsIn`, `feesIn`): `$8 to North Van, $12 to Richmond`, `运费：$5（列治文）、$8（本拿比）`,
  `列治文免费送货`; what's under the free amount, a deposit, a rush fee is none of them, and `市区$5，郊区$10` is no one fee. Both
  readers agree on whose a line is: one that says when, where or for how much, right under a good, isn't said of it (`saysTerms`), and
  `可送列治文，每单$6` or `$4.99 flat rate delivery` is no good (the same test puts goods and a notice in one list).
- **Looked over, then put in**: each good is a row with its name, price and how it's sold to put right, and a place for
  its photo. Photos picked together go one to each good from the top; a tap on two of them changes them round. One the
  shop has already (the same name and option) changes its price and nothing else, or is left as it is at the same price,
  so next week's list can be pasted over this week's. It all goes into what's being written, to be saved there.
- **A sheet closed by a slip** is as it was when it's opened again. The rules' tests are lists in the ways people write
  them (`tests/paste.test.ts`, `tests/terms.test.ts`): one read wrong goes there first, then into the rules.

## 一次加好照片

Home shows the goods that have a photo first (全部商品), and a list pasted in has none (T132). 商品 says how many are
without (`MyShop.bare`), and one sheet gives them theirs without the editor (`ui/PictureSheet.tsx`, `src/engine/pictures.ts`,
`src/server/pictures.ts`; `GET`/`POST /tuan/api/my/shops/<slug>/pictures`):

- **A square each**, the shop's own list's first, a good once whatever its options and wherever it's sold: a good is known
  by its name. Photos picked together go to them in order; one tapped may take another's place, change places with
  another's, or go. The squares are the pasted list's own (`ui/PhotoCells.tsx`). Closed by a slip, what was picked is there
  as it's opened again.
- **Saved**, each photo is on its good in every list that has none for it: taking orders, about to, or being written. A
  good's first option has it, as from a pasted list. One that got a photo meanwhile keeps it, and an editor open elsewhere
  hears (`items.photo` in the list's revision).
- 推上首页 with nothing it can put there leads straight to it (`/tuan/my/goods?open=pictures`).

`tests/pictures.test.ts`, `tests/e2e/bare.spec.ts`.

## 照片拍暗了也好看

A shop is as good to look at as its photos, and most of them are taken in a kitchen at night (T178, 2026-12-26). A photo of
the goods is made as light as it should be when it's added, on the merchant's phone, before it's sent.

* **What it needs is read off it** (`toneOf` in `src/engine/tone.ts`, on a copy 64 dots across): it's dark when its middle
  or its lightest is (72 and 182 of 255), or when it's behind a haze. Then it goes from its darkest to its lightest over
  all there is, its middle most of the way to where a middle should be, and what's nearly white doesn't burn out. A lamp's
  yellow is read off what's light and nearly gray (a plate, a table), and two thirds of it taken away. One that's light
  enough, on black, or one color all over is left alone; so are a shop's cover and logo. How it was set: the example shops'
  photos dimmed four ways and brought back.
* **It says so** (`ui/PhotoLight.tsx`): "拍得有点暗，帮你提亮了", with 用原图, and then 提亮. In a good's sheet, its other
  pictures, a shop's album, 加照片 and a pasted list, there for all of them at once ("3 张拍得有点暗"). What each came from
  is remembered while the page is open (`sentAs` in `ui/photos-my.ts`), and the second of the two is sent only when it's
  asked for.
* **调照片** (`ui/Retouch.tsx`, a script of its own), from 调一下 or a tap on a good's photo: a square frame, the photo in it
  dragged, pinched, or moved by the arrows and + − or a wheel, a quarter turn, and two sliders, 亮度 and 大小. It gives at
  the edges and comes back (`src/engine/framing.ts`). Drawn on a canvas, the lightest over the plain one as strongly as the
  slider says, so it moves with the finger. Only made lighter or turned, all of the photo is kept; moved or made larger,
  the square is.

## 出错了我们自己知道

T135. A page that breaks on somebody's phone used to stand there blank, and nobody heard of it. Now:

* **On the page** (`ui/Guard.tsx`, round every page of both sides): 这一页没打开好, 再试一次 (it's loaded afresh) and 回首页.
* **The site is told** (`src/client/oops.ts`: an error nothing caught, a promise nobody answered for, a page that broke as it
  was drawn): `POST /tuan/api/oops`, each fault once a visit, five at most. The part that works out what to tell (`tell.ts`)
  is fetched only then.
* **What's kept** (`src/engine/faults.ts`, table `faults`): the kind of error in the browser's own words, where in our own
  scripts (`chunk-AB12CD34.js:1:20345`), which kind of page (`s/:/book`), which browser (WeChat 8.0 · iOS 17), and how many
  times that day. Never who, which address or what was on the page: addresses, long numbers, what's in quotes and anything not
  in plain letters are cut from the error's words, on the phone and again on the server. 隐私说明 says so. Kept 30 days, 200
  kinds a day at most.
* **What isn't told**: no network, a page left before its answer came, a browser extension's or WeChat's own script, a test's
  browser, one that asks not to be counted, and Anthropic's cloud.
* **What the server couldn't do and went round** (a reminder not sent, mail refused, an answer that never came) goes to the
  same table by its kind alone, once the answer's out: `missed` in `src/server/faults.ts` instead of `console.error`.
* **站长** has the last seven days, the latest first, with a button that copies them for whoever mends them. To find the line:
  check out the commit that was live then, `npm run build` (the same commit always builds the same files), and look at that
  file, line and column in `dist/client/tuan/assets/`.

## 改了还没保存

Every settings page of the back office does the same with a change until it's saved (T98, `ui/Unsaved.tsx`): 装修店铺,
在线预约设置, 桌码 and 定制, as the editor above. The bar with 不要了 and 保存 is there only while there's something to
save. A change is kept on this phone as it's made and is back when the page is opened again (上次改的还没保存), unless
the shop has changed since: a plan is one thing (`useEdits`), 装修店铺 goes field by field (`LeftFields`). A tap on a
link to another page is held and asked about (`useLeaving`): saved on the way, it goes on to where it was going.

## 写到一半的

What somebody is writing is on their phone till it's sent (T197, `src/client/halfway.ts`): checkout as a whole (who, where, a
note, a gift's card), a message on an order or on something made to order, a review with its stars, a question about a good
and an answer to one, a problem being told and the shop's answer, a price for something made to order, a booking, a gift
being taken. A call, a stray tap beside the sheet, a page WeChat put away: opened again, the box has it. Sent, it's gone;
left for two days, it goes by itself; twelve of them at most. Nothing of it is sent anywhere (the privacy page says so).
What a shop writes down of somebody else, 记一单 with their name and number, is that tab's alone (`sessionStorage`), and the
sheet says 上次写到一半的，还在 with 重新写 beside it. Pictures picked aren't kept. `halfway.spec.ts`.

## 定时开团和开团提醒

A group buy can be put up ahead and open by itself (Steve's "继续", 2026-12-10, as a drop on Shopify
or 淘宝's 预售: `src/engine/opens.ts`, `offers.opens_at`, `0041_opens.sql`).

- **Its merchant** ticks 定时开团（先发预告） in the editor and gives the time (Vancouver's clock,
  before the closing time: `opens`, said in words). Saved, the button says 发布预告，到点开团. Its
  page says 即将开团 with when, how many phones asked to be told, and 现在就开团 to open it without
  waiting (asked first; `{ do: "opennow" }`); 现在截单 takes it back. The time can be moved or taken
  off (which opens it now) until it comes; once it has opened it stays, since orders may be in
  (`opensAfterEdit`). The text for a group chat says 开团：… above 截单：…, and the poster says when
  it opens where it would say when it closes.
- **Nothing runs at its time**: every reading works the state out from the clock (`isSoon`, `isOpen`,
  `stateOf`: `soon`), so it takes no order before its time (`closed`) and the first one from it.
- **Buyers** see it as 即将开团 with its goods and prices to look at: on its own page (`ui/Opens.tsx`:
  when, a countdown that counts by the second in its last ten minutes, nothing to add to a cart,
  and the page reads itself again at its time and says 开团了), on home after the open ones, as a
  ticket whose stub says when (the soonest to open first, twelve at most, counted apart from the forty open ones), and under its own
  heading on its shop's page. Its goods stay out of what can be ordered now: the
  search, 限时特价, 为你推荐, and a kept good or a claimed coupon reads as not to be had yet.
- **开团提醒我** (`POST /tuan/api/offers/<id>/push`, the kind `offer` in `push_subs`, thirty group buys
  a phone): the phones that asked are told when it opens, once, and let go (`remindOpens` in
  `src/server/push.ts`). The timer runs every ten minutes, so the run nearest the opening tells: at
  most five minutes before (then with the time, "10:05 开团：…"), else "开团了：…"; on the hour and
  the half hour, on the dot. Night or day, as it's the time the buyer asked about; thirty phones a
  run and one word a phone, the rest at the next run, and a run that told of an opening leaves the
  kept goods and shops to the next (a run may make only so many requests of its own). Opened early
  by its merchant, they hear at once.
- **加到日历** (`GET /tuan/api/offers/<id>/opens.ics`, `opensIcs`): the opening as a calendar event
  with an alert five minutes before, for a phone that can't be told (an iPhone in Safari, before the
  app is on its home screen). In WeChat, which can do neither, the page says to open it in a browser.
  A ticket still to be picked up has its own (T110: `ThereAndThen` in `ui/Ticket.tsx`,
  `GET /tuan/api/shops/<slug>/pickup.ics`): an order's booked time, or the day something made to order is for, never
  whose it is; and 怎么去, the map with its place on it, where that's a street address (`isAddress` in
  `src/engine/place.ts`) and not a word like 「定了发你」. All of them come from one maker (`src/engine/ics.ts`).
- **门牌** (T111): a home kitchen or a home studio needn't have its address on its page. Beside a pickup point's address,
  定制's and 预约's, which everybody reads (a rough area will do), there's its 具体门牌 (`DoorField`), told only on the
  ticket of whoever the shop said yes to: an order once it's confirmed, something made to order once it's agreed, a booking
  once it's theirs; until then the ticket says that it comes, and once it's picked up, over, or `DOOR_DAYS` past its time
  it's gone again (`doorSaid` in `src/server/worker.ts`). It has columns of its own (`migrations/0079_doors.sql`), read by
  `pointDoors`, `pointDoorOf` and `shopDoorOf` alone: what everybody reads of a point or a plan says at most that there's
  one (`exact`). It's never in a calendar file, a push, a poster, the search or what's sent to be translated
  (`tests/door.test.ts` looks for it in all that anybody can read). The example shops have made-up ones.
- **上新提醒** says one put up ahead as that: "你收藏的店有新团预告 · … · 12月12日 周六 10:00 开团".

## 每周都开

A group buy that comes round every week puts up its next one by itself (T154, 2026-12-25; the rules
`src/engine/rolls.ts`, the timer's part `src/server/rolls.ts`, `offers.weekly` and `offers.series`,
`0096_weekly.sql`; `ui/EveryWeek.tsx`, `i18n-week.ts`).

- **Its merchant** ticks 每周都开 in the editor under the closing time, or taps the tile of that name on
  the group buy's page (`{ do: "weekly", weekly: { opens, skip? } | null }`). The next one takes orders as
  soon as this one closes, or from a day and an hour they choose (`opens`: minutes into the week on
  Vancouver's clock); what it'll be called and when it closes and opens is shown there before it's
  ever put up. 下周歇一次 leaves a week out, once; 不再每周开 stops it.
- **What the next one is** (`nextInput`): the document its merchant would have sent with 再开一团, read by the
  same readers (`readNew`, `keepNew`): the goods with their pictures, prices and limits (full again), the
  places with their 门牌, the deals and the booking plan; a sale's days and the closing time so many weeks
  on. The dates in its words move with it (`shiftDates`: 12月27日, 12/27, 12/27-28, 12.27周六, Dec 27,
  2026-12-27, only those within three weeks of its closing; "1/2 磅", "$12.27" and "24/7" stay), a name
  nobody wrote is made again from its goods and its own day, and 第 8 期 becomes 第 9 期 (`nextTitle`). A shop
  that's off (休息几天) on the day it would close has it the week after.
- **The timer** (`rollOffers`, every ten minutes, a couple a run) puts up the next of those that have
  closed: once (its key is the one before it, `weekly:<id>`), at live shops, never at an example shop, and
  not where its merchant already started one from it. Two things hold it: orders of the last one that
  nobody has confirmed, marked paid or handed over (it's put up within ten minutes of the first that is,
  for six days), and three in a row that nobody ordered from. The page says which
  (`heldWhy`). A buyer never finds a group buy going on with nobody behind it.
- **Its merchant's phones** hear 下一团开好了, and a tap opens it with the text, picture and link to send on (`?new`).
  今天 says so too, for three days, until somebody has ordered or this phone has been there (`Waits`).
- **Buyers** see 每周都开 by the closing time. An old one's page (a link stays in a group chat for months)
  leads to the one of its series that's on now, whether the timer put it up or its merchant did with 再开一团
  (`from`, `seriesFrom`): 下一团开着, or when it opens; before it's up it says about when, with 开团提醒我, and the
  phones that asked go over to the new one and hear as it opens. Where there's none, the way to the shop.
  再来一单 on an order of the last one opens the one that's on with the same goods, found by their names (`linesHere`).

## 哪几天有

A shop's own goods may be had on some days of the week only: the dish of each day at a home kitchen, a cake for
the weekend (T155, 2026-12-25; the rules `src/engine/days.ts`, `items.days`, `0097_days.sql`; `ui/Days.tsx`). A
group buy's goods are all had on its own days, so they have none.

- **Its merchant** taps the days in the good's sheet (哪几天有); none tapped is every day. A day the shop takes no
  booked times on is said there, and so is a plan that lets buyers book less than a week ahead, by which some
  of the days can't be booked. A save that doesn't send `days` (an editor open since before) keeps them.
- **Buyers** see them on the good's tile, its page and its line in the cart ("周二、周四有"; three or more in a row
  as a stretch, "周一至周五有"), and its pickup slip has the first time on one of them. Over the goods of a shop that has any
  such stand the days (a row of them, or the first button in the row of a menu's parts: 店铺的第一屏): the ones a time can be
  booked for, or the next seven where none are. A tap shows what can be
  had that day, remembered while its goods are looked at, and checkout starts on it. A day asked for on home (哪天取)
  finds only what's had then, everywhere it narrows (`onDay` in `src/server/store.ts`).
- **An order** is for a day everything in it is had: checkout offers only those days and says which goods aren't had
  every day; the server checks it again (`when` in `src/engine/order.ts`). An order that keeps its time keeps what it has
  even if the days have changed since, and takes on only what's had then.
- **Goods never had on the same day** make an order each: checkout asks which day's first (`apart`: what goes together,
  the most first), the rest stays in the cart, and the order's page leads on to the next one.
- **Where no times are booked** the days are said, in the cart and at checkout, and the shop and the buyer settle one.

### 每天最多做几份

Where buyers book a time, a shop can say how much of a good it makes for each day (T156, 2026-12-25), and it's counted by the
day an order is **for**, not by the day it's placed: ten pots of soup for Saturday are gone when ten are ordered for
Saturday, and Sunday's ten are still there. Nobody restocks anything.

- **One number and a tick** (每天都有这么多, `ui/Daily.tsx`), in the good's sheet, on the stock sheet and in 一起改: the number is
  for each day. In the table such a good has no `stock` and so much `daily` (`perDay` in `src/engine/days.ts`). One that has both is
  restocked in the mornings (T126), which is what the tick means where no times are booked: there an order has no day.
  A good that was restocked in the mornings before its shop took bookings goes on so until its merchant saves it again. When a
  shop stops taking bookings, each such good has its day's amount there now, and again every morning (`readDailies`).
- **What's counted** (`heldFor`): the orders that stand, by the day of their time; one that's posted needs no time and counts on
  the day it was placed; one the shop wrote down without a time counts for no day. The order being changed is left out.
  It's checked before an order goes in (`dayfull`, with what's left) and again as it does (`roomThatDay`), so two at once
  can't both have the last.
- **Buyers** see 每天 10 份 and, on the good's page, the days with few left or none; checkout offers the days with enough of
  everything for the amounts in the cart, and says which days are short of what. A day that fills up while somebody types is
  said, and the days are read again. A good that's full on every day that can be booked can't be put in the cart.

## 收款对账

A shop's people, helpers too, paste what the bank sent for the e-Transfers that came in, and each
payment is matched to an order (Steve's "继续", 2026-12-12: `src/engine/reconcile.ts`, written by
Codex from card T2; `ui/Payments.tsx` at `/tuan/my/s/<shop>/pay`).

- **What's pasted** is read on the phone and never sent anywhere: the deposit emails (today's layout
  and the earlier one, English or French), their subject lines, rows copied from online banking or a
  CSV, or lines typed by hand. Each notice gives an amount, who sent it, their message, the bank's
  reference (the same email pasted twice counts once) and the shop's order codes found in it.
- **However it's copied** (T218, 2026-12-31). `tests/reconcile-many.test.ts` makes up payments and writes the bank's notices of them in
  the layouts a mailbox or a bank's page gives. Where the reference stood on the line under its label, the word "Number" was
  read as the reference of every one of them, and all after the first went as pasted twice: one payment in seven, and
  nobody was told. A reference has a digit in it now, and may have `CAd1` in it without being a dollar. Money that went to somebody else
  (`Your transfer of … to … was deposited`, a refund, with the order in its message) is never a payment. An order's code is taken out before a
  line is read for money (`$20，7EDCXA` isn't 20.70). A line by hand or WeChat's is its order's own: `已转 32.5`, `18刀`, the sum under the code, or none said.
- **Matching** (`matchNotices`): by the codes first (one payment may pay several orders: it's sure
  when the amount is what they come to together; otherwise it's one to check, and said why), then by
  the amount, and the name where several orders share it. A paid order says so, a cancelled one says
  the money may need to go back, a second payment for one order says it may be paid twice, and one
  that can't be told apart says how many orders share its amount. An order paid for and then changed by weighing (T204) is
  owed only the difference, so that's what a payment is held against (T211).
- **The page** ticks the sure ones and leaves the ones to check unticked; one button marks the
  ticked ones paid, a group buy at a time through the bulk move (`POST /tuan/api/my/offers/<id>/orders`,
  so their buyers' phones are told and each step names who did it), and each turns to 已标过收款
  where it is. The orders come from `GET /tuan/api/my/shops/<slug>/payments`: the shop's orders of
  the last 90 days (3000 at most), what each comes to and where it stands.
- **The way in**: a tile on the merchant's home for each shop, with how many orders wait to be paid
  (a helper's home too), and a link beside 批量操作 on a group buy's orders while some are unpaid.
- **对上收款**, one of the plan's four moments: the sure ones tick themselves one by one, a fifth of a
  second apart, then a till rings, three notes rising (`sold()` in `ui/ding.tsx`, off with the
  merchant's sound switch; with reduced motion the ticks only fade in).

## 销售报表

What came in a day, a week or a month at a time, as a shop admin's sales report (Steve's "继续",
2026-12-12: `src/engine/report.ts`, written by Codex from card T3; `ui/Report.tsx` at
`/tuan/my/s/<shop>/report`). For those who run the shop: its numbers aren't a helper's.

- **Adding up** (`GET /tuan/api/my/shops/<slug>/report?by=day|week|month`): the database adds the
  shop's orders up a Vancouver day (UTC-7) and a way of getting them at a time, from the stretch
  before the report on (`reportDaysOf`); `reportOf` turns those days into 30 days, 12 weeks (from
  Monday) or 12 months, the one now last, set against as many before. What an order comes to is
  what it's owed: less deals and what was given back. The goods (`reportGoodsOf`, 50 at most) are
  counted from the orders that stand in the report's stretches, what the scale said where weighed.
  定制 agreed to are added to both (`customDaysOf`, `customGoodsOf`, T84), on the day of the yes.
- **The page**: the total counts up (at once with reduced motion), with how far it moved from the
  stretch before, the orders, what an order comes to and what's been paid; a bar a stretch, growing
  in one after another, a finger on them (tapped or slid) names one; pickup against delivery; the
  goods, each with a bar of its share of the best; and both as spreadsheets (`periodsCsv`,
  `goodsCsv`, the same rules as the orders' file).
- **代收的税和小费** (T195, 2026-12-26; `Taxes`, `quartersOf`, `TaxPart`): what checkout put on top, which `sales` never
  counts: GST, PST and tips over the stretch, in the sales file a column each, and by calendar quarter where the report goes by
  month, as returns are filed (a quarter whose start isn't in the twelve months is left out). By the day of the order, cancelled ones
  and those given back whole not in it, and a part given back not taken off: the site only adds up, and the page says to ask an accountant. Nothing of it
  shows at a shop that charges none.
- **The way in**: a tile on the merchant's home for each shop.
- **A shop that takes bookings** has what its tables came to there too (台面, above).

### 成本和赚了多少

Whoever runs a group buy knows what came in, and works out what's left of it on paper (Steve's "继续", 2026-12-25, T151;
`src/engine/cost.ts`, `ui/CostSheet.tsx`, a script of its own with its words, `i18n-cost.ts`; `ui/Earned.tsx`).

- **每样的成本**, one sheet for a whole list: what a price unit of each good costs its shop, what that leaves of each, and of the
  group buy, as it's typed. From a group buy's 备货单, from 商品 for the shop's own goods, and from 销售报表 where something sold has none.
  复制进货单 there is what the orders hold, times what it costs.
- **赚了多少**: what the goods with a cost came to, less every deal and refund, less what they cost. Delivery fees, taxes and tips
  aren't in it, nor is 定制. Goods with no cost said are left out on both sides, and the card says how many. In the report it's there for
  the stretch, for each bar (the green part), for each good, and in the goods' file.
- **When a cost counts** (`item_costs`, `0095_costs.sql`): a group buy's good has one, for all of its orders. On a shelf the first counts for
  every order, and one said on a later day for the orders from that day on, unless the merchant ticks that the old one was wrong.
  A good put on another list starts with what the shop last said of that name and unit (a trigger, so every way of adding goods has it).
- **Nobody else is told**: it's a table of its own that no buyer's query reads, and only those with the right to the shop's numbers get
  `costs` or the sheet (`listAt(…, "numbers")`). `tests/cost.test.ts` looks for it in the buyers' pages.
- An example shop's costs are made up, from four to six tenths of each price.

### 订单从哪来

Where each order's buyer came in from (Steve's "继续，按你推荐的", 2026-12-12; `orders.source`,
`0045_source.sql`, `SOURCES` in `src/engine/types.ts`):

- **The phone notes it** (`noteEntry`, `keepSource` in `src/client/api.ts`): a visit to the buyers'
  pages that starts on one of them (not come to from another page of the tool) notes its way in for
  the tab (sessionStorage): a poster's code (`?from=poster`, which the posters' QR codes carry), a
  link from a Xiaohongshu post opened elsewhere (`?from=xhs`, which 发小红书's 复制链接 carries), a
  friend's 拼单 link (`?from=<ref>`), the tool's home, opened in WeChat or Xiaohongshu (their own
  browsers say so in their user agent), or another way; the first that holds. A group buy keeps
  the way it was first come to on this phone (a week), and a new order in it sends that
  (`OrderInput.source`); changing an order leaves it as it was. Nothing about the buyer is in it.
- **The server keeps it** as one of the ways there are, or none (orders from before it have none).
- **The report** (`reportSourcesOf`): the orders that stand in the report's stretches by their
  way in, how many and what they came to, the most first (those from before it, last, as 以前的单);
  the panel shows once one has a way kept.

### 站长 · 增长

The whole tool's growth, for the site's owner only (Steve's "继续", 2026-12-12; Codex from card T7;
`src/engine/growth.ts`, `ui/Growth.tsx` at `/tuan/my/owner/growth`, linked from the owner's panel):

- **Adding up** (`GET /tuan/api/owner/growth?by=week|month`, `growthRowsOf`): the orders that stand,
  in shops past review, a Vancouver day at a time (UTC-7, as the sales report); each buyer (by the
  key of the phone number they gave) on each day they ordered, with the first order that number ever
  placed; the shops made each day; and, as things are now, the shops open, the ones shown and the
  ones that have sold. `growthOf` puts them into 12 weeks or 12 months: a stretch's orders, what
  they came to, buyers, new buyers (whose first order fell in it) and new shops; the same for all 12,
  with the buyers who came back (ordered on two days or more); and 订单从哪来 for the whole tool.
- **Only numbers leave**: no names, phone numbers or keys. Signed out it answers 401, anyone but the
  owner gets `forbidden`, and any other `by` gets `bad`.
- **The page** uses the sales report's bars, change and sources (`Chart`, `Change`, `Sources`).
- **开店** (2026-12-13, Codex from card T11): a stretch's shops that asked (an application, by when
  the shop first asked), were let in (an accepted application by its answer; a shop the owner made,
  by when it was made) and made a first sale (`first_order_at`), and the 12 stretches' totals; 新店 is
  the same count as 开了店. While applications wait, a button to the owner's home to answer them.
  How many people see `/tuan/sell` is in Cloudflare's visitor statistics, not here.

谁在看开店页 (T184; `newcomersOf` in `src/server/store.ts`, `GET /tuan/api/owner/coming`): the two pages for merchants, 开店 and the
halls', over thirty days: how many phones and computers saw them, tried a list there and tapped 免费开店, what brought them
(the picture sent to a friend, T180, and links are `friend`), and how many shops were asked for. It's asked by itself, after the
page: D1's free plan allows fifty questions a request, and 增长 asks nearly that many.

## 帮人开店

Someone wants a shop and doesn't know where to start (T122): the site's owner gets it ready and sends a link, and they take it.

- **Getting it ready** (站长 → 帮人开一家店, `ui/Give.tsx`): its name and what it sells make a shop that waits, seen by nobody
  else. The owner runs it as its merchant would: 今天 says it isn't its owner's yet, with what's still to do (goods, or what
  else it takes; its looks) and the way to send it: a message ready to paste, its link, a code to scan. A list pasted from a
  chat (把接龙搬过来) fills it in a minute. The owner sees when it was opened.
- **The link** is the shop's page with a key (`/tuan/s/<shop>?take=<key>`): the whole of it as buyers will see it
  (`ui/Take.tsx`), where a tap on its goods says that comes later, and 收下这家店 along the bottom. It works for 14 days and for
  one person; a new one stops the last (`src/engine/give.ts`, the `gives` table). The page answers only to its key: without
  it, or on home, in search and in 为你推荐, there's no such shop.
- **Taking it** (`/tuan/my/take/<key>`, `ui/TakeShop.tsx`): they sign in with an email of their own, look its name, link and
  ways to be paid over, and tick the same declaration an application has. In one batch it's theirs, open, and on record as
  accepted, and both get an email.

## 店员账号

A shop's own people add helpers (Steve's "继续", 2026-12-10, as a shop admin's staff accounts:
`src/engine/helpers.ts`, `shop_members.role`, `0042_helpers.sql`: `full` as every account was, or
`helper`).

- **Adding one** (店员, under the shop's details; `POST /tuan/api/my/shops/<slug>/helpers`, kept at
  once): by the email of their changle.ca account, ten a shop, not an account that runs it already.
  Before the field the page says what a helper may do and, in a line of its own, that they see the
  buyers' names, numbers and addresses on the orders. Taken out the same way, and it's over at
  once. Nothing is mailed: the one who adds them tells them to sign in.
- **What a helper may do** (`roleAt` in `src/server/worker.ts` holds each request to it): see the
  orders and sheets of a group buy that's been put up (not one still being written; of its 满减 and
  codes, the ones on its page, not a code handed out by hand), confirm an order, mark it paid and handed over (one at a time or
  together), weigh what's sold by weight, give a parcel's tracking number, read an order's timeline
  (订单动态 names them on what they did). Their phone hears of new orders after those who run the
  shop (`membersOf(…, true)`).
- **What isn't theirs** (every other merchant route asks `runs`, which a helper isn't): cancelling an
  order, answering a problem or giving money back, the group buy's goods, times and state, starting
  one, the shop's page and details, its customers and their notes, coupons, reviews, questions, its
  helpers, pictures. Their home is sent the shop's group buys and what waits to be done, and none of
  its numbers (`shopsOf`); the mail (new orders, the morning's 每日小结) and the word of a question or
  a problem go to those who run the shop alone.
- **On the pages**: a helper has 今天 and 订单 (商家后台, below), and the other places once they're given a
  right that's done there; a group buy's page leaves out what isn't theirs (`page.role`).
- The site's owner saving a shop again (its accounts are replaced by the ones given) leaves its
  helpers, and a helper listed there runs the shop from then on. Helping at a shop doesn't stop an
  account asking for one of its own.

- **How the shop is paid is its owners' to say** (T171, 2026-12-25): 店铺设置 gives a helper what the shop says and how it
  looks; its ways to be paid, the words with them and its taxes stay with those who run it (`payown`; a helper sees them as a
  buyer does). Each change of them is told to everyone who runs the shop, at once on their phones and by mail with what
  buyers see now and whose account made it (`tellPaid`, `paidNotice`), six times a day at most: money sent to somebody
  else's account doesn't come back.
- **A helper who manages the others gives only what they have** (T173, Steve's call, 2026-12-26: 「只能给别人自己有的权限」).
  Each right of 管理店员's own goes both ways; one they haven't got stays as the owner left it, neither given nor taken
  (`given`, the same on the page and in `moveHelper`), and nobody changes their own. Such a page says whose it is
  (`HelpersPage.me`): the rights that aren't theirs are grey, 经理 reads 你有的都给, and their own row has no 权限.
  Whoever runs the shop gives any. Two changes to one helper at once are one after the other (`changeHelper`).

## 店认人，不认邮箱

(T170, 2026-12-25: `src/server/whose.ts`, `0102_whose.sql`.) A shop's people are given by the email of their changle.ca
account, and an account can move to another email. Each row of `shop_members` and `applications` also says whose account it
is (`uid`), from when that account is first here:

- an account that has moved keeps its shops, its helpers' places, its application and its phones' notices: they come along
  the next time it opens the tool;
- whoever signs up with the address it left finds nothing of its. What was there is put aside (`was <email> <uid>`), told
  nothing and shown nowhere but in its shop's list of helpers, till the account it belongs to is back.
- An account that's deleted leaves its shop put aside: the site's owner gives it to somebody, as any shop.

One small question for each account every five minutes, and nothing written unless something has changed.

## 新店

A shop's first 30 days (Steve's "继续", 2026-12-12; Codex from cards T6 and T8):

- **On 商家** (`ui/Shops.tsx`): a shop made in the last 30 days (`HomeShop.since`, its `created_at`,
  against the page's `now`) wears 新店 on its card. With nothing picked or searched, at least one new shop and at
  least three that aren't, the new ones get a row of their own (新开的店), sliding across, before the rest;
  with fewer old ones, the list is left as it is and the new ones are just marked.
- **On its merchant's home** (`Boost` in `ui/Today.tsx`): while it's new, a live shop's panel tells
  those who run it (not its helpers, nor the owner looking in) how many more days 商家 marks it
  新店, with 发海报 next to it; a shop that isn't shown is told buyers can't see 新店, with 去打开
  (its shop page, where 公开展示 is). `MyShop.since` and `MyShop.listed`.

## 卖出第一单

A new shop's first order is cheered once on its merchant's home, and the poster to send to the group
chats is one tap away (Steve's "继续", 2026-12-12: `ui/Cheer.tsx`, `shops.first_order_at`,
`0044_first.sql`; one of the 四个招牌时刻 in the plan, Claude doc「温村好物 升级与赚钱方案」).

- **Kept** when the order goes in (`markFirstOrder`, with the phones told): the shop's time is set
  only when that order is its only one. A shop that sold before this was kept stays null, and so
  never cheers.
- **The push**: the first order's says 「卖出第一单啦 · 本周大米团」 and opens the merchant's home
  (`/tuan/my`) instead of the group buy.
- **The home** (`MyShop.firstAt`; null for helpers): a phone that saw the shop with no order yet
  notes it as waiting (`tuan.cheered.<slug>` in localStorage); once the first order is in, and for a
  week, that phone shows a sheet once: the placed order's tick drawn big, a burst of paper from it,
  「卖出第一单啦！」, and 「发到群里」, which opens the shop's poster. Not in the site owner's view,
  and not in a script's browser (`navigator.webdriver`: the tests say they're a person for the one
  test that checks it).
- **Pictures to send on** (T166, T167; `ui/flyers.ts` says what's on each, `ui/flyer.ts` draws it):
  one good, a group buy or a shop as a ticket on the shop's color. On the part that's kept, what
  there is to have: one good's photo, or up to four with their names and prices over them; where few
  have a photo, a list of names and prices (under the shop's cover, if it has one), with the phone's
  own little picture of each (`ui/standin.ts`); a place that's booked or makes to order lists that.
  Stuck on it, a seal: a good's price (what it was struck through above it), when a group buy closes
  or opens, a shop's stars. On the stub: whose it is, where it's picked up, what day's prices these
  are, and a code that opens its page (`?from=friend` or `?from=poster`, which the site's product
  numbers count as where a visit came from). An example shop's says it's one. It's a JPEG, a few
  hundred KB.
  - Whoever found it has it behind 分享, at the top of a good's, an open group buy's and a shop's
    page (`ui/ShareDoor.tsx`, `ui/ShareSheet.tsx`): the phone sends the picture or the link, a
    computer saves the one and copies the other, and in WeChat, where a picture goes out with a long
    press, there's the link to copy. An order's invitation (拼单) opens the same, that buyer's own
    link in the code.
  - Its shop has it as its posters (`ui/PosterView.tsx`): the shop's or the group buy's, and with a
    tap on one of the goods along the top, that one's alone, its options together at the lowest
    price (「起」).
  - 发小红书's pictures and the owner's weekly picks are the same without the code, the shop's address
    as words to type in its place (`xhsFlyer` in `ui/XhsSheet.tsx`).
  - `ui/brush.ts` has what every picture here is drawn with (receipts, labels, signs too), and
    `src/engine/breaks.ts` where their lines may end: between two words of Chinese where the phone
    knows them, never before a comma. `ui/poster.ts` keeps the week's cover, the sign for a door and
    the tables' codes.

## 我到了

A pickup's buyer, at the pickup point, says so with one tap, as a ride app's "I'm here" (Steve's
"继续", 2026-12-12: `src/engine/here.ts`, `orders.here_at` and `here_note`, `0043_here.sql`).

- **The buyer** (`ui/Here.tsx` on the order's page): the panel shows once the goods can be picked up
  (a group buy's goods are in; an order from a shop's own goods is confirmed), or while a time it
  booked is near (two hours either side); never for a delivery, a cancelled order or one in their
  hands. One big button, and a line on how to find them if they like (40 characters). Pressed, it
  says the shop knows, how long ago, and lets them say it again after two minutes.
- **The shop** (`POST /tuan/api/orders/<code>/here`, with the phone's last four as ever): the phones
  of its people that asked to be told ring at once, helpers' too (`urgency: high`), with who it is and
  their line; a tap opens the group buy's orders at that order's pickup sheet. Pressed again within
  two minutes with the same line, nothing rings (the line is kept either way). A step goes in the
  order's timeline (订单动态) each time it rings.
- **The list** (`ui/MyOffer.tsx`): a buyer who said so in the last three hours and isn't handed over
  yet goes to the top, the one who came first first, ringed in green, with how long they've waited
  and their line; the open page says so with a sound when one comes. Handed over, the order goes back
  to its place.

## 订单动态

As Shopify's order timeline (Steve's "继续", 2026-12-10; `src/engine/timeline.ts`, `order_steps`,
`0038_order_steps.sql`). What happens to an order is kept as it happens, with when and who did it: its
buyer (placed, changed, cancelled, a review, a problem raised) or one of the shop's people by name
(confirmed, paid or not after all, handed over or sent or not after all, a tracking number, weighed,
cancelled, a problem answered with what was given back, settled); a move that changes nothing keeps
nothing, a move from many orders at once keeps one for each, and a confirm pressed on a notification
is kept as that phone's account's. The shop's people read it from the order's card (订单动态, a
cancelled order's too; `GET /tuan/api/my/orders/<code>/steps`): the oldest first, the buyer's steps
ringed and the shop's filled. An order from before steps were kept says what it still knows of
itself: when it was placed, paid for and handed over, without a name. Buyers don't see it.

## 店铺公告

As a shop's announcement bar (Steve's "继续", 2026-12-10; `src/engine/announce.ts`, `shops.notice`,
`0039_announce.sql`). In its details (`/tuan/my/s/<shop>`, the first block) a shop's people hang a line
or two (120 characters at most: "本周六休息，周日照常接单。") with a last day if they like (a day from
today to a year on, Vancouver's; none: until they take it down), and see it as buyers will. It shows
at the top of the shop's page and of each of its group buys' (`ShopCard.notice`, only while it hangs:
through its last day), amber with a megaphone. Its people still read one whose day has passed
(`MyShopPage.notice`), unticked, its words kept to hang again. Saved with the rest of the shop
(`{ notice: { text, until } | null }`; left out, it stays as it is); one that doesn't hold is `notice` (400).

## 袋子标签

One label for each order, to stick on its bag (T142; `ui/LabelSheet.tsx`, `ui/labels.ts`, `src/engine/labels.ts`), as Shopify
prints packing slips. 打印标签 is on the 分拣单 (one pickup point's orders, or all of them) and among a group buy's tools: only
what's still to hand over. On a label: the order's number as large as it goes, whose it is and the last four of their phone
(never more: a bag stands where anyone reads it), what's still owed or that it's paid, where and when it goes (a delivery's
address), what's in the bag (a 套餐, each thing in it) and what the buyer wrote. Black on white. Three papers, the one picked
kept on this phone: sheets of ten 2 by 4 inch labels (Avery 5163, 8163 and the like; a sheet partly used can be finished),
the same on plain paper to cut apart, and a label printer's 4 by 6 inches, one to a page. All of it is drawn on the phone or
the computer and saved as a PDF (`client/pdf.ts`, whose pages can be any size); in WeChat, which keeps no files, a page at a
time as a picture. `PrintPages` (`ui/PosterView.tsx`) does the pages, the PDF and the way to send it, for 桌码's codes too. An order several
people filled (一起点) has a label for each of them, with whose order it's in.

## 送货路线

A round of deliveries (T115, 2026-12-23, after Shopify's Local Delivery): 订单 says how many there are to bring and leads to
送货 (`ui/Run.tsx`, `i18n-run.ts`), for whoever may handle orders, helpers too.

* **Which, and in what order.** What's agreed to, not mailed, its goods in and for today or for no day in particular is
  ticked already; the rest is under it, a tap away. The order is worked out here (`src/engine/route.ts`) from about where
  each door is, which its postal code's first three characters say (`src/engine/fsa.ts`: 174 areas from
  [GeoNames](https://www.geonames.org), CC BY 4.0, by way of npm's zipcodes-plus, some moved to where people live), or the
  city it names. No address goes to a map service for it. Times that were booked are kept to; the bridges count (between
  Richmond, the city, the North Shore and south of the Fraser); it starts from the shop's own pickup points, whichever one
  is picked. An address that says nothing of where it is comes last, and is marked. By hand: a row is dragged by its
  handle, or moved with the arrows (`ui/arrange.ts`). The small picture over the list is a sketch, no map (`sketchOf`).
* **On the road** (`src/engine/run.ts`, `src/server/runs.ts`, `migrations/0083_runs.sql`): one door at a time, with its
  address, note, goods and what's to be paid; the phone's own map, calling and texting; and one button, 送到了, which hands
  the order over and marks its money taken in the same tap (a price that changed meanwhile is said first). Nobody in: last
  of the round, or another day. Any door can be gone to first, and what's done can be taken back. 25 doors at most; over
  with the last one, when the driver says so, or after 14 hours by itself. Several people may each be on one of their own;
  nobody's door is in two.
* **定制 goes along** (T118, `migrations/0084_run_customs.sql`): what was made to order and is to be brought is on the list
  with the goods once it's ready, or its day is here (`customDue` in `src/engine/custom.ts`); one still being made says so
  and isn't ticked. In a round it goes by `c:<code>`, the name its phones are kept under. At the door what's left of its
  price is taken and it's theirs, in one tap; its pictures are a tap away. Whoever asked for it sees the van on its page and
  in the cart, and hears, as with an order.
* **Whoever waits** sees how many doors are before theirs: on the ticket (a road with the van on it, `Ticket.tsx` `Road`),
  in the cart and in 我的. With alerts on, their phone hears three times at most: off we go, you're next, and a door that
  was put last is next again. Nobody sees whose the other doors are, or where.
* **No signal**: what's done is kept on the phone (`api-run.ts`, `localStorage` `tuan.run.<round>`: order codes and cents)
  and sent, in the order it was done, once there is.
* **An example shop's** is played on the phone: six made-up deliveries to Burnaby's libraries, city hall and the like
  (`sampleDrops`), nothing sent.
* Rounds are deleted after 60 days (`expireRuns`), an account's name with the account.

## 休息几天

A shop says once which days it's away (T112, 2026-12-22, `src/engine/away.ts`, `0080_away.sql`): under 店铺 any day, and on
今天 from ten days before Christmas, New Year and Lunar New Year, which asks once a holiday on a phone. Two days (both
off, Vancouver's; 120 at most, from today to 180 days ahead) and a line for customers if they like.

* **All it does by the day keeps to them**: its own goods (nothing can be ordered, or, with times to book, those days
  have none and the ones after can be booked meanwhile), 在线预约, 排队 and 定制 (which adds the days it needs to make
  something). A group buy goes by its own times. What's ordered or booked for those days already stands: the sheet
  says how much that is before they're set, and how many orders with no time of their own are still to be picked up.
* **It's said**, from two weeks before: at the top of its page, its goods, its booking, line and 定制 pages, and on the
  ticket of an order with no time of its own; while it's on, its card on 商家 says until when and stands after the open shops,
  and its goods aren't in 限时特价, 为你推荐, 全部商品 or the search.
* **Open again by itself** the day after the last, with nothing to switch on. Away three days or more, its people's phones
  hear on the last afternoon that it's tomorrow, in time to take one more (`remindBack`, once a day at 16:00).

## 每日小结

A shop's people can have yesterday's business mailed to them each morning (Steve's "继续",
2026-12-03): a tick in 装修店铺 ("每日小结邮件"), off unless they turn it on (`shops.summary`,
`0022_summary.sql`). From 8 on Vancouver's clock, the ten-minute timer (`sendSummaries` in
`src/server/notify.ts`) sends each shop that asked and hasn't had today's (`shops.summary_day`) one
mail in both languages (`summaryNotice` in `src/engine/notice.ts`, from the shop's pulse): yesterday's
orders and takings, the last seven days', what's waiting (to confirm, unpaid, to hand over), what's
running low, the best sellers of 30 days, and how to turn it off. No phone numbers or addresses. A
quiet day (no order yesterday, nothing waiting, nothing low) sends nothing. It goes to the shop's
first two accounts and uses at most 15 of the day's 60 mails, after the orders' and the reviews'.

## 开店

A page for whoever might open a shop here, at `/tuan/sell` (Steve's "继续", 2026-12-13; `ui/Sell.tsx`):
what it is, the tool at work in three short films, the three steps, what comes with a shop, the
money (no cut, paid straight to the merchant, free to open now), questions, and the way in
(`/tuan/my/apply`), which also follows the page down once the first one has gone by. Home's call to
merchants (看看怎么开店) and the line under a shop's and a group buy's page lead here.

- **先试试** (T121): right under the first button, a box for the list they sell from in their group chat. Pasted, it's a
  shop on a phone, before any sign-up: its goods (each a little picture of the phone's own until there's a photo), when it
  closes, where it's picked up (`ui/TryList.tsx`, by the rules of 把接龙搬过来, fetched when the box is touched). 就用这几样
  开店 goes on to the application and keeps the list on this phone for a month (`src/client/list.ts`): the ways to sell say
  it's here, and the first empty editor opens with it, once by itself. A price list that's a file does the same (T190).
- **Its own script and words**: `main.tsx` loads it only at `/tuan/sell`, with its words
  (`src/client/i18n-sell.ts`, checked by `tests/design.test.mjs` like the other two lists), so no
  other page downloads them.
- **The films** are the demo films (`demo/`, `npm run demo` and `npm run demo -- en`) made small for
  phones (720×1280, H.264, about a megabyte each) with their first pictures, in `src/client/media/`:
  the reader's language's, one at a time, nothing downloaded before one is played. The build copies
  them to `/tuan/assets/media/` with a hash in each name (esbuild's `file` loader). A phone plays a
  film a piece at a time, which plain files can't answer, so those addresses go to the Worker
  (`run_worker_first`), which answers the piece asked for (`src/server/media.ts`: 206, a year in the
  phone's cache); the service worker leaves them alone. To change a film: film it again, then
  `npm run demo -- small` (demo/README.md) makes the page's copies and the picture each shows until it's played.
- **A post it made** (T185): under the films, the example kitchen's own nine pictures from 发朋友圈, in one
  (`media/post-*.jpg`, fetched once it's near), with its code to scan. What comes with a shop starts with the five things
  everybody asks about; the rest is behind 还有 6 样.
- **For search and links sent on**: search engines may list it (and the sitemap does), its title and
  line are in both languages, and a link to it shows `/tuan/share/sell.jpg` (`src/client/share/`).
- **发给开店的朋友** (T180, `ui/SellShare.tsx`, `openFlyer` in `ui/flyers.ts`): both pages for merchants, this one and the halls',
  go out as a picture, from the round button at their top and from a line at their end: what opening a shop costs and what
  it does, set out as a shop's price list ("开店 $0 · 每单抽成 $0 · 顾客付的钱 直接到你手里"), and a code that opens the page to try it.
  Its words are in `i18n-refer.ts`; everything on it is something the tool keeps. Sent on, it counts as a share of `sell`.

## 台球厅的页

`/tuan/hall` (T94), to send to somebody who runs a billiards hall, a KTV, a board game café, a salon:
what 在线预约, 排队等位, 店里的大屏, 台面 and 桌码 do for such a place, told as one evening there
(`src/client/ui/Hall.tsx`, a script of its own with its words in `src/client/i18n-hall.ts`, as 开店).

- **The hall** is one drawing (SVG, seen from above) that stays on screen while the evening goes by
  under it, beside it from 900 px. `EVENING` says how it stands at each part: which tables are on,
  kept or free, who waits at the door, the number on the wall, two Cokes going to table 3. A part's
  words reaching the middle of what's under the hall set it (`IntersectionObserver`), so scrolling
  back up turns the clock back. The games are three shots over and over (`GAMES`), each table
  somewhere else in its own; scrolled past they stop, and with reduced motion nothing moves.
- **What's shown at each part** is drawn small from what the tool really shows then. The sums are the
  tool's: 2 h 20 min at $18 an hour in half hours is 2.5 h, $45, and two Cokes at $2.50 make $50.
- **自己点点看** leads into the example hall (the first example shop on 商家 that takes bookings by the
  table): as a guest, at the desk (`?look=`), at a table and on the wall. `/tuan/s/<example>/table`
  goes to one of its tables somebody plays at, since a table's address has the few characters its
  codes were made with; a real shop has no such address.
- **For search and links sent on**, as 开店: `HALL_TITLE` and `HALL_LINE` in `worker.ts`,
  `/tuan/share/hall.jpg`. A card on 开店 leads here, and a line at the end leads back.

## 热门 15

What stands at the front of 为你推荐, home's first row (Steve, 2026-12-21; free since 2026-12-22, "等以后盈利了再做收钱的";
a row of its own over 为你推荐 for a few hours, one with it since 2026-12-23, after Steve's 「把为你推荐放在最上面，因为以后
这个是用来给vip做推广的」): three best sellers and twelve places merchants put their goods in, a day at a time. The rules and
their numbers: `src/engine/top.ts`; what's kept and counted: `src/server/top.ts` (tables in `migrations/0082_top.sql`);
on home: `ui/Top.tsx`; the merchant's page: `ui/MyTop.tsx` at `/tuan/my/s/<shop>/top` (推广商品, from 商品), whose first side
is this, **推上首页**; the other is 类似商品, below.

- **What sold best**: what the most different people bought in the last 30 days, by phone number, counted by the cron
  (`countBest`): each hour there's been an order, and once a day once a month holds more than 500 of them (counting reads
  each order some twenty times over). One person buying ten times is one; three people at the least; orders called off, example shops'
  and those placed by the shop's own people don't count (`orders.own`, set as an order goes in). One that's sold out,
  not taking orders or without a picture stands aside for the next. Up to three lead the row, each with its place on a
  medal and how many bought it.
- **What's promoted** comes next: twelve places a day, each marked 推广 beside its shop's name (as an example shop's goods are
  marked 示例, in every row on home: `asideOf`). Any shop shown on home takes them up to 14 days ahead (today the
  first), two goods a shop a day, only goods with a picture that can be had. Nine are anybody's; three are kept for
  members, who may use three a month when a day is full; what's left on the day itself is anybody's. A place is taken
  in the statement that counts them, so two merchants can't both have the last.
- **Everybody in turn**: each phone has an order of its own, a new one each day (`shuffled`), so nobody is always last.
- **休息几天**: what a shop sells any day isn't at the front while it's away, and its days off can't be picked for it. A
  group buy goes by its own times.
- **What came of it**: seen (on the screen for a second), opened, and orders within a day of opening it
  (`promo_sales`: the order says what in it was opened from there, `OrderInput.top`), for the last 30 days, on the
  merchant's page. What comes after the front is counted for nobody.
- **今天 says how it went** (T183; `ui/PromoNews.tsx`, `GET /tuan/api/my/shops/<slug>/promoted`, `promoNews` in
  `src/server/top.ts`): each good that was at the front, or under goods like it, yesterday, with that whole day's numbers, or
  since today, with today's so far; till when it's there; and once it has ended, 再放几天, which opens 推广商品 with it chosen
  (`?good=`). A shop that sells and has had nothing there for two weeks is told how many places home has left, and may say
  先不用, which this phone keeps for two weeks. Asked for once the page is drawn, by a script of its own.
- Charging for a place, and members' free days carrying over to the next month, wait until the site earns. What a place is to
  cost then is `COSTS` in `src/engine/top.ts` (home's: Steve, 2026-12-21; under similar goods, 2026-12-30), and the merchant's
  page says it beside 现在免费, and that they'll be told before it starts.

## 类似商品

At the foot of a good's own page, after its shop's other goods (Steve, 2026-12-25: 「在一个商品下面会有一个类似商品为你推荐，下面
会有6个产品，4个是客户充了钱推广的产品标明promoted真的类似的优先排前面，2个是真的类似的没有充钱的」): six of other shops' goods, two
by two (`ui/Near.tsx`, a script of its own, asked for as somebody gets near the foot; `GET /tuan/api/offers/<id>/goods/<good>/near`,
`src/server/near.ts`). Free for now, like 热门 15. Whoever comes by a merchant's own link sees it too (Steve, 2026-12-30).

- **Four promoted**, each marked 推广: those really like the good first, and among those as like it as each other a new order
  each time, so whoever promotes there takes turns; two of one shop's at the most while others have some. **Then two nobody
  promotes**, the likest first, and more of them where there aren't four promoted. A promoted good that has no place under this
  one just now isn't shown among those: it would pass for one nobody promotes.
- **What's like what** (`src/engine/near.ts`) is read off a good's name: the thing it is (水饺), its family (馄饨), its aisle (包子,
  葱油饼), in Chinese, simplified or traditional, or English; else a shelf of the same name at the same kind of shop. The thing is
  the last a name says before what's in it, made things before what they're made of: 番茄牛腩面 is noodles. `tests/near.test.ts`
  has some 250 names as shops here give them. Where nothing there is really like it, the row is called 为你推荐 and not 类似商品.
- **A merchant** puts a good there from 推广商品 → 放在类似商品下 (`/tuan/my/s/<shop>/top?at=near`): which good, which days up to 14
  ahead, three goods a shop a day; how often it was seen and opened there and the orders that came of it within a day are on the
  same page. Kept in tables of its own (`near_promos`, `near_sales`: `migrations/0103_near.sql`) by the same code as home's.
- Only what can be had now, at shops shown on the site. Its own shop's goods aren't among them. Under an example shop's good
  stand the other examples', four of them as if they were promoted, and a line says so; never under a real one's.
- **At an example shop** (T176) whoever looks round its back office finds 推广商品 too, both sides of it, with numbers made up
  (`sampleOf` in `src/server/top.ts`; the page says that they are): a good can be put there and taken down, on that page alone;
  the server takes nothing for an example. The page for merchants (`/tuan/sell`) says that goods can be promoted.
- **站长 sees them all** (T179): 推广中的商品 on the owner's page (`ui/Promos.tsx`, `GET /tuan/api/owner/promos`, `promosPage`) has
  every good a shop has in either place from today on, how many of home's twelve are taken today, how often each was seen
  and opened there and the orders that came of it in thirty days, and 拿下来, which takes all its days from today on.

## 每周好物合集

The week's group buys and new shops as one Xiaohongshu post, for the site's owner (Steve's "继续",
2026-12-13; Codex from card T10; `src/engine/weekly.ts`, `ui/Weekly.tsx` at `/tuan/my/owner/weekly`,
linked from the owner's panel). Steve posts it once a week, and every shop in it gets seen.

- **The picks** (`weeklyPicks`, from home's data): group buys taking orders, the soonest to close
  first, then those opening within seven days; two a shop, eight in all; then the week's new shops
  that have no group buy in it.
- **The pictures**: a cover (`drawCover`: 本周温村好物, the week's dates, how many shops and group buys,
  four of their pictures) and each pick's poster without its code (as 发小红书's), drawn one at a time;
  saved one by one, or all at once where the phone can share files.
- **The words** (`weeklyPost`): a title that fits, a line a group buy (its shop, its title, when it
  closes or opens, its cities), the new shops, where to find them, and the tags; through `xhsText`
  and `citiesOf` as 发小红书's, so no address, link or contact goes out. Editable before copying.

## 发朋友圈

A micro shop sells in WeChat's Moments more than anywhere, and what works there is nine pictures: each good with its price, and a
code in the middle. By hand that's an evening. (T181; `src/engine/moments.ts`, `ui/Moments.tsx`, `ui/squares.ts`.) 发朋友圈 stands
beside 海报 on a group buy's page, in 开团了's sheet, and on the shop's card under 店铺:

- **The pictures** are square, as Moments shows them side by side, and there are always as many as fill their rows: three, four
  (two by two), six or nine. First the goods, eight at the most, those with a photo first, each with its name and its price on a
  tag of the shop's colour; the code is the middle one of nine, else the last. What's left over is filled by the goods' other
  photos and the shop's album, then a price list, then 怎么买 (`cellsOf`). A hall's say 预约 where a shop's say 下单.
- **Which goods** are on it is chosen under it, one tap each; only what's new is drawn again. An example shop's pictures say it's
  an example.
- **The words** name five of them, how many more there are, when it closes, where it's had, and the address (`postText`). They
  follow what's chosen until the merchant writes their own.
- **Out**: a phone's browser sends them all at once, numbered in their order (its share sheet saves them to the album too); a
  computer keeps them one after another; WeChat's own browser can do neither, so there each is saved with a long press, and a
  line says how to have them all at once.

All of it is drawn on the phone; nothing goes to a server, and no AI has a part in it. The code's visits count as 海报's (`from=poster`).

On the shop's card 装修店铺 now stands beside 看店铺主页, so its four tiles are the four ways to send people there.

## 发小红书

A group buy or a shop as a Xiaohongshu post, ready to go (Steve's "继续", 2026-12-13; Codex from card
T9; `src/engine/xhs.ts`, `ui/XhsSheet.tsx`). 发小红书 sits next to 海报 on a group buy's page, in its
send-on sheet, and on a shop's panel on the merchant's home.

- **The picture**: the ticket the shop sends on (`flyers.ts`) without its code (`xhsFlyer`: Xiaohongshu
  holds back posts with one), the shop's address as words to type on its stub instead (searching
  温村好物 found nothing: Steve, 2026-12-13), and of its places only their areas.
- **The words** (`xhsPost`): a title that fits Xiaohongshu's 20 characters (the shop and the group buy,
  else the group buy, else cut with "…"; a shop's says its kind and its first pickup city), and the
  text: its line, the goods (six, then how many more), when it closes (or 随时都能订), how to get it
  (pickup by city only, delivery, mail), where to find it, and up to eight tags (its kind, group buys,
  its cities, 温哥华 大温 温村好物). Only city words come from the places (`citiesOf`: 14 Greater
  Vancouver cities, English or Chinese, the more particular first); links, domains, emails, phone
  numbers and WeChat IDs typed into names are taken out (`xhsText`). Both fields can be changed before
  they're copied, and 复制链接 copies the link with `?from=xhs`.

## On the home screen

It installs as an app (Steve's "继续", 2026-12-03). The page names its app for a phone's home screen
(`src/client/manifest.webmanifest`: 温村好物 Van Finds, white, standalone, the scope /tuan/, two
shortcuts, 我的订单 and 我的团; iOS reads its own tags in `index.html`), with icons drawn from the
tab's mark by `scripts/icons.mjs` (any, maskable and the iPhone's, in `src/client/icons/`).
A service worker (`src/client/sw.js`, written into the build by `scripts/build.mjs` with its files
and a version from them) keeps the page and what it first loads when it's put in place, a set for
each version; scripts, styles and fonts come from what's kept (their names change with them); a page
comes from the network with a copy kept (30), and with no network from the copy, else the page kept
first; an order's page reads its order from the network with a copy kept (the last 20 opened, each
with the four digits that opened it), and with no network from the copy, for those digits only,
marked so the page says "没有网络：这是上次打开时的样子" in place of 实时更新. So an order and its
pickup code open at a pickup point with no signal. Nothing else is kept: the rest of the API and the
merchant's pages always ask the network.
我的 offers to put it on the home screen (`ui/install.tsx`): where the browser offers it (Chrome on
Android, and on computers) a button, kept from the browser's own bar over the page; on an iPhone, how
it's done there (below). Not in WeChat, not once it's there, not once turned down (`tuan.install`).

**How, taught where it's wanted** (T116, `ui/InstallSheet.tsx`, its words in `i18n-install.ts`; Steve,
2026-12-23, on an iPhone where the bell had only told him to go and look under 我的). An iPhone can be
told of things only by an app on its home screen, so there every bell opens this sheet:

- **The taps, by the Safari it's open in** (`browserOf`, `TAPS` in `src/engine/install.ts`, tested in
  `tests/install.test.ts`): iOS 27 keeps Share in the page menu at the left end of the address, iOS 26
  behind the three dots, before that it was in the bar; an iPad and the other browsers there have their
  own first tap. Safari says which it is by `Version/` (the phone's own number stops at 18). Inside
  another app or 微信 nothing can be put anywhere: the sheet is the way out to the phone's own browser.
- **What the phone calls them**: its buttons speak the phone's language (`phoneWords`), not the page's,
  and each is drawn beside its name as it looks. As Apple's own simulator showed them: put the label
  `ios-tuan` on a pull request, and in it a finger signs in, taps 教我 and does what the sheet says word
  for word, then opens the app from its icon (`scripts/ios`, `.github/workflows/tuan-ios.yml`: pictures of
  every step, on iOS 27 and 26). Do that whenever these words change, and when a new iOS comes out.
- **Read at one glance**, as Safari's menus cover the page while it's done: a small phone plays the taps
  over and over (one tapped shows its own and stays), and an arrow at the sheet's foot points at the
  button to begin with, which is right under it. With Safari's bar drawn in its buttons aren't there:
  that's the first tap then (the page is taller than `100svh`), and once they're back the arrow has moved.
- **今天 asks for the bell** (`ui/BellCard.tsx`), once, at the top, for a shop that sells something: one
  tap where the phone can be told, taught where it can't be yet, and 还差一步 when it's opened from the
  home screen. Gone once it's on or turned down (`tuan.bell`); the bell over the orders stays.
- **The back office is an app of its own** (`my.webmanifest`, 温村好物商家, the mark by day): put there
  from a merchant's page, it opens on 今天. An iPhone shows what's outside an app's scope in a browser of
  its own, and signing in is at `/signin`: an iPhone's manifests (`-ios`, made by the build) hold all of
  changle.ca.
- **The app on an iPhone isn't Safari** (T233, T236, T239, 2027-01-01). It has no downloads: a table, a poster or a label's PDF used to
  turn the whole page into one with a file's name on it and no way back. It prints nothing but empty sheets. And a link to a day for
  the calendar once did nothing there. So there (`downloads` in `src/client/i18n.ts`): what's kept goes by the phone's own sheet, into 照片,
  文件 or a chat (`src/client/save.ts`, `ui/Keep.tsx`); a list for the wall is a PDF, which that sheet prints; and the calendar is given the day as a
  file the page has made, which puts it over the page as Safari does (`ui/ToCalendar.tsx`). A code for signing in that's in the mail is
  still asked for when they're back, though the phone may have opened the page afresh (`ui/SignIn.tsx`, ten minutes).
  `tests/e2e/installed.spec.ts`; and on a simulated iPhone a finger tries each way there is (`scripts/ios/plays/ways.mjs`) and walks through the
  app as it is (`plays/app.mjs`): `ios-plays: ways app` in a pull request's text, and the label `ios-tuan-hand`.

The browser tests keep the service worker out (`serviceWorkers: "block"`) except in
`tests/e2e/app.spec.ts`, which opens an order, turns the network off and opens it again (Chromium:
Playwright's WebKit can't reload a page with no network).

## 手机推送

A phone can be told with its screen locked (Steve's "继续", 2026-12-03): a merchant's of each new
order in their shops (锁屏通知, beside 提醒音 over the orders and on the home), a buyer's of where
their order stands (通知我, beside 实时更新 on its page): confirmed, paid, the goods in (once, with
where and when), posted (a tracking number given), cancelled by the merchant. Web Push, as every
browser takes it: Chrome and Firefox anywhere, Safari on a Mac, and an iPhone once the app is on its
home screen (iOS 16.4 and later; in Safari the bell teaches how to put it there: On the home screen,
above). Not in WeChat, where it says how to get out.

- **The Worker's own key pair** (VAPID, RFC 8292; `src/server/push.ts`) is made the first time it's
  needed and kept in the database (`push_keys`, `0023_push.sql`): nothing to set on Cloudflare. Only
  its public half leaves (`GET /tuan/api/push`), which phones subscribe with; each push is signed
  with the private half for its push service, for twelve hours.
- **Each message is encrypted for its phone alone** (RFC 8291, one aes128gcm record), so the push
  service carries it unread; `tests/push.test.ts` makes the RFC's own example from its keys, byte
  for byte, and checks each step on the way.
- **The phones that asked** (`push_subs`): a merchant's by account (`POST /tuan/api/my/push`), a
  buyer's by order, opened with its four digits as the order is (`POST /tuan/api/orders/<code>/push`);
  only the push services of the browsers there are are written to (`readSub` in
  `src/engine/push.ts`). Five phones an order, ten an account, thirty orders a phone, the newest
  kept. A phone its service says is gone (404, 410) is let go.
- **What a phone is told** (`newOrderMessage`, `orderMessage`), in the language it asked in: a lock
  screen can be read by anyone near, so never a buyer's name, phone or address (the order's number,
  what it comes to, how it goes). At most 40 phones at once (a request may make only 50 of its
  own on the free plan). The service worker shows it (`push` in `src/client/sw.js`, an order's
  newest replacing its last, with the white badge from `scripts/icons.mjs` in Android's status bar);
  a tap opens its page, in the app's window if one is open.
- **How many wait, on the icon** (T117): put on a home screen or a dock, the back office's icon has the number of
  orders, bookings and things to make that wait for this merchant's word, at all their shops: said by its pages each
  time they've counted (`src/client/waiting.ts`), and one more by the service worker for each push that brings one while
  no page is open (a message's `w`). Only where the phone has a place for it, which an iPhone does once it may notify.
- **早上一条** (T119, `src/engine/morning.ts`, `src/server/morning.ts`, `0085_morning.sql`): a phone that hears of new orders
  hears once a day, from eight in the morning, what's due that day at the shops its owner works for: how much there is to
  hand over (orders with a time today, deliveries whose goods are in, 定制), bookings and the first of them, group buys
  that close, and what waits to be confirmed; numbers and times, nobody's name. A day with nothing in it says nothing.
  The timer takes six accounts a run between eight and ten, all their shops in one go. On with the alerts, and theirs to
  turn off by itself under 店铺 (`push_subs.morning`, for that phone alone).
- **On the phone** (`ui/push.tsx`): turned on from a tap (the phone's permission first, straight from
  the tap: Safari asks only then), the subscription made with the Worker's key (made again if it was
  made with another), the Worker told; what it asked for is kept on the phone (`tuan.push`) and
  counts as on only while the browser still has the subscription and the permission. Off tells the
  Worker and leaves the subscription (the phone may be told of other things).
- **All of a phone's orders at once** (订单通知 on 我的, Steve's "继续" that evening): the orders under
  way on the phone are asked for in one go (`POST /tuan/api/orders/push`, each with its four
  digits, as 我的 reads them; a wrong one is left out and counted), and each order placed later
  joins by itself as its page opens (the phone said yes before), unless that one was turned off by
  itself on its page (`tuan.push`: `all`, `off`).
- **确认订单 from the notification**: a merchant's new order has a button where the phone shows
  buttons (Android, computers; not an iPhone): pressed, the service worker sends the pass the push
  carried (`actPass`: which order, whose account, three days, signed with a key made from the
  Worker's own) to `POST /tuan/api/push/act`, which confirms it as its page would (its buyer's
  phones told) if that account still runs the shop, and the notification says what came of it
  (已确认, or already confirmed, or cancelled). No session is in the service worker: the pass is all
  it has, and it travelled encrypted for that phone alone.
- **收藏提醒, the goods a phone keeps** (Steve's "都要", 2026-12-03): turned on under 收藏的商品 on
  我的, every good kept there is asked for (`POST /tuan/api/goods/push`, at most 60 a phone, the
  newest kept; `0024_push_goods.sql` adds the kind `good` and what it cost and whether it could be
  had when last looked at), and each good kept or let go later on its page joins or leaves by
  itself. The timer (`tellKeepers` in `src/server/push.ts`, every ten minutes, after the mail) looks
  at 80 kept goods a run, the ones looked at longest ago first: a good that costs less than it did
  (a 限时特价's price too, with the time it has left), or can be had again after it couldn't, is told
  once (`keptMessage`), to ten phones a run at most and one push a phone (the rest wait for the
  next run, first in line); a good no longer up anywhere is let go.
  The price it's told from then on is the lowest it was told of, so a sale that ends and starts
  again isn't told twice.
- **上新提醒, the shops a phone keeps** (Steve's "继续", 2026-12-04): turned on under 收藏的店 on 我的,
  every shop kept there is asked for (`POST /tuan/api/shops/push`, the live ones, 30 a phone, as
  many as it keeps; `0025_push_shops.sql` adds the kind `shop` and from when it's to be told), and
  each shop kept or let go later (its page's heart, home's card) joins or leaves by itself. The
  timer (`tellShopKeepers`, after the kept goods) looks at 80 a run, the longest waiting first: a
  group buy opened there since the phone was last told (still taking orders), or goods of the
  shop's own added (that can be had), are told once (`shopNewsMessage`: the group buy, or the first
  two goods and how many), one shop a phone a run; then from just after the newest of it. A shop
  that's gone lets its phones go.
- **By day only**: 收藏提醒 and 上新提醒 are looked at from 9 in the morning to 9 at night on
  Vancouver's clock (`byDay`); what comes in the night is told in the morning. An order's news goes
  at once, any hour.
- **Tests**: the unit tests send to a stand-in push service (`PUSH_SINK`, the stand-in rooms server
  in `vitest.config.ts`, whose host `push.test` only they may give) and open each push as the phone
  would. A browser's real subscription can't be made in the browser tests (no push service there):
  they check the bells and what an iPhone in Safari is told.
