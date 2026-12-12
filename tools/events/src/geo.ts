// Where each place is, for the map (src/page.ts). A source that gives coordinates keeps them (the
// venue's lat/lon, src/store.ts). Every other place the list uses is asked once, a few each hour
// (the :05 cron, src/worker.ts), and the answer kept on the venue (D1 venues: lat, lon, geo_by,
// geo_at):
//   - a street address: the BC Address Geocoder (the province's own, free and open data under the
//     Open Government Licence - British Columbia), "149 W Hastings St, Vancouver, BC";
//   - otherwise the place's name: OpenStreetMap's Nominatim (© OpenStreetMap contributors, ODbL),
//     at most one request a second, as its usage policy asks, with our user agent.
// An answer counts only when it's a building or a block (not a street or a town), inside Greater
// Vancouver and the Fraser Valley, and in the venue's own area when that is known for sure. A place
// neither finds is asked again after 30 days. A few places they don't find by the name the sources
// give are written down here (KNOWN_PLACES), from what the two answered for the place's own name or
// street.
import { resolveArea } from "./area";
import { USER_AGENT } from "./sources";
import { windowOf } from "./time";
import type { Area } from "./types";

/** A venue as the database has it, to be found. */
export interface VenueRow {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  area: Area | null;
  area_check: number | null;
}

export interface Located {
  lat: number;
  lon: number;
  by: "bc" | "osm" | "known";
}

/** Greater Vancouver and the Fraser Valley (the areas reach Chilliwack): a point beyond is a wrong answer. */
export const REGION = { south: 48.95, north: 49.5, west: -123.5, east: -121.7 };
export const inRegion = (lat: number, lon: number) => lat >= REGION.south && lat <= REGION.north && lon >= REGION.west && lon <= REGION.east;

/** Asked again after this long, when neither found it. */
export const RETRY_DAYS = 30;

const MUNICIPALITIES =
  /^(vancouver|north vancouver|west vancouver|burnaby|richmond|surrey|white rock|delta|ladner|tsawwassen|langley|langley city|township of langley|fort langley|coquitlam|port coquitlam|port moody|new westminster|maple ridge|pitt meadows|abbotsford|mission|chilliwack|bowen island|lions bay|anmore|belcarra|university endowment lands|ubc)$/i;

/**
 * The town named with a street or a name that names none: the venue's own, else its area's main
 * one. An area of several towns (the North Shore, the Tri-Cities) may name the wrong one, which
 * finds nothing: each is asked again without a town.
 */
const AREA_CITY: Record<Area, string> = {
  vancouver: "Vancouver",
  richmond: "Richmond",
  burnaby: "Burnaby",
  surrey: "Surrey",
  "north-shore": "North Vancouver",
  "tri-cities": "Coquitlam",
  langley: "Langley",
};
/** A street inside other words ("… Contemporary Arts 149 W. Hastings St."): a number, a name and a street's kind. */
const STREET_IN =
  /\b\d{1,6}[A-Za-z]?\s+(?:(?:[NSEW]|West|East|North|South)\.?\s+)?(?:[A-Za-z0-9][A-Za-z0-9'.-]*\s+){0,3}(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Way|Blvd|Boulevard|Hwy|Highway|Pl|Place|Cres|Crescent|Ct|Court|Gate|Mews|Lane|Ln|Pkwy|Parkway|Sq|Square|Terrace|Trail|Mall|Row|Esplanade|Broadway|Kingsway)\b\.?/;

/** "149 W. Hastings St." or "100-7700 Minoru Gate": a number, then a street. */
const STREET = /^\d+[A-Za-z]?(?:\s*[-–]\s*\d+[A-Za-z]?)?\s+[A-Za-z0-9]/;
const NOT_A_PLACE = /^(online|virtual|zoom|tba|tbd|to be announced|various( locations)?|multiple locations|see (description|details)|-+)$/i;

/** An address in parts: what's between commas, bars and dashes. */
const partsOf = (address: string) =>
  address
    .split(/\s*[|,;]\s*|\s+[–—]\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

/**
 * The street part of an address and the city after it, if one is named: "149 W. Hastings St." and
 * "Vancouver" out of "The Cabinet | Room 4390 – SFU School for the Contemporary Arts, 149 W. Hastings
 * St., Vancouver". Null when no part is a street (a campus, "behind the skating pond").
 */
export function streetOf(address: string | null): { street: string; city: string | null } | null {
  if (!address) return null;
  const parts = partsOf(address);
  let i = parts.findIndex((p) => STREET.test(p));
  let street = i >= 0 ? parts[i] : null;
  if (i < 0) {
    i = parts.findIndex((p) => STREET_IN.test(p));
    street = i >= 0 ? parts[i].match(STREET_IN)![0] : null;
  }
  if (!street) return null;
  const city = parts.slice(i + 1).find((p) => MUNICIPALITIES.test(p)) ?? null;
  return { street: street.replace(/\s+/g, " "), city };
}

/** What the BC geocoder is asked, best first: the street with its city, then the street alone. */
/** The town to name: the address's, the venue's own, else its area's (when that's one town and known for sure). */
function townOf(v: VenueRow): string | null {
  const s = streetOf(v.address);
  return s?.city ?? (v.city && MUNICIPALITIES.test(v.city.trim()) ? v.city.trim() : null) ?? (v.area && !v.area_check ? AREA_CITY[v.area] : null);
}

export function bcQueries(v: VenueRow): string[] {
  const s = streetOf(v.address);
  if (!s) return [];
  const town = townOf(v);
  return [...new Set([town ? `${s.street}, ${town}, BC` : null, `${s.street}, BC`].filter((q): q is string => !!q))];
}

/** A room in a building ("Room 1700", "Studio T"): not a place to look for by itself. */
const ROOM = /^(room|rm|suite|unit|floor|level|studio|hall [a-z0-9]{1,3}|[a-z]{2,4} \d{3,4})\b/i;
const isPlaceName = (name: string) =>
  /\p{L}{2}/u.test(name) && !NOT_A_PLACE.test(name) && !MUNICIPALITIES.test(name) && !ROOM.test(name) && !/^(north shore|tri-cities|fraser valley|metro vancouver|greater vancouver|lower mainland)$/i.test(name);

/**
 * What Nominatim is asked, best first: the place's name with its town, the name alone (the town
 * may be the wrong one: West Vancouver put in the North Shore), then the address when it is a
 * place's name ("SFU Harbour Centre") rather than a street. Nothing for a name that is only a town
 * or says no place.
 */
export function osmQueries(v: VenueRow): string[] {
  const name = v.name.replace(/\s+/g, " ").trim();
  const town = townOf(v);
  const withTown = (n: string) => (town && !n.toLowerCase().includes(town.toLowerCase()) ? `${n}, ${town}, BC` : `${n}, BC`);
  // the address's own words for a place: without rooms, towns, the province, the country or a postal code
  const also = partsOf((v.address ?? "").replace(/\s+/g, " "))
    .filter((p) => !ROOM.test(p) && !MUNICIPALITIES.test(p) && !/^(BC|B\.C\.|British Columbia|Canada|[A-Z]\d[A-Z] ?\d[A-Z]\d|BC [A-Z]\d[A-Z] ?\d[A-Z]\d)$/i.test(p))
    .join(", ");
  const qs: string[] = [];
  if (isPlaceName(name)) qs.push(withTown(name), `${name}, BC`);
  if (also && also.toLowerCase() !== name.toLowerCase() && !streetOf(also) && isPlaceName(also) && !/^\d/.test(also)) qs.push(withTown(also));
  return [...new Set(qs)].slice(0, 3);
}

/** The BC geocoder's answer, when it is the building or its block, sure enough (score 80 or more). */
export function readBc(body: unknown): { lat: number; lon: number } | null {
  const f = (body as { features?: { geometry?: { coordinates?: unknown }; properties?: { score?: unknown; matchPrecision?: unknown } }[] } | null)?.features?.[0];
  const c = f?.geometry?.coordinates;
  const p = f?.properties;
  if (!Array.isArray(c) || typeof c[0] !== "number" || typeof c[1] !== "number" || !p) return null;
  if (p.matchPrecision !== "CIVIC_NUMBER" && p.matchPrecision !== "BLOCK") return null;
  if (typeof p.score !== "number" || p.score < 80) return null;
  return { lat: c[1], lon: c[0] };
}

/**
 * Nominatim's first answer, unless it's a town or bigger (place_rank under 20: a city's middle isn't
 * a place) or a road (its middle isn't either).
 */
export function readOsm(body: unknown): { lat: number; lon: number } | null {
  const r = Array.isArray(body) ? (body[0] as { lat?: unknown; lon?: unknown; place_rank?: unknown; addresstype?: unknown } | undefined) : undefined;
  if (!r) return null;
  const lat = Number(r.lat);
  const lon = Number(r.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || typeof r.place_rank !== "number" || r.place_rank < 20 || r.addresstype === "road") return null;
  return { lat, lon };
}

/**
 * Inside the region, and in the venue's own area when that's known for sure (a numbered street is in
 * several towns; a "Room 1700" is everywhere). Beyond every area's boundary is only the Langley
 * area's: it reaches into the Fraser Valley.
 */
export function fits(v: VenueRow, lat: number, lon: number): boolean {
  if (!inRegion(lat, lon)) return false;
  if (!v.area || v.area_check) return true;
  // (a point in no boundary comes back as Vancouver "to check": that's no area)
  const r = resolveArea({ name: null, lat, lon });
  const there = r.check ? null : r.area;
  return there === v.area || (there === null && v.area === "langley");
}

const BC_URL = "https://geocoder.api.gov.bc.ca/addresses.json";
const OSM_URL = "https://nominatim.openstreetmap.org/search";
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface Asker {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  /** Before each Nominatim request: at most one a second. */
  wait: (ms: number) => Promise<void>;
}
const LIVE: Asker = { fetch: (url, init) => fetch(url, init), wait: sleep };

async function ask(asker: Asker, url: string): Promise<unknown> {
  const res = await asker.fetch(url, { headers: { "user-agent": USER_AGENT, accept: "application/json" }, signal: AbortSignal.timeout(8000) }).catch(() => null);
  return res?.ok ? res.json().catch(() => null) : null;
}

/**
 * Places the geocoders don't find by the name the sources give (12 December 2026: OpenStreetMap
 * calls Library Square's pub "Library Square Public House", hasn't Numbers Cabaret or the Pipe Shop
 * by name, nor SFU's West Gym; Tourism Langley's page gave an event's title as its place). Each
 * point is the place's own at OpenStreetMap, else its street address at the BC geocoder; where both
 * had it, the two were within 150 m. `name` is matched against the venue's name, `in` (when there)
 * against its address and town.
 */
export const KNOWN_PLACES: { name: RegExp; in?: RegExp; lat: number; lon: number }[] = [
  { name: /\blibrary square pub\b/i, lat: 49.2801584, lon: -123.1149368 }, // 300 W Georgia St, Vancouver
  { name: /\bnumbers cabaret\b/i, lat: 49.2795679, lon: -123.1305721 }, // 1042 Davie St, Vancouver
  { name: /\bpipe shop\b/i, lat: 49.3102115, lon: -123.0795672 }, // 115 Victory Ship Way, North Vancouver
  { name: /\bshipyards\b/i, lat: 49.3098314, lon: -123.0795486 }, // The Shipyards, North Vancouver
  { name: /\bferry building gallery\b/i, lat: 49.3269623, lon: -123.1548653 }, // 1414 Argyle Ave, West Vancouver
  { name: /\bnew west(minster)? city hall\b/i, lat: 49.2067622, lon: -122.9109681 }, // 511 Royal Ave, New Westminster
  { name: /\bmetrotown\b/i, lat: 49.2264338, lon: -123.0011791 }, // Metropolis at Metrotown, 4700 Kingsway, Burnaby
  { name: /\bgreater vancouver zoo\b/i, lat: 49.0908049, lon: -122.4870124 }, // 5048 264 St, Township of Langley
  { name: /^west gym$/i, in: /\bburnaby\b/i, lat: 49.2794351, lon: -122.9222935 }, // SFU's Lorne Davies Complex
];

/** A venue's point from KNOWN_PLACES, when one matches it and fits its area. */
export function knownPlace(v: VenueRow): { lat: number; lon: number } | null {
  const name = v.name.replace(/\s+/g, " ").trim();
  const where = `${v.address ?? ""} ${v.city ?? ""}`;
  const p = KNOWN_PLACES.find((k) => k.name.test(name) && (!k.in || k.in.test(where)));
  return p && fits(v, p.lat, p.lon) ? { lat: p.lat, lon: p.lon } : null;
}

/**
 * Where a venue is: written down here, else its street at the BC geocoder, else its name at
 * Nominatim; null when no answer fits.
 */
export async function locateVenue(v: VenueRow, asker: Asker = LIVE): Promise<Located | null> {
  const known = knownPlace(v);
  if (known) return { ...known, by: "known" };
  for (const q of bcQueries(v)) {
    const at = readBc(await ask(asker, `${BC_URL}?${new URLSearchParams({ addressString: q, maxResults: "1", outputSRS: "4326" })}`));
    if (at && fits(v, at.lat, at.lon)) return { ...at, by: "bc" };
  }
  for (const q of osmQueries(v)) {
    await asker.wait(1100);
    const params = new URLSearchParams({ q, format: "jsonv2", limit: "1", countrycodes: "ca", viewbox: `${REGION.west},${REGION.north},${REGION.east},${REGION.south}`, bounded: "1" });
    const at = readOsm(await ask(asker, `${OSM_URL}?${params}`));
    if (at && fits(v, at.lat, at.lon)) return { ...at, by: "osm" };
  }
  return null;
}

/**
 * The venues the list uses (live events not over by `fromMs`, starting before `toMs`) with no
 * coordinates, not asked in the last 30 days: the most used first.
 */
export async function venuesToLocate(db: D1Database, fromMs: number, toMs: number, now: number, limit: number): Promise<VenueRow[]> {
  const cutoff = new Date(now - RETRY_DAYS * 86_400_000).toISOString();
  const { results } = await db
    .prepare(
      `SELECT v.id, v.name, v.address, v.city, v.area, v.area_check
         FROM venues v JOIN events e ON e.venue_id = v.id
        WHERE v.lat IS NULL AND (v.geo_at IS NULL OR v.geo_at < ?3)
          AND e.end_utc >= ?1 AND e.start_utc < ?2 AND e.visibility = 'live' AND e.duplicate_of IS NULL AND e.status != 'cancelled'
        GROUP BY v.id
        ORDER BY count(*) DESC, v.id
        LIMIT ?4`,
    )
    .bind(fromMs, toMs, cutoff, limit)
    .all<VenueRow>();
  return results;
}

/** One step: these venues looked up, and what was found (or that nothing was) kept, in one statement. */
export async function locateStep(db: D1Database, venues: VenueRow[], now = Date.now(), asker: Asker = LIVE): Promise<{ asked: number; found: number }> {
  const rows: { id: string; lat: number | null; lon: number | null; by: string }[] = [];
  for (const v of venues) {
    const at = await locateVenue(v, asker);
    rows.push({ id: v.id, lat: at?.lat ?? null, lon: at?.lon ?? null, by: at?.by ?? "none" });
  }
  if (rows.length)
    await db
      .prepare(
        `UPDATE venues SET lat = coalesce(venues.lat, json_extract(j.value, '$.lat')), lon = coalesce(venues.lon, json_extract(j.value, '$.lon')),
                geo_by = json_extract(j.value, '$.by'), geo_at = ?2
           FROM json_each(?1) j WHERE venues.id = json_extract(j.value, '$.id')`,
      )
      .bind(JSON.stringify(rows), new Date(now).toISOString())
      .run();
  return { asked: rows.length, found: rows.filter((r) => r.lat !== null).length };
}

/** What a step runs (src/worker.ts Steps): one batch of venues looked up. */
export interface PlaceSteps {
  locate(args: { venues: VenueRow[] }): Promise<{ asked: number; found: number }>;
}

/** Each hour: at most this many steps of this many venues (the rest of the hour's 32 calls are the Chinese's, src/ai.ts). */
export const LOCATE_STEPS = 2;
/** (A venue is at most 5 requests: two to the BC geocoder, three to Nominatim; a step may make 50.) */
export const PER_STEP = 8;

/**
 * The hour's lookups: the published list's places without coordinates, the most used first, a step
 * at a time, until none is left or the hour's share is used. How many were found (then the page is
 * published again, with them).
 */
export async function placeVenues(steps: PlaceSteps, db: D1Database, runId: string | null, now: number): Promise<{ asked: number; found: number; steps: number }> {
  let asked = 0;
  let found = 0;
  let n = 0;
  if (!runId) return { asked, found, steps: n };
  const w = windowOf(runId);
  const from = Math.max(now, w.fromMs);
  while (n < LOCATE_STEPS) {
    const venues = await venuesToLocate(db, from, w.toMs, now, PER_STEP);
    if (!venues.length) break;
    const r = await steps.locate({ venues });
    n++;
    asked += r.asked;
    found += r.found;
    if (venues.length < PER_STEP) break;
  }
  return { asked, found, steps: n };
}

/** For the status: of the places the list uses, how many are on the map, not found, or not asked yet. */
export async function placesCount(db: D1Database, fromMs: number, toMs: number): Promise<{ used: number; located: number; notFound: number }> {
  const r = await db
    .prepare(
      `SELECT count(*) AS used, sum(lat IS NOT NULL) AS located, sum(lat IS NULL AND geo_by = 'none') AS notFound
         FROM venues WHERE id IN (SELECT venue_id FROM events WHERE end_utc >= ?1 AND start_utc < ?2 AND visibility = 'live' AND duplicate_of IS NULL AND status != 'cancelled')`,
    )
    .bind(fromMs, toMs)
    .first<{ used: number; located: number | null; notFound: number | null }>();
  return { used: r?.used ?? 0, located: r?.located ?? 0, notFound: r?.notFound ?? 0 };
}
