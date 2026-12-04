// The venues Steve named on 3 December 2026 (src/parsers/venues.ts), on their own pages as saved
// that day (tests/fixtures/venues; the clubs' lists cut to their first ten, the Civic Theatres' to
// three of 2019 and July 2026 to January 2027): Fortune Sound Club and Celebrities (Squarespace),
// the Civic Theatres (the Orpheum, the Queen Elizabeth, the Playhouse, the ANNEX) and VIFF Centre.
import { describe, expect, it } from "vitest";
import celebrities from "./fixtures/venues/celebrities-2026-12-03.html?raw";
import civic from "./fixtures/venues/civic-2026-12-03.json?raw";
import fortune from "./fixtures/venues/fortune-2026-12-03.html?raw";
import viff from "./fixtures/venues/viff-2026-12-03-p1.html?raw";
import { SOURCE_ZH } from "../src/labels";
import { mergeDuplicates } from "../src/merge";
import { clock24, parseCivic } from "../src/parsers/venues";
import { DAY_ONLY_IDS, SOURCE_BY_ID } from "../src/sources";
import { fromVan } from "../src/time";
import type { PublicEvent } from "../src/types";

const w = { runId: "2026-12-03", fromMs: fromVan("2026-12-03"), toMs: fromVan("2026-12-17") };
const read = async (id: string, raw: string, part = 0) => SOURCE_BY_ID[id].parse(raw, part, w);

describe("the clubs' own lists (Squarespace)", () => {
  it("Fortune Sound Club: each night with its start and end, picture and page; from 8 pm 电音夜店, earlier 演唱会", async () => {
    expect(SOURCE_BY_ID.fortune.request(0, {} as Env, w)).toBe("https://www.fortunesoundclub.com/events");
    const { events, more } = await read("fortune", fortune);
    expect(more).toBe(false);
    expect(events).toHaveLength(10);
    expect(events[0]).toMatchObject({
      sourceEventId: "hef-ldoc-2026",
      url: "https://www.fortunesoundclub.com/events/hef-ldoc-2026",
      title: "HAPPY ENDING FRIDAYS: LDOC EDITION",
      start: "2026-12-04T22:00:00-07:00",
      end: "2026-12-05T03:00:00-07:00",
      place: { name: "Fortune Sound Club", address: "147 E Pender St", city: "Vancouver" },
      category: "nightlife",
    });
    expect(events[0].imageUrl).toMatch(/^https:\/\/images\.squarespace-cdn\.com\/content\//);
    expect(events.find((e) => e.title === "WHY?")).toMatchObject({ start: "2026-12-05T19:00:00-07:00", category: "concerts" });
  });

  it("Celebrities: sold-out nights said so", async () => {
    const { events } = await read("celebrities", celebrities);
    expect(events).toHaveLength(10);
    expect(events.filter((e) => e.category === "nightlife")).toHaveLength(10);
    expect(events.find((e) => e.title === "Bryce Alakai (SOLD OUT)")).toMatchObject({ status: "soldout", start: "2026-12-10T22:00:00-07:00", place: { name: "Celebrities Nightclub", address: "1022 Davie St" } });
  });

  it("a page that isn't their list is an error, not a quiet nothing", async () => {
    await expect(read("fortune", "<html><body>Site under maintenance</body></html>")).rejects.toThrow(/not a Squarespace list/);
    expect((await read("celebrities", '<div class="eventlist eventlist--upcoming"></div>')).events).toEqual([]);
  });

  it("reads a time as the clubs write it", () => {
    expect(["10:00 p.m.", "3:00 a.m.", "8:30 pm", "12:00 PM", "12:15 am", "7 pm", "noon"].map(clock24)).toEqual(["22:00", "03:00", "20:30", "12:00", "00:15", "19:00", null]);
  });
});

describe("the Vancouver Civic Theatres' list", () => {
  it("the fortnight's at the Orpheum, the Queen Elizabeth, the Playhouse and the ANNEX: days, the time to be told", async () => {
    expect(SOURCE_BY_ID["civic-theatres"].request(0, {} as Env, w)).toBe("https://vancouvercivictheatres.com/umbraco/api/eventsListing/GetAllEvents/");
    const { events } = await read("civic-theatres", civic);
    expect(events.map((e) => e.title)).toEqual([
      "VSO: Philip Glass & The Firebird",
      "Making Spirits Bright",
      "VSO: The Snowman",
      "Rudolf Komorous at 95",
      "All is Bright",
      "Chelsea Handler: The High and Mighty Tour",
      "Christmas with the Bach Choir",
      "Silent Movie Mondays: Charlie Chaplin Shorts",
      "Canada's Royal Winnipeg Ballet: Nutcracker",
      "Le Nutcracker Showgirl Spectacular",
      "Mixed Nuts",
      "Canadian Odyssey",
      "Handel's Messiah",
      "Traditional Christmas with the VSO",
      "VSO: The Holiday in Concert",
      "Jann Arden and Her Holiday Orchestra",
    ]);
    const ballet = events.find((e) => e.title === "Canada's Royal Winnipeg Ballet: Nutcracker")!;
    expect(ballet).toMatchObject({ start: "2026-12-09", end: "2026-12-13", allDay: true, timeTBD: true, category: "shows", place: { name: "Queen Elizabeth Theatre", address: "630 Hamilton St" } });
    expect(ballet.url).toBe("https://vancouvercivictheatres.com/events/royal-winnipeg-ballet-nutcracker-dec-9-13-2026/");
    expect(ballet.imageUrl).toMatch(/^https:\/\/vancouvercivictheatres\.com\/media\/[^?]+$/);
    const kind = Object.fromEntries(events.map((e) => [e.title, e.category]));
    expect(kind).toMatchObject({ "VSO: Philip Glass & The Firebird": "shows", "Making Spirits Bright": "shows", "VSO: The Snowman": "family", "All is Bright": "shows", "Jann Arden and Her Holiday Orchestra": "concerts", "Chelsea Handler: The High and Mighty Tour": "shows", "Silent Movie Mondays: Charlie Chaplin Shorts": "arts" });
    expect(SOURCE_ZH["Vancouver Civic Theatres"]).toBe("温哥华市政剧院");
  });

  it("reads only the list's tail: nothing for a window with nothing in it, nothing before it", () => {
    const later = { source: "civic-theatres", base: "https://vancouvercivictheatres.com", fromMs: fromVan("2028-03-01"), toMs: fromVan("2028-03-15") };
    expect(parseCivic(civic, later)).toEqual([]);
    const early = parseCivic(civic, { ...later, fromMs: fromVan("2019-03-01"), toMs: fromVan("2019-03-15") });
    expect(early.map((e) => e.title)).toEqual(["NOW Orchestra Braxton75", "The Film/TV Audition Event"]);
  });

  it("a show it lists by day, and Ticketmaster with its time, is one: the time's kept", () => {
    expect(DAY_ONLY_IDS.has("civic-theatres")).toBe(true);
    const base: Omit<PublicEvent, "id" | "title" | "start" | "allDay" | "venue" | "sourceName" | "url"> = { titleZh: null, summaryZh: null, summaryEn: null, end: null, timeTBD: false, status: "scheduled", address: "630 Hamilton St", area: "vancouver", areaCheck: false, category: "shows", tags: [], priceMin: null, isFree: null, lang: "en", imageUrl: null, featured: false, updatedAt: "2026-12-03T13:01:00Z" };
    const day: PublicEvent = { ...base, id: "civic-theatres:chelsea-handler-dec-6-2026", title: "Chelsea Handler: The High and Mighty Tour", start: "2026-12-06", allDay: true, timeTBD: true, venue: "Queen Elizabeth Theatre", sourceName: "Vancouver Civic Theatres", url: "https://vancouvercivictheatres.com/events/chelsea-handler-dec-6-2026/" };
    const timed: PublicEvent = { ...base, id: "ticketmaster:Z7r", title: "Chelsea Handler: The High and Mighty Tour", start: "2026-12-06T19:00:00-07:00", allDay: false, venue: "Queen Elizabeth Theatre", sourceName: "Ticketmaster", url: "https://www.ticketmaster.ca/event/11006523C1C" };
    const r = mergeDuplicates([day, timed]);
    expect(r.events).toHaveLength(1);
    expect(r.events[0]).toMatchObject({ id: "ticketmaster:Z7r", start: "2026-12-06T19:00:00-07:00", alsoOn: [{ source: "Vancouver Civic Theatres", url: day.url }] });
  });
});

describe("VIFF Centre's What's On", () => {
  it("each film's next three screenings, a page at a time; free said so; its picture 600 wide", async () => {
    const src = SOURCE_BY_ID.viff;
    expect(src.request(0, {} as Env, w)).toBe("https://viff.org/whats-on/");
    expect(src.request(2, {} as Env, w)).toBe("https://viff.org/whats-on/page/3/");
    const { events, more } = await read("viff", viff);
    expect(more).toBe(true);
    expect(events).toHaveLength(25);
    expect(events[0]).toMatchObject({
      sourceEventId: "58545",
      url: "https://viff.org/whats-on/virgins-by-choice/",
      title: "Virgins by Choice",
      start: "2026-12-03T20:30:00-07:00",
      isFree: true,
      category: "arts",
      place: { name: "VIFF Centre", address: "1181 Seymour St", city: "Vancouver" },
      imageUrl: "https://images.viff.org/uploads/2026/11/VirginsByChoice.jpg?resize=600%2C337&gravity",
    });
    expect(events[0].description).toContain("VIFF Centre - VIFF Cinema");
    expect(events.filter((e) => e.title === "Hen").map((e) => e.start)).toEqual(["2026-12-03T20:50:00-07:00", "2026-12-04T16:00:00-07:00", "2026-12-05T12:00:00-07:00"]);
    expect(new Set(events.map((e) => e.sourceEventId)).size).toBe(events.length);
    await expect(read("viff", "<html><body class=\"home\"></body></html>")).rejects.toThrow(/not VIFF's What's On/);
    // the last page says there's no more
    expect((await read("viff", viff.replace(/whats-on\/page\/\d+\//g, "whats-on/"), 0)).more).toBe(false);
  });
});
