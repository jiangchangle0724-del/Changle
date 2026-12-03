import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import pageRaw from "./fixtures/eventbrite/organization-events.json?raw";
import { EVENTBRITE_SEEDS, followEvent, followedVenues } from "../src/follows";

/** The seeds in the order a morning learns them when all are put in at once (by id), ten a morning. */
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

/**
 * Eventbrite's API as the tests have it: where each event is (its venue; null: online, 404: not
 * known), each venue's events, and an organization's list refused, as it is to anyone not in it.
 */
function eventbrite(venueOf: Record<string, string | null | 404>, venueList = () => new Response(pageRaw, { headers: { "content-type": "application/json" } })) {
  const calls: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input: RequestInfo | URL) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    calls.push(url.pathname);
    const event = /^\/v3\/events\/(\d+)\/$/.exec(url.pathname)?.[1];
    if (event) {
      const venue = venueOf[event];
      if (venue === undefined || venue === 404) return new Response('{"status_code":404,"error":"NOT_FOUND"}', { status: 404 });
      const org = `7${venue ?? "00"}`;
      return Response.json({ id: event, organization_id: org, organizer_id: `8${venue ?? "00"}`, venue_id: venue, organizer: { name: `Org ${org}` } });
    }
    if (/^\/v3\/venues\/\d+\/events\/$/.test(url.pathname)) return venueList();
    if (/^\/v3\/organizations\/\d+\/events\/$/.test(url.pathname)) return new Response(REFUSED, { status: 403 });
    return new Response("not found", { status: 404 });
  });
  return calls;
}

describe("Eventbrite: an organization's events", () => {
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

  it("asks for a venue's public live events, the soonest first, with the token (never logged)", () => {
    const src = SOURCE_BY_ID.eventbrite;
    expect(src.request(0, { EVENTBRITE_TOKEN: "abc" }, { runId: RUN, fromMs: 0, toMs: 0 }, "71504829")).toBe(
      "https://www.eventbriteapi.com/v3/venues/71504829/events/?status=live&only_public=true&order_by=start_asc&expand=venue,ticket_availability,organizer&token=abc",
    );
    expect(() => src.parse('{"status_code":401,"error":"INVALID_AUTH"}', 0, { runId: RUN, fromMs: 0, toMs: 0 })).toThrow("not an Eventbrite events page");
  });
});

describe("the venues followed (src/follows.ts)", () => {
  it("the seeds: each an event's id, once; two mornings learn them all", () => {
    expect(EVENTBRITE_SEEDS.length).toBeLessThanOrEqual(20);
    expect(new Set(EVENTBRITE_SEEDS.map((s) => s.event)).size).toBe(EVENTBRITE_SEEDS.length);
    for (const s of EVENTBRITE_SEEDS) expect(s.event).toMatch(/^\d{9,15}$/);
  });

  it("learns where each seed is, once, ten a morning; one Eventbrite doesn't know is set aside, one online kept with no venue", async () => {
    let calls = eventbrite({ [FIRST[0]]: "111", [FIRST[1]]: 404, [FIRST[2]]: null });
    expect(await followedVenues(withToken, true)).toEqual(["111"]);
    expect(calls.length).toBe(Math.min(10, FIRST.length));
    const rows = (await env.DB.prepare("SELECT event_id, organization_id, venue_id, name, error FROM eventbrite_follows ORDER BY event_id").all()).results;
    expect(rows).toEqual(
      expect.arrayContaining([
        { event_id: FIRST[0], organization_id: "7111", venue_id: "111", name: "Org 7111", error: null },
        { event_id: FIRST[1], organization_id: null, venue_id: null, name: null, error: "not found" },
        { event_id: FIRST[2], organization_id: "700", venue_id: "", name: "Org 700", error: null },
      ]),
    );
    // the next morning, the rest; then nothing new to learn
    calls = eventbrite({});
    await followedVenues(withToken, true);
    expect(calls.length).toBe(Math.max(0, FIRST.length - 10));
    calls = eventbrite({});
    expect(await followedVenues(withToken, true)).toEqual(["111"]);
    expect(calls).toEqual([]);
  });

  it("a follow learned before venues were asked about (its organization only) is asked again", async () => {
    await env.DB.prepare("INSERT INTO eventbrite_follows (event_id, organization_id, name, added_by, added_at) VALUES ('2000000000003', '333', 'Org 333', 'seed', '2026-11-26T13:00:00.000Z')").run();
    eventbrite({ "2000000000003": "444" });
    expect(await followedVenues(withToken, true)).toEqual(["444"]);
  });

  it("an event let in from a submission adds its venue; two events at one venue, one list", async () => {
    await followEvent(env.DB, "2000000000001", "submission");
    await followEvent(env.DB, "2000000000002", "submission");
    await followEvent(env.DB, "not-an-id", "submission");
    eventbrite({ [FIRST[0]]: "111", "2000000000001": "222", "2000000000002": "222" });
    // (oldest first: the submissions came before the seeds were put in)
    expect(await followedVenues(withToken, true)).toEqual(["222", "111"]);
    expect((await env.DB.prepare("SELECT count(*) AS n FROM eventbrite_follows").first<{ n: number }>())?.n).toBe(2 + EVENTBRITE_SEEDS.length);
  });
});

describe("the morning's Eventbrite steps", () => {
  it("one venue a part: learns first, reads each venue's list, keeps what's in Greater Vancouver", async () => {
    await followEvent(env.DB, "2000000000001", "submission");
    const calls = eventbrite({ [FIRST[0]]: "111", "2000000000001": "222" });
    const first = await fetchStep(withToken, { runId: RUN, source: "eventbrite", part: 0 });
    expect(first.next).toBe(1);
    expect(first.log).toMatchObject({ httpStatus: 200, found: 4, inWindow: 4, added: 4, error: null });
    expect(calls.filter((c) => c.startsWith("/v3/venues/"))).toEqual(["/v3/venues/222/events/"]);
    const second = await fetchStep(withToken, { runId: RUN, source: "eventbrite", part: 1 });
    expect(second.next).toBeNull();
    expect(calls.filter((c) => c.startsWith("/v3/venues/"))).toEqual(["/v3/venues/222/events/", "/v3/venues/111/events/"]);
    expect(calls.some((c) => c.startsWith("/v3/organizations/"))).toBe(false);
    const src = await env.DB.prepare("SELECT last_ok_run FROM sources WHERE id = 'eventbrite'").first<{ last_ok_run: string }>();
    expect(src?.last_ok_run).toBe(RUN);
  });

  it("a list Eventbrite turns down says why on the status page, with no key in it", async () => {
    // (as on 29 November, when each organization's list answered only "HTTP 403")
    eventbrite({ [FIRST[0]]: "111" }, () => new Response(REFUSED, { status: 403 }));
    const r = await fetchStep(withToken, { runId: RUN, source: "eventbrite", part: 0 });
    expect(r.log.error).toBe(`HTTP 403: ${REFUSED}`);
    // what a site says back is shown as it says it, never a key, and only the start of a long answer
    eventbrite({}, () => new Response(`<h1>Bad token</h1> test-token (token=test-token&page=1) ${"x".repeat(500)}`, { status: 403 }));
    const again = await fetchStep(withToken, { runId: RUN, source: "eventbrite", part: 0 });
    expect(again.log.error).toMatch(/^HTTP 403: Bad token … \(token=…&page=1\) x+$/);
    expect(again.log.error?.length).toBe("HTTP 403: ".length + 160);
  });

  it("a token Eventbrite turns down is the step's error, not a morning with nothing followed", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response('{"status_code":401,"error":"INVALID_AUTH"}', { status: 401 }));
    const r = await fetchStep(withToken, { runId: RUN, source: "eventbrite", part: 0 });
    expect(r.next).toBeNull();
    expect(r.log).toMatchObject({ found: 0, error: "Eventbrite refused the token (HTTP 401)" });
    expect((await env.DB.prepare("SELECT last_ok_run FROM sources WHERE id = 'eventbrite'").first<{ last_ok_run: string | null }>())?.last_ok_run).toBeNull();
  });

  it("nothing followed yet: nothing asked, and the source is done for the day", async () => {
    const calls = eventbrite({});
    const r = await fetchStep(withToken, { runId: RUN, source: "eventbrite", part: 0 });
    expect(r.next).toBeNull();
    expect(r.log).toMatchObject({ found: 0, error: null, note: "nothing followed yet" });
    expect(calls.filter((c) => c.startsWith("/v3/organizations/"))).toEqual([]);
    expect((await env.DB.prepare("SELECT last_ok_run FROM sources WHERE id = 'eventbrite'").first<{ last_ok_run: string }>())?.last_ok_run).toBe(RUN);
  });

  it("without the token: skipped, as Ticketmaster is", async () => {
    const r = await fetchStep(env, { runId: RUN, source: "eventbrite", part: 0 });
    expect(r.log.error).toBe("skipped: EVENTBRITE_TOKEN is not set");
  });
});
