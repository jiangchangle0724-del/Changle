// One event listed by two sources, published once (src/merge.ts), on what was published on
// 29 November 2026: six such pairs, and listings that only look alike (the libraries' storytimes
// and babytimes at the same hour, two games at one arena on one night).
import { describe, expect, it } from "vitest";
import alike from "./fixtures/published/2026-11-29-alike.json";
import { mergeDuplicates } from "../src/merge";
import { renderPage } from "../src/page";
import type { PublicEvent, Published } from "../src/types";

const events = alike.events as PublicEvent[];
const named = (list: PublicEvent[], title: string) => list.filter((e) => e.title === title);
const sourceOf = (id: string) => id.slice(0, id.indexOf(":"));

describe("one event listed by two sources", () => {
  const { events: out, merges } = mergeDuplicates(events);

  it("merges the six pairs of 29 November into the organizer's own listing, Ticketmaster's before Showpass's", () => {
    const byId = new Map(events.map((e) => [e.id, e]));
    expect(merges.map((m) => [byId.get(m.keep)!.title, sourceOf(m.keep), sourceOf(m.drop)]).sort()).toEqual(
      [
        ["Incite: Tales of Christmas", "vpl", "showpass"],
        ["Meet the Author: Mac Barnett", "rpl", "vpl"],
        ["Olivia Rodrigo: The Unraveled Tour", "ticketmaster", "showpass"],
        ["UBC Men's Hockey vs Trinity Western University", "ubc-thunderbirds", "ticketmaster"],
        ["UBC Women's Basketball at Trinity Western University", "ubc-thunderbirds", "showpass"],
        ["UBC Women's Hockey at Trinity Western University", "ubc-thunderbirds", "showpass"],
      ].sort(),
    );
    expect(out).toHaveLength(events.length - 6);
    // why, for the log: "TWU" is Trinity Western, "LEC" the Langley Events Centre
    expect(merges.find((m) => m.drop === "showpass:1550723")?.why).toBe('same place ("arenas langley events centre"), 0 min apart, name 5/5');
  });

  it("keeps the others' links, and takes from them what the one kept lacks", () => {
    const olivia = named(out, "Olivia Rodrigo: The Unraveled Tour")[0];
    expect(olivia.alsoOn).toEqual([{ source: "Showpass", url: "https://www.showpass.com/olivia-rodrigo-rogers-arena-dec01-affp3/" }]);
    expect(named(out, "Olivia Rodrigo - Rogers Arena")).toEqual([]);
    // the team's own listing has no price; the tickets on Showpass are $2
    const hockey = named(events, "UBC Women's Hockey at Trinity Western University")[0];
    expect([hockey.priceMin, hockey.isFree]).toEqual([null, null]);
    expect(named(out, "UBC Women's Hockey at Trinity Western University")[0]).toMatchObject({ priceMin: 2, isFree: false, alsoOn: [{ source: "Showpass" }] });
    // nothing else of the one kept changes
    const incite = named(out, "Incite: Tales of Christmas");
    expect(incite).toHaveLength(1);
    expect({ ...incite[0], alsoOn: undefined }).toEqual({ ...named(events, "Incite: Tales of Christmas").find((e) => e.id.startsWith("vpl:")), alsoOn: undefined });
  });

  it("leaves what only looks alike: storytimes at the same hour in two cities, the night's second game, a show elsewhere", () => {
    expect(named(out, "Babytime")).toHaveLength(3);
    expect(named(out, "Family Storytime")).toHaveLength(3);
    expect(named(out, "UBC Men's Basketball at Trinity Western University")).toHaveLength(1);
    expect(named(out, "Isaiah Jones and the Seekers of The Lost Christmas Treasure")).toHaveLength(1);
    expect(out.filter((e) => !e.alsoOn).every((e) => events.includes(e))).toBe(true);
  });

  it("one source's two listings of one event (same time, place, name) are published once; a doubleheader isn't merged", () => {
    const vpl = named(events, "Incite: Tales of Christmas").find((e) => e.id.startsWith("vpl:"))!;
    const twice = mergeDuplicates([vpl, { ...vpl, id: "vpl:another" }]);
    expect(twice.merges).toEqual([{ keep: vpl.id < "vpl:another" ? vpl.id : "vpl:another", drop: vpl.id < "vpl:another" ? "vpl:another" : vpl.id, why: expect.stringMatching(/^listed twice by vpl: same time, same place/) }]);
    expect(twice.events).toHaveLength(1);
    expect(twice.events[0].alsoOn).toBeUndefined();
    // the same name an hour later, at the same branch: a second session, not merged
    expect(mergeDuplicates([vpl, { ...vpl, id: "vpl:later", start: vpl.start.replace(/T(\d\d)/, (_, h) => `T${String(+h + 1).padStart(2, "0")}`) }]).merges).toEqual([]);
    // a second listing by the team at the doubleheader's hour: which one Showpass's is can't be told
    const women = named(events, "UBC Women's Basketball at Trinity Western University")[0];
    const showpass = named(events, "TWU vs. UBC (Men's and Women's Basketball)")[0];
    const both = mergeDuplicates([women, { ...women, id: "ubc-thunderbirds:men-same-hour", title: "UBC Men's Basketball at Trinity Western University" }, showpass]);
    expect(both.merges).toEqual([]);
    expect(both.events).toHaveLength(3);
  });

  it("the page says where else it's listed, with the links", () => {
    const pub: Published = { runId: "2026-11-29", generatedAt: "2026-11-29T13:40:00Z", from: "2026-11-29", to: "2026-12-12", count: out.length, events: out };
    const zh = renderPage(pub, new URLSearchParams("day=2026-12-01"), "zh", Date.parse("2026-11-29T16:00:00Z"));
    expect(zh).toContain('<span class="also">也在 <a href="https://www.showpass.com/olivia-rodrigo-rogers-arena-dec01-affp3/" target="_blank" rel="noopener noreferrer">Showpass</a></span>');
    const en = renderPage(pub, new URLSearchParams("day=2026-12-01"), "en", Date.parse("2026-11-29T16:00:00Z"));
    expect(en).toContain('<span class="also">Also on <a href="https://www.showpass.com/olivia-rodrigo-rogers-arena-dec01-affp3/"');
  });
});

describe("more listings of one event (2 December 2026)", () => {
  const base: PublicEvent = {
    id: "ubc:1", title: "UBC Opera presents Prodaná nevěsta (The Bartered Bride)", titleZh: null, summaryZh: null, summaryEn: null,
    start: "2026-12-03T19:30:00-07:00", end: "2026-12-03T22:00:00-07:00", allDay: false, timeTBD: false, status: "scheduled",
    venue: "Old Auditorium", address: "6344 Memorial Rd", area: "vancouver", areaCheck: false, category: "shows", tags: [], priceMin: null, isFree: null,
    lang: "en", url: "https://events.ubc.ca/event/1", imageUrl: null, sourceName: "UBC", featured: false, updatedAt: "2026-12-02T13:00:00Z",
  };

  it("UBC's calendar listing one opera twice, for two departments: published once", () => {
    const r = mergeDuplicates([base, { ...base, id: "ubc:2", title: "UBC Opera: Prodaná nevěsta (The Bartered Bride)", url: "https://events.ubc.ca/event/2", imageUrl: "https://events.ubc.ca/i.jpg" }]);
    expect(r.events).toHaveLength(1);
    // the fuller one kept (it has the picture), no "also on" itself
    expect(r.events[0]).toMatchObject({ id: "ubc:2", imageUrl: "https://events.ubc.ca/i.jpg" });
    expect(r.events[0].alsoOn).toBeUndefined();
  });

  it("a day the AI read off North Shore Tourism's words and Showpass's time for the same show: Showpass's kept", () => {
    const read: PublicEvent = { ...base, id: "north-shore-tourism:55001", title: "BCMFF World Tour", start: "2026-12-04", end: null, allDay: true, venue: "Centennial Theatre", address: null, area: "north-shore", category: null, sourceName: "Vancouver's North Shore Tourism", url: "https://www.vancouversnorthshore.com/events/bcmff/" };
    const sold: PublicEvent = { ...base, id: "showpass:9", title: "BCMFF World Tour", start: "2026-12-04T19:30:00-07:00", end: "2026-12-04T22:10:00-07:00", venue: "Centennial Theatre", address: "2300 Lonsdale Ave", area: "north-shore", priceMin: 25, sourceName: "Showpass", url: "https://www.showpass.com/bcmff-world-tour-2/" };
    const r = mergeDuplicates([read, sold]);
    expect(r.events).toHaveLength(1);
    expect(r.events[0]).toMatchObject({ id: "showpass:9", alsoOn: [{ source: "Vancouver's North Shore Tourism", url: read.url }] });
    expect(r.merges[0].why).toMatch(/a day read and a time/);
    // the same name somewhere else that day isn't the same show; nor is a day read from a ticket seller's own listing
    expect(mergeDuplicates([read, { ...sold, venue: "Kay Meek Arts Centre" }]).merges).toEqual([]);
    expect(mergeDuplicates([{ ...read, id: "showpass:8", sourceName: "Showpass" }, { ...sold, id: "ticketmaster:7", sourceName: "Ticketmaster" }]).merges).toEqual([]);
  });
});
