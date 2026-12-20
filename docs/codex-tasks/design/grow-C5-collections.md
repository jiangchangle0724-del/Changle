# grow-C5: four collection pages people search for: 年会团建, 全家, 酒桌, 破冰

**Why:** the upgrade plan (Steve approved 2026-12-12) counts on search for part of the exposure. People
don't search for a game's name; they search for an occasion: 年会游戏, 团建游戏, 家庭聚会游戏, 酒桌游戏,
破冰游戏, "party games for adults", "icebreaker games". Office parties run from mid-January to the Lunar
New Year (2027-02-06), and a new page takes weeks to be found, so these should be out in December.
Each page: a short intro in both languages and the games that fit, each opening its own card.

**Start after grow-C3 (family mode) is merged:** the family page lists the games C3 marks `family`.

**Files (the only ones to change):**
- `site/src/games/collections.ts` (new): the four collections (below).
- `site/src/collections/CollectionPage.tsx` and `collection.css` (new): the page, built from `site/src/ui/`
  and the same game card the home page uses (find it in `site/src/home/`); tokens only.
- `site/src/router.ts`: a route `{ kind: "collection"; id }` for `/games/<id>`, its title for the
  browser tab, and its address back (follow how `/tools/<id>` is done).
- `site/src/App.tsx`: one `lazy()` line and one line where routes become screens, like the others.
- `site/scripts/postbuild.ts`: one static page per collection, `dist/games/<id>.html`, through `page()`
  with its own title and description, and the four addresses in the sitemap.
- `site/tests/collections.test.ts` (new) and one line for it in `.github/workflows/site.yml`.

Not the home page's own files, `site/worker/`, `games/`, `tools/`, any game's code. The home page's first
download must not grow by more than 0.3 KB (the page itself loads only when opened).

**Branch:** `codex/grow-c5-collections`, from main.

**Command:** in `site/`: `npm ci`, `npx tsc --noEmit`, the new test, every test `.github/workflows/site.yml`
runs, `npm run build`, `npx tsx scripts/budget.ts`. Paste the output into the PR.

## The collections (`site/src/games/collections.ts`)

Each: `id` (its address, never changed once out), `title` and `intro` in both languages, `seo` (the
static page's `<title>` and description, both languages in one line, as the game pages do), and `pick`:
which games, in order. Only games that are `ready` and not `hidden`. Words below are final; keep them.

1. `nianhui`, /games/nianhui. 年会和团建游戏 · Office party games.
   Intro: 年会、团建、公司聚餐：一部手机或一块大屏就能开，不用下载，不用注册，十几二十个人一起玩。
   / Office parties and team events: one phone or one big screen, nothing to install, a room of people
   playing together. Pick: games for 8 or more (`maxPlayers` ≥ 8) that are not `drink`; online and
   big-screen ones first.
   SEO: 年会游戏、团建游戏推荐：手机和大屏就能玩 · Office party and team building games | 开席 Lazy Susan
2. `family`, /games/family. 全家一起玩 · Games for the whole family.
   Intro: 过年、周末、家庭聚会：老人小孩都能玩，没有喝酒，不用看说明，打开就开始。 / Holidays, weekends,
   family get-togethers: for grandparents and kids alike, no drinking, no rules to read first.
   Pick: the games grow-C3 marks `family`.
   SEO: 家庭聚会游戏、过年全家玩的游戏 · Family party games for all ages | 开席 Lazy Susan
3. `drinking`, /games/drinking. 酒桌游戏 · Drinking games.
   Intro: 朋友喝一杯的时候玩：真心话、国王游戏、转盘，一部手机传着玩，罚什么可以自己定。 / For a night
   in with friends: one phone passed around, and you can set your own penalty instead of a drink.
   Pick: category `drink`.
   SEO: 酒桌游戏、喝酒游戏大全：一部手机就能玩 · Drinking games on one phone | 开席 Lazy Susan
4. `icebreaker`, /games/icebreaker. 破冰游戏 · Icebreakers.
   Intro: 第一次见面、新同学、新同事：几分钟就熟起来，不尴尬，谁都能接得上。 / First meetings, new
   classmates, new teammates: a few minutes and everyone's talking, nobody left out.
   Pick, in this order (registry ids): superlatives, undercover, postit, punchline, straightface, draw,
   tune (skip any that isn't ready).
   SEO: 破冰游戏推荐：第一次见面也不尴尬 · Icebreaker games for new groups | 开席 Lazy Susan

## The page

Top bar with the back arrow (to the home page) and the language switch, as the tools' pages have. Then
the title, the intro (`--leading`), the games as the home page's cards (tapping one opens its card at
`/g/<slug>`, where 马上开始 already works), and at the bottom one row "更多合集 · More collections"
linking the other three. Night colors; the page's light is the brain kind's gel. No new motion beyond
what the cards already do. Everything in both languages, following the site's language.

## Tests (`site/tests/collections.test.ts`)

Every id is unique and URL-safe; every picked game exists, is ready and not hidden; no collection is
empty; `drinking` has no game whose category isn't `drink` and `family` none whose category is;
`nianhui` has nothing under 8 players; the router turns `/games/<id>` into the route and back; an unknown
id is not a collection page (it goes home, as an unknown game address does).

## Done when

- `/games/nianhui`, `/games/family`, `/games/drinking`, `/games/icebreaker` open the page in both
  languages, phone (390x844) and desktop, with screenshots in the PR;
- `dist/games/<id>.html` exist with their own title, description and canonical, and the sitemap lists them;
- tests and CI green; home budget as above. Don't merge, don't push to main, don't deploy. No keys.
