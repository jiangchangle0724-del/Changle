# 约时间 · When Works

One of changle.ca's tools, at **changle.ca/when**: friends find a time to meet. The host turns a table
to what it's for, puts plates on the days and drops the link in the group chat; everyone swipes over
the times they're free on their own phone; the page shows the best time over a round table with
everyone who can make it sitting at it, live; the host sets it, and it becomes a ticket for the
calendar. Then: what time to start, where to eat (随便), what to play (开席). Nobody signs in.

The plan is `docs/when.md`; where it stands and what's next is in `docs/briefs/when.md`. The pages were
made anew on 2026-12-21 ("the round table"); the rules, the server and what is kept stayed.

## How it is made

Its own Cloudflare Worker (`when`), like 随便 (`tools/suibian`): the pages are Preact, bundled by
esbuild into `dist/client/when`; the Worker serves them and answers the API.

| Folder | What |
| --- | --- |
| `src/engine/` | The rules, with no browser and no Cloudflare in them: Vancouver days (`time.ts`), days, slots and how a time is said (`slots.ts`), how the days are laid out (`blocks.ts`), the days a new gathering starts from (`picks.ts`), what it is for, read off its title (`activity.ts`), the best three (`rank.ts`), codes (`ids.ts`), where it is (`spot.ts`), what follows once a time is set (`after.ts`), the calendar file and the Google Calendar link (`ics.ts`), a call between places (`call.ts`, `places.ts`, `zone.ts`, `lay.ts`, `reader.ts`; below), the same time every week (`weekly.ts`), B.C.'s holidays, festivals and long weekends to the end of 2028 (`holidays.ts`) and what the grid says about them (`daynotes.ts`), filling in many slots at once (`quick.ts`), reading a sentence about when someone is free (`sentence.ts`), times within a period to the minute (`minutes.ts`), what time to start (`start.ts`), who the host means to ask and who is still to answer (`invited.ts`), when to answer by (`deadline.ts`), the words to paste into the group chat (`copy.ts`), what a link shows in a chat (`card.ts`), who else has the page open (`here.ts`), the weather at a time (`weather.ts`). |
| `src/room/event.ts` | One gathering: who answered what, what was set, who may change which part. Plain logic over a small store. |
| `src/room/protocol.ts` | What the phones and the server say to each other. |
| `src/ticket.ts` | What another tool may do with a ticket, on a phone that has it: 随便 puts its table there. |
| `src/server/worker.ts` | The Worker: routes, the page's title and link picture, the Durable Object that wraps a gathering (`EventDO`, SQLite), the daily allowances (`GateDO`). |
| `src/client/` | The phone pages. `ui/Home.tsx` with its turntable (`Wheel.tsx`) and the cities of a call (`Cities.tsx`); `ui/Event.tsx`, a gathering's page, and its three screens: my times (`Fill.tsx`), everyone's (`Everyone.tsx`, the best time over the table in `Hero.tsx` and `Table.tsx`) and the ticket (`Ticket.tsx`, with the bill in `Bill.tsx` and those to come in `Weeks.tsx`); `Grid.tsx` has both grids. The sheets are in `Answers.tsx`, `Host.tsx`, `Me.tsx`, `Share.tsx`, `Picture.tsx`, `Spot.tsx`, `Start.tsx`, `Times.tsx`, on the sheet itself in `common.tsx`. `gathering.ts` is what this phone knows and has still to save; `eat.ts` what a table in 随便 says; `seats.ts` who sits where; `picture.ts` the pictures to pass around; `room.ts` how much height the browser leaves; `letgo.ts` how fast a finger let go; `track.ts` the site's counter; `i18n.ts` every word, Chinese and English. Styles: `tokens.css` (a copy of the site's), `styles.css`, and a sheet for each part in `styles/`, in the order of `styles/order.json`. `art/` draws the dishes and the table; `share/` holds the icons and the link pictures. |
| `scripts/` | `build.mjs` builds the pages; `og.mjs` draws `share/` (by hand, after changing the table's art). |
| `tests/` | The rules, the room and the design rules (`npm test`), and phones in browsers (`tests/e2e`, `npm run test:e2e`; what every browser test starts from is in `tests/e2e/helpers.ts`). |

### What is kept, and for how long

Each gathering is one Durable Object with its own SQLite database: the gathering (its name, days,
what was set, where it is, the host's list of names or how many there will be, the deadline, and which ledger its
bill is in, with the key that opens it) and one row per person (a name and their
answers). Nothing else: no accounts, no email, no phone numbers. It deletes itself 60 days after it
was made (an alarm, which also sets the time at a deadline); one that is every week, 60 days after
somebody last opened it, which its page says. What is said of one of those (who can't make it, another
place) goes two weeks after it. While a page is open, its socket carries the fingerprint of that phone's key
(below); it goes with the socket.

The site's own counter gets daily totals (a visit, a gathering made, its link opened for the first time
by a guest, a guest filling in for the first time, the time set, something passed on) and nothing about
any gathering or person (`src/client/track.ts`; AGENTS.md, "Counting what people do"). The back office
shows them as steps, so it can be seen where people drop out. Links passed on carry `?from=friend`, codes `?from=qr`.

### Who may change what

Every phone makes its own key for a gathering (32 random bytes, kept in that phone's browser) and
sends it with each request in `x-when-key`. The server keeps only the key's SHA-256 fingerprint.

- A row is changed only with the key it was made with. Sending someone else's row id is refused.
- The phone that made the gathering is its host: it sets the time, marks who must be there, sets
  the least number of people, writes who it means to ask and when to answer by, fills in for
  someone (below), removes a duplicate row. Where it is every week it leaves one out, and says for anybody
  that they can't make one of them (they may only have said so in the chat); they can say otherwise themselves.
- A row a host filled in for someone is marked as such and has no key: no phone can take it over,
  only a host changes it, and a host changes no row someone filled in for themselves.
- Another phone becomes a host with the link or the code under 管理 (the host's tools), "run it from
  another phone", or with the 6-digit admin code there. Five wrong codes in a row and that gathering
  takes none for an hour; one network may try 20 a day across all gatherings, and make 30 a day.
- A ledger is put on the ticket by someone with a row, and there is one: another is refused, unless someone
  in it says the first can't be opened any more. Everyone with the link is told that there is one, who put it
  there and how many are in it. What opens it is told to the people in it and nobody else: the gathering's
  link may have gone further than the table.

### A phone that has lost what it kept

Safari clears whatever a page's own scripts have kept after seven days of use without a visit
([webkit.org/tracking-prevention](https://webkit.org/tracking-prevention/)), and a gathering is often
further off than that: its host would come back a stranger to it, and so would everyone who answered.
A cookie a server set is left alone. So a phone the gathering knows is given its key back as one
(`src/server/phone.ts`): out of reach of any script on the page, sent to that gathering's page and API and
nowhere else, good until the gathering is deleted. Nobody gets one for only looking.

- The page a browser opens then says what that phone is to the gathering (`Given`, its row and whether it
  is the host's), so it is right from the first frame. The phone's own memory goes first where it has any.
- Its next request comes with a key the gathering has never seen, and gets the old one back
  (`Snapshot`, `key`), which the phone keeps again and uses from then on.
- The way to the ledger on its ticket is asked for beside that request, so before the answer; and a bill can be recorded
  before it, on a slow line. Both go by the cookie's key where the one they come with is nobody's here (`known` in
  `src/room/event.ts`).

### Another phone, the same row (换手机也能改)

Someone who filled in on one phone, or in WeChat, carries on with the same row on another phone or in
Safari. A tap on their name, then "edit on another phone", shows a link and its QR code: the
gathering's link with this phone's key after `#k=`. Nothing changes on the server: the key is what
makes the row theirs.

- What follows `#` never goes to a server, and the page takes it off the address the moment it
  opens (`takeMoveKey`), so a link shared on from the address bar doesn't carry it. The sheet says to
  send it only to yourself: whoever has it edits the row, and a host's runs the gathering too.
- A phone with no key of its own for the gathering takes it and says whose row it edits now. One that
  has its own looks at the gathering with the link's key first: nobody's row in it, nothing changes;
  this phone runs the gathering and the link's key doesn't, it keeps its own; this phone has no row,
  it takes the link's; both have a row, it asks. The link pasted into a tab already on the gathering
  starts the page again. Both phones then edit the row, and each one's live line listens with that key.

### Whole at once

A browser opening a gathering gets it with the page: the Worker writes the gathering into it as JSON (what
the API gives anyone with the link), so a friend sees the grid the moment the page's script runs, before
the server has been asked anything (`src/client/given.ts`; a third of a second sooner on a slow 4G line).
What this phone is to the gathering, which row is its own and whether it's the host's, the phone remembers
itself (`when.recent`). Where it doesn't know, or the browser doesn't say what it is asking for
(`Sec-Fetch-Dest`: Safari before 16.4), the page asks first and shows its shape meanwhile. It asks all the
same otherwise, and takes what's newer. A chat fetching the link for its preview gets the title and the
picture, and nobody's name or times.

### Keeping pages up to date

Saving goes by ordinary requests (they work everywhere, WeChat included, and nothing tapped is lost
when a connection drops). The server pushes the gathering to every open page over a WebSocket
(`/when/api/e/<code>/ws`, hibernating, so an idle gathering costs nothing). When the socket is down
the page asks again every ten seconds, and the moment it comes back to the front. The page closes its
socket while it is out of sight and opens it again when it is back, which is also how the others know
it has gone.

**Who's here (谁在看).** Once its socket is open, a page says which key is its own
(`{ "t": "hi", "key": … }`; a key never goes in an address, where it would be logged). The server tells
every open page who else is there (`{ "t": "here", … }`), each without itself. People with a row go by
their name, and have a green dot at the table; a host's phone without one is "发起人"; the rest are
counted. A phone that goes quiet without saying goodbye is let go once its pings (every 30 seconds,
answered without waking the gathering) have stopped for 75 seconds (`QUIET_MS`). When one of the
others has filled in (their answers changed, then stayed as they were for three seconds), the line says
so for four: "阿May 填好了", "阿May 改了时间" (`src/client/finished.ts`).

**Together, live (多人实时).** A slot someone else just changed rings once, with their name on the first
of theirs (`pings.ts`), and they get up or sit down at the table. When the host sets the time, every
page looking at the table turns into the ticket; someone in the middle of filling in keeps their grid
and is told, with the way there.

**A quick thumb.** An answer from the server is a tenth of a second away or more, so what someone taps
shows at once and the next tap builds on it: times in the grid (a draft, sent 0.45 s after the last
tap), start times (`vote`), and what the host changes about the gathering (`act`, `do: "edit"`). They go to
the server one after another, the newest last, and once it has heard them its word stands (`gathering.ts`).

## The pages

**What it looks like.** changle.ca's games are the night; its tools are the kitchen by day. The page is
cream, the round table amber and seen from straight above, words and the one main button are ink. A
day that is asked about has a plate on it. Everyone who can come sits at the table with a face: 有空
smiles, 尽量来 has a flat mouth and stripes, whoever can't is a dashed ring off to the side. The time
set, the amber fills the page and a ticket lies on it; choosing again, it draws back into the table. The same drawing (`art/dishes.ts`, `art/scene.ts`)
makes the page, the pictures people send on and the link previews.

**The home page** makes a gathering without typing a word: turn the table to what it's for (or tap the
title and write one), and send it. This weekend has its plates already; next weekend, both weeks or any
other days are a tap or a swipe over the calendar. A title that names days ("下周末去徒步", "Badminton
before Dec 20") moves the plates there by itself, and says so (`daysSaid` in `sentence.ts`). The line
that says how it goes, in three steps, is for someone who hasn't been here; the others have its room for
their days. Under "more"
is whether to ask by the period or the day, and, once this phone has hosted one, the same people as
last time (`crewOf`; kept only in that phone's browser, `when.crews`, the three newest for 60 days). At
the top are the gatherings this phone knows, and how those without a time stand now: how many more have
filled in since it last looked, or that everyone has and the time can be set (`useRecents`; the five
newest are asked about as the page opens).

**My times** is one question and a grid: days across, periods down, seven days to a band, so a week is
on the screen at once, evenings included, above the button (`room.ts` measures how much height the
browser leaves: Safari with both its bars leaves an iPhone 664 of its 844 pixels). Two brushes, 有空 and
尽量来, say what a tap means and are the legend at once.

- A **tap** paints a cell with the brush in hand, or clears it. A **swipe across** paints every cell it
  passes, as a rectangle from where it began; up and down scrolls the page as ever; held still for a
  quarter of a second first, a finger paints any way (`HOLD_MS`, `SLOP`). A mouse paints at once. What's
  under the finger shows what it will be, the bar at the bottom says it in words, and cells painted side
  by side run into one shape. A day's name fills its column, a period's its row. A phone that has never
  done it is shown once: a hand swipes over three cells (`when.taught`).
- The **chips** fill many at once: evenings, weekends, everything (never 凌晨, which has a row only once
  someone asks for it), what another gathering of this phone's has on the same days, and **说一句**:
  "周末都行，工作日晚上可以，周三不行", "Weekends work, not Sunday morning". The sheet says back what it
  understood, a line each, before anything changes. `sentence.ts` reads it with rules, no model.
- Anything that changed many cells can be taken back from the bar for seven seconds; one tapped cell
  offers its hours there instead (below).
- **Who you are is asked last**, with the names the host is waiting for to tap. Until then what was
  tapped is a draft kept on this phone, and survives the page being closed.

**Everyone's** opens with the answer: the best time in large words over the table, and who can make it (from
the second answer on; one person alone sits at a table that's waiting for the others).
A swipe goes to the second and third best (dots under the words say they're there), the turntable turning
with the finger and people getting up and sitting down. Whoever is still to answer has a stool with a dashed ring (with their name, where the host wrote names),
and a line under the table with a button to nudge them. Under that, all the times: each cell fills like a cup with the share of
people who are free (stripes for those who will try), with the number on it; full, it turns to ink; the
best has a ring and a star. A tap says who. The names over the grid pick whose times it counts. With 15
days or more, a small calendar of them comes first (`Glance.tsx`); on a computer a card by the mouse
says who is free. The host has one main button, 就定周六晚上, and everything else (who's asked, by when,
how few is too few, filling in for someone, another phone) behind 管理. When everyone who answered is
busy, it says so and offers other days, with the same people and title.

A guest who has filled in is done, and the bar at the bottom says so; its button tells the group, which is
how the host hears of it: a page in WeChat can't notify anyone. The words list who has filled in, one to a
line as a group counts itself in, then the best time so far. With everyone who was asked in, that button
is the page's one amber thing, and the words ask the host to set the time.

**The ticket** has the date, what it is, the weather, where it is, who's coming and who hasn't said; adding
it to the calendar and telling the group; then what's left: what time to start, where to eat, what to play, and, for
a guest, a gathering of their own (before there is a ticket, that stands at the end of the page). Whoever
it doesn't count yet, a friend who opens the link late or one who had said no, has one thing to do, under
the thumb: 我也来. It asks their name if the phone doesn't know it, marks them free for the time that's
set (all of it) and leaves their other answers alone; a start time tapped on the way is saved too. The
group message names those who haven't said, over the link. On any time's own sheet (a cell of everyone's
grid, the heads on the ticket) I can change my answer to that one time.

**A wide screen** (from 900px) has my times on the left and the table on the right, changing as I paint.
A phone held sideways has the question on the left and the grid beside it.

**Every sheet** follows the finger down by its top and goes when let go far enough or flicked; a tap
beside it, Escape and the phone's back button close it too. The page under it is ready at once.

**With a phone's keyboard up**, a sheet stands on the keys (2026-12-22). A keyboard comes up over the page,
which keeps its size, so whatever is at its foot is behind it: in an iPhone's Safari that was the sheet
asking a friend who they are, the last thing they do. `src/client/keys.ts` tells the page how much of it
can be seen, and styles.css keeps the sheet, and any notice, to that. With little height left, over the
keys or with the phone on its side, a sheet draws itself together, and the field and its button stay in
sight. A name that can't be saved for want of a signal is told right there, goes on trying, and once it's
through the page goes on to the table by itself.

**From one page to the next** nothing is cut (2026-12-22): the dish in front of the turntable flies to where
it stands on the gathering's page, its title with it, and the turntable's amber draws in under it, into the
round table, into the plate beside the title, or out over the page where the ticket lies. The way back is
the same the other way round: the dish lands in the list at the top, where that gathering now is, or on
the turntable when another like it was asked for. The two are pages of their own, since WeChat's share
sends the address a page was opened with; so the browser does the carrying (view transitions between
pages: Chrome 126, Safari 18.2; any other changes pages as pages always have). It carries things to where
they stand in the next page's very first frame, which has to be whole for that: the gathering comes with
its page, and a page come to from here waits for its script (`blocking="render"`, set by the Worker from
the Referer). What flies and how is in `src/client/carry.ts` and in `styles.css` under "from one page to
the next". With reduced motion nothing flies.

**A link in a chat** shows the gathering's name and a picture of its table with the right dish on it
(WeChat shows only the title): how many have filled in, from the second on, and once the time is set, the
time (`card.ts`, `worker.ts`).

### Periods of the day

A new gathering asks by the period of the day, five to a day, each with its hours (`partsOf("periods")`
in `src/engine/slots.ts`), or by the day:

| 凌晨 Night | 早上 Morning | 中午 Midday | 下午 Afternoon | 晚上 Evening |
| --- | --- | --- | --- | --- |
| 0:00–6:00 | 6:00–11:00 | 11:00–14:00 | 14:00–18:00 | 18:00–23:59 |

In sentences 凌晨 is "early hours" in English: 凌晨 on a Saturday is what English calls Friday night. The
evening ends at 23:59 inside; people read "24:00" and "midnight". English says times by the twelve-hour
clock ("7:30–10 pm"). Gatherings made before 2026-11-14 were asked by the half day (上午, 下午, 晚上); they
open and save as they always did.

### Times to the minute

Someone free for only part of a period says which part, to the minute (Steve, 2026-11-14). The rules are
in `src/engine/minutes.ts`, the sheet in `ui/Times.tsx`. Only gatherings asked by the period have it.

- After a tap on a cell, the bar offers "只有几点到几点？". The sheet has the period as a line with a handle
  at each end (drag either; with a keyboard the arrows move a minute, Page Up and Page Down a quarter of
  an hour), two time fields to type into, and one button that gives the same hours to the same period on
  the other days answered. A time is half an hour or more; all of the period is the slot itself.
- A person's times are kept with their answers: `times: { "2026-11-21:eve": [1170, 1335] }`, minutes from
  midnight, up to but not including the second.
- The best three go by each slot's best stretch: the one the most people can make all of, then the most
  who will try, then the longest, then the earliest. So someone free only before seven and someone free
  only after eight don't count as meeting. With people who must be there, it is the best of the stretches
  they can all make. A best stretch that is the whole period counts everyone who answered it.
- Setting a time sets that stretch (`settled.from`, `settled.to`); a host can adjust it afterwards.

### Holidays

A dot by the date, and under the band what the day is (`daynotes.ts`): "25日 圣诞节（放假） · 连休到周日". The
dates were looked up and sit in `src/engine/holidays.ts` with their sources, to the end of 2028. After
that the grid says nothing until the next years are added there.

### Weather (天气)

The best times, a slot's sheet and the ticket say the weather where the forecast reaches (Steve: the
recommended times should): "40% 可能下雨 · 最低 3°", "有雨 · 最高 8°，适合室内" when rain or snow is likely.
The words for the group chat and the ticket's picture say it too.

- The forecast is Environment and Climate Change Canada's for Vancouver (open data, free, no key):
  MSC GeoMet's city page weather as JSON (`WEATHER_SOURCE` in `src/engine/weather.ts`), a day and a night
  for about six days ahead and the next 24 hours by the hour. Its licence asks to be named, and is.
- `/when/api/weather` gives it to the pages in a small shape (`readForecast`), kept half an hour in each
  Cloudflare data centre. Under test it gives none; the browser tests hand the page their own.
- A page asks only when one of the days is in the coming week, and again when it comes back to the front
  half an hour later.

### Who's still to answer, and the words for the group chat

A page in WeChat can't send anyone a notification, so the page gives words to paste into the chat.

- **Who's asked** (要请谁): the names the host means to ask, a line each or with 、，, between, 40 at most. A
  name counts as answered once someone of that name has a row; letters match in any case or width.
- **How many** (连你一共几个人, `seats`): one tap instead of names. The table is then set for exactly that
  many, the free chairs dashed, and everyone sees how many are left. The host is asked over the table
  while nobody else has come, and again under it later. Names go before a number; either way the page
  knows when everyone's in (`leftOf` and `everyoneIn` in `invited.ts`), and says so on every phone, in the
  link's title and to whoever is asked to call the host.
- **坐满就自动定** (`auto`, a switch under the table, off until the host turns it on): once everyone's in, the
  server sets the best of the times all of them are free (`everyonesTime` in `rank.ts`), at the stretch they
  share. Nobody "will try" at such a time; with none, it's left to the host. The last one in is seen sitting
  down, then every page turns into the ticket. Choosing again turns it off. The switch lies below the table,
  so it's also offered in one tap once the host has said how many, or who.
- **Answer by** (截止时间): one of the coming evenings with a tap, or any day and time. When it comes, every
  page marks it passed and who is still to answer. Answers are still taken after it.
- **到点就自动定** (the same switch, `auto`, with a deadline): one person who never answers would hold the time up
  for good, so when the deadline comes the best time as things stand is set, the one over the table
  (`leadingTime`). It takes two answers and a time that will do; otherwise it stays open. The gathering's alarm
  wakes it then, with no page open (`settleIfDue` in `event.ts`), and a deadline has its say once: turned on
  after it, or chosen again, nothing sets itself until there's another. It's offered in one tap once a deadline
  is set; and where the switch is on without one, a deadline is. With everyone in and a time for all of them
  neither is: there's nothing to wait for, and turning it on would set the time on the spot.
- **The words** (`src/engine/copy.ts`): an invitation; from the second answer on, how far it has got
  (`rollText`); a nudge, by name where the host wrote a list; the result. Three tones (正经, 轻松, 搞笑),
  three lines each, in the page's language or the other one. The tone a phone last picked stays
  (`when.tone`). They never start with `#接龙`: WeChat turns that into a list of its own, where people sign
  up without opening the link.

### What time to start (几点开始)

Once the day and the period are set, the host picks 2 to 5 half hours to ask about; everyone taps the
ones that suit them on the ticket; the host sets the one most people tapped. The start becomes the set
time's `from`. Having asked, the host is taken up to the ticket and offered the group message, which
names the times over the link; a guest who's further down the page is told, with a way up. Kept as
`starts` on the gathering and on each row; the rules are in `src/engine/start.ts`.

### Filling in for someone (代填)

For parents, or a friend without WeChat. Under 管理, "for whom" takes a name; the grid is then theirs, the
page a shade warmer and the question says whose times these are, until "done". The row is marked 代填 and
has no key; the same name again carries on with it. If they later fill in themselves, the host is told
the other row can go.

### Pictures to pass around

Drawn in the phone when asked for and never sent anywhere (`src/client/picture.ts`), 1080 × 1440, a JPEG
of about 150 kB: the **invitation** is the table from above with the code on its turntable and free
places round it; the **result** is the ticket. The code has the gathering's dish in its middle (error
correction Q; the plate hides under a tenth of it), and the browser tests scan it, also in a smaller,
poorer copy. In WeChat a page can neither share nor download, so the picture is pressed and held: the
page allows that on the picture and nowhere else.

### Once the time is set

**Add to calendar** gives an iPhone, an iPad or a Mac the gathering's calendar file,
`/when/api/e/<code>/calendar.ics` (`src/engine/ics.ts`; there only while a time is set), and everything
else Google Calendar with the event filled in; the other of the two is the link under the buttons. Inside
WeChat neither opens, so there the button says how to get to a browser. Without minutes the event runs
for the slot's usual hours (`PART_HOURS`: the evening goes in as 18:00 to 22:00).

**What to play** goes to 开席, the site's home page.

### Where it is (去哪儿)

The host writes it (2026-12-23), on the ticket (加上地点) or, while the time is still open, from 管理: a name, an
address, or what a phone's map puts on the clipboard, all in one field. Of a paste, the map's link is kept for the
tap and the rest is the name; a link alone is asked a name for. Only Google's and Apple's maps are opened from a
ticket (`mapLink` in `src/engine/spot.ts`): the ticket is changle.ca's page, and a link to anywhere else would be a
stranger's link on it. Without a link the tap searches Google Maps for the words, but not for somebody's home
(我家, or the name of someone at the table with 家 after it). The last four places a host wrote are one tap away
the next time.

It then stands on everyone's ticket, on the invitation under the question, in both calendars, in the words for the
group and on both pictures; and 去哪吃 becomes 怎么去. Not in a link's title in a chat: it may be somebody's home,
and the page is one tap away. For a call between places there is none.

**Or it's chosen in 随便** (changle.ca/eat). 去哪吃 takes the host straight there, with the day, the meal's time and
which ticket it's for: `/eat/?from=when&date=2026-11-21&time=18:30&occasion=friends&ticket=<code>` (`eatLink` in
`src/engine/after.ts`, which has the meal times; 随便 plans up to four weeks ahead, and for a day further off the page
says from when). The table opened there puts itself on the ticket, from the host's own phone (`src/ticket.ts`), and
everyone who has the ticket sees 正在选去哪吃 with the way in: 随便 already knows them by the name they have here. Once
the table has chosen, the ticket says what. Google's terms don't let anyone keep what its map says of a restaurant, its
name included, only its own number for it: so the ticket keeps the table (its four digits and when it was opened,
since the digits are used again), and every page asks the table (`src/client/eat.ts`: every ten seconds while they
choose, every minute after). The name goes along to a calendar file in its address, for that one file. Three days
after the meal 随便 deletes the table, and the line goes with it.

### Splitting the bill (算账)

From when the time that was set begins (`slotBegins`: its start, or its period's; a whole day from midnight on), the
ticket's main button is 算账, and the page redraws itself at that moment. The date takes two lines from then on, and
the dish is smaller on a small phone, so that the slip and the main button are both on the first screen (390 × 664 and 375 × 553). Two weeks after it, the next time comes first and 算账 second.

1. The ticket hands everyone it counts over to 两清 (changle.ca/split): their names, their ids here, the gathering's
   name and its day, in the tab's own `sessionStorage` and never in a link (`site/src/split/table.ts`, which both tools
   use). Someone the ticket doesn't count yet says who they are first, and is counted.
2. 两清 opens on 记一笔 with all of them in it: the amount is all there is to type. Once it's recorded, 两清 tells
   `POST /when/api/e/<code>/ledger` which ledger it is, and goes back to the ticket.
3. A slip prints out from under the ticket (`src/client/ui/Bill.tsx`), on every phone that has it open and the first
   time any other opens it: what it came to, who paid, what each one's part is where that is the same for everyone,
   and what is mine to pay or to get. Its sums are 两清's own (`src/engine/bill.ts` over `site/src/split/core`), read from
   `GET /split/api/ledgers/<id>` with the ledger's key as the page opens, every half minute and whenever it comes back to
   the front, and soon again after a look that came to nothing (a restaurant's basement); a phone that holds the ledger shows its own copy at once. Everybody square: it is stamped 两清.
4. The main button is what is mine to do: 转给小美 (straight to 结清, as myself: nobody asks who I am), 发到群里 for
   whoever is owed, 再约一次 once it is all square. The link sent is the gathering's, whose ticket lets each of them in;
   where the ticket can't let everyone in (somebody was added in 两清, or the host had filled in for them here), it is the
   ledger's own invitation. Whoever isn't in it is told whom to ask for that.
5. Dinner, then karaoke, then the taxi: whoever paid for the next one taps 再记一笔 on their own ticket. 两清 opens on
   记一笔 alone, as them, on the day it was, and comes back here (`view: "add"`), where the new total shows itself
   (`cameTo`), as it does on a ticket that lies open. The slip itself opens the ledger.

A ledger that can't be opened any more (deleted, or its owner changed the key) is said to be so, and 算账 starts another
in its place. Without a signal the button says so and stays, except on a phone that has 两清 already, where the whole site
opens without one: what is recorded then reaches the ticket when there is a signal. The link's title in a chat says that
the bill is in, and so does the front page's list, with a red dot until it has been looked at.

### Time

Vancouver time is UTC-7 all year: B.C. stopped changing its clocks on 8 March 2026, and every day in a
gathering is after that. `src/engine/time.ts` has the offset once; nothing asks a phone's or the server's
time-zone table (some still say UTC-8 in winter). A gathering where people meet is in Vancouver's time
for whoever opens it: someone in Toronto asked to dinner here needs to know when it is here. A phone on
another clock (`offClock`) says so: "都是温哥华时间" over the grid, and by the time that's best or set.

### A call between places (跟外地的人视频)

There are two ways to one:

- **The phone on the turntable** (视频聊天, the thirteenth dish, beside the hot pot and so in sight at once).
  Tapped, it asks where everybody is (大家都在哪？, `ui/Cities.tsx`), as the pencil asks for a title; turned to
  by hand, or brought round by words like 视频 in the title, it only asks in the line beside the button, and
  the sheet comes when it's sent. This phone's own city is in the call already. The twelve usual ones are a
  tap each, the rest are found by their own name, their country's or their province's (`src/engine/places.ts`,
  also as Hong Kong and Taiwan write and call them) or under 全部城市, and with every tap a strip of the day
  here shows when everyone is awake. The next call starts with the last one's cities. With nobody away
  (大家都在温哥华) it is a gathering like any other. Cities belong to the phone: turned to another dish they're
  put aside, but a title of one's own (跟爸妈聊天) keeps them, and the phone with them: `dishOf`
  (`src/engine/activity.ts`) is the dish of a gathering, by its title and then by its cities. Everything that
  draws one asks it, the picture a link carries into a chat too.
- **The world clock** (世界时间, `/tools/clock`) finds the hours when everyone in its cities is awake, and its
  约视频 comes here with them: `/when/?c=vancouver,china&t=20261227T0200Z`, the cities by its ids and a time it
  found (`callLink` in `site/src/tools/clock/link.ts`, read by `fromClock` in `ui/Home.tsx`). People that far
  apart aren't off to eat or to play, so there is no turntable then: the phone stands on the table alone
  (`ui/CallTable.tsx`), under it the hours when everyone is awake, by the clock here, and all there is to pick is
  the days. A call made again (再约一次) comes the same way. With its cities all taken off again the turntable is back.

On a screen lower than 700 px (every iPhone in Safari but the largest) and on a wide one the line stands
beside the button instead of over it: the days keep their room, and nothing moves when the phone comes to
the front (`where.spec.ts`). The gathering made keeps `places`, and it is a call:

- **It asks about the hours when all of them are awake**, seven in the morning to eleven at night by
  each one's own clock, and leaves out the periods that have none (`awakeHours` in `src/engine/call.ts`;
  when they never are, the hours when the most of them are). The room works them out once, as the
  gathering is made, and keeps them (`hours`): every phone asks about the same ones. A period's minutes
  are then those wherever they count: the best stretch, a start time, the calendar.
- **Everyone reads it on their own clock.** The grid has the reader's days across and hours down
  (`lay.ts`): Saturday evening here is under Sunday, beside "9–14", for someone in China. Where the
  clocks change there, a new band starts with the new hours. Everything a screen says about a time goes
  through `reader.ts`. What is kept and sent is Vancouver's time as ever, so an answer is the same slot
  for everyone.
- Whose clock is the phone's own (`readerZone`). It is said under the question, "都是中国时间", and a tap
  there reads the page by another place's (`Clock.tsx`), on this phone only.
- **What is passed on has the time in every place**: the words, the link's title, the result picture. The
  ticket lists them under its date. In place of where to eat it has the way back to the world clock at
  that moment.
- Saying it in words, another gathering's answers, the early hours and the weather are about Vancouver,
  so a call doesn't offer them. And nobody paid for it: when its time comes, its ticket has no bill.

`zone.ts` turns a moment into a place's day and minutes with the phone's own tables, except where those
can be old (Vancouver, and Alberta and Manitoba, which stopped changing their clocks too). `cities.ts` is
a copy of the clock's list, as `track.ts` is of the site's counter: this app is built on its own. A test
holds the two together, and `when.yml` runs it when the site's list changes.

### Every week

每周都这个时间: under the two buttons of the ticket its host has a switch, for a call home on Sundays and for
badminton on Saturdays alike (nobody's birthday has one). What is kept is the time that was set and
`weekly`; the ticket, both calendars, the words, the picture and the list on each phone are about the one
that is next, or on now, which `turnOf` (`src/engine/weekly.ts`) works out from it. So a ticket turns over by
itself once that evening is over, on a page left open too.

- **The people and the place stay the same.** What one of them has of its own is kept beside that (`once`, by
  how many weeks after the first it is): who can't make it, or comes to that one alone (`who`); another place
  (`spot`); that it isn't on (`off`). The rules are in `weekly.ts`; the room takes them from the last one, whose
  bill goes by who was there, to eight weeks on. The weather is that day's.
- **Those to come lie under the ticket** (`src/client/ui/Weeks.tsx`): a month of little tickets, each with how
  many come. Everyone is there every week unless they say otherwise, so there is one thing to do: whoever
  can't make one taps it (`POST …/come`). It is torn off, and its dashed place is left, as at the table.
- Somebody the ticket doesn't count yet has two ways in: every week, or just this one, which is then the only
  one in their calendar (`calendar.ics?alone=1`, with an id of its own). The host can say it for whoever only
  said so in the chat (the heads on the ticket, then a name), and add somebody who has no phone to.
- The host leaves one out with 这次不聚: the ticket goes on to the next, the words for the group say which is off,
  and the calendar file has it as an `EXDATE` (Google's link has no way to say so). A tap on it puts it back.
- Its place is for every week, or for this one alone (只有这次). A table in 随便 is always this one's.
- **Each of them has a bill of its own**: the ledger on the ticket has the number of the one it is for (`n`,
  `billedAt`), and its name in 两清 has the date. Once that one is over, its slip lies under the next one's ticket,
  for whoever is in it, until everybody has paid; while there is none, the first little ticket is 算账, with
  everyone who was there then. The next one's bill takes its place on the ticket; what somebody still owes of the
  last one, 两清 offers to bring along (`site/src/split/carry.ts`).
- **The same time is the same by the clock of its first place**, the city it was made in. Between Vancouver
  and China nothing ever moves; a call made in Toronto stays at nine there when its clocks change, and
  is an hour off for the others, on their own tickets too.
- The calendar file says `RRULE:FREQ=WEEKLY` in UTC, which no phone's old table can get wrong; only where the
  first place's clocks do change does it name that zone, with its rules (`VTIMEZONE`). Google is given the
  reader's own zone as long as that keeps in step, or it would go by the reader's clock wherever they are.
  `SEQUENCE` goes up with the gathering, so a calendar that has the one alone takes the new one for it.
- Turned off, it stays at the one that is next (`weeks`), as a calendar does with the last of a series. It
  can be turned on after the first one too: the ticket turns over to next week's.
- After the first one the days it was chosen from say nothing any more: the grid under the ticket goes, and in
  place of choosing again there's a way to find a new time with the same people. Its hours can still be changed.
- A link in a chat has no date on it (每周六 19–20 点（温哥华时间）), so it is right for as long as they go on. The
  words for the group do have one, from the second on, and who can't make it.

## Run it

Node 22.

```sh
cd tools/when
npm ci
npm run dev            # builds the pages, then http://127.0.0.1:8787/when/
```

To reach it from the site running locally, start it on port 8796
(`npm run build && npx wrangler dev --port 8796`): the site's `/when` is proxied there
(`site/vite.config.ts`).

## Tests

```sh
npm run typecheck
npm test               # the rules, the room, the design rules (tokens only, both languages)
npm run test:e2e       # phones in a browser against wrangler dev (installs: npx playwright install chromium)
```

两清 is another Worker, so its pages and its ledgers are stood in for here (`bill.spec.ts`); the other side of the hand-over is
in `site/tests/split-table.test.ts` and `site/scripts/split_check.ts table`. To walk the two together on one computer: this tool on port
8796 (`npx wrangler dev --port 8796`), 两清's server on 8794 and the site's own `npm run dev`, which passes both on, at 127.0.0.1:5173. Look at
the built site too (`npm run build`, `npx vite preview`): React draws pages there more than once before they are up, which the dev server didn't show.

On a computer where Playwright's browsers can't be downloaded: `PW_CHROME=1 npm run test:e2e` uses
the computer's own Chrome. CI (`.github/workflows/when.yml`) runs all of it, the browser tests in
Chromium and WebKit.

What only a phone shows is looked at in one: a label on a pull request asks for it, and the run's summary says
what was found (none of them blocks a merge).

| label | what | how long |
| --- | --- | --- |
| `android-finger` | Chrome on an Android phone (Google's emulator), with a finger: taps, drags, the phone's own keyboard, the phone on its side. Of every field and button it says where it was and whether the finger reached it, with a picture of each step (`scripts/android`) | 4 minutes |
| `ios-finger` | the same in Safari on an iPhone (Apple's simulator, on GitHub's Mac, with Apple's own test tool: `scripts/ios/finger`) | 20 minutes, and the wait for a Mac, up to an hour |
| `ios-when` | Safari on the iPhone again: the pages go through themselves and are filmed at a fifth of their speed, for what flies between them and how the bill prints (`scripts/ios`; an empty page stands in for 两清's) | 15 minutes, and the wait |
| `webkit-when` | the last one in WebKit on Linux | 3 minutes |

The first time the two fingers were sent (2026-12-23) they found the sheet behind the keyboard mended, and a
turntable that turned back when it was flicked on a slow phone (`wheel.spec.ts`).

When looking at a change, look at it at **390 × 664** (an iPhone in Safari), **375 × 553** (a small one) and
in WeChat (393 × 753), not only at a phone's full 844: that is how the evenings came to be under the
button for a day (2026-12-21). `sizes.spec.ts` and `opening.spec.ts` hold every screen to it.

## Design

`docs/DESIGN.md` rules, with one exception: this tool is bright, not night (2026-12-21), as 跟一单, 心里有数
and 随便 are. Colors, type sizes, corners, shadows and timings all come from `src/client/tokens.css`, a
copy of `site/src/styles/tokens.css`: when the site's file changes, copy it over (a test compares them,
and CI runs when it changes). The day's own colors are made from the site's (cream, night, the tools'
amber) at the top of `styles.css`; `tests/design.test.ts` lets no other color, size or duration in.

- Never color alone: 有空 is solid with a tick, 尽量来 striped, a cup has its number, the best its ring.
- What a finger moves follows it exactly (transform, written straight to the element), goes on at the
  speed it was let go at (`letgo.ts`), and can be caught on its way. With less motion, things fade.
- Rows and columns are sized by what's there: names, dates and hours never leave their cells, with the
  browser's text at 150% too.

## Live

Since 2026-11-12, at changle.ca/when. Merging a change to `tools/when/*` into `main` deploys it: the
Worker `when` is connected to this repository in Cloudflare (Workers Builds) with **root directory**
`/tools/when`, build command `npm run build`, deploy command `npx wrangler deploy`, production branch
`main`, build watch path `tools/when/*`, preview builds off, and the build token 随便 also uses. The
routes (changle.ca/when and changle.ca/when/*) and the two Durable Objects are in `wrangler.jsonc`; there
are no secrets. The build shows up as the check "Workers Builds: when" on the merge commit.

A new version takes up to a minute to get around, and until then a phone can have the page from the one
version and ask the other for its script or styles, which isn't there. The page opens itself again then, as
changle.ca's own do: eight times in two minutes at most (`src/client/early.ts`). The styles are the script's
to look for before it starts; in place of a script it doesn't have the server gives one that does only that
(`assets/early.js`). `tests/e2e/early.spec.ts` plays an update.

The bill's sums and its hand-over are 两清's files (`site/src/split/core`, `format.ts`, `table.ts`), built into this tool's
page. The watch path doesn't cover them: a change to those alone is on the ticket from this tool's next change on.

The `Content-Security-Policy` header in `src/server/worker.ts` lets a page run its own files and
Cloudflare's visitor statistics (Steve asked for them on 2026-11-13), and send the site's own counter to
rooms.changle.ca. Cloudflare's inline bot check is turned away: one line in the console, nothing a
person notices.
