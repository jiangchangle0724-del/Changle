// The rules on their own: limits, cuisines, waits, the ranked list, counting votes.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import {
  PLANNED_FROM,
  areaOf,
  canGo,
  cityOf,
  cleanAt,
  closingTime,
  doorOf,
  inReach,
  shares,
  has,
  parkingOf,
  score,
  isOpen,
  openingTime,
  reachOf,
  usualRange,
  mealSlots,
  mealTime,
  vancouverClock,
  vancouverDay,
  vancouverMs,
  ALLERGENS,
  AVOID_GENERIC,
  AVOID_TIPS,
  COMMON_IN,
  CUISINES,
  DISHES,
  MAX_DISHES,
  NO_VOTES_POOL,
  TOP_COUNT,
  avoidTip,
  builtOn,
  check,
  counts,
  crowdOf,
  cleanBallot,
  cleanLimits,
  dishesFor,
  eligible,
  estimateWait,
  foodName,
  guessCuisine,
  cuisineGuess,
  cuisinesOf,
  foundBy,
  moodFor,
  NO_LIMITS,
  mentionsQueue,
  mergeLimits,
  rank,
  RANGE_MODES,
  RANGES,
  NEIGHBOURHOODS,
  distanceMeters,
  MENU,
  OCCASIONS,
  OCCASION_IDS,
  isRange,
  occasionFit,
  mealOf,
  badgesFor,
  reasonsFor,
  tally,
  travelMinutes,
  type AllergenId,
  type CuisineId,
  type HasId,
  type Limits,
  type ParkingId,
  type Place,
  type Traits,
  type RangeId,
} from "../src/engine";
import { OTHER_FOODS } from "../src/engine/words";

const NOW = Date.parse("2026-10-23T02:00:00Z"); // Thursday 7 pm in Vancouver
const center = { lat: 49.2827, lng: -123.1207 };

let n = 0;
function place(o: Partial<Place> = {}): Place {
  n += 1;
  return { id: `p${n}`, name: `Place ${n}`, cuisine: "other", lat: center.lat + 0.001 * (n % 5), lng: center.lng, rating: 4.3, ratings: 300, openNow: true, closesAt: NOW + 3 * 3600_000, ...o };
}

/** A tiny repeatable random source. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const none: Limits = { allergies: {}, custom: [], halal: false, vegetarian: false, budget: 0 };
/** The ranked list for a table, with sensible defaults. */
const ranked = (places: Place[], o: Partial<Parameters<typeof rank>[0]> = {}) => rank({ places, limits: none, likes: {}, bans: {}, center, range: "walk20", now: NOW, ...o });
const severeIn = (p: Place, people: Limits[]) => people.some((l) => Object.entries(l.allergies).some(([a, level]) => level === "severe" && COMMON_IN[a as AllergenId]?.includes(p.cuisine)));

test("only the budget leaves a place out; a severe allergy puts its cuisines below every other place", () => {
  const cuisines = Object.keys(CUISINES) as CuisineId[];
  const allergens = Object.keys(ALLERGENS) as AllergenId[];
  const r = rng(7);
  for (let round = 0; round < 500; round++) {
    const places = Array.from({ length: 30 }, () => place({ cuisine: cuisines[Math.floor(r() * cuisines.length)], price: Math.floor(r() * 80), rating: 3.5 + r() * 1.5, ratings: Math.floor(r() * 3000) }));
    const people: Limits[] = Array.from({ length: 1 + Math.floor(r() * 6) }, () => {
      const allergies: Limits["allergies"] = {};
      for (const a of allergens) if (r() < 0.15) allergies[a] = r() < 0.5 ? "severe" : "avoid";
      return { allergies, custom: [], halal: r() < 0.1, vegetarian: r() < 0.15, budget: ([0, 20, 35, 60] as const)[Math.floor(r() * 4)] };
    });
    const table = mergeLimits(people);
    const ok = eligible(places, table);
    // Everything within everyone's budget is in, nothing over it.
    const budget = Math.min(...people.map((l) => l.budget || Infinity));
    assert.deepEqual(ok.map((p) => p.id).sort(), places.filter((p) => p.price! <= budget).map((p) => p.id).sort());
    const ids = ranked(ok, { limits: table });
    assert.equal(ids.length, ok.length, "every allowed place is on the list, once");
    assert.equal(new Set(ids).size, ids.length);
    const severe = ids.map((id) => severeIn(ok.find((p) => p.id === id)!, people));
    const firstSevere = severe.indexOf(true);
    if (firstSevere >= 0) assert.ok(severe.slice(firstSevere).every(Boolean), `round ${round}: a severe allergy's cuisine above a place without one`);
  }
});

test("merging limits keeps the strictest of each", () => {
  const t = mergeLimits([
    { allergies: { peanut: "avoid" }, custom: [], halal: false, vegetarian: false, budget: 60 },
    { allergies: { peanut: "severe", egg: "avoid" }, custom: [], halal: true, vegetarian: false, budget: 35 },
    { allergies: { peanut: "avoid" }, custom: [], halal: false, vegetarian: true, budget: 0 },
  ]);
  assert.deepEqual(t, { allergies: { peanut: "severe", egg: "avoid" }, custom: [], halal: true, vegetarian: true, budget: 35 });
});

test("halal: places that say so are fine, others move down, less for cuisines that often are", () => {
  const l = { ...none, halal: true };
  assert.deepEqual(check(place({ cuisine: "sichuan", halal: "yes" }), l).concerns, []);
  const me = check(place({ cuisine: "middle_eastern" }), l);
  assert.equal(me.ok, true);
  assert.deepEqual(me.concerns, [{ k: "halal", likely: true }]);
  const hot = check(place({ cuisine: "hotpot" }), l);
  assert.equal(hot.ok, true);
  assert.deepEqual(hot.concerns, [{ k: "halal", likely: false }]);
  const [hotpot, middle, sichuan] = [place({ cuisine: "hotpot" }), place({ cuisine: "middle_eastern" }), place({ cuisine: "sichuan", halal: "yes" })];
  assert.deepEqual(ranked([hotpot, middle, sichuan], { limits: l }), [sichuan.id, middle.id, hotpot.id]);
});

test("vegetarian: Google's 'no' moves a place well down, 'nobody says' a little, never out", () => {
  const l = { ...none, vegetarian: true };
  const no = place({ veg: false });
  assert.equal(check(no, l).ok, true);
  assert.deepEqual(check(no, l).concerns, [{ k: "veg", known: true }]);
  assert.deepEqual(check(place({ cuisine: "korean" }), l).concerns, [{ k: "veg", known: false }]);
  assert.deepEqual(check(place({ cuisine: "indian" }), l).concerns, []);
  const yes = place({ cuisine: "indian", rating: 4.0 });
  assert.deepEqual(ranked([no, yes], { limits: l }), [yes.id, no.id]);
});

test("what was asked for comes first even when it's closed, and what's closed stays after what's open (Steve, 2026-12-21)", () => {
  // His table: 川菜 at 11:16 pm. Every Sichuan place had shut, so the list was Denny's, Tim Hortons and McDonald's.
  const LATE = Date.parse("2026-12-22T06:16:00Z");
  const day = (d: number, a: number, b: number): [number, number] => [vancouverMs({ y: 2026, m: 12, d }, a * 60), vancouverMs({ y: 2026, m: 12, d }, b * 60)];
  const week = (a: number, b: number) => [21, 22, 23].map((d) => day(d, a, b));
  const chuan = place({ cuisine: "sichuan", rating: 4.5, ratings: 900, hours: week(11, 21.5), openNow: false });
  const xiang = place({ cuisine: "sichuan", rating: 4.0, ratings: 200, hours: week(11, 22) });
  const nightOwl = place({ cuisine: "sichuan", rating: 3.8, ratings: 90, hours: week(17, 26) });
  const soon = place({ cuisine: "sichuan", rating: 4.8, ratings: 900, hours: week(11, 23.75) });
  const dennys = place({ cuisine: "western", rating: 4.6, ratings: 10683, hours: [[0, Number.MAX_SAFE_INTEGER]] });
  const shutCafe = place({ cuisine: "cafe", rating: 4.9, ratings: 5000, hours: week(7, 17) });
  const all = [dennys, shutCafe, chuan, xiang, nightOwl, soon];
  const list = ranked(all, { likes: { sichuan: 1 }, now: LATE });
  assert.deepEqual(list, [nightOwl.id, soon.id, chuan.id, xiang.id, dennys.id], "open, closing soon, closed, then something else that's open; a closed café nobody asked for is left off");
  // Nothing asked for: everything, the open ones first.
  assert.deepEqual(ranked([shutCafe, dennys, chuan], { now: LATE }), [dennys.id, shutCafe.id, chuan.id]);
  // Nothing open at all: what was asked for, and nothing hidden.
  assert.deepEqual(ranked([chuan, xiang], { likes: { sichuan: 1 }, now: LATE }), [chuan.id, xiang.id]);
  assert.deepEqual(ranked([shutCafe], { likes: { sichuan: 1 }, now: LATE }), [shutCafe.id], "better a closed place than an empty page");
  // Each says how it stands, and when it opens.
  assert.deepEqual([nightOwl, soon, chuan, dennys].map((p) => doorOf(p, LATE)), ["open", "closing", "closed", "open"]);
  assert.equal(openingTime(chuan, LATE), vancouverMs({ y: 2026, m: 12, d: 22 }, 11 * 60));
  assert.equal(doorOf(place({ openNow: undefined }), LATE), "unknown");
  assert.equal(openingTime(place({ openNow: false, opensNext: LATE + 3600_000 }), LATE), LATE + 3600_000, "without hours, what Google says");
  // The clock moves on while the table sits: open when it was searched, closed an hour later.
  assert.equal(doorOf(soon, LATE - 3600_000), "open");
  assert.equal(doorOf(soon, LATE + 3600_000), "closed");
});

test("自助烤肉: all-you-can-eat Korean barbecue before the ones that are only half of it (Steve, 2026-12-21)", () => {
  const both = place({ cuisine: "kbbq", also: ["ayce"], rating: 4.0 });
  const grill = place({ cuisine: "kbbq", rating: 4.8, ratings: 4000 });
  const sushi = place({ cuisine: "japanese", also: ["ayce"], rating: 4.7, ratings: 4000 });
  const pho = place({ cuisine: "vietnamese", rating: 4.9, ratings: 4000 });
  const wish = { likes: { kbbq: 1, ayce: 1 }, people: [["ayce", "kbbq"] as CuisineId[]] };
  assert.deepEqual(ranked([pho, sushi, grill, both], wish), [both.id, grill.id, sushi.id, pho.id]);
  // Two foods someone would eat either of are choices, not one thing.
  const either = ranked([pho, sushi, grill], { likes: { kbbq: 1, japanese: 1 }, people: [["kbbq", "japanese"]] });
  assert.equal(either[0], grill.id, "the better one, not the one that is more of them");
  // Two people: a place both of them want comes before one that only one of them does.
  const hotpotSkewers = place({ cuisine: "hotpot", also: ["chinese_bbq"], rating: 3.9 });
  const hotpot = place({ cuisine: "hotpot", rating: 4.8, ratings: 4000 });
  assert.equal(ranked([hotpot, hotpotSkewers], { likes: { hotpot: 1, chinese_bbq: 1 }, people: [["hotpot"], ["chinese_bbq"]] })[0], hotpotSkewers.id);
  assert.equal(moodFor(hotpotSkewers, { likes: { hotpot: 1, chinese_bbq: 1 }, bans: {}, people: [["hotpot"], ["chinese_bbq"]] }).likes, 2);
});

test("a line's own words: what Google answers to them is what was meant, a place named in them first of all", () => {
  const crawfish = place({ cuisine: "sichuan", asked: 2, rating: 4.0, lat: center.lat });
  const cajun = place({ cuisine: "seafood", asked: 1, rating: 3.6, lat: center.lat });
  const other = place({ cuisine: "thai", rating: 4.9, ratings: 5000 });
  assert.deepEqual(ranked([other, crawfish, cajun], { words: true }), [cajun.id, crawfish.id, other.id]);
  // With a cuisine to go by, that decides: past the last barbecue Google goes on to whatever is around.
  const grill = place({ cuisine: "kbbq", rating: 4.0 });
  const yakiniku = place({ cuisine: "izakaya", dishes: ["yakiniku"], rating: 4.9, ratings: 5000 });
  const filler = place({ cuisine: "thai", asked: 3 });
  const wish = { likes: { kbbq: 1 }, people: [["kbbq"] as CuisineId[]], words: true };
  assert.deepEqual(ranked([other, filler, yakiniku, grill], wish).slice(0, 2), [grill.id, yakiniku.id], "Japanese barbecue right after the Korean");
  assert.deepEqual([filler, yakiniku, grill].map((p) => moodFor(p, { bans: {}, ...wish }).wanted), [false, true, true]);
  const haidilao = place({ cuisine: "hotpot", asked: 1, named: true, rating: 3.9, openNow: false });
  const big = place({ cuisine: "hotpot", rating: 4.8, ratings: 5000 });
  assert.equal(ranked([big, haidilao], { likes: { hotpot: 1 }, words: true })[0], haidilao.id, "海底捞 is 海底捞, closed or not");
});

test("cuisine guesses use Chinese and English names", () => {
  assert.equal(guessCuisine("海底捞火锅 Haidilao Hot Pot", "chinese_restaurant"), "hotpot");
  assert.equal(guessCuisine("Golden Paramount Seafood Restaurant 金閣海鮮酒家", "chinese_restaurant"), "cantonese");
  assert.equal(guessCuisine("Chef Tony 點心", "restaurant"), "cantonese");
  assert.equal(guessCuisine("渝味小面", "chinese_restaurant"), "sichuan");
  assert.equal(guessCuisine("Pho Hoa", "restaurant"), "vietnamese");
  assert.equal(guessCuisine("Kintaro Ramen", "japanese_restaurant"), "ramen", "its name says more than Google's type (2026-11-13)");
  assert.equal(guessCuisine("Kintaro Ramen", "ramen_restaurant"), "ramen");
  assert.equal(guessCuisine("Some Bistro", "restaurant", ["french_restaurant", "restaurant"]), "french");
  assert.equal(guessCuisine("Mystery Spot", "restaurant"), "other");
  // The finer menu (2026-11-11).
  assert.equal(guessCuisine("JOEY Burnaby", "restaurant", ["bar", "restaurant"]), "western");
  assert.equal(guessCuisine("HK BBQ Master", "chinese_restaurant"), "cantonese");
  assert.equal(guessCuisine("新疆烤串 Xinjiang Skewers", "chinese_restaurant"), "chinese_bbq");
  assert.equal(guessCuisine("老上海小笼馆", "chinese_restaurant"), "shanghai");
  assert.equal(guessCuisine("东北饺子王", "chinese_restaurant"), "northern");
  assert.equal(guessCuisine("老王面馆", "chinese_restaurant"), "noodles");
  assert.equal(guessCuisine("Gyu-Kaku", "yakiniku_restaurant"), "izakaya");
  assert.equal(guessCuisine("Gogi House", "korean_barbecue_restaurant"), "kbbq");
  assert.equal(guessCuisine("Manila Lechon House", "filipino_restaurant"), "filipino");
  assert.equal(guessCuisine("Jollibee", "fast_food_restaurant"), "filipino", "a weak type: the name says more");
  assert.equal(guessCuisine("Santorini Taverna", "greek_restaurant"), "mediterranean");
  assert.equal(guessCuisine("The Keg Steakhouse + Bar", "steak_house"), "steak");
  assert.equal(guessCuisine("Café Lingo", "cafe"), "cafe");
  assert.equal(guessCuisine("新星茶餐厅 New Star Cafe", "cafe"), "hk_cafe");
  assert.equal(guessCuisine("Liuyishou", "chinese_restaurant", ["chinese_restaurant", "hot_pot_restaurant", "restaurant"]), "hotpot", "its other types say more");
  assert.equal(guessCuisine("Golden Spot", "chinese_restaurant", ["chinese_restaurant", "restaurant"]), "chinese");
});

/**
 * Places as Google might give them in Greater Vancouver (names, main type, other types, Google's
 * descriptions), what they are, and what else they count for. One or more for every cuisine on the
 * menu, and the mix-ups that used to happen (Steve, 2026-11-13: The Meat Up BBQ, an AYCE skewer and
 * hot pot place, counted as steak and came after Earls for a table that wanted 串串).
 */
const KNOWN: [name: string, primary: string, types: string[], text: string, cuisine: CuisineId, also: CuisineId[]][] = [
  // Cantonese, HK cafés
  ["Kirin Seafood Restaurant 麒麟海鮮酒家", "seafood_restaurant", ["seafood_restaurant", "chinese_restaurant", "restaurant"], "", "cantonese", ["seafood"]],
  ["Sun Sui Wah Seafood Restaurant", "chinese_restaurant", [], "", "cantonese", ["seafood"]],
  ["Fisherman's Terrace Seafood", "chinese_restaurant", [], "", "cantonese", ["seafood"]],
  ["HK BBQ Master", "barbecue_restaurant", ["barbecue_restaurant", "chinese_restaurant"], "", "cantonese", []],
  ["Gourmet BBQ", "barbecue_restaurant", ["barbecue_restaurant", "chinese_restaurant"], "Takeout counter for Cantonese-style roast duck and BBQ pork.", "cantonese", []],
  ["Chiu Chow Lou 潮州樓", "restaurant", [], "", "cantonese", []],
  ["港式点心楼", "restaurant", [], "", "cantonese", []],
  ["Cafe Gloucester 告羅士打茶餐廳", "breakfast_restaurant", [], "", "hk_cafe", ["brunch"]],
  ["Lucky Cafe", "chinese_restaurant", ["chinese_restaurant", "cafe"], "", "hk_cafe", []],
  // Sichuan, hot pot
  ["Szechuan Chongqing Seafood Restaurant", "chinese_restaurant", [], "", "sichuan", ["seafood"]],
  ["Chef Tony", "chinese_restaurant", [], "Busy spot for Sichuan and Hunan dishes.", "sichuan", []],
  ["万州烤鱼 Wanzhou Grilled Fish", "chinese_restaurant", [], "", "sichuan", []],
  ["Haidilao Hot Pot", "hot_pot_restaurant", [], "", "hotpot", []],
  ["小龙坎 Xiaolongkan", "hot_pot_restaurant", [], "", "hotpot", []],
  ["蜀九香火锅", "hot_pot_restaurant", [], "", "hotpot", ["sichuan"]],
  ["老北京涮肉", "chinese_restaurant", [], "", "hotpot", ["northern"]],
  ["港式火锅 HK Hot Pot", "restaurant", [], "", "hotpot", []],
  ["Boiling Point", "taiwanese_restaurant", ["taiwanese_restaurant", "hot_pot_restaurant"], "", "taiwanese", ["hotpot"]],
  // Taiwanese, Shanghai
  ["Pearl Castle Café", "taiwanese_restaurant", [], "", "taiwanese", []],
  ["台湾滷肉饭", "restaurant", [], "", "taiwanese", []],
  ["豪大大鸡排 Hot-Star", "fast_food_restaurant", [], "", "taiwanese", []],
  ["Shanghai River Restaurant", "chinese_restaurant", [], "", "shanghai", []],
  ["上海酒家", "chinese_restaurant", [], "", "shanghai", []],
  ["苏杭小馆", "chinese_restaurant", [], "", "shanghai", []],
  ["Dinesty Dumpling House", "taiwanese_restaurant", [], "", "taiwanese", ["noodles"]],
  // Northern, noodles
  ["Peaceful Restaurant", "chinese_restaurant", [], "Northern Chinese spot for hand-pulled noodles and dumplings.", "northern", []],
  ["Lanzhou Beef Noodle 兰州牛肉面", "chinese_noodle_restaurant", [], "", "northern", ["noodles"]],
  ["东北人家", "chinese_restaurant", [], "", "northern", []],
  ["Mr. Noodle", "noodle_shop", [], "", "noodles", []],
  ["Dumpling King 饺子王", "dumpling_restaurant", [], "", "noodles", []],
  ["金拉面", "chinese_noodle_restaurant", [], "", "noodles", []],
  // Chinese barbecue skewers
  ["The Meat Up BBQ 聚点串吧", "barbecue_restaurant", ["barbecue_restaurant", "restaurant"], "", "chinese_bbq", []],
  ["The Meat Up BBQ", "barbecue_restaurant", ["barbecue_restaurant", "chinese_restaurant"], "All-you-can-eat Chinese BBQ skewers and hot pot.", "chinese_bbq", ["hotpot", "ayce"]],
  ["The Meat Up BBQ", "hot_pot_restaurant", ["hot_pot_restaurant", "barbecue_restaurant", "restaurant"], "", "hotpot", ["chinese_bbq"]],
  ["Northern BBQ", "barbecue_restaurant", [], "", "chinese_bbq", []],
  ["Mr. Skewer", "restaurant", [], "", "chinese_bbq", []],
  ["新疆烤串 Xinjiang Skewers", "chinese_restaurant", [], "", "chinese_bbq", ["northern"]],
  ["四川串串香", "chinese_restaurant", [], "", "chinese_bbq", ["sichuan"]],
  // Other Chinese
  ["Golden Spot", "chinese_restaurant", [], "", "chinese", []],
  ["Mongolie Grill", "mongolian_barbecue_restaurant", [], "", "chinese", []],
  // Japanese, ramen, izakaya
  ["Sushi Garden", "sushi_restaurant", [], "", "japanese", []],
  ["Kobe Japanese Steak House", "steak_house", [], "", "japanese", ["steak"]],
  ["CoCo Ichibanya", "japanese_curry_restaurant", [], "", "japanese", []],
  ["Kintaro Ramen", "japanese_restaurant", [], "", "ramen", ["japanese"]],
  ["Marutama Ramen", "ramen_restaurant", [], "", "ramen", []],
  ["Gyu-Kaku Japanese BBQ", "yakiniku_restaurant", [], "", "izakaya", []],
  ["牛角日式烧肉", "barbecue_restaurant", [], "", "izakaya", []],
  ["Yakitori Skewer Bar", "restaurant", [], "", "izakaya", []],
  // Korean, Korean BBQ
  ["Damso Modern Korean", "korean_restaurant", [], "", "korean", []],
  ["장모집 Jang Mo Jib", "restaurant", [], "", "korean", []],
  ["Chicko Chicken", "chicken_restaurant", ["chicken_restaurant", "korean_restaurant"], "", "korean", []],
  ["Gogi House", "korean_barbecue_restaurant", [], "", "kbbq", []],
  ["Insadong Korean BBQ", "korean_restaurant", [], "", "kbbq", ["korean"]],
  ["Sura", "barbecue_restaurant", ["barbecue_restaurant", "korean_restaurant"], "", "kbbq", ["korean"]],
  // Southeast and South Asian
  ["Pho Thai Hoa Noodle House", "vietnamese_restaurant", [], "", "vietnamese", []],
  ["Saigon Noodle House", "noodle_shop", [], "", "vietnamese", []],
  ["Kin Kao", "thai_restaurant", [], "", "thai", []],
  ["Thai Noodle House", "restaurant", [], "", "thai", []],
  ["Jollibee", "fast_food_restaurant", ["fast_food_restaurant", "hamburger_restaurant"], "", "filipino", []],
  ["韩式炸鸡", "chicken_restaurant", [], "", "korean", []],
  ["Kirin Restaurant", "seafood_restaurant", [], "Upscale Cantonese restaurant with dim sum and live seafood.", "cantonese", ["seafood"]],
  ["Old Beijing Skewers", "restaurant", [], "", "chinese_bbq", ["northern"]],
  ["Fengmao Kebab", "barbecue_restaurant", ["barbecue_restaurant", "chinese_restaurant"], "", "chinese_bbq", []],
  ["Satay Skewer Bar", "restaurant", [], "", "sea", []],
  ["Kebab House", "kebab_shop", [], "", "middle_eastern", []],
  ["Kopitiam", "restaurant", [], "", "sea", []],
  ["Hainanese Chicken Rice", "restaurant", [], "", "sea", []],
  ["Nepali Kitchen", "restaurant", [], "", "indian", []],
  // Western and more
  ["Pizza Garden", "pizza_restaurant", [], "", "italian", []],
  ["Arepa Bar", "restaurant", [], "", "mexican", []],
  ["Earls Kitchen + Bar", "american_restaurant", ["american_restaurant", "bar", "restaurant"], "", "western", []],
  ["Cactus Club Cafe", "american_restaurant", ["american_restaurant", "restaurant"], "", "western", []],
  ["Cactus Club Cafe", "restaurant", ["american_restaurant", "restaurant"], "", "western", []],
  // A bit of everything on the menu, and Google's tags to match (2026-12-21: this Earls came first, as
  // "日料 · 寿司、素食", for a table near Metrotown that wanted hot pot and Japanese).
  ["Earls Kitchen + Bar", "restaurant", ["sushi_restaurant", "vegetarian_restaurant", "seafood_restaurant", "bar", "restaurant"], "", "western", []],
  ["JOEY Burnaby", "american_restaurant", ["american_restaurant", "sushi_restaurant", "steak_house"], "Upscale chain with sushi, steaks and cocktails.", "western", []],
  ["Harbour Grill", "bar_and_grill", ["bar_and_grill", "sushi_restaurant", "seafood_restaurant", "steak_house", "restaurant"], "", "western", []],
  ["The Corner Room", "american_restaurant", ["american_restaurant", "sushi_restaurant", "restaurant"], "", "western", []],
  // Its name or Google's words say Asian: that's what it is, a bar tag or not.
  ["Tokyo Kitchen", "bar_and_grill", ["bar_and_grill", "japanese_restaurant", "seafood_restaurant", "steak_house"], "Izakaya with sushi and skewers.", "japanese", ["steak", "izakaya"]],
  ["Joey's Seafood", "fish_and_chips_restaurant", [], "", "seafood", []],
  ["The Keg Steakhouse + Bar", "steak_house", [], "", "steak", []],
  ["Memphis Blues Barbeque House", "barbecue_restaurant", [], "Southern-style BBQ: brisket, ribs and pulled pork.", "steak", []],
  ["Bodega on Main", "spanish_restaurant", [], "", "french", []],
  ["Kosmos Greek", "greek_restaurant", [], "", "mediterranean", []],
  ["Jamjar", "lebanese_restaurant", [], "", "middle_eastern", []],
  ["Blue Water Cafe", "seafood_restaurant", ["seafood_restaurant", "restaurant", "bar"], "", "seafood", []],
  ["Joe Fortes Seafood & Chop House", "seafood_restaurant", [], "", "seafood", ["steak"]],
  ["MeeT in Gastown", "vegan_restaurant", [], "", "vegetarian", []],
  ["Café Medina", "brunch_restaurant", [], "", "brunch", []],
  ["Siegel's Bagels", "bagel_shop", [], "", "brunch", []],
  ["Saint Germain Bakery", "bakery", [], "", "cafe", []],
  ["台湾甜品屋", "dessert_shop", [], "", "cafe", []],
  // All you can eat (Steve, 2026-11-18): as well as the cuisine, or alone for a plain buffet.
  ["Gyubee Japanese Grill", "yakiniku_restaurant", [], "All-you-can-eat Japanese BBQ in a lively room.", "izakaya", ["ayce"]],
  ["Sakura AYCE Sushi", "sushi_restaurant", [], "", "japanese", ["ayce"]],
  ["牛魔王自助火锅", "hot_pot_restaurant", [], "", "hotpot", ["ayce"]],
  ["韩烤放题", "korean_barbecue_restaurant", [], "", "kbbq", ["ayce"]],
  ["Golden Buffet King", "chinese_restaurant", ["chinese_restaurant", "buffet_restaurant"], "", "chinese", ["ayce"]],
  ["Grand Buffet", "buffet_restaurant", [], "", "ayce", []],
  ["Jim's Diner", "diner", [], "Classic diner with unlimited coffee refills.", "western", []],
];

test("cuisine guesses: names, types and Google's descriptions, for every cuisine on the menu (2026-11-13)", () => {
  for (const [name, primary, types, text, cuisine, also] of KNOWN) {
    const g = cuisineGuess(name, primary, types, text);
    assert.equal(g.cuisine, cuisine, `${name} (${primary}): ${g.cuisine}, not ${cuisine}`);
    assert.deepEqual(g.also, also, `${name}: also ${g.also}`);
  }
  // Every cuisine on the menu is in there, as the main one or as another.
  for (const c of MENU) assert.ok(KNOWN.some(([, , , , main, also]) => main === c || also.includes(c)), c);
});

test("Metrotown is the mall: The Meat Up BBQ, all you can eat by Google's buffet type, is inside walking 15 minutes (Steve, 2026-11-26)", () => {
  const metrotown = areaOf("Burnaby Metrotown")!;
  const meatUpAt = { lat: 49.2256, lng: -122.99 }; // 5137 Kingsway, Google's point
  assert.ok(distanceMeters(metrotown, meatUpAt) < RANGES.walk15.meters, "the old point was 1.3 km from it, past the 1.2 km circle");
  const meatUp = cuisineGuess("The Meat Up BBQ", "barbecue_restaurant", ["barbecue_restaurant", "buffet_restaurant", "hot_pot_restaurant", "restaurant", "food"]);
  assert.ok(foundBy(meatUp, "ayce").also?.includes("ayce"));
});

test("a grill with a long menu: not what a table that wants Japanese gets first, but its sushi and seafood count for allergies (2026-12-21)", () => {
  const tags = ["sushi_restaurant", "vegetarian_restaurant", "seafood_restaurant", "bar", "restaurant"];
  const g = cuisineGuess("Earls Kitchen + Bar", "restaurant", tags);
  assert.deepEqual(g.menu, ["japanese", "vegetarian", "seafood"]);
  const earls = place({ cuisine: g.cuisine, also: g.also, menu: g.menu, rating: 4.7, ratings: 10_864 });
  const sushi = place({ cuisine: "japanese", rating: 4.2, ratings: 400 });
  const pot = place({ cuisine: "hotpot", rating: 4.1, ratings: 900 });
  const ids = rank({ places: [earls, sushi, pot], limits: NO_LIMITS, likes: { hotpot: 1, japanese: 1 }, bans: {}, center, range: "walk20", now: NOW, occasion: "casual" });
  assert.equal(ids[2], earls.id, "the best rated, and still after both");
  const shellfish = { ...NO_LIMITS, allergies: { shellfish: "severe" as const } };
  assert.deepEqual(check(earls, shellfish).concerns, [{ k: "allergy", allergen: "shellfish", level: "severe" }]);
  assert.deepEqual(check(place({ cuisine: "western" }), shellfish).concerns, []);
  // An american_restaurant with one sushi tag: the same.
  assert.deepEqual([cuisineGuess("The Corner Room", "american_restaurant", ["american_restaurant", "sushi_restaurant"]).menu], [["japanese"]]);
});

test("a cuisine search tells what a vague place is, whatever search found it first; it never overrides what's known", () => {
  const meatUp = cuisineGuess("The Meat Up BBQ", "barbecue_restaurant", ["barbecue_restaurant", "chinese_restaurant"]);
  assert.deepEqual([meatUp.cuisine, meatUp.sure, meatUp.vague], ["chinese", false, "bbq"], "Chinese barbecue: roast meats or skewers, nothing says");
  assert.equal(foundBy(meatUp, "chinese_bbq").cuisine, "chinese_bbq");
  // Its English name only, Google's barbecue type only.
  const bare = cuisineGuess("The Meat Up BBQ", "barbecue_restaurant", ["barbecue_restaurant", "restaurant"]);
  assert.deepEqual([bare.cuisine, bare.vague], ["steak", "bbq"]);
  assert.equal(foundBy(bare, "chinese_bbq").cuisine, "chinese_bbq");
  // American barbecue a description calls so stays it.
  const memphis = cuisineGuess("Memphis Blues Barbeque House", "barbecue_restaurant", [], "Southern-style BBQ: brisket, ribs and pulled pork.");
  assert.equal(foundBy(memphis, "chinese_bbq").cuisine, "steak");
  // A coffee chain isn't an HK café; a "Cafe" Google also calls a restaurant may be.
  const starbucks = cuisineGuess("Starbucks", "coffee_shop", ["coffee_shop", "cafe", "store"]);
  assert.equal(foundBy(starbucks, "hk_cafe").cuisine, "cafe");
  assert.equal(foundBy(cuisineGuess("Lucky Cafe", "cafe", ["cafe", "restaurant"]), "hk_cafe").cuisine, "hk_cafe");
  // "Chinese restaurant" and nothing more: what the search was for.
  assert.equal(foundBy(cuisineGuess("Golden Spot", "chinese_restaurant"), "sichuan").cuisine, "sichuan");
  // A noodle shop stays one.
  assert.deepEqual(foundBy(cuisineGuess("Mr. Noodle", "noodle_shop"), "northern"), { cuisine: "northern", also: ["noodles"], sure: true, zh: false });
  // The all-you-can-eat search proves nothing: only the place's own name, type or description does
  // (Steve, 2026-11-25: Hon Sushi came first for all you can eat near Metrotown, and isn't).
  assert.deepEqual(foundBy(cuisineGuess("Hon Sushi", "sushi_restaurant"), "ayce").also, []);
  assert.deepEqual(foundBy(cuisineGuess("Seoul BBQ House", "korean_barbecue_restaurant"), "ayce").also, []);
  assert.deepEqual(foundBy(cuisineGuess("Matchstick Coffee", "coffee_shop", ["coffee_shop", "cafe"]), "ayce").also, []);
  assert.equal(foundBy(cuisineGuess("Feast Lounge", "restaurant"), "ayce").cuisine, "other");
  const marble = cuisineGuess("Marble House Eatery", "chinese_restaurant", [], "Versatile restaurant specializing in all-you-can-eat individual hot pot and classic dim sum.");
  assert.ok(foundBy(marble, "ayce").also.includes("ayce"), "it says so itself");
  assert.deepEqual(foundBy(cuisineGuess("Sakura AYCE Sushi", "sushi_restaurant"), "ayce").also, ["ayce"]);
  // A buffet a Sichuan search finds is Sichuan, and still all you can eat.
  assert.deepEqual(foundBy(cuisineGuess("川味自助", "buffet_restaurant"), "sichuan").cuisine, "sichuan");
  assert.deepEqual(foundBy(cuisineGuess("美食自助", "buffet_restaurant"), "sichuan").also, ["ayce"]);
  // Known: Cantonese stays Cantonese; a Xinjiang place a skewer search finds grills skewers too.
  const kirin = cuisineGuess("Kirin Seafood Restaurant 麒麟海鮮酒家", "seafood_restaurant", ["seafood_restaurant", "chinese_restaurant"]);
  assert.deepEqual(foundBy(kirin, "sichuan"), kirin);
  assert.deepEqual(foundBy(cuisineGuess("新疆餐厅", "chinese_restaurant"), "chinese_bbq").also, ["chinese_bbq"]);
});

test("a place that is two cuisines counts for whoever liked either, and is checked as both for allergies", () => {
  const meatUp = place({ cuisine: "hotpot", also: ["chinese_bbq"], rating: 4.0, ratings: 400 });
  const earls = place({ cuisine: "western", rating: 4.6, ratings: 6000, traits: { kids: true, kidsMenu: true, groups: true, family: true } });
  const cactus = place({ cuisine: "western", rating: 4.5, ratings: 5000, traits: { kids: true, kidsMenu: true, groups: true } });
  const skewers = place({ cuisine: "chinese_bbq", rating: 4.2, ratings: 300 });
  const ids = rank({ places: [earls, cactus, meatUp, skewers], limits: NO_LIMITS, likes: { chinese_bbq: 1 }, bans: {}, center, range: "drive15", now: NOW, occasion: "family" });
  assert.deepEqual(ids.slice(0, 2).sort(), [meatUp.id, skewers.id].sort(), "both skewer places before Earls and Cactus");
  assert.deepEqual(moodFor(meatUp, { likes: { chinese_bbq: 2, hotpot: 1 }, bans: { hotpot: 1 } }), { likes: 2, bans: 1, liked: ["chinese_bbq", "hotpot"], match: 2, wanted: true });
  assert.deepEqual(counts([meatUp, skewers]), { hotpot: 1, chinese_bbq: 2 });
  // A Cantonese seafood restaurant is a seafood place too: fish is in most of its dishes.
  const kirin = place({ cuisine: "cantonese", also: ["seafood"] });
  const fish = { ...NO_LIMITS, allergies: { fish: "avoid" as const } };
  assert.deepEqual(check(kirin, fish).concerns, [{ k: "allergy", allergen: "fish", level: "avoid" }]);
  assert.notEqual(avoidTip("fish", cuisinesOf(kirin)), AVOID_GENERIC.fish, "the seafood tip, not the generic one");
});

test("round 1's menu: every cuisine but 'other', each in a group, each with a way to search for it", () => {
  assert.ok(MENU.length >= 30, String(MENU.length));
  assert.ok(!MENU.includes("other"));
  for (const c of ["chinese", "sichuan", "cantonese", "mexican", "filipino", "vietnamese"] as const) assert.ok(MENU.includes(c), c);
  for (const c of MENU) {
    const s = CUISINES[c].search!;
    assert.ok(s && (s.types?.length || s.text), c);
    assert.ok(CUISINES[c].group, c);
  }
  // How many of each are on the list.
  assert.deepEqual(counts([place({ cuisine: "ramen" }), place({ cuisine: "thai" }), place({ cuisine: "thai" })]), { ramen: 1, thai: 2 });
});

test("the list: every place, at most two of a cuisine in the top, a banned cuisine further down but still there", () => {
  const ps = [
    ...Array.from({ length: 5 }, () => place({ cuisine: "hotpot", rating: 4.8, ratings: 2000 })),
    ...Array.from({ length: 3 }, () => place({ cuisine: "thai" })),
    ...Array.from({ length: 3 }, () => place({ cuisine: "korean" })),
    place({ cuisine: "italian", rating: 4.9, ratings: 3000 }),
  ];
  const ids = ranked(ps, { bans: { italian: 1 } });
  const cuisine = (id: string) => ps.find((p) => p.id === id)!.cuisine;
  assert.equal(ids.length, ps.length);
  const head = ids.slice(0, TOP_COUNT).map(cuisine);
  assert.equal(head.filter((c) => c === "hotpot").length, 2);
  assert.ok(!head.includes("italian"), "the best-rated, but someone said no");
  assert.ok(ids.map(cuisine).includes("italian"));
  // Further down, the order is the score: the other hot pots come straight after the top; the
  // cuisine someone said no to comes last.
  assert.deepEqual(ids.slice(TOP_COUNT, TOP_COUNT + 3).map(cuisine), ["hotpot", "hotpot", "hotpot"]);
  assert.equal(cuisine(ids[ids.length - 1]), "italian");
});

test("the list: when everyone said no to everything, all of it is still there, the least-refused first", () => {
  const ps = [place({ cuisine: "thai" }), place({ cuisine: "ramen" }), place({ cuisine: "korean" })];
  const ids = ranked(ps, { bans: { thai: 2, ramen: 1, korean: 3 } });
  assert.deepEqual(ids, [ps[1].id, ps[0].id, ps[2].id]);
});

test("the list: someone who doesn't eat chili moves Sichuan down, with a note on what else there is", () => {
  const sichuan = place({ cuisine: "sichuan", rating: 4.7, ratings: 2000 });
  const cantonese = place({ cuisine: "cantonese", rating: 4.3, ratings: 300 });
  const l = { ...none, allergies: { chili: "avoid" as const } };
  assert.deepEqual(ranked([sichuan, cantonese]), [sichuan.id, cantonese.id]);
  assert.deepEqual(ranked([sichuan, cantonese], { limits: l }), [cantonese.id, sichuan.id]);
  assert.deepEqual(check(sichuan, l).concerns, [{ k: "allergy", allergen: "chili", level: "avoid" }]);
  assert.match(avoidTip("chili", "sichuan").zh, /不辣/);
});

test("the list: the same search gives the same list (nothing random)", () => {
  const here = { lat: center.lat, lng: center.lng };
  const twins = [place({ ...here, cuisine: "korean" }), place({ ...here, cuisine: "italian" })];
  const once = ranked(twins);
  for (let i = 0; i < 20; i++) assert.deepEqual(ranked(twins), once);
  // Equal scores: the place more people rated comes first.
  const more = place({ ...here, cuisine: "thai", rating: 4.3, ratings: 300 });
  const fewer = place({ ...here, cuisine: "thai", rating: 4.3, ratings: 299 });
  assert.equal(ranked([fewer, more]).indexOf(more.id) < ranked([fewer, more]).indexOf(fewer.id), true);
});

test("unknown opening hours: still possible, but after places known to be open", () => {
  const known = place({ id: "known", openNow: true });
  const unknown = place({ id: "unknown", openNow: undefined });
  assert.deepEqual(ranked([unknown, known]), ["known", "unknown"]);
  assert.deepEqual(ranked([unknown]), ["unknown"]);
});

test("likes pull a cuisine up", () => {
  const a = place({ cuisine: "thai" });
  const b = place({ cuisine: "ramen" });
  assert.equal(ranked([a, b], { likes: { ramen: 2 } })[0], b.id);
  assert.equal(ranked([a, b], { likes: { thai: 2 } })[0], a.id);
});

test("every place of a liked cuisine comes before the rest, however well rated the rest (Steve, 2026-11-11)", () => {
  // His table liked hot pot; JOEY (4.7, a list badge) came third and the hot pots seventh and eighth.
  const joey = place({ cuisine: "western", rating: 4.7, ratings: 9610, badges: [{ source: "vanmag", label: { zh: "最佳连锁", en: "Best chain" } }] });
  const others = Array.from({ length: 5 }, () => place({ cuisine: "brunch", rating: 4.6, ratings: 3000 }));
  const hotpots = [place({ cuisine: "hotpot", rating: 4.1, ratings: 1845 }), place({ cuisine: "hotpot", rating: 4.3, ratings: 3461 }), place({ cuisine: "hotpot", rating: 3.9, ratings: 500 })];
  const ids = ranked([joey, ...others, ...hotpots], { likes: { hotpot: 1 } });
  assert.deepEqual(ids.slice(0, 3).sort(), hotpots.map((p) => p.id).sort(), "all three hot pots first, no two-per-cuisine cap");
  assert.equal(ids[3], joey.id);
  // Two liked cuisines: the one more people liked first.
  const ramen = place({ cuisine: "ramen", rating: 4.0 });
  const two = ranked([joey, ...hotpots, ramen], { likes: { hotpot: 1, ramen: 2 } });
  assert.equal(two[0], ramen.id);
  // Liked and refused by as many: neither first nor last.
  const even = ranked([joey, hotpots[0], ramen], { likes: { hotpot: 1 }, bans: { hotpot: 1, ramen: 1 } });
  assert.deepEqual(even, [joey.id, hotpots[0].id, ramen.id]);
  // A liked cuisine someone is severely allergic to the food of still goes to the bottom.
  const chili = ranked([joey, ...hotpots], { likes: { hotpot: 2 }, limits: { ...none, allergies: { chili: "severe" } } });
  assert.equal(chili[0], joey.id);
});

test("a place hardly anyone has rated gives way to rated ones, unless it is a pick or on a list", () => {
  const unknown = place({ cuisine: "chinese", rating: 5, ratings: 3 });
  const rated = place({ cuisine: "cantonese", rating: 4.2, ratings: 300 });
  assert.deepEqual(ranked([unknown, rated]), [rated.id, unknown.id]);
  const picked = { ...unknown, recommend: { note: { zh: "好吃", en: "Good" }, links: [] } };
  assert.equal(ranked([picked, rated])[0], picked.id);
});

test("where people go comes first: thousands of ratings before a few more stars, within reason (Steve, 2026-12-22)", () => {
  // 「你应该优先推荐这些评论多的或者开业时间长的，评分可能低一点但是人家去的人多啊」. All in one city, open, and the same food.
  const richmond = { center: { lat: 49.17, lng: -123.13, label: "Richmond" }, range: "area" as const };
  const p = (id: string, rating: number, ratings: number, o: Partial<Place> = {}) => place({ id, cuisine: "chinese", rating, ratings, ...o });
  const order = (...ps: Place[]) => ranked(ps, { ...richmond, likes: { chinese: 1 } });
  assert.deepEqual(order(p("new", 4.9, 300), p("corner", 4.2, 200), p("everyone", 4.3, 3500), p("known", 4.6, 1500)), ["everyone", "known", "new", "corner"]);
  // Between places about as well known the stars decide, and a crowd doesn't save a poor one.
  assert.deepEqual(order(p("more", 4.4, 650), p("better", 4.8, 500)), ["better", "more"]);
  assert.deepEqual(order(p("foodcourt", 3.4, 4000), p("good", 4.5, 400)), ["good", "foodcourt"]);
  // Asked for 酸菜鱼 in a line: the first in Google's answer to that before a better known one further down it.
  assert.deepEqual(order(p("known", 4.4, 1500, { asked: 15 }), p("first", 4.4, 300, { asked: 1 })), ["first", "known"]);
  // On a list, it's known however few rated it on Google.
  const listed = p("listed", 4.5, 90, { badges: [{ source: "cra", label: { zh: "金奖", en: "Gold" } }] });
  assert.deepEqual(order(p("plain", 4.5, 400), listed), ["listed", "plain"]);
  // A severe allergy, 🚫 and what's closed go down all the same: only the order among equals changed.
  assert.deepEqual(order(p("shut", 4.3, 3500, { openNow: false, closesAt: undefined }), p("open", 4.2, 200)), ["open", "shut"]);
  // And its card says so.
  const why = (x: Place) => reasonsFor(x, { limits: none, ...richmond, now: NOW });
  assert.ok(why(p("a", 4.3, 3500)).includes("crowd"));
  assert.ok(!why(p("b", 4.3, 900)).includes("crowd") && !why(p("c", 3.4, 4000)).includes("crowd"));
});

test("years count too (Steve, 2026-12-22: 「评论多的或者开业时间长的」): an old place comes before a new one more people rate, not before one far better known", () => {
  const richmond = { center: { lat: 49.17, lng: -123.13, label: "Richmond" }, range: "area" as const };
  const y = new Date(NOW).getUTCFullYear();
  const p = (id: string, rating: number, ratings: number, years?: number) => place({ id, cuisine: "chinese", rating, ratings, ...(years ? { since: { year: y - years } } : {}) });
  const order = (...ps: Place[]) => ranked(ps, { ...richmond, likes: { chinese: 1 } });
  assert.deepEqual(order(p("new", 4.4, 1500), p("old", 4.2, 700, 45)), ["old", "new"]);
  assert.deepEqual(order(p("everyone", 4.3, 4500), p("old", 4.2, 700, 45)), ["everyone", "old"]);
  // The longer the better; and a poor place isn't good for being old.
  assert.deepEqual(order(p("twenty", 4.2, 700, 20), p("forty", 4.2, 700, 40), p("who knows", 4.2, 700)), ["forty", "twenty", "who knows"]);
  assert.deepEqual(order(p("poor", 3.4, 700, 45), p("good", 4.2, 700)), ["good", "poor"]);
  // Decades on the same street: known, however few rated it on Google.
  assert.equal(crowdOf(p("quiet", 4.4, 60, 45)), crowdOf(p("known", 4.4, 500)));
});

test("wait: dinner peak at a very popular place is red; quiet afternoon is green; our reports win", () => {
  const busy = place({ ratings: 3000, waitQuote: { text: "排了40分钟", author: "x" } });
  assert.equal(estimateWait(busy, { dow: 5, minutes: 19 * 60 }).level, 2);
  assert.equal(estimateWait(place({ ratings: 100 }), { dow: 2, minutes: 15 * 60 }).level, 0);
  const ours = place({ ratings: 100, ours: { up: 3, mid: 0, down: 0, waits: [30, 45, 30] } });
  const e = estimateWait(ours, { dow: 5, minutes: 19 * 60 });
  assert.equal(e.level, 2);
  assert.equal(e.ours, 30);
  assert.equal(estimateWait(ours, { dow: 2, minutes: 15 * 60 }).level, 1);
});

test("wait: late at night and between meals nobody queues, however famous the place (Steve, 2026-12-21: a Denny's at 11:16 pm)", () => {
  const dennys = place({ ratings: 10683, waitQuote: { text: "waited 45 minutes", author: "x" } });
  for (const minutes of [23 * 60 + 16, 15 * 60 + 30, 9 * 60]) assert.equal(estimateWait(dennys, { dow: 1, minutes }).level, 0, String(minutes));
  assert.equal(estimateWait(dennys, { dow: 5, minutes: 19 * 60 }).level, 2);
  const brunch = place({ cuisine: "brunch", ratings: 3000 });
  assert.ok(estimateWait(brunch, { dow: 0, minutes: 10 * 60 + 30 }).level > 0, "weekend brunch is another matter");
});

test("wait: a green estimate doesn't list what would make a queue, only what helps", () => {
  const quietButFamous = place({ ratings: 3000, reservable: true });
  const e = estimateWait(quietButFamous, { dow: 2, minutes: 15 * 60 });
  assert.equal(e.level, 0);
  assert.deepEqual(e.reasons, ["reservable"]);
  const dinner = estimateWait(place({ ratings: 3000 }), { dow: 5, minutes: 19 * 60 });
  assert.ok(dinner.level > 0 && dinner.reasons.includes("peak") && dinner.reasons.includes("veryPopular"));
});

test("travel minutes: city streets nearby, faster roads for longer drives", () => {
  assert.equal(travelMinutes(800, false), 13);
  assert.equal(travelMinutes(2000, true), 7);
  // The edge of each drive circle stays within its label.
  for (const id of ["drive5", "drive10", "drive15", "drive25", "drive40"] as const) {
    assert.ok(travelMinutes(RANGES[id].meters, true) <= RANGES[id].minutes! + 1, id);
  }
  // Richmond Centre to Coquitlam Centre, about 25 km in a straight line: around 40 minutes.
  const m = travelMinutes(25000, true);
  assert.ok(m >= 35 && m <= 45, String(m));
});

test("weekend dim sum time is peak for Cantonese", () => {
  const p = place({ cuisine: "cantonese", ratings: 600 });
  assert.equal(estimateWait(p, { dow: 0, minutes: 11 * 60 }).level, 1);
  assert.equal(estimateWait(p, { dow: 2, minutes: 11 * 60 }).level, 0);
});

test("votes: a veto knocks a card out; most approvals wins; ties go to the spinner", () => {
  const t = tally(["a", "b", "c"], [
    { approve: ["a", "b"], veto: null },
    { approve: ["a"], veto: null },
    { approve: ["b"], veto: "a" },
  ], () => 0);
  assert.equal(t.winner, "b");
  assert.deepEqual(t.tied, ["b"]);
  const tie = tally(["a", "b", "c"], [{ approve: ["a"], veto: null }, { approve: ["b"], veto: null }], () => 0.99);
  assert.deepEqual(tie.tied, ["a", "b"]);
  assert.equal(tie.winner, "b");
});

test("votes: if everything is vetoed, the least-vetoed stay in; nobody voting still gives a winner", () => {
  const t = tally(["a", "b"], [{ approve: [], veto: "a" }, { approve: [], veto: "a" }, { approve: ["b"], veto: "b" }], () => 0);
  assert.equal(t.winner, "b");
  const none = tally(["a", "b"], [], () => 0.5);
  assert.deepEqual(none.tied, ["a", "b"]);
});

test("votes: with nobody ticking anything, the spinner turns between the top of the list only", () => {
  const list = Array.from({ length: 40 }, (_, i) => `p${i}`);
  const t = tally(list, [{ approve: [], veto: "p0" }], () => 0.99);
  assert.deepEqual(t.tied, list.slice(1, 1 + NO_VOTES_POOL));
  // One tick anywhere on the list beats the top.
  assert.equal(tally(list, [{ approve: ["p33"], veto: null }], () => 0).winner, "p33");
});

test("ballots from phones are cleaned: unknown cards dropped, a vetoed card isn't also approved", () => {
  assert.deepEqual(cleanBallot({ approve: ["a", "zz", "b", "a"], veto: "b" }, ["a", "b"]), { approve: ["a"], veto: "b" });
  assert.deepEqual(cleanBallot({ approve: "a", veto: 3 }, ["a"]), { approve: [], veto: null });
});

test("limits from phones are cleaned", () => {
  assert.deepEqual(cleanLimits({ allergies: { peanut: "severe", rocks: "severe", egg: "maybe" }, halal: "yes", budget: 999 }), {
    allergies: { peanut: "severe" },
    custom: [],
    halal: false,
    vegetarian: false,
    budget: 0,
  });
});

test("severe chili puts the spicy cuisines last; 'don't eat chili' moves them down; neither takes them off", () => {
  const severe = { ...cleanLimits({}), allergies: { chili: "severe" as const } };
  for (const c of ["sichuan", "hotpot"] as const) {
    const v = check(place({ cuisine: c }), severe);
    assert.equal(v.ok, true);
    assert.deepEqual(v.concerns, [{ k: "allergy", allergen: "chili", level: "severe" }]);
  }
  assert.deepEqual(check(place({ cuisine: "cantonese" }), severe).concerns, []);
  const avoid = { ...cleanLimits({}), allergies: { chili: "avoid" as const } };
  assert.deepEqual(check(place({ cuisine: "sichuan" }), avoid), {
    ok: true,
    warnings: [{ k: "allergy", allergen: "chili", level: "avoid" }],
    concerns: [{ k: "allergy", allergen: "chili", level: "avoid" }],
  });
  const best = place({ cuisine: "sichuan", rating: 5, ratings: 5000 });
  const plain = place({ cuisine: "cantonese", rating: 3.6, ratings: 40 });
  assert.deepEqual(ranked([best, plain], { limits: severe }), [plain.id, best.id]);
});

test("the reviewed table (2026-11-05): every allergen is common in the cuisines built on it", () => {
  const severe = (a: AllergenId) => ({ ...cleanLimits({}), allergies: { [a]: "severe" as const } });
  const down = (a: AllergenId, c: CuisineId) => check(place({ cuisine: c }), severe(a)).concerns.length > 0;
  // Added on review, one per reason on the page.
  for (const c of ["hotpot", "hk_cafe", "taiwanese"] as const) assert.ok(down("peanut", c), `peanut ${c}`);
  for (const c of ["vegetarian", "brunch"] as const) assert.ok(down("treenut", c), `tree nuts ${c}`);
  for (const c of ["korean", "hotpot"] as const) assert.ok(down("shellfish", c), `shellfish ${c}`);
  for (const c of ["ramen", "hotpot"] as const) assert.ok(down("fish", c), `fish ${c}`);
  for (const c of ["ramen", "western"] as const) assert.ok(down("sesame", c), `sesame ${c}`);
  for (const c of ["vegetarian", "sea"] as const) assert.ok(down("soy", c), `soy ${c}`);
  assert.ok(down("egg", "brunch"));
  for (const c of ["brunch", "italian", "indian"] as const) assert.ok(down("dairy", c), `dairy ${c}`);
  for (const c of ["ramen", "italian"] as const) assert.ok(down("gluten", c), `gluten ${c}`);
  // Still open on the page: oyster sauce, and other Chinese for peanut.
  for (const c of ["chinese", "hk_cafe", "taiwanese"] as const) assert.ok(!down("shellfish", c), `shellfish ${c} is still a question`);
  assert.ok(!down("peanut", "chinese"));
  // Every allergen on the card has a list, and nothing on it is ever ruled out.
  for (const a of Object.keys(ALLERGENS) as AllergenId[]) {
    assert.ok(COMMON_IN[a]?.length, `${a} has cuisines`);
    for (const level of ["avoid", "severe"] as const) {
      for (const c of COMMON_IN[a]!) assert.ok(check(place({ cuisine: c }), { ...cleanLimits({}), allergies: { [a]: level } }).ok, `${a} ${level} ${c}`);
    }
  }
});

test("notes: every allergen has a plain line, and each cuisine-specific one is about a cuisine it moves down", () => {
  for (const a of Object.keys(ALLERGENS) as AllergenId[]) {
    assert.ok(AVOID_GENERIC[a].zh && AVOID_GENERIC[a].en, `${a} generic`);
    for (const [c, tip] of Object.entries(AVOID_TIPS[a] ?? {})) {
      assert.ok(COMMON_IN[a]!.includes(c as CuisineId), `${a} tip for ${c}, which ${a} doesn't move down`);
      assert.ok(tip!.zh && tip!.en, `${a} ${c} in both languages`);
    }
    for (const c of COMMON_IN[a]!) assert.ok(avoidTip(a, c).zh.length > 4);
  }
  // Chili, the example from the owner: every spicy cuisine has its own line.
  for (const c of COMMON_IN.chili!) assert.notEqual(avoidTip("chili", c), AVOID_GENERIC.chili, c);
});

test("what a place mainly serves comes from its name and Google type, at most three, the specific over the general", () => {
  assert.deepEqual(dishesFor("台北牛肉面 Taipei Beef Noodle", ["taiwanese_restaurant", "restaurant"]), ["beef_noodle"]);
  assert.deepEqual(dishesFor("兰州拉面 Lanzhou Hand-Pulled Noodle", ["chinese_noodle_restaurant"]), ["lanzhou"]);
  assert.deepEqual(dishesFor("Kintaro Ramen", ["ramen_restaurant"], "ramen"), ["ramen"]);
  assert.deepEqual(dishesFor("Seoul Table BBQ", ["korean_restaurant"], "korean"), ["kbbq"]);
  assert.deepEqual(dishesFor("HK BBQ Master", ["chinese_restaurant"], "cantonese"), ["siu_mei"]);
  assert.deepEqual(dishesFor("Earls Kitchen + Bar", ["sushi_restaurant", "seafood_restaurant"], "western"), [], "a bit of everything: mainly nothing");
  assert.deepEqual(dishesFor("Harbour Grill", ["bar_and_grill", "sushi_restaurant", "seafood_restaurant", "steak_house"], "western"), []);
  assert.deepEqual(dishesFor("Blue Water Cafe", ["seafood_restaurant", "restaurant"], "seafood"), ["seafood"]);
  assert.deepEqual(dishesFor("Harbour Oyster Bar", ["seafood_restaurant"]), ["oysters"]);
  assert.deepEqual(dishesFor("小龙虾 Crawfish House", []), ["crawfish"]);
  assert.deepEqual(dishesFor("Golden Dragon", ["chinese_restaurant"]), [], "a name that says nothing more: nothing guessed");
  assert.ok(dishesFor("点心 粥 云吞面 Dim Sum Congee Wonton Noodle", ["dim_sum_restaurant"]).length <= MAX_DISHES);
  for (const d of dishesFor("麻辣烫 酸菜鱼 烤鱼 Pho Banh Mi Pizza", [])) assert.ok(DISHES[d], d);
  // Chinese hand-pulled noodles aren't a ramen shop.
  assert.equal(guessCuisine("兰州拉面", "chinese_restaurant"), "northern");
  assert.equal(guessCuisine("台北牛肉面", "chinese_restaurant"), "taiwanese");
});

test("typed items: cleaned, merged without duplicates, and never leave a place out", () => {
  const a = cleanLimits({ custom: [{ name: "  香菜 ", level: "avoid" }, { name: "Pork", level: "severe" }, { name: "" }, { name: "香菜" }, 42] });
  assert.deepEqual(a.custom, [
    { name: "香菜", level: "avoid" },
    { name: "Pork", level: "severe" },
  ]);
  const b = cleanLimits({ custom: [{ name: "香菜", level: "severe" }, { name: "pork" }, { name: "x".repeat(40) }] });
  assert.equal(b.custom[2].name.length, 16);
  assert.equal(cleanLimits({ custom: Array.from({ length: 20 }, (_, i) => ({ name: `item ${i}` })) }).custom.length, 6);
  const table = mergeLimits([a, b]);
  assert.deepEqual(table.custom.slice(0, 2), [
    { name: "香菜", level: "severe" },
    { name: "Pork", level: "severe" },
  ]);
  const v = check(place({ cuisine: "sichuan" }), table);
  assert.equal(v.ok, true);
  assert.deepEqual(v.warnings[0], { k: "custom", name: "香菜", level: "severe" });
});

test("someone doesn't eat beef: places built on it go further down and say so, the others don't (2026-12-22)", () => {
  const at = (name: string, more: Partial<Place> = {}) => place({ name, cuisine: "chinese", dishes: dishesFor(name), ...more });
  for (const [name, food] of [
    ["台北牛肉面", "牛肉"], ["台北牛肉面 Taipei Beef Noodle", "beef"], ["Lanzhou Noodle", "牛"], ["Baco Burger", "beef"], ["Gyu-Kaku", "牛肉"], ["Pho Tan", "牛肉"], ["The Keg Steakhouse", "red meat"],
    ["豚骨拉麵", "猪肉"], ["Saku Tonkatsu", "pork"], ["小肥羊火锅", "羊肉"], ["小肥羊火鍋", "lamb"], ["Church's Chicken", "鸡肉"], ["鸡公煲", "chicken"], ["全聚德烤鸭", "duck"],
    ["Kishimoto Sushi", "生的"], ["云南野生菌火锅", "蘑菇"], ["老北京卤煮", "内脏"], ["牛蛙王", "牛蛙"], ["Tofu House", "tofu"],
  ]) assert.ok(builtOn(at(name), food), `${name} · ${food}`);
  for (const [name, food] of [
    ["羊城小馆", "羊肉"], ["鸡西大冷面", "鸡肉"], ["鸡尾酒吧", "鸡肉"], ["鸡蛋仔", "鸡肉"], ["牛奶甜品", "牛肉"], ["海底捞火锅", "牛肉"], ["Hamilton Street Grill", "pork"], ["蜀香川菜", "香菜"], ["辣府火锅", "辣"], ["Tom's Diner", "to"],
  ]) assert.ok(!builtOn(at(name), food), `${name} · ${food}`);
  assert.ok(builtOn(place({ name: "Hy's", cuisine: "steak" }), "牛肉"), "a steakhouse, whatever it's called");
  // Known for two things, one of them something else: there is something else to eat.
  assert.ok(!builtOn(place({ name: "Golden Dragon", dishes: ["ramen", "sushi"] }), "猪肉"));

  const beef = at("台北牛肉面", { rating: 4.9, ratings: 3000 });
  const other = at("蜀香川菜", { rating: 4.0, ratings: 300 });
  const no = (level: "avoid" | "severe"): Limits => ({ ...none, custom: [{ name: "牛肉", level }] });
  assert.deepEqual(ranked([beef, other]), [beef.id, other.id]);
  assert.deepEqual(ranked([beef, other], { limits: no("avoid") }), [other.id, beef.id], "further down");
  assert.deepEqual(check(beef, no("avoid")).concerns, [{ k: "food", name: "牛肉", level: "avoid" }], "and it says why");
  assert.deepEqual(check(other, no("avoid")).concerns, []);
  const pasta = place({ name: "Pasta", cuisine: "italian", rating: 3.6, ratings: 40 });
  assert.equal(ranked([beef, pasta], { likes: { chinese: 2 }, limits: no("severe") }).at(-1), beef.id, "an allergy: at the bottom, even of what the table wants");
  // In the reader's language, whichever it was said in.
  assert.deepEqual([foodName("牛"), foodName("pork"), foodName("螺蛳粉")], [{ zh: "牛肉", en: "Beef" }, { zh: "猪肉", en: "Pork" }, undefined]);
  for (const n of OTHER_FOODS) assert.ok(foodName(n.word), `${n.word} has a name in both languages`);
});

test("queue mentions in Chinese and English reviews", () => {
  for (const yes of ["周末排了40分钟", "要排很久", "排長隊", "等位一小时", "等了半天", "We waited 45 minutes", "long line out the door", "expect a lineup", "wait about 30 min"]) assert.ok(mentionsQueue(yes), yes);
  for (const no of ["服务很好，菜很好吃", "Great food, friendly staff", "排骨很好吃"]) assert.ok(!mentionsQueue(no), no);
});


// ---- how far, and where ----

test("what a line asks of a place: what has it goes up, what says it hasn't goes down, what doesn't say stays", () => {
  const ctx = { center: { lat: 49.2, lng: -123.1 }, range: "drive10" as const, now: vancouverMs({ y: 2026, m: 12, d: 22 }, 18 * 60) };
  const s = (traits: Traits | undefined, has?: HasId[]) => score(place({ lat: 49.2, lng: -123.1, traits }), { ...ctx, has });
  assert.equal(s(undefined, ["parking"]), s(undefined));
  const order = [["freeLot"], ["freeStreet"], ["valet"], ["paidStreet"], undefined, []] as (ParkingId[] | undefined)[];
  const points = order.map((parking) => s({ parking }, ["parking"]));
  assert.deepEqual([...points].sort((a, b) => b - a), points, "a free lot first, a place with nowhere to park last");
  assert.equal(new Set(points).size, points.length);
  assert.ok(s({ outdoor: true }, ["patio"]) > s({ outdoor: true }));
  assert.ok(s({ outdoor: false }, ["patio"]) < s({ outdoor: false }));
  assert.ok(s({ outdoor: true, dogs: true }, ["patio", "dogs"]) > s({ outdoor: true }, ["patio", "dogs"]));
  assert.equal(has(place({ traits: { access: true } }), "access"), true);
  assert.deepEqual(parkingOf(place({ traits: { parking: ["paidStreet", "freeLot"] } })), ["freeLot", "paidStreet"], "the easiest first");
});

test("areas: naming Richmond means in Richmond, by the city in the address (Steve, 2026-12-21)", () => {
  const richmond = areaOf("Richmond")!;
  const start = { lat: richmond.lat, lng: richmond.lng, label: "Richmond" };
  const at = (lat: number, lng: number, address?: string) => ({ lat, lng, address });
  assert.equal(inReach(at(49.1662, -123.1361, "8171 Ackroyd Rd #160, Richmond"), start, "area"), true);
  assert.equal(inReach(at(49.1255, -123.1815, "3711 Bayview St, Richmond"), start, "area"), true, "Steveston is Richmond");
  assert.equal(inReach(at(49.2094, -123.1165, "8415 Granville St, Vancouver"), start, "area"), false, "Marpole, across the river, isn't");
  assert.equal(inReach(at(49.2273, -123.0, "4700 Kingsway, Burnaby"), start, "area"), false);
  // No city in its address: by the city's edges.
  assert.equal(inReach(at(49.17, -123.13, "Richmond Centre food court"), start, "area"), true);
  assert.equal(inReach(at(49.2094, -123.1165), start, "area"), false);
  // A neighbourhood is a circle; a range is a circle too, whatever city it runs into.
  const kits = areaOf("Kitsilano")!;
  assert.equal(inReach(at(49.2684, -123.15, "2000 W 4th Ave, Vancouver"), { ...kits, label: kits.en }, "area"), true);
  assert.equal(inReach(at(49.2827, -123.1207, "800 Robson St, Vancouver"), { ...kits, label: kits.en }, "area"), false);
  assert.equal(inReach(at(49.2094, -123.1165, "8415 Granville St, Vancouver"), start, "drive15"), true);
  assert.equal(cityOf("5137 Kingsway, Burnaby"), "burnaby");
  assert.equal(cityOf("1550 E 27th St, North Vancouver"), "north vancouver");
  assert.equal(cityOf("Metropolis at Metrotown"), undefined);
});

test("areas: 「别去 downtown」 is asked back where the capsule is on downtown, or on the whole city around it", () => {
  const on = (en: string) => ({ lat: areaOf(en)!.lat, lng: areaOf(en)!.lng, label: en });
  const downtown = areaOf("Downtown")!;
  assert.equal(shares(on("Downtown"), downtown), true);
  assert.equal(shares(on("Vancouver"), downtown), true, "the whole city has it in it");
  assert.equal(shares(on("Kitsilano"), downtown), false);
  assert.equal(shares(on("Richmond"), downtown), false);
  assert.equal(shares(on("Steveston"), areaOf("Richmond")!), true);
  assert.equal(shares(on("Port Moody"), areaOf("Coquitlam")!), false, "two cities next door");
  // From a phone's own position: by whether it's in it.
  assert.equal(shares({ lat: 49.2838, lng: -123.1187 }, downtown), true);
  assert.equal(shares({ lat: 49.2266, lng: -123.003 }, downtown), false);
});

test("areas: each knows its own middle, and names phones kept from before still mean something", () => {
  for (const n of NEIGHBOURHOODS) {
    assert.ok(inReach({ lat: n.lat, lng: n.lng }, { lat: n.lat, lng: n.lng, label: n.en }, "area"), n.en);
    assert.ok(n.lat > 48.9 && n.lat < 49.6 && n.lng > -123.6 && n.lng < -122.2, `${n.en} is in Greater Vancouver`);
    if (n.cities) assert.ok(n.box, `${n.en}: a city has edges`);
    assert.ok(reachOf({ label: n.en }, "area").meters <= 50_000);
  }
  assert.equal(new Set(NEIGHBOURHOODS.map((n) => n.en)).size, NEIGHBOURHOODS.length);
  assert.equal(areaOf("Richmond Centre / Aberdeen")?.en, "Richmond");
  assert.equal(areaOf("North Van Lonsdale")?.en, "North Vancouver");
  for (const bad of ["Atlantis", "constructor", 3, undefined]) assert.equal(areaOf(bad), undefined);
  // "In the area" without an area is a drive around the phone.
  assert.equal(usualRange("area", {}), "drive10");
  assert.equal(usualRange("area", { label: "Richmond" }), "area");
  assert.equal(usualRange("walk10", { label: "Richmond" }), "walk10");
  assert.equal(reachOf({}, "area").meters, RANGES.drive10.meters);
});

test("areas: in one, how far a place is from its middle says nothing", () => {
  const richmond = areaOf("Richmond")!;
  const here = { lat: richmond.lat, lng: richmond.lng, label: "Richmond" };
  const near = place({ lat: here.lat, lng: here.lng, rating: 4.3 });
  const far = place({ lat: here.lat - 0.04, lng: here.lng - 0.04, rating: 4.4 });
  assert.equal(ranked([near, far], { center: here, range: "area" })[0], far.id);
  assert.equal(ranked([near, far], { center: here, range: "drive15" })[0], near.id);
  assert.ok(!reasonsFor(near, { limits: none, center: here, range: "area", now: NOW }).includes("near"));
});

test("ranges: every range sits under one tab, nearer first; any distance is Google's widest circle", () => {
  const all = Object.keys(RANGES) as RangeId[];
  const listed = Object.values(RANGE_MODES).flat();
  assert.deepEqual([...listed].sort(), [...all].sort());
  for (const [mode, ids] of Object.entries(RANGE_MODES)) {
    for (const id of ids) assert.equal(RANGES[id].mode, mode);
    for (let i = 1; i < ids.length; i++) assert.ok(RANGES[ids[i]].meters > RANGES[ids[i - 1]].meters, `${ids[i]} reaches further`);
  }
  assert.equal(RANGES.any.meters, 50_000);
  // The old four keep their sizes, so tables started before this change still search the same.
  assert.deepEqual([RANGES.walk10.meters, RANGES.walk20.meters, RANGES.drive15.meters, RANGES.drive25.meters], [800, 1600, 6000, 12000]);
});

test("ranges: only real range names count (not 'toString' or anything else on an object)", () => {
  assert.ok(isRange("walk5") && isRange("any"));
  for (const bad of ["toString", "__proto__", "constructor", "walk7", "", null, 3]) assert.equal(isRange(bad), false);
});

// ---- what the meal is for ----

test("the occasion: what Google says about a place moves it, never off the list", () => {
  const plain = place({ cuisine: "italian", rating: 4.4, ratings: 800, price: 30 });
  const dateNight = place({ cuisine: "italian", rating: 4.4, ratings: 800, price: 30, reservable: true, traits: { wine: true, cocktails: true } });
  const fast = place({ cuisine: "western", rating: 4.4, ratings: 800, price: 12, traits: { fastFood: true, kind: "fastFood" } });
  const when = { at: NOW };
  assert.equal(occasionFit(dateNight, "casual", when).points, 0);
  assert.ok(occasionFit(dateNight, "date", when).points > occasionFit(plain, "date", when).points);
  assert.ok(occasionFit(fast, "date", when).points < 0);
  assert.deepEqual(ranked([fast, plain, dateNight], { occasion: "date" }), [dateNight.id, plain.id, fast.id]);
  assert.equal(ranked([fast, plain, dateNight], { occasion: "date" }).length, 3);
  // Groups and kids for a family; open late at night.
  const family = place({ traits: { kids: true, kidsMenu: true, groups: true }, reservable: true });
  assert.ok(occasionFit(family, "family", when).points >= 0.5);
  const late = place({ cuisine: "chinese_bbq", closesAt: NOW + 6 * 3600_000 });
  const early = place({ cuisine: "chinese_bbq", closesAt: NOW + 1 * 3600_000 });
  assert.ok(occasionFit(late, "latenight", { at: NOW, close: late.closesAt }).points > occasionFit(early, "latenight", { at: NOW, close: early.closesAt }).points);
  assert.deepEqual(occasionFit(early, "latenight", { at: NOW, close: early.closesAt }).off, { k: "early" });
  // One person: noodles before a barbecue meant for a group.
  assert.ok(occasionFit(place({ cuisine: "noodles", price: 15 }), "solo", when).points > occasionFit(place({ cuisine: "kbbq", price: 15 }), "solo", when).points);
  // A card says when a place suits the occasion.
  const r = reasonsFor(dateNight, { limits: none, center, range: "walk20", occasion: "date", now: NOW });
  assert.ok(r.includes("fits"));
  assert.ok(!reasonsFor(plain, { limits: none, center, range: "walk20", occasion: "casual", now: NOW }).includes("fits"));
  // Every occasion has both languages and an emoji.
  for (const o of OCCASION_IDS) assert.ok(OCCASIONS[o].zh && OCCASIONS[o].en && OCCASIONS[o].emoji, o);
});

test("a business dinner: the 4.5★ bagel shop goes last and says why; booked rooms with wine come first (Steve, 2026-11-11)", () => {
  const bagels = place({
    name: "Siegel's Bagels",
    cuisine: "brunch",
    rating: 4.5,
    ratings: 2521,
    price: 10,
    priceTo: 20,
    traits: { kind: "breakfast", dinner: true },
    about: "Down-to-earth shop with housemade bagels & breakfast sandwiches in unfussy surrounds.",
  });
  const banquet = place({ cuisine: "cantonese", rating: 4.2, ratings: 1500, price: 30, reservable: true, traits: { groups: true, wine: true }, about: "Elegant Cantonese seafood restaurant with private rooms for banquets" });
  const steak = place({ cuisine: "steak", rating: 4.3, ratings: 900, price: 60, reservable: true, traits: { wine: true, cocktails: true, fineDining: true } });
  const noodles = place({ cuisine: "noodles", rating: 4.6, ratings: 3000, price: 12 });
  const cafe = place({ cuisine: "cafe", rating: 4.7, ratings: 1200, price: 8, traits: { kind: "cafe" } });
  const ids = ranked([bagels, cafe, noodles, banquet, steak], { occasion: "business" });
  assert.deepEqual(ids.slice(0, 2).sort(), [banquet.id, steak.id].sort(), "the places for it first, whatever the stars");
  assert.deepEqual(ids.slice(-2).sort(), [bagels.id, cafe.id].sort(), "the ones plainly not for it last");
  const off = occasionFit(bagels, "business", { at: NOW });
  assert.deepEqual(off.off, { k: "kind", kind: "breakfast" });
  assert.equal(off.suits, false);
  const fit = occasionFit(banquet, "business", { at: NOW });
  assert.ok(fit.suits);
  assert.deepEqual(fit.why, ["upscale", "private", "reservable"]);
  // Never off the list: everything is still there, and with nobody liking anything the top six skip
  // the places plainly not for it.
  assert.equal(ids.length, 5);
});

test("the meal: at dinner a place that doesn't do dinner, or mostly does breakfast and coffee, goes after the rest", () => {
  const brunch = place({ cuisine: "brunch", rating: 4.8, ratings: 2000, traits: { kind: "breakfast", dinner: false } });
  const coffee = place({ cuisine: "cafe", rating: 4.8, ratings: 2000, traits: { kind: "cafe" } });
  const diner = place({ cuisine: "western", rating: 4.0, ratings: 200 });
  const hk = place({ cuisine: "hk_cafe", rating: 4.0, ratings: 200, traits: { kind: "cafe" } });
  assert.deepEqual(occasionFit(brunch, "casual", { at: NOW }).off, { k: "meal", meal: "dinner" });
  assert.deepEqual(occasionFit(coffee, "casual", { at: NOW }).off, { k: "meal", meal: "dinner", kind: "cafe" });
  assert.equal(occasionFit(hk, "casual", { at: NOW }).off, undefined, "a 茶餐厅 is a restaurant");
  assert.deepEqual(ranked([brunch, coffee, diner, hk]).slice(-2).sort(), [brunch.id, coffee.id].sort());
  // At lunch the brunch place is fine; one that doesn't do lunch isn't.
  const noon = vancouverMs({ y: 2026, m: 10, d: 23 }, 12 * 60);
  assert.equal(occasionFit(brunch, "casual", { at: noon }).off, undefined);
  assert.deepEqual(occasionFit(place({ traits: { lunch: false } }), "casual", { at: noon }).off, { k: "meal", meal: "lunch" });
  assert.equal(mealOf(NOW), "dinner");
  assert.equal(mealOf(noon), "lunch");
});

test("the family: a bar goes last; kids' menus and family restaurants first", () => {
  const bar = place({ rating: 4.7, ratings: 900, traits: { kind: "bar", beer: true } });
  const kids = place({ cuisine: "chinese", rating: 4.0, ratings: 400, traits: { kids: true, kidsMenu: true, family: true } });
  const plain = place({ cuisine: "thai", rating: 4.3, ratings: 400 });
  assert.deepEqual(ranked([bar, plain, kids], { occasion: "family" }), [kids.id, plain.id, bar.id]);
  assert.deepEqual(occasionFit(bar, "family", { at: NOW }).off, { k: "kind", kind: "bar" });
  assert.deepEqual(occasionFit(kids, "family", { at: NOW }).why, ["kids", "kidsMenu"]);
});

// ---- planning ahead ----

test("Vancouver is UTC-7 all year, whatever a phone's time-zone table says: nothing asks one", async () => {
  // Noon on 22 December 2026. A phone from before B.C. stopped changing its clocks says 11:00.
  assert.equal(vancouverMs({ y: 2026, m: 12, d: 22 }, 12 * 60), Date.parse("2026-12-22T19:00:00Z"));
  assert.deepEqual(vancouverClock(Date.parse("2026-12-23T06:59:00Z")), { dow: 2, minutes: 23 * 60 + 59 });
  const src = new URL("../src/", import.meta.url);
  for (const file of await readdir(src, { recursive: true })) {
    if (/\.tsx?$/.test(file)) assert.ok(!/America\/|timeZone: (?!"UTC")/.test(await readFile(new URL(file, src), "utf8")), `${file} asks a time-zone table`);
  }
});

test("Vancouver wall-clock times both ways, in every season", () => {
  for (const [day, minutes] of [[{ y: 2026, m: 3, d: 8 }, 12 * 60], [{ y: 2026, m: 7, d: 1 }, 18 * 60 + 30], [{ y: 2026, m: 11, d: 12 }, 18 * 60 + 30], [{ y: 2026, m: 12, d: 31 }, 23 * 60 + 30]] as const) {
    const ms = vancouverMs(day, minutes);
    assert.equal(vancouverClock(ms).minutes, minutes, JSON.stringify(day));
    assert.deepEqual(vancouverDay(ms), day);
  }
  // The day after, across a month's end.
  assert.deepEqual(vancouverDay(vancouverMs({ y: 2026, m: 10, d: 31 }, 20 * 60), 1), { y: 2026, m: 11, d: 1 });
});

test("a planned time from a phone: at least a quarter hour ahead and within four weeks", () => {
  assert.equal(cleanAt(NOW + 5 * 60_000, NOW), null, "that's now");
  assert.equal(cleanAt(NOW - 3600_000, NOW), null);
  assert.equal(cleanAt(NOW + 9 * 24 * 3600_000, NOW), NOW + 9 * 24 * 3600_000, "next week's Saturday");
  assert.equal(cleanAt(NOW + 29 * 24 * 3600_000, NOW), null, "beyond the four weeks");
  assert.equal(cleanAt("tomorrow", NOW), null);
  assert.equal(cleanAt(NOW + 3600_000 + 1234, NOW), NOW + 3600_000);
  // A plan whose time has come is now.
  assert.equal(mealTime(NOW + PLANNED_FROM - 1, NOW), NOW);
  assert.equal(mealTime(NOW + 2 * 3600_000, NOW), NOW + 2 * 3600_000);
  assert.equal(mealTime(null, NOW), NOW);
});

test("the quick choices are the lunches and dinners still ahead", () => {
  // NOW is Thursday 7 pm in Vancouver: tonight's dinner has started, tomorrow's lunch and dinner are ahead.
  assert.deepEqual(mealSlots(NOW).map((s) => s.id), ["lunch1", "dinner1"]);
  const morning = vancouverMs(vancouverDay(NOW), 9 * 60);
  assert.deepEqual(mealSlots(morning).map((s) => s.id), ["lunch0", "dinner0", "lunch1", "dinner1"]);
  assert.equal(vancouverClock(mealSlots(morning)[1].at).minutes, 18 * 60 + 30);
});

test("planned or now: open by its hours, or for a place without any, by Google's 'open now'", () => {
  const tomorrow = vancouverDay(NOW, 1);
  const lunchOnly = place({ openNow: false, hours: [[vancouverMs(tomorrow, 11 * 60), vancouverMs(tomorrow, 15 * 60)]] });
  const dinner = place({ openNow: false, hours: [[vancouverMs(tomorrow, 17 * 60), vancouverMs(tomorrow, 22 * 60)]] });
  const noHours = place({ openNow: true });
  const lunch = vancouverMs(tomorrow, 12 * 60);
  const tea = vancouverMs(tomorrow, 14 * 60 + 30);
  assert.equal(isOpen(lunchOnly, NOW, lunch), true);
  assert.equal(isOpen(dinner, NOW, lunch), false);
  assert.equal(isOpen(noHours, NOW, lunch), undefined, "no hours: can't tell");
  assert.equal(isOpen(noHours, NOW), true, "now: Google's open-now");
  assert.equal(closingTime(lunchOnly, NOW, lunch), vancouverMs(tomorrow, 15 * 60));
  // Tomorrow's lunch: the lunch place and the one we can't tell about; not the dinner one. At 14:30
  // the lunch place closes too soon.
  assert.deepEqual([lunchOnly, dinner, noHours].map((p) => doorOf(p, NOW, lunch)), ["open", "closed", "unknown"]);
  assert.deepEqual([lunchOnly, dinner, noHours].map((p) => doorOf(p, NOW, tea)), ["closing", "closed", "unknown"]);
  // And now: by its hours, or without any, Google's open-now.
  assert.deepEqual([lunchOnly, dinner, noHours].map((p) => doorOf(p, NOW)), ["closed", "closed", "open"]);
  // A place we have hours for comes before one we don't.
  assert.deepEqual(ranked([noHours, lunchOnly], { at: lunch }), [lunchOnly.id, noHours.id]);
});


test("a list for the occasion: it moves a place up and comes first among its badges", () => {
  const romantic = { source: "opentable", label: { zh: "最浪漫", en: "Most romantic" }, year: 2026, occasions: ["date"] };
  const michelin = { source: "michelin", label: { zh: "米其林", en: "MICHELIN" }, year: 2026 };
  const vanmag = { source: "vanmag", label: { zh: "金奖", en: "Gold" }, year: 2026 };
  const canada = { source: "canada100", label: { zh: "百佳", en: "100 Best" }, year: 2026 };
  const lateList = { source: "dailyhive", label: { zh: "深夜", en: "Late" }, year: 2024, occasions: ["latenight"] };
  const p = place({ cuisine: "steak", reservable: true, badges: [michelin, vanmag, canada, lateList, romantic] });
  assert.deepEqual(badgesFor(p.badges, "date").map((b) => b.source), ["opentable", "michelin", "vanmag", "canada100"]);
  assert.deepEqual(badgesFor(p.badges, "latenight")[0].source, "dailyhive");
  assert.equal(badgesFor(p.badges, "casual").length, 4);
  const listed = occasionFit(p, "date", { at: NOW });
  assert.equal(listed.why[0], "listed");
  const plain = place({ cuisine: "steak", reservable: true, badges: [michelin] });
  assert.ok(Math.abs(listed.points - occasionFit(plain, "date", { at: NOW }).points - 0.6) < 1e-9);
  // A late-night list says nothing about a business dinner: not even "acclaimed".
  const lateOnly = place({ cuisine: "western", badges: [lateList] });
  assert.equal(occasionFit(lateOnly, "business", { at: NOW }).points, occasionFit(place({ cuisine: "western" }), "business", { at: NOW }).points);
});

test("halal (Steve, 2026-12-03): a place that says so leads its reasons with it; one the halal search found is checked as likely", () => {
  const halal: Limits = { ...none, halal: true };
  assert.equal(reasonsFor(place({ halal: "yes" }), { limits: halal, center, range: "walk20", now: NOW })[0], "halal");
  assert.ok(!reasonsFor(place({ halal: "yes" }), { limits: none, center, range: "walk20", now: NOW }).includes("halal"), "only for a halal table");
  assert.deepEqual(check(place({ halal: "maybe", cuisine: "cantonese" }), halal).concerns, [{ k: "halal", likely: true }]);
  assert.deepEqual(check(place({ cuisine: "cantonese" }), halal).concerns, [{ k: "halal", likely: false }]);
  assert.deepEqual(check(place({ halal: "yes", cuisine: "cantonese" }), halal).concerns, []);
});

test("closed places: the ones that open soon before the ones shut the next day too", () => {
  const h = 3600_000;
  const soon = place({ id: "soon", cuisine: "sichuan", rating: 3.9, ratings: 200, openNow: false, hours: [[NOW + 3 * h, NOW + 10 * h]] });
  const tomorrow = place({ id: "tomorrow", cuisine: "sichuan", rating: 4.8, ratings: 900, openNow: false, hours: [[NOW + 27 * h, NOW + 34 * h]] });
  const away = place({ id: "away", cuisine: "sichuan", rating: 4.9, ratings: 900, openNow: false, hours: [] });
  assert.deepEqual(ranked([away, tomorrow, soon], { likes: { sichuan: 1 } }), ["soon", "away", "tomorrow"]);
});

test("a Japanese grill is grilling at the table: 自助烤肉 finds the one that is all you can eat first", () => {
  assert.ok(dishesFor("Gyubee Japanese Grill", ["japanese_restaurant"]).includes("yakiniku"));
  assert.ok(dishesFor("Gyu-Kaku Japanese BBQ", ["japanese_restaurant"]).includes("yakiniku"));
  const all = place({ id: "all", cuisine: "izakaya", also: ["ayce"], dishes: ["yakiniku"], rating: 4.2, ratings: 500 });
  const dishes = place({ id: "dishes", cuisine: "izakaya", dishes: ["yakiniku"], rating: 4.8, ratings: 4000 });
  assert.deepEqual(ranked([dishes, all], { likes: { ayce: 1, kbbq: 1 }, people: [["ayce", "kbbq"]] }), ["all", "dishes"]);
});
