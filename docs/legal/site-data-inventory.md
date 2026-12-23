# changle.ca Site-Wide Data Inventory

*Prepared as a baseline for counsel review (PRIV-4, PRIV-5). Every statement is grounded in the repository code cited as `path:line`. Where the code does not set a limit or confirm an external detail, it is marked "not found in the code" or "to confirm with Steve". No keys, secrets, or personal email addresses are included.*

---

## 1. Accounts, Sign-In, Profiles, and Memberships (`site/` & `site/worker/`)

| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Email address, display name, handle, phone, city, gender, bio, perks, `created_at`, `last_seen`, `banned` | User at sign-up and profile edit | `changle-rooms` Worker, Durable Object `Hub` SQLite table `users` (`site/worker/hub.ts:184-187`, `217-220`) | Until account deletion (`site/worker/hub.ts:1382`); `banned` entries in `bans` (`site/worker/hub.ts:221`) have no automatic expiry in the code | User (`/api/me`); other users (public profile, `publicView`, `site/worker/hub.ts:956-962`: name, city, gender, bio, avatar, figure, member badge — not email/phone; phone, city, gender and bio are required at sign-up, `site/src/account/ProfileForm.tsx:116-123`, `site/worker/hub.ts:185`; the "19+" box is required and the server refuses without it, `site/worker/hub.ts:1328`); Operator in back office `/admin/users` (`site/worker/hub.ts:1788-1799`) | Email address sent to **Resend** (`https://api.resend.com/emails`) for sign-in codes, email-change alerts, and admin alerts (`site/worker/hub.ts:1254`, `site/worker/mailOut.ts:20-61`) |
| Sign-in one-time codes & sign-up tickets (hashed) | Sign-in / sign-up flow | `Hub` SQLite tables `codes`, `tickets` (`site/worker/hub.ts:204-205`) | `CODE_TTL`: 10 minutes (`site/worker/hub.ts:81`); `TICKET_TTL`: 60 minutes (`site/worker/hub.ts:83`) | Nobody (hashed); verified server-side | Email with code sent via **Resend** |
| Email change requests, pending changes, and email change history (`old`, `new`, `ip`, `device`) | User changing email | `Hub` SQLite tables `email_changes`, `email_sent`, `email_pending`, `email_history` (`site/worker/emailChange.ts:45-58`) | `EMAIL_CODE_TTL`: 10 minutes (`site/worker/emailChange.ts:32`); `email_sent` pruned after 1 hour (`site/worker/emailChange.ts:111`); `email_history` deleted on account deletion (`site/worker/emailChange.ts:87`, `site/worker/hub.ts:1399`) — otherwise not limited in the code | User; Operator (if inspecting Hub); MoneyLens notified via `MONEY` service binding (`site/worker/hub.ts:43`) | Old and new email addresses notified via **Resend** (`site/worker/mailOut.ts:2-6`) |
| Sessions (hashed token) & `cs` HttpOnly cookie | Sign-in / session restore | `Hub` SQLite table `sessions` (`site/worker/hub.ts:206`); browser `localStorage` token (`site/src/lib/api.ts:16,23`) and cached profile (`site/src/account/AccountContext.tsx:53,61`); `HttpOnly` cookie `cs` on `/api/auth` (`site/worker/index.ts:90,100`) | `SESSION_TTL`: 5 years after last use (`site/worker/hub.ts:93`); `cs` cookie `Max-Age`: 400 days (`site/worker/index.ts:100`); deleted on sign-out or account deletion (`site/worker/hub.ts:1369`) | User's browser; server verifies hash | None |
| Device IDs (`pid` / `device`) linked to account | Browser `localStorage` (`site/src/online/config.ts:78,90`) sent on requests | `Hub` SQLite table `devices` (`site/worker/hub.ts:222,312`) | Until account deletion (`site/worker/hub.ts:1370`); if banned, stored in `bans` (`site/worker/hub.ts:1830`) | Operator in back office (for banning) | None |
| Cross-origin handoff codes (`handoffs`, `handoffs_given`, `handoff_apps`) | Launching MoneyLens or other separate-origin apps | `Hub` SQLite (`site/worker/handoffCodes.ts:38-43`) | `CODE_TTL`: 60 seconds (`site/worker/handoffCodes.ts:23`); `handoffs_given`: 24 hours (`site/worker/handoffCodes.ts:88`); `handoff_apps`: until account deletion (`site/worker/handoffCodes.ts:54`) | Server-side only (redeemed via Worker service binding) | None |
| Membership status, free-use counters, Stripe customer/subscription/event records | Membership purchases, tool usage, admin grants | `Hub` SQLite tables `members`, `uses`, `life_sales` (`site/worker/membership.ts:10-17`), `stripe_kv`, `stripe_customers`, `stripe_subs`, `stripe_events` (`site/worker/stripe.ts:68-74`) | `members` deleted on account deletion (`site/worker/hub.ts:1381`) and Stripe subscription canceled (`site/worker/hub.ts:1366-1367`); `stripe_events` pruned after 60 days (`site/worker/stripe.ts:342`); `uses`, `stripe_customers`, `stripe_subs`, `life_sales` are **not** deleted in `deleteUser` (`site/worker/hub.ts:1368-1386`) | User (`/api/me/member`); public sees `member: true` badge; Operator in `/admin/members` and `/admin/stripe` (`site/worker/hub.ts:1700,1718`) | `uid`, `plan`, and checkout/portal requests sent to **Stripe** (`site/worker/stripe.ts:280`); payment card/bank details handled solely by Stripe Checkout / Customer Portal |

---

## 2. Avatars, 3D Figures, and AI Drawings (`site/` & `site/worker/`)

| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Uploaded avatar photo, AI-generated anime figure (full, round crop, cutout), `choices`, `ver` | User upload or AI avatar generator | `Hub` SQLite tables `avatars` (`site/worker/hub.ts:188`), `figures` (`site/worker/hub.ts:191,243-245`) | Until replaced or account deletion (`site/worker/hub.ts:1371-1372`) | Public: anyone who has the user id can fetch `/avatar/<uid>` and `/figure/<uid>` without signing in, CORS `*` (`site/worker/index.ts:64,71`) | Photo/figure and style prompt sent to **Google Gemini API** (`generativelanguage.googleapis.com`) when generating an anime avatar (`site/worker/draw.ts:14,63`); monthly/daily draw counts stored in `Hub` `draws` & `months` (`site/worker/hub.ts:201,225`) |
| The 公仔 (My Mini): what it wears and does (a few words of JSON), and four pictures of it made on the phone (round, whole, cut out, and sitting at a table in a dozen moods) | The maker at `/me/toy`. Before signing in it stays on the phone (`localStorage`) | `Hub` SQLite table `toys` (`site/worker/toys.ts`) | Until replaced or account deletion (`deleteUser` in `site/worker/hub.ts`) | Public: the pictures at `/avatar/<uid>`, `/figure/<uid>` and `/figure/<uid>/seat` while it is the face they show; `GET /hello/<uid>` gives anyone with the link their name and Mini (the address on a card or an evening's photo); a sticker in a chat carries the look to the friend it is sent to | None |
| 3D figure customization (`look` parameters; the older figure, with no way in since 2026-12-22) | `/me/figure` editor | `Hub` SQLite table `looks` (`site/worker/hub.ts:193`) | Until updated or account deletion (`site/worker/hub.ts:1373`) | Public / table players | None |

---

## 3. Friends, Chat, Wishlist, Scenes, and Card Flags (`site/` & `site/worker/`)

| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Friendships & block lists | User friend requests and blocks | `Hub` SQLite tables `friends`, `blocks` (`site/worker/hub.ts:208,214`) | Until unfriended/unblocked or account deletion (`site/worker/hub.ts:1375,1377`) | The two users involved | None |
| Direct chat messages (`body`, `created_at`, `read_at`) | Signed-in friends chatting (`site/worker/hub.ts:591-619`) | `Hub` SQLite table `messages` (`site/worker/hub.ts:210`) | **Not limited in the code**; deleted only if either user deletes their account (`site/worker/hub.ts:1376`) | Sender and recipient; Operator has SQLite/DO access in principle (no chat viewer in `/admin` routes) | None |
| Game history (`game`, `mode`, `room`, `players`, `drinks`, `minutes`; who with an account sat at the same table is worked out from it, for 刚一起玩过 and the evening's photo) | Completed online games | `Hub` SQLite table `history` (`site/worker/hub.ts:212`) | Until account deletion (`site/worker/hub.ts:1374`) | The user | None |
| Wishes & votes (`text`, `description`, `name`, `zh`/`en` translation, `device`, `mkey` (a random key the phone made for its own wishes), `user_id`, `mail` (asked for one email when it's live)) | Anyone making or wanting a wish at `/wish` | `Hub` SQLite tables `wishes`, `wish_votes` (`site/worker/wishes.ts`) | **Not limited in the code**; on account deletion `user_id` is set to `NULL`, `mail` to 0 and the account's votes are deleted, but wish text and `name` remain | Public (`/wish`), except rude ones, which wait for the operator; the operator also gets each new wish by email | The wish and its details (no name, no account) to Anthropic for a look (fit for everyone?) and a translation, since 2026-12-22; the operator's and the opted-in writer's emails through Resend |
| User-submitted *Drama* (`戏精大赏`) scenes (`name`, `lang`, `level`, `body`) | Signed-in players | `Hub` SQLite table `scenes` (`site/worker/hub.ts:228-230`) | Deleted on account deletion (`site/worker/hub.ts:1379`); otherwise kept until rejected/removed | Operator in `/admin/scenes` with user's `email` and `name` (`site/worker/hub.ts:1853-1865`); all players if approved (`live`) | None |
| *In All Seriousness* (`一本正经`) card stats & player flags (`reason`, `user_id`) | Players flagging cards | `Hub` SQLite tables `sf_cards`, `sf_sizes`, `sf_reports` (`site/worker/straightface.ts:39-41`) | **Not limited in the code**; on account deletion `user_id` is set to `NULL` (`site/worker/hub.ts:1380`) | Operator in `/admin` (`site/worker/hub.ts:1876`) | None |

---

## 4. Online Rooms & DJ Booth (`site/worker/` & `site/src/`)

| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Room state (4-letter code, nicknames, `pid`, `uid`, game state, chat/actions) | Players & TV screens at a table | `Room` Durable Object (`site/worker/index.ts:15`); live summary in `Hub` `rooms_live` (`site/worker/hub.ts:223`) | `IDLE_FORGET`: 8 hours of inactivity (`site/worker/index.ts:47`) | Players and screens at that table; Operator sees live rooms & seats in `/admin/overview` (`site/worker/hub.ts:1761-1785`) | None for standard party games |
| Slices people write in 命运转盘 (大家来写), and whose each one is | Online: each player's phone. On one phone: nothing leaves it | Online: part of the room's state (`site/src/shared/engine/games/wheel.ts`). One phone: `localStorage` (`site/src/games/WheelOfFate.tsx`) | Online: until the wheel is changed or the room goes. One phone: until the wheel is changed | The words: everyone at that table. Whose they are: told only when the wheel lands on them | None |
| The one line for 命运转盘's 说一句，AI 来做 (members) | Typed on the phone that asks | Nowhere (`site/worker/aiWheel.ts`) | Not kept, not logged | Nobody | The line, and whether the table drinks and is a family's, are sent to the **Anthropic Claude API** (`api.anthropic.com`); the page asks to leave real names out |
| DJ Booth YouTube & BPM lookups | Song links/searches at a table | Cloudflare edge cache (`caches.default`) (`site/worker/youtube.ts:28-31`) | Edge cache: 1 day (`/yt/info`), 28 days (`/yt/search`; YouTube allows 30), 30 days (`/yt/bpm` hit) or 1 hour (miss) (`site/worker/youtube.ts:30,92,119`) | Table players | Video IDs/titles sent to **YouTube oEmbed** (`www.youtube.com/oembed`), search queries to **YouTube Data API v3** (`www.googleapis.com/youtube/v3/search`), and track title/author to **Deezer API** (`api.deezer.com`) (`site/worker/youtube.ts:37,51-53,101,108`); TV plays video via **YouTube IFrame player** |
| DJ Booth Lyria RealTime audio relay (owner tables only) | DJ controls & text prompts (max 8 prompts, 120 chars) | Streamed in memory (`site/worker/lyria.ts:1-10,64-76`); monthly usage metered | Not stored | Table speaker | Prompts and music config sent to **Google Lyria RealTime API** (`generativelanguage.googleapis.com`, `site/worker/lyria.ts:33`) |
| Browser local preferences & game drafts | One-phone & online play | Browser `localStorage` and `sessionStorage` (`site/src/online/config.ts:78-166`, `site/src/games/saved.ts:29-71`, `site/src/games/TruthLimits.tsx:100-111`, `site/src/games/truthRules.ts:59-115`, `site/src/games/WheelOfFate.tsx:27,85`, `site/src/home/PartyTab.tsx:44,122`, `site/src/home/WishlistTab.tsx:42`) | Until cleared by user (or Safari 7-day eviction) | Anyone using that browser | None |

---

## 5. Back Office (`/admin`, `site/worker/hub.ts`)

| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Site-wide copy overrides (`copy` table) | Master account long-press edits | `Hub` SQLite table `copy` (`site/worker/hub.ts:240`) | Until changed/removed | Public (all visitors) | None |
| Operator views of online users, live tables, user search (`email`, `name`, `handle`), bans, scenes, card flags, memberships, Stripe status | Aggregated from `Hub` tables | `Hub` SQLite (`site/worker/hub.ts:1700-1890`) | Per underlying table | Master account (`MASTER_EMAIL`, `site/worker/wrangler.jsonc:33`) only | None |

---

## 6. Games with Their Own Workers (`games/`)

### 6.1 到此一游 · Been There (`games/been-there/`)
| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Room state (4-digit code, player names, `cid`, game progress) | Players at table | `been-there` Worker, `RoomDO` (`games/been-there/src/server/worker.ts:297-302`) | Deleted on room expiry (`ctx.storage.deleteAll()`, `games/been-there/src/server/worker.ts:302`) | Table players | None |
| Saved games (`SaveVault`, 6-letter code) | Players saving a game | `SaveVault` Durable Object (`games/been-there/src/server/worker.ts:345-359`) | `SAVE_DAYS`: 90 days (`games/been-there/src/server/worker.ts:44,350,359`) | Anyone with the 6-letter save code | None |
| Client error/crash reports (`ReportBox`) | Browser error handler (`games/been-there/src/client/report.ts:90`) | `ReportBox` Durable Object (`games/been-there/src/server/reports.ts:53,77,230`) | Last 30 days with reports (`games/been-there/src/server/reports.ts:53,230`); strips query strings, hosts, room codes | Operator | None |
| City weather & music previews | Game ambiance | Weather fetched server-side (`games/been-there/src/server/worker.ts:71`); music fetched client-side (`games/been-there/src/client/music.ts:78`) | Weather cached 15 min (`WEATHER_TTL`, `games/been-there/src/room/weather.ts:21`) | Table players | Server calls the site's own weather (`rooms.changle.ca/api/sky`, `site/worker/sky.ts`), which has it from **MET Norway** with the cities' coordinates and nothing else; player's browser calls **Apple iTunes Lookup API** (`itunes.apple.com/lookup`, `games/been-there/src/client/music.ts:78`) |
| Browser preferences & table state | Client UI | `sessionStorage` (`bt.table`, `trip.over`, `games/been-there/src/client/base.ts:18,40`) & `localStorage` (`games/been-there/src/client/prefs.ts:8,16`) | Session / until cleared | User's browser | None |

### 6.2 藏在人群里 · Hide in the Crowd (`games/hide-crowd/`)
| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Room state (4-digit code, `cid`, player names, positions) | Players & TV | `hide-crowd` Worker, `HideRoom` DO (`games/hide-crowd/src/server/worker.ts:103-209`) | `EMPTY_TTL_MS`: 30 min if empty; `ROOM_TTL_MS`: 3 hours after last activity when all offline (`games/hide-crowd/src/room/room.ts:49-51,830-832`), then `deleteAll()` (`games/hide-crowd/src/server/worker.ts:208`) | Table players & TV | None |

### 6.3 抓紧了 · Hang On (`games/hang-on/`)
| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Room state (code, player names, scores) | Players, audience, TV | `hang-on` Worker, `HangOnRoom` DO (`games/hang-on/src/server/worker.ts:111-119`) | `IDLE_MS`: 6 hours (`games/hang-on/src/net/protocol.ts:352`, `games/hang-on/src/server/room.ts:98-99,303`), then `deleteAll()` | Table players & TV | None |
| Crash/WebGL/killed reports (`HangOnReports`) | Browser (`POST /hang-on/api/report`) | `HangOnReports` DO (`games/hang-on/src/server/reports.ts:43-87`) | `DAYS_KEPT`: 60 days, max 200 entries (`games/hang-on/src/server/reports.ts:81,84`); no names/IPs/room codes | Operator (`GET /hang-on/api/reports`) | None |
| Browser request for fonts | Player's browser | Not stored by the site | Not applicable | Google (not the site) | Browser IP address and request data sent to **Google Fonts** (`fonts.googleapis.com`, `fonts.gstatic.com`; `games/hang-on/index.html:8`) |
| Daily level leaderboard (`HangOnBoard`) | Daily challenge runs (`names`, `players`, `seconds`, `falls`, `who` host ID) | `HangOnBoard` DO (`games/hang-on/src/server/board.ts:17-27`) | `KEEP_DAYS`: 14 days, max 50 teams/board (`games/hang-on/src/server/board.ts:22,26,62-71`) | Public top 10 (`SHOW = 10`, `who` stripped, `games/hang-on/src/server/board.ts:24,54`) | None |

### 6.4 一起跳 · Dance Along (`games/party-server/` & `games/party-base/`)
| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Room state (player names, phone motion/tap scores; camera mode runs locally on phone) | Players & speaker | `party` Worker, `PartyRoom` DO (`games/party-server/src/server/worker.ts:128-136`) | `IDLE_MS`: 12 hours or when `ended` (`games/party-server/src/server/session.ts:18,127-128`), then `deleteAll()` | Table players & speaker | YouTube videos played on speaker via YouTube player (no server-side API call found in `party-server`) |

---

## 7. Tools (`tools/` & `site/src/tools/`)

### 7.1 In-Site Tools: Currency, World Clock, Unit Price, Pack Compare (`site/src/tools/`)
| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Selected currencies, cities, unit-price/pack-compare inputs, cached FX rates | User's browser | `localStorage` (`changle.fx.base`, `changle.fx.codes`, `changle.fx.v1`, `changle.fx.year`, `changle.clock.cities`, `changle.clock.names`, `changle.clock.nudged`, `changle.clock.sky`, `changle.price`, etc., `site/src/tools/Currency.tsx`, `fx.ts`, `notes/trend.ts`, `clock/list.ts`, `PackCompare.tsx`, `UnitPrice.tsx`, `price/Convert.tsx`) | Until cleared | User's browser | FX rates fetched by `site/worker/index.ts:121-136` from **Coinbase**, **open.er-api.com**, and **Frankfurter** (and `open.er-api.com` as browser fallback, `HANDOFF.md`, "A tool"); a year's history straight from the **Bank of Canada** when 走势 is shown; the forecast for the cities on the world clock from **MET Norway**, asked for by `site/worker/sky.ts` with those cities' coordinates and nothing about who is looking |
| Photo of price tags (`/tools/price`, 拍价签), only when someone takes or picks one | User's phone: made smaller there, its location and camera details left out (`site/src/tools/price/scan.ts`) | Nowhere: held in the rooms server's memory while it is read (`site/worker/aiTag.ts`) | Not kept, not logged | Nobody | The photo is sent to the **Anthropic Claude API** (`api.anthropic.com`, `site/worker/aiTag.ts`); only numbers and units come back. How many times an account or a phone used it that day is counted with the other AI features (`Hub` `uses`) |
| Price book (`/tools/price`, 记价本): names of things someone buys, prices seen for them (price, size, currency, when) and, if they pick one, the shop | Typed by the user | `localStorage` (`changle.price.book`, `site/src/tools/price/useBook.ts`); for someone signed in also `Hub` SQLite table `price_books` (`site/worker/hub.ts`, `GET`/`PUT /api/me/prices`), at most 60 things with 10 prices each (`site/src/shared/priceBook.ts`) | On the phone: until cleared. On the account: until taken out by the user (its name and prices go at once; an empty mark that it is gone stays 120 days, so the user's other phones drop it too) or account deletion (`deleteUser`) | The user | None |

### 7.2 随便 · Whatever's Fine (`tools/suibian/`)
| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Google OAuth `sub` and first name (up to 16 chars), signed `60`-day cookie scoped to `/eat` | Google OAuth (`openid profile`, `tools/suibian/src/server/auth.ts:86-91,132-134`) | `suibian` Worker, `UserDO` (`tools/suibian/src/server/worker.ts:355-379`); cookie in browser | **Not limited in the code**; deleted when user taps "Delete all my data" (`ctx.storage.deleteAll()`, `tools/suibian/src/server/worker.ts:378`), except daily `quota` kept until end of day (`tools/suibian/src/server/worker.ts:379`) | The user | **Google OAuth** (`accounts.google.com`, `oauth2.googleapis.com`) |
| Diet card (allergies, dislikes, halal, vegetarian, budget) & last restaurant visited | Signed-in user | `UserDO` (`tools/suibian/src/server/worker.ts:359-363`) | Until user deletes all their data (`tools/suibian/src/server/worker.ts:378`) | The user; table sees aggregated diet summaries only | None |
| Table state (nicknames, votes, occasion, location/GPS coordinates, fetched restaurant details) | Table players | `RoomDO` (`tools/suibian/src/server/worker.ts:269-274,313`) | `roomTtl`: 3 days after `lastActive` (`tools/suibian/src/room/protocol.ts:16`, `tools/suibian/src/room/room.ts:134,601`), then `deleteAll()` | Table players | Location & search radius sent to **Google Places API** (`places.googleapis.com`, `tools/suibian/src/server/places.ts:300-306,366,383`); photos loaded from Google |
| Restaurant rating totals (`good`, `ok`, `bad`, last 20 wait times) | Post-meal ratings (no user ID) | `PlaceDO` (`tools/suibian/src/server/worker.ts:393`) | **Not limited in the code** | Table players (aggregate) | None |
| Browser preferences (`sb.lang`, `sb.name`, etc.) | Client UI | `localStorage` (`tools/suibian/src/client/prefs.ts:7,15`, `site/src/tools/Suibian.tsx:17-19`) | Until cleared | User's browser | None |

### 7.3 约时间 · When Works (`tools/when/`)
| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Gathering title, dates, participants' names, availability, phone key SHA-256 hash | Host & invited friends | `when` Worker, `EventDO` SQLite (`tools/when/src/server/worker.ts:222-223`) | `KEEP_MS`: 60 days after creation (`tools/when/src/room/event.ts:25,102`), then `deleteAll()` (`tools/when/src/server/worker.ts:272,291`) | Anyone with the gathering link | None |
| Daily creation rate limits per network | Host IP/network | `GateDO` (`tools/when/src/server/worker.ts:490-496`) | 2 days (`2 * 86_400_000`, `tools/when/src/server/worker.ts:491`), then `deleteAll()` | Server only | None |
| Vancouver weather forecast | Server-side fetch | Edge cache (`caches.default`, `tools/when/src/server/worker.ts:109-121`) | 30 minutes (or 5 min on error) | All gathering viewers | **Environment and Climate Change Canada** (`api.weather.gc.ca`, `tools/when/src/engine/weather.ts:11`) |
| Browser preferences (`when.lang`, `when.name`, phone key) | Client UI | `localStorage` (`tools/when/src/client/api.ts:12,20`, `i18n.ts:302,316`, `site/src/tools/When.tsx:24-26`) | Until cleared | User's browser | None |

### 7.4 玩什么 · What's On (`tools/events/`)
| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Event submissions (`link`, `text`, `contact`, `has_image`, `draft`, `network` = SHA-256 of IP) | Anyone submitting at `/go/submit` | `changle-events` Worker, D1 `submissions` (`tools/events/migrations/0007_submissions.sql:4-19`, `tools/events/src/submit.ts:265,280-284`); poster image in KV `CACHE` (`tools/events/src/submit.ts:276`); rate-limit counters in KV `CACHE` (`tools/events/src/submit.ts:269-270`) | Poster image in KV: `IMAGE_DAYS` = 60 days (`tools/events/src/submit.ts:52,276`); rate-limit keys in KV: 2 days (`tools/events/src/submit.ts:269-270`); **D1 `submissions` rows (including `contact` and `network` hash) are not limited or pruned in the code** | Operator in `/go/admin` (`tools/events/src/submit.ts:309-315`); public sees approved events | Admin notified via `MAIL` service binding (**Resend**); event titles/descriptions translated/summarized via **Cloudflare Workers AI** (`env.AI.run`, `tools/events/src/ai.ts:465`); public feeds pulled from **Ticketmaster**, **Eventbrite**, and **GitHub Actions** OIDC library scraper (`tools/events/src/follows.ts:27`, `sources.ts:456`, `wrangler.jsonc:10,38`) |

### 7.5 跟一单 · Count Me In (`tools/tuan/`)
| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Merchant shops, `shop_members` (`email`), `applications` (`email`, `note`, `declared`), `owners` (`email`), group-buy offers | Signed-in merchants & site owner | `tuan` Worker, D1 `changle-tuan` (`tools/tuan/migrations/0001_init.sql:6-40`, `0004_applications.sql:5-23`); product photos in KV `PHOTOS` (`tools/tuan/src/server/worker.ts:560-561`) | **Not limited in the code** (no TTL, no deletion endpoint, not hooked into `Hub` `deleteUser` / `goneNotices`) | Public sees live shops & offers; Operator sees applications; Merchant sees own shop | Merchant & owner emails sent via `MAIL` service binding (**Resend**, `tools/tuan/wrangler.jsonc:39`) |
| Buyer orders (`name`, `phone`, `phone_key`, `wechat`, `address`, `note`, `client_key`, items, payment/pickup status) | Buyers (no sign-in required) | D1 `changle-tuan` `orders` & `order_items` (`tools/tuan/migrations/0001_init.sql:85-125`) | **Not limited in the code** | Merchant of that group buy; buyer via order code; public roster shows buyer name/items only if merchant chooses `roster = 'names'` (`tools/tuan/migrations/0001_init.sql:37`) | None (payment is direct between buyer and merchant) |
| Daily rate-limit gates (`gates`) | Network IP/key | D1 `changle-tuan` `gates` (`tools/tuan/migrations/0001_init.sql:128-133`) | Keyed by day; not automatically pruned in the code | Server only | None |
| Browser preferences (`tuan.lang`, `changle.session`, `client_key`) | Client UI | `localStorage` & `sessionStorage` (`tools/tuan/src/client/api.ts:11,19,121,170`, `i18n.ts:243,260`, `site/src/tools/Tuan.tsx:18`) | Until cleared | User's browser | None |

### 7.6 两清 · All Square (`tools/split/` & `site/src/split/`)
| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Ledgers, expenses, member names, `log`, `AccountDO` ledger keys & invites | Creator (signed in or not, since 2026-12-22) & invited participants | `split` Worker, `LedgerDO` & `AccountDO` SQLite (`tools/split/src/server/worker.ts:671-675,1050-1060`) | **Not limited in the code**; deleted when ledger owner wipes the ledger (`wipe`, `tools/split/src/server/worker.ts:831-851`) or when account is deleted via `Internal` RPC (`site/worker/hub.ts:41,1401`) | Anyone with the ledger link + key (`#key`) or invited friend; `AccountDO` data visible to account holder | Optional email reminder (`催一下`) sent via `MAIL` service binding (**Resend**, `tools/split/wrangler.jsonc:33`) |
| `split_phone` `HttpOnly` cookie, and the list it stands for: that phone's ledgers (their keys, the owner's key where it started one, which member they are) | A phone that holds a ledger with nobody signed in | An `AccountDO` found by the cookie's SHA-256 (`tools/split/src/server/phone.ts`); cookie in browser, `Path=/split/api` | 400 days after its last use; one ledger sooner, when it is taken off the phone, goes to an account, or its owner deletes it | The phone with the cookie | None |
| Uploaded receipt photos / PDFs | Ledger participants | Private Cloudflare R2 bucket `split-files` (`tools/split/wrangler.jsonc:39`) | Unused files deleted after **30 days** by nightly DO alarm (`tools/split/src/server/worker.ts:871-891`); attached files kept until expense/ledger is wiped or sender's account is deleted (`dropBy`, `tools/split/src/server/worker.ts:928-936`) | Ledger participants | If user triggers receipt reading: image/PDF sent in transit to **Google Gemini API** (`generativelanguage.googleapis.com`, `tools/split/src/server/read.ts:4-7,51`), subject to $2/month site cap & 30 reads/day/account (`tools/split/src/server/read.ts:46,48`) |
| Daily network gates (`GateDO`) & local ledger cache | Network / browser | `GateDO` (2 days, `tools/split/src/server/worker.ts:1014,1026`); browser `localStorage` (`site/src/split/store.ts:65,88,103`) | 2 days (DO) / until cleared (browser) | Server / user's browser | None |

### 7.7 心里有数 · MoneyLens (`tools/moneylens/`)
MoneyLens runs on its own origin (`money.changle.ca`) and is currently gated to the owner's account alone (`GATE: "owner"`, `tools/moneylens/wrangler.jsonc:53-54`). Its complete data inventory, client-side AES-256-GCM encrypted vault design, and flows are documented in [`docs/moneylens/data-inventory.md`](../moneylens/data-inventory.md) (summarized: account ID & eligibility/consent records, wrapped vault keys, ciphertext financial chunks, 12-month security event log, aggregate usage counters, 30-day DO point-in-time recovery; statement files parsed in browser memory and never uploaded).

---

### 7.8 Cloudflare Web Analytics (site-wide; on, kept on by Steve 2026-11-29)
| Data | Collected from | Where kept | Kept until | Who can see it | Leaves for third party |
|---|---|---|---|---|---|
| Visitor statistics (page, referring site, browser, OS, device type, country, load speed; not on money.changle.ca) | Every visitor | Cloudflare | Not found in the code — to confirm with Steve | Operator in Cloudflare | **Cloudflare** script from `static.cloudflareinsights.com`, reporting to `/cdn-cgi/rum` or `cloudflareinsights.com`; the CSP of `tools/when` and `tools/tuan` allows it (`tools/when/src/server/worker.ts:72-80`, `tools/tuan/src/server/worker.ts:606-613`). Whether it is on: to confirm with Steve |

---

## 8. Items for Steve to Decide On (Point 4)

The code currently does the following things that the draft Privacy Policy and Terms had to state honestly and that may surprise a user or need a product/legal decision before launch:

1. **跟一单 (`tools/tuan`) never deletes anything and is not wired into account deletion:** Buyer orders (names, phone numbers, WeChat IDs, delivery addresses, notes), merchant applications, and product photos in KV have no retention limit or deletion path (`tools/tuan/migrations/0001_init.sql:85-125`), and `Hub.deleteUser` (`site/worker/hub.ts:1368-1409`) does not notify `tuan`.
2. **玩什么 (`tools/events`) never prunes `submissions` in D1:** While uploaded posters expire after 60 days in KV (`tools/events/src/submit.ts:52,276`), the D1 `submissions` rows—including submitter `contact` info and hashed IP (`network`)—remain indefinitely (`tools/events/migrations/0007_submissions.sql:4-19`).
3. **Chat messages (`messages`), wishlist items (`wishes`), and card flags (`sf_reports`) have no time limit:** Direct messages in `Hub` (`site/worker/hub.ts:210`) stay forever unless one of the two friends deletes their account (which deletes the thread for *both* users, `site/worker/hub.ts:1376`). Wishes and card flags stay forever even after account deletion (`user_id` is nulled out, `site/worker/hub.ts:1378,1380`).
4. **Account deletion leaves `uses`, `stripe_customers`, `stripe_subs`, and `life_sales` rows in `Hub`:** `deleteUser` (`site/worker/hub.ts:1368-1386`) cancels the Stripe subscription and deletes `members`, but does not delete `uses` (free-use counters) or the Stripe mapping tables.
5. **Main-site sessions last 5 years (`SESSION_TTL`) in `localStorage` + a 400-day `cs` cookie:** `site/worker/hub.ts:93` and `site/worker/index.ts:100`.
6. **随便 (`tools/suibian`) still uses Google OAuth and keeps user data indefinitely:** `tools/suibian/src/server/auth.ts:86-91` still signs in with Google (whereas `docs/membership.md:19` plans to switch to changle.ca accounts), `UserDO` keeps diet cards forever until manual deletion, and `tools/suibian/src/client/privacy.html:21,50` currently publishes a personal Gmail address.
7. **两清 (`tools/split`) keeps ledgers and attached receipt photos indefinitely:** Only *unattached* receipt photos in R2 are auto-deleted after 30 days (`tools/split/src/server/worker.ts:871`); attached photos and ledgers stay until wiped or account deletion.
8. **到此一游 (`games/been-there`) calls `itunes.apple.com` directly from the player's browser:** `games/been-there/src/client/music.ts:78` exposes the player's IP directly to Apple rather than proxying through the Worker.
9. **Operator identity, privacy contact, and Cloudflare log retention:** Confirm legal entity/name (D3), set up `privacy@changle.ca` / `security@changle.ca` (PRIV-1), and confirm exact Cloudflare Free plan log retention and DO `deleteAll()` point-in-time recovery behavior (BAK-3).
10. **Google Fonts in `/hang-on`:** `games/hang-on/index.html:8` loads fonts from Google, so players' IP addresses go to Google. Keep and list it, or remove it.
11. **Cloudflare Web Analytics:** decided 2026-11-29: it is on, and Steve keeps it on for changle.ca. It is kept off MoneyLens by a header (`no-transform`). The drafts say so.
12. **Public profile fields and open avatars:** other users can see name, city, gender and bio, and anyone with a user id can fetch an avatar or figure (`site/worker/hub.ts:956-962`, `site/worker/index.ts:64,71`). Decide whether that is intended.
13. **Required fields:** phone, city, gender and bio are required to create an account (`site/src/account/ProfileForm.tsx:116-123`). Decide whether they should stay required.
14. **19+ box:** sign-up requires it (`site/worker/hub.ts:1328`). The Terms now say 19 or older, with no route for under-19s. Confirm.
15. **No export beyond MoneyLens:** only MoneyLens has an export (in the browser). Accounts, chat, avatars, ledgers and group buys have none. The Terms promise notice and export for MoneyLens only. Decide whether to build more.
16. **Refunds:** decided. Steve set them on 2026-11-26 (`docs/membership.md`: monthly none; annual and lifetime in full within 7 days), so the first draft's terms were not invented. On 2026-11-29 he changed them to follow BC's subscription rules in force since 2026-08-01: monthly cancellable at any time, refunded when cancelled after a renewal; annual with a notice 30 to 60 days before each renewal and refunded when cancelled after it; lifetime in full within 7 days. How much is refunded after a renewal is for counsel. The membership code still has to send the notice and allow this before real payments start (`docs/membership.md`).
17. **Wishes after account deletion:** the user id is removed but the wish text and the name typed stay (`site/worker/hub.ts:1378`).
18. **Other things the drafts now say:** admin alerts are emailed to the operator, bans are kept by email and device (`site/worker/hub.ts:221`), and the operator has technical access to the chat database though no chat viewer exists.
