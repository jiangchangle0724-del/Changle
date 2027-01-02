// 玩什么 · What's On at changle.ca/go. Every morning at 06:00 Vancouver time the scheduled run
// gathers the next 14 days (src/run.ts) and publishes them to KV (src/publish.ts); the API reads
// that one file, so it answers at once. Every hour at :05 Workers AI writes the Chinese names and
// sentences the published page still lacks, and it's published again (src/ai.ts).
//   GET /go              the page: the city on its turntable, the day's picks, the list (src/hub.ts,
//                        src/view/), with what the phone runs (src/client/) and shows (assets/v1) under
//                        /go/a, which Cloudflare answers by itself
//   GET /go/api/deck     the two weeks in one language, for the page's script (src/view/ev.ts)
//   GET /go/api/events   the events, filtered: from, to (YYYY-MM-DD), cat, area, tag (comma lists)
//   GET /go/api/events.ics  the same, as a calendar to subscribe to (src/ics.ts)
//   GET /go/api/status   the last run, step by step (the fetch log), what's published, how each source
//                        last went and what the last runs published (also on workers.dev, for GitHub)
//   GET /go/weekly       this weekend's picks as pictures for WeChat and Xiaohongshu (src/weekly.ts), drawn
//                        with the events' pictures through /go/img/<slug>
//   GET /go/pic/<name>   a listed event's picture made smaller for the pages, 800 wide as a WebP
//                        (src/pictures.ts), where its own site has no smaller one to ask for
//   GET /go/s/<slug>,…   a saved list (想去) as a page, to send to a friend (src/hub.ts renderPlan)
//   GET /go/e/<slug>     one event's own page, what a shared link opens; /go/e/<slug>,….ics its calendar
//                        file, or the saved list's (src/share.ts, src/hub.ts)
//   POST /go/api/saved   what someone signed in keeps (想去): what changed on this phone, answered with the
//                        account's list (src/wallet.ts)
//   GET /go/preview      what's published, day by day: unlisted and not indexed, to check the run
//   POST /go/api/handoff the libraries' pages, from the GitHub job (signed in by GitHub; src/handoff.ts): kept for
//                        the run, or read at once when the run has gone past the library (src/arrival.ts)
import { WorkerEntrypoint } from "cloudflare:workers";
import { doorOf, mayPass, networkOf, smallBody, tooFast } from "../../../site/worker/guard";
import { isRobot, isShutOut } from "../../../site/worker/trapsTool";
import { refreshWeather, WEATHER_KEY, type Weather } from "./weather";
import { locateStep, placesCount, placeVenues, type VenueRow } from "./geo";
import { AI_CRON, catchUp, translateStep } from "./ai";
import { useArrival, useFollows } from "./arrival";
import { learnOrganizers } from "./follows";
import { receiveHandoff } from "./handoff";
import { toIcs } from "./ics";
import { AREA_LABEL, CATEGORY_LABEL, TAG_LABEL, type Lang } from "./labels";
import { lastStatus } from "./lastStatus";
import { renderAdmin, renderSubmit } from "./forms";
import { noticeOwner, ownerOf } from "./owner";
import { deckFile, pickLang, renderEventPage, renderOffline, renderPage, renderPlan, TOKENS } from "./hub";
import { ICON_PATH, iconOf, manifestOf, SERVICE_WORKER } from "./pwa";
import { renderPreview } from "./preview";
import { edged, edgeKey } from "./edge";
import { editionOf, editionText, editionTimes, keepEdition, PICS_KEY, readEdition, type Edition } from "./edition";
import { LANGS } from "./evs";
import { safe } from "./safety";
import { LIVE_KEY, MERGES_KEY, publish, putOut, type Found } from "./publish";
import { filterEvents, readQuery } from "./query";
import { isCrawler, isPart, noPart } from "./robots";
import { fetchStep, morningTurn, runDay, type StepArgs, type StepRunner } from "./run";
import { ensureSchema } from "./schema";
import { CALENDAR_PATH, calendarOf, EVENT_PATH, PLAN_PATH } from "./share";
import { PIC_PATH, picturesOf, smallerPicture } from "./pictures";
import { pictureOf, renderWeekly } from "./weekly";
import { LEAFLET_CSS, LEAFLET_JS, LEAFLET_VERSION } from "./vendor/leaflet";
import { SOURCE_BY_ID, SOURCES } from "./sources";
import { decide, listSubmissions, posterOf, receive } from "./submit";
import { vanParts, windowOf } from "./time";
import { forgetWallet, wallet } from "./wallet";
import type { Published } from "./types";

/** The run's steps, each called through the loopback binding as a request of its own. */
export class Steps extends WorkerEntrypoint<Env> {
  fetchSource(args: StepArgs) {
    return fetchStep(this.env, args);
  }
  // (a publish is four: what's in the database, the list, and its edition in each language)
  publish(args: { runId: string; note?: string }) {
    const steps = this.ctx.exports.Steps;
    return publish(this.env, args.runId, args.note ?? null, (f) => steps.putOut(f));
  }
  putOut(f: Found) {
    const steps = this.ctx.exports.Steps;
    return putOut(this.env, f, (json) => Promise.all(LANGS.map((lang) => steps.edition({ lang, json }))));
  }
  edition(args: { lang: Lang; json: string }) {
    return keepEdition(this.env, args.lang, args.json);
  }
  translate(args: { runId: string; ids: string[]; part?: number }) {
    return translateStep(this.env, args);
  }
  locate(args: { venues: VenueRow[] }) {
    return locateStep(this.env.DB, args.venues);
  }
  learn() {
    return learnOrganizers(this.env);
  }
}

/**
 * What only the rooms server reaches, through a Service Binding to this entrypoint (no address of changle.ca leads
 * here): a changle.ca account is deleted, and what it kept goes with it.
 */
export class Internal extends WorkerEntrypoint<Env> {
  async accountGone(account: unknown): Promise<{ saved: number }> {
    return { saved: await forgetWallet(this.env.DB, account) };
  }
}

/** The steps, each a request of its own (the loopback binding); called directly where there's none (tests). */
const stepsOf = (env: Env, ctx?: ExecutionContext): StepRunner =>
  (ctx?.exports?.Steps as StepRunner | undefined) ?? { fetchSource: (a) => fetchStep(env, a), publish: (a) => publish(env, a.runId, a.note ?? null) };

const json = (body: unknown, status = 200, cache = "no-store") =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": cache } });

/**
 * The published list. `live` (a request with its context: not a test, which keeps nothing from one to
 * the next): as this isolate last read it, for a minute. A reader going from the page to a day to a
 * search asks three times in that minute, and reading 700 KB of JSON again each time is 1.3 ms of the
 * 10 a request has. (KV's own copy at the edge is kept a minute too.)
 */
let kept: { at: number; pub: Published | null } | null = null;
async function published(env: Env, live = false): Promise<Published | null> {
  if (live && kept && Date.now() - kept.at < 60_000) return kept.pub;
  const pub = await env.CACHE.get<Published>(LIVE_KEY, { type: "json", cacheTtl: 60 });
  if (live) kept = { at: Date.now(), pub };
  return pub;
}

/**
 * The list as the pages read it, in one language (src/edition.ts), held for the same minute. None yet
 * (the first hour after the deploy that brought them, 23 December 2026): made from the list.
 */
const editions = new Map<Lang, { at: number; edition: Edition | null }>();
async function edition(env: Env, lang: Lang, live = false): Promise<Edition | null> {
  const held = editions.get(lang);
  if (live && held && Date.now() - held.at < 60_000) return held.edition;
  let made = await readEdition(env, lang);
  if (!made) {
    const pub = await published(env, live);
    made = pub && editionOf(pub, lang);
  }
  if (live) editions.set(lang, { at: Date.now(), edition: made });
  return made;
}

/** The pictures on the list /go/pic may make smaller, by name. */
async function pictures(env: Env, live: boolean): Promise<Record<string, string> | null> {
  const kept = await env.CACHE.get<Record<string, string>>(PICS_KEY, { type: "json", cacheTtl: 300 });
  if (kept) return kept;
  const pub = await published(env, live);
  return pub && picturesOf(pub.events);
}

const html = (body: string, cache = "no-store") =>
  new Response(body, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": cache, "x-robots-tag": "noindex" } });

/** The page again, after the owner let a submission in; not while this morning's run is under way (it publishes them itself). */
async function republish(env: Env, ctx?: ExecutionContext): Promise<void> {
  const pub = await published(env);
  if (!pub) return;
  const today = await env.DB.prepare("SELECT published_at FROM runs WHERE run_id = ?1").bind(vanParts(Date.now()).date).first<{ published_at: string | null }>();
  if (today && !today.published_at) return;
  await stepsOf(env, ctx).publish({ runId: pub.runId, note: "a submission let in" });
}

/** POST /go/api/submit: an event sent in (src/submit.ts); the owner is told by mail, after the answer. */
async function submitted(req: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
  if (Number(req.headers.get("content-length") ?? 0) > 2_500_000) return json({ error: "too big" }, 413);
  // (a network that came to one of the site's traps, site/worker/traps.ts: nothing is taken from it for now)
  if (await isShutOut(req, env.TRAPS, ctx)) return json({ error: "limit" }, 429);
  const body = await smallBody(req, 2_500_000);
  if (!body) return json({ error: "json" }, 400);
  // (a box nobody sees: a page a phone filled in by itself empties it, and asks once more)
  if (isRobot(req, env.TRAPS, ctx, "event", body)) return json({ error: "again" }, 400);
  await ensureSchema(env.DB);
  const r = await receive(env, body, networkOf(req.headers.get("cf-connecting-ip")) || "unknown");
  if (!r.ok) return json({ error: r.error }, r.status);
  if (r.id) {
    const told = noticeOwner(env, { id: r.id, link: r.link, text: r.text, title: r.draft?.title ?? null, hasImage: r.hasImage }).catch(() => "");
    if (ctx) ctx.waitUntil(told);
    else await told;
  }
  return json({ ok: true, draft: r.draft ? { title: r.draft.title, start: r.draft.start } : null });
}

/** /go/api/admin/…: the owner's, signed in with changle.ca (src/owner.ts). */
async function admin(req: Request, env: Env, path: string, ctx?: ExecutionContext): Promise<Response> {
  const who = await ownerOf(req, env);
  if (!who.ok) return json({ error: { 401: "signin", 403: "owner only", 423: "locked", 503: "down" }[who.status] }, who.status);
  await ensureSchema(env.DB);
  if (path === "/go/api/admin/submissions" && req.method === "GET") return json(await listSubmissions(env.DB));
  const poster = /^\/go\/api\/admin\/poster\/([a-z0-9]{6,16})$/.exec(path);
  if (poster && req.method === "GET") {
    const p = await posterOf(env, poster[1]);
    return p ? new Response(p.bytes, { headers: { "content-type": p.type, "cache-control": "private, no-store" } }) : json({ error: "not found" }, 404);
  }
  const one = /^\/go\/api\/admin\/submissions\/([a-z0-9]{6,16})$/.exec(path);
  if (one && req.method === "POST") {
    const body = await smallBody(req, 64_000);
    const r = await decide(env, one[1], body, () => republish(env, ctx));
    return r.ok ? json(r) : json({ error: r.error }, r.status);
  }
  return json({ error: "not found" }, 404);
}

async function listEvents(url: URL, env: Env, ics = false, live = false): Promise<Response> {
  const pub = await published(env, live);
  if (!pub) return json({ error: "not ready" }, 503);
  const q = readQuery(url.searchParams, pub);
  const { from, to } = q;
  const events = filterEvents(pub.events, q);
  if (ics) {
    // A filtered calendar is named by its filters, in Chinese and English: "玩什么 · What's On · 亲子家庭 Family & Kids".
    const label = ([zh, en]: readonly [string, string]) => `${zh} ${en}`;
    const name = ["玩什么 · What's On", ...q.cats.map((c) => label(CATEGORY_LABEL[c])), ...q.areas.map((a) => label(AREA_LABEL[a])), ...q.tags.map((t) => label(TAG_LABEL[t]))].join(" · ");
    const text = toIcs(events, { name, now: new Date() });
    return new Response(text, { headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "public, max-age=1800" } });
  }
  return json({ runId: pub.runId, generatedAt: pub.generatedAt, from, to, count: events.length, events }, 200, "public, max-age=300, stale-while-revalidate=3600");
}

/** (Put together at most once a minute: anybody may ask, and it takes eleven questions and thousands of rows of the database.) */
async function status(env: Env): Promise<Response> {
  if (Date.now() - lastStatus.at >= 60_000) Object.assign(lastStatus, { said: await statusNow(env), at: Date.now() });
  return json(lastStatus.said);
}
async function statusNow(env: Env): Promise<unknown> {
  await ensureSchema(env.DB);
  const LAST = "(SELECT max(run_id) FROM fetch_log)";
  // One trip to the database for all of it, the stored answers asked beside it (10 December 2026:
  // one question after another, the status took 2.8 seconds).
  const [rows, pub, merged, sky, shown] = await Promise.all([
    env.DB.batch<Record<string, unknown>>([
      env.DB.prepare("SELECT max(run_id) AS run FROM fetch_log"),
      // how far the run has got: the step it goes on with (null once every source is done), the triggers so far
      env.DB.prepare(`SELECT next_source AS nextSource, next_part AS nextPart, steps, triggers, started_at AS startedAt, published_at AS publishedAt FROM runs WHERE run_id = ${LAST}`),
      env.DB.prepare(`SELECT source, part, via, started_at, ms, http_status, bytes, found, in_window, added, updated, error, note FROM fetch_log WHERE run_id = ${LAST} ORDER BY id`),
      // for the daily health check (src/health.ts): how each source in the code's list last went (one
      // taken off the list keeps its row), and what the last runs published
      env.DB.prepare("SELECT id, name, enabled, last_ok_run AS lastOkRun, last_error AS lastError FROM sources ORDER BY id"),
      env.DB.prepare("SELECT run_id AS run, max(found) AS count FROM fetch_log WHERE source = 'publish' GROUP BY run_id ORDER BY run_id DESC LIMIT 8"),
      // how many events each source found in each of those runs (its parts added up), for the health
      // check to set each against its own usual (src/health.ts): a source that suddenly finds next to
      // nothing. Only the runs that counted them: a step that failed read part of it, so that day has no
      // number; nor has one, up to 25 December 2026, when a page said "not changed" and wasn't read
      // (Fortune's and Harbour's as "0 events" on 7 and 8 December opened issue #1343).
      env.DB.prepare(
        `SELECT run_id AS run, source, sum(coalesce(found, 0)) AS found FROM fetch_log
          WHERE run_id IN (SELECT DISTINCT run_id FROM fetch_log WHERE source = 'publish' ORDER BY run_id DESC LIMIT 8)
          GROUP BY run_id, source
         HAVING max(not_modified) = 0 AND sum(error IS NOT NULL) = 0`,
      ),
    ]),
    env.CACHE.get<Published>(LIVE_KEY, "json"),
    // the listings of one event the last publish merged, and why (src/merge.ts): to check them by eye
    env.CACHE.get<{ runId: string; merges: unknown[] }>(MERGES_KEY, "json"),
    // the weather the page shows (src/weather.ts): when it was asked, and how many days it has
    env.CACHE.get<Weather>(WEATHER_KEY, "json"),
    editionTimes(env),
  ]);
  const last = rows[0].results[0] as { run: string | null } | undefined;
  const progress = last?.run ? (rows[1].results[0] ?? null) : null;
  const steps = last?.run ? rows[2].results : [];
  const sources = (rows[3].results as { id: string }[]).filter((s) => SOURCE_BY_ID[s.id]);
  const history = rows[4].results;
  const counts = (rows[5].results as { run: string; source: string; found: number }[]).filter((c) => SOURCE_BY_ID[c.source]);
  // of the places the published list uses, how many are on the map (src/geo.ts)
  const places = pub ? await placesCount(env.DB, Math.max(Date.now(), windowOf(pub.runId).fromMs), windowOf(pub.runId).toMs) : null;
  return {
    run: last?.run ?? null,
    progress,
    steps,
    published: pub ? { runId: pub.runId, generatedAt: pub.generatedAt, from: pub.from, to: pub.to, count: pub.count } : null,
    // the list each language's pages show (src/edition.ts), by its time: the published one's, or they're behind
    editions: shown,
    sources,
    history,
    counts,
    merged,
    weather: sky ? { fetchedAt: sky.fetchedAt, days: Object.keys(sky.days).length } : null,
    places,
    // whether each key a source needs is set in Cloudflare (yes or no, never the key itself)
    keys: Object.fromEntries([...new Set(SOURCES.flatMap((s) => (s.needs ? [s.needs] : [])))].map((k) => [k, !!env[k]])),
  };
}

/** A GET for anything but the hand-over, the owner's own and a submission: the pages, the list, the files. */
async function get(req: Request, env: Env, url: URL, path: string, live: boolean): Promise<Response> {
  if (path === "/go/submit") return html(renderSubmit(pickLang(url.searchParams, req.headers.get("accept-language"))), "public, max-age=300");
  if (path === "/go/admin") return html(renderAdmin());
  const poster = /^\/go\/poster\/([a-z0-9]{6,16})$/.exec(path);
  if (poster) {
    // a poster is everyone's once its submission is let in: the event's picture
    await ensureSchema(env.DB);
    const row = await env.DB.prepare("SELECT status FROM submissions WHERE id = ?1").bind(poster[1]).first<{ status: string }>();
    const p = row?.status === "approved" ? await posterOf(env, poster[1]) : null;
    return p ? new Response(p.bytes, { headers: { "content-type": p.type, "cache-control": "public, max-age=86400" } }) : json({ error: "not found" }, 404);
  }
  if (path === "/go/api/events") return listEvents(url, env, false, live);
  if (path === "/go/api/events.ics") return listEvents(url, env, true, live);
  if (path === "/go/api/status") return status(env);
  if (path === "/go/sitemap.xml") {
    const pub = await published(env, live);
    const lastmod = pub ? `<lastmod>${pub.generatedAt.slice(0, 10)}</lastmod>` : "";
    const urls = [false, true].map((weekend) => {
      const base = `https://changle.ca/go/${weekend ? "?day=weekend" : ""}`;
      // XML needs &amp; in both loc text and alternate href attributes.
      const address = (lang: string) => `${base}${weekend ? "&amp;" : "?"}lang=${lang}`;
      const alternates = [["zh", address("zh")], ["en", address("en")], ["x-default", base]]
        .map(([lang, href]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${href}"/>`).join("");
      return ["zh", "en"].map((lang) => `<url><loc>${address(lang)}</loc>${lastmod}${alternates}</url>`).join("");
    }).join("");
    return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>`, {
      headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
    });
  }
  const lang = pickLang(url.searchParams, req.headers.get("accept-language"));
  const weather = () => env.CACHE.get<Weather>(WEATHER_KEY, "json");
  const page = (body: string, status = 200) => new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300", vary: "Accept-Language" } });
  // the two weeks for the page's script, in one language (src/view/ev.ts): asked for once, then every
  // change of day, kind or words is worked out on the phone
  if (path === "/go/api/deck") {
    const text = (await editionText(env, lang)) ?? JSON.stringify(await edition(env, lang, live));
    if (text === "null") return json({ error: "not ready" }, 503);
    return new Response(deckFile(text, await weather()), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300, stale-while-revalidate=3600" } });
  }
  // what's on, for everyone (src/hub.ts); in the language asked for, else the browser's own
  if (path === "/go") return page(renderPage(await edition(env, lang, live), url.searchParams, lang, Date.now(), await weather()));
  // 玩什么 as an app on the phone (src/pwa.ts): its manifest, its service worker (scope /go/), its icons, its offline page
  if (path === "/go/manifest.webmanifest")
    return new Response(manifestOf(url.searchParams.get("lang") === "en" ? "en" : "zh", TOKENS["--night"]), { headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "public, max-age=86400" } });
  if (path === "/go/sw.js") return new Response(SERVICE_WORKER, { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache" } });
  const icon = ICON_PATH.exec(path);
  if (icon) return iconOf(icon[1]) ?? new Response("not found", { status: 404 });
  if (path === "/go/offline") return html(renderOffline(url.searchParams.get("lang") === "en" ? "en" : "zh"), "public, max-age=86400");
  // the map's library, from here rather than another site (src/vendor/leaflet.ts): a new version has a new address
  if (path === `/go/assets/leaflet-${LEAFLET_VERSION}.js` || path === `/go/assets/leaflet-${LEAFLET_VERSION}.css`)
    return new Response(path.endsWith(".js") ? LEAFLET_JS : LEAFLET_CSS, {
      headers: { "content-type": path.endsWith(".js") ? "text/javascript; charset=utf-8" : "text/css; charset=utf-8", "cache-control": "public, max-age=31536000, immutable" },
    });
  // 本周末去哪玩: this weekend's picks as pictures for WeChat and Xiaohongshu, and the events' pictures they're drawn with (src/weekly.ts)
  if (path === "/go/weekly")
    return html(renderWeekly(await published(env, live), lang, Date.now(), await weather()), "public, max-age=300");
  const pic = /^\/go\/img\/([0-9a-z]{1,7})$/.exec(path);
  if (pic) return pictureOf(await published(env, live), pic[1]);
  // a listed event's picture made smaller, for the pages (src/pictures.ts)
  const small = PIC_PATH.exec(path);
  if (small) return smallerPicture(await pictures(env, live), small[1], req.headers.get("via"));
  // one event's own page (a shared link), and the calendar file of one or of the saved list (src/share.ts)
  const one = EVENT_PATH.exec(path);
  if (one) {
    const p = renderEventPage(await edition(env, lang, live), one[1], lang, Date.now(), await weather());
    return page(p.html, p.status);
  }
  const plan = PLAN_PATH.exec(path);
  if (plan) {
    const p = renderPlan(await edition(env, lang, live), plan[1].split(","), lang, Date.now(), await weather());
    return page(p.html, p.status);
  }
  const cal = CALENDAR_PATH.exec(path);
  if (cal) {
    const text = calendarOf(await published(env, live), cal[1].split(","), url.searchParams.get("lang") === "en" ? "en" : "zh", new Date());
    return text
      ? new Response(text, { headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "public, max-age=300" } })
      : new Response("这些活动已经不在清单上了。These events aren't listed any more.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  if (path === "/go/preview")
    return new Response(renderPreview(await published(env, live), url.searchParams), {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
    });
  return json({ error: "not found" }, 404);
}

/** A request's answer, before the headers every answer goes out with (src/safety.ts). */
async function answer(req: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (path === "/go/api/handoff") return receiveHandoff(req, env, Date.now(), (page) => useArrival(stepsOf(env, ctx), env.DB, page));
  // The Worker's own address (changle-events.<account>.workers.dev) is only the GitHub jobs' way in:
  // changle.ca's bot protection answers GitHub's machines with a challenge page (5 November 2026), so
  // the libraries' job hands its pages over here (wrangler.jsonc: workers_dev), and the daily health
  // check reads the status here (scripts/health.ts). Nothing else is served on it.
  if (url.hostname.endsWith(".workers.dev") && path !== "/go/api/status") return json({ error: "not found" }, 404);
  if (path === "/go/api/submit" && req.method === "POST") return submitted(req, env, ctx);
  if (path === "/go/api/saved" && req.method === "POST") {
    const r = await wallet(req, env, (await smallBody(req, 150_000)) as Record<string, unknown> | null);
    return json(r.body, r.status);
  }
  if (path.startsWith("/go/api/admin/")) return admin(req, env, path, ctx);
  if (req.method !== "GET" && req.method !== "HEAD") return json({ error: "method not allowed" }, 405);
  // The bare address moves to /go/ (12 December 2026). Cloudflare sends "changle.ca/go?…" to the
  // site, not here (a route takes no query string: wrangler.jsonc), and WeChat adds "?from=…" to a
  // page's address when it's passed on from its own menu: 玩什么 opened at /go and passed on opened
  // as the site's home page for the friend. Passed on from /go/, it opens 玩什么 (changle.ca/go/*).
  if (url.pathname === "/go") return new Response(null, { status: 301, headers: { location: `/go/${url.search}`, "cache-control": "public, max-age=86400" } });
  if (path === "/go" && isPart(url.searchParams) && isCrawler(req.headers.get("user-agent"))) return noPart();
  // what everyone gets the same is kept at the edge for its five minutes (src/edge.ts); a test
  // (no context) keeps nothing from one request to the next
  const key = ctx && req.method === "GET" ? edgeKey(url, path, pickLang(url.searchParams, req.headers.get("accept-language")), env.VERSION?.id) : null;
  // (kept with its headers: a page's policy is of the scripts in it)
  return key ? edged(caches.default, key, (p) => ctx!.waitUntil(p), async () => safe(await get(req, env, url, path, true))) : get(req, env, url, path, !!ctx);
}

export default {
  // (ctx is optional for the tests, which call fetch without one: the steps are then called directly)
  async fetch(req, env, ctx?: ExecutionContext) {
    // the guard at the door (site/worker/guard.ts): how often one network may ask, for anything at all
    // and for the whole list (its calendar files too, which a phone asks for a few times a day)
    const net = doorOf(req);
    const path = new URL(req.url).pathname;
    if (!(await mayPass(env.ASKS, net)) || (path.startsWith("/go/api/") && !(await mayPass(env.LISTS, net)))) return tooFast();
    return safe(await answer(req, env, ctx));
  },


  // Every five minutes from 13:00 to 14:55 UTC: the ones at 06:xx and 07:xx in Vancouver run (all of
  // them while B.C. keeps UTC-7; src/run.ts, morningTurn). Each goes on with the morning's run where the
  // last stopped; from 14:40 UTC on it publishes whatever it has. (ALLOW_TEST: any hour, and never the
  // last, so a local run goes on until done.)
  // At :05 every hour: the weather of the days shown (src/weather.ts), where the list's places are
  // (src/geo.ts), then the Chinese the published page still lacks (src/ai.ts), then the page again.
  async scheduled(controller, env, ctx) {
    if (controller.cron === AI_CRON) {
      await refreshWeather(env, controller.scheduledTime);
      // (the columns it writes may be newer than the last run: a deploy at night)
      await ensureSchema(env.DB);
      const runId = (await published(env))?.runId ?? null;
      // organizers to follow that are new, and their events (src/arrival.ts); where the list's places
      // are, for the map, a few an hour (src/geo.ts); then the Chinese, with the rest of the hour's 32
      // calls (rounds of 3), and the page again if any of them found something
      const followed = await useFollows(ctx.exports.Steps, env.DB, runId);
      const placed = await placeVenues(ctx.exports.Steps, env.DB, runId, controller.scheduledTime);
      const also = [followed.inWindow ? `${followed.inWindow} events of ${followed.organizers} new Eventbrite organizers` : "", placed.found ? `places for ${placed.found} venues` : ""].filter(Boolean).join("; ");
      await catchUp(ctx.exports.Steps, env.DB, runId, controller.scheduledTime, { rounds: 8 - Math.ceil(followed.calls / 3), also: also || undefined });
      return;
    }
    const local = vanParts(controller.scheduledTime);
    const test = env.ALLOW_TEST === "1";
    const turn = morningTurn(controller.scheduledTime);
    if (!turn.runs && !test) return;
    await runDay(ctx.exports.Steps, env.DB, local.date, { final: turn.last && !test });
  },
} satisfies ExportedHandler<Env>;
