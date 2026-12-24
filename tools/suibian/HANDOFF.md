# 随便 hand-off (updated 2026-12-21)

For whoever picks up 随便 · Whatever's Fine at [changle.ca/eat](https://changle.ca/eat) next. How it
works and how to set it up: [README.md](README.md). Why it works that way: [DESIGN.md](DESIGN.md).
This page is the state of play: where things are, the commands, the settings, and what is left.
The whole of changle.ca (adding games, how changes go live): [HANDOFF.md](../../HANDOFF.md) at the
repository's root.

## Where the code is

One repository, `jiangchangle0724-del/Changle`. Each app has its own `package.json` and
`package-lock.json` (no root workspace), installs on its own and deploys on its own.

| Path | What | Deploys to |
| --- | --- | --- |
| `tools/suibian` | 随便: Cloudflare Worker `suibian` (Preact pages, Durable Objects, Google sign-in, Google Places) | changle.ca/eat |
| `site` | changle.ca itself (Vite, React). Its Tools tab has the 随便 card: `site/src/tools/Suibian.tsx` | Cloudflare Pages project `changle` |
| `games/been-there` | 到此一游. Another session has been working on it: check its open PRs before changing it | changle.ca/trip |

## Commands

Node 22 (what CI uses). Run each block inside its folder.

`tools/suibian`:

```sh
npm ci
npm run dev                        # build, then wrangler dev: http://localhost:8787/eat/ (demo restaurants, no sign-in)
npm run build                      # pages into dist/client/eat
npm run typecheck                  # tsc --noEmit
npm test                           # rules, room and Google sign-in tests (tsx --test tests/*.test.ts)
npx playwright install chromium    # once (CI also installs webkit)
npm run test:e2e                   # phones in a browser; starts wrangler dev on :8788 with test-only settings
CI=1 npm run test:e2e              # the same in Chromium and WebKit, as GitHub runs it
node scripts/pictures.mjs          # the app's icon and link preview, drawn again from src/client/art
npm run deploy                     # by hand; normally Cloudflare deploys main by itself
```

`site`:

```sh
npm ci
npm run dev                        # Vite: http://localhost:5173; /eat and /trip are proxied to :8798 and :8799
npx tsc --noEmit
npx tsx tests/engine.test.ts && npx tsx tests/trip.test.ts && npx tsx tests/draw.test.ts
npm run build                      # into dist
```

To open the real 随便 from the site's Tools card locally, run `npm run build && npx wrangler dev
--port 8798` in `tools/suibian` while the site's `npm run dev` is running.

## Settings (names only, never the values)

`tools/suibian`, all type **Secret** in Cloudflare → Workers & Pages → `suibian` → Settings →
Variables and Secrets. Locally they go in `.dev.vars` (git-ignored); see `.dev.vars.example`.

| Name | What it is | Without it |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | OAuth client "suibian changle.ca/eat" in Google Cloud project `changle-ca` | no sign-in, demo restaurants |
| `GOOGLE_CLIENT_SECRET` | that client's secret | same |
| `SESSION_SECRET` | signs the session cookie; changing it signs everyone out | same |
| `GOOGLE_PLACES_KEY` | API key "suibian places (server)", limited to Places API (New) | demo restaurants |
| `ANTHROPIC_API_KEY` | optional: the one-line start read by Claude Haiku. Not set yet (Steve pastes it); before it is, say in `privacy.html` that the line goes to Claude | the phone reads the line by itself |
| `ALLOW_TEST_SETTINGS` | `1` only in local tests (`playwright.config.ts` passes it); never in Cloudflare | |

In `wrangler.jsonc`, not secret: `GUEST_TABLES_A_DAY` (tables a day without signing in, for the whole site; more can cost
money, ask Steve), and two bindings to the site's rooms server `changle-rooms`: `SITE` (whose changle.ca session this is)
and `MEMBER` (counts AI uses).

Real restaurants need all four of the first rows. `ROOMS`, `USERS`, `PLACES` (Durable Objects) and
`ASSETS` are bindings in `wrangler.jsonc`, not settings.

`site`: `VITE_ROOMS_URL` (optional, local dev: where the rooms server is, e.g.
`ws://127.0.0.1:8787`). The site's rooms Worker (`site/worker`, `changle-rooms`): secrets
`RESEND_API_KEY` and `GEMINI_API_KEY`; `MAIL_FROM` and `ADMIN_EMAILS` are in
`site/worker/wrangler.jsonc`; `GEMINI_IMAGE_MODEL` is optional; `DEV_SHOW_CODES` and `DEV_FAKE_DRAW`
are for local runs only.

GitHub Actions uses no secrets. Playwright reads `CI=1`.

## What this round changed

All merged into `main`:

| PR | What | Files |
| --- | --- | --- |
| #21 | 随便 moves under `/eat` and goes live at changle.ca/eat | `tools/suibian/`: `src/base.ts` (new), `src/server/worker.ts`, `src/server/auth.ts`, `src/client/main.tsx`, `src/client/net.ts`, `src/client/index.html`, `src/client/ui/Home.tsx`, `src/client/ui/Table.tsx`, `src/client/ui/Rate.tsx`, `scripts/build.mjs`, `wrangler.jsonc`, `playwright.config.ts`, `tests/e2e/table.spec.ts`, `tests/google.test.ts`, `README.md`, `DESIGN.md` |
| #23 | The 随便 card in the site's Tools tab | `site/src/tools/Suibian.tsx` (new), `site/src/tools/ToolsTab.tsx`, `site/src/styles/tools.css`, `site/vite.config.ts`, `site/README.md`, `.github/workflows/site.yml` (new) |
| #24 | README: how it deploys from this repository | `tools/suibian/README.md` |
| #27 | Privacy and terms pages at `/eat/privacy` and `/eat/terms` (Google needs them) | `tools/suibian/`: `src/client/privacy.html` (new), `src/client/terms.html` (new), `src/client/styles.css`, `src/client/i18n.ts`, `src/client/ui/Home.tsx`, `scripts/build.mjs`, `tests/e2e/table.spec.ts`, `README.md` |
| #28 | README: the e2e checks include those pages | `tools/suibian/README.md` |
| #29 | Headings on those pages a clear step above the text | `tools/suibian/src/client/styles.css` |
| #41 | Picking alone (`/eat/solo`), eleven distances incl. any, cards with descriptions, list badges and picks; hotels left out; no stray " · " on the wait line | `tools/suibian/`: `src/engine/solo.ts`, `src/server/curated.ts`, `src/data/lists.json`, `src/data/picks.json` (all new), `src/engine/clock.ts`, `src/server/places.ts`, `src/server/worker.ts`, `src/client/ui/` (`Solo.tsx`, `PlaceCard.tsx`, `RangePicker.tsx`, `Where.tsx` new), tests, README, privacy and terms |
| #45 | Picking alone keeps the saved budget; places with almost no Google ratings rank below rated ones | `tools/suibian/src/engine/solo.ts`, `src/client/ui/Solo.tsx`, tests |
| #48 | Rating a solo pick (`/eat/rate`, the home page asks), English descriptions when Google has none in Chinese, the queue quote on a soft panel | `tools/suibian/`: `src/server/worker.ts`, `src/server/places.ts`, `src/room/room.ts`, `src/client/ui/` (`Rate.tsx`, `Solo.tsx`, `Home.tsx`), `src/client/main.tsx`, `src/client/store.ts`, `src/client/i18n.ts`, `src/client/styles.css`, `src/client/privacy.html`, tests, README |
| #54 | List badges for 132 Greater Vancouver places (by Codex, from issue #42) | `tools/suibian/src/data/lists.json` |
| #55 | List matching copes with Google's two-language names and unit numbers | `tools/suibian/src/server/curated.ts`, `tests/curated.test.ts`, README |
| #57 | Bugs from a screen-by-screen walk and a code review: late joiners' diet cards, a race that skipped round 2, rounds ending while someone looks at a map, rating and search limits, fresh GPS, unknown hours, the diet summary only with the result, the host's location, and six display fixes | `tools/suibian/src/room/`, `src/server/worker.ts`, `src/engine/` (`clock.ts`, `pick.ts`, `wait.ts`), `src/client/` (`net.ts`, `i18n.ts`, `styles.css`, `privacy.html`, `ui/Table.tsx`, `Rate.tsx`, `Solo.tsx`, `Where.tsx`, `PlaceCard.tsx`), tests, README |
| #61 | Picking alone: "show me others" goes up to twelve places, fetching each batch's details only when asked (`POST /api/solo/more`) | `tools/suibian/src/server/worker.ts`, `src/engine/solo.ts`, `src/room/protocol.ts`, `src/client/ui/Solo.tsx`, `src/client/i18n.ts`, `src/client/privacy.html`, tests, README |
| #313 | Every place in range and budget, ranked; diets and round 1's 🚫 move places down with a note on what can still be ordered (severe allergies to the bottom); rank, short intro, distance, walking and driving minutes and Google's AI summary on every card; "show me others" and the seen list gone | `tools/suibian/src/engine/` (`pick.ts`, `solo.ts`, `limits.ts`, `tips.ts` and `dishes.ts` new, `vote.ts`, `cuisines.ts`, `types.ts`), `src/room/`, `src/server/` (`places.ts`, `worker.ts`), `src/client/` (`ui/PlaceCard.tsx`, `ui/RankedList.tsx` new, `ui/Table.tsx`, `ui/Solo.tsx`, `store.ts`, `i18n.ts`, `styles.css`, privacy, terms), tests, README, DESIGN |
| #316 | 什么时候吃？: now, the next lunch or dinner, or a day and time this week; places checked against their opening hours then | `tools/suibian/src/engine/` (`clock.ts`, `pick.ts`, `solo.ts`), `src/room/`, `src/server/` (`places.ts`, `worker.ts`), `src/client/` (`ui/WhenPicker.tsx` and `when.ts` new, `ui/Home.tsx`, `ui/Table.tsx`, `ui/Solo.tsx`, `ui/PlaceCard.tsx`, `i18n.ts`, `styles.css`, privacy), tests, README, DESIGN |

## Live state

* changle.ca/eat runs `main`. Cloudflare Workers Builds deploys `suibian` on every merge that touches
  `tools/suibian/*` (root `tools/suibian`, build `npm run build`, deploy `npx wrangler deploy`).
  The site deploys from `site/*` the same way (Pages project `changle`, root `site`, output `dist`).
* Google sign-in is on: OAuth app published ("In production"), scopes `openid`, `email` and `profile`,
  redirect URI `https://changle.ca/eat/auth/callback`.
* Google Cloud project `changle-ca`: billing linked (free trial), Places API (New) on, the key
  limited to Places API (New). Budget "changle-ca monthly CA$20", email at 50% and 90%, with
  promotional credits left out so the trial credit doesn't hide spending. Daily caps, set with the
  Cloud Quotas API because the console can't edit quotas that have never been used:
  `SearchNearbyRequestPerDayPerProject` 200, `GetPlaceRequestPerDayPerProject` 600,
  `GetPhotoMediaRequestPerDayPerProject` 600.
* Real restaurants are on: the Cloudflare Secret `GOOGLE_PLACES_KEY` is set (2026-10-30) and
  `/eat/api/me` says `"demo": false`. Checked on a Downtown table: round 1 listed the cuisines open
  nearby, round 2 six real restaurants with photos credited to their photographers, ratings, walking
  minutes, last-order times, phone and map links.
* The two things seen in that check (hotels such as Fairmont Hotel Vancouver coming up as cards, and
  a stray " · " at the end of the wait line) were fixed in #41.
* Google's one-line descriptions: well-known places often have one in Chinese too, others only in
  English, many none at all. A Chinese-language table shows the English one (from the details
  request, at no extra cost) when the search had none. Checked live on 2026-10-31 with a Downtown
  solo pick in Chinese: Joe Fortes, Cardero's and Social Corner kept Google's Chinese line, Mr.
  Shawarma got the English one, Breka and Cactus Club have none.

## Open items

* The allergen table, `COMMON_IN` in `src/engine/limits.ts` (was `SEVERE_RULES_OUT`): the owner
  approved the review page's suggested additions on 2026-11-05 and they are in. Since #313 it only
  moves places down (severe to the bottom) and picks the note from `src/engine/tips.ts`. Still open,
  for friends who have those allergies: oyster sauce (count other Chinese, HK café and Taiwanese for
  shellfish?), other Chinese for peanut, and adding mustard as an allergen.
* The notes on what can still be ordered are per cuisine (Google has no menus); "mainly …" on a card
  only comes from the place's name and Google type (`src/engine/dishes.ts`). Google's AI summary is
  English only in Canada: a Chinese-language table mostly sees it on the top cards (from the English
  details request).
* What it's for weighs a lot since 2026-11-12 (README, "What it's for"): the searches ask Google
  for the meals each place serves and whether you can sit down (servesDinner, dineIn…; same price
  tier, no extra cost), an occasion has a search of its own (still four a table at most), and the
  other searches leave out kinds of place it rules out (Google's `excludedPrimaryTypes`).
* The searches (2026-12-22, README, "Where the places come from"): at most four a go, now mostly by words (Text
  Search) held to a city's edges, with their next pages; 接着找 is another go, and a table has four goes. A search costs
  the same either way: 1,000 a month free for each kind at this field tier, then US$40 per 1,000 (pricing page,
  2026-11-03). Nearby Search has a daily cap (`SearchNearbyRequestPerDayPerProject` 200); **Text Search has none yet**:
  set one (about 300 a day) in the Cloud console next to it. If people start seeing 搜索出错了 in the evening, raise them.
* Place Details is asked only for a card whose picture the search didn't bring (2026-12-23; README, "Cards"): reviews and
  the pictures' names come with the searches at the same price.
* The order (2026-12-22, README, "Which comes first"): how many people go, by the number of Google's ratings, weighs
  most. Other sites' ratings aren't in it: Yelp's API is US$229 a month at least; TripAdvisor's terms forbid
  mixing its ratings with others' or sorting by them; OpenTable, 大众点评 and 小红书 have no public API that gives them.
* Delivery apps as a source of places: Uber Eats and DoorDash open their APIs only to approved
  merchants managing their own menus and orders (no search of other restaurants); none found for
  SkipTheDishes or 饭团 Fantuan; copying their pages breaks their terms. Google already lists more
  restaurants than any of them. What they are instead: the "order delivery" fold on each card
  (README, "Cards"), which the owner asked for on 2026-11-05.
* `src/data/picks.json` (Steve's picks) is empty: it waits for the owner's 探店 links. The list
  badges in `src/data/lists.json` came from Codex in #54 (issue #42): the 2026 MICHELIN Guide,
  Vancouver Magazine Restaurant Awards and Canada's 100 Best, and the 2025 Chinese Restaurant
  Awards (2026 renamed its categories). Each list's new edition means updating that file; `npm
  test` checks it.

## Working rules

* Every change on a new branch with a PR; never push to `main`. CI must be green before merging:
  `suibian.yml` (typecheck, unit tests, build, Playwright in Chromium and WebKit) and `site.yml`
  (tsc, tests, build).
* Merging deploys. Once CI is green, merge it yourself, check the live page, and tell Steve what went live (AGENTS.md).
* No keys, secrets or tokens in code, commits, chat or screenshots. They go only in Cloudflare
  Secrets (or a local, git-ignored `.dev.vars`).
* `privacy.html` and `terms.html` must stay true to what the code stores; Google's sign-in screen
  links to them.
