// 演唱会, 舞台演出 and 电音夜店 (src/music.ts), and the two big rooms read for them: Harbour Event &
// Convention Centre's calendar and the PNE's (saved on 3 December 2026: tests/fixtures/music).
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import harbour from "./fixtures/music/harbour-2026-12-03.html?raw";
import pne from "./fixtures/music/pne-2026-12-03.ics?raw";
import { INSTRUCTIONS } from "../src/ai";
import { CATEGORY_LABEL, SOURCE_ZH } from "../src/labels";
import { withMusic } from "../src/music";
import { parseHarbour } from "../src/parsers/harbour";
import { LIVE_KEY, publish } from "../src/publish";
import { ensureSchema } from "../src/schema";
import { SOURCE_BY_ID } from "../src/sources";
import { storeEvents } from "../src/store";
import { fromVan } from "../src/time";
import { CATEGORIES } from "../src/types";
import type { NormalizedEvent, Published } from "../src/types";

describe("three kinds of music, one each", () => {
  it("ten categories: 演唱会 new, 舞台演出 and 电音夜店 renamed, in the menus' order", () => {
    expect(CATEGORIES).toEqual(["social", "concerts", "shows", "nightlife", "food", "outdoors", "arts", "festivals", "family", "career"]);
    expect(CATEGORY_LABEL.concerts).toEqual(["演唱会", "Concerts"]);
    expect(CATEGORY_LABEL.shows).toEqual(["舞台演出", "Stage Shows"]);
    expect(CATEGORY_LABEL.nightlife).toEqual(["电音夜店", "Clubs & EDM"]);
    expect(INSTRUCTIONS).toContain("concerts（演唱会：歌手、乐队、说唱、DJ 在台上的音乐演出");
    expect(INSTRUCTIONS).toContain("shows（舞台演出：戏剧、音乐剧、舞蹈、喜剧、魔术、古典音乐会、合唱、歌剧）");
    expect(INSTRUCTIONS).toContain("nightlife（电音夜店：夜店、DJ 之夜、电音、锐舞、派对、酒吧活动）");
  });

  it("what the sources call music: a concert; classical, choral or on a theatre's bill, a stage show; a club's night, 电音夜店", () => {
    // Ticketmaster's, 3 December 2026 (segment, genre, sub-genre)
    expect(withMusic("shows", "SYML: Beard Tour", ["Music", "Rock", "Alternative Rock"], "Commodore Ballroom", "2026-12-05T20:00:00-07:00")).toBe("concerts");
    expect(withMusic("shows", "Morgan Wallen", ["Music", "Country"], "BC Place", "2026-12-12T19:00:00-07:00")).toBe("concerts");
    expect(withMusic("concerts", "Vancouver Symphony: Holiday Pops", ["Music", "Classical"], "Orpheum Theatre", "2026-12-13T19:30:00-07:00")).toBe("shows");
    expect(withMusic("shows", "LDOC | The Calendar's Annual Christmas Party", ["Music", "Dance/Electronic"], "Celebrities Nightclub", "2026-12-07T22:00:00-07:00")).toBe("nightlife");
    // Showpass's
    expect(withMusic("shows", "Handel's Messiah", ["music", "arts_and_theatres"], "Orpheum Theatre", "2026-12-12T19:30:00-07:00")).toBe("shows");
    expect(withMusic("shows", "Vancouver Youth Choir presents All is Bright", ["community_and_culture", "family_friendly", "music"], "St. Andrew's-Wesley", "2026-12-05T14:30:00-07:00")).toBe("shows");
    expect(withMusic("nightlife", "PYRAMIDO AT AURA NIGHTCLUB (Dec 4)", ["fairs_and_festivals", "music", "other"], "Aura Nightclub", "2026-12-04T22:00:00-07:00")).toBe("nightlife");
    expect(withMusic("shows", "Neon Steve with Burchill at SUBculture Saturdays", ["film_media_and_entertainment", "music"], "The Red Room", "2026-12-05T22:30:00-07:00")).toBe("nightlife");
    expect(withMusic("concerts", "SIAAH", ["music"], "Monarca", "2026-12-04T21:30:00-07:00")).toBe("nightlife");
    expect(withMusic("shows", "Jazz at the Pearl", ["music"], "The Pearl", "2026-12-06T19:30:00-07:00")).toBe("concerts");
    // a matinee isn't a night out
    expect(withMusic("shows", "Sunday Matinee", ["music"], "Fox Cabaret", "2026-12-06T15:00:00-07:00")).toBe("concerts");
  });

  it("from 10 pm a night out anywhere, from 9 anywhere but an arena, a theatre or a hall: a band at a club at 8 is a concert", () => {
    // Ticketmaster's on 4 December 2026
    expect(withMusic("concerts", "Victoria Monét: Frequency Of Love Tour", ["Music", "R&B", "R&B"], "UBC - Doug Mitchell Thunderbird Sports Centre", "2026-12-12T21:00:00-07:00")).toBe("concerts");
    expect(withMusic("concerts", "WHY? with Kitty Ray", ["Music", "Hip-Hop/Rap"], "Fortune Sound Club", "2026-12-05T20:00:00-07:00")).toBe("concerts");
    expect(withMusic("concerts", "Ruby Haunt with VHS Ghost", ["Music", "Rock"], "The Fox Cabaret", "2026-12-11T20:00:00-07:00")).toBe("concerts");
    expect(withMusic("concerts", "Crush3d (Free RSVP)", ["Music", "Dance/Electronic"], "Fortune Sound Club", "2026-12-12T21:00:00-07:00")).toBe("nightlife");
    expect(withMusic("concerts", "The Emo Nightmare Before Christmas", ["Music", "Rock"], "Hollywood Theatre", "2026-12-12T22:00:00-07:00")).toBe("nightlife");
    expect(withMusic("concerts", "Charlie Shell", ["Music", "Dance/Electronic"], "Village Studios", "2026-12-04T21:00:00-07:00")).toBe("nightlife");
    // a singer and her band isn't an orchestra's concert; a youth orchestra's is
    expect(withMusic("shows", "Jann Arden and Her Holiday Orchestra", ["Music", "Pop"], "Orpheum Theatre", "2026-12-15T19:30:00-07:00")).toBe("concerts");
    expect(withMusic("concerts", "Vancouver Youth Orchestra: Winter Concert", ["Music", "Other"], "Orpheum Theatre", "2026-12-14T19:30:00-07:00")).toBe("shows");
  });

  it("a run of days isn't a night's music: a fair's or a season's 节日庆典, else 文化展览", () => {
    // Showpass's Astra Lumina, a night walk at Stanley Park from 8 November to New Year's Eve
    expect(withMusic("concerts", "Astra Lumina at Stanley Park", ["music", "film_media_and_entertainment", "hobbies_and_special_interests"], "Stanley Park", "2026-11-08T17:45:00-07:00", false, "2026-12-31T21:15:00-07:00")).toBe("arts");
    expect(withMusic("concerts", "Summer Sounds Weekend", ["music", "fairs_and_festivals"], "PNE", "2026-08-21T12:00:00-07:00", false, "2026-08-23T23:00:00-07:00")).toBe("festivals");
    // a club night that ends at 3 am is one night
    expect(withMusic("concerts", "PYRAMIDO", ["music"], "Aura Nightclub", "2026-12-04T22:00:00-07:00", false, "2026-12-05T03:00:00-07:00")).toBe("nightlife");
  });

  it("a concert classical or choral by its name is a stage show, whoever filed it", () => {
    // the AI's, 4 December 2026 (UBC's calendar, North Shore Tourism's words: no music label)
    expect(withMusic("concerts", "UBC Symphony Orchestra & Choirs", [], "Chan Centre for the Performing Arts", "2026-12-05T19:30:00-07:00")).toBe("shows");
    expect(withMusic("concerts", "Händel’s Messiah at Christ the Redeemer church in West Vancouver", [], "Christ the Redeemer", "2026-12-05", true)).toBe("shows");
    expect(withMusic("concerts", "A Classical Christmas", [], "Heritage Hall", "2026-12-09T19:30:00-07:00")).toBe("shows");
    expect(withMusic("concerts", "CCR TRIBUTE LIVE @ WINGS PORT MOODY!", [], "WINGS Restaurants & Pub", "2026-12-04T19:00:00-07:00")).toBe("concerts");
    expect(withMusic("concerts", "Jann Arden and Her Holiday Orchestra", [], "Orpheum Theatre", "2026-12-15T19:30:00-07:00")).toBe("concerts");
    // a jazz club's quartet isn't chamber music
    expect(withMusic("concerts", "Jennifer Hayes Quartet", [], "Frankie's Jazz Club", "2026-12-26T19:00:00-07:00")).toBe("concerts");
    expect(withMusic("concerts", "Borealis String Quartet", [], "Pyatt Hall", "2026-12-26T19:00:00-07:00")).toBe("shows");
  });

  it("leaves alone what the sources don't call music, and 求职就业 and 亲子家庭", () => {
    expect(withMusic("shows", "Matt Rogers: This Time It's Really Christmas", ["Arts & Theatre", "Comedy"], "Queen Elizabeth Theatre", "2026-12-05T20:00:00-07:00")).toBe("shows");
    expect(withMusic(null, "ALEX WANN", [], "Harbour Event & Convention Centre", "2026-12-11T22:00:00-07:00")).toBeNull();
    expect(withMusic("family", "Kids' Sing-Along", ["music", "family_friendly"], "Library", "2026-12-05T10:30:00-07:00")).toBe("family");
    expect(withMusic("career", "Music Industry Job Fair", ["music"], "Hall", "2026-12-05T10:30:00-07:00")).toBe("career");
  });
});

describe("Harbour Event & Convention Centre's calendar", () => {
  const w = { runId: "2026-12-03", fromMs: fromVan("2026-12-03"), toMs: fromVan("2026-12-17") };
  const events = parseHarbour(harbour, { source: "harbour", fromMs: w.fromMs });

  it("each card: its name, day and time, poster and Tixr page, at 760 Pacific Blvd", () => {
    expect(events).toHaveLength(25);
    expect(events[0]).toMatchObject({
      sourceEventId: "207063",
      url: "https://tixr.com/e/207063",
      title: "BFL 89",
      start: "2026-12-03T16:30:00-07:00",
      allDay: false,
      place: { name: "Harbour Event & Convention Centre", address: "760 Pacific Blvd", city: "Vancouver" },
      category: null,
    });
    expect(events[0].imageUrl).toMatch(/^https:\/\/cdn\.prod\.website-files\.com\/.+\.webp$/);
    expect(new Set(events.map((e) => e.sourceEventId)).size).toBe(25);
  });

  it("from 9 pm a club night; earlier, the AI's to say; January's are next year's", () => {
    expect(events.find((e) => e.title === "James Hype")).toMatchObject({ start: "2026-12-11T22:00:00-07:00", category: "nightlife" });
    expect(events.find((e) => e.title === "10 YEARS OF CRUCAST")).toMatchObject({ start: "2026-12-11T21:00:00-07:00", category: "nightlife" });
    expect(events.find((e) => e.title.startsWith("Emo Orchestra"))).toMatchObject({ start: "2026-12-05T17:00:00-07:00", category: null });
    expect(events.find((e) => e.title === "DJ MIE")!.start).toBe("2027-01-02T22:00:00-07:00");
    expect(events.filter((e) => e.category === "nightlife")).toHaveLength(20);
  });

  it("is a source: one page, kept in Greater Vancouver", async () => {
    const src = SOURCE_BY_ID.harbour;
    expect(src.request(0, {} as Env, w)).toBe("https://www.harbourconventioncentre.com/calendar");
    const { events: kept, more } = await src.parse(harbour, 0, w);
    expect(more).toBe(false);
    expect(kept).toHaveLength(25);
  });
});

describe("the PNE's calendar (iCal)", () => {
  const w = { runId: "2026-12-03", fromMs: fromVan("2026-12-03"), toMs: fromVan("2026-12-17") };

  it("asks from a date, two days a part; the fortnight's from an answer of 30 reaching past it", async () => {
    const src = SOURCE_BY_ID.pne;
    expect(src.request(0, {} as Env, w)).toBe("https://pne.ca/events/list/?ical=1&tribe-bar-date=2026-12-03");
    expect(src.request(1, {} as Env, w)).toBe("https://pne.ca/events/list/?ical=1&tribe-bar-date=2026-12-05");
    const { events, more } = await src.parse(pne, 0, w);
    expect(more).toBe(false);
    // all 30 kept (the run counts what's in the window), the fortnight's these
    expect(events).toHaveLength(30);
    expect(events.filter((e) => Date.parse(e.start) < w.toMs).map((e) => [e.title, e.start, e.place?.name])).toEqual([
      ["Vancouver Goldeneyes 2026-27 Season", "2026-12-05T13:00:00-07:00", "Pacific Coliseum"],
      ["Make It! The Handmade Revolution", "2026-12-10T17:00:00-07:00", "PNE Forum"],
      ["Vancouver Goldeneyes 2026-27 Season", "2026-12-12T19:00:00-07:00", "Pacific Coliseum"],
    ]);
    expect(SOURCE_ZH.PNE).toBe("PNE 太平洋国家展览会");
  });
});

describe("published in its kind", () => {
  const RUN = "2026-12-03";
  beforeEach(async () => {
    await env.CACHE.delete(LIVE_KEY);
    await ensureSchema(env.DB);
    for (const t of ["events", "venues", "fetch_log", "runs"]) await env.DB.prepare(`DELETE FROM ${t}`).run();
  });
  const ev = (n: number, title: string, venue: string, start: string, more: Partial<NormalizedEvent>): NormalizedEvent => ({
    source: "ticketmaster",
    sourceEventId: `m${n}`,
    url: `https://tm.example/${n}`,
    title,
    start,
    allDay: false,
    status: "scheduled",
    place: { name: venue, address: "800 Griffiths Way", city: "Vancouver" },
    online: false,
    ...more,
  });

  it("what was stored before (music as 演出音乐) is published as the concert, the club night or the stage show it is", async () => {
    await storeEvents(env.DB, RUN, [
      ev(1, "Big Star World Tour", "Rogers Arena", "2026-12-05T19:30:00-07:00", { sourceCategories: ["Music", "Pop"] }),
      ev(2, "Friday Night DJ", "Celebrities Nightclub", "2026-12-04T22:00:00-07:00", { sourceCategories: ["Music", "Dance/Electronic"] }),
      ev(3, "Holiday Pops", "Orpheum Theatre", "2026-12-06T19:30:00-07:00", { sourceCategories: ["Music", "Classical"] }),
      ev(4, "Comedy Night", "Rio Theatre", "2026-12-06T19:30:00-07:00", { sourceCategories: ["Arts & Theatre", "Comedy"] }),
    ]);
    // as the old rule stored them
    await env.DB.prepare("UPDATE events SET category = 'shows', category_by = 'rule'").run();
    await publish(env, RUN);
    const pub = (await env.CACHE.get<Published>(LIVE_KEY, "json"))!;
    expect(Object.fromEntries(pub.events.map((e) => [e.title, e.category]))).toEqual({
      "Big Star World Tour": "concerts",
      "Friday Night DJ": "nightlife",
      "Holiday Pops": "shows",
      "Comedy Night": "shows",
    });
  });
});
