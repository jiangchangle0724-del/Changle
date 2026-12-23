// Which Google searches one pick runs (searchPlan): after round 1, the cuisines people liked and more
// of the area than the same 40 places, never more than four searches, and only place types Google
// takes in a search.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CUISINES, MENU, NEIGHBOURHOODS, OCCASION_IDS, OCCASION_TYPES, PAGE, RANGES, SEARCHES_PER_PICK, areaOf, digPlan, distanceMeters, excludedFor, furtherSearch, guessCuisine, halves, leadOf, nextOf, searchPlan, vancouverMs, type Box, type CuisineId, type RangeId, type SearchCall } from "../src/engine";

const mall = areaOf("Burnaby Metrotown")!;
/** A phone near the mall: a point, not an area. */
const metrotown = { lat: mall.lat, lng: mall.lng };
const middle = metrotown;
const ranges = (Object.keys(RANGES) as RangeId[]).filter((r) => r !== "area");
const likedSets: CuisineId[][] = [[], ["hotpot"], ["sichuan", "shanghai", "northern", "hk_cafe"], ["hotpot", "kbbq", "ramen", "japanese", "italian"], [...MENU]];

/**
 * The food types in Google's Table A (the ones a search may name), from
 * developers.google.com/maps/documentation/places/web-service/place-types, read 2026-11-05 and
 * 2026-11-11. Only the ones this tool might use; sichuan_restaurant, shanghainese_restaurant,
 * hong_kong_style_cafe and singaporean_restaurant are NOT in it (those get a Text Search).
 */
const TABLE_A = new Set([
  "restaurant",
  "chinese_restaurant", "cantonese_restaurant", "dim_sum_restaurant", "hot_pot_restaurant", "taiwanese_restaurant", "chinese_noodle_restaurant", "dumpling_restaurant",
  "japanese_restaurant", "sushi_restaurant", "ramen_restaurant", "japanese_izakaya_restaurant", "japanese_curry_restaurant", "tonkatsu_restaurant", "yakiniku_restaurant", "yakitori_restaurant",
  "korean_restaurant", "korean_barbecue_restaurant",
  "vietnamese_restaurant", "thai_restaurant", "indian_restaurant", "north_indian_restaurant", "south_indian_restaurant", "pakistani_restaurant", "indonesian_restaurant", "malaysian_restaurant", "filipino_restaurant",
  "italian_restaurant", "pizza_restaurant", "mexican_restaurant", "latin_american_restaurant", "taco_restaurant", "american_restaurant", "hamburger_restaurant", "bar_and_grill", "steak_house", "french_restaurant",
  "spanish_restaurant", "tapas_restaurant", "bistro", "barbecue_restaurant", "seafood_restaurant", "mediterranean_restaurant", "middle_eastern_restaurant", "greek_restaurant", "lebanese_restaurant", "turkish_restaurant",
  "persian_restaurant", "brunch_restaurant", "breakfast_restaurant", "vegetarian_restaurant", "vegan_restaurant", "cafe", "coffee_shop", "dessert_restaurant",
  // For the occasions (read 2026-11-12): their own searches, and the kinds of place they leave out.
  "fine_dining_restaurant", "oyster_bar_restaurant", "wine_bar", "family_restaurant", "buffet_restaurant", "diner", "gastropub", "brewpub", "pub", "irish_pub",
  "sports_bar", "night_club", "cocktail_bar", "lounge_bar", "hookah_bar", "beer_garden", "brewery", "winery", "bar", "brazilian_restaurant", "noodle_shop",
  "soup_restaurant", "chicken_wings_restaurant", "coffee_stand", "coffee_roastery", "cat_cafe", "dog_cafe", "tea_house", "bakery", "cake_shop", "pastry_shop",
  "dessert_shop", "ice_cream_shop", "donut_shop", "juice_shop", "acai_shop", "candy_store", "chocolate_shop", "confectionery", "fast_food_restaurant", "food_court",
  "sandwich_shop", "deli", "meal_takeaway", "meal_delivery", "pizza_delivery", "cafeteria", "snack_bar", "hot_dog_stand", "hot_dog_restaurant", "salad_shop", "bagel_shop",
]);

/** Tomorrow-ish at 18:30 and at noon in Vancouver: a dinner and a lunch. */
const DINNER = vancouverMs({ y: 2026, m: 11, d: 13 }, 18 * 60 + 30);
const LUNCH = vancouverMs({ y: 2026, m: 11, d: 13 }, 12 * 60);
const LATE = vancouverMs({ y: 2026, m: 12, d: 21 }, 23 * 60 + 16);

const inside = (outer: { center: { lat: number; lng: number }; radius: number }, inner: { center: { lat: number; lng: number }; radius: number }) =>
  distanceMeters(outer.center, inner.center) + inner.radius <= outer.radius + 1;

test("plan: with nothing liked, a short walk asks the circle twice, most popular and nearest, as before", () => {
  for (const range of ["walk5", "walk10"] as const) {
    const plan = searchPlan(metrotown, range);
    assert.deepEqual(plan.map((c) => c.rank), ["POPULARITY", "DISTANCE"]);
    for (const c of plan) assert.deepEqual(c, { center: middle, radius: RANGES[range].meters, rank: c.rank, types: ["restaurant"] });
  }
});

/** The menu's groups, each liked at one tap. */
const chinese = MENU.filter((c) => CUISINES[c].group === "chinese");
const asian = MENU.filter((c) => CUISINES[c].group === "asian");
/** What a plan asks for, in a word each: its words, or its first type. */
const said = (plan: SearchCall[]) => plan.map((c) => c.text ?? c.types![0]);
const inArea = (label: string, liked: CuisineId[] = [], more = {}) => searchPlan({ lat: 0, lng: 0, label }, "area", { liked, ...more }, () => 0.3);

test("plan: never more than four searches; with something wanted, at most the last is for anything else", () => {
  for (const range of [...ranges, "area"] as RangeId[]) {
    for (const liked of [...likedSets, chinese, asian, [...chinese, "kbbq" as const]]) {
      const plan = range === "area" ? inArea("Richmond", liked) : searchPlan(metrotown, range, { liked }, () => 0.3);
      const where = `${range} ${liked}`;
      assert.ok(plan.length >= 2 && plan.length <= SEARCHES_PER_PICK, `${where}: ${plan.length}`);
      for (const c of plan) assert.ok(!!c.types !== !!c.text, "a Nearby Search by types or a Text Search by words");
      if (!liked.length) {
        assert.ok(!plan.some((c) => c.spare));
        continue;
      }
      // (Steve, 2026-12-21: the rest are for what they want.)
      assert.ok(plan.every((c, i) => (c.spare ? i === plan.length - 1 : c.foods?.length)), where);
      // Every food they like is asked for by one of them.
      for (const c of liked) assert.ok(plan.some((x) => x.foods?.includes(c)), `${where}: ${c}`);
      if (range !== "area" && plan.at(-1)!.spare) assert.deepEqual(plan.at(-1), { center: middle, radius: RANGES[range].meters, rank: "POPULARITY", types: ["restaurant"], spare: true });
    }
  }
});

test("plan: a city is asked by words, held to its own edges: the circle around West Vancouver is full of downtown (Steve, 2026-12-22)", () => {
  const west = areaOf("West Vancouver")!;
  const plan = inArea("West Vancouver", chinese);
  assert.deepEqual(said(plan), ["Chinese restaurant", "hot pot", "cantonese_restaurant", "restaurant"]);
  for (const c of plan) assert.deepEqual(c.box, c.text ? west.box : undefined);
  assert.ok(plan[2].types!.includes("hot_pot_restaurant") && plan[2].types!.includes("chinese_restaurant"), "the most popular of all of it in the circle too");
  assert.deepEqual(said(inArea("Richmond", ["hotpot"])), ["hot pot", "hot_pot_restaurant", "restaurant"]);
  assert.deepEqual(said(inArea("Richmond", ["sichuan"])), ["Sichuan restaurant", "川菜", "restaurant"]);
  assert.deepEqual(said(inArea("Richmond", asian)), ["Japanese, Ramen or Izakaya restaurant", "Korean or Korean BBQ restaurant", "Vietnamese, Thai, Filipino, Malaysian or Indian restaurant", "restaurant"]);
  // Nothing in particular: the most popular around, and whatever is inside.
  assert.deepEqual(inArea("West Vancouver").map((c) => [c.text ?? c.types!.join(), !!c.box]), [["restaurant", false], ["restaurant", true]]);
  // A neighbourhood is a circle: by type, as for a phone's own position.
  assert.deepEqual(said(inArea("Downtown", chinese)), ["cantonese_restaurant", "hot_pot_restaurant", "Chinese restaurant", "restaurant"]);
});

test("more of it: a search that came back full goes on to its next page; by types, to the same foods by words", () => {
  const [words, , types, rest] = inArea("Richmond", chinese);
  assert.deepEqual(nextOf(words, { places: PAGE, token: "next" }), { ...words, page: "next" });
  assert.equal(nextOf(words, { places: PAGE }), undefined, "Google says that was all");
  assert.equal(nextOf(types, { places: 12 }), undefined);
  assert.deepEqual([nextOf(types, { places: PAGE })?.text, nextOf(types, { places: PAGE })?.types], ["Chinese restaurant", undefined]);
  assert.equal(nextOf(searchPlan(metrotown, "walk10", { liked: ["kbbq"] })[0], { places: PAGE })?.text, "Korean BBQ");
  assert.equal(nextOf(rest, { places: PAGE, token: "next" })?.page, "next", "with nothing wanted, whatever is there");
  // What is left for 接着找 has nothing of Google's in it.
  assert.deepEqual(leadOf({ ...words, page: "next" }), { text: "Chinese restaurant", box: areaOf("Richmond")!.box, foods: chinese.filter((c) => c !== "hotpot") });
});

test("more of it: a part of the area in two, where the places are; one lead takes four parts, more take two each", () => {
  const box: Box = [49.1, -123.23, 49.2, -122.95];
  // Most of them along No. 3 Road.
  const known = Array.from({ length: 40 }, (_, i) => ({ lat: 49.16 + i * 0.0008, lng: -123.14 + (i % 5) * 0.001 }));
  const [west, east] = halves(box, known);
  const has = (b: Box) => known.filter((p) => p.lng >= b[1] && p.lng < b[3]).length;
  assert.ok(has(west) >= 12 && has(east) >= 12, `${has(west)} and ${has(east)}`);
  assert.deepEqual([west[0], west[1], east[3], east[2], west[3]], [box[0], box[1], box[3], box[2], east[1]], "they meet, and cover it");
  assert.deepEqual(halves(box, []).map((b) => b[3] - b[1]).map((x) => Math.round(x * 1000)), [140, 140], "nothing known: the middle");
  const lead = (text: string) => ({ text, box });
  const one = digPlan([lead("Chinese restaurant")], known);
  assert.equal(one.calls.length, SEARCHES_PER_PICK);
  assert.equal(one.later.length, 0);
  assert.ok(one.calls.every((c) => c.text === "Chinese restaurant" && c.box && !c.page));
  const three = digPlan([lead("a"), lead("b"), lead("c")], known);
  assert.deepEqual(three.calls.map((c) => c.text), ["a", "a", "b", "b"]);
  assert.deepEqual(three.later.map((l) => l.text), ["c"]);
});

test("plan: what's wanted is searched for over the whole circle, most liked first; one or two things a second way too", () => {
  const circle = { center: middle, radius: 800, rank: "POPULARITY" as const };
  assert.deepEqual(searchPlan(metrotown, "walk10", { liked: ["sichuan"] }), [
    { ...circle, text: "Sichuan restaurant", foods: ["sichuan"] },
    { ...circle, text: "川菜", foods: ["sichuan"] },
    { ...circle, types: ["restaurant"], spare: true },
  ]);
  assert.deepEqual(searchPlan(metrotown, "walk10", { liked: ["hotpot", "sichuan"] }).map((c) => c.text ?? c.types?.join()), ["hot_pot_restaurant", "Sichuan restaurant", "火锅", "restaurant"]);
  // The words someone typed come first; only a cuisine's name, they are what its own searches ask (2026-12-23).
  assert.deepEqual(searchPlan(metrotown, "walk10", { liked: ["sichuan"], words: "酸菜鱼" }).map((c) => [c.text ?? c.types?.join(), !!c.words]), [["酸菜鱼", true], ["Sichuan restaurant", false], ["川菜", false], ["restaurant", false]]);
  assert.deepEqual(searchPlan(metrotown, "walk10", { liked: ["sichuan"], words: "川菜" }).map((c) => [c.text ?? c.types?.join(), !!c.words]), [["Sichuan restaurant", false], ["川菜", false], ["restaurant", false]]);
  assert.deepEqual(searchPlan(metrotown, "walk10", { words: "小龙虾" }).map((c) => c.text ?? c.types?.join()), ["小龙虾", "restaurant"]);
});

test("plan: 自助 and 烤肉 together are one thing to search for, held to Richmond's edges (Steve, 2026-12-21)", () => {
  const richmond = areaOf("Richmond")!;
  const plan = searchPlan({ lat: 0, lng: 0, label: "Richmond" }, "area", { liked: ["ayce", "kbbq"], words: "自助烤肉", occasion: "friends", at: DINNER });
  assert.deepEqual(said(plan), ["自助烤肉", "all you can eat Korean BBQ", "Korean BBQ", "restaurant"]);
  for (const c of plan) {
    assert.deepEqual([c.center, c.radius], [{ lat: richmond.lat, lng: richmond.lng }, richmond.radius], "around the area's own middle");
    assert.deepEqual(c.box, richmond.box);
  }
  // Next to a whole group of the menu, 自助 is one more kind of place.
  const west = MENU.filter((c) => CUISINES[c].group === "west");
  assert.deepEqual(said(inArea("Richmond", west)), ["Italian, French, Greek or Middle Eastern restaurant", "Mexican, American, Steak or Seafood restaurant", "Vegetarian, Brunch or Café restaurant", "all you can eat"]);
  assert.deepEqual(searchPlan(metrotown, "drive10", { liked: ["ayce"] }).map((c) => c.text ?? c.types?.join()), ["all you can eat", "自助餐 放题", "restaurant"]);
});

test("plan: late at night, everything else around is asked for by what's still open (Steve, 2026-12-21)", () => {
  const plan = searchPlan(metrotown, "drive15", { liked: ["sichuan"], at: LATE, now: true });
  assert.deepEqual(plan.at(-1), { center: middle, radius: RANGES.drive15.meters, rank: "POPULARITY", text: "restaurant", openNow: true });
  assert.ok(plan.slice(0, -1).every((c) => !c.openNow && !c.spare), "川菜 that has closed for the night still comes");
  assert.ok(!searchPlan(metrotown, "drive15", { liked: ["sichuan"], at: LATE }).some((c) => c.openNow), "not for a meal planned at that hour");
  assert.ok(!searchPlan(metrotown, "drive15", { liked: ["sichuan"], at: DINNER, now: true }).some((c) => c.openNow));
  assert.ok(searchPlan(metrotown, "drive15", { at: LATE, now: true }).some((c) => c.openNow), "nothing wanted: some of it too");
});

test("plan: more liked cuisines than searches: kin together, the least wanted last", () => {
  const plan = searchPlan(metrotown, "walk10", { liked: ["hotpot", "kbbq", "ramen", "italian", "sichuan"] });
  assert.equal(plan.length, SEARCHES_PER_PICK);
  assert.deepEqual(plan.map((c) => c.foods), [["hotpot"], ["kbbq"], ["ramen"], ["italian", "sichuan"]]);
  assert.deepEqual(plan[3].types, ["italian_restaurant", "pizza_restaurant", "chinese_restaurant"], "Google has no type for Sichuan: it's among the Chinese ones");
  assert.deepEqual(searchPlan(metrotown, "walk10", { liked: ["korean", "ramen", "kbbq", "japanese", "thai"] }).map((c) => c.foods), [["korean", "kbbq"], ["ramen", "japanese"], ["thai"], undefined]);
  // Four that only words find: four searches by words, and nothing left for anything else.
  assert.deepEqual(searchPlan(metrotown, "walk10", { liked: ["sichuan", "shanghai", "northern", "chinese_bbq"] }).map((c) => c.foods?.[0]), ["sichuan", "shanghai", "northern", "chinese_bbq"]);
});

test("plan: nothing wanted inside: one more search, wider, nearest first", () => {
  assert.deepEqual(furtherSearch(metrotown, "walk10", { liked: ["hotpot"] }), { center: middle, radius: 12_000, rank: "DISTANCE", types: ["hot_pot_restaurant"], foods: ["hotpot"] });
  assert.deepEqual(furtherSearch(metrotown, "drive15", { liked: ["sichuan"], words: "酸菜鱼" }), { center: middle, radius: 18_000, rank: "DISTANCE", text: "酸菜鱼", words: true });
  assert.equal(furtherSearch(metrotown, "any", { liked: ["hotpot"] }), undefined, "there's nowhere further");
  assert.equal(furtherSearch({ lat: 0, lng: 0, label: "Langley" }, "area", { liked: ["hotpot"] })!.radius, 25_000);
});

test("plan: a drive asks three parts of the area, inside the circle, turned differently each time", () => {
  const a = searchPlan(metrotown, "drive15", {}, () => 0.1);
  const b = searchPlan(metrotown, "drive15", {}, () => 0.6);
  assert.equal(a.length, 4);
  assert.ok(!a.some((c) => c.rank === "DISTANCE"), "driving: parts instead of the nearest 20");
  const whole = a[0];
  for (const plan of [a, b]) {
    for (const part of plan.slice(1)) {
      assert.ok(inside(whole, part), "each part inside the circle");
      assert.ok(part.radius < whole.radius);
    }
  }
  assert.notDeepEqual(a.slice(1).map((c) => c.center), b.slice(1).map((c) => c.center), "a different turn, different corners");
});

test("plan: any distance asks around other neighbourhoods, not the one it starts from", () => {
  const plan = searchPlan(metrotown, "any", {}, () => 0.7);
  assert.equal(plan.length, 4);
  for (const c of plan.slice(1)) {
    assert.ok(NEIGHBOURHOODS.some((n) => n.lat === c.center.lat && n.lng === c.center.lng), "a neighbourhood");
    assert.ok(distanceMeters(metrotown, c.center) > c.radius, "not where it starts");
    assert.ok(inside(plan[0], c));
  }
  assert.equal(new Set(plan.slice(1).map((c) => `${c.center.lat},${c.center.lng}`)).size, 3, "three different ones");
});

test("plan: every type it names is one Google takes in a search", () => {
  for (const liked of [...likedSets, ...MENU.map((c) => [c])])
    for (const occasion of OCCASION_IDS)
      for (const range of ranges)
        for (const c of searchPlan(metrotown, range, { liked, occasion, at: DINNER }))
          for (const t of [...(c.types ?? []), ...(c.exclude ?? [])]) assert.ok(TABLE_A.has(t), `${occasion} ${t}`);
});

test("menu: each cuisine is searched for, and what its types find comes back as that cuisine", () => {
  for (const c of MENU) {
    const want = CUISINES[c].search;
    assert.ok(want && !!want.types !== !!want.near, `${c}: Google's types for it, or the one its places carry`);
    assert.ok(want.text && want.more && want.more !== want.text, `${c}: two ways to ask in words`);
    for (const t of want.types ?? []) assert.equal(guessCuisine("Some Place", t), c, `${t} → ${guessCuisine("Some Place", t)} is not ${c}`);
  }
});

test("plan: an occasion gets a search of its own for its kinds of place", () => {
  const plan = searchPlan(metrotown, "walk10", { occasion: "business", at: DINNER });
  assert.deepEqual(plan[1].types, OCCASION_TYPES.business, "after the whole circle's most popular");
  assert.equal(plan[1].occasion, "business");
  const liked = searchPlan(metrotown, "walk10", { occasion: "business", at: DINNER, liked: ["cantonese"] });
  assert.deepEqual(liked[0].foods, ["cantonese"], "what round 1 liked first");
  assert.equal(liked.at(-1)!.occasion, "business");
  // Just a meal: no search of its own, as before.
  assert.ok(!searchPlan(metrotown, "walk10", { occasion: "casual", at: DINNER }).some((c) => c.occasion));
});

test("plan: a business dinner's searches leave out bagel shops, cafés, bakeries and counters; a liked cuisine's never", () => {
  const plan = searchPlan(metrotown, "drive15", { occasion: "business", at: DINNER, liked: ["cafe"] }, () => 0.2);
  for (const c of plan) {
    if (c.foods) assert.equal(c.exclude, undefined, "someone liked cafés: that search finds them");
    else for (const t of ["bagel_shop", "cafe", "coffee_shop", "bakery", "fast_food_restaurant", "food_court", "dessert_shop"]) assert.ok(c.exclude?.includes(t), `${t} left out`);
    for (const t of c.exclude ?? []) assert.ok(!c.types?.includes(t), "never a type it asks for");
    assert.ok((c.exclude?.length ?? 0) <= 50, "Google takes at most 50");
  }
  // The family: no bars; at dinner no breakfast places, at lunch they stay.
  assert.ok(excludedFor("family", DINNER).includes("pub") && excludedFor("family", DINNER).includes("bagel_shop"));
  assert.ok(!excludedFor("family", LUNCH).includes("bagel_shop"));
  // Just a meal, late night and one person leave nothing out.
  for (const o of ["casual", "latenight", "solo"] as const) assert.deepEqual(excludedFor(o, DINNER), []);
  assert.deepEqual(excludedFor(undefined, DINNER), []);
});

test("plan: someone eats halal only, so halal places get a search by words, before anything else (Steve, 2026-12-03)", () => {
  for (const range of ranges) {
    for (const liked of likedSets) {
      const plan = searchPlan(metrotown, range, { liked, occasion: "business", halal: true }, () => 0.3);
      assert.deepEqual(plan.find((c) => c.halal), { center: middle, radius: RANGES[range].meters, rank: "POPULARITY", text: "halal restaurant", halal: true });
      assert.ok(plan.indexOf(plan.find((c) => c.halal)!) <= 1);
      assert.ok(plan.length <= SEARCHES_PER_PICK, `${range} ${liked}`);
    }
  }
  assert.ok(!searchPlan(metrotown, "walk10", { liked: ["hotpot"] }).some((c) => c.halal), "only when someone eats halal");
});
