// The parsers on saved feeds (tests/fixtures): what a source said on 2026-10-31.
import luma from "./fixtures/luma/vancouver-2026-10-31.ics?raw";
import vpl from "./fixtures/bibliocommons/vpl-2026-10-31.xml?raw";
import rpl from "./fixtures/bibliocommons/rpl-2026-11-01.xml?raw";
import vplDec from "./fixtures/bibliocommons/vpl-2026-12-23.xml?raw";
import rplDec from "./fixtures/bibliocommons/rpl-2026-12-23.xml?raw";
import { describe, expect, it } from "vitest";
import { areaOf } from "../src/area";
import { readCapped } from "../src/body";
import { feedParts, feedReaches, moreAfter } from "../src/parsers/bibliocommons";
import { parseTicketmaster, tmCategory } from "../src/parsers/ticketmaster";
import { SOURCE_BY_ID, type Parsed } from "../src/sources";
import { endMs, startMs, venueId } from "../src/store";
import { fromVan, windowOf } from "../src/time";
import type { NormalizedEvent } from "../src/types";

const w = { runId: "2026-10-31", ...windowOf("2026-10-31") };

describe("Luma (iCal)", () => {
  const { events } = SOURCE_BY_ID["luma-vancouver"].parse(luma, 0, w) as Parsed;
  it("reads every event, with the page to send people to", () => {
    expect(events).toHaveLength(15);
    const halloween = events.find((e) => e.title === "Ocean Theme Halloween!")!;
    expect(halloween.url).toBe("https://luma.com/aw0ess5m");
    expect(halloween.start).toBe("2026-10-31T20:00:00-07:00");
    expect(halloween.end).toBe("2026-11-01T00:30:00-07:00");
    expect(halloween.place).toBeNull();
    expect(halloween.description?.startsWith("Get up-to-date")).toBe(false);
  });
  it("splits the address, keeps the coordinates, and finds the area", () => {
    const bios = events.find((e) => e.title.startsWith("BIOS SPHERE"))!;
    expect(bios.place).toMatchObject({ name: "Science World", city: "Vancouver", postalCode: "V6A 3Z7" });
    expect(bios.place?.lat).toBeCloseTo(49.273, 2);
    expect(areaOf(bios.place)).toEqual({ area: "vancouver", check: false });
    expect(bios.start).toBe("2026-11-02T08:30:00-07:00");
    const sfu = events.find((e) => e.title === "Patch the System!!!")!;
    expect(areaOf(sfu.place).area).toBe("burnaby");
  });
});

describe("Vancouver Public Library (BiblioCommons)", () => {
  const { events, more } = SOURCE_BY_ID.vpl.parse(vpl, 0, w) as Parsed;
  it("reads its feed, the soonest first, to the end", () => {
    expect(events).toHaveLength(40);
    expect(more).toBe(false);
    expect(events[0].start).toBe("2026-11-01T10:15:00-07:00");
  });
  it("labels by the library's own audiences, types and languages", () => {
    const story = events.find((e) => e.title === "Family Storytime")!;
    expect(story.category).toBe("family");
    expect(story.tags).toEqual(expect.arrayContaining(["free", "kids", "indoor"]));
    expect(story.isFree).toBe(true);
    expect(story.url).toMatch(/^https:\/\/vpl\.bibliocommons\.com\/events\/[0-9a-f]{24}$/);
    expect(story.place?.postalCode).toMatch(/^V\d[A-Z] \d[A-Z]\d$/);
    for (const e of events) expect(e.description?.length ?? 0).toBeLessThanOrEqual(600);
  });
});

describe("Richmond Public Library (BiblioCommons, as yourlibrary)", () => {
  const { events, more } = SOURCE_BY_ID.rpl.parse(rpl, 0, w) as Parsed;
  it("reads its page, with Richmond's links and branches", () => {
    expect(events).toHaveLength(25);
    expect(more).toBe(false);
    const chess = events.find((e) => e.title === "Chess for Fun (All Ages)")!;
    expect(chess.url).toMatch(/^https:\/\/yourlibrary\.bibliocommons\.com\/events\/[0-9a-f]{24}$/);
    expect(chess.start).toBe("2026-11-01T14:00:00-07:00");
    expect(chess.place).toMatchObject({ name: "Brighouse", address: "100-7700 Minoru Gate", city: "Richmond", postalCode: "V6Y 1R8" });
    expect(areaOf(chess.place).area).toBe("richmond");
  });
  it("an event given by dates alone is all-day, to the end of its last day", () => {
    const hunt = events.find((e) => e.title === "Cambie Scavenger Hunt")!;
    expect(hunt).toMatchObject({ start: "2026-10-28", end: "2026-11-03", allDay: true });
    expect(startMs(hunt)).toBe(fromVan("2026-10-28"));
    expect(endMs(hunt)).toBe(fromVan("2026-11-04"));
  });
  it("an all-day end given as a time counts by its date; an end that can't be read counts as none", () => {
    const base: NormalizedEvent = { source: "x", sourceEventId: "a", url: "", title: "A", status: "scheduled", place: null, start: "2026-11-20" };
    // A Ticketmaster event with no start time can still carry an end time (dates.end.dateTime).
    expect(endMs({ ...base, allDay: true, end: "2026-11-22T20:00:00-07:00" })).toBe(fromVan("2026-11-23"));
    expect(endMs({ ...base, allDay: true, end: "not a date" })).toBe(fromVan("2026-11-21"));
    expect(endMs({ ...base, start: "2026-11-20T19:00:00-07:00", end: "not a date" })).toBe(Date.parse("2026-11-20T21:00:00-07:00"));
  });
});

describe("a library's feed as it came on 23 December 2026", () => {
  const december = { runId: "2026-12-23", ...windowOf("2026-12-23") };
  const read = (id: string, raw: string) => (SOURCE_BY_ID[id].parse(raw, 0, december) as Parsed).events;
  const [vancouver, richmond] = [read("vpl", vplDec), read("rpl", rplDec)];

  it("an event as the library has it: its name, its words, its branch, its picture", () => {
    expect(vancouver.map((e) => e.title)).toEqual([
      "Family Stay and Play",
      "Drop-in Resume Clinic",
      "Winter Chill",
      "Travel Stories: Page and Pavement 在路上: 讀書與旅行",
      "Making Sense of the Headlines: What Today's News Means for Your Money",
      "Babytime",
    ]);
    expect(vancouver[0]).toMatchObject({
      sourceEventId: "6b256d816c2ff6003a15faba",
      url: "https://vpl.bibliocommons.com/events/6b256d816c2ff6003a15faba",
      start: "2026-12-23T09:30:00-07:00",
      end: "2026-12-23T11:30:00-07:00",
      status: "scheduled",
      place: { name: "West Point Grey Branch", address: "4566 West 10th Ave.", city: "Vancouver", postalCode: "V6R 2J1", lat: 49.26371907297911, lon: -123.2110434 },
      category: "family",
      tags: ["free", "kids", "indoor"],
      imageUrl: null,
    });
    expect(vancouver[0].description).toMatch(/^Drop in to explore library books and toys/);
    expect(vancouver[2].imageUrl).toBe("https://vpl.bibliocommons.com/events/uploads/images/full/2209b9b3f4d17c24873dab9e9cab7827/sixteen-miles-out-A9W4Nor4QT8-unsplash.jpg");
    expect(vancouver[1]).toMatchObject({ status: "cancelled", category: "career", tags: ["free", "newcomers", "indoor"] });
  });

  it("online: no place; by dates alone: all-day; in Chinese, as the feed names a language in itself", () => {
    expect(vancouver[4]).toMatchObject({ online: true, place: null, tags: ["free"] });
    expect(vancouver[3].tags).toContain("chinese");
    const hunt = richmond.find((e) => e.title === "Cambie Scavenger Hunt")!;
    expect(hunt).toMatchObject({ start: "2026-12-30", end: "2027-01-05", allDay: true });
    const nurse = richmond.find((e) => e.title.startsWith("Pathway to Becoming a Nurse"))!;
    expect(nurse).toMatchObject({ lang: "zh", online: true, category: "career", tags: ["free", "chinese"] });
  });

  it("is cut into parts for the run's steps: what starts in the two weeks, all but the last saying there's more", () => {
    const parts = feedParts(vplDec, december.toMs, 2);
    expect(parts.map((p) => read("vpl", p).map((e) => e.start.slice(0, 10)))).toEqual([["2026-12-23", "2026-12-23"], ["2026-12-30", "2027-01-05"]]);
    expect(parts.map(moreAfter)).toEqual([true, false]);
    // nothing on: one part, with nothing in it
    expect(feedParts(vplDec, Date.parse("2026-12-01T00:00:00Z"), 2).map((p) => read("vpl", p))).toEqual([[]]);
    expect(() => SOURCE_BY_ID.vpl.parse("<html>Access denied</html>", 0, december)).toThrow("not a library's events feed");
  });

  it("is read only as far as the two weeks go", async () => {
    // (the feed again and again, as if it went on for years; a piece at a time, cut anywhere)
    const bytes = new TextEncoder().encode(vplDec);
    let sent = 0;
    const body = new ReadableStream({
      pull(c) {
        const from = sent % bytes.length;
        const piece = bytes.slice(from, from + 700);
        sent += piece.length;
        c.enqueue(piece);
      },
    });
    const text = await readCapped({ headers: new Headers(), body }, 10_000_000, (newest) => feedReaches(newest, december.toMs));
    expect(text.length).toBeLessThan(vplDec.length);
    expect(vplDec.startsWith(text)).toBe(true);
    expect(feedParts(text, december.toMs).flatMap((p) => read("vpl", p))).toEqual(vancouver.slice(0, 4));
  });
});

describe("Ticketmaster", () => {
  it("maps its classification, statuses, prices and dates without a time", () => {
    expect(tmCategory("Music", "Rock")).toBe("concerts");
    expect(tmCategory("Music", "Classical")).toBe("shows");
    expect(tmCategory("Sports", "Hockey")).toBe("outdoors");
    expect(tmCategory("Arts & Theatre", "Comedy")).toBe("shows");
    const { events, more } = parseTicketmaster(
      {
        _embedded: {
          events: [
            {
              id: "G5v",
              name: "Canucks vs. Flames",
              url: "https://www.ticketmaster.ca/event/G5v",
              dates: { start: { localDate: "2026-11-07", localTime: "19:00:00", dateTime: "2026-11-08T02:00:00Z" }, status: { code: "offsale" } },
              classifications: [{ segment: { name: "Sports" }, genre: { name: "Hockey" } }],
              priceRanges: [{ min: 89, max: 420, currency: "CAD" }],
              _embedded: { venues: [{ name: "Rogers Arena", address: { line1: "800 Griffiths Way" }, city: { name: "Vancouver" }, postalCode: "V6B 6G1" }] },
            },
            { id: "TBA1", name: "Winter Lights", dates: { start: { localDate: "2026-11-12", dateTBA: true }, status: { code: "onsale" } } },
          ],
        },
        page: { number: 0, totalPages: 2 },
      },
      "ticketmaster",
    );
    expect(more).toBe(true);
    expect(events[0]).toMatchObject({ category: "outdoors", status: "soldout", priceMin: 89, start: "2026-11-07T19:00:00-07:00" });
    expect(events[1]).toMatchObject({ start: "2026-11-12", allDay: true, timeTBD: true });
  });
});

describe("venues", () => {
  it("the same place from two sources is one venue", () => {
    expect(venueId({ name: "Science World", postalCode: "V6A 3Z7" })).toBe(venueId({ name: "science world", postalCode: "v6a3z7" }));
  });
});
