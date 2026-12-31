// The last look before publishing (src/quality.ts): the passes and packages Showpass lists for months,
// a listing over a year, one with no name, a company's own party, held back; an end before its start dropped.
import { describe, expect, it } from "vitest";
import { gate, heldNote } from "../src/quality";
import type { PublicEvent } from "../src/types";

const base: PublicEvent = {
  id: "x", title: "", titleZh: null, summaryZh: null, summaryEn: null, start: "2026-12-05T10:00:00-07:00", end: null, allDay: false, timeTBD: false,
  status: "scheduled", venue: "Hall", address: null, area: "vancouver", areaCheck: false, category: null, tags: [], priceMin: null, isFree: null,
  lang: "en", url: "https://example.com/e", imageUrl: null, sourceName: "Showpass", featured: false, updatedAt: "2026-12-03T13:01:00Z",
};
const ev = (id: string, title: string, start: string, end: string | null = null): PublicEvent => ({ ...base, id, title, start, end });

describe("the last look before publishing", () => {
  it("holds back what's sold, not gone to, and what can't be one event; keeps the seasons that are outings", () => {
    const { events, held } = gate([
      // Showpass's on 3 December 2026
      ev("p1", "6 Ticket Flex Pack - 2026-2027 Season", "2026-09-19T19:00:00-07:00", "2027-04-01T22:00:00-07:00"),
      ev("p2", "ALL SPORTS PASS 2026-27 - All games, all access, all season", "2026-10-08T19:00:00-07:00", "2027-04-01T22:00:00-07:00"),
      ev("p3", "Richmond Sockeyes Season Packages", "2026-09-10T19:00:00-07:00", "2027-02-25T22:00:00-07:00"),
      ev("p4", "Ballet Vancouver’s 2026/27 Season", "2026-09-11T19:00:00-07:00", "2027-05-10T22:00:00-07:00"),
      ev("p5", "Cozy Christmas Pack", "2026-09-19T19:00:00-07:00", "2027-04-01T22:00:00-07:00"),
      ev("y1", "Candlelight Valentine's Day: Classical Romance at Christ Church Cathedral", "2025-02-14T20:45:00-08:00", "2027-02-13T22:45:00-07:00"),
      ev("n1", " – ", "2026-12-05T10:00:00-07:00"),
      // TicketWeb's on 4 December 2026: a company's party for its team and their guests
      ev("o1", "BP Holiday Mixer 2026 (TEAM)", "2026-12-14T19:00:00-07:00"),
      ev("o2", "BP Holiday Mixer 2026 (GUESTS)", "2026-12-14T19:00:00-07:00"),
      // kept: the season of lights, the market, a pass for one evening, a show tonight
      ev("k1", "VANDUSEN FESTIVAL OF LIGHTS", "2026-12-02T16:00:00-07:00", "2027-01-03T22:00:00-07:00"),
      ev("k2", "Vancouver Christmas Market 2026", "2026-11-21", "2026-12-24"),
      ev("k3", "Holiday Lights Pass: Opening Night", "2026-12-05T17:00:00-07:00", "2026-12-05T21:00:00-07:00"),
      ev("k4", "温哥华加人队对阵卡尔加里火焰队", "2026-12-05T19:00:00-07:00", "2026-12-05T22:00:00-07:00"),
      ev("k5", "Team Trivia Night (Guests Welcome)", "2026-12-05T19:00:00-07:00"),
      ev("k6", "Ugly Sweater Party for Teams", "2026-12-05T19:00:00-07:00"),
      // an end before its start: kept, the end dropped
      ev("e1", "Jazz Night", "2026-12-05T20:00:00-07:00", "2026-12-05T18:00:00-07:00"),
    ]);
    expect(events.map((e) => e.id)).toEqual(["k1", "k2", "k3", "k4", "k5", "k6", "e1"]);
    expect(events.find((e) => e.id === "e1")!.end).toBeNull();
    expect(held).toEqual({ noName: 1, overAYear: 1, pass: 5, own: 2, adult: 0, online: 0, trial: 0, shut: 0, council: 0, run: 0, endDropped: 1 });
    expect(heldNote(held)).toBe("held back 9: 5 passes or packages, 1 over a year, 1 with no name, 2 for a company's own people; 1 end before its start dropped");
  });

  it("no strip night whoever lists it, and nothing on a screen", () => {
    const start = "2026-12-26T21:00:00-07:00";
    const { events, held } = gate([
      ev("a1", "RENT CHEQUE - AMATEUR STRIP NIGHT", start),
      ev("a2", "FUNHOUSE - Kinky Circus", start),
      { ...ev("o1", "2026 Digital Festival", start), venue: "Virtual event" },
      { ...ev("o2", "Literature Club for Seniors", start), venue: "Online" },
      ev("t1", "Samantha Test prepub vis edit 09-Apr", start),
      ev("k1", "Kinky Boots", start),
      ev("k5", "Test Pattern: An Evening of Improv", start),
      ev("k2", "The Cheesecake Burlesque Revue", start),
      ev("k3", "Comic Strip Show and Tell", start),
      { ...ev("k4", "Virtual Reality Night", start), venue: "Virtual Reality Lounge" },
    ]);
    expect(events.map((e) => e.id)).toEqual(["k1", "k5", "k2", "k3", "k4"]);
    expect(heldNote(held)).toBe("held back 5: 2 not for everyone, 2 online, 1 a seller's test");
  });

  it("a library's class by Zoom isn't somewhere to go; a career talk stays, said to be online (26 December 2026)", () => {
    const start = "2027-01-08T11:00:00-07:00";
    const { events, held } = gate([
      { ...ev("v1", "Family Storytime Online", start), venue: null, online: true, category: "family" },
      { ...ev("v2", "English Corner (virtual) — January 2027", start), venue: "North Vancouver City Library", address: "120 West 14th Street", category: "social" },
      { ...ev("c1", "Pathway to Becoming a Nurse in BC (in Mandarin) 卑诗省护士职业入行指南（国语）", start), venue: null, online: true, category: "career", lang: "zh" },
      { ...ev("c2", "Resume Clinic (online)", start), venue: "Newton Branch", address: "13795 70 Avenue", category: "career", lat: 49.13, lon: -122.84 },
      { ...ev("k1", "Stay Safe Online", start), venue: "Newton Branch" },
      { ...ev("k2", "Resume Clinic", start), venue: "Newton Branch", category: "career" },
    ]);
    expect(events.map((e) => [e.id, e.venue, e.online])).toEqual([["c1", null, true], ["c2", null, true], ["k1", "Newton Branch", undefined], ["k2", "Newton Branch", undefined]]);
    expect(events[1]).toMatchObject({ address: null, lat: undefined, lon: undefined });
    expect(heldNote(held)).toBe("held back 2: 2 online");
  });

  it("a circle that meets at a library every Friday doesn't on Christmas Day", () => {
    const at = (id: string, day: string, venue: string, end: string | null = null) => ({ ...ev(id, "English Conversation Circle", `${day}T13:30:00-07:00`, end), venue });
    const { events, held } = gate([
      at("s1", "2026-12-25", "New Westminster Public Library"),
      at("s2", "2027-01-01", "New Westminster Public Library"),
      at("k1", "2026-12-29", "New Westminster Public Library"),
      at("k2", "2026-12-25", "Waves Coffee House"),
      // an exhibition that opens that week is on for the others
      at("k3", "2026-12-26", "Central Library", "2027-01-15T17:00:00-07:00"),
    ]);
    expect(events.map((e) => e.id)).toEqual(["k1", "k2", "k3"]);
    expect(heldNote(held)).toBe("held back 2: 2 at a library that's shut that day");
  });

  it("a stage show's run of weeks by its first and last day isn't on every day between (Showpass's Sleeping Beauty, 30 December 2026)", () => {
    const run = (id: string, title: string, start: string, end: string, category: PublicEvent["category"]) => ({ ...ev(id, title, start, end), category });
    const { events, held } = gate([
      run("showpass-season:1579719", "Ballet of Lights: Sleeping Beauty in a Sparkling Show", "2026-12-12T17:00:00-07:00", "2027-02-13T19:30:00-07:00", "shows"),
      // the theatre's own evening; lights, a dinner cruise and a festival of three days; a museum's exhibition
      run("michael-j-fox-theatre:x@2027-01-10", "Kzemos Events presents Ballet of Lights: Sleeping Beauty", "2027-01-10", "2027-01-10", "shows"),
      run("showpass-season:1", "Astra Lumina at Stanley Park", "2026-11-08T17:45:00-07:00", "2026-12-31T21:15:00-07:00", "arts"),
      run("showpass-season:2", "Dinner with Santa – Christmas Dinner Cruise", "2026-12-04", "2027-02-02", "food"),
      run("showpass-season:3", "Vancouver Tattoo & Arts Festival 2027", "2027-01-08T17:00:00-07:00", "2027-01-10T19:00:00-07:00", "shows"),
    ]);
    expect(events.map((e) => e.id)).toEqual(["michael-j-fox-theatre:x@2027-01-10", "showpass-season:1", "showpass-season:2", "showpass-season:3"]);
    expect(heldNote(held)).toBe("held back 1: 1 a show's run without its days");
  });

  it("a council's own meeting isn't an outing", () => {
    const { events, held } = gate([ev("s1", "Regular Council Meeting - Public Hearing", "2027-01-11"), ev("s2", "Parks Committee Meeting", "2027-01-12"), ev("k1", "Toastmasters Meeting", "2027-01-12"), ev("k2", "Youth Council Trivia Night", "2027-01-12")]);
    expect(events.map((e) => e.id)).toEqual(["k1", "k2"]);
    expect(heldNote(held)).toBe("held back 2: 2 a council's own meeting");
  });

  it("an end that is the start says nothing (Evergreen's \"19:00 to 19:00\")", () => {
    const at = "2027-01-09T19:00:00-07:00";
    const { events, held } = gate([ev("e", "Tilden Webb & Jodi Proznick: Piano & Bass", at, at), { ...ev("d", "ARTsBirthday", "2027-01-10", "2027-01-10"), allDay: true }]);
    expect(events.map((e) => e.end)).toEqual([null, "2027-01-10"]);
    expect(heldNote(held)).toBeNull();
  });

  it("says nothing when nothing was held back", () => {
    const { events, held } = gate([ev("k", "Jazz Night", "2026-12-05T20:00:00-07:00", "2026-12-05T23:00:00-07:00")]);
    expect(events).toHaveLength(1);
    expect(heldNote(held)).toBeNull();
    expect(heldNote({ noName: 0, overAYear: 2, pass: 1, own: 0, adult: 0, online: 0, trial: 0, shut: 0, council: 0, run: 0, endDropped: 2 })).toBe("held back 3: 1 pass or package, 2 over a year; 2 ends before their starts dropped");
  });
});
