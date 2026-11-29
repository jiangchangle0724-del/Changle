// The venues' own calendars on The Events Calendar (src/parsers/tribe.ts) and the City of Coquitlam's
// on CivicPlus (src/parsers/civicplus.ts), read from their answers of 29 November 2026.
import { describe, expect, it } from "vitest";
import danceCentre from "./fixtures/tribe/dance-centre-2026-11-29.json?raw";
import evergreen from "./fixtures/tribe/evergreen-2026-11-29.json?raw";
import roundhouse from "./fixtures/tribe/roundhouse-2026-11-29.json?raw";
import coquitlam from "./fixtures/ical/coquitlam-2026-11-29.ics?raw";
import { civicPlusText } from "../src/parsers/civicplus";
import { SOURCE_BY_ID } from "../src/sources";
import { fromVan } from "../src/time";

const w = { runId: "2026-11-29", fromMs: fromVan("2026-11-29"), toMs: fromVan("2026-12-13") };
const read = async (id: string, raw: string) => (await SOURCE_BY_ID[id].parse(raw, 0, w)).events;

describe("a venue's own calendar (The Events Calendar)", () => {
  it("asks for the fortnight by date, 50 a page", () => {
    expect(SOURCE_BY_ID.roundhouse.request(1, {} as Env, w)).toBe("https://www.roundhouse.ca/wp-json/tribe/events/v1/events?per_page=50&start_date=2026-11-29&end_date=2026-12-12&page=2");
  });

  it("reads the site's own wall time (its UTC is by the old rules), the price, the place and the picture", async () => {
    const market = (await read("roundhouse", roundhouse)).find((e) => e.title === "Portobello West Holiday Market")!;
    expect(market).toMatchObject({
      start: "2026-11-29T10:00:00-07:00",
      end: "2026-11-29T17:00:00-07:00",
      priceMin: 5,
      isFree: false,
      place: { name: "Roundhouse Arts & Recreation Centre", address: "181 Roundhouse Mews", city: "Vancouver", postalCode: "V6Z 2W3" },
      sourceCategories: ["Holiday Season", "Market"],
      url: "https://www.roundhouse.ca/event/portobello-west-holiday-market/2026-11-29/",
    });
    expect(market.imageUrl).toMatch(/^https:\/\/www\.roundhouse\.ca\/wp-content\/uploads\//);
    expect((await read("roundhouse", roundhouse)).find((e) => e.title === "COMIC MAKER MEET-UP")).toMatchObject({ priceMin: 0, isFree: true });
  });

  it("at Evergreen (one building) an event naming no place is there, a room is one of its", async () => {
    const events = await read("evergreen", evergreen);
    expect(events.find((e) => e.title === "Music Series: Sultans of String")?.place).toEqual({ name: "Evergreen Cultural Centre", address: "1205 Pinetree Way", city: "Coquitlam", postalCode: "V3B 7Y3" });
    expect(events.find((e) => e.title === "Life Drawing Artist Sessions 2026")?.place).toMatchObject({ name: "Evergreen Cultural Centre · Studio D", city: "Coquitlam" });
    expect(events).toHaveLength(22);
  });

  it("The Dance Centre's calendar is the dance community's: only what names a place is kept, nothing assumed", async () => {
    const events = await read("dance-centre", danceCentre);
    expect(JSON.parse(danceCentre).events).toHaveLength(29);
    expect(events.map((e) => e.title)).toEqual(["VBS Showcase 2026", "Aanmitaagzi", "Raven Spirit Dance | Vanguardia Dance Projects & Aanmitaagzi"]);
  });

  it("refuses an answer that isn't the calendar's", () => {
    expect(() => SOURCE_BY_ID.roundhouse.parse("<html>maintenance</html>", 0, w)).toThrow();
    expect(() => SOURCE_BY_ID.roundhouse.parse('{"code":"rest_no_route"}', 0, w)).toThrow("not The Events Calendar's events");
  });
});

describe("the City of Coquitlam's calendar (CivicPlus)", () => {
  it("reads its times as the city's (written in California's zone), its places apart, each event's own page", async () => {
    const events = (await read("coquitlam", coquitlam)).filter((e) => Date.parse(e.start) < w.toMs);
    expect(events.map((e) => [e.title, e.start, e.place?.name, e.place?.city, e.url]).sort()).toEqual([
      ["Coquitlam RCMP Cram the Cruiser", "2026-12-05T12:00:00-07:00", "Real Canadian Superstore", "Coquitlam", "https://www.coquitlam.ca/calendar.aspx?EID=3035"],
      ["Dogwood Drama Performances", "2026-11-29T13:30:00-07:00", "Dogwood Pavilion", "Coquitlam", "https://www.coquitlam.ca/calendar.aspx?EID=3024"],
      ["Dogwood Drama Performances", "2026-11-30T13:30:00-07:00", "Dogwood Pavilion", "Coquitlam", "https://www.coquitlam.ca/calendar.aspx?EID=3025"],
      ["Dogwood Drama Performances", "2026-12-01T14:30:00-07:00", "Dogwood Pavilion", "Coquitlam", "https://www.coquitlam.ca/calendar.aspx?EID=3026"],
      ["Grand Menorah Lighting in Spirit Square", "2026-12-08T17:30:00-07:00", "Spirit Square", "Coquitlam", "https://www.coquitlam.ca/calendar.aspx?EID=3031"],
    ]);
    expect(events.every((e) => e.description === null)).toBe(true);
  });

  it("gives LOCATION its commas: the name, the street, the city", () => {
    expect(civicPlusText("LOCATION: - Place des Arts 1120 Brunette Avenue Coquitlam BC V3K 1G2\r\n")).toBe("LOCATION:Place des Arts, 1120 Brunette Avenue, Coquitlam, BC V3K 1G2\r\n");
    expect(civicPlusText("LOCATION: - Various locations across the City    \r\n")).toBe("LOCATION:Various locations across the City\r\n");
  });
});
