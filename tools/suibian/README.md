# 随便 · Whatever's Fine

"Where should we eat?" "Whatever's fine." A tool on [changle.ca](https://changle.ca), at
[changle.ca/eat](https://changle.ca/eat), that lets a group of friends in Vancouver pick a
restaurant together in a few minutes, each on their own phone.
Why it works the way it does: [DESIGN.md](DESIGN.md). Picking it up? The current state, commands
and settings: [HANDOFF.md](HANDOFF.md).

This folder is **v1**: "now" tables (everyone together, deciding live). It is its own Cloudflare
Worker (`suibian`), separate from 到此一游, and shares no code or storage with it.

**How it looks** (redrawn 2026-12-21, one idea from start to finish: a lazy Susan seen from above). The home page
is a table with eight dishes and 开一桌 in the middle; at the table the QR code is in the middle and everyone sits
around it; while it searches the table turns; a tie is decided by the table; the poster is the table with the place
on the plate. The page is white with a warm light at the top (`--color-sun`), the food brings the colors, amber is
only ever the button that goes on, green is 想去 / 想吃, red is no. 骰子团子, the site's own little character, sits at
the head and says what's going on (`src/client/art/mascot.tsx`). Every dish is a drawing of ours
(`src/client/art/dishes.tsx`: all 32 menu items and a few more, one SVG each), not an emoji, so every phone shows
the same one. The pages show each as a picture made from that drawing (`art/dish.tsx`, `/eat/dish/<name>.webp`):
a drawing with its soft shadow took a phone up to ten times as long to put on the screen, and there are dozens. Every color, type size, space, corner, shadow and timing comes from `src/client/tokens.css`, copied
unchanged from `site/src/styles/tokens.css`; `src/client/styles.css` maps them to roles for a bright page and holds
what every screen shares, each screen's own styles are in `src/client/styles/*.css`, and `motion.css` is always the
last one (`scripts/build.mjs`). `tests/design.test.ts` checks them all. The phone's own faces are used (SF and 苹方 on
an iPhone), SF Rounded for numbers; the two web fonts in `src/client/fonts/` are still served but no page asks for
them. The app's icon and the picture a link shows in a chat are drawn from the same art by
`node scripts/pictures.mjs`, the dishes' pictures by `node scripts/pictures.mjs dishes`. Run it after changing the
art, and commit `src/client/pictures/`; a test fails while a drawing is newer than its picture.

**One question a screen.** Each screen asks one thing and has one button to go on, under the thumb; everything else is
a capsule that says what's chosen and opens a sheet (`ui/Sheet.tsx`) with only that question. The first screen of
every step fits an iPhone with Safari's bars on it (390×664): the first restaurant is there whole, its two answers
included.
On a small phone the list's pictures are lower, so the first place's two answers show without scrolling (a browser
test looks, on an iPhone SE in both languages).

**Motion and feel.** What a finger holds is the finger: the table, a card in the deck and a sheet are moved by one
transform written straight on them, let go at the finger's speed, and can be caught again on the way
(`src/client/physics.ts`: springs and glides worked out from where a thing is and how fast it goes; no CSS transition
or keyframes on them, which a test checks). Everything else answers once: someone sits down, a tick lands, a heart
flies from 想去 to the button that keeps it, the dome comes off the dish and the stamp falls on the place. Android
phones buzz lightly with them. The tie's turn follows the server's clock, so every phone shows the same one. With
reduced motion all of it becomes a short fade. Nothing moves while the table is idle.

**Smooth on a slow phone** (Steve, 2026-12-21: 「使用起来有点卡顿不够流畅」). What keeps it so: a tap redraws only what
it changes (`kept()` in `ui/common.tsx`: a card that says the same thing isn't drawn again; the home table is a
component of its own); a long list puts three cards on the screen at once and the others one a frame, when the screen
has arrived or a finger touches it, and only the first three make an entrance, and none while the whole screen makes
one (whatever moves by itself is a picture of its own to the phone, as big as itself); the deck draws the card it will
need next while nothing moves, not as one flies off; none of the cards is skipped for being out of sight (`content-visibility` made Safari stand still three times as long in a scroll:
measured, 2026-12-22); no gradient on anything that grows with the page (Safari paints all of it again for every new
card: `body::before` is plain, `body::after` holds the light and keeps its size); nothing asks for sizes while something moves (`Sheet` and `SwipeDeck` keep theirs); a
moving part writes on its own element, never a variable on the page, which would make the phone go over every
element; no blur or CSS shadow on anything that moves. To see how smooth it is on an iPhone, put the label
`ios-suibian` on a pull request (`.github/workflows/suibian-ios.yml`): Safari in Apple's simulator goes through the
page before and after the change, and the run's summary says how long the screen stood still at each step.

How a table goes:

1. On the home page the host taps a dish or throws the table, and presses 开一桌. Nothing has to be filled in: now,
   an area and just a meal are already chosen, as capsules to change (when; where, by GPS or an area, a first visit
   starting from the area its network seems to be in; how far, from the phone's own position; what it's for). The
   dishes picked are liked already in their first round. Friends scan the code in
   the middle of the table, or tap the link; they never sign in. The host doesn't have to either for a few tables a
   day (`GUEST_TABLES_A_DAY` in `wrangler.jsonc`, for the whole site; `src/server/guests.ts`), and signs in after that;
   with 进门先登录 on for 随便 in changle.ca's back office, the front page asks first (`site/src/lib/door.ts`) and
   nobody opens a table without signing in (`doorShut`, `src/server/who.ts`). A friend's link never asks.
   **Nobody to wait for?** Say it in a line (「周六晚上在 richmond 跟朋友吃自助烤肉」) and the arrow goes straight to the
   restaurants (Steve, 2026-12-21), as 直接看店 does for the dishes tapped. The table opens with its search already
   running (`go: true` on `POST /eat/api/rooms`), the searching screen is there at the tap, saying what was understood
   (♡ 自助烤肉, 📍 列治文, 🕐 周六 18:30; each goes to its capsule over the list when that comes), and the first round is
   skipped (`RoomView.direct`). Back is the line, still there to change; the next one is asked at the same table
   (`POST /eat/api/rooms/:code/ask`, `Room.ask`) while nobody else has sat down, so a changed word doesn't use up
   another table. Friends can still be asked along from there. What the phone keeps for that: `src/client/draft.ts`.
2. Whoever sits down is asked one thing: 有不能吃的吗？ 都能吃 is one tap; 有忌口 opens a sheet with allergies incl.
   chili (don't eat / severe), anything else they type in (香菜, pork…), halal, vegetarian, budget.
   Only the budget takes places off the list (the owner's call, 2026-11-11): the rest move places down and say why.
   The table's summary ("someone here doesn't eat peanuts", never who) comes only with the result (shown live, a line
   popping up as one person saves theirs would give them away); in round 2 a card that moved down says so the same
   way. Signed-in people's answers are saved. Someone who comes in after the start answers first.
3. **Round 1, what do you feel like**, before anything is searched: yes (tap the dish) or no (its ✕) on the whole
   menu, 31 cuisines in three groups (`MENU` in `src/engine/cuisines.ts`: 中餐 from 粤菜 and 川菜 to 东北菜
   and 中式烧烤, 亚洲菜 from 拉面 to 菲律宾菜, 西餐和其他 from 墨西哥菜 to 早午餐), and last 自助 · 放题
   (all you can eat, Steve 2026-11-18: a way of eating rather than a cuisine, so a place counts for it
   as well as for its cuisine). The search then spends its searches on the cuisines more people
   liked than refused (see "Where the places come from"). A 🚫 moves that cuisine down.
   Since 2026-11-19 (Steve) the menu starts big, with two ways in, one switch away: **by cuisine**
   (中餐, 日料, 韩餐, 东南亚, 意大利菜…) or **by what they feel like** (烧烤, 火锅, 面, 海鲜, 牛排, 炒菜,
   咖喱…), as a page of big groups (`PATHS` in `src/client/paths.ts`). The dish and its ✕ answer for the
   whole group; its name opens it in a sheet to pick inside (by dish, inside is where it's from: 面 →
   日式拉面, 越南河粉…). Done first, you wait at the table with your dishes on it, and see who isn't yet. Both ways lead to the same 32
   menu items, so the server still hears only which items each person likes or refuses. Between
   cuisines liked by as many people, what someone picked on its own is searched before a group
   someone liked whole, so one person's 韩国烤肉 isn't crowded out by another's whole 中餐.
4. **Round 2, the list**: what the table asked for, in its area or range and within everyone's budget, ranked
   (`rank()` in `src/engine/pick.ts`): every place of a cuisine someone liked (the most liked cuisine's best first),
   however well rated the rest (the owner's call, 2026-11-11: a 4.7★ burger place no longer sits above the hot pot
   everyone asked for). **Closed places too** (Steve, 2026-12-21: 「哪怕关门了也要优先出来」): the open ones first, the
   closed ones after them with 已关门 on the picture and when they open, and 只看开着的 above the list takes them away
   (on that phone only). All closed then, it says so and offers the next lunch or dinner most of them are open: the
   same places in a new order, nothing searched again. Everything else around waits under the list, folded up
   (看别的店), and a closed place nobody asked for isn't there at all. Within that: Google rating
   and how many rated it, our own ratings, distance, wait, a pick or a list badge, and what the
   meal is for and which meal it is (see "What it's for" below; a card says "适合商务宴请：高档、
   可订位" when a place fits, and a place plainly not for it comes after the rest, saying why).
   Round 1's 🚫 and someone's diet move places down,
   each with a line on the card: "有人不吃辣椒：川湘菜也有不辣的…" (what can still be ordered there,
   from `src/engine/tips.ts`: Google has no menus, so it's about the kind of food), and a severe
   allergy puts its cuisines at the bottom ("去之前一定先问店里"). For anything typed or said (「不吃牛肉」)
   that's the places built on it, by their name, what they mainly serve or their kind (`src/engine/foods.ts`:
   台北牛肉面, a burger place, a steakhouse); for the others the table's summary is the reminder to ask. The top six are full cards (when
   nothing was liked, at most two per cuisine; only places nobody has a problem with); the rest are
   shorter cards that open; the list goes on by itself as you scroll. Every card has its rank, a short intro (cuisine,
   what it mainly serves from its name and Google type, price range), distance and rough walking
   and driving minutes, rating, last-order time, a wait estimate (green, amber, red), call and map buttons,
   and Google's AI summary when it has one. 想去 as many as you'd go to; one secret 否决 each.
   Three ways to look at the same places and the same votes: the list (the default), **one by one** (滑一滑: a deck
   to swipe, right 想去, left skip, up 否决, with 撤销 for the last one), and the **radar** (where each lies around the
   start). Each phone can show the list **nearest first** instead (最相关 / 距离最近, Steve 2026-11-25): only
   its own order, without the rank numbers; the ranking and the votes stay the table's. The range is a capsule above
   the list, with the time and what they want beside it, where the host can **search again with another range** (Steve 2026-11-25): one more Google search,
   counting toward the table's `MAX_SEARCHES`; round 1's picks stay, everyone's votes start over. Two at the table can
   have a **duel** instead (两人对决): the best places face off two at a time. A search that finds nothing asks how much
   further to look, and searches again at once with round 1's picks as they are.
5. Everyone wanting the same place is said at once, and anyone can take it. Otherwise most votes win; a tie turns the
   table (with no votes at all, between the top six). The result has directions, call, map and calendar, and a poster
   for the group chat with a code that opens 随便 (`?from=poster`). Rating the meal afterwards is three taps, one
   question at a time; those ratings feed back into scores and wait estimates. Until someone has rated, the host can go
   **back to the cards** (回去重选, Steve 2026-11-25): the same list, everyone's votes cleared.

**No clock** (Steve, 2026-11-25): neither round counts down. A round ends when everyone at the
table has tapped 好了, or when the host taps 不等了，下一步 (someone who dropped off counts as gone
after `TIMING.awayGrace`). Only the tie wheel is timed (`TIMING.spin`).

**On your own?** Start a table and choose "一个人" (just me): round 1 and the list work the same
for one phone, with cheap quick places and noodles a little higher and hot pot and Korean BBQ a
little lower. Picking alone used to be a page of its own (`/eat/solo`, its picks rated at
`/eat/rate`); it went on 2026-11-11, and both addresses go to the home page. What it left on an
account (its last search, a pick to ask about) goes the next time its person opens the tool
(`UserDO.me()` in `src/server/worker.ts`).

**When** is asked with what it's for, on the home page (the host can change both in the lobby):
now, today's or tomorrow's lunch (12:00) or dinner (18:30) while they're still
ahead, or any half hour in the four weeks ahead, a day's going on to 4:30 the next morning (`PLAN_DAYS`; 2026-12-22, it was one week, and 「下周三」 or
「跨年」 in a line quietly meant now). A planned meal checks each place against its opening
hours then: for today and the next six days Google's own for those very dates, holidays and all
(`currentOpeningHours`); after that its usual week (`regularOpeningHours`, `Place.week`), and the page says so. On a
holiday it says to call first (`hoursNote` in `src/client/when.ts`; the days people go out for are in
`src/engine/days.ts`, the lunar ones as a table to add a year to). Places Google has no hours for stay on the
list, lower, with "call before you go". Cards then say until when a place is open that day instead
of last orders, the wait estimate is for that day and hour, and the result and the
message for the group chat carry the time. A plan whose time has come (less than 15 minutes ahead)
is just "now". A planned table is kept until three days after its meal, so the link in the group chat works on the
day and can rate it after; untouched for three days before that, it lets go of what Google said about the places but
the one they chose (`Room.rest`), and until the meal the home page has it one tap away. Voting is still live; the asynchronous planned rooms in DESIGN.md (decision 2) are
not built.

**A line can say all of it** (`src/engine/intent-local.ts`, its words in `words.ts`): what to eat, or a place by its
name; the day by a weekday, a date or a holiday, and the time; the area; who with or how many; what someone doesn't eat
(「不吃牛肉」, 「对花生过敏」, "gluten free"), which goes on the diet card for this meal and is never searched for, a word
we know or not (「不吃牛蛙」, "allergic to kiwi"); what they don't want tonight (「昨天刚吃过火锅」, "anywhere but downtown"); a price
(「人均30以内」, "cheap"); how far; only what's open. Traditional characters and Cantonese are read as the same words
(「聽日夜晚食火鍋」). What it can't do it says, and stays where it is: a day more than four weeks ahead, a place that isn't
one of the areas (「Whistler」), or 「别去 downtown」 with downtown on the capsule and no other area named (`Intent.not`).
「随便」, 「饿了」 and 「评分高的」 are answers too: the best nearby (`Intent.any`). What nothing we have tells (安静, 有包间:
`CANT` in `intent.ts`) is named in a line on the list, next to a food or by itself. 宵夜 is half past ten, or now when it
is asked late; after midnight is that night's (「周六晚上一点」 is Sunday 1:00, 「周六凌晨一点」 Saturday 1:00).

What is left of a line is searched for only when it can be a food or a place's name: it follows 吃, "craving" or "try",
or it is all there is, and it's written like a dish or a name, not like the rest of a sentence (「老板请客」, "before the
canucks game"; `unknownFood`, `SENTENCE`, `COMMON`). Nine hundred lines with their answers are in `tests/fixtures/`: add
the one that was read wrong before changing a rule.

**What a line asks of the place** (`src/engine/has.ts`, 2026-12-22): parking, a patio, dogs, the game on, live music, a way
in for a wheelchair (「好停车的火锅」). Google says which places have them (`parkingOptions`, `allowsDogs`…; a search is
billed by its dearest field, so they cost nothing more). Among what they want to eat those come first, by 0.7 of a point: a
good deal, never more than the food. A place that says it hasn't goes down, one that doesn't say stays where it is. The
card says it (parking by its easiest kind, 免费停车场 before a meter), the list says how many do, and every card's
details say where to park, asked or not. The same food asked again with parking uses no search.

**Where**: an area is that area and nowhere else (Steve, 2026-12-21: 「我都说了在richmond，结果出来的餐厅到处都是」).
`src/engine/areas.ts` has 29 of them: a whole city (Richmond, Burnaby…) by the city in a place's address, a
neighbourhood (Metrotown, Chinatown…) by a circle; every place found is checked against it (`inReach`). In an area a
card says its street, not how far it is from the area's middle. Only when none of what they want is inside does one more
search look further out, and the list says they're outside (`Place.far`). From the phone's own position it's
**how far**: walk (5, 10, 15, 20 or 30 minutes), drive (5, 10, 15, 25 or 40) or any distance (Google's widest circle,
50 km, which covers Greater Vancouver from anywhere in the city). Any distance is for that time only: the next visit
starts with the last walk or drive.

**Where the places come from** (`src/engine/search.ts`). A table asks for a kind of food in a place at a time, and
gets every one of them Google knows there (Steve, 2026-12-22: 「我选了明晚西温中餐，你就给我四个？Lao Cai 为什么没上榜，
我需要你把所有的都列出来」). Google has two kinds of search, and neither gives it all at once:

* by its place types (Nearby Search): in a circle, the 20 most popular in it, no second page. The circle around West
  Vancouver has downtown in it, across the water, and downtown had all 20: that's why there were four;
* by words (Text Search): inside a rectangle, 20 at a time, and it says when there is more (a page token, 60 at most).

So one go (at most four searches, `SEARCHES_PER_PICK`) works like this. In a city the words come first, held to the
city's own edges ("Chinese restaurant", "hot pot", "Sichuan restaurant"), and one search by types for the most popular; in a circle the
types come first. With more cuisines liked than searches, the ones that are kin go together (`KIN`: all of 中餐 is
"Chinese restaurant" and "hot pot", which to Google is often nothing else). A search that comes back full of what they
want is asked for its next page before anything else is; only when none is does the last search go to whatever else is
around (`spare`). A dish someone typed (酸菜鱼) is asked for in their words; a cuisine's bare name (中餐) isn't asked twice. With
something wanted and still more to have, the list ends in **接着找** (`dig`, the host): the same words again in smaller
and smaller parts of the area, split where the places found so far are, four searches a go, each go one of the table's
four (`MAX_SEARCHES`). What it finds goes on the end of the list, so nothing moves under a finger, and the votes stay.
When nothing had more, the list says so: 「共 7 家，能找到的都在这了」.

With nothing in particular wanted, the searches are for the area: its most popular, the occasion's kinds of place, the
nearest when walking, smaller circles inside a drive turned a different way each time, other neighbourhoods for any
distance. A search that fails doesn't lose the others. Everything found is on the list, the closed ones too, but the
places over someone's budget: the list says how many those are, with 改预算 next to it, and they're there at once when the budget goes up.

A search by words fills up its page with whatever is near: ask for Sichuan in West Vancouver and it lists every Chinese
place there is. So a place that said nothing else ("Chinese restaurant") counts as the cuisine it was found by
(`foundBy()`) only when someone's review says so (the searches bring five reviews a place at no extra cost,
`speaksOf()`), or when the search had more of them than fit on a page and Google has no type for that cuisine (it has one for hot pot: a
place without it is a neighbour); and a Chinese place whose name says nothing is what two of
its reviews say it is (`cuisineHeard()`: noodles, hot pot, Cantonese…). One exception, **all you can eat**
(Steve, 2026-11-25: picked near Metrotown, and the first places weren't): a place counts only when it says so itself: a
buffet type, or 自助 / 放题 / AYCE / all-you-can-eat in its name or in Google's description of it.

**Which comes first** (`score()` and `WEIGHTS` in `src/engine/pick.ts`). What they want before the rest, what's open then
before what's closed, places for the occasion before the ones plainly not. Then the score, and in it most of all **how
many people go** (Steve, 2026-12-22: 「你应该优先推荐这些评论多的或者开业时间长的，评分可能低一点但是人家去的人多啊」), as far as
the number of Google's ratings tells. Twice as many ratings are worth 0.14 points, a whole star 0.33, so 4.3 from 3,500 people comes
before 4.9 from 300, while between two places about as well known the stars decide. Below 4 stars a place loses ground
fast, however many go. **Years count too** (「开业时间长的」), for the places we know them of (`since.json`): 0.1 points at twenty years, 0.3 at
forty, as much as four times the ratings. A place on a list (Michelin, the Chinese Restaurant Awards…), or open for decades, counts as known with few
ratings of its own, and each list adds a little; then our own ratings, the distance, the queue, the occasion, and what someone at the table doesn't eat. The same places give the same order. A card says 去的人多
from 1,000 ratings, and every card shows how many there are. 怎么排的？ under the list says all this in six lines
(Google's terms want whoever reads a list to know what sorts it).

**What a place is** (`cuisineGuess()` in `src/engine/cuisines.ts`). Steve, 2026-11-13: a table that
wanted 中式烧烤 · 串串 got Earls and Cactus Club before The Meat Up BBQ, an all-you-can-eat skewer
and hot pot place: nothing in its English name said skewers, and Google's "barbecue restaurant"
counted as steak. Now a place's cuisine comes from its Google types, its name and Google's
descriptions of it together, and a place can be more than one (`also`): The Meat Up is hot pot and
Chinese barbecue, a Cantonese seafood restaurant is seafood too, Kintaro Ramen is ramen and
Japanese. Round 1's 👍 and 🚫 count for every cuisine a place is, so whoever liked either finds it
first, and its card names the one they liked first ("🍢 中式烧烤 · 串串、火锅"); allergies are checked
for each of them. Google's main type decides unless the name says something more specific (海港酒家
is Cantonese though Google calls it a seafood restaurant; JOEY, Cactus Club and Earls are American;
兰州拉面 is Northern Chinese, not ramen). Types that mean different food in different kitchens are read
with the name, the other types and the description: "barbecue" is Korean, Japanese yakiniku, Chinese
skewers or Cantonese roast meats (烧腊), or American; "seafood" at a Chinese place is Cantonese. All
you can eat comes from Google's buffet type, or the name or a description (AYCE, all-you-can-eat, 自助,
放题, 任食, 吃到饱), or the search for it (the Korean BBQ, hot pot, sushi, skewers and the like it
finds; a café it lists to fill up doesn't count). When
nothing says what it is (a "Chinese restaurant" called Golden Spot, a barbecue place with an English
name), a Text Search for a cuisine that finds it decides, whichever search found it first.
`KNOWN` in `tests/engine.test.ts` has real Greater Vancouver names for every cuisine on the menu.

A long menu isn't a cuisine (2026-12-21: with real places, an Earls came first for a table that wanted hot pot and
Japanese, because Google tags it with sushi, seafood and vegetarian). The casual chains (`EVERYTHING`) are western
whatever their tags, and so is any grill or pub Google tags with three kinds of food or more, an Asian one among them.
What the tags say is kept as `Place.menu`: it doesn't move the place up for anyone who wants sushi, but it still counts
for allergies.

**What it's for** (`src/engine/occasion.ts`). Steve, 2026-11-11: a business dinner put a 4.5★ bagel
shop first. Each occasion now weighs everything we know about a place, a Google star being worth
0.33 points and the occasion up to about 2: the kind of place from Google's main type (a café,
bakery or dessert shop, a breakfast or bagel place, a counter or takeout-only spot, fast food, a
bar), fine dining, price, bookings, wine and cocktails, good for groups or kids, a kids' menu, which
meals it serves (Google's servesDinner and the like), how late it's open, the words of Google's
descriptions ("upscale", "private rooms", "romantic", "unfussy", "family"), and the lists it's on:
a list for this very occasion (most romantic, best private rooms, family-friendly, late night)
counts most, a general one (Michelin, Vancouver Magazine, OpenTable's Top 100…) a little. A place plainly not for the occasion (a bagel shop,
café or burger place for a business dinner, a bar for the family) or the meal (at dinner, one that
doesn't do dinner or mostly does breakfast and coffee) comes after the ones that are, with a line
on its card ("不太适合商务宴请：这是早餐早午餐店，排在后面。"); nothing leaves the list. The searches
use it too: each occasion but "just a meal" has a search of its own for its kinds of place (a
business dinner: fine dining, steakhouses, seafood, Cantonese, French, sushi), and the searches that
aren't for a liked cuisine leave out the kinds of place it rules out (`excludedFor()` in
`search.ts`). A diet card budget too low for a business dinner ($60), a date or a birthday ($35)
is pointed out in the lobby to that person, who can change it there; the list says how many places
the budget left out.

## Cards: descriptions, lists and picks

Each card can carry more than Google's numbers, all from free sources:

* **What people say** (2026-12-23; Steve: 「把所有能用到的网络上的餐厅评论点评分数都加进来……列在餐厅卡片上供玩家参考」).
  Google gives up to five reviews a place, translated to the table's language, in the search itself, at no extra
  cost. A card at the top shows a line of the first one; opened, it shows three, in Google's order and saying so
  (the one about the queue among them), each with who said it, how many stars, when, and a link to it, as Google's
  terms want. They and the picture's name stay beside the table on the server (`kept`, worker.ts), not in it: the table is
  written down on every tap. A card gets them once it's at the top or opened, and only its picture is then asked for.
  Asking Google about the place itself (Place Details, what every one of those cards did until then) is left for a
  place whose picture the search didn't bring: a table costs about US$0.20 instead of 0.35.
* **Where else to look** (`src/client/elsewhere.ts`): links that look the place up on 小红书, Yelp and Tripadvisor, by
  the name people know it by there. Their ratings can't be shown here: Yelp's API is US$229 a month at least,
  Tripadvisor's terms forbid showing its ratings beside others' or sorting by them, and 小红书, 大众点评 and OpenTable have no
  public API for them (looked up 2026-12-22). The links send no referrer.
* **A one-line description**: Google's own editorial summary of the place, when it has one in the table's language,
  from the search.
* **Google's AI summary** (`generativeSummary`): English only, in Canada, for food places that have
  one, so when the table uses English; always shown with its "Summarized with Gemini" line and a link to report it,
  as Google requires. From the search. (Its summary of the reviews isn't out in Canada.)
* **List badges** (🏅 Michelin, Vancouver Magazine Restaurant Awards, Canada's 100 Best, the
  Chinese Restaurant Awards incl. their Elite 30 Canada, OpenTable's Top 100 in Canada, enRoute's
  Best New Restaurants, Yelp's Top 100 Places to Eat in Canada): from `src/data/lists.json`, kept
  by hand. Facts only: which list, which award, which year, and the page that says so; nothing
  copied from the source's write-ups. A card shows up to four, newest first, one from each list
  before a second from the same list, and the table's occasion's own lists before the rest. Lists
  for an occasion say which (`occasions` on an award): OpenTable's Top 100 Romantic in Canada and
  Vancouver Magazine's Best Date Night (a date), Vancouver Magazine's Best Private Rooms (business,
  a birthday, colleagues) and Best Rooms for Rubbing Elbows (business, a date), OpenTable's best
  family-friendly restaurants in Vancouver (the family), Daily Hive readers' 20 best late-night eats
  (late night). Not there because they publish no list: 饭团 Fantuan (its
  rankings are inside the app only) and Uber Eats (its yearly Cravings Report names dishes and
  cities, not restaurants); Yelp's latest Canada list is 2024's.
* **Steve's pick**: a line of why, in Chinese and English, and links to food-blogger posts (小红书,
  抖音, TikTok, Instagram, YouTube, blogs), from `src/data/picks.json`.
* **Since when** ("1988 年开的老店"): the year a place opened, for 66 long-open ones, from `src/data/since.json`. Google
  doesn't say, and there's no free service that does, so each year was looked up (2026-12-24: the restaurant's own site, local
  news, the tourism offices) and links to the page that says it. Only places open twenty years or more; one branch
  of a chain has its own year, so nearly every entry has an address.
* **Our users' rating**: thumbs-up share from the post-meal ratings, once three people have rated.
* **Order delivery** (`src/client/delivery.ts`): a fold under call and map with Uber Eats, DoorDash,
  饭团 Fantuan and Skip. Uber Eats (`ubereats.com/search?q=`) and DoorDash
  (`doordash.com/en-CA/search/store/…`) open a search for the place, by the English part of its
  name when Google gives both. Skip and Fantuan have no search link (both ask for an address
  first), so the tap copies the name and opens their site. The links send no referrer.

There is deliberately no combined score: Google's terms don't let us turn its ratings into a rating
of our own, and TikTok and Instagram have no API that can search posts by restaurant (scraping them
breaks their terms), so food-blogger posts come in by hand through `picks.json`.

To add a place to one of the three files, add an entry; `npm test` checks them (names, zh and en text,
https links, known list ids, years), so a bad edit fails CI instead of the app.

```jsonc
// src/data/lists.json → "places"
{ "name": "Kissa Tanto", "aliases": ["喫茶丹頭"], "address": "263 E Pender St", "city": "Vancouver",
  "awards": [{ "source": "michelin", "label": { "zh": "米其林一星", "en": "MICHELIN 1 Star" }, "year": 2025,
               "url": "https://guide.michelin.com/…" }] }
// src/data/picks.json → "places"
{ "name": "Kissa Tanto", "address": "263 E Pender St",
  "note": { "zh": "意日融合，约会首选", "en": "Italian-Japanese, a date-night favourite" }, "by": "Steve",
  "links": [{ "platform": "小红书", "url": "https://www.xiaohongshu.com/…", "title": "探店" }] }
// src/data/since.json → "places"
{ "name": "Phnom Penh", "address": "244 E Georgia St", "city": "Vancouver", "since": 1985, "url": "https://guide.michelin.com/…" }
```

Places are matched by name (case, accents, " - Robson St" and words like "Restaurant" don't
matter; `aliases` covers other names, e.g. Chinese ones). Give `address` when the name has several
branches: then only the branch at that street number matches. With an address, Google's
two-language names ("Sea Harbour Seafood Restaurant 海港酒家") and unit numbers in front of the
street number ("150-8888 River Rd") still match.

## How it sits inside changle.ca

* **Addresses.** The Worker answers `changle.ca/eat` and `changle.ca/eat/*` (the routes in
  `wrangler.jsonc`); the rest of changle.ca is the site. Everything is under `/eat`: the home page
  (`/eat/`), a phone at a table (`/eat/r/1234`, which is also what the QR code and the invite link
  say), rating the meal afterwards (`/eat/r/1234/rate`), the API (`/eat/api/…`), sign-in (`/eat/auth/…`) and the
  files (`/eat/app.<hash>.js` and `.css`, named by their content so a phone keeps them until there are new ones,
  icons, the manifest; `src/client/_headers` says how long each is kept), built into `dist/client/eat`.
  `BASE` in `src/base.ts` is the one place that says `/eat`; the server strips it off incoming
  paths and the pages put it in front of theirs. The session cookie's `Path` is `/eat` too, so
  the rest of the site never sees it.
* **The site's side** (the card in the site's Tools tab that opens `/eat`) is in the site's code,
  next to 到此一游's card.
* **Language**, the same as the rest of the site (Steve, 2026-11-14): what the phone chose with the
  中文 / English button; otherwise Chinese inside WeChat (its user agent says `MicroMessenger`) and
  the phone's language anywhere else (`prefs.lang` in `src/client/prefs.ts`). A table searches and
  writes its cards in the host's language.

## What's where

| Folder | What it is |
| --- | --- |
| `src/base.ts` | `BASE = "/eat"`: where the tool lives on changle.ca. |
| `src/engine` | The rules: cuisines and round 1's menu (`cuisines.ts`), what the meal is for (`occasion.ts`), which searches to run (`search.ts`), diet limits (with the table of what each allergen is common in, `limits.ts`), what can still be ordered (`tips.ts`), what a place mainly serves (`dishes.ts`), wait estimates, the ranked list, counting votes. No network. |
| `src/room` | One table from lobby to result. No network inside, so it's easy to test. |
| `src/server` | The Cloudflare Worker: rooms (one Durable Object each), Google Places, who is signed in (a changle.ca account through the `SITE` binding, `who.ts`; Google goes through here for the whole of changle.ca, `auth.ts`: this Worker holds the key and hands the rooms server who it is), the few tables a day without signing in (`guests.ts`), what signed-in people don't eat, our per-restaurant ratings, and a table's own title and preview for its link. |
| `src/client` | The phone pages (Preact), Chinese and English. One file a screen in `ui/`: `Home`, `Lobby`, `Mood` (round 1), `Waiting`, `Finding`, `Cards` (round 2, with `RankedList`, `SwipeDeck`, `Radar`, `Duel`), `Spin`, `Result`, `Rate`; `Table.tsx` only says which. Shared: `Susan` (the turning table), `Seats`, `Sheet`, `PlaceCard`. `art/` is the drawings, `physics.ts` what a finger can throw. Plus `privacy.html` and `terms.html`, plain HTML at `/eat/privacy` and `/eat/terms`. |
| `src/data` | Kept by hand: `lists.json` (list badges), `picks.json` (Steve's picks) and `since.json` (the year a long-open place opened), matched to Google's places in `src/server/curated.ts`. |
| `tests` | Rules and room tests (Node), and phones in a browser (`tests/e2e`, Playwright): a whole table, and the privacy and terms pages. |

## Run it on a computer

```sh
npm install
npm run dev          # http://localhost:8787/eat/, with made-up demo restaurants and no sign-in
```

To try it from a phone on the same Wi-Fi: `npm run dev -- --ip 0.0.0.0`, then open the computer's
address on port 8787, followed by `/eat/`. To run it with Google switched on, copy
`.dev.vars.example` to `.dev.vars` and fill it in (it says what each setting is).

## Check it

```sh
npm run typecheck
npm test             # rules (incl. "only the budget leaves a place out, a severe allergy goes last", 500 random tables) and room
npm run test:e2e     # three phones: sign in, join, diet cards, both rounds, result, rating;
                     # and the privacy and terms pages are up and linked from the home page
```

The browser tests need Playwright's Chromium once (`npx playwright install chromium`). On a computer
where it can't be downloaded, `PW_CHROME=1 npm run test:e2e` uses the computer's own Chrome.

GitHub runs all three on every push that touches this folder, in Chromium and WebKit
(`.github/workflows/suibian.yml`).

## Put it online

It works in three stages; each one is usable.

**1. Online with demo restaurants.** The Worker `suibian` (Cloudflare dashboard → Workers &
Pages) is connected to this repository: **root directory** `tools/suibian`, build command
`npm run build`, deploy command `npx wrangler deploy`, production branch `main`, build watch path
`tools/suibian/*`. Every merge into `main` that touches this folder builds and deploys it (Worker →
Deployments shows the builds); nothing else in the repository does. The deploy registers the routes
from `wrangler.jsonc`, so the tool answers at [changle.ca/eat](https://changle.ca/eat) (check the
Worker → Settings → Domains & Routes: `changle.ca/eat` and `changle.ca/eat/*`, and nothing else).
Anyone can start a table; restaurants are made up and say so.

**2. Google sign-in.** In [Google Cloud console](https://console.cloud.google.com/), create a
project (e.g. "changle-ca"), then:
1. APIs & Services → OAuth consent screen (also called "Google Auth Platform"): user type
   **External**; app name 随便; support email yours. Data Access: only `openid`, `email` and `profile`
   (the email is for changle.ca's accounts; nothing here keeps it). Branding: authorized domain `changle.ca`, home page
   `https://changle.ca/eat`, privacy policy `https://changle.ca/eat/privacy`, terms
   `https://changle.ca/eat/terms` (Google won't let an external app be published without these;
   the two pages are `src/client/privacy.html` and `terms.html`, and must stay true to what the
   code keeps). Then Audience → **Publish app** ("In production"). While it stays in "Testing",
   only the test users you list can sign in; with just these basic scopes and no logo Google
   doesn't need to review it.
2. Credentials → Create credentials → OAuth client ID → **Web application**. Under Authorized
   redirect URIs add exactly `https://changle.ca/eat/auth/callback` (a missing `https`, a
   trailing slash, or any other address gives Google's `redirect_uri_mismatch` error). Copy the
   client ID and secret.
3. Cloudflare → Workers & Pages → `suibian` → Settings → Variables and Secrets → Add, type
   **Secret**, three times: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `SESSION_SECRET`
   (any long random text, e.g. from `openssl rand -base64 32`; changing it later signs everyone
   out). Cloudflare redeploys by itself.

Check: open changle.ca/eat. The foot of the home page now says "登录，记住我的忌口"; sign in and you land
back on the home page with "你好，<name>". Restaurants are still the demo ones (step 3 adds the
real ones). From now on starting a table counts: 10 a day for an account, and a few a day for the whole
site without one (`GUEST_TABLES_A_DAY`); joining never needs it. In WeChat's built-in browser Google blocks
its sign-in, so there the page offers the changle.ca account's code by email only.

**3. Real restaurants.** In the same Google Cloud project:
1. Billing: link a billing account (Places needs one even inside the free allowance).
2. APIs & Services → Library → enable **Places API (New)** (not the old "Places API").
3. Credentials → Create credentials → API key → Edit: API restrictions → Restrict key →
   **Places API (New)** only. Leave application restrictions at "None" (the key is used by the
   server, never sent to phones).
4. Billing → Budgets & alerts: a monthly budget (e.g. CA$20) with email alerts at 50% and 90%.
5. APIs & Services → Places API (New) → Quotas: cap requests per day, e.g. Nearby Search 200,
   Text Search 300, Place Details 600, Place Photos 600. Each go runs up to four searches, most of them
   Text Searches in a city, and a table has four goes; past the cap, searches fail until tomorrow instead of
   costing more.
6. Cloudflare: add Secret `GOOGLE_PLACES_KEY`.

Check: open changle.ca/eat; the yellow "示例数据" banner is gone. Start a table where you are: after
round 1, round 2 shows real restaurants, the cuisines you liked first, with photos (credited to whoever took
them), opening hours and phone numbers. If the table says "搜索出错了", open Cloudflare →
`suibian` → Logs: a line `places Error: google 403 …` means the key is wrong, restricted to the
wrong API, or Places API (New) isn't enabled; `google 429` means today's quota is used up.

Real Google data is used only when both sign-in and the Places key are set, so that what strangers can
spend has a limit: three tables a day without signing in is about what Google gives free by itself. Each table makes up to 4 searches (and up to 4 more each time
someone looks further, asks another line or taps 接着找, four goes in all), plus one photo for each of
the six full cards at the top of the list and each card someone opens; everything else comes from the searches.
What the meal is for uses fields the searches already return at the same price (good for groups,
wine, cocktails, kids' menu…). Google gives every kind of request a monthly free allowance; a group of friends eating
out a few times a week should stay well inside it, but look at Billing after the first week to
be sure.

## Numbers you might want to change

* Round timings, and how long a phone that drops off (map app, locked screen) still counts as at
  the table: `TIMING` in `src/room/protocol.ts`. People per table, searches per table and
  ratings per table: `MAX_MEMBERS`, `MAX_SEARCHES` and `RATING_SLACK` there.
* Score weights, how far each reason moves a place down (`DEMOTE`), full cards at the top, max per
  cuisine there: `src/engine/pick.ts`.
* Round 1's menu, and the searches each cuisine gets: `CUISINES` and `MENU` in
  `src/engine/cuisines.ts`; how many searches a table runs (`SEARCHES_PER_PICK`, of them
  `TEXT_SEARCHES_PER_PICK`): `src/engine/search.ts`.
* What each occasion moves up or down, which kinds of place are plainly not for it, and when a card
  says it suits: `occasionFit()` in `src/engine/occasion.ts`; each occasion's own search and what
  the searches leave out: `OCCASION_TYPES` and `excludedFor()` in `src/engine/search.ts`; the
  budget each occasion needs before the lobby says so: `OCCASION_BUDGET` in `src/client/ui/Lobby.tsx`.
* Which cuisines each allergen is common in: `COMMON_IN` in `src/engine/limits.ts` (reviewed with
  the owner on 2026-11-05, the reason beside each). The line about what can still be ordered there:
  `src/engine/tips.ts`.
* Wait-estimate rules (peak hours, popularity): `src/engine/wait.ts`.
* Tables per account per day: `ROOMS_PER_DAY` in `src/server/worker.ts`. Without signing in, for the whole site:
  `GUEST_TABLES_A_DAY` in `wrangler.jsonc` (more can cost money: ask Steve), and for one phone and one network
  `GUEST_PHONE` and `GUEST_NET` in `src/server/guests.ts`.
* How far each range reaches: `RANGES` and the tabs' `RANGE_MODES` in `src/engine/clock.ts`.
* The areas, how each is checked, and the words for them in a line: `NEIGHBOURHOODS` in `src/engine/areas.ts`.
* What a line can say: the words in `src/engine/words.ts` and the areas' in `areas.ts`, how they're read in
  `src/engine/intent-local.ts`, sentences with their answers in `tests/fixtures/intent-lines*.jsonl`.
* How far ahead a meal can be planned: `PLAN_DAYS` in `src/engine/clock.ts`. Holidays, and which of them change
  restaurants' hours: `HOLIDAYS` in `src/engine/days.ts` (`LUNAR` needs a new year now and then; a test says when).

Icons use `lucide-preact` 0.546.0; avatars use `AVATAR_GELS` in `src/client/ui/colors.ts`, in table member order. Coming from elsewhere, `/eat/?date=2026-12-24&time=19:00&occasion=friends`
(约时间's link) fills in the capsules; with `&ticket=<code>` too, the meal is for that ticket (`src/client/ticket.ts`): the table opened
for it is put on the ticket from the host's own phone (signing in on the way comes back to the same meal), its people come in from there under the name they have there (`/eat/r/1234?ticket=<code>`), and the
ticket asks `GET /eat/api/rooms/1234` what was chosen. And `?from=` (xhs, wx, qr, poster, venue, friend) is counted and then taken off the
address (`src/client/track.ts`; AGENTS.md, "Counting what people do").
