/**
 * GET /api/sky?c=vancouver,chengdu: the weather of the world clock's cities, and of 到此一游's, for the
 * next nine days (src/shared/sky.ts), from MET Norway. Its rules (api.met.no/doc/TermsOfService), which this keeps:
 * the asker says who it is; the same place isn't asked for again before the answer runs out
 * (Expires), and then only "has it changed?" (If-Modified-Since); four decimals at most; phones
 * don't ask it themselves. Where the answers are used, "MET Norway" is named (CC BY 4.0).
 *
 * Each city is kept by itself at the edge, for a day: while MET can't be reached, the last forecast
 * still holds. Nothing about who asked is kept, or sent on.
 */
import { CITY_BY_ID } from "../src/shared/cities";
import { slim, type Skies, type Sky } from "../src/shared/sky";

/** as many as the clock shows */
const MOST = 12;
/** the cities only 到此一游 goes to: its server asks here for all of its own (games/been-there/src/room/weather.ts) */
const ELSEWHERE: Record<string, readonly [lat: number, lon: number]> = { capetown: [-33.92, 18.42], buenosaires: [-34.6, -58.38], rio: [-22.91, -43.17], mumbai: [19.08, 72.88], lasvegas: [36.17, -115.14], venice: [45.44, 12.32] };
const has = (o: object, id: string) => Object.prototype.hasOwnProperty.call(o, id);
/** where a city is; null for one nobody knows, and for a whole country */
const placeOf = (id: string) => (has(ELSEWHERE, id) ? ELSEWHERE[id] : has(CITY_BY_ID, id) && !CITY_BY_ID[id].whole ? CITY_BY_ID[id].at : null);
/** after an answer that wasn't one, this long before that city is asked for again */
const REST = 10 * 60_000;
/** an answer with no end to it is good for this long */
const USUAL = 30 * 60_000;
/** a forecast older than this isn't shown */
const OLD = 24 * 3_600_000;

type Kept = { sky: Sky | null; /** ask again from here */ until: number; /** when MET last changed it, in its own words */ modified: string; /** when it was last known to hold */ at: number };
/** what the tests put in place of the edge and the network */
export type Ways = { cache: Pick<Cache, "match" | "put">; ask: (url: string, headers: Record<string, string>) => Promise<Response>; now: number; later: (p: Promise<unknown>) => void };

const placeKey = (id: string) => `https://rooms.changle.ca/__sky/v1/${id}`;

async function one(id: string, { cache, ask, now, later }: Ways): Promise<Sky | null> {
  const key = placeKey(id);
  const had = (await (await cache.match(key))?.json().catch(() => null)) as Kept | null | undefined;
  const fresh = (k: Kept) => (k.sky && now - k.at < OLD ? k.sky : null);
  if (had && now < had.until) return fresh(had);
  const keep = (k: Kept) => {
    later(cache.put(key, new Response(JSON.stringify(k), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=86400" } })));
    return fresh(k);
  };
  const [lat, lon] = placeOf(id)!;
  try {
    const res = await ask(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`, had?.modified ? { "If-Modified-Since": had.modified } : {});
    const ends = Date.parse(res.headers.get("Expires") ?? "");
    const until = Number.isFinite(ends) && ends > now ? Math.min(ends, now + 6 * USUAL) : now + USUAL;
    if (res.status === 304 && had) return keep({ ...had, until, at: now });
    const sky = res.ok ? slim(await res.json()) : null;
    if (sky) return keep({ sky, until, modified: res.headers.get("Last-Modified") ?? "", at: now });
  } catch {
    /* it can't be reached, or made no sense: what there was goes on */
  }
  return keep({ sky: had?.sky ?? null, modified: had?.modified ?? "", at: had?.at ?? 0, until: now + REST });
}

/** The cities asked for that have weather, each once. */
export const cityList = (c: string | null) => [...new Set((c ?? "").split(","))].filter((id) => placeOf(id)).slice(0, MOST);

export async function skies(c: string | null, ways: Ways): Promise<Skies> {
  const ids = cityList(c);
  const got = await Promise.all(ids.map((id) => one(id, ways)));
  return { at: ways.now, cities: Object.fromEntries(ids.flatMap((id, i) => (got[i] ? [[id, got[i]!]] : []))) };
}

/** The answer to a phone: its own browser keeps it for ten minutes, or one when a city was missing. */
export async function skyRoute(url: URL, ctx: Pick<ExecutionContext, "waitUntil">): Promise<{ res: Response; cache: string }> {
  const asked = url.searchParams.get("c");
  const data = await skies(asked, {
    cache: (caches as unknown as { default: Cache }).default,
    // (MET wants to know who's asking, and where to find them)
    ask: (u, headers) => fetch(u, { headers: { ...headers, Accept: "application/json", "User-Agent": "changle/1.0 (+https://changle.ca)" }, signal: AbortSignal.timeout(6000) }),
    now: Date.now(),
    later: (p) => ctx.waitUntil(p),
  });
  return { res: Response.json(data), cache: `public, max-age=${Object.keys(data.cities).length === cityList(asked).length ? 600 : 60}` };
}
