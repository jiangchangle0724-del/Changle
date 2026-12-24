// Things we add by hand: the lists a place is on, Steve's picks, and the checks on those files.
import assert from "node:assert/strict";
import { test } from "node:test";
import { badgesFor } from "../src/engine";
import { LISTS_FILE, PICKS_FILE, SINCE_FILE, checkLists, checkPicks, checkSince, curatedFor, normName, type ListsFile, type PicksFile, type SinceFile } from "../src/server/curated";

test("data files: lists.json, picks.json and since.json pass their own checks (CI fails a bad edit)", () => {
  assert.deepEqual(checkLists(LISTS_FILE), []);
  assert.deepEqual(checkPicks(PICKS_FILE), []);
  assert.deepEqual(checkSince(SINCE_FILE), []);
});

test("names: case, accents, branch suffixes and filler words don't stop a match", () => {
  assert.equal(normName("Kissa Tanto"), normName("KISSA TANTO Restaurant"));
  assert.equal(normName("Breka Bakery & Café - Davie"), normName("Breka Bakery and Cafe"));
  assert.equal(normName("St. Lawrence"), normName("St Lawrence Restaurant"));
  assert.equal(normName("Published on Main (Vancouver)"), normName("Published on Main"));
  assert.equal(normName("麒麟川菜 Kirin Sichuan"), normName("麒麟川菜 kirin sichuan"));
  assert.notEqual(normName("Anh and Chi"), normName("Chi"));
});

const lists: ListsFile = {
  updated: "2026-11-01",
  sources: { michelin: { zh: "米其林指南", en: "MICHELIN Guide", url: "https://guide.michelin.com/" } },
  places: [
    { name: "Kissa Tanto", awards: [{ source: "michelin", label: { zh: "米其林一星", en: "MICHELIN 1 Star" }, year: 2024, url: "https://guide.michelin.com/a" }, { source: "michelin", label: { zh: "米其林一星", en: "MICHELIN 1 Star" }, year: 2025, url: "https://guide.michelin.com/b" }] },
    { name: "Breka Bakery & Café", address: "855 Davie St", awards: [{ source: "michelin", label: { zh: "推荐", en: "Recommended" }, year: 2025, url: "https://guide.michelin.com/c" }] },
    { name: "Sea Harbour Seafood Restaurant", aliases: ["海港酒家"], address: "8888 River Rd", awards: [{ source: "michelin", label: { zh: "推荐", en: "Recommended" }, year: 2026, url: "https://guide.michelin.com/d" }] },
    { name: "iDen & QuanJuDe Beijing Duck House", aliases: ["全聚德"], address: "2808 Cambie St", awards: [{ source: "michelin", label: { zh: "米其林一星", en: "MICHELIN 1 Star" }, year: 2026, url: "https://guide.michelin.com/e" }] },
    { name: "Nook", address: "781 Denman St", awards: [{ source: "michelin", label: { zh: "推荐", en: "Recommended" }, year: 2026, url: "https://guide.michelin.com/f" }] },
  ],
};
const picks: PicksFile = {
  updated: "2026-11-01",
  places: [{ name: "Kissa Tanto", aliases: ["喫茶丹頭"], note: { zh: "意日融合，约会首选", en: "Italian-Japanese, a date-night favourite" }, by: "Steve", links: [{ platform: "小红书", url: "https://www.xiaohongshu.com/x" }] }],
};

test("matching: a listed place gets its badges (newest first) and the pick, by name or alias", () => {
  const k = curatedFor("Kissa Tanto", "263 E Pender St", { lists, picks });
  assert.deepEqual(k.badges?.map((b) => b.year), [2025, 2024]);
  assert.equal(k.recommend?.by, "Steve");
  assert.equal(curatedFor("喫茶丹頭", undefined, { lists, picks }).recommend?.note.en, "Italian-Japanese, a date-night favourite");
  assert.deepEqual(curatedFor("Some Other Place", undefined, { lists, picks }), {});
});

test("matching: an entry with an address only matches the branch at that street number", () => {
  assert.ok(curatedFor("Breka Bakery & Café - Davie", "855 Davie St, Vancouver", { lists, picks }).badges);
  assert.equal(curatedFor("Breka Bakery & Café - Bute", "818 Bute St, Vancouver", { lists, picks }).badges, undefined);
  // Without an address from Google we can't tell branches apart, so the name decides.
  assert.ok(curatedFor("Breka Bakery & Café", undefined, { lists, picks }).badges);
});

test("matching: Google's two-language names and unit numbers still find the listed branch", () => {
  // Unit before the street number, English and Chinese names together, or just the Chinese one.
  assert.ok(curatedFor("Sea Harbour Seafood Restaurant 海港酒家", "150-8888 River Rd, Richmond", { lists, picks }).badges);
  assert.ok(curatedFor("海港酒家", "8888 River Rd #150, Richmond", { lists, picks }).badges);
  assert.ok(curatedFor("全聚德北京烤鸭店", "2808 Cambie St, Vancouver", { lists, picks }).badges);
  assert.ok(curatedFor("Nook Denman", "781 Denman St, Vancouver", { lists, picks }).badges);
  // The longer-name match needs the same street number, and never applies to entries without an address.
  assert.equal(curatedFor("Sea Harbour Seafood Restaurant 海港酒家", "4000 No. 3 Rd, Richmond", { lists, picks }).badges, undefined);
  assert.equal(curatedFor("Nook Pizza", undefined, { lists, picks }).badges, undefined);
  assert.equal(curatedFor("Kissa Tanto Bar", "263 E Pender St", { lists, picks }).badges, undefined);
  // Whole words only: "Nook" isn't inside "Nookie".
  assert.equal(curatedFor("Nookie Burger", "781 Denman St", { lists, picks }).badges, undefined);
});

test("badges: one from each list before a second from the same list, four at most", () => {
  const many: ListsFile = {
    updated: "2026-11-11",
    sources: Object.fromEntries(["a", "b", "c", "d", "e"].map((x) => [x, { zh: x, en: x, url: "https://example.com/" }])),
    places: [
      {
        name: "Busy Place",
        awards: [
          { source: "a", label: { zh: "a1", en: "a1" }, year: 2026, url: "https://example.com/a1" },
          { source: "a", label: { zh: "a2", en: "a2" }, year: 2026, url: "https://example.com/a2" },
          { source: "b", label: { zh: "b", en: "b" }, year: 2026, url: "https://example.com/b" },
          { source: "c", label: { zh: "c", en: "c" }, year: 2024, url: "https://example.com/c" },
          { source: "d", label: { zh: "d", en: "d" }, year: 2025, url: "https://example.com/d" },
          { source: "e", label: { zh: "e", en: "e" }, year: 2023, url: "https://example.com/e" },
        ],
      },
    ],
  };
  const all = curatedFor("Busy Place", undefined, { lists: many }).badges;
  assert.deepEqual(all?.map((b) => b.label.en), ["a1", "b", "d", "c", "e", "a2"]);
  // A card shows four.
  assert.deepEqual(badgesFor(all, undefined).map((b) => b.label.en), ["a1", "b", "d", "c"]);
});

test("lists added 2026-11-11: OpenTable, enRoute, Yelp and the Chinese Restaurant Awards' Elite 30 Canada", () => {
  const en = (name: string, address?: string) => curatedFor(name, address).badges?.map((b) => b.label.en) ?? [];
  assert.ok(en("Dovetail", "1079 Mainland St, Vancouver").includes("OpenTable Top 100 Canada"));
  assert.ok(en("Sumibiyaki Arashi", "363 E Broadway, Vancouver").includes("OpenTable Top 100 Canada"), "on four lists: all four show");
  assert.ok(en("Nero Tondo", "1879 Powell St, Vancouver").includes("enRoute Best New Restaurants #6"));
  assert.ok(en("Manoush'eh", "620 Davie St, Vancouver").includes("Yelp Top 100 in Canada"));
  assert.ok(en("Golden Paramount Seafood Restaurant 金百樂海鮮酒家", "110-8111 Anderson Rd, Richmond").includes("Chinese Restaurant Awards Elite 30 Canada #16"));
  assert.ok(en("Long's Noodle House", "4731 Garden City Rd #140, Richmond").includes("Chinese Restaurant Awards Elite 30 Canada #21"));
  assert.ok(en("Bamboo Grove Restaurant", "6920 No. 3 Rd, Richmond").includes("Chinese Restaurant Awards Elite 30 Canada #6"));
  // Another place of the same name elsewhere isn't the listed one.
  assert.deepEqual(en("Bamboo Grove", "1234 Kingsway, Burnaby"), []);
  assert.deepEqual(en("Happy Noodle House", "8888 Main St, Vancouver"), []);
});

test("matching: every place in lists.json finds its own badges by its own name and address", () => {
  const missed = LISTS_FILE.places.filter((p) => !curatedFor(p.name, p.address).badges?.length).map((p) => p.name);
  assert.deepEqual(missed, []);
});

test("checks: missing sources, years, links and notes are caught", () => {
  const bad = checkLists({
    updated: "soon",
    sources: { michelin: { zh: "米其林", en: "MICHELIN", url: "http://insecure" } },
    places: [
      { name: "", awards: [] },
      { name: "A", awards: [{ source: "nope", label: { zh: "", en: "x" }, year: 1890, url: "ftp://x" }] },
      { name: "A", awards: [{ source: "michelin", label: { zh: "一星", en: "1 Star" }, url: "https://x" }] },
    ],
  });
  for (const want of ["updated", "source michelin", "name is missing", "at least one award", "unknown source", "label", "year", "https page", "listed twice"]) {
    assert.ok(bad.some((p) => p.includes(want)), `catches: ${want}\n${bad.join("\n")}`);
  }
  const badPicks = checkPicks({ updated: "2026-11-01", places: [{ name: "B", note: { zh: "很长".repeat(40), en: "ok" }, links: [{ platform: "", url: "http://x" }] }] });
  for (const want of ["one line", "platform", "https url"]) assert.ok(badPicks.some((p) => p.includes(want)), `catches: ${want}\n${badPicks.join("\n")}`);
});

test("lists for an occasion (2026-11-12): most romantic, private rooms, family-friendly, late night", () => {
  const of = (name: string, address?: string) => curatedFor(name, address).badges ?? [];
  const hys = of("Hy's Steakhouse & Cocktail Bar", "637 Hornby St, Vancouver");
  assert.deepEqual(hys.find((b) => b.occasions)?.occasions, ["date"]);
  assert.ok(of("Folietta", "1480 Nanaimo St, Vancouver").some((b) => b.occasions?.includes("business")));
  assert.ok(of("Tap & Barrel - Convention Centre", "1055 Canada Pl, Vancouver").some((b) => b.occasions?.includes("family")));
  assert.ok(of("Siegel's Bagels", "1883 Cornwall Ave, Vancouver").some((b) => b.occasions?.includes("latenight")), "24 hours: a late-night pick, not a business one");
  // Every occasion named in lists.json is a real one.
  assert.deepEqual(checkLists({ ...LISTS_FILE, places: [{ name: "X", awards: [{ source: "michelin", label: { zh: "x", en: "x" }, url: "https://x.example/", occasions: ["picnic"] }] }] }), ["places[0] X: occasions must be ids from occasion.ts"]);
});

test("since when (Steve, 2026-12-22: 「开业时间长的」): the year and its page go to the branch at that address only", () => {
  const since: SinceFile = {
    updated: "2026-12-24",
    places: [
      { name: "Golden Lantern", aliases: ["金灯笼"], address: "100 Example St", since: 1987, url: "https://example.com/since-1987" },
      { name: "Old Harbour Grill", since: 1962, url: "https://example.com/grill" },
    ],
  };
  const of = (name: string, address?: string) => curatedFor(name, address, { since }).since?.year;
  assert.deepEqual(curatedFor("Golden Lantern Seafood Restaurant 金灯笼海鲜酒家", "210-100 Example St, Vancouver", { since }).since, { year: 1987, url: "https://example.com/since-1987" });
  assert.equal(of("金灯笼海鲜酒家", "100 Example St, Vancouver"), 1987);
  assert.equal(of("Golden Lantern Seafood Restaurant", "8 Newer Rd, Richmond"), undefined, "a newer branch isn't as old");
  assert.equal(of("Old Harbour Grill", "5 Pier Rd, Vancouver"), 1962, "one of a kind: the name is enough");
  assert.equal(of("Old Harbour Grill House", "5 Pier Rd, Vancouver"), undefined);
});

test("checkSince: a place that isn't old yet, a year nobody could open in, no page that says so, the same one twice", () => {
  const bad = (places: unknown[]) => checkSince({ updated: "2026-12-24", places });
  assert.equal(bad([{ name: "A", since: 1990, url: "https://example.com/a" }]).length, 0);
  assert.match(bad([{ name: "A", since: 2015, url: "https://example.com/a" }])[0], /2006 or before/);
  assert.match(bad([{ name: "A", since: 87, url: "https://example.com/a" }])[0], /since must be a year/);
  assert.match(bad([{ name: "A", since: 1990 }])[0], /https page/);
  assert.match(bad([{ name: "A", since: 1990, url: "https://example.com/a" }, { name: "The A Restaurant", since: 1991, url: "https://example.com/b" }])[0], /listed twice/);
  assert.deepEqual(checkSince(null), ["since.json is not an object"]);
});
