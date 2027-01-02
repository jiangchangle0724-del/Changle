# 玩什么 · What's On: the contracts

Read this and your task card; not the whole plan. The plan is `docs/whats-on-v2.md` (Steve's
brief); where this file and the brief differ, this file says how the brief is being done.

## What it does

Every morning at 06:00 Vancouver time a scheduled run reads Greater Vancouver's events for the next
14 days from each source, stores them in D1, and publishes one JSON to KV. The page and the API
read only that JSON. Nothing is ever fetched while someone waits.

## The free plan, and what it means for the code

The Worker runs on Cloudflare's free plan (Steve's decision, Oct 31). Per invocation that is
10 ms of CPU (waiting on the network doesn't count), 50 D1 queries and 50 outside fetches; per day,
1,000 KV writes and 100,000 requests. So:

- **A run is many small steps.** The scheduled handler (`src/worker.ts`) calls `runDay`
  (`src/run.ts`), which calls each step through `ctx.exports.Steps`, a request of its own with its
  own 10 ms. One step = one part (a page) of one source: fetch, keep the raw answer, parse, store.
  Then a publish, four steps: what's in the database, the list (merged and stored), and its edition in
  each language (below). At most 31 calls a trigger (Cloudflare allows 32 invocations per request): 27
  steps and the publish's four.
- **A morning has a trigger every five minutes**, from 06:00 to 07:55 (one cron; `morningTurn`).
  Each goes on where the last stopped (table `runs`: the next source and part), so a run has room for
  540 steps by 07:40. It publishes once every source is done (about 170 steps: at about 06:30); the
  07:40 trigger publishes whatever it has, and sources not reached that day keep yesterday's events.
  (Until 23 December 2026 they were 20 minutes apart, 30 steps each: 91 steps were out at 07:01.) On 2 December 2026 a run
  needed more than 90 steps (Showpass 35, the Vancouver library 12, Meetup 11, Eventbrite 11), when
  only the three at 06:xx ran: Eventbrite and Ticketmaster weren't read that day.
- **A step stays well under 10 ms of CPU.** Measure a parser on its biggest saved page: at most
  about 5 ms warm. Page sizes are chosen for that (the library: 25 events a page).
- **One statement per table per step.** Rows go to D1 as one JSON parameter through `json_each`
  (`src/store.ts`), whatever the count.
- **The Chinese is written every hour, at :05** (`src/ai.ts`, a second cron): the events the
  published page shows, not over yet, that have no Chinese name or whose text changed since. Each
  step is one Workers AI request for 15 events (`AI_MODELS`: `@cf/google/gemma-4-26b-a4b-it`, and
  `@cf/qwen/qwen3.8-27b` only when Gemma can't be asked; until 20 November `@cf/qwen/qwen3-30b-a3b-fp8`,
  retired that day), three steps at a time,
  each handed its own 15 by id (with offsets they took the same ones, one step's writes shifting the next's),
  at most 10 rounds (30 steps and the publish) or 12 minutes; then it publishes again, unless the
  morning's run is under way. Since 23 December, 8 rounds: first, organizers to follow that are new, and
  their events (at most 7 steps, `src/arrival.ts`), and where the list's places are (below), at most 2
  steps of 8 venues; a publish then also when places were found. Since 3 December
  (v5) the same answer has an English sentence too (`"e"`, `summary_en`: the English page had none),
  with the Chinese one's rules (`groundedEn`: no praise, no people or country the source doesn't say;
  when it breaks one, or isn't English, only the English is left out). Workers AI's free allowance is 10,000 neurons a day: the first pass
  over ~650 events takes about a quarter of it, a day's new events a few percent. When it's used up
  the AI answers with an error and the next hour tries again; nothing breaks.

D1's free plan also allows 5 million rows read a day, and nothing is ever deleted: every event of
every past day is still in `events`. So what runs often reads the events not over yet (the index on
`end_utc`, `events_end`), never the table: a publish reads some 2,700 rows whatever the history,
and the hourly settle's two statements some 18,000 for 900 events (`tests/rows.test.ts` counts them
with D1's own `meta.rows_read`, with and without 1,500 past events). Until 10 December 2026 the
twins' update took each text's every twin since the first day by the index on source and text: one
more row read an hour for every event ever stored (`INDEXED BY events_end` since). A new statement
that runs hourly or per step gets the same check before it merges.

## Types (`src/types.ts`)

- `NormalizedEvent`: one event as a parser hands it over. Facts from the source only; nothing
  guessed (unknown is `null`). A recurring event is one per date, within the run's window.
- `Venue`, `Source`, `FetchLog`, and what's published: `PublicEvent`, `Published`.
- The lists: `CATEGORIES` (8), `AREAS` (7), `TAGS` (9). Never add values outside them.

Fields follow schema.org/Event: `start`/`end` = startDate/endDate, `status` = eventStatus,
`place` = location, `priceMin`/`priceMax`/`isFree` = offers, `organizer`.

## The 10 categories and the 7 areas

One definition for everyone: the parsers' rules, the AI (task A3) and the golden set. Each event is
in exactly one category.

| `category` | 中文 | English | What belongs |
| --- | --- | --- | --- |
| `social` | 社交聚会 | Social & Meetups | language exchanges, conversation circles, board-game nights, industry and tech meetups, singles events |
| `concerts` | 演唱会 | Concerts | singers, bands, rappers and DJs on a stage: pop, rock, hip-hop, K-pop and C-pop, EDM headliners, music festivals |
| `shows` | 舞台演出 | Stage Shows | plays, musicals, comedy, dance, magic, classical and choral concerts, opera |
| `nightlife` | 电音夜店 | Clubs & EDM | club nights, DJs, raves, parties, theme nights, a bar's night |
| `food` | 吃喝市集 | Food & Markets | night markets, food festivals, farmers' markets, tastings |
| `outdoors` | 户外运动 | Outdoors & Sports | hikes, skiing, runs, games to watch, sports to play |
| `arts` | 文化展览 | Arts & Culture | museums, exhibitions, talks, author events, book clubs, films and film festivals |
| `festivals` | 节日庆典 | Festivals & Holidays | fireworks, light shows and lantern festivals, Lunar New Year, Diwali, Christmas markets |
| `family` | 亲子家庭 | Family & Kids | made for children or families: storytimes, kids' workshops, children's shows, farm visits |
| `career` | 求职就业 | Jobs & Careers | job fairs, hiring events, résumé and interview help, job-search workshops, career planning, employment services' sessions |

When two fit: made for children decides `family` first; then what people mainly do there (a band's
concert is `shows`, a DJ night at a club `nightlife`; a Christmas market is `festivals`, not `food`).
The menus list them in this order (`CATEGORIES`). `concerts` since 3 December 2026, with `shows`
(was 演出音乐 / Concerts & Shows) and `nightlife` (was 夜生活派对 / Nightlife & Parties) renamed (Steve,
3 December: "Harbour Event Centre, the PNE, stars' concerts, EDM DJs and nightclubs… a new category";
`src/music.ts`): Ticketmaster's segment "Music" and Showpass's category "music" say it's music, and
which of the three is decided when publishing, over what was stored: classical (Ticketmaster's
genre), on a theatre's bill (Showpass's "arts_and_theatres") or by its name a choir, an orchestra, a
recital, the Messiah (not a singer's "Holiday Orchestra"), `shows`; a listing running more than 36
hours (Astra Lumina's night walk, a weekend's festival) `festivals` with a fair's or a season's
label, `outdoors` with the outdoors', else `arts`; from 10 pm to 4 am anywhere, or from 9 pm outside
an arena, a theatre, a centre, a hall or a ballroom, `nightlife` (since 4 December: a band at a
club at 8 and Victoria Monét at UBC's arena at 9 are concerts); the rest `concerts`. `career` and
`family` stay. Without those labels, the AI says (it's told the three apart, and since 4 December
that a band at a pub and a tribute band are `concerts`, classical, choral and chamber music and a
recital `shows`, a DJ's late night `nightlife`); what it chose as `shows` or `nightlife` before the
split is asked again (migration 0014), and its `concerts` once more (0015). Whoever filed it, a
`concerts` whose name is classical or choral (a choir, a symphony, the Messiah, "classical"…) is
published as `shows`, but a quartet at a jazz club isn't (24 December 2026).
A night out that a seller's label puts under `food` or `outdoors` (Eventbrite's organizers choose it: a
club's guest list, a drag brunch, a cruise party; 24 December 2026) is what its name says (`withName`); so is a class,
an exhibition's opening or a game that a label puts under `shows` (30 December: "Pottery Handbuilding Workshop").
An event nobody gave a category (the source's labels said nothing, the AI answered none: 42 of 812
on 10 December 2026) is published in the one its name says, if it says (`src/kind.ts`, the first of:
for children `family`; comedy, stand-up, improv, a musical, a choir `shows`; "vs", hockey, a hike, a
run club `outdoors`; a tribute, live music, jazz `concerts`; a DJ, a rave `nightlife`; a tasting,
brunch, dim sum `food`; a festival, a market, a parade `festivals`; an exhibition, a film, knitting,
a book club `arts`; a language exchange, trivia, board games `social`), else in the one the Chinese
name the AI wrote says (`kindFromChinese`, 25 December 2026: 「SHIELD / BRYNA MAEVE 音乐演出」), else, when it begins at
21:00 or later, in `nightlife` (30 December). A class, a clinic or tech
help says none and stays without; "holiday" and "Christmas" say nothing. And a story time or baby
time filed elsewhere, by its source's labels or by the AI, is `family` (Steve's own choice stays). Nothing is written back: the stored category stays.
`career` since 3 December 2026 (Steve, 2 December: career events, "WorkBC, MOSAIC…"; `src/career.ts`):
an event is in it when its name says so (a job or career fair, a hiring event, a résumé clinic, a
mock interview, job search, WorkBC, meet the employer, credential recognition, 招聘 求职 简历 面试
就业…; a word that only looks like it isn't: "Interview with the author", "Career retrospective") or a
label of its source does (VPL's "Career & Employment", RPL's "Business & Employment", ISSofBC's
"Find Work"); that is decided when publishing and wins over the AI's choice, except `family`. Only
the rule gives it: the AI isn't offered `career` and an answer that picks it is read as none (on its
first morning it gave it to a citizenship class, a cancer-screening talk, a video-game workshop and
a volunteer programme), and a `career` the AI chose before is published with none. The AI is told
to say in the sentence who may come when the text limits it (only permanent residents, only a
service's registered clients). Other practical help (tax clinics, tech
help, citizenship tests) fits none. The weekend's picture (`/go/weekly`) never picks a `career` event.

The area is the venue's municipality: `vancouver` the City and UBC's campus (温哥华市); `richmond`
(列治文); `burnaby` (本拿比); `surrey` with White Rock and Delta (素里及白石); `north-shore` North
Vancouver city and district, West Vancouver (北岸); `tri-cities` Coquitlam, Port Coquitlam, Port
Moody, New Westminster (三联市及新西敏); `langley` Langley city and township, Maple Ridge, Pitt
Meadows, the Fraser Valley (兰里及菲沙河谷).

## Rules every parser keeps

1. **Times** are Vancouver wall-clock with that day's offset: `"2026-11-01T19:30:00-07:00"`
   (`vanIso` in `src/time.ts`). All-day: the date only, `"2026-11-01"`, `allDay: true`. Date known,
   time not: the date, `allDay: true`, `timeTBD: true`. Local times without an offset (a library's
   `"2026-11-01T10:15"`) go through `fromVan`. Never a fixed offset: B.C. has kept daylight time
   all year since 8 March 2026 (UTC-7), but the time-zone database decides, so older dates
   (with the November change) still read right.
2. **Ids**: `sourceEventId` is the source's own id (Ticketmaster id, iCal UID, the library's id);
   for a recurrence, `UID@YYYY-MM-DD`. The stored id is `source:sourceEventId`, the same every day.
3. **The title** stays as the source has it. **The description** is plain text, at most 600
   characters (`plainText`), for the AI only; it is never shown.
4. **Status**: `scheduled | cancelled | postponed | rescheduled | soldout`. Cancelled events are
   stored (so they come off the page) and never published.
5. **Price** in CAD. `isFree: true` only when the source says the price is 0 (a library program).
6. **Category** only by a rule from the source's own labels (Ticketmaster segment and genre, a
   library's types and audiences); otherwise `null`, for the AI. **Tags** only what the source
   makes certain (free, kids, chinese, newcomers, indoor, tickets). "featured" is Steve's alone.
7. **Place**: name, address, city, postal code, coordinates, as given. The area is worked out from
   the place (`src/area.ts`, by city now; task C5: postal codes and boundaries), never guessed by AI.
   Can't tell: Vancouver, flagged `areaCheck`.
8. **Parsers are pure**: `(raw text, part, window) => { events, more }`, or a Promise of it (the
   JSON-LD one uses HTMLRewriter, which streams). No fetching, no storage, no clock (the window is
   passed in). Every parser has saved real responses in `tests/fixtures/<kind>/` and tests that
   read them. Tests never use the network.

## Storage

D1 (`migrations/`; the Worker applies new migration files itself, `src/schema.ts`): `events`,
`venues`, `sources`, `fetch_log`, `review_queue`, and `runs` (how far each morning's run has got).
Where a venue is (0013, 3 December, `src/geo.ts`), for the map: a source's own coordinates stay
(`geo_by` NULL); every other place the published list uses is asked once by the :05 cron, the most
used first: a street address of the BC Address Geocoder (the province's, open data under the Open
Government Licence - British Columbia; the street with its town, then alone; only a unit, a building
or a block, score 80 or more), otherwise its name, then the name alone, then an address that names a
building of OpenStreetMap's Nominatim (ODbL; one request a second, our user agent, bounded to the
region; not a town, a road or a room). An answer counts only inside the region and in the venue's
own area when that's known (a point in no area only for the Langley area, which reaches into the
Fraser Valley). Before either is asked, a few places they don't find by the sources' name are
written down (`KNOWN_PLACES` in `src/geo.ts`, 12 December 2026: Library Square Pub, Numbers Cabaret,
the Shipyards and its Pipe Shop, the Ferry Building Gallery, New Westminster's city hall,
Metrotown, the Greater Vancouver Zoo, SFU's West Gym), each from the two geocoders' answers for its
own name or street, and taken only where it fits as an answer would. `geo_by` 'bc', 'osm', 'known'
or 'none' (asked again after 30 days; migrations 0016 and 0019 asked them all again once), `geo_at`. A published
event carries `lat`/`lon` when its place has them and they're inside the region (a merged event
takes another listing's when it has none); `/go/api/status` counts `places` (used, located,
notFound). On 3 December's list: 160 of 174 places found (131 by street, 29 by name).
An event's Chinese (0004): `title_zh` and `summary_zh` (`summary_by` "ai"), `text_hash` (what the AI
reads: title, description, venue), `ai_hash` (the text it wrote from and the instructions' version,
`<text_hash>:<AI_VERSION>`: a new version in `src/ai.ts` writes every event again; `!` before it when
the answer for that couldn't be used, and the old Chinese is cleared) and `ai_tries` (answers it
couldn't use for that text and version; after three it stays in English, until either changes). The AI also gets the
source's labels (`source_categories`: Ticketmaster's "Music, Rock", a library's "Storytimes").
Ticketmaster's names (artists, tours, teams) keep the source's own (`KEEP_TITLE`): only the sentence
is the AI's, and the AI's copy of a long name doesn't count against it (`TITLE_MAX`, 40, is for the others). An answer that praises ("知名") or names a people or country nothing in the source backs
("中国新生代歌手" from "Ele Yan") isn't kept (`grounded`). The AI's category goes in `category`
with `category_by` "ai", only where the parsers gave none. Its steps are logged as source `ai`
(`found` asked, `updated` written).
Twins (0005, index `events_text` on `source, text_hash`): the same text in a source, a weekly
storytime's every date or a show's three nights. Only the soonest is asked; its answer, or its try,
goes to them all (`ai_tries` is the most any of them has had). When events were stored since the last
time, and a few times a day for what the AI wrote since (`settleIfDue`, the table `settled`), `settle`
gives twins that lack it or say it otherwise (written before) the commonest answer among them, then
renames a name the AI wrote two ways for one English title (two branches' "Babytime") the
commonest way, a translation before the English kept, a tie by the name itself. Only answers for the
current `AI_VERSION` count; Steve's words, the parsers' categories and Ticketmaster's names stay.
Never edit a migration that has gone out; add the next number and list it in `src/schema.ts`.
Each `fetch_log` row says how its step got its answer: `via` is `fetch` or `handoff` (below), and
`note` why, in a few words.
Eventbrite (0006 and 0011, `eventbrite_follows`): an organizer is followed through one of its
events (`src/follows.ts`: a seed there, or an event let in from a submission) or by its own number
(`EVENTBRITE_ORGANIZERS`). Part 0 of the morning's "eventbrite" step, and every hour until none is
left (`useFollows`, `src/arrival.ts`, up to 3 rounds), asks Eventbrite (`/v3/events/{id}/`) whose up to
30 events not yet asked about are (the oldest first; `organizer_id`, 0018; '' when it doesn't say;
404: set aside; 401 or 403, the token refused: the step's error, so the daily check sees it). Then
each part reads four organizers' own lists of public events, the soonest first
(`/v3/organizers/{id}/events/`, page after page while they're in the window), keeping what's at a place
in Greater Vancouver and for those who come: not "Employer Registration" or an exhibitor's ticket, not a
drinks pass for a night listed as itself, not a fetish night. (Until 23 December it read the events at
the places those organizers used, `/v3/venues/{id}/events/`: an organizer's next event often makes a
place of its own, and 12 of the 16 listed nothing. Not `/v3/organizations/{id}/events/`: Eventbrite
gives that only to the organization's own members, HTTP 403, 29 November 2026.) A step's error for a
page refused is `HTTP {status}: ` and the start of what the site said (160 characters, no key or token
in it). A source with `keys` has exactly as many parts as they fill, `perStep` a part; none: nothing
asked, done for the day (the log's note is the source's `noKeys`). A list that's gone or turned private
while the others answer has no events any more, and the note names it; one that fails is the part's
error, once the others are in, and the next part is still read (`nextKey`, `src/run.ts`); the source is
then not done for the day, so publish keeps what it listed before.
The venues on The Events Calendar (`tribeVenue` in `src/sources.ts`, `src/parsers/tribe.ts`): the REST
API's fortnight by date, 50 a page; times from `start_date`, the site's wall time (its `utc_*` use the
rules of before March 2026); a venue that is one building (Roundhouse, Evergreen) gives an event that
names no place its own, and a room its city; The Dance Centre's calendar is the dance community's, so
there only events that name a place are kept. Harbour Event & Convention Centre (3 December 2026, `src/parsers/harbour.ts`): its calendar page
(Webflow; tickets on Tixr, which has no open list), one part: each card's name, month, day, time,
poster and Tixr link (its id the source's), at 760 Pacific Blvd; the year is the window's, or the next
for a date more than two months before it; from 9 pm a club night (`nightlife`), earlier the AI's.
The PNE (3 December 2026): its iCal export (`pne.ca/events/list/?ical=1&tribe-bar-date=`, The Events
Calendar; its REST API hangs up on robots), 30 events from a date on, a part each two days of the
window while an answer is full and ends inside it: the Pacific Coliseum, the PNE Forum, the Freedom
Mobile Arch.
Big venues and clubs (Steve, 3 December 2026: "the Orpheum, VIFF Centre, Fortune Sound, Rogers Arena,
Mansion… nightclubs"; `src/parsers/venues.ts`). Rogers Arena and Mansion aren't sources of their own:
their events come through Ticketmaster and Showpass, and their sites refuse robots (403). Fortune
Sound Club and Celebrities Nightclub: their own Squarespace event lists (`<site>/events`, the page:
Squarespace's terms forbid `?format=json`), one part each: each night's name, page (its slug the
source's id), date, start and end, poster and words; "sold out" or "cancelled" in a name says so;
from 9 pm a club night (`nightlife`), earlier `concerts`; a page that isn't such a list is an error.
The Vancouver Civic Theatres (the Orpheum, the Queen Elizabeth Theatre, the Vancouver Playhouse, the
ANNEX): their site's list of every event since 2019 (`/umbraco/api/eventsListing/GetAllEvents/`, 2,718
in date order, 1.5 MB, on 3 December 2026), parsed only from the first month starting at most 120
days before the window (170 KB); days only (`allDay`, `timeTBD`), so ranked last in a merge
(`DAY_ONLY_IDS`); their types decide the category: for children `family`; classical, opera, or a
choir or chorus in the words, `shows`; popular music `concerts`; comedy, dance, Broadway, theatre,
variety `shows`; film, visual arts, talks `arts`. VIFF Centre (1181 Seymour St): its What's On, a
page a part (12 films a page, 5 pages on 3 December), each screening a card lists an event of its own
(its instance id), the year the window's or the next for a date more than 60 days before it, free
ones said so, the picture at 600 wide; VIFF Live `concerts`, Kids `family`, else `arts`; a page that
isn't What's On is an error.
The newcomers' organizations on The Events Calendar (`tribeOrg`, 3 December 2026: MOSAIC, ISSofBC,
S.U.C.C.E.S.S.): the same API and fortnight, but only what's in person: not `is_virtual`, not a name
saying online, on line, webinar, virtual or Zoom, not one with no place in Greater Vancouver, not a
time before 6:00 (ISSofBC gives a programme's intake as 1:00 am); each tagged `newcomers`, and
`career` when its name or label is about work (else the AI's). Coquitlam's calendar (CivicPlus, `src/parsers/civicplus.ts`):
times written in "America/Los_Angeles" are the city's wall times, read as Vancouver's; LOCATION gets
commas (name, street, city); the event's page is its DESCRIPTION, the URL being the module's.
Sources read by the AI (0012, `ai_reads`; `readByAi` in `src/sources.ts`, `src/aiRead.ts`): a
WordPress site's posts changed in the last 240 days (Vancouver's North Shore Tourism, EventON's
`ajde_events`, 1 December 2026; from 3 December Tourism New Westminster's `ajde_events`, Tourism
Langley's `event`, Tourism Richmond's `mec-events`, Capilano Suspension Bridge Park's `event` and
Vancouver Opera's `vo_event`), whose dates are only in their words (styles and scripts left out). A post with no month and day in
its words isn't asked about; the rest go to the AI six a request, 18 a step, each part the next ones
(`more`). An answer is kept as far as the words say it: its first day must be named in them (month and
day), and be within a year; a time they don't give leaves the day, an end they don't name is
dropped, a place, address, city, "free" or price they don't say is null; words that name only a last
day after "until" or "through" ("On now until January 10") give a reading from the day it's read to
that day (at most 400 days); a day without a year put in
the year ahead goes back a year when that's at most 60 days back. A post is read once per `modified`
and `READ_VERSION`; one the AI doesn't answer for is asked again; a step none of whose requests are
answered fails (publish keeps the source's events from before). The name is the title before its
last colon, the place after it, else the place read, else an attraction's own (`home`); a tourism
board's event the AI puts outside its part of Greater Vancouver stays in the board's city
(`ownArea`); one post twice (same name and start) is one event; listed unchecked (Steve, 1 December
2026), ranked last in a merge (`DAY_ONLY_IDS`, with the Civic Theatres').
Meetup (0010, `meetup_groups`): the groups followed (`MEETUP_GROUPS` in `src/follows.ts`, put in
on part 0, and a group whose event is let in from a submission), one group a part, each read from
its own public calendar, `https://www.meetup.com/<group>/events/ical/` (`src/parsers/meetup.ts`):
its next 10 events, with no place. Where each is comes from what it says (a city or landmark in its
title or its description's short first line, a venue after "@" or "at", a postal code; else the
group's city), and what's online by its title isn't kept, nor a lesson booked one to one. Meetup
writes its times by the Pacific rules of before March 2026 (PST from November): `meetupZone`
renames the zone so the calendar's own VTIMEZONE is used, and each time is the right instant.
VCC's (`vccPages`): part 0 reads its list of community events and keeps
the pages of those coming up in KV (`vcc:pages:<date>`, 2 days) for the day's other parts, one page
a part.

A home game of a team here is called by its sport and both teams (`src/games.ts`, 25 December 2026):
冰球赛：温哥华加人队对阵洛杉矶国王队. The home sides and the NHL's 32 are written down; a visitor that isn't keeps its
own name. It's there from the morning's publish, before the AI has written anything.
A film has the Chinese name it's known by, or its own (`src/films.ts`, 24 December 2026): what the cinemas (Rio,
Cinematheque, Park, VIFF) file under `arts`, and another's "Film Screening: …". The AI made up names for those it didn't
know. Applied when publishing, with three words of the stage it takes for others (哑剧, 素描喜剧, 脱衣舞).

A place that's only a town or a part of one ("Burnaby", "West End"; `src/towns.ts`) gives the event its area and no place
to go to: its page says the exact place is on the organiser's. A city's calendar that names no place gets its city so.

One event listed by several sources (A4's first step, `src/merge.ts`) is published once: listings
from different sources on the same day, starting within 90 minutes, in the same area, at places
that share a word few places have (or, with none, most of the shorter name: "LEC" is the Langley
Events Centre; or, since 26 December 2026, a street and its number: `doorOf`, `src/towns.ts`, and then two shared
words of their own, since a pier's boats and halls share one), with most of the shorter name's words in the other's (and not only the night's: two "New Year's Eve" parties at one
place are two, unless one's name is all in the other's); or, with no place to compare,
at the same time with nearly the same name. Only those pairs are compared, the place first ("blocking",
as record linkage does it): 1.7 ms of CPU for 800 events, where `similarity()` on every pair would
take the step's 10 ms. The one kept is Steve's (submitted), then the organizer's own, then
Ticketmaster's, then Showpass's; it takes what it lacks from the others (picture, Chinese, price,
category, place), and their links go in `alsoOn` ("也在 Showpass" on the page, "Also on" in the
calendar). Since 2 December also: one source's two listings of one event (UBC's calendar listing an
opera for two departments; Meetup, Wesbrook's market): the very same time and place, every word of
one name in the other's and the rest only framing ("presents"), so "(Ages 8-15)" or a second session
stays; and a day the AI read or the Civic Theatres' list gives (no time; `DAY_ONLY_IDS`) with another source's timed listing that day, same place and
most of the name (North Shore Tourism's "BCMFF World Tour" and Showpass's 19:30), the timed one kept;
when that day's timed listings it matches are two shows, not one (the Civic Theatres' "Chelsea
Handler" and Ticketmaster's at 7 and 9:30, 4 December), the day's listing is left out and both shows
kept, each with its link. And since 4 December a concert or a club night named one way by the venue
and another by a ticket seller (Fortune Sound Club's "PROPAGATE PRES. CRUSH3d" at 10 and
Ticketmaster's "Crush3d (Free RSVP)" at 9): two sources, both `concerts` or `nightlife`, the same
place, within 90 minutes, sharing a word of the name that isn't only the kind of night ("party",
"christmas", "fridays", "free"…) or a number; only between listings nothing else was joined to.
And since 24 December a tourism board's run of days (`TOURISM_BOARDS`) that the show's own people list, over
other days or night by night ("Jack and the Beanstalk", five listings), is left out, its link under theirs; and a
town for a place is no place to compare (the West End's Polar Bear Swim is English Bay's, and says so).
Since 30 December a tourism board's listing with the very same start and end as somebody's own is that event when the
names share a word of their own at one place, or two within a kilometre of each other (Visit Coquitlam's "Light up the
Lake – Lights at Lafarge", at the lake, and the city's "Park Spark: Light up the Lake!", on the plaza beside it), and a
tourism board's page is the last one kept.
A group with two listings from one source that aren't each other's twins (a doubleheader joined
through another source's listing) isn't merged. A twin's link isn't put in `alsoOn`. The publish row's
note counts them; KV `events:merges` keeps the last publish's, each with why. How many the list
that's up has comes from the last written publish row, not from reading the list back.
KV: `events:live` (the published `Published`), `events:zh` and `events:en` (its **editions**, src/edition.ts:
every event in one language as the pages show it, made by the publish, each in a step of its own given
the list as stored; the page, an event's page and the phone's file read these, not the list: at 1,500
events reading the list and wording it was half of a page's CPU), `events:pics` (the pictures `/go/pic`
may make smaller, by name), `raw:<runId>:<source>:<part>` (the raw answer of every step, kept 7 days:
rerun a parser without fetching again; a month of them would fill the free plan's 1 GB), `handoff:<date>:<source>:<part>`
(a part of a library's feed handed over for that day's run, kept 2 days).

## The libraries' hand-over

(Aberdeen Centre's page comes the same way since 24 December 2026: Cloudflare gets HTTP 525 from its server.)
Vancouver's and Richmond's libraries (BiblioCommons) answer the Worker 403 since 2 November, and
200 to the same request from anywhere else; such a source has a `handoff` (`src/sources.ts`). Since
23 December 2026 what's read is each library's own events feed (`/events/rss/all`, RSS with
BiblioCommons' event fields, `src/parsers/bibliocommons.ts`): its terms let a program read its feeds
and nothing else. At 05:50 Vancouver time a GitHub job (`.github/workflows/events-libraries.yml`,
`scripts/libraries.ts`) asks for the feed with the run's own request (`requestOf`; again after a 5xx),
once, and stops reading where the runs' two weeks end (the source's `enough`: the feed is half a year,
3 to 4 MB, the soonest first). `handoff` cuts it into parts of 50 events, each a feed of its own that
says at its end whether there's another after it, and each is posted to `POST /go/api/handoff`. A step
of such a source reads today's part from KV and parses it like a fetched one; only for a part nothing
came for does it fetch, and its `note` says so. One part a request, as one part is one step: the free
plan's 10 ms. The code for both ends is `src/handoff.ts`. (The feed has no event that began before the
day it's read: an exhibition already on isn't in it.)

Since 3 December the job is also set for 18:00 the evening before (GitHub started its scheduled jobs
8 to 10 hours late every day from 25 November to 2 December: the 05:50 one came in the afternoon, and
every morning's list had yesterday's library events). Whenever it starts it hands over the run still to
come (`handoffDates`: before 06:00 today's; 06:00 to 15:00 today's and tomorrow's; later tomorrow's),
and the Worker takes a page for today's run or tomorrow's (kept for it, not read now).

GitHub starts the job hours late most days, so a page that comes after the run went past its library
(table `runs`: published, or its cursor beyond that source) is read when it comes (`src/arrival.ts`):
the same step, through the same loopback binding, a request of its own; its `note` ends `read when it
came`. After the library's last page the list is published again, unless the run is still going (it
publishes itself); after 07:00 it's published either way. A page that comes before the run started,
or before it got to that library, is left for the run. The answer to the job says which (`read`).

The job signs in with GitHub Actions' own OIDC token (`src/oidc.ts`), so no secret is set anywhere.
It asks the runner for a token with the audience `changle-events-handoff` (the workflow has
`permissions: id-token: write`), one for each library, just before handing its pages over. The Worker
takes a token only when all of these hold:

- the header's `alg` is `RS256` (anything else, `none` and `HS256` included, is refused first), and
  the signature checks out with the key its `kid` names in GitHub's JWKS
  (`https://token.actions.githubusercontent.com/.well-known/jwks`, kept an hour in memory and in KV;
  an unknown `kid` makes the Worker fetch it again, at most once a minute; KV is only written after a
  token has passed);
- `iss` is `https://token.actions.githubusercontent.com` and `aud` is `changle-events-handoff`;
- `exp` is in the future, `iat` and `nbf` (when there) are not, a minute either way for clocks;
- `repository_id` is `1431750616` and `repository_owner_id` is `332761129` (numbers that survive
  renames; a fork has its own);
- `ref` is `refs/heads/main`, and `workflow_ref` ends with
  `/.github/workflows/events-libraries.yml@refs/heads/main`;
- `event_name` is `schedule` or `workflow_dispatch`.

A key (`EVENTS_HANDOFF_KEY`) still works when the Worker has one, for runs outside GitHub: the
script sends it instead of a token when it's set.

What decides what's published (`src/publish.ts`): in the window, not cancelled, live, not a merged
duplicate, and seen at its source today, or its source wasn't read to the end today (then what it
listed before stands). A source is read to the end once its last page is read and every page
before it was (`sources.last_ok_run`, set by the step of its last page, `src/run.ts`): when page 3
of 12 fails, the events of pages 3 to 12 stay up from yesterday, not just pages 1 and 2. If a run
has under half of yesterday's events, yesterday's stay up and the log says so.
The last look (3 December 2026, `src/quality.ts`): held back are a pass, a pack of tickets, a
package or a subscription running more than 31 days ("6 Ticket Flex Pack - 2026-2027 Season", "ALL
SPORTS PASS 2026-27", "Ballet Vancouver's 2026/27 Season"; a market's or the lights' season is kept),
anything running more than 366 days (Showpass's "Candlelight" listings from 2025 to 2027), a
company's own party (a name ending "(TEAM)", "(STAFF)", "(GUESTS)", "(PRIVATE)"…, or a staff party:
TicketWeb's "BP Holiday Mixer 2026 (TEAM)", 4 December), and a name with no letter or digit; an end
before its start is dropped and the event kept. The publish
row's note says how many ("held back 10: 8 passes or packages, 2 over a year"). Since 24 December also: a sex, fetish
or strip night whoever lists it, what's only online (its source's mark, its venue or a "(virtual)" in its name; a
career talk stays, with 线上 for its place), a ticket seller's own test, and what's
at a public library on a day they're all shut (a circle that meets "every Friday", on Christmas Day). Since 30 December
also: a council's or a committee's own meeting, and a stage show's run of more than 14 days that Showpass gives by its
first and last day only (it stood in the list on every day between them; the theatre's own listing has its evenings).
An end that is the start itself ("19:00 to 19:00") isn't shown, and a hall booked from 07:00 to 22:00 is a day without
hours (`bookedAllDay`, `src/time.ts`: the PNE's calendar). An end that can't
be the night's is put right when it's stored (`nightsEnd`, `src/time.ts`): a party "till 31 January 00:30" is over the
morning after, a club night a day long has no end said, a show or a concert "19:30 to 20:45" tomorrow ends
tonight. A venue or an
address that names no place ("-", "???", "TBA", "N/A") is published as none (`placeText`); a name keeps
no street or town after it, a street no name before it, and a place that is only its street is said once
(`placeShown`).

## The API

- Submissions (`src/submit.ts`, `src/forms.ts`, `src/owner.ts`; migration 0007 `submissions`):
  `GET /go/submit?lang=` the form; `POST /go/api/submit` (JSON: link, text, image as a data URL
  under 1.5 MB, contact, lang, and `website`, a field only programs fill in) keeps it, the poster in
  KV for 60 days, and reads a draft: an Eventbrite event through its API, a page's schema.org Event,
  else the words (the page's, or what was typed; never 小红书's or Instagram's pages) by the AI. Ten a
  day from one network, a hundred in all. `GET /go/admin` and `/go/api/admin/…` are the owner's:
  the page sends the phone's changle.ca session and the rooms server (`ROOMS`) says if it's the
  owner's. Let in, a draft is an event of the source "submitted" (its poster at `/go/poster/{id}`,
  public from then on), an Eventbrite event's venue is followed, and the page is published
  again. The owner's email is remembered on their first visit, for the mail door (`MAIL`).
- `GET /go/?lang=zh|en&day=YYYY-MM-DD|weekend&cat=x&area=y&price=free|20&q=words&view=map` (bare `/go`
  moves there): the page (`src/hub.ts`; how it works: "The page", below). Without `lang`, the
  browser's first language decides (Chinese if Chinese, English otherwise), and a line of script then
  follows the language chosen on changle.ca (`lazysusan.settings.v1`). Since C13, only the unfiltered
  day it opens on and `?day=weekend`, in Chinese and English, are indexable. `readView` decides: a
  category, area, price, search, later day or map keeps the robots `noindex` meta, as do all other
  pages and the page before the first run. Unread parameters (`from`, `utm_*`, `isappinstalled`)
  change nothing. `Head.index` defaults to false; `documentOf()` omits the robots meta only when true,
  and escapes each `Head.alternates` hreflang and address. These four views have their own canonical
  and Open Graph URL: `https://changle.ca/go/?lang=zh|en` or
  `https://changle.ca/go/?day=weekend&lang=zh|en` (day before lang, no other parameters), three
  alternates (`zh`, `en`, `x-default`, the last without lang), a title and description in the
  served language with the list's count and the weekend heading's dates, and the city at dusk as their
  picture (`https://changle.ca/go/a/v1/og.jpg`, `art/og.html`). Other views keep their titles.
  With a query string it must be `/go/?…`:
  the route `changle.ca/go` takes only the bare address, so `/go?lang=zh` goes to the site instead.
  So the bare `/go` answers 301 to `/go/` (12 December 2026): WeChat adds `?from=…` to a page's
  address when it's passed on from its own menu, and a page opened at `/go` (the address on the
  weekly pictures and in a copied list) was passed on as the site's home page.
- `GET /go/api/deck?lang=zh|en` (21 December 2026): the two weeks as the page's script has them, one
  language, short names (`src/view/ev.ts` says what each is), nothing that ended before today;
  about 180 KB, 45 gzipped; kept as a page is. 503 before the first run.
- `GET /go/e/<slug>` (`renderEventPage`) and `GET /go/s/<slug>,…` (30 at most, `renderPlan`): one
  event, a saved list. The same page with that sheet already open over its day, the city at its hour
  and its ticket in the middle; closed, by a link where there's no script, it's the day's page. The
  title, words and picture (else the city's) are a chat app's link preview; `noindex`. `slugOf`
  (`src/view/slug.ts`): FNV-1a of the id, base 36, at most 7 characters, the same every day. Over,
  changed at its source or never listed: 404, saying so over what's on now. `/go/e/<slug>,….ics` (50
  at most) is the phone's calendar file, the Chinese names first on the Chinese page.
- `/go/a/…`: what the phone downloads (`scripts/build.mjs` → `dist/client`), answered by Cloudflare as
  static files without asking the Worker, kept a year: `app-<hash>.js` (its name in
  `dist/names.json`, which the pages read), its pieces
  `c-<hash>.js`, and the pictures `v1/` (`assets/v1`, drawn in `art/`). A changed set of pictures goes in `v2/`.
- 本周末去哪玩 (`/go/weekly`, 3 December, `src/weekly.ts`; linked at the foot of the page): this
  weekend's picks as pictures for a WeChat group and Xiaohongshu. `weeklyPicks` takes the weekend's
  own events (Friday's evening) and what runs through it from before (only lights, markets, art,
  family and outdoor things running 92 days at most, or a season Showpass sells as one ticket: a
  concert "until February" is a series of dates), not over, cancelled or postponed, not a pass, a
  pack of tickets or a course; one name once ("等 2 场"); ranked by Steve's featured (+20), its own
  picture (+6), its kind (festivals 6 … social 1), the season's draws by name (+2), Showpass's season
  (+2), in Chinese (+3), a Chinese name, free, Saturday or Sunday (+1 each), a library's program
  (−4), a talk (−5), a time to be announced (−2); eight at most, three of the festivals' kind and two
  of any other, three from Vancouver and two from any other area, one per building, three that run
  through it; sixteen more to tick in. The phone draws the pictures itself
  (`src/client/weekly.ts`, a canvas each, 1080×1440, 3:4; in the page's new look since 22 December): a
  cover with the city at dusk and the best three as small tickets, pages of four tickets on paper, and
  a last one with the city at night and a QR code to `/go/?day=weekend&from=qr` (`QR_WEEKEND`;
  `from=qr` since 12 December, for the site's product record, made with python-qrcode and read back
  with OpenCV; for WeChat: Xiaohongshu may not take a QR code, so it's the last). Each shows as a
  picture to long-press and save (`-webkit-touch-callout` allowed on them only); "全部存到相册" shares
  the files where the phone can. A pick with no picture has its kind's toy. Ticking picks in or out
  draws them again and changes the caption (the picks in lines, the tags), which has a copy button.
  The events' pictures come through `/go/img/<slug>` (`pictureOf`: a listed event's own JPEG, PNG,
  WebP, GIF or AVIF, never an SVG, 8 MB at most, kept a day), since a canvas with another site's
  picture can't be saved.
- Pictures. The source's (`imageUrl`, over https) is sent without a referrer: the library's banner,
  Ticketmaster's smallest 16:9 at least 600 wide, UBC's ATTACH image, SFU's thumbnail, Showpass's
  banner; one that three or more different events share (a library's banner) isn't shown
  (`sharedPictures`). Since 10 December 2026 the page asks for a lighter
  version where the picture's host makes one (`src/pictures.ts`; a day's page had 23 MB of pictures):
  Showpass's banner fit in 800 x 800 from its thumbnails' host (1.4 MB to about 60 KB), Squarespace's
  at `?format=750w`, and The Events Calendar sites' WordPress size 768 wide, chosen when read
  (`src/parsers/tribe.ts`). The `<img>` carries the picture itself in `data-full`, and the page's
  script asks for that, once, if the lighter one doesn't come; `imageUrl` stays the picture as it
  came. The deck's first picture and the city's are asked for at once (`fetchpriority="high"`). Since 12 December 2026 the rest go through this Worker, `GET /go/pic/<name>`
  (`smallerPicture`): that day 201 of the list's 311 pictures had no smaller one to ask their host
  for, 52 MB as uploaded (a library poster 2.3 MB, a PNE one 4.8 MB). It answers a listed event's
  picture 800 wide at most as a WebP (quality 80, the first frame of a moving one), resized by
  Cloudflare on this Worker's own request for it (`cf.image`; Images' free plan: 5,000 different
  pictures a month, an error past that and never a bill; the zone's Transformations switch stays
  off, it's for `/cdn-cgi/image/` addresses), kept a week at the edge and in the browser. `<name>`
  is two hashes of the picture's address (`picKey`), the same on every event and every day. Only a
  picture on the list, another site's over https, with no smaller one of its host's own and not
  light already (`throughUs`: Ticketmaster's and VIFF's come at 40 KB), only that one size, so the
  address resizes nothing else. 404 with the reason in `x-go-pic` when Cloudflare didn't resize it
  (no `cf-resized` header, an `err=` in it, the source's refusal): the page then asks the
  picture's own site (`data-full`). The weekly pictures' `/go/img/<slug>` is as it was.
  Kept at the edge (`src/edge.ts`, 10 December): a GET for the page, an event's page, a list's, the
  weekly pictures', the form, the API's list and calendar files, answered 200 and keepable, is kept
  in Cloudflare's cache where it was asked (the Cache API) for its `max-age` (five minutes; a
  picture a day), under a key with the language picked and only the address's parts the pages read
  (`area`, `cat`, `day`, `price`, `q`, `view`), so `?utm_source=…` finds the same page; the answer
  kept says `x-go-kept: 1`, and how long is left of its own five minutes (`max-age`, counted from
  its `age`): Cloudflare hands a kept answer back with the zone's own browser time in
  `cache-control` (four hours on changle.ca), so the copy kept carries what the answer said
  (`x-go-said`), and one past its time is made again. Never the owner's pages, the status, the
  preview. A kept page can be five minutes behind a publish. And each isolate keeps the list it read for a minute (`published`
  in `src/worker.ts`). A search looks through each event once (it took 9 of a request's 10 ms).
- Robots (`src/robots.ts`, 1 January 2027): the page in every mix of its filters is a few hundred thousand
  addresses of the same two weeks. robots.txt (`site/public/robots.txt`) lets robots read `/go/`, the weekend's
  page, both in each language, and every event's own page; a program that says it's one and asks for a mix
  anyway gets a 404 of one line, kept a day, before the list is read. What draws a link's picture in a chat
  (Facebook, WhatsApp, Telegram and so on) gets the page: people pass filtered lists on.
- Every answer goes out with `x-content-type-options: nosniff`, and every page with a
  Content-Security-Policy (`src/safety.ts`, 10 December 2026): its own scripts and styles (inline:
  ours are in the page, and Cloudflare adds its own), pictures from anywhere over https, the visitor
  statistics' beacon (`static.cloudflareinsights.com`, reporting to `cloudflareinsights.com`), and
  nothing else from another site; no plugins, no form pointed elsewhere, framed only by changle.ca
  (`x-frame-options: SAMEORIGIN` too); `referrer-policy: strict-origin-when-cross-origin`; and
  `permissions-policy`: where the reader is for the map alone, no camera, microphone or payment.
  A page that needs something from another site has to be added to the policy, or the browser
  refuses it without a word.
- `GET /go/sitemap.xml`: just the four indexable addresses above, each with its view's `zh`, `en`
  and `x-default` alternates (`xhtml:link`); `lastmod` is the published list's `generatedAt` date,
  omitted before anything is published. XML (including escaped query separators),
  `application/xml; charset=utf-8`, `cache-control: public, max-age=3600`.
- `GET /go/api/events?from=YYYY-MM-DD&to=YYYY-MM-DD&cat=a,b&area=x,y&tag=free,kids`
- `GET /go/api/events.ics` with the same filters: a calendar to subscribe to (`src/ics.ts`, task C6),
  named by its filters in Chinese and English (`玩什么 · What's On · 亲子家庭 Family & Kids`).
- `GET /go/api/status`: the last run step by step (the fetch log) and what's published, put together at
  most once a minute; also
  `sources` (each source in the code's list: `id`, `name`, `enabled`, `lastOkRun`, the last run it was
  read to the end, and `lastError`) and `history` (the last 8 runs, newest first: `run`, `count`
  published) for the daily health check (`src/health.ts`), which reads it on the Worker's own address;
  `counts` (for those runs, each source's events found, its parts added up: `run`, `source`, `found`;
  a run in which a step of it failed has no row: it wasn't counted. Up to 25 December 2026 nor has
  one in which its page said "not changed" (304), "0" there having opened issue #1343 for Fortune and
  Harbour on 7 and 8 December; since then every page is asked for whole, so an unchanged one gives
  the list the day that comes into the two weeks),
  which the check sets against the source's own usual: one read to the end that usually finds 8 or
  more and found under a quarter of its median of the 7 runs before is named ("few:<id>"; at least 3
  runs before it are needed); and `merged` (the last publish's merges, below, each with why).
- `GET /go/preview`: what's published, day by day, with the same filters as links (`?lang=en` for
  English). Not linked from anywhere, `noindex`: for checking the run, with what the page leaves out
  (areas to check, uncategorised events, every source's count).
- `POST /go/api/handoff?source=vpl&date=YYYY-MM-DD&part=N`, `Authorization: Bearer <GitHub's OIDC token>`
  (or `<EVENTS_HANDOFF_KEY>`, when the Worker has one), the part as the body: the GitHub job only.
  The job uses the Worker's own address (`https://changle-events.jiangchangle0724.workers.dev`):
  changle.ca's bot protection challenges GitHub's machines. On that address every other path but
  `GET /go/api/status` is 404.
  401 without a token that passes every check above, or the key, saying which check failed
  (`GitHub token: wrong ref`, `wrong key`, ...; never anything of the credential); 503 while GitHub's
  keys can't be fetched; 400 for another source, a date that isn't today in Vancouver, a part out of
  range or a body that isn't the source's events page (a library's feed; Aberdeen Centre's page, `isPage`
  in `src/sources.ts`); 413 over 2 MB; otherwise kept (200), replacing that
  day's page.

## The page

One page with sheets over it, made of a little Vancouver on the site's lazy Susan (21 December 2026;
Steve: "我希望这是你见过世面的最惊艳的产品"). What a reader does, in order: see what's on now, turn the table or swipe
the tickets through the day, narrow it by a toy, open one, keep it, bring a friend.

**Drawn twice from the same templates.** `src/view/` has no DOM and no Worker in it: the types
(`ev.ts`), what a view shows and in what order (`days.ts`), the sentence search (`find.ts`), the HTML
(`parts.ts`, `sheets.ts`), the hour's sky and where things are on the city (`sky.ts`), the style
(`style.ts`). The Worker draws the page as it arrives (`src/hub.ts`): every day, kind, area and event is a link, sheets
close by a link, so it reads without script. The phone's script (`src/client/`) fetches `/go/api/deck`
once and from then on answers a tap itself, drawing with the same templates and writing the same
address. A page that's minutes old, or has waited in a tab since yesterday, is drawn again for now.
Now is counted from UTC with the offset the Worker gives (`data-off`, `World.off`): a phone whose time
zones are from before March 2026 would have Vancouver an hour behind all winter.

- The stage (`client/stage.ts`): 48 pictures of the city, 07:00 to 01:48 every 24 minutes, the table
  4° further round in each (`art/shots.py` and `view/sky.ts` have the same numbers: change both). Moving:
  the 760 wide ones, two at a time mixed by the hour; at rest: the 1320 wide one. The phone fetches
  the small ones once the page has settled (about 2 MB; every sixth on a slow or thrifty connection). The sky, sun, moon, clouds, rain or
  snow, 骰子团子's walk and clothes (scarf, umbrella, cap, New Year's Eve's hat) come from the hour and the day's
  weather; amber lights on the table's edge are the hours with most on; the toy pinned on the city is where
  the ticket in the middle is held.
- The deck (`client/deck.ts`, `deckOf`): at most 12 tickets, 6 a day on a weekend, by their hour: Steve's featured (+6), an event's own
  picture (+3), not a library's (+2), its kind, less for a course or what's sold out, less for a kind, place or hour already chosen; and up
  to four of what's been on for weeks, at the hour it's best. Swiping it is the browser's own scrolling; the table and
  the deck are one place on one line of hours. Today, and a weekend under way, open at the clock's hour (and tick); any other
  day, and a weekend to come, on its best (`opensOn`). After 20:00, with fewer than three things left that aren't a library's,
  the page opens on tomorrow and says so (`openDay`). Turned past the last hour: the next morning; before the first: the
  night before.
- 去哪吃 on an event's sheet (`eat.ts`, 24 December 2026): a dinner before what starts from 18:30, a bite after what's
  over by 23:00, each a link to 随便 with the day, the hour and who's coming (`/eat/?from=go&date=…&time=…&occasion=…`,
  read by `tools/suibian/src/client/ui/Home.tsx`). Two hours long when the source gives no end; what goes on for days, or
  for five hours and more, gets dinner at 18:30 (sooner if it shuts sooner), before it when it opens from 16:30 and goes on
  past nine. None for food events, a dinner by its own name, what's cancelled or over, or a meal whose hour has gone by.
- What an iPhone pays for it was measured in WebKit (Playwright's, drawing in software, 22 December 2026): no `filter:drop-shadow`
  on anything there are many of (thirteen tickets with two each: 250 MB and 4.7 of the first 8 s of CPU), but `box-shadow`, and a
  gradient under a standing toy (`GROUND` in `view/style.ts`); the clouds go a pixel at a time (`steps()`: at rest 0.2 of a core
  instead of 1.6). The page holds about 150 MB more there than the plain list it replaced.
- With nothing to show (a kind and an area together, say) a blank ticket stands where the tickets would, says so and has the way out:
  tomorrow's, everything, or another day (`deckHtml`); the table rests at noon (`REST`).
- The colours follow the hour (`data-sky` on `<html>`): paper by day, the site's night from the time the
  windows are lit. Values are `tokens.css`'s (`TOKENS`, checked by `tests/page.test.ts`).
- The list: what's been on a week or more (`lasting`), then 现在就能去, 上午, 下午, 晚上, 全天, 时间待定; one name's sessions
  are one row (`rowsOf`), the libraries' many small ones are folded once four others are listed, as are what started on an earlier day and
  what's over today. A night that ends by 05:00 isn't on the next day's list. Eight rows a part, the rest a tap away.
- 搜索 (`find.ts`): a sentence is read by rules as it's typed ("周六晚上带娃，免费的，列治文"): a day, a part of it, a price,
  an area, who with, a kind, and words for the rest, each said back as a chip to take off. The words are matched as `src/search.ts` does: folded
  (case, accents, full width), or the usual other language's word (圣诞 and christmas), or a Chinese word typed whole as the words it's made of
  (圣诞市集: 圣诞, 市集). 120 results at most.
- 帮我挑 (`client/roll.ts`, `candidates`): the die lands only on what suits whom it's for, likelier on what has a picture, is near, or is
  Steve's own; never the same twice until all have been.
- 票夹 (`client/saved.ts`): localStorage `changle.go.saved.v1`, as it has been kept since November (id, day, last day, time, name,
  place, link); a past one drops off. Sent on as `/go/s/…`.
  Signed in to changle.ca (收藏时登录, Steve 2026-12-22), the list is the account's: what changed goes to `POST /go/api/saved`
  (`src/wallet.ts`, D1 `saved`) a moment later, several at once, and the answer is the whole list; with no signal it's said the
  next time (`changle.go.saved.due.v1`). While the owner's switch says so (`keep`, `site/src/shared/doors.ts`) the first heart on a phone
  nobody is signed in on asks for a sign-in, and what was tapped is kept on the way back (`changle.go.wanted.v1`).
- 叫上朋友 (`client/share.ts`, `client/poster.ts`): a 1080 × 1440 picture of the ticket over the city at its hour, with a code
  (`?from=poster`); the phone's share sheet, or in WeChat the picture to long-press and the link copied (`?from=friend`).
- 地图 (`client/map.ts`): Leaflet 1.9.4 (BSD-2-Clause, copied into the Worker by `npm run vendor`, `tests/map.test.ts` checks the copy;
  `/go/assets/leaflet-<version>.js`) and OpenStreetMap's tiles, loaded when it's opened. Places within 40 m are one; those that would
  overlap at a zoom are one toy with how many. Up to 60 tickets along the foot walk it from place to place.
- Sheets (`client/sheet.ts`): a `<dialog>` that follows the finger, goes where it's thrown and can be caught; each is a step in the browser's
  history, so the phone's back button closes it. An address is written only once the browser has stepped back (`settled`).
- As an app (`src/pwa.ts`): `/go/manifest.webmanifest?lang=` (id and scope `/go/`), icons from `assets/app` (`npm run icons`), and
  `/go/sw.js` (scope `/go/`; the site's own worker leaves /go alone): pages and the deck from the network first, the last copy with none (40 pages at
  most), else `/go/offline`; the city, the toys and the script kept once.
- The weather (`src/weather.ts`): MET Norway's Vancouver forecast, asked by the :05 cron and kept in KV `events:weather:met` for two days; none kept: none
  shown. It reaches nine or ten days, so the last days of the two weeks have none. A day's kind is what it's like from 7:00 to midnight (two hours of
  rain make a rainy one); today's is what's left of it. Credited at the foot (CC BY 4.0), as are OpenStreetMap and the BC Address Geocoder.
- Counted (`client/track.ts`): the first page of a visit, the first event opened in it, a share, as the site's own daily totals
  (`docs/codex-tasks/design/grow-C1-events.md`): nothing about anybody. Only on changle.ca, never a test robot.
- The free plan's 10 ms: a page takes the Worker 2.7 ms once warm (in Node; the page before it took
  7.7), 26 the first time. Count with `inView`, not by building `shownIn` for every day. The build
  fails when the page's script is over 92 KB.

## The golden set (黄金集)

The answer key gate A is scored against: 40 real events labelled by hand by Claude from the
sources the pipeline reads or will (`G01` to `G40`), in `golden/golden.csv`. The plan had 20 more
from Steve (Chinese community events); on 1 November he decided the 40 are enough. Rows added later
go on from `G41`. Every value comes from the event's own page, read by a person, never from the
pipeline. The events are dated within three weeks of labelling; once most have passed, a new set is
labelled the same way.

| Column | What |
| --- | --- |
| `id` | `G01` to `G40` (later rows go on from `G41`) |
| `by` | `claude` or `steve` |
| `kind` | how the pipeline reads its source: `ticketmaster`, `ical`, `bibliocommons`, `jsonld`, or `submitted` (an organiser's calendar or the form) |
| `source` | the site, short: `ticketmaster`, `luma`, `vpl`, `eventbrite`… |
| `url` | the event's own page at that source |
| `title` | as the page has it |
| `start`, `end` | Vancouver time, `YYYY-MM-DD HH:MM`; the date only when all-day or no time is given (`notes` says which); `end` blank when none is given |
| `status` | `scheduled`, `cancelled`, `postponed`, `rescheduled` or `soldout` |
| `venue`, `address` | as the page gives them; `address` is `number street, city` |
| `area`, `category` | one of the 7 and one of the 8 above |
| `price` | CAD before fees: `0` free, `25`, `25-60`; blank when not given |
| `same_as` | the row it's the same event as, in another source (the second of a pair names the first) |
| `notes` | for people: "no time given", "same show, other night: G12" |

The set holds pairs of the same event in two sources (they must end up as one event) and look-alike
pairs that are different events (the same show on two nights, one program at two branches; they
must not be merged).

Scoring (task C9; every night after the run, task A6): a row matches the stored event with the same
`url` (host in lowercase, no query string or trailing slash, `lu.ma` the same as `luma.com`). For
each matched row: the date is right when `start` is equal to the minute (a date-only row: the same
date, all-day or time TBD); the venue is right when the street number and street name match
(ignoring Street/St and the like), or, with no golden address, the venue's name; then the area and
the category. Merges: a false merge is a row merged with one it isn't `same_as`, over all matched
rows; a missed merge is a row not merged with its `same_as` partner, over the rows that have one.
Gate A: date ≥ 95%, venue ≥ 95%, category ≥ 90%, area ≥ 95%, false merges < 1%, missed merges < 5%.
Rows not found are listed; rows whose source isn't read yet are counted apart (coverage, not
accuracy).

## Work in progress

The task cards for the parts Codex builds are in `docs/codex-tasks/` (C1 to C6), each with its
saved inputs in `tests/fixtures/`.

## Adding a source

An entry in `src/sources.ts` (id, name, kind, tier, url, how to ask for a part, how to read it,
how many parts at most), a parser in `src/parsers/`, a saved real response in `tests/fixtures/`,
tests. A site with no feed (kind "html", the colleges' in `src/parsers/schools.ts`): its parser
first checks the page is its listing and throws if not, so a redesign or an error page is a failed
step and not an empty fortnight; and it reads only what the listing's cards say. A calendar of a
whole season (SIDEARM's, `src/parsers/sidearm.ts`) is cut to the window's games before ical.js
reads it: the whole of it is more than a step's 10 ms of CPU. Be a good guest: the `USER_AGENT` in `src/sources.ts`, official feeds and APIs first, robots.txt
respected, at most one request a second to a site, never Facebook, Instagram, WeChat or Xiaohongshu.

## Commands (in `tools/events`, Node 22)

- `npm ci`, `npm run typecheck`, `npm test` (Vitest inside the Workers runtime)
- `npm run dev`: the Worker locally; then `curl "http://127.0.0.1:8787/__scheduled?cron=*/5+13,14+*+*+*"`
  runs a morning run at once, and `/go/api/status` shows its fetch log.
- `npm run types` after changing `wrangler.jsonc`.
- `npm run libraries -- --dry-run`: read the libraries' feeds as the GitHub job does, and print the
  counts; nothing is sent. (Behind a proxy, Node's fetch needs `NODE_USE_ENV_PROXY=1`.)
