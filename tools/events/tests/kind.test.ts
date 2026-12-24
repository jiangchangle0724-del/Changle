// A category from an event's own name (src/kind.ts), for the ones nobody gave one: the names are
// the published list's on 10 December 2026, where 42 events had no category.
import { describe, expect, it } from "vitest";
import { kindFromName, withName } from "../src/kind";
import { placeText } from "../src/quality";

describe("an event nobody gave a category", () => {
  it("gets the one its name says", () => {
    const said = (title: string) => kindFromName(title);
    expect(said("Happy Hour Comedy")).toBe("shows");
    expect(said("Student Showcase - Stand Up 3 Showcase")).toBe("shows");
    expect(said("That's Gay! Comedy")).toBe("shows");
    expect(said("Holiday Sing-Along")).toBe("shows");
    expect(said("Magic! at the Evergreen")).toBe("shows");
    expect(said("The Vancouver Rock Choir")).toBe("shows");
    expect(said("Vancouver Giants vs. Victoria Royals")).toBe("outdoors");
    expect(said("vs. Cowichan Valley Capitals")).toBe("outdoors");
    expect(said("home game #9... Dec 18, 2026 vs Richmond (rescheduled to this date)")).toBe("outdoors");
    expect(said("ALO CF PACIFIC CENTRE: ALO RUNNERS CLUB")).toBe("outdoors");
    expect(said("BADASS BITCHES ( 80'S TRIBUTE )")).toBe("concerts");
    expect(said("Uptown Merry Market")).toBe("festivals");
    expect(said("[Social] Holiday Season Dim Sum")).toBe("food");
    expect(said("Christmas Eve Buffet at the Pier")).toBe("food");
    expect(said("圣诞自助餐")).toBe("food");
    expect(said("Advanced Knitting & Crocheting Circle")).toBe("arts");
    expect(said("Chinese Couplets Study Club 對聯學會")).toBe("arts");
    expect(said("Reading Club - Bring whatever your reading!")).toBe("arts");
    expect(said("FREE English & Japanese Language Exchange Sunday")).toBe("social");
    expect(said("社会人限定日本人ミートアップ")).toBe("social");
    expect(said("Frog and Toad Puppet Show and Let's Sing for the Holidays")).toBe("family");
    // a show before a game's "vs", for children before everything
    expect(said("Bloodfeud: Stand-up vs Improv")).toBe("shows");
    expect(said("Family Board Game Night")).toBe("family");
    expect(said("周末亲子手工市集")).toBe("family");
    expect(said("圣诞市集")).toBe("festivals");
  });

  it("stays without when its name doesn't say: a class, a clinic, help, a bare name", () => {
    for (const title of [
      "Citizenship Preparation Workshop (In Person)",
      "Canada Revenue Agency & Service Canada: Drop-in Clinic",
      "Tech Help",
      "Smartphone Tips and Tricks",
      "Video Editing 102: Colour Grading and Effects",
      "Digitization Orientation",
      "Library Champions Project",
      "42nd Street",
      "TIME WARP",
      "Christmas At Fezziwig's",
      "Details To Follow: Office Holiday",
      "Winter Discovery Days",
    ])
      expect(kindFromName(title), title).toBeNull();
  });

  it("one that has a category keeps it, whatever its name says", () => {
    expect(withName("arts", "Swan Lake from the Paris Ballet")).toBe("arts");
    expect(withName("social", "Holiday Party with Live Music")).toBe("social");
    expect(withName("arts", "Family Art Workshop")).toBe("arts");
    expect(withName(null, "Holiday Party with Live Music")).toBe("concerts");
    expect(withName(null, "Tech Help")).toBeNull();
  });

  it("a story time filed elsewhere, by its source's labels or the AI, is for families; Steve's own choice stays", () => {
    expect(withName("arts", "Family Storytime", "ai")).toBe("family");
    expect(withName("arts", "Babytime", "ai")).toBe("family");
    // Richmond's library: its own labels read as 文化展览 (10 December 2026)
    expect(withName("arts", "Family Storytime", null)).toBe("family");
    expect(withName("arts", "Family Storytime", "steve")).toBe("arts");
    expect(withName("arts", "Author Talk: Stories of Food", "ai")).toBe("arts");
    expect(withName("arts", "Author Talk: Stories of Food", null)).toBe("arts");
  });
});

describe("a night out a seller files under food or the outdoors", () => {
  it("is what its name says (Eventbrite, 24 December 2026); a tasting, a buffet and a hike stay", () => {
    expect(withName("food", "VIP Thursdays FREE Entry Guest List", "rule")).toBe("nightlife");
    expect(withName("food", "The Real NYE COUNTDOWN Drag Show", "rule")).toBe("shows");
    expect(withName("food", "Karaoke Wednesdays at Mangos", "rule")).toBe("social");
    expect(withName("outdoors", "New Years Eve Cruise Party 2027", "rule")).toBe("nightlife");
    expect(withName("food", "Dinner with Santa – Christmas Dinner Cruise", "rule")).toBe("food");
    expect(withName("food", "Christmas Day Buffet", "rule")).toBe("food");
    expect(withName("outdoors", "Snowshoe & Stand-Up Comedy", "rule")).toBe("outdoors");
    // the AI read more than the name, and Steve chose
    expect(withName("food", "Karaoke & Hot Pot Night", "ai")).toBe("food");
    expect(withName("food", "Karaoke & Hot Pot Night", "steve")).toBe("food");
  });

  it("a jigsaw called jazz is no concert", () => {
    expect(kindFromName("Christmas Break Fun - Jigsaw Puzzle Jazz!")).toBe("social");
  });
});

describe("a venue or an address that names no place", () => {
  it("isn't shown: a dash, question marks, TBA", () => {
    expect(["-", "???", " — ", "TBA", "tbd", "N/A", "To be announced", "待定", "", null].map(placeText)).toEqual(Array(10).fill(null));
    expect(placeText("Stanley Park")).toBe("Stanley Park");
    expect(placeText("610 Pipeline Rd")).toBe("610 Pipeline Rd");
    expect(placeText("本那比中央公园")).toBe("本那比中央公园");
    expect(placeText("TBA Gallery")).toBe("TBA Gallery");
  });
});
