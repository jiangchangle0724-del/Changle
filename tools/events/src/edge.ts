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

/** What the pages read from the address (src/page.ts readView, pickLang). */
const PAGE_PARAMS = ["area", "cat", "day", "price", "q", "view"] as const;
const PICTURE_PATH = /^\/go\/img\/[0-9a-z]{1,7}$/;

/**
 * The key a GET for `path` is kept under, or null for what isn't kept: the owner's pages, the
 * status, the preview, what's already a file.
 */
export function edgeKey(url: URL, path: string, lang: Lang): string | null {
  const page = path === "/go" || path === "/go/weekly" || path === "/go/submit" || EVENT_PATH.test(path) || PLAN_PATH.test(path);
  if (page) {
    const q = new URLSearchParams();
    if (path === "/go") for (const k of PAGE_PARAMS) for (const v of url.searchParams.getAll(k).slice(0, 1)) q.set(k, v);
    q.set("lang", lang);
    return `${url.origin}${path}?${q}`;
  }
  // the list and the calendar files: by everything asked, in one order
  if (path === "/go/api/events" || path === "/go/api/events.ics" || CALENDAR_PATH.test(path) || PICTURE_PATH.test(path)) {
    const q = new URLSearchParams([...url.searchParams].sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0)));
    return `${url.origin}${path}${[...q].length ? `?${q}` : ""}`;
  }
  return null;
}

/** Whether an answer may be kept: a 200 that says browsers may keep it a while. */
const keepable = (res: Response) => res.status === 200 && /\bmax-age=[1-9]/.test(res.headers.get("cache-control") ?? "") && !/\b(no-store|private)\b/.test(res.headers.get("cache-control") ?? "");

/**
 * The answer kept under `key` if there's one (its `vary` put back: the copy kept has none, the key
 * says the language); else what `make` answers, kept for the next asker once this one is answered.
 */
export async function edged(cache: Cache, key: string, later: (p: Promise<unknown>) => void, make: () => Promise<Response>): Promise<Response> {
  const k = new Request(key);
  const hit = await cache.match(k).catch(() => undefined);
  if (hit) {
    const res = new Response(hit.body, hit);
    if (/^text\/html/.test(res.headers.get("content-type") ?? "")) res.headers.set("vary", "Accept-Language");
    res.headers.set("x-go-kept", "1");
    return res;
  }
  const res = await make();
  if (keepable(res)) {
    const copy = new Response(res.clone().body, res);
    copy.headers.delete("vary");
    later(cache.put(k, copy).catch(() => undefined));
  }
  return res;
}
