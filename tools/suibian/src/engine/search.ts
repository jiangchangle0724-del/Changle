// Which Google searches one pick runs. Google gives at most 20 restaurants per search. Round 1 comes
// before the search, so it knows what the table wants, and what it wants is what gets searched for
// (Steve, 2026-12-21: 「我选了附近的川菜，结果竟然出现了这些餐厅？」; three of the four searches used to
// be for anything at all): the words someone typed themselves ("酸菜鱼"), all you can eat of a food
// when both were liked, then each cuisine by Google's place types or, where Google has none, by words;
// with one or two things wanted, each is asked for a second way, in the other language. One search is
// left for everything else around, for whoever changes their mind: the occasion's kinds of place, or
// late at night the ones still open. With nothing wanted, all of them are for the area: its most
// popular, the occasion's, then the nearest when walking, smaller circles inside a drive or a city,
// other neighbourhoods for "any distance". Never more than SEARCHES_PER_PICK. For an occasion, the
// searches that aren't for a liked cuisine leave out kinds of place plainly not for it (no bagel shops
// or cafés for a business dinner, no bars for the family, no breakfast places at dinner time).
import { NEIGHBOURHOODS, reachOf, type Box } from "./areas";
import { CUISINES } from "./cuisines";
import { distanceMeters, vancouverClock } from "./clock";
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
  /** a Text Search for these words, for a cuisine Google has no type for. */
  text?: string;
  /** A Text Search is held to a rectangle: a city's own edges, where they are known. */
  box?: Box;
  /** A Text Search for places that are open right now (Nearby Search can't ask that). */
  openNow?: boolean;
  /** The cuisine round 1 liked that this search is for. */
  cuisine?: CuisineId;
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
/** Of those, at most this many Text Searches (a separate Google quota, with a free allowance of its own). */
export const TEXT_SEARCHES_PER_PICK = 3;
/** Google takes at most this many types in one search. */
const MAX_TYPES = 50;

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

/** What gets searched for what the table wants, the surest first: at most `room` of them, `texts` by words. */
function wants(circle: Pick<SearchCall, "center" | "radius" | "rank" | "box">, o: PlanOptions, room: number, texts: number): SearchCall[] {
  const { box, ...round } = circle;
  const byWords = (text: string, more: Partial<SearchCall>): SearchCall => ({ ...round, text, ...more, ...(box ? { box } : {}) });
  const liked = (o.liked ?? []).filter((c) => CUISINES[c]?.search);
  const foods = liked.filter((c) => c !== "ayce");
  const ayce = liked.includes("ayce");
  const main = (c: CuisineId): SearchCall => {
    const want = CUISINES[c].search!;
    return want.types ? { ...round, types: [...want.types], cuisine: c } : byWords(want.text!, { cuisine: c });
  };
  const list: SearchCall[] = [];
  if (o.words) list.push(byWords(o.words, { words: true }));
  // 自助 and 烤肉 together are one thing: all-you-can-eat Korean BBQ. Google finds it by those words.
  if (ayce) for (const c of foods.slice(0, 2)) list.push(byWords(allYouCanEat(c), { cuisine: c }));
  list.push(...foods.map(main));
  if (ayce && !foods.length) list.push(main("ayce"));
  // One or two things wanted: each a second way, in the other language.
  const few = foods.length ? foods : ayce ? (["ayce"] as const) : [];
  if (few.length <= 2) for (const c of few) list.push(byWords(CUISINES[c].search!.more, { cuisine: c }));

  const out: SearchCall[] = [];
  for (const c of list) {
    if (c.text) {
      if (out.length < room && texts > 0 && !out.some((x) => x.text?.toLowerCase() === c.text!.toLowerCase())) {
        out.push(c);
        texts -= 1;
      }
    } else if (out.length < room) out.push(c);
    else {
      // No search left for it: the last search by type for something they like asks for this one too.
      const last = [...out].reverse().find((x) => x.types);
      if (last?.types && last.types.length + c.types!.length <= MAX_TYPES) last.types.push(...c.types!);
    }
  }
  return out;
}

/** The searches for one pick (see the top of this file), at most SEARCHES_PER_PICK. */
export function searchPlan(from: Center, range: RangeId, o: PlanOptions = {}, random: () => number = Math.random): SearchCall[] {
  const reach = reachOf(from, range);
  const middle = { lat: (reach.area ?? from).lat, lng: (reach.area ?? from).lng };
  const circle = { center: middle, radius: reach.meters, rank: "POPULARITY" as const, ...(reach.area?.box ? { box: reach.area.box } : {}) };
  const { box, ...round } = circle;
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
  if (o.halal) calls.push({ ...round, text: "halal restaurant", halal: true, ...(box ? { box } : {}) });
  const kinds = o.occasion && OCCASION_TYPES[o.occasion];
  const late = !!o.now && o.at !== undefined && isLate(o.at);
  const everything = general({ ...round, types: RESTAURANT });
  const forOccasion = kinds ? general({ ...round, types: [...kinds], occasion: o.occasion }) : undefined;
  const stillOpen: SearchCall | undefined = late ? { ...round, text: "restaurant", openNow: true, ...(box ? { box } : {}) } : undefined;

  const wanted = wants(circle, o, SEARCHES_PER_PICK - 1 - calls.length, TEXT_SEARCHES_PER_PICK - calls.length - (stillOpen ? 1 : 0));
  if (wanted.length) return [...calls, ...wanted, stillOpen ?? forOccasion ?? everything];

  calls.unshift(everything);
  if (stillOpen) calls.push(stillOpen);
  if (forOccasion) calls.push(forOccasion);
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
  return typed ? { ...circle, types: [...CUISINES[typed].search!.types!], cuisine: typed } : wants(circle, o, 1, 1)[0];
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
