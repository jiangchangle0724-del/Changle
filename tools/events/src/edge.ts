// What everyone gets the same, kept where Cloudflare answers from (the Cache API, each data centre
// its own) for as long as the answer says a browser may keep it: five minutes for a page or the list.
// The next reader of the same page there gets it without the list being read and the page being
// drawn again. That matters on the free plan, where a request has 10 ms of the processor and drawing
// a search or the weekend takes most of it (10 December 2026): a link passed round a WeChat group is
// opened by fifty people in a few minutes.
//
// A page is drawn in the reader's language, so its key has the language picked, not the browser's
// Accept-Language (a hundred spellings of two answers), and only the parts of the address the pages
// read: what a share adds (?from=timeline, ?utm_source=…) finds the same page. After a publish a
// kept page may be five minutes behind, as a browser's own copy already was.
import { CALENDAR_PATH, EVENT_PATH, PLAN_PATH } from "./share";
import type { Lang } from "./labels";

/** What the pages read from the address (src/view/days.ts readView, src/hub.ts pickLang). */
const PAGE_PARAMS = ["area", "cat", "day", "price", "q", "view"] as const;
const PICTURE_PATH = /^\/go\/(?:img\/[0-9a-z]{1,7}|pic\/[0-9a-z]{2,14})$/;

/**
 * The key a GET for `path` is kept under, or null for what isn't kept: the owner's pages, the
 * status, the preview, what's already a file.
 */
export function edgeKey(url: URL, path: string, lang: Lang, version = ""): string | null {
  const page = path === "/go" || path === "/go/weekly" || path === "/go/submit" || EVENT_PATH.test(path) || PLAN_PATH.test(path);
  if (page) {
    const q = new URLSearchParams();
    if (path === "/go") for (const k of PAGE_PARAMS) for (const v of url.searchParams.getAll(k).slice(0, 1)) q.set(k, v);
    q.set("lang", lang);
    // a page names its own deploy's script: the next deploy's readers don't get the last one's page
    if (version) q.set("v", version);
    return `${url.origin}${path}?${q}`;
  }
  // the list and the calendar files: by everything asked, in one order
  if (path === "/go/api/deck") return `${url.origin}${path}?lang=${lang}${version ? `&v=${version}` : ""}`;
  if (path === "/go/api/events" || path === "/go/api/events.ics" || CALENDAR_PATH.test(path) || PICTURE_PATH.test(path)) {
    const q = new URLSearchParams([...url.searchParams].sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0)));
    return `${url.origin}${path}${[...q].length ? `?${q}` : ""}`;
  }
  return null;
}

/** How long an answer says a browser may keep it, in seconds; 0 for one that isn't to be kept. */
function lifeOf(cacheControl: string | null): number {
  const cc = cacheControl ?? "";
  return /\b(no-store|private)\b/.test(cc) ? 0 : Number(/\bmax-age=(\d+)/.exec(cc)?.[1] ?? 0);
}

/** On the copy kept: what the answer itself said of keeping it (the cache rewrites `cache-control`). */
const SAID = "x-go-said";

/**
 * The answer kept under `key` if there's one still within its time; else what `make` answers, kept
 * for the next asker once this one is answered.
 *
 * The copy kept has no `vary` (its key says the language; put back on the way out) and carries what
 * the answer said of keeping it: Cloudflare gives a kept answer back with the zone's own browser
 * time in `cache-control` (four hours on changle.ca; the first minutes of 10 December 2026 a kept
 * page told browsers to keep it that long). So the answer given says how long is left of its own
 * five minutes, counted from when it was made (`age`), and one past them is made again.
 */
export async function edged(cache: Cache, key: string, later: (p: Promise<unknown>) => void, make: () => Promise<Response>): Promise<Response> {
  const k = new Request(key);
  const hit = await cache.match(k).catch(() => undefined);
  const life = lifeOf(hit?.headers.get(SAID) ?? null);
  const age = Number(hit?.headers.get("age") ?? 0) || 0;
  if (hit && life > age) {
    const res = new Response(hit.body, hit);
    res.headers.set("cache-control", `public, max-age=${Math.round(life - age)}`);
    res.headers.delete("age");
    res.headers.delete(SAID);
    if (/^text\/html/.test(res.headers.get("content-type") ?? "")) res.headers.set("vary", "Accept-Language");
    res.headers.set("x-go-kept", "1");
    return res;
  }
  const res = await make();
  if (res.status === 200 && lifeOf(res.headers.get("cache-control")) > 0) {
    const copy = new Response(res.clone().body, res);
    copy.headers.delete("vary");
    copy.headers.set(SAID, res.headers.get("cache-control")!);
    later(cache.put(k, copy).catch(() => undefined));
  }
  return res;
}
