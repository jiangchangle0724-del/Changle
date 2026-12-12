# C13 · 玩什么 in search: the hub and "this weekend", in both languages

**Why.** The 12 December roadmap (Steve approved; Project doc `claude/changle-roadmap-2026-12.md`)
names a bilingual "这周末去哪玩 / things to do this weekend" page as 玩什么's way to be found. Today
every 玩什么 page says `<meta name="robots" content="noindex">` (`shell()` in
`tools/events/src/page.ts`), kept "until Steve says to promote" (`docs/briefs/events.md`, 定过的事).
The roadmap is that word, for these pages only. The site's `robots.txt` already allows `/go/` (only
`/go/api/` is disallowed).

**Branch:** `codex/events-c13-search`, from main. One PR.

## Read first
`AGENTS.md`, `tools/events/README.md`, `tools/events/CONTRACTS.md` (the page: "GET /go/?lang=…"),
`docs/DESIGN.md` is not needed (nothing visible changes).

## The only files to change
- `tools/events/src/page.ts`: `Head`, `shell()`, `renderPage()`.
- `tools/events/src/worker.ts`: one route, `GET /go/sitemap.xml`.
- `tools/events/tests/page.test.ts` (and a new `tools/events/tests/seo.test.ts` if clearer).
- `tools/events/CONTRACTS.md`: the paragraphs on the page and its head.

## What to build
1. **Which views are for search.** `renderPage` works out, from its `View` (`readView`), whether the
   view is one of exactly these: the first day (no `day`, or the first day shown), or `weekend`;
   with no `cat`, `area`, `price`, `q` and not `map`. Only these drop the noindex. Every other view
   (a category, an area, a price, a search, a later day, the map) and every other page (an event's
   page, a saved list, the weekly pictures, the form, the admin, offline, preview, a 404, "the first
   run isn't done") keeps `<meta name="robots" content="noindex">` exactly as now. Parameters the
   page doesn't read (`from=qr`, `from=singlemessage`, `utm_*`, `isappinstalled`) change nothing.
2. **Their head.** Add to `Head`: `index?: boolean` (default false: the noindex stays) and
   `alternates?: [hreflang: string, href: string][]`. `shell()` writes the robots meta only when
   `!head.index`, and one `<link rel="alternate" hreflang="…" href="…">` per alternate. For the four
   views, `renderPage` passes:
   - `url` (it already makes the canonical link and the Open Graph tags): the view's own clean
     address in the language served: `https://changle.ca/go/?lang=zh`,
     `https://changle.ca/go/?lang=en`, `https://changle.ca/go/?day=weekend&lang=zh`,
     `https://changle.ca/go/?day=weekend&lang=en` (in that parameter order, nothing else).
   - `alternates`: `zh` and `en` (the two addresses above for that view) and `x-default` (the same
     path without `lang`: `https://changle.ca/go/` or `https://changle.ca/go/?day=weekend`).
   - `title` and `description` in the page's language, the count from the list:
     - hub zh: `大温这两周去哪玩：{n} 个活动 · 玩什么` / `温哥华、列治文、本拿比……演唱会、市集、展览、亲子，每天早上更新，中英双语，免费看。`
     - hub en: `Things to do in Greater Vancouver: {n} events · What's On` / `Concerts, markets, shows, family days and more across Vancouver, Richmond, Burnaby and beyond, updated every morning, free.`
     - weekend zh: `温哥华这周末去哪玩：{n} 个活动 · 玩什么` / `这个周末（{dates}）大温的演唱会、市集、展览、亲子活动，按时间排好，每天早上更新。`
     - weekend en: `Things to do in Vancouver this weekend: {n} events · What's On` / `This weekend ({dates}) around Greater Vancouver: concerts, markets, shows and family days, in order, updated every morning.`
     `{n}` is the number of events that view lists; `{dates}` the weekend's days as the page already
     writes them in its lead. Escape everything with `esc`.
   - `image`: leave it to the default (`OG_DEFAULT`).
   Keep whatever the page already puts in `<title>` for every other view.
3. **`GET /go/sitemap.xml`** (`worker.ts`, next to the other `/go/…` GET routes, before the 404):
   `application/xml; charset=utf-8`, `cache-control: public, max-age=3600`, a `urlset` with the four
   addresses, each with `<lastmod>` (the published list's `generatedAt`, its date part; none when
   nothing is published) and `xhtml:link rel="alternate"` lines for `zh`, `en`, `x-default` as in 2.
   No other address in it.

## Not in this card
JSON-LD event markup, category and area pages for search, event pages for search, the site's
`robots.txt` `Sitemap:` line (the site's chat does that), Search Console (Steve's account).

## Tests (in `tools/events`)
- Each of the four views: no robots meta; the canonical is its clean address; three alternates as
  above; the title and description in its language with the count. The same view asked with
  `&from=qr` or `&utm_source=x` has the same canonical.
- Still noindex: `?cat=concerts`, `?area=richmond`, `?price=free`, `?q=jazz`, `?view=map`, a later
  `?day=YYYY-MM-DD`, an event's page, a saved list, `/go/weekly`, `/go/submit`, `/go/offline`, the
  page before the first run.
- `/go/sitemap.xml`: 200, the type, four `<loc>`s exactly, the alternates, `<lastmod>` from the
  list; well-formed (parse it with a regex-free check, e.g. count `<url>` and `</url>`).
- Every existing test still passes.

## Done when
`npm run typecheck` and `npx vitest run` pass in `tools/events` (Node 22), and the PR says which
views became indexable. Don't merge it: Claude checks it, merges it and updates the brief.
