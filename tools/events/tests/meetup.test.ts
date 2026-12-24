// Meetup groups' own calendars (src/parsers/meetup.ts, the "meetup" source), read from their real
// answers of 28 November 2026, for the run of 29 November.
import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import canadays from "./fixtures/meetup/canadays-eng-jp-exchange-2026-11-28.ics?raw";
import kits from "./fixtures/meetup/kits-beach-social-group-2026-11-28.ics?raw";
import meepleLeaf from "./fixtures/meetup/meeple-leaf-2026-11-28.ics?raw";
import shindigs from "./fixtures/meetup/shindigs-2026-11-28.ics?raw";
import spanglishers from "./fixtures/meetup/spanglisherscommunity-2026-11-28.ics?raw";
import chineseClub from "./fixtures/meetup/vancouverchinese-2026-11-28.ics?raw";
import gaymers from "./fixtures/meetup/vangaymers-2026-11-28.ics?raw";
import { followedGroups, followMeetup, meetupGroupIn, MEETUP_GROUPS } from "../src/follows";
import { meetupGroupOf, meetupZone, parseMeetup, venueInTitle } from "../src/parsers/meetup";
import { fetchStep } from "../src/run";
import { ensureSchema } from "../src/schema";
import { SOURCE_BY_ID } from "../src/sources";
import { fromVan } from "../src/time";
import type { NormalizedEvent } from "../src/types";

const w = { runId: "2026-11-29", fromMs: fromVan("2026-11-29"), toMs: fromVan("2026-12-13") };
const meetup = SOURCE_BY_ID.meetup;
const read = async (raw: string) => (await meetup.parse(raw, 0, w)).events;
const brief = (e: NormalizedEvent) => ({ title: e.title, start: e.start, where: e.place?.name ?? null, city: e.place?.city ?? null });

describe("a Meetup group's calendar", () => {
  it("is asked for at the group's own address", () => {
    expect(meetup.request(3, {} as Env, w, "vancouverbg")).toBe("https://www.meetup.com/vancouverbg/events/ical/");
    expect(meetupGroupOf(shindigs)).toBe("shindigs");
  });

  it("reads Meetup's times by its own zone: written by the old Pacific rules, an hour early from November on", async () => {
    // "at 6pm sharp", its description says; the calendar says 17:00 in a zone that is PST in December
    expect(spanglishers).toContain("DTSTART;TZID=America/Vancouver:20261203T170000");
    expect(meetupZone(spanglishers)).toContain("DTSTART;TZID=Meetup-Pacific:20261203T170000");
    const events = await read(spanglishers);
    expect(events.map((e) => e.start)).toContain("2026-12-03T18:00:00-07:00");
    // "6-9pm" at Metrotown
    expect((await read(chineseClub)).map((e) => [e.start, e.end])).toContainEqual(["2026-12-02T18:00:00-07:00", "2026-12-02T21:00:00-07:00"]);
  });

  it("leaves out what's online (the title says so), keeps what's cancelled marked so", async () => {
    const club = await read(chineseClub);
    expect(club.every((e) => !/virtual/i.test(e.title))).toBe(true);
    expect(club.map(brief)[0]).toEqual({ title: "[Casual] Mandarin Conversations - Metrotown Food Court", start: "2026-12-02T18:00:00-07:00", where: "Metrotown Food Court", city: "Burnaby" });
    const meeples = await read(meepleLeaf);
    expect(meeples.some((e) => /Board Game Arena/.test(e.title))).toBe(false);
    expect(meeples.find((e) => /cancelled today/.test(e.title))).toMatchObject({ status: "cancelled", place: { name: "Anvil Centre", city: "New Westminster" } });
    expect(parseMeetup(spanglishers, { source: "meetup", ...w, home: "Vancouver" }).filter((e) => e.online).map((e) => e.title)[0]).toBe("Spanish-English Conversation Practice On-Line Tuesdays/Martes");
  });

  it("places an event by what it says: a city in its title or its first line, a venue after @ or at, a postal code; else the group's city", async () => {
    expect((await read(kits)).map(brief).slice(0, 3)).toEqual([
      { title: "Kits Beach Evening Meetup @ Library Square Pub", start: "2026-11-29T17:00:00-07:00", where: "Library Square Pub", city: "Vancouver" },
      { title: "Kits Beach Evening Meetup @ Library Square Pub", start: "2026-12-06T17:00:00-07:00", where: "Library Square Pub", city: "Vancouver" },
      { title: "JOIN US FOR Christmas market at Shipyards in North Vancouver", start: "2026-12-12T14:00:00-07:00", where: "Shipyards in North Vancouver", city: "North Vancouver" },
    ]);
    // "Craving for a Game, Surrey Central Mall": its description's first line
    expect((await read(shindigs)).find((e) => /Craving/.test(e.title))?.place).toEqual({ name: "Craving for a Game", address: null, city: "Surrey", postalCode: null });
    expect((await read(gaymers)).map((e) => [e.place?.name, e.place?.city])).toEqual([
      ["Langley", "Langley"],
      // "… - Board Game Pub Social" says what it is, not where
      ["New Westminster", "New Westminster"],
      ["Numbers Cabaret", "Vancouver"],
    ]);
    expect((await read(spanglishers))[0].place).toEqual({ name: "Vancouver", address: null, city: "Vancouver", postalCode: "V6Z 2M4" });
    expect(venueInTitle("Coffee, Comedy Show and Board Games!")).toBeNull();
  });

  it("leaves out a private lesson booked one to one", async () => {
    const titles = (await read(canadays)).map((e) => e.title);
    expect(titles).toContain("JP/KR/EN 1 on 1 Language Exchange");
    expect(titles.some((t) => /Private Lesson/.test(t))).toBe(false);
  });

  it("refuses an answer that isn't a Meetup calendar", () => {
    expect(() => meetup.parse("<html>Too many requests</html>", 0, w)).toThrow("not a Meetup calendar");
  });
});

describe("the groups followed", () => {
  beforeEach(async () => {
    await ensureSchema(env.DB);
    await env.DB.exec("DELETE FROM meetup_groups");
  });

  it("the seeds go in on part 0, a group let in through 投稿 after them", async () => {
    expect(await followedGroups(env, false)).toEqual([]);
    expect(await followedGroups(env, true, Date.parse("2026-11-28T08:00:00Z"))).toEqual([...MEETUP_GROUPS.map((g) => g.urlname)].sort());
    await followMeetup(env.DB, "vancouver-introverts-meetup", "submission", Date.parse("2026-11-29T08:00:00Z"));
    const groups = await followedGroups(env, true, Date.parse("2026-11-30T08:00:00Z"));
    expect(groups).toHaveLength(MEETUP_GROUPS.length + 1);
    expect(groups.at(-1)).toBe("vancouver-introverts-meetup");
  });

  it("finds the group in a link to it or to one of its events", () => {
    expect(meetupGroupIn("https://www.meetup.com/vancouverbg/events/310494669/")).toBe("vancouverbg");
    expect(meetupGroupIn("https://meetup.com/Shindigs/")).toBe("shindigs");
    expect(meetupGroupIn("https://www.meetup.com/ja-JP/wasabi/")).toBe("wasabi");
    expect(meetupGroupIn("https://www.meetup.com/find/ca--bc--vancouver/")).toBeNull();
    expect(meetupGroupIn("https://www.eventbrite.ca/e/123")).toBeNull();
    expect(meetupGroupIn(null)).toBeNull();
  });
});

describe("a morning's run, five groups a step", () => {
  beforeEach(async () => {
    await ensureSchema(env.DB);
    await env.DB.exec("DELETE FROM meetup_groups");
  });
  afterEach(() => vi.restoreAllMocks());

  /** The groups in order of name, as they're read when all the seeds are followed at once. */
  const groups = MEETUP_GROUPS.map((g) => g.urlname).sort();
  const answers = (of: (group: string) => Response) => {
    const asked: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input: RequestInfo | URL) => {
      const group = /meetup\.com\/([^/]+)\/events\/ical\/$/.exec(String(input instanceof Request ? input.url : input))?.[1] ?? "";
      asked.push(group);
      return of(group);
    });
    return asked;
  };
  const step = (part: number) => fetchStep(env, { runId: w.runId, source: "meetup", part });

  it("a group that's gone has nothing any more; one that fails is logged, and the rest are still read", async () => {
    const asked = answers((g) => (g === groups[1] ? new Response("Not found", { status: 404 }) : g === groups[5] ? new Response("busy", { status: 503 }) : g === groups[2] || g === groups[6] ? new Response(spanglishers) : new Response(spanglishers.replace(/BEGIN:VEVENT[\s\S]*END:VEVENT\r?\n/, ""))));
    const first = await step(0);
    expect(asked).toEqual(groups.slice(0, 5));
    expect(first).toMatchObject({ next: 1, log: { via: "fetch", httpStatus: 200, found: 7, error: null, note: `gone or private: ${groups[1]}` } });
    const second = await step(1);
    expect(second.log).toMatchObject({ httpStatus: 503, found: 7, error: `1 of 5 lists: ${groups[5]} HTTP 503: busy` });
    const last = Math.ceil(groups.length / 5) - 1;
    expect((await step(last)).next).toBeNull();
  });

  it("every one of five gone at once is Meetup changed, not they: the step's error", async () => {
    answers(() => new Response("Not found", { status: 404 }));
    expect((await step(0)).log.error).toBe("none of 5 lists is there any more: HTTP 404: Not found");
  });
});
