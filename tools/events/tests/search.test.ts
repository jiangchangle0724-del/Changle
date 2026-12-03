// Searching What's On (src/search.ts): every word typed, in either language, the usual other
// language's word too, a Chinese word typed whole as the words it's made of.
import { describe, expect, it } from "vitest";
import { fold, haystack, matches, searchTerms } from "../src/search";
import type { PublicEvent } from "../src/types";

const base: PublicEvent = {
  id: "x",
  title: "",
  titleZh: null,
  summaryZh: null,
  summaryEn: null,
  start: "2026-12-05T10:00:00-07:00",
  end: null,
  allDay: false,
  timeTBD: false,
  status: "scheduled",
  venue: null,
  address: null,
  area: null,
  areaCheck: false,
  category: null,
  tags: [],
  priceMin: null,
  isFree: null,
  lang: "en",
  url: "https://example.com/e",
  imageUrl: null,
  sourceName: "Showpass",
  featured: false,
  updatedAt: "2026-12-02T13:00:00Z",
};
const text = (e: Partial<PublicEvent>) => haystack({ ...base, ...e });
const found = (q: string, e: Partial<PublicEvent>) => matches(text(e), searchTerms(q));

describe("searching (src/search.ts)", () => {
  it("folds case, accents and full-width letters; splits on spaces and commas of either width", () => {
    expect(fold("Noël ＪＡＺＺ")).toBe("noel jazz");
    expect(searchTerms("  Christmas  Market，免费、jazz jazz ")).toEqual(["christmas", "market", "免费", "jazz"]);
    expect(searchTerms("a b c d e f g h")).toHaveLength(6);
  });

  it("finds every word typed, in the names, what it is, the place, the kind, the area and the source", () => {
    const market = { title: "Shipyards Christmas Market", titleZh: "Shipyards 圣诞市集", venue: "The Shipyards", area: "north-shore" as const, category: "festivals" as const, sourceName: "Vancouver's North Shore Tourism" };
    expect(found("shipyards market", market)).toBe(true);
    expect(found("圣诞 北岸", market)).toBe(true);
    expect(found("节日", market)).toBe(true);
    expect(found("北岸旅游局", market)).toBe(true);
    expect(found("shipyards jazz", market)).toBe(false);
  });

  it("a word in one language finds its usual other, so an event with no Chinese yet is still found", () => {
    expect(found("圣诞", { title: "Canyon Lights Holiday Walk" })).toBe(true);
    expect(found("爵士", { title: "Jazz at the Cellar" })).toBe(true);
    expect(found("christmas", { title: "某某", titleZh: "圣诞音乐会" })).toBe(true);
    expect(found("免费", { title: "Storytime", isFree: true })).toBe(true);
    expect(found("免费", { title: "Storytime" })).toBe(false);
  });

  it("a Chinese word typed whole is looked for as the words it's made of", () => {
    expect(found("圣诞市集", { title: "Christmas Market" })).toBe(true);
    expect(found("圣诞灯展", { title: "Holiday Lights at VanDusen" })).toBe(true);
    expect(found("圣诞市集", { title: "Christmas Concert" })).toBe(false);
    // a word with nothing to be made of is looked for as typed
    expect(found("书法", { title: "春节书法课" })).toBe(true);
  });

  it("an event in Chinese is found by 中文", () => {
    expect(found("中文", { title: "Storytime", lang: "zh" })).toBe(true);
    expect(found("中文", { title: "Storytime" })).toBe(false);
  });
});
