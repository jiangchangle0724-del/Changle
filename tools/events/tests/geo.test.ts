// Where each place is, for the map (src/geo.ts): the BC Address Geocoder for a street, OpenStreetMap's
// Nominatim for a name, read from their answers of 3 December 2026; kept on the venue and published
// with each event. No network: the answers are the saved ones.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import bcBlock from "./fixtures/geo/bc-block-minoru-gate-2026-12-03.json";
import bcCivic from "./fixtures/geo/bc-civic-690-burrard-2026-12-03.json";
import bcLocality from "./fixtures/geo/bc-locality-ross-drive-2026-12-03.json";
import bcStreet from "./fixtures/geo/bc-street-grouse-2026-12-03.json";
import bcUnit from "./fixtures/geo/bc-unit-harris-road-2026-12-25.json";
import osmCity from "./fixtures/geo/osm-city-vancouver-2026-12-03.json";
import osmNone from "./fixtures/geo/osm-none-2026-12-03.json";
import osmTheatre from "./fixtures/geo/osm-theatre-centennial-2026-12-03.json";
import { catchUp, type Translator } from "../src/ai";
import {
  bcQueries,
  fits,
  inRegion,
  KNOWN_PLACES,
  knownPlace,
  locateStep,
  locateVenue,
  LOCATE_STEPS,
  osmQueries,
  PER_STEP,
  placesCount,
  placeVenues,
  readBc,
  readOsm,
  streetOf,
  venuesToLocate,
  type Asker,
  type VenueRow,
} from "../src/geo";
import { LIVE_KEY, publish } from "../src/publish";
import { ensureSchema } from "../src/schema";
import { storeEvents } from "../src/store";
import { windowOf } from "../src/time";
import type { NormalizedEvent, Published } from "../src/types";

const venue = (v: Partial<VenueRow>): VenueRow => ({ id: "v-1", name: "Christ Church Cathedral", address: null, city: null, area: "vancouver", area_check: 0, ...v });

describe("what each geocoder is asked", () => {
  it("the street part of an address, and the town after it if one is named", () => {
    expect(streetOf("690 Burrard St")).toEqual({ street: "690 Burrard St", city: null });
    expect(streetOf("The Cabinet | Room 4390 – SFU School for the Contemporary Arts, 149 W. Hastings St., Vancouver")).toEqual({ street: "149 W. Hastings St.", city: "Vancouver" });
    expect(streetOf("3461 Ross Drive, Vancouver, British Columbia, V6T1W5, Canada")).toEqual({ street: "3461 Ross Drive", city: "Vancouver" });
    expect(streetOf("100-7700 Minoru Gate")).toEqual({ street: "100-7700 Minoru Gate", city: null });
    expect(streetOf("1395 McKenzie Road, Building E University of the Fraser Valley")).toEqual({ street: "1395 McKenzie Road", city: null });
    // a street inside other words
    expect(streetOf("Studio T – SFU School for the Contemporary - Arts 149 W. Hastings St., Vancouver")).toEqual({ street: "149 W. Hastings St.", city: "Vancouver" });
    for (const none of ["SFU Burnaby Campus", "behind the skating pond", "-", "", null]) expect(streetOf(none)).toBeNull();
  });

  it("the BC geocoder: the street with its town (the address's, the venue's, else its area's), then the street alone", () => {
    expect(bcQueries(venue({ address: "690 Burrard St" }))).toEqual(["690 Burrard St, Vancouver, BC", "690 Burrard St, BC"]);
    expect(bcQueries(venue({ address: "7888 200 Street", area: "langley" }))).toEqual(["7888 200 Street, Langley, BC", "7888 200 Street, BC"]);
    expect(bcQueries(venue({ address: "1205 Pinetree Way", city: "Coquitlam", area: "tri-cities" }))).toEqual(["1205 Pinetree Way, Coquitlam, BC", "1205 Pinetree Way, BC"]);
    // an area put down as Vancouver for want of better ("待确认") names no town
    expect(bcQueries(venue({ address: "1657 140 St", area_check: 1 }))).toEqual(["1657 140 St, BC"]);
    // an area of several towns names its main one, then none (New Westminster is in the Tri-Cities)
    expect(bcQueries(venue({ address: "777 Columbia St", area: "tri-cities" }))).toEqual(["777 Columbia St, Coquitlam, BC", "777 Columbia St, BC"]);
    expect(bcQueries(venue({ address: "SFU Burnaby Campus" }))).toEqual([]);
  });

  it("Nominatim: the place's name with its town, then alone, then an address that's a place's name; nothing for a town", () => {
    expect(osmQueries(venue({ name: "Anvil Centre", city: "New Westminster", area: "tri-cities" }))).toEqual(["Anvil Centre, New Westminster, BC", "Anvil Centre, BC"]);
    expect(osmQueries(venue({ name: "Father David Bauer Arena", address: "Father David Bauer Arena, Vancouver, BC" }))).toEqual(["Father David Bauer Arena, Vancouver, BC", "Father David Bauer Arena, BC"]);
    // the North Shore is several towns: its main one, then none (the Ferry Building is in West Vancouver)
    expect(osmQueries(venue({ name: "The Ferry Building Gallery", area: "north-shore" }))).toEqual(["The Ferry Building Gallery, North Vancouver, BC", "The Ferry Building Gallery, BC"]);
    // a room isn't looked for, the building is
    expect(osmQueries(venue({ name: "Room TBC (with registration)", address: "SFU Harbour Centre" }))).toEqual(["SFU Harbour Centre, Vancouver, BC"]);
    expect(osmQueries(venue({ name: "Room 1700", address: "Room 1700, SFU Harbour Centre" }))).toEqual(["SFU Harbour Centre, Vancouver, BC"]);
    expect(osmQueries(venue({ name: "Wesbrook Village", address: "Vancouver, British Columbia, Canada" }))).toEqual(["Wesbrook Village, Vancouver, BC", "Wesbrook Village, BC"]);
    for (const name of ["Vancouver", "Richmond", "New Westminster", "Online", "TBA", "North Shore", "???", "SCC 9000", "Studio T"]) expect(osmQueries(venue({ name }))).toEqual([]);
  });
});

describe("what counts as an answer", () => {
  it("the BC geocoder's: the unit, the building or its block, sure enough; not a town or a street's partial name", () => {
    // "200 12099 Harris Road", Pitt Meadows' library: the unit itself (turned down until 25 December 2026)
    expect(readBc(bcUnit)).toEqual({ lat: 49.2217646, lon: -122.6901261 });
    expect(readBc(bcCivic)).toEqual({ lat: 49.2844923, lon: -123.1203305 });
    expect(readBc(bcBlock)).toEqual({ lat: 49.1636958, lon: -123.1420254 });
    // "3461 Ross Drive, …, British Columbia, V6T1W5, Canada" read as Canal Flats (score 52)
    expect(readBc(bcLocality)).toBeNull();
    // "Grouse Mountain" read as Grousewoods Drive
    expect(readBc(bcStreet)).toBeNull();
    expect(readBc({ features: [] })).toBeNull();
    expect(readBc(null)).toBeNull();
    expect(readBc({ features: [{ geometry: { coordinates: [-123.1, 49.2] }, properties: { score: 79, matchPrecision: "CIVIC_NUMBER" } }] })).toBeNull();
  });

  it("Nominatim's: a building, a park, a bay; not a town", () => {
    expect(readOsm(osmTheatre)).toEqual({ lat: 49.330597, lon: -123.0715986 });
    expect(readOsm(osmCity)).toBeNull();
    expect(readOsm(osmNone)).toBeNull();
    expect(readOsm({ error: "x" })).toBeNull();
    // a road's middle isn't a place
    expect(readOsm([{ lat: "49.27", lon: "-123.09", place_rank: 26, addresstype: "road" }])).toBeNull();
  });

  it("inside the region, and in the venue's own area when that's known for sure", () => {
    expect(inRegion(49.28, -123.12)).toBe(true);
    expect(inRegion(50.16, -115.8)).toBe(false);
    expect(fits(venue({}), 49.2844923, -123.1203305)).toBe(true);
    // a numbered street is in several towns: Richmond's venue found in Vancouver is a wrong answer
    expect(fits(venue({ area: "richmond" }), 49.2844923, -123.1203305)).toBe(false);
    expect(fits(venue({ area: "richmond", area_check: 1 }), 49.2844923, -123.1203305)).toBe(true);
    expect(fits(venue({ area: null }), 49.2844923, -123.1203305)).toBe(true);
    // Abbotsford is in no area's boundary, but in the region: only the Langley area reaches it
    expect(fits(venue({ area: "langley" }), 49.0326, -122.2862)).toBe(true);
    expect(fits(venue({ area: "vancouver" }), 49.1947, -122.3283)).toBe(false);
    expect(fits(venue({}), 50.1602778, -115.8088888)).toBe(false);
  });
});

/** Answers by what's asked: the BC geocoder's by query, Nominatim's by query; every request and wait noted. */
function asker(bc: Record<string, unknown>, osm: Record<string, unknown> = {}) {
  const asked: string[] = [];
  const waits: number[] = [];
  const a: Asker = {
    fetch: async (url) => {
      const u = new URL(url);
      asked.push(`${u.hostname} ${u.searchParams.get("addressString") ?? u.searchParams.get("q")}`);
      expect(u.hostname === "nominatim.openstreetmap.org" ? u.searchParams.get("bounded") : "1").toBe("1");
      const body = u.hostname === "geocoder.api.gov.bc.ca" ? bc[u.searchParams.get("addressString")!] : osm[u.searchParams.get("q")!];
      return body === undefined ? new Response("[]") : new Response(JSON.stringify(body));
    },
    wait: async (ms) => {
      waits.push(ms);
    },
  };
  return { a, asked, waits };
}

describe("finding a venue", () => {
  it("a street at the BC geocoder: the first answer that fits, and Nominatim isn't asked", async () => {
    const { a, asked, waits } = asker({ "690 Burrard St, Vancouver, BC": bcCivic });
    expect(await locateVenue(venue({ address: "690 Burrard St" }), a)).toEqual({ lat: 49.2844923, lon: -123.1203305, by: "bc" });
    expect(asked).toEqual(["geocoder.api.gov.bc.ca 690 Burrard St, Vancouver, BC"]);
    expect(waits).toEqual([]);
  });

  it("the BC geocoder unsure, or its answer in another area: the street alone, then the name at Nominatim, a second after", async () => {
    const { a, asked, waits } = asker({ "3461 Ross Drive, Vancouver, BC": bcLocality, "3461 Ross Drive, BC": bcLocality }, { "UBC Farm, Vancouver, BC": osmTheatre });
    // (the theatre's answer, for the farm's name: it's in North Vancouver, not the farm's Vancouver)
    expect(await locateVenue(venue({ name: "UBC Farm", address: "3461 Ross Drive, Vancouver, British Columbia, V6T1W5, Canada" }), a)).toBeNull();
    expect(asked).toEqual([
      "geocoder.api.gov.bc.ca 3461 Ross Drive, Vancouver, BC",
      "geocoder.api.gov.bc.ca 3461 Ross Drive, BC",
      "nominatim.openstreetmap.org UBC Farm, Vancouver, BC",
      "nominatim.openstreetmap.org UBC Farm, BC",
    ]);
    expect(waits).toEqual([1100, 1100]);
    const theatre = asker({}, { "Centennial Theatre, North Vancouver, BC": osmTheatre });
    expect(await locateVenue(venue({ name: "Centennial Theatre", area: "north-shore" }), theatre.a)).toEqual({ lat: 49.330597, lon: -123.0715986, by: "osm" });
  });

  it("a place written down here: its point, nobody asked; only in its own area, and the West Gym only in Burnaby", async () => {
    const { a, asked } = asker({});
    expect(await locateVenue(venue({ name: "Library Square Pub" }), a)).toEqual({ lat: 49.2801584, lon: -123.1149368, by: "known" });
    // Tourism Langley's page gave the event's title as its place
    expect(await locateVenue(venue({ name: "The Magic Returns to Greater Vancouver Zoo!", area: "langley" }), a)).toEqual({ lat: 49.0908049, lon: -122.4870124, by: "known" });
    // SFU Red Leafs' games
    expect(await locateVenue(venue({ name: "West Gym", address: "West Gym, Burnaby, BC", area: null }), a)).toEqual({ lat: 49.2794351, lon: -122.9222935, by: "known" });
    expect(asked).toEqual([]);
    // another school's West Gym, and a name written down but in another area for sure: asked as any other
    expect(knownPlace(venue({ name: "West Gym", address: "West Gym, Langley, BC", area: null }))).toBeNull();
    expect(knownPlace(venue({ name: "Numbers Cabaret", area: "richmond", area_check: 0 }))).toBeNull();
    expect(knownPlace(venue({ name: "Numbers Cabaret", area: "vancouver", area_check: 0 }))).toEqual({ lat: 49.2795679, lon: -123.1305721 });
    // every point written down is inside the region
    for (const k of KNOWN_PLACES) expect(inRegion(k.lat, k.lon), String(k.name)).toBe(true);
  });

  it("a name that's only a town: not asked at all", async () => {
    const { a, asked } = asker({});
    expect(await locateVenue(venue({ name: "Vancouver" }), a)).toBeNull();
    expect(asked).toEqual([]);
  });
});

describe("kept on the venue, published with each event", () => {
  const RUN = "2026-12-03";
  const W = windowOf(RUN);
  // 09:00 in Vancouver on the run's day
  const NOW = Date.parse("2026-12-03T16:00:00Z");
  const ev = (n: number, place: NormalizedEvent["place"], more: Partial<NormalizedEvent> = {}): NormalizedEvent => ({
    source: "vpl",
    sourceEventId: `e${n}`,
    url: `https://vpl.example/${n}`,
    title: `Event ${n}`,
    start: `2026-12-0${4 + (n % 5)}T10:00:00-07:00`,
    allDay: false,
    status: "scheduled",
    place,
    online: false,
    ...more,
  });
  beforeEach(async () => {
    await env.CACHE.delete(LIVE_KEY);
    await ensureSchema(env.DB);
    for (const t of ["events", "venues", "fetch_log", "runs"]) await env.DB.prepare(`DELETE FROM ${t}`).run();
  });
  const venueOf = (name: string) => env.DB.prepare("SELECT lat, lon, geo_by, geo_at FROM venues WHERE name = ?1").bind(name).first();

  it("the list's places without coordinates, the most used first; found or not, kept, and asked again only after 30 days", async () => {
    await storeEvents(env.DB, RUN, [
      ev(1, { name: "Christ Church Cathedral", address: "690 Burrard St", city: "Vancouver" }),
      ev(2, { name: "Christ Church Cathedral", address: "690 Burrard St", city: "Vancouver" }),
      ev(3, { name: "Nowhere Hall", address: "behind the skating pond", city: "Vancouver" }),
      // the source's own coordinates: never asked
      ev(4, { name: "Rogers Arena", address: "800 Griffiths Way", city: "Vancouver", lat: 49.2778, lon: -123.1089 }),
      // over before the list's window: never asked
      ev(5, { name: "Last Week Hall", address: "1 Main St", city: "Vancouver" }, { start: "2026-11-20T10:00:00-07:00" }),
    ]);
    const todo = await venuesToLocate(env.DB, NOW, W.toMs, NOW, 10);
    expect(todo.map((v) => v.name)).toEqual(["Christ Church Cathedral", "Nowhere Hall"]);
    const { a } = asker({ "690 Burrard St, Vancouver, BC": bcCivic }, {});
    expect(await locateStep(env.DB, todo, NOW, a)).toEqual({ asked: 2, found: 1 });
    expect(await venueOf("Christ Church Cathedral")).toEqual({ lat: 49.2844923, lon: -123.1203305, geo_by: "bc", geo_at: new Date(NOW).toISOString() });
    expect(await venueOf("Nowhere Hall")).toMatchObject({ lat: null, lon: null, geo_by: "none" });
    expect(await venueOf("Rogers Arena")).toEqual({ lat: 49.2778, lon: -123.1089, geo_by: null, geo_at: null });
    expect(await venuesToLocate(env.DB, NOW, W.toMs, NOW, 10)).toEqual([]);
    expect((await venuesToLocate(env.DB, NOW, W.toMs, NOW + 31 * 86_400_000, 10)).map((v) => v.name)).toEqual(["Nowhere Hall"]);
    expect(await placesCount(env.DB, NOW, W.toMs)).toEqual({ used: 3, located: 2, notFound: 1 });
    // the published events carry their place's coordinates; one without, none
    await publish(env, RUN);
    const pub = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    const at = Object.fromEntries(pub.events.map((e) => [e.venue, [e.lat, e.lon]]));
    expect(at["Christ Church Cathedral"]).toEqual([49.2844923, -123.1203305]);
    expect(at["Rogers Arena"]).toEqual([49.2778, -123.1089]);
    expect(at["Nowhere Hall"]).toEqual([undefined, undefined]);
    expect(pub.events.find((e) => e.venue === "Nowhere Hall")).not.toHaveProperty("lat");
  });

  it("a source's coordinates beyond the region aren't published", async () => {
    await storeEvents(env.DB, RUN, [ev(1, { name: "Far Away", address: "1 Main St", city: "Vancouver", lat: 0, lon: 0 })]);
    await publish(env, RUN);
    expect((await env.CACHE.get<Published>(LIVE_KEY, "json"))!.events[0]).not.toHaveProperty("lat");
  });

  it("each hour: a step of eight at a time, two at most; then the page again with what was found (with the Chinese, if any)", async () => {
    await storeEvents(env.DB, RUN, Array.from({ length: 25 }, (_, i) => ev(i + 1, { name: `Hall ${i + 1}`, address: `${100 + i} Main St`, city: "Vancouver" })));
    const calls: number[] = [];
    const steps = {
      locate: async ({ venues }: { venues: VenueRow[] }) => {
        calls.push(venues.length);
        await env.DB.prepare("UPDATE venues SET geo_by = 'none', geo_at = ?2 WHERE id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(venues.map((v) => v.id)), new Date(NOW).toISOString()).run();
        return { asked: venues.length, found: 3 };
      },
    };
    expect(await placeVenues(steps, env.DB, RUN, NOW)).toEqual({ asked: 2 * PER_STEP, found: 6, steps: LOCATE_STEPS });
    expect(calls).toEqual([PER_STEP, PER_STEP]);
    // the next hour: the 9 left, 8 then 1; then none
    expect(await placeVenues(steps, env.DB, RUN, NOW)).toEqual({ asked: 25 - 2 * PER_STEP, found: 6, steps: 2 });
    expect(await placeVenues(steps, env.DB, RUN, NOW)).toEqual({ asked: 0, found: 0, steps: 0 });
    expect(await placeVenues(steps, env.DB, null, NOW)).toEqual({ asked: 0, found: 0, steps: 0 });
    // nothing in Chinese to write, places found: the page is published again, saying why
    await env.DB.prepare("UPDATE events SET title_zh = 'x', summary_zh = 'y', summary_by = 'steve'").run();
    const notes: (string | undefined)[] = [];
    const t: Translator = { translate: async () => ({ asked: 0, wrote: 0, failed: 0, error: null, model: "" }), publish: async ({ note }) => notes.push(note) };
    expect((await catchUp(t, env.DB, RUN, NOW, { also: "places for 6 venues" })).published).toBe(true);
    expect(notes).toEqual(["places for 6 venues"]);
    expect((await catchUp(t, env.DB, RUN, NOW)).published).toBe(false);
  });
});
