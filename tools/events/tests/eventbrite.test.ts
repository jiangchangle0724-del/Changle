import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import pageRaw from "./fixtures/eventbrite/organization-events.json?raw";
import { useFollows } from "../src/arrival";
import { EVENTBRITE_ORGANIZERS, EVENTBRITE_SEEDS, followEvent, followedOrganizers, LEARN_AT_ONCE, learnOrganizers } from "../src/follows";

/** The seeds in the order they are asked about when all are put in at once (by id), LEARN_AT_ONCE at a time. */
const FIRST = EVENTBRITE_SEEDS.map((s) => s.event).sort();
import { isEbPage, parseEventbrite, type EbPage } from "../src/parsers/eventbrite";
import { fetchStep } from "../src/run";
import { ensureSchema } from "../src/schema";
import { eventbriteOpen, SOURCE_BY_ID } from "../src/sources";

// An organization's public events as Eventbrite's API answers them (v3, its documented fields, with
// expand=venue,ticket_availability,organizer): written by hand, since the token is Steve's
const page = JSON.parse(pageRaw) as EbPage;
const RUN = "2026-11-26";
const withToken = { ...env, EVENTBRITE_TOKEN: "test-token" } as Env;

async function reset() {
  for (const t of ["events", "venues", "sources", "fetch_log", "review_queue", "runs", "submissions", "eventbrite_follows"]) await env.DB.prepare(`DROP TABLE IF EXISTS ${t}`).run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)").run();
  await env.DB.prepare("DELETE FROM schema_migrations").run();
  await ensureSchema(env.DB);
}
beforeEach(reset);
afterEach(() => vi.restoreAllMocks());

const REFUSED = '{"status_code": 403, "error_description": "You do not have permission to access the resource you requested.", "error": "NOT_AUTHORIZED"}';

/** The organizers known by their own number from the start, in the order they're read. */
const KNOWN = EVENTBRITE_ORGANIZERS.map((o) => o.organizer).sort();

/**
 * Eventbrite's API as the tests have it: whose each event is (its organizer; null: it doesn't say,
 * 404: no such event), each organizer's events (nothing, unless `lists` says), and an
 * organization's list refused, as it is to anyone not in it.
 */
function eventbrite(organizerOf: Record<string, string | null | 404>, lists: (organizer: string, url: URL) => Response = () => new Response(pageRaw, { headers: { "content-type": "application/json" } })) {
  const calls: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input: RequestInfo | URL) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    calls.push(url.pathname);
    const event = /^\/v3\/events\/(\d+)\/$/.exec(url.pathname)?.[1];
    if (event) {
      const organizer = organizerOf[event];
      if (organizer === undefined || organizer === 404) return new Response('{"status_code":404,"error":"NOT_FOUND"}', { status: 404 });
      return Response.json({ id: event, organization_id: `7${organizer ?? "00"}`, organizer_id: organizer, venue_id: null, organizer: { name: `Org ${organizer}` } });
    }
    const of = /^\/v3\/organizers\/(\d+)\/events\/$/.exec(url.pathname)?.[1];
    if (of) return lists(of, url);
    if (/^\/v3\/organizations\/\d+\/events\/$/.test(url.pathname)) return new Response(REFUSED, { status: 403 });
    return new Response("not found", { status: 404 });
  });
  return calls;
}

describe("Eventbrite: an organizer's events", () => {
  it("reads each public, listed event with a date: times in Vancouver, the venue, prices in dollars", () => {
    expect(isEbPage(page)).toBe(true);
    const events = parseEventbrite(page, "eventbrite");
    // not the unlisted rehearsal, not the series itself (its dates are events of their own)
    expect(events.map((e) => e.title)).toEqual(["Chad VanGaalen", "Promoting Your Band Online", "Free Open Mic", "Cancelled Night", "Nearly Neil at the Squamish Legion", "Sold Out Show"]);
    expect(events[0]).toMatchObject({
      sourceEventId: "1993949843658",
      url: "https://www.eventbrite.ca/e/chad-vangaalen-tickets-1993949843658",
      start: "2026-11-28T20:30:00-07:00",
      end: "2026-11-29T00:00:00-07:00",
      description: "Calgary indie rocker Chad VanGaalen plays the Rickshaw.",
      place: { name: "Rickshaw Theatre", address: "254 E. Hastings Street", city: "Vancouver", postalCode: "V6A 1P1", lat: 49.2812, lon: -123.0977 },
      priceMin: 29.54,
      priceMax: 35.69,
      isFree: false,
      tags: ["tickets"],
      category: "shows",
      sourceCategories: ["Music"],
      organizer: "Rickshaw Theatre",
      status: "scheduled",
    });
    expect(events[0].imageUrl).toMatch(/^https:\/\/img\.evbuc\.com\/.*original\.jpg$/);
    expect(events.find((e) => e.title === "Free Open Mic")).toMatchObject({ priceMin: 0, priceMax: 0, isFree: true, tags: ["free"] });
    expect(events.find((e) => e.title === "Cancelled Night")?.status).toBe("cancelled");
    expect(events.find((e) => e.title === "Sold Out Show")?.status).toBe("soldout");
  });

  it("keeps what's at a real place in Greater Vancouver: not online, not Squamish", () => {
    expect(eventbriteOpen(parseEventbrite(page, "eventbrite")).map((e) => e.title)).toEqual(["Chad VanGaalen", "Free Open Mic", "Cancelled Night", "Sold Out Show"]);
  });

  it("a name without what the page is for; no drinks pass for a night listed as itself, no fetish night", () => {
    const named = (text: string, i: number) => ({ ...page.events[0], id: `50000000000${i}`, name: { text } });
    const names = [
      "COFFIN CLUB NYE @ The Astoria! *TICKETS*",
      "RESTRICTED ~ Jan 22 Open House Party ~ FREE TICKET",
      "Tickets, Please!",
      "Girls Night Out Saturday Guest List! Good for FREE Cover until 11PM",
      "Saturday Party Pass @ cabana nightclub-No Line, No Cover + 3 Drinks!",
      "SIN CITY FETISH NIGHT",
      "Nightshift: Queer + Kinky Club Night",
      "RENT CHEQUE - AMATEUR STRIP NIGHT",
      "Kinky Boots",
    ];
    expect(eventbriteOpen(parseEventbrite({ events: names.map(named) }, "eventbrite")).map((e) => e.title)).toEqual([
      "COFFIN CLUB NYE @ The Astoria!",
      "RESTRICTED ~ Jan 22 Open House Party",
      "Tickets, Please!",
      "Girls Night Out Saturday Guest List! Good for FREE Cover until 11PM",
      "Kinky Boots",
    ]);
  });

  it("asks for an organizer's live events, the soonest first, with the token (never logged)", () => {
    const src = SOURCE_BY_ID.eventbrite;
    expect(src.request(0, { EVENTBRITE_TOKEN: "abc" }, { runId: RUN, fromMs: 0, toMs: 0 }, "71504829")).toBe(
      "https://www.eventbriteapi.com/v3/organizers/71504829/events/?status=live&order_by=start_asc&expand=venue,ticket_availability,organizer&token=abc",
    );
    expect(() => src.parse('{"status_code":401,"error":"INVALID_AUTH"}', 0, { runId: RUN, fromMs: 0, toMs: 0 })).toThrow("not an Eventbrite events page");
  });
});

describe("the organizers followed (src/follows.ts)", () => {
  it("the seeds: each an event's id or an organizer's own, once", () => {
    expect(new Set(EVENTBRITE_SEEDS.map((s) => s.event)).size).toBe(EVENTBRITE_SEEDS.length);
    for (const s of EVENTBRITE_SEEDS) expect(s.event).toMatch(/^\d{9,15}$/);
    expect(new Set(KNOWN).size).toBe(KNOWN.length);
    for (const o of KNOWN) expect(o).toMatch(/^\d{9,15}$/);
    // a morning's first Eventbrite step asks about these and reads its first organizers: under
    // Cloudflare's 50 requests a step
    expect(LEARN_AT_ONCE + 4 * 4).toBeLessThan(50);
  });

  it("learns whose each seed is, once, some at a time; one Eventbrite doesn't know is set aside, one it won't say isn't asked again", async () => {
    let calls = eventbrite({ [FIRST[0]]: "111", [FIRST[1]]: 404, [FIRST[2]]: null });
    await learnOrganizers(withToken);
    expect(await followedOrganizers(withToken)).toEqual(["111", ...KNOWN].sort());
    expect(calls.length).toBe(Math.min(LEARN_AT_ONCE, FIRST.length));
    const rows = (await env.DB.prepare("SELECT event_id, organization_id, organizer_id, name, error FROM eventbrite_follows ORDER BY event_id").all()).results;
    expect(rows).toEqual(
      expect.arrayContaining([
        { event_id: FIRST[0], organization_id: "7111", organizer_id: "111", name: "Org 111", error: null },
        { event_id: FIRST[1], organization_id: null, organizer_id: null, name: null, error: "not found" },
        { event_id: FIRST[2], organization_id: "700", organizer_id: "", name: "Org null", error: null },
      ]),
    );
    // the next rounds, the rest; then nothing new to learn
    for (let left = FIRST.length - LEARN_AT_ONCE; left > 0; left -= LEARN_AT_ONCE) {
      calls = eventbrite({});
      await learnOrganizers(withToken);
      expect(calls.length).toBe(Math.min(LEARN_AT_ONCE, left));
    }
    calls = eventbrite({});
    await learnOrganizers(withToken);
    expect(calls).toEqual([]);
  });

  it("a follow learned when venues were read (no organizer yet) is asked about again", async () => {
    await env.DB.prepare("INSERT INTO eventbrite_follows (event_id, organization_id, venue_id, name, added_by, added_at) VALUES ('2000000000003', '333', '71504829', 'Org 333', 'seed', '2026-11-26T13:00:00.000Z')").run();
    eventbrite({ "2000000000003": "444" });
    await learnOrganizers(withToken);
    expect(await followedOrganizers(withToken)).toContain("444");
  });

  it("an event let in from a submission adds its organizer, last in line; two events of one organizer, one list", async () => {
    eventbrite({ [FIRST[0]]: "999" });
    for (let hour = 0; hour * LEARN_AT_ONCE < FIRST.length; hour++) await learnOrganizers(withToken, Date.parse("2026-12-23T01:00:00Z") + hour * 3_600_000);
    const before = await followedOrganizers(withToken);
    await followEvent(env.DB, "2000000000001", "submission");
    await followEvent(env.DB, "2000000000002", "submission");
    await followEvent(env.DB, "not-an-id", "submission");
    eventbrite({ "2000000000001": "222", "2000000000002": "222" });
    await learnOrganizers(withToken, Date.parse("2026-12-23T10:00:00Z"));
    expect(await followedOrganizers(withToken)).toEqual([...before, "222"]);
  });
});

/** Eight organizers and no more, learned at once: 101 to 108. */
async function eight() {
  await env.DB.batch(
    Array.from({ length: 8 }, (_, i) =>
      env.DB.prepare("INSERT INTO eventbrite_follows (event_id, organizer_id, organizer_since, added_by, added_at) VALUES (?1, ?2, '2026-11-25T00:00:00.000Z', 'seed', '2026-11-25T00:00:00.000Z')").bind(`30000000000${i}`, `10${i + 1}`),
    ),
  );
  // (the code's own seeds, already asked about and not known)
  await env.DB.batch(EVENTBRITE_SEEDS.map((s) => env.DB.prepare("INSERT INTO eventbrite_follows (event_id, added_by, added_at, error) VALUES (?1, 'seed', '2026-11-25T00:00:00.000Z', 'not found')").bind(s.event)));
  await env.DB.batch(KNOWN.map((o) => env.DB.prepare("INSERT INTO eventbrite_follows (event_id, organizer_id, added_by, added_at, error) VALUES ('organizer:' || ?1, ?1, 'seed', '2026-11-25T00:00:00.000Z', 'left out here')").bind(o)));
}
const none = () => Response.json({ pagination: { has_more_items: false }, events: [] });
const step = (part: number) => fetchStep(withToken, { runId: RUN, source: "eventbrite", part });
const okRun = async () => (await env.DB.prepare("SELECT last_ok_run FROM sources WHERE id = 'eventbrite'").first<{ last_ok_run: string | null }>())?.last_ok_run ?? null;

describe("the morning's Eventbrite steps", () => {
  it("four organizers a part: each one's list, what's in Greater Vancouver kept", async () => {
    await eight();
    const calls = eventbrite({}, (o) => (o === "102" || o === "107" ? new Response(pageRaw) : none()));
    const first = await step(0);
    expect(first.next).toBe(1);
    expect(first.log).toMatchObject({ httpStatus: 200, found: 4, inWindow: 4, added: 4, error: null, note: null });
    expect(calls).toEqual(["101", "102", "103", "104"].map((o) => `/v3/organizers/${o}/events/`));
    const second = await step(1);
    expect(second.next).toBeNull();
    // (the same page again: seen again, not added)
    expect(second.log).toMatchObject({ found: 4, added: 0, error: null });
    expect(calls.slice(4)).toEqual(["105", "106", "107", "108"].map((o) => `/v3/organizers/${o}/events/`));
    expect(await okRun()).toBe(RUN);
  });

  it("an organizer with a show every night: page after page, while they're in the two weeks", async () => {
    await eight();
    const asked: string[] = [];
    const night = (n: number, days: number) => {
      const at = new Date(Date.parse("2026-11-27T04:00:00Z") + days * 86_400_000).toISOString().replace(".000Z", "Z");
      return { ...page.events[0], id: `4000000000${n}`, name: { text: `Stand-up ${n}` }, start: { utc: at }, end: null };
    };
    eventbrite({}, (o, url) => {
      if (o !== "101") return none();
      asked.push(url.searchParams.get("continuation") ?? "");
      const n = asked.length;
      return Response.json({ pagination: { has_more_items: true, continuation: `c${n}` }, events: [night(n * 2, (n - 1) * 5), night(n * 2 + 1, (n - 1) * 5 + 4)] });
    });
    // the third page's last show (14 days on) is past the window: no fourth
    expect((await step(0)).log).toMatchObject({ found: 6, inWindow: 5, error: null });
    expect(asked).toEqual(["", "c1", "c2"]);
  });

  it("one gone, or private while the others answer, has nothing any more; one that fails is the part's error, the others' events in", async () => {
    await eight();
    eventbrite({}, (o) => (o === "101" ? new Response("{}", { status: 404 }) : o === "102" ? new Response(REFUSED, { status: 403 }) : o === "103" ? new Response(pageRaw) : none()));
    expect((await step(0)).log).toMatchObject({ found: 4, error: null, note: "gone or private: 101, 102" });
    eventbrite({}, (o) => (o === "106" ? new Response("busy", { status: 503 }) : none()));
    const second = await step(1);
    expect(second.log).toMatchObject({ httpStatus: 503, error: "1 of 4 lists: 106 HTTP 503: busy" });
    // not read to the end today: yesterday's stay up
    expect(await okRun()).toBeNull();
  });

  it("every list turned down says why on the status page, with no key in it", async () => {
    await eight();
    eventbrite({}, () => new Response(REFUSED, { status: 403 }));
    const r = await step(0);
    expect(r.next).toBe(1);
    expect(r.log.error).toMatch(/^101 HTTP 403: \{"status_code": 403, "error_description": "You do not have permission/);
    // what a site says back is shown as it says it, never a key
    eventbrite({}, () => new Response(`<h1>Bad token</h1> test-token (token=test-token&page=1) ${"x".repeat(500)}`, { status: 403 }));
    expect((await step(0)).log.error).toMatch(/^101 HTTP 403: Bad token … \(token=…&page=1\) x+;/);
  });

  it("a token Eventbrite turns down is the step's error, not a morning with nothing followed", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response('{"status_code":401,"error":"INVALID_AUTH"}', { status: 401 }));
    const r = await step(0);
    expect(r.next).toBeNull();
    expect(r.log).toMatchObject({ found: 0, error: "Eventbrite refused the token (HTTP 401)" });
    expect(await okRun()).toBeNull();
  });

  it("without the token: skipped, as Ticketmaster is", async () => {
    const r = await fetchStep(env, { runId: RUN, source: "eventbrite", part: 0 });
    expect(r.log.error).toBe("skipped: EVENTBRITE_TOKEN is not set");
  });
});

describe("a new organizer to follow, during the day (src/arrival.ts)", () => {
  const steps = { fetchSource: (a: Parameters<typeof fetchStep>[1]) => fetchStep(withToken, a), publish: async () => null, learn: () => learnOrganizers(withToken) };

  it("learned and read within the hour, once the morning's run is over", async () => {
    await eight();
    await env.DB.prepare("INSERT INTO runs (run_id, triggers, steps, started_at, published_at) VALUES (?1, 2, 60, ?2, ?2)").bind(RUN, "2026-11-26T14:00:00.000Z").run();
    let calls = eventbrite({});
    // nothing new: nothing asked
    expect(await useFollows(steps, env.DB, RUN)).toEqual({ calls: 0, organizers: 0, inWindow: 0 });
    expect(calls).toEqual([]);
    await followEvent(env.DB, "2000000000001", "submission");
    calls = eventbrite({ "2000000000001": "222" }, () => new Response(pageRaw));
    expect(await useFollows(steps, env.DB, RUN)).toEqual({ calls: 2, organizers: 1, inWindow: 4 });
    // its own part, the third
    expect(calls).toEqual(["/v3/events/2000000000001/", "/v3/organizers/222/events/"]);
  });

  it("many at once (seeds new in the code): some rounds in the hour, none left waiting", async () => {
    await env.DB.prepare("INSERT INTO runs (run_id, triggers, steps, started_at) VALUES (?1, 1, 30, ?2)").bind(RUN, "2026-11-26T14:00:00.000Z").run();
    const calls = eventbrite({ [FIRST[0]]: "111", [FIRST[LEARN_AT_ONCE]]: "222", [FIRST.at(-1)!]: "333" });
    const rounds = Math.min(3, Math.ceil(FIRST.length / LEARN_AT_ONCE));
    expect(await useFollows(steps, env.DB, RUN)).toEqual({ calls: rounds, organizers: 3 + KNOWN.length, inWindow: 0 });
    expect(calls.length).toBe(Math.min(FIRST.length, 3 * LEARN_AT_ONCE));
  });

  it("while the morning's run goes on, only learned: the run reads it", async () => {
    await eight();
    await env.DB.prepare("INSERT INTO runs (run_id, triggers, steps, started_at) VALUES (?1, 1, 30, ?2)").bind(RUN, "2026-11-26T14:00:00.000Z").run();
    await followEvent(env.DB, "2000000000001", "submission");
    const calls = eventbrite({ "2000000000001": "222" });
    expect(await useFollows(steps, env.DB, RUN)).toEqual({ calls: 1, organizers: 1, inWindow: 0 });
    expect(calls).toEqual(["/v3/events/2000000000001/"]);
  });
});
