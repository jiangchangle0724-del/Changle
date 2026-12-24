// The words the rules speak: places, people's limits, votes. Shared by server, room and phones.

export type Lang = "zh" | "en";
export type Text = Record<Lang, string>;

export type CuisineId =
  // Chinese
  | "cantonese"
  | "hk_cafe"
  | "sichuan"
  | "hotpot"
  | "taiwanese"
  | "shanghai"
  | "northern"
  | "noodles"
  | "chinese_bbq"
  | "chinese"
  // the rest of Asia
  | "japanese"
  | "ramen"
  | "izakaya"
  | "korean"
  | "kbbq"
  | "vietnamese"
  | "thai"
  | "filipino"
  /** Malaysian, Singaporean, Indonesian. */
  | "sea"
  | "indian"
  // Western and the rest
  | "italian"
  | "mexican"
  /** American: burgers, diners, pubs, casual chains. */
  | "western"
  | "steak"
  | "french"
  | "mediterranean"
  | "middle_eastern"
  | "seafood"
  | "vegetarian"
  | "brunch"
  | "cafe"
  /**
   * All you can eat (自助, 放题): a way of eating more than a cuisine, so a place is mostly this as
   * well as its cuisine (Steve, 2026-11-18).
   */
  | "ayce"
  | "other";

export type AllergenId = "peanut" | "treenut" | "shellfish" | "fish" | "sesame" | "soy" | "chili" | "egg" | "dairy" | "gluten";

/**
 * "avoid": I don't eat it. "severe": a real allergy. Neither rules a place out (the owner's call,
 * 2026-11-11): places where it is common move down the list, severe ones to the very bottom, each
 * with a note on what can still be ordered.
 */
export type AllergyLevel = "avoid" | "severe";

/** Per-person budget ceiling in whole CAD; 0 means no limit. The diet card offers BUDGETS, a line can say any ("人均30"). */
export type Budget = number;

/** Something not on the list, typed by the person (香菜, pork, mushrooms…). */
export interface CustomItem {
  name: string;
  level: AllergyLevel;
}

/** One person's limits. Never shown to others with their name on it. Only the budget rules a place out. */
export interface Limits {
  allergies: Partial<Record<AllergenId, AllergyLevel>>;
  /** Can't be matched to cuisines, so these only warn. */
  custom: CustomItem[];
  halal: boolean;
  vegetarian: boolean;
  budget: Budget;
}

export const NO_LIMITS: Limits = { allergies: {}, custom: [], halal: false, vegetarian: false, budget: 0 };

/** What someone wrote about a place on Google, with what Google's terms want beside it: who, when, and the way to the review itself. */
export interface Said {
  by: string;
  /** Their Google profile, and their picture. */
  uri?: string;
  face?: string;
  stars?: number;
  /** When (ms since epoch). */
  at?: number;
  text: string;
  /** In the table's language by Google's translation. */
  translated?: true;
  /** The review itself, on Google Maps. */
  url?: string;
  /** It says how long they queued. */
  queue?: true;
}

/** A restaurant as the rules see it, made from Google Places (or demo data) plus our own numbers. */
export interface Place {
  /** Google place_id (the only Google field we may keep). Demo places start with "demo-". */
  id: string;
  name: string;
  /** Its main cuisine: what its card says first (cuisineGuess). */
  cuisine: CuisineId;
  /** Other cuisines it plainly is too (a hot pot place that grills skewers): round 1's 👍 and 🚫 count for them. */
  also?: CuisineId[];
  /** Also on its long menu, by Google's tags (the sushi at a grill): it counts for allergies, not for what the table wants. */
  menu?: CuisineId[];
  lat: number;
  lng: number;
  /** Google rating 1–5 and how many people rated. */
  rating?: number;
  ratings?: number;
  /** Rough lowest price per person in CAD, from Google's price range or level. */
  price?: number;
  /** Highest price per person in CAD, when Google gives a range. */
  priceTo?: number;
  /** "$" to "$$$$". */
  priceLabel?: string;
  /** Up to three dishes it's known for, guessed from its name and Google type (keys of DISHES). */
  dishes?: string[];
  /** Google's AI summary of the place (English only in Canada), shown with its disclosure and a flag link. */
  summary?: { text: string; disclosure: string; flag?: string };
  openNow?: boolean;
  /** When it next closes (ms since epoch). */
  closesAt?: number;
  /** When it's open in the coming week, as [opens, closes] in ms since epoch (Google's dated hours); empty when it's shut all week. */
  hours?: [number, number][];
  /** What `hours` covers ends here (ms since epoch). */
  hoursTo?: number;
  /** Its usual week, as [opens, closes] in minutes from Sunday 0:00: for a meal after `hoursTo`. */
  week?: [number, number][];
  /** When it opens next (ms since epoch), as Google says for a place that is closed. */
  opensNext?: number;
  reservable?: boolean;
  /** What Google says about it beyond the food, for the occasion (occasion.ts). */
  traits?: Traits;
  /** Google's servesVegetarianFood; undefined when Google doesn't say. */
  veg?: boolean;
  /** "yes": says halal in its name or description. "maybe": the search for halal places found it. */
  halal?: "yes" | "maybe";
  phone?: string;
  mapsUrl?: string;
  photo?: string;
  /** Who took the photo; Google requires showing this with it. */
  photoBy?: { name: string; uri?: string };
  /** A Google review that mentions queueing, with its author (shown with attribution). */
  waitQuote?: { text: string; author: string };
  /** What people say on Google, in the order Google gives them: only for a card at the top or opened (Kept, places.ts). */
  said?: Said[];
  /** Google's one-line description of the place (its editorial summary), when it has one. */
  about?: string;
  /** Google's short address, used to tell branches of the same name apart. */
  address?: string;
  /** Greater Vancouver lists it is on (Michelin, Vancouver Magazine…), from src/data/lists.json. */
  badges?: Badge[];
  /** Steve's own pick for it: a line of why, and food-blogger posts about it (src/data/picks.json). */
  recommend?: Recommend;
  /** The year it opened, for places we know to be long open (src/data/since.json): Google doesn't say. */
  since?: Since;
  /** Our own post-meal numbers for this place. */
  ours?: PlaceStats;
  /** The search for the table's own words ("酸菜鱼") found it: its place in Google's answer, from 1. */
  asked?: number;
  /** Those words are in its name, and in few others': it's the place they mean ("海底捞"). */
  named?: boolean;
  /** Outside what the table asked for, and shown because nothing they wanted is inside. */
  far?: boolean;
  demo?: boolean;
}

/** Google's "atmosphere" fields (good for groups, kids, serves wine…) and a few of its types. */
export interface Traits {
  groups?: boolean;
  kids?: boolean;
  kidsMenu?: boolean;
  wine?: boolean;
  beer?: boolean;
  cocktails?: boolean;
  dessert?: boolean;
  music?: boolean;
  outdoor?: boolean;
  /** Where to leave the car, as Google has it; empty when it says there is nowhere. */
  parking?: ParkingId[];
  dogs?: boolean;
  /** Good for watching a game. */
  sports?: boolean;
  /** A wheelchair gets in. */
  access?: boolean;
  /** Google calls it fast food, a bar or pub, or fine dining (any of its types). */
  fastFood?: boolean;
  bar?: boolean;
  fineDining?: boolean;
  /** Google calls it a family restaurant, or a buffet. */
  family?: boolean;
  buffet?: boolean;
  /** Which meals Google says it serves. */
  breakfast?: boolean;
  brunch?: boolean;
  lunch?: boolean;
  dinner?: boolean;
  /** You can eat there (false: takeout only). */
  dineIn?: boolean;
  /** The kind of place, from Google's main type, when it isn't a plain restaurant. */
  kind?: PlaceKind;
}

/**
 * A place that isn't a sit-down restaurant, from Google's main type: a café or tea house, a bakery or
 * dessert shop, a breakfast or bagel place, a counter (sandwiches, food court, takeout only), fast
 * food, or a bar.
 */
export type PlaceKind = "cafe" | "sweets" | "breakfast" | "counter" | "fastFood" | "bar";

/** A kind of parking Google knows (has.ts). */
export type ParkingId = "freeLot" | "freeGarage" | "freeStreet" | "paidLot" | "paidGarage" | "paidStreet" | "valet";

export interface PlaceStats {
  up: number;
  mid: number;
  down: number;
  /** Reported waits in minutes (most recent last, at most 20). */
  waits: number[];
}

export type RangeId =
  | "walk5"
  | "walk10"
  | "walk15"
  | "walk20"
  | "walk30"
  | "drive5"
  | "drive10"
  | "drive15"
  | "drive25"
  | "drive40"
  | "any"
  /** In the area that was named or picked, all of it and nothing else (areas.ts). */
  | "area";

/** How the range is measured: on foot, by car, not at all (all of Greater Vancouver), or by an area's edges. */
export type RangeMode = "walk" | "drive" | "any" | "area";

/** A list a restaurant is on, e.g. "Michelin Bib Gourmand 2025". Facts only, with where it says so. */
export interface Badge {
  /** Which list (an id in lists.json's sources). */
  source: string;
  label: Text;
  year?: number;
  url?: string;
  /** A list for an occasion (most romantic, best private rooms, family-friendly, late night…): which ones. */
  occasions?: string[];
}

/** When a place opened, and the page that says so. */
export interface Since {
  year: number;
  url?: string;
}

/** A post about a place on a food-blogger platform (小红书, 抖音, TikTok, Instagram, YouTube, a blog). */
export interface RecommendLink {
  platform: string;
  url: string;
  title?: string;
}

/** Someone's own recommendation of a place, written for this app. */
export interface Recommend {
  note: Text;
  by?: string;
  links: RecommendLink[];
}

export interface Center {
  lat: number;
  lng: number;
  /** The area it is (areas.ts), when one was named or picked instead of GPS. */
  label?: string;
}

export type MoodPick = "like" | "ban";

export interface Ballot {
  approve: string[];
  veto: string | null;
}

export interface Rating {
  overall: "up" | "mid" | "down";
  liked: boolean;
  /** Minutes waited: 0, 15, 30 or 45 (45 or more). */
  wait: 0 | 15 | 30 | 45;
}
