// Which Google searches one pick runs. Google gives at most 20 restaurants per search. Round 1 comes
// before the search, so it knows what the table wants, and what it wants is what gets searched for
// (Steve, 2026-12-21: 「我选了附近的川菜，结果竟然出现了这些餐厅？」; three of the four searches used to
// be for anything at all): the words someone typed themselves ("酸菜鱼"), all you can eat of a food
// when both were liked, then each cuisine; with one or two things wanted, each is asked for a second way.
//
// And all of it (Steve, 2026-12-22: 「我选了明晚西温中餐，你就给我四个？Lao Cai 为什么没上榜，我需要你把所有的
// 都列出来」). A search by Google's place types looks in a circle and gives the 20 most popular in it. The
// circle around West Vancouver has downtown in it, across the water, and downtown had all 20. So in a
// city the words are asked too: a search by words can be held to the city's own edges, and it says when
// there is more than it gave (a page token). What comes back full of what they want is asked for its
// next page (nextOf) before anything else is, and what's still left after that is kept for 接着找 (dig):
// the same words again in smaller and smaller parts of the area, until Google has no more.
//
// One search is left for everything else around, for whoever changes their mind: the occasion's kinds of
// place, or late at night the ones still open. With nothing wanted, all of them are for the area: its most
// popular, the occasion's, then the nearest when walking, smaller circles inside a drive, other
// neighbourhoods for "any distance". Never more than SEARCHES_PER_PICK. For an occasion, the searches that
// aren't for a liked cuisine leave out kinds of place plainly not for it (no bagel shops or cafés for a
// business dinner, no bars for the family, no breakfast places at dinner time).
import { NEIGHBOURHOODS, reachOf, type Box } from "./areas";
import { CUISINES } from "./cuisines";
import { distanceMeters, vancouverClock } from "./clock";
import { isCuisineName } from "./intent-local";
import { mealOf, type OccasionId } from "./occasion";
import type { Center, CuisineId, RangeId } from "./types";

export interface Point {
  lat: number;
  lng: number;
}

export interface SearchCall {
  center: Point;
  /** Meters. */
  radius: number;
  rank: "POPULARITY" | "DISTANCE";
  /** A Nearby Search for these Google place types (only ones from its "Table A"); or */
  types?: string[];
  /** a Text Search for these words. */
  text?: string;
  /** A Text Search is held to a rectangle: a city's own edges, where they are known. */
  box?: Box;
  /** The next page of a Text Search that had more: the same search, with Google's token for it. */
  page?: string;
  /** A Text Search for places that are open right now (Nearby Search can't ask that). */
  openNow?: boolean;
  /** The cuisines round 1 liked that this search is for. */
  foods?: CuisineId[];
  /** For everything else around: it gives way to more of what they want. */
  spare?: boolean;
  /** The words are the table's own, as someone typed them. */
  words?: boolean;
  /** The occasion this search is for (its kinds of place). */
  occasion?: OccasionId;
  /** Google main types it leaves out (Nearby Search only): kinds of place plainly not for the occasion. */
  exclude?: string[];
  /** The search for halal places, for a table where someone eats halal only. */
  halal?: boolean;
}

export interface PlanOptions {
  /** Round 1's liked cuisines, most liked first. */
  liked?: readonly CuisineId[];
  /** The food in the line someone typed, in their own words (Intent.words). */
  words?: string;
  /** The meal is now: late at night, everything else around is asked for by what's still open. */
  now?: boolean;
  /** What the meal is for, and when (ms since epoch; the meal decides what's left out at dinner). */
  occasion?: OccasionId;
  at?: number;
  /** Someone at the table eats halal only. */
  halal?: boolean;
}

/** Kinds of place each occasion looks for in a search of its own (all in Google's Table A). */
export const OCCASION_TYPES: Partial<Record<OccasionId, string[]>> = {
  business: ["fine_dining_restaurant", "steak_house", "seafood_restaurant", "oyster_bar_restaurant", "cantonese_restaurant", "french_restaurant", "sushi_restaurant"],
  date: ["fine_dining_restaurant", "french_restaurant", "italian_restaurant", "wine_bar", "mediterranean_restaurant", "tapas_restaurant", "spanish_restaurant", "oyster_bar_restaurant", "japanese_izakaya_restaurant", "bistro", "steak_house"],
  birthday: ["korean_barbecue_restaurant", "hot_pot_restaurant", "steak_house", "seafood_restaurant", "fine_dining_restaurant", "japanese_izakaya_restaurant", "cantonese_restaurant", "brazilian_restaurant"],
  family: ["family_restaurant", "dim_sum_restaurant", "cantonese_restaurant", "chinese_restaurant", "buffet_restaurant", "pizza_restaurant", "italian_restaurant", "japanese_restaurant", "korean_restaurant", "diner"],
  friends: ["hot_pot_restaurant", "korean_barbecue_restaurant", "japanese_izakaya_restaurant", "gastropub", "brewpub", "pub", "bar_and_grill", "mexican_restaurant", "tapas_restaurant", "yakitori_restaurant"],
  colleagues: ["hot_pot_restaurant", "korean_barbecue_restaurant", "chinese_restaurant", "cantonese_restaurant", "dim_sum_restaurant", "japanese_izakaya_restaurant", "gastropub", "korean_restaurant", "buffet_restaurant"],
  solo: ["ramen_restaurant", "noodle_shop", "chinese_noodle_restaurant", "vietnamese_restaurant", "dumpling_restaurant", "japanese_curry_restaurant", "soup_restaurant", "taiwanese_restaurant", "sushi_restaurant"],
  latenight: ["korean_barbecue_restaurant", "hot_pot_restaurant", "ramen_restaurant", "noodle_shop", "chinese_noodle_restaurant", "diner", "pub", "korean_restaurant", "japanese_izakaya_restaurant", "chicken_wings_restaurant", "dumpling_restaurant"],
};

/** Coffee, tea, bakeries, desserts and snacks. */
const SWEETS_T = ["coffee_shop", "coffee_stand", "coffee_roastery", "cat_cafe", "dog_cafe", "tea_house", "bakery", "cake_shop", "pastry_shop", "dessert_shop", "dessert_restaurant", "ice_cream_shop", "donut_shop", "juice_shop", "acai_shop", "candy_store", "chocolate_shop", "confectionery"];
/** Counters: fast food, sandwiches, food courts, takeout only. */
const COUNTER_T = ["fast_food_restaurant", "food_court", "sandwich_shop", "deli", "meal_takeaway", "meal_delivery", "pizza_delivery", "cafeteria", "snack_bar", "hot_dog_stand", "hot_dog_restaurant", "salad_shop"];
/** Cafés and breakfast places. */
const CAFE_T = ["cafe", "bagel_shop", "breakfast_restaurant", "brunch_restaurant"];
/** Bars. */
const BAR_T = ["bar", "pub", "irish_pub", "sports_bar", "night_club", "cocktail_bar", "lounge_bar", "wine_bar", "hookah_bar", "beer_garden", "brewery", "winery"];

/** What each occasion's general searches leave out. */
const EXCLUDE: Partial<Record<OccasionId, string[]>> = {
  business: [...SWEETS_T, ...COUNTER_T, ...CAFE_T],
  date: [...SWEETS_T, ...COUNTER_T],
  birthday: [...SWEETS_T, ...COUNTER_T, ...CAFE_T],
  colleagues: [...SWEETS_T, ...COUNTER_T],
  family: [...BAR_T, ...SWEETS_T],
  friends: SWEETS_T,
};
/** And at dinner, for an occasion other than "just a meal", late night or one person: breakfast places. */
const DINNER_EXCLUDE = ["bagel_shop", "breakfast_restaurant", "brunch_restaurant", "bakery", "donut_shop", "coffee_shop", "cafe"];

/** The Google main types an occasion's general searches leave out at `at`. */
export function excludedFor(occasion: OccasionId | undefined, at: number | undefined): string[] {
  if (!occasion) return [];
  const out = new Set(EXCLUDE[occasion] ?? []);
  const plain = occasion === "casual" || occasion === "latenight" || occasion === "solo";
  if (!plain && at !== undefined && mealOf(at) === "dinner") for (const x of DINNER_EXCLUDE) out.add(x);
  return [...out];
}

/** Google bills each search: this many at most for one pick (it was 2 until 2026-11-05). */
export const SEARCHES_PER_PICK = 4;
/** Google gives at most this many places in one answer. */
export const PAGE = 20;

/** Circles at least this wide (walk 15 and up, every drive) are also asked in parts. */
export const SPLIT_FROM = 1200;
/** A part sits this far out from the middle and is this wide (both × the radius): inside the circle. */
const PART_OFFSET = 0.45;
const PART_RADIUS = 0.55;
/** "Any distance" asks around other neighbourhoods instead, each a circle this wide. */
const ANCHOR_RADIUS = 3000;

const RESTAURANT = ["restaurant"];

/** Most kitchens are shut from about here to about there (minutes after midnight). */
const LATE_FROM = 21 * 60;
const LATE_TO = 10 * 60 + 30;
const isLate = (at: number) => {
  const { minutes } = vancouverClock(at);
  return minutes >= LATE_FROM || minutes < LATE_TO;
};

/** A food as it follows "all you can eat". */
const AYCE_OF: Partial<Record<CuisineId, string>> = { japanese: "sushi", izakaya: "Japanese BBQ", cantonese: "dim sum", chinese_bbq: "Chinese BBQ skewers", steak: "barbecue", indian: "Indian buffet", italian: "pizza", chinese: "Chinese buffet" };
const allYouCanEat = (c: CuisineId) => `all you can eat ${AYCE_OF[c] ?? CUISINES[c].en.split(" · ")[0]}`;

/**
 * Cuisines near enough that one search can ask for several of them, when the table likes more than there
 * are searches for (all of 中餐 at one tap). Hot pot is on its own: to Google such a place is often nothing
 * else, and "Chinese restaurant" doesn't find it.
 */
const KIN: readonly (readonly CuisineId[])[] = [
  ["cantonese", "hk_cafe", "sichuan", "taiwanese", "shanghai", "northern", "noodles", "chinese_bbq", "chinese"],
  ["hotpot"],
  ["japanese", "ramen", "izakaya"],
  ["korean", "kbbq"],
  ["vietnamese", "thai", "filipino", "sea", "indian"],
  ["italian", "french", "mediterranean", "middle_eastern"],
  ["western", "steak", "mexican", "seafood"],
  ["brunch", "cafe", "vegetarian"],
  ["ayce"],
];

/** What the table likes, in at most `most` searches: each food its own, or else each with its kin, the least wanted together. */
function bundles(foods: CuisineId[], most: number): CuisineId[][] {
  if (foods.length <= most) return foods.map((c) => [c]);
  const out: CuisineId[][] = [];
  for (const c of foods) {
    const kin = KIN.find((k) => k.includes(c));
    const with_ = out.find((b) => kin?.includes(b[0]));
    if (with_) with_.push(c);
    else out.push([c]);
  }
  while (out.length > Math.max(1, most)) out.splice(-2, 2, out.slice(-2).flat());
  return out;
}

/** The words that ask for these foods. 其他中餐 among them means any Chinese restaurant will do. */
function wordsFor(foods: readonly CuisineId[]): string {
  if (foods.length === 1) return CUISINES[foods[0]].search!.text;
  if (foods.includes("chinese") && foods.every((c) => CUISINES[c].group === "chinese")) return CUISINES.chinese.search!.text;
  const names = foods.map((c) => CUISINES[c].en.split(" · ")[0]);
  return `${names.slice(0, -1).join(", ")} or ${names.at(-1)} restaurant`;
}

/** Google takes at most this many types in one search. */
const MAX_TYPES = 50;
const typesFor = (foods: readonly CuisineId[]): string[] => [...new Set(foods.flatMap((c) => CUISINES[c].search!.types ?? CUISINES[c].search!.near ?? []))].slice(0, MAX_TYPES);

/** What gets searched for what the table wants: at most `room` searches, the surest first. */
function wants(circle: Pick<SearchCall, "center" | "radius" | "rank" | "box">, o: PlanOptions, room: number): SearchCall[] {
  const { box, ...round } = circle;
  const byWords = (text: string, more: Partial<SearchCall>): SearchCall => ({ ...round, text, ...more, ...(box ? { box } : {}) });
  const byTypes = (foods: CuisineId[]): SearchCall => ({ ...round, types: typesFor(foods), foods });
  const typed = (c: CuisineId) => !!CUISINES[c].search!.types;
  const liked = (o.liked ?? []).filter((c) => CUISINES[c]?.search);
  const others = liked.filter((c) => c !== "ayce");
  // 自助 and 烤肉 together are one thing: all-you-can-eat Korean BBQ. Google finds it by those words. (Next to
  // a whole group of the menu it's one more kind of place.)
  const together = liked.includes("ayce") && others.length > 0 && others.length <= 2;
  const foods = together ? others : liked;

  const list: SearchCall[] = [];
  // (Only a cuisine's name, 中餐: that is what the searches for the cuisine ask already.)
  if (o.words && !(liked.length && isCuisineName(o.words))) list.push(byWords(o.words, { words: true }));
  if (together) for (const c of foods) list.push(byWords(allYouCanEat(c), { foods: [c] }));
  const each = bundles(foods, room - list.length);
  /** A second way to ask, when there's a search to spare for it: the ones the first didn't have. */
  const again: SearchCall[] = [];
  const few = each.length <= 2;
  if (box) {
    // In a city by words, held to its edges; then the most popular of what they like in the circle around it.
    for (const b of each) list.push(byWords(wordsFor(b), { foods: b }));
    const known = foods.length > 2 ? foods : foods.filter(typed);
    if (few && known.length) again.push(byTypes(known));
  } else {
    // In a circle by type, the most popular in it first; what Google has no type for by words.
    for (const b of each) list.push(b.length > 1 || typed(b[0]) ? byTypes(b) : byWords(wordsFor(b), { foods: b }));
    if (few) for (const b of each) if (b.length > 1) again.push(byWords(wordsFor(b), { foods: b }));
  }
  if (few && !again.length) for (const b of each) if (b.length === 1) again.push(byWords(CUISINES[b[0]].search!.more, { foods: b }));

  const out: SearchCall[] = [];
  const said = new Set<string>();
  const take = (c: SearchCall, most: number) => {
    const key = c.text?.toLowerCase() ?? c.types!.join();
    if (out.length < most && !said.has(key)) out.push(c);
    said.add(key);
  };
  for (const c of list) take(c, room);
  // Those leave one for more of what the others find, or for what else there is.
  for (const c of again) take(c, room - 1);
  return out;
}

/** The searches for one pick (see the top of this file), at most SEARCHES_PER_PICK. The last is `spare` when something is wanted. */
export function searchPlan(from: Center, range: RangeId, o: PlanOptions = {}, random: () => number = Math.random): SearchCall[] {
  const reach = reachOf(from, range);
  const middle = { lat: (reach.area ?? from).lat, lng: (reach.area ?? from).lng };
  const circle = { center: middle, radius: reach.meters, rank: "POPULARITY" as const, ...(reach.area?.box ? { box: reach.area.box } : {}) };
  const { box, ...round } = circle;
  const held = box ? { box } : {};
  const leftOut = excludedFor(o.occasion, o.at);
  /** A search not for a liked cuisine: it leaves out what the occasion rules out (never a type it asks for). */
  const general = (c: SearchCall): SearchCall => {
    const exclude = leftOut.filter((x) => !c.types?.includes(x));
    return exclude.length && c.types ? { ...c, exclude } : c;
  };
  const calls: SearchCall[] = [];
  // Someone eats halal only: halal places get a search of their own (Steve, 2026-12-03: the most
  // popular nearby had none, and Hui Flavor, halal in its name, never came in). Google has no halal
  // type to search by, so it's by words.
  if (o.halal) calls.push({ ...round, text: "halal restaurant", halal: true, ...held });
  const kinds = o.occasion && OCCASION_TYPES[o.occasion];
  const late = !!o.now && o.at !== undefined && isLate(o.at);
  const everything = general({ ...round, types: RESTAURANT });
  /** Whatever a city has, held to its edges. */
  const inCity: SearchCall | undefined = box && { ...round, text: "restaurant", box };
  const forOccasion = kinds ? general({ ...round, types: [...kinds], occasion: o.occasion }) : undefined;
  const stillOpen: SearchCall | undefined = late ? { ...round, text: "restaurant", openNow: true, ...held } : undefined;

  const wanted = wants(circle, o, SEARCHES_PER_PICK - calls.length - (stillOpen ? 1 : 0));
  if (wanted.length) {
    calls.push(...wanted);
    if (stillOpen) calls.push(stillOpen);
    else if (calls.length < SEARCHES_PER_PICK) calls.push({ ...(inCity ?? forOccasion ?? everything), spare: true });
    return calls;
  }

  calls.unshift(everything);
  if (stillOpen) calls.push(stillOpen);
  if (forOccasion) calls.push(forOccasion);
  if (inCity && calls.length < SEARCHES_PER_PICK) return [...calls, inCity];
  if (reach.mode === "walk" && calls.length < SEARCHES_PER_PICK) calls.push(general({ ...round, rank: "DISTANCE", types: RESTAURANT }));
  const left = SEARCHES_PER_PICK - calls.length;
  if (left <= 0) return calls;
  if (range === "any") {
    // Other neighbourhoods inside the circle, not the one this pick starts from.
    const others = NEIGHBOURHOODS.filter((n) => !n.cities && distanceMeters(middle, n) > ANCHOR_RADIUS && distanceMeters(middle, n) + ANCHOR_RADIUS <= reach.meters);
    for (const n of shuffled(others, random).slice(0, left)) calls.push(general({ center: { lat: n.lat, lng: n.lng }, radius: ANCHOR_RADIUS, rank: "POPULARITY", types: RESTAURANT }));
  } else if (reach.meters >= SPLIT_FROM) {
    const turn = random() * 2 * Math.PI;
    for (let i = 0; i < left; i++) {
      calls.push(general({ center: offset(middle, PART_OFFSET * reach.meters, turn + (i * 2 * Math.PI) / left), radius: PART_RADIUS * reach.meters, rank: "POPULARITY", types: RESTAURANT }));
    }
  }
  return calls;
}

/** The rectangle a Text Search looks in: the city's own edges, or the square around the circle (what lands outside is dropped). */
export function boxOf(c: Pick<SearchCall, "center" | "radius" | "box">): Box {
  if (c.box) return c.box;
  const lat = c.radius / 111_320;
  const lng = c.radius / (111_320 * Math.cos((c.center.lat * Math.PI) / 180));
  return [c.center.lat - lat, c.center.lng - lng, c.center.lat + lat, c.center.lng + lng];
}

// ---- all of it: the next page, then the same words in smaller parts of the area ----

/** An answer with at least this many of what they want (of the 20) is still on the subject: more of it is worth asking for. */
export const ON_TOPIC = 8;

/**
 * What to ask when a search came back full: its next page, or, by types (Google turns no pages there),
 * the same foods by words. Nothing when Google said that was all.
 */
export function nextOf(c: SearchCall, got: { places: number; token?: string }): SearchCall | undefined {
  if (c.text) return got.token ? { ...c, page: got.token } : undefined;
  if (!c.foods?.length || got.places < PAGE) return undefined;
  const { types: _types, exclude: _exclude, ...rest } = c;
  return { ...rest, text: wordsFor(c.foods) };
}

/** Words that had more to give in a part of the area when the searches for one pick were used up. Nothing of Google's in it. */
export interface Lead {
  text: string;
  box: Box;
  foods?: CuisineId[];
}

/** A search that isn't finished, as a lead for later. */
export const leadOf = (c: SearchCall): Lead => ({ text: c.text ?? wordsFor(c.foods ?? ["chinese"]), box: boxOf(c), ...(c.foods ? { foods: c.foods } : {}) });

/** A part of the area narrower than this (meters) isn't split again. */
const SMALLEST = 150;

const across = ([s, w, n, e]: Box) => ({ high: (n - s) * 111_320, wide: (e - w) * 111_320 * Math.cos((((s + n) / 2) * Math.PI) / 180) });

/** A part in two, across its longer side, with as many of the places found so far on each side: where the restaurants are is where it has to look closest. */
export function halves(box: Box, known: readonly Point[]): [Box, Box] {
  const [s, w, n, e] = box;
  const { high, wide } = across(box);
  const upright = high >= wide;
  const inside = known.filter((p) => p.lat >= s && p.lat <= n && p.lng >= w && p.lng <= e).map((p) => (upright ? p.lat : p.lng)).sort((a, b) => a - b);
  const [from, to] = upright ? [s, n] : [w, e];
  const middle = inside.length >= 4 ? (inside[inside.length / 2 - 1 | 0] + inside[inside.length / 2 | 0]) / 2 : (from + to) / 2;
  // Never a sliver: at least a tenth on each side.
  const cut = Math.min(to - (to - from) / 10, Math.max(from + (to - from) / 10, middle));
  return upright ? [[s, w, cut, e], [cut, w, n, e]] : [[s, w, n, cut], [s, cut, n, e]];
}

/**
 * 接着找: the searches of one more go at what's left, and the leads that have to wait for the next. One lead
 * takes four parts, two or more take two each, first come first.
 */
export function digPlan(leads: readonly Lead[], known: readonly Point[]): { calls: SearchCall[]; later: Lead[] } {
  const now = leads.slice(0, SEARCHES_PER_PICK / 2);
  const parts = now.flatMap((l) => {
    const two = halves(l.box, known);
    return (now.length === 1 ? two.flatMap((b) => halves(b, known)) : two).map((box) => ({ ...l, box }));
  });
  const calls = parts.map(({ text, box, foods }): SearchCall => {
    const { high, wide } = across(box);
    return { center: { lat: (box[0] + box[2]) / 2, lng: (box[1] + box[3]) / 2 }, radius: Math.round(Math.max(high, wide) / 2), rank: "POPULARITY", text, box, ...(foods ? { foods } : {}) };
  });
  return { calls, later: leads.slice(now.length) };
}

/** Is a part still worth splitting? */
export const splits = (box: Box): boolean => Math.max(across(box).high, across(box).wide) > SMALLEST;

/** Looking further when nothing wanted is inside: this many times as far, at least and at most this many meters. */
const FURTHER = 3;
const FURTHER_MIN = 12_000;
const FURTHER_MAX = 25_000;

/**
 * Nothing the table wants is inside what it asked for (no 川菜 within a ten-minute walk): one more
 * search, wider, so the answer is "the nearest one is there" and never a list of something else.
 */
export function furtherSearch(from: Center, range: RangeId, o: PlanOptions): SearchCall | undefined {
  const reach = reachOf(from, range);
  if (reach.mode === "any") return undefined;
  const middle = { lat: (reach.area ?? from).lat, lng: (reach.area ?? from).lng };
  const circle = { center: middle, radius: Math.min(FURTHER_MAX, Math.max(FURTHER_MIN, reach.meters * FURTHER)), rank: "DISTANCE" as const };
  // By Google's type where it has one: only that search can ask for the nearest.
  const typed = o.liked?.find((c) => CUISINES[c]?.search?.types);
  return typed ? { ...circle, types: [...CUISINES[typed].search!.types!], foods: [typed] } : wants(circle, o, 1)[0];
}

/** A point `meters` from `c` in the direction `angle` (0 = north, clockwise). */
function offset(c: Point, meters: number, angle: number): Point {
  return {
    lat: c.lat + (meters * Math.cos(angle)) / 111_320,
    lng: c.lng + (meters * Math.sin(angle)) / (111_320 * Math.cos((c.lat * Math.PI) / 180)),
  };
}

function shuffled<T>(xs: readonly T[], random: () => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
