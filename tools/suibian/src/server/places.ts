// Restaurants from Google Places API (New), or made-up demo ones when no key is set.
//
// Google's terms: everything except the place id is fetched fresh for each room and dropped when
// the room ends; we only keep place ids next to our own numbers. Field masks keep each request to
// the fields we use (Google bills by the fields asked for).
import {
  CUISINES, ON_TOPIC, PAGE, SEARCHES_PER_PICK, WEEK_MINUTES, boxOf, cuisineGuess, cuisineHeard, cuisinesNamed, cuisinesOf, datedUntil, digPlan, distanceMeters, dishesFor, foundBy, furtherSearch, inReach, isFoodWord, leadOf, mentionsQueue, nextOf, reachOf, searchPlan, speaksOf, splits, vancouverDay, vancouverMs,
  type Center, type CuisineGuess, type CuisineId, type Lang, type Lead, type OccasionId, type Place, type PlaceKind, type RangeId, type Said, type SearchCall, type Text, type Traits,
} from "../engine";
import { curatedFor } from "./curated";

const SEARCH_FIELDS = [
  "places.id",
  "places.displayName",
  "places.primaryType",
  "places.types",
  "places.location",
  "places.rating",
  "places.userRatingCount",
  "places.priceLevel",
  "places.priceRange",
  "places.currentOpeningHours",
  // Its usual week, for a meal planned further ahead than the seven days the one above covers. Billed the same.
  "places.regularOpeningHours",
  "places.businessStatus",
  "places.reservable",
  "places.servesVegetarianFood",
  "places.editorialSummary",
  // Google bills a search at the dearest field asked for, and the ones above already make it the
  // dearest (Enterprise + Atmosphere), so these cost nothing more. Every place on the list gets its
  // phone, map link and Google's AI summary (English only in Canada, often missing in Chinese).
  "places.generativeSummary",
  "places.nationalPhoneNumber",
  "places.googleMapsUri",
  // For the occasion (a date, a birthday, the kids…): what Google says about each place.
  "places.goodForGroups",
  "places.goodForChildren",
  "places.menuForChildren",
  "places.servesWine",
  "places.servesBeer",
  "places.servesCocktails",
  "places.servesDessert",
  "places.liveMusic",
  "places.outdoorSeating",
  // What a line can ask of a place (has.ts).
  "places.parkingOptions",
  "places.allowsDogs",
  "places.goodForWatchingSports",
  "places.accessibilityOptions",
  // What people say of it: on its card, and for the places whose name doesn't tell what they are (cuisineHeard).
  "places.reviews",
  // Its pictures' names: a picture is fetched when its card is at the top or opened.
  "places.photos",
  // Which meals it serves, and whether you can sit down (a business dinner at a takeout counter…).
  "places.servesBreakfast",
  "places.servesBrunch",
  "places.servesLunch",
  "places.servesDinner",
  "places.dineIn",
  // Tells branches of one name apart.
  "places.shortFormattedAddress",
].join(",");

// Only for a card at the top or opened whose picture the search didn't bring, or whose name for it has run
// out (billed per place).
const DETAIL_FIELDS = ["photos", "reviews", "editorialSummary", "generativeSummary"].join(",");

/** Names and reviews in the host's language where Google has them. */
const languageCode = (lang: Lang) => (lang === "zh" ? "zh-CN" : "en");

/** Rough lowest price per person (CAD) for each Google price level. */
const LEVEL_PRICE: Record<string, [number, string]> = {
  PRICE_LEVEL_FREE: [0, "$"],
  PRICE_LEVEL_INEXPENSIVE: [15, "$"],
  PRICE_LEVEL_MODERATE: [25, "$$"],
  PRICE_LEVEL_EXPENSIVE: [45, "$$$"],
  PRICE_LEVEL_VERY_EXPENSIVE: [90, "$$$$"],
};

interface GPlace {
  id: string;
  displayName?: { text: string };
  primaryType?: string;
  types?: string[];
  location?: { latitude: number; longitude: number };
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  priceRange?: { startPrice?: { units?: string; currencyCode?: string }; endPrice?: { units?: string; currencyCode?: string } };
  currentOpeningHours?: { openNow?: boolean; nextCloseTime?: string; nextOpenTime?: string; periods?: GPeriod[] };
  regularOpeningHours?: { periods?: GPeriod[] };
  businessStatus?: string;
  reservable?: boolean;
  servesVegetarianFood?: boolean;
  editorialSummary?: { text?: string };
  generativeSummary?: GSummary;
  nationalPhoneNumber?: string;
  googleMapsUri?: string;
  shortFormattedAddress?: string;
  goodForGroups?: boolean;
  goodForChildren?: boolean;
  menuForChildren?: boolean;
  servesWine?: boolean;
  servesBeer?: boolean;
  servesCocktails?: boolean;
  servesDessert?: boolean;
  liveMusic?: boolean;
  outdoorSeating?: boolean;
  parkingOptions?: Partial<Record<keyof typeof PARKING_OF, boolean>>;
  allowsDogs?: boolean;
  goodForWatchingSports?: boolean;
  accessibilityOptions?: { wheelchairAccessibleEntrance?: boolean };
  servesBreakfast?: boolean;
  servesBrunch?: boolean;
  servesLunch?: boolean;
  servesDinner?: boolean;
  dineIn?: boolean;
  reviews?: GReview[];
  photos?: GPhoto[];
}

interface GReview {
  rating?: number;
  /** In the language asked for (Google translates it), and as it was written. */
  text?: { text?: string; languageCode?: string };
  originalText?: { text?: string; languageCode?: string };
  publishTime?: string;
  authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
  googleMapsUri?: string;
}

interface GPhoto {
  name: string;
  authorAttributions?: { displayName?: string; uri?: string }[];
}

/** The kind of place from Google's main type, when it isn't a plain restaurant (see PlaceKind). */
const KIND_OF: [PlaceKind, RegExp][] = [
  ["fastFood", /^fast_food_restaurant$/],
  ["counter", /^(sandwich_shop|deli|food_court|meal_takeaway|meal_delivery|pizza_delivery|cafeteria|snack_bar|hot_dog_stand|hot_dog_restaurant|salad_shop|kebab_shop|acai_shop)$/],
  ["sweets", /^(bakery|cake_shop|pastry_shop|dessert_shop|dessert_restaurant|ice_cream_shop|donut_shop|juice_shop|candy_store|chocolate_shop|chocolate_factory|confectionery)$/],
  ["breakfast", /^(bagel_shop|breakfast_restaurant|brunch_restaurant)$/],
  ["cafe", /^(cafe|coffee_shop|coffee_stand|coffee_roastery|tea_house|cat_cafe|dog_cafe)$/],
  ["bar", /^(bar|pub|irish_pub|sports_bar|night_club|cocktail_bar|lounge_bar|wine_bar|hookah_bar|beer_garden|brewery|winery)$/],
];

function kindFrom(g: GPlace): PlaceKind | undefined {
  const main = g.primaryType ?? "";
  for (const [k, re] of KIND_OF) if (re.test(main)) return k;
  // A burger or chicken place Google also calls fast food; a place you can't sit down in.
  if (g.types?.includes("fast_food_restaurant") && /^(hamburger_restaurant|chicken_restaurant|chicken_wings_restaurant|pizza_restaurant|taco_restaurant|burrito_restaurant|restaurant)$/.test(main)) return "fastFood";
  if (g.dineIn === false) return "counter";
  return undefined;
}

const BAR = /^(bar|pub|irish_pub|gastropub|sports_bar|cocktail_bar|lounge_bar|wine_bar|brewpub|beer_garden|hookah_bar)$/;

/** Google's names for the kinds of parking. */
const PARKING_OF = {
  freeParkingLot: "freeLot",
  freeGarageParking: "freeGarage",
  freeStreetParking: "freeStreet",
  paidParkingLot: "paidLot",
  paidGarageParking: "paidGarage",
  paidStreetParking: "paidStreet",
  valetParking: "valet",
} as const;

/** What Google says about a place beyond its food, for the occasion. Only what it says: no guesses. */
function traitsFrom(g: GPlace): Traits | undefined {
  const types = g.types ?? [];
  const t: Traits = {
    groups: g.goodForGroups,
    kids: g.goodForChildren,
    kidsMenu: g.menuForChildren,
    wine: g.servesWine,
    beer: g.servesBeer,
    cocktails: g.servesCocktails,
    dessert: g.servesDessert,
    music: g.liveMusic,
    outdoor: g.outdoorSeating,
    parking: g.parkingOptions && (Object.keys(PARKING_OF) as (keyof typeof PARKING_OF)[]).filter((k) => g.parkingOptions![k]).map((k) => PARKING_OF[k]),
    dogs: g.allowsDogs,
    sports: g.goodForWatchingSports,
    access: g.accessibilityOptions?.wheelchairAccessibleEntrance,
    fastFood: types.includes("fast_food_restaurant") || undefined,
    bar: types.some((x) => BAR.test(x)) || undefined,
    fineDining: types.includes("fine_dining_restaurant") || undefined,
    family: types.includes("family_restaurant") || undefined,
    buffet: types.includes("buffet_restaurant") || undefined,
    breakfast: g.servesBreakfast,
    brunch: g.servesBrunch,
    lunch: g.servesLunch,
    dinner: g.servesDinner,
    dineIn: g.dineIn,
    kind: kindFrom(g),
  };
  const known = Object.fromEntries(Object.entries(t).filter(([, v]) => v !== undefined)) as Traits;
  return Object.keys(known).length ? known : undefined;
}

/** A stretch of opening hours. In `currentOpeningHours` each point has its date, for the coming week. */
interface GPeriod {
  open?: GPoint;
  close?: GPoint;
}
interface GPoint {
  date?: { year: number; month: number; day: number };
  /** Day of the week, 0 = Sunday. */
  day?: number;
  hour?: number;
  minute?: number;
  /** Cut off by the end of the days Google answers for: it goes on after that. */
  truncated?: boolean;
}

const DAY = 24 * 3600_000;
/** A week, in ms: how long "open around the clock" lasts here. */
const WEEK = 7 * DAY;

/** The coming week's opening hours as [opens, closes] in ms since epoch, from Google's dated periods. */
export function hoursFrom(periods: GPeriod[] | undefined): Place["hours"] {
  const at = (p: GPoint) => (p.date ? vancouverMs({ y: p.date.year, m: p.date.month, d: p.date.day }, (p.hour ?? 0) * 60 + (p.minute ?? 0)) : NaN);
  const out: [number, number][] = [];
  for (const x of periods ?? []) {
    if (!x.open) continue;
    // Open around the clock: Google gives one period that opens at midnight and never closes.
    if (!x.close) {
      if (!x.open.date && !x.open.hour && !x.open.minute) return [[0, Number.MAX_SAFE_INTEGER]];
      const a = at(x.open);
      if (Number.isFinite(a)) out.push([a, a + WEEK]);
      continue;
    }
    const a = at(x.open);
    // 11:59 pm on the last day is where the answer ends, not where a place that is open all night closes.
    const b = at(x.close) + (x.close.truncated ? DAY : 0);
    if (Number.isFinite(a) && Number.isFinite(b) && b > a) out.push([a, b]);
  }
  const all = joined(out, 60_000);
  return all.length ? all : undefined;
}

/** Two stretches that meet (one to midnight, the next from it) are one: it doesn't close in between. */
function joined(spans: [number, number][], gap: number): [number, number][] {
  const out: [number, number][] = [];
  for (const [a, b] of [...spans].sort((p, q) => p[0] - q[0])) {
    const last = out[out.length - 1];
    if (last && a - last[1] <= gap) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Its usual week, as [opens, closes] in minutes from Sunday 0:00, from Google's periods without dates. */
export function weekFrom(periods: GPeriod[] | undefined): Place["week"] {
  const at = (p: GPoint) => ((p.day ?? 0) * 24 + (p.hour ?? 0)) * 60 + (p.minute ?? 0);
  const out: [number, number][] = [];
  for (const x of periods ?? []) {
    if (!x.open) continue;
    if (!x.close) return [[0, WEEK_MINUTES]];
    const [a, b] = [at(x.open), at(x.close)];
    // Saturday night into Sunday.
    out.push([a, b > a ? b : b + WEEK_MINUTES]);
  }
  const all = joined(out, 1);
  return all.length ? all : undefined;
}

/** Google's AI summary. Its docs spell the disclosure both ways. */
interface GSummary {
  overview?: { text?: string };
  overviewFlagContentUri?: string;
  disclosureText?: { text?: string };
  disclaimerText?: { text?: string };
}

/** Google's AI summary as a card shows it: never without its disclosure ("Summarized with Gemini"). */
export function summaryFrom(g: GSummary | undefined): Place["summary"] {
  const text = g?.overview?.text?.trim();
  if (!text) return undefined;
  const disclosure = (g!.disclosureText?.text ?? g!.disclaimerText?.text ?? "").trim() || "Summarized with Gemini";
  return { text: text.length > 300 ? `${text.slice(0, 298)}…` : text, disclosure, flag: g!.overviewFlagContentUri };
}

/** Hotels and the like that Google also tags as restaurants (their restaurant is inside). */
const LODGING = /^(lodging|hotel|motel|resort_hotel|inn|bed_and_breakfast|extended_stay_hotel|hostel|guest_house|campground|rv_park|cottage|farmstay|japanese_inn|budget_japanese_inn|private_guest_room)$/;
/** Google's main types for somewhere to eat or drink. */
const EATS = /_restaurant$|^(restaurant|steak_house|diner|bistro|gastropub|brewpub|brewery|winery|bar|bar_and_grill|pub|irish_pub|sports_bar|cocktail_bar|lounge_bar|wine_bar|hookah_bar|beer_garden|night_club|noodle_shop|kebab_shop|sandwich_shop|salad_shop|bagel_shop|donut_shop|cake_shop|pastry_shop|dessert_shop|ice_cream_shop|juice_shop|acai_shop|candy_store|chocolate_shop|chocolate_factory|confectionery|bakery|deli|cafe|cat_cafe|dog_cafe|coffee_shop|coffee_stand|coffee_roastery|tea_house|cafeteria|food_court|snack_bar|hot_dog_stand|meal_takeaway|meal_delivery|pizza_delivery)$/;
/** A name that says it's one, whatever Google calls it. */
const EATS_NAME = /restaurant|eatery|kitchen|bistro|grill|diner|餐|酒家|酒[楼樓]|[饭飯](店|馆|館)|菜[馆館]|食[府堂]/i;

/**
 * Somewhere to go and eat. A bowling alley, a casino or a supermarket that Google also tags
 * "restaurant" isn't one (Steve, 2026-12-21: REVS Bowling came fifth for 川菜).
 */
function isEatery(g: GPlace, name: string): boolean {
  const main = g.primaryType;
  if (!main || EATS.test(main)) return true;
  if (LODGING.test(main)) return false;
  return EATS_NAME.test(name) || cuisinesNamed(name).some((c) => CUISINES[c].group === "chinese" || CUISINES[c].group === "asian");
}

export function fromGoogle(g: GPlace, now = Date.now()): Place | null {
  return placeFrom(g, now)?.p ?? null;
}

/** Its reviews, each as it was written and as Google translated it. */
const said = (g: GPlace) => (g.reviews ?? []).map((r) => `${r.originalText?.text ?? ""} ${r.text?.text ?? ""}`);

/** The first of them that says something about the queue, in its own language. */
function queueQuote(reviews: GReview[] | undefined): Place["waitQuote"] {
  for (const r of reviews ?? []) {
    const text = r.originalText?.text ?? r.text?.text ?? "";
    if (mentionsQueue(text)) return { text: excerpt(text), author: r.authorAttribution?.displayName ?? "Google" };
  }
  return undefined;
}

/** A card shows this many of them, and this much of each: the rest is on Google Maps. */
const SAID_MOST = 3;
const SAID_LONG = 400;
const tongue = (code: string | undefined) => code?.split("-")[0];

/**
 * What people say, as a card shows it: Google's own first few, in its order, and the one about the queue
 * among them wherever it was. None without its author (Google's terms).
 */
export function saidFrom(reviews: GReview[] | undefined): Said[] {
  const all = (reviews ?? []).flatMap((r): Said[] => {
    const text = (r.text?.text ?? r.originalText?.text ?? "").trim();
    const { displayName: by, uri, photoUri: face } = r.authorAttribution ?? {};
    if (!text || !by) return [];
    const at = r.publishTime ? Date.parse(r.publishTime) : NaN;
    const translated = !!r.text?.languageCode && !!r.originalText?.languageCode && tongue(r.text.languageCode) !== tongue(r.originalText.languageCode);
    return [{
      by,
      ...(uri ? { uri } : {}),
      ...(face ? { face } : {}),
      ...(r.rating ? { stars: r.rating } : {}),
      ...(Number.isFinite(at) ? { at } : {}),
      text: text.length > SAID_LONG ? `${text.slice(0, SAID_LONG - 1).trimEnd()}…` : text,
      ...(translated ? { translated } : {}),
      ...(r.googleMapsUri ? { url: r.googleMapsUri } : {}),
      ...(mentionsQueue(`${r.originalText?.text ?? ""} ${text}`) ? { queue: true as const } : {}),
    }];
  });
  const shown = all.slice(0, SAID_MOST);
  const queue = all.find((x) => x.queue);
  if (queue && !shown.includes(queue)) shown[SAID_MOST - 1] = queue;
  return shown;
}

/** What only a card at the top or opened shows. The search brings it for every place, at no extra cost; the table keeps it on the side (worker.ts). */
export interface Kept {
  said?: Said[];
  /** Its first picture: Google's name for it, and who took it. */
  photo?: { name: string; by: string; uri?: string };
}

/** Its first picture, if Google says who took it: its terms want that beside it. */
function photoFrom(photos: GPhoto[] | undefined): Kept["photo"] {
  const by = photos?.[0]?.authorAttributions?.[0];
  return photos?.[0]?.name && by?.displayName ? { name: photos[0].name, by: by.displayName, ...(by.uri ? { uri: by.uri } : {}) } : undefined;
}

/** A place's Google types: its main one when Google gives no list. */
const typesOf = (g: GPlace) => g.types ?? (g.primaryType ? [g.primaryType] : []);

/** A place from Google, with what its name, types and descriptions say it is (see foundBy). */
function placeFrom(g: GPlace, now = Date.now()): { p: Place; guess: CuisineGuess } | null {
  if (!g.id || !g.location || !g.displayName?.text) return null;
  if (g.businessStatus && g.businessStatus !== "OPERATIONAL") return null;
  const name = g.displayName.text;
  if (!isEatery(g, name)) return null;
  const level = g.priceLevel ? LEVEL_PRICE[g.priceLevel] : undefined;
  const start = g.priceRange?.startPrice?.units ? Number(g.priceRange.startPrice.units) : undefined;
  const end = g.priceRange?.endPrice?.units ? Number(g.priceRange.endPrice.units) : undefined;
  // Its name, its types, and Google's descriptions of it ("Chinese BBQ skewers and hot pot"); then what people say.
  const guess = cuisineHeard(cuisineGuess(name, g.primaryType, g.types, `${g.editorialSummary?.text ?? ""} ${g.generativeSummary?.overview?.text ?? ""}`), said(g));
  const cuisine = guess.cuisine;
  const close = g.currentOpeningHours?.nextCloseTime ? Date.parse(g.currentOpeningHours.nextCloseTime) : NaN;
  const opens = g.currentOpeningHours?.nextOpenTime ? Date.parse(g.currentOpeningHours.nextOpenTime) : NaN;
  // Hours, but none in the coming week: it's shut for all of it (a holiday, a renovation).
  const hours = hoursFrom(g.currentOpeningHours?.periods) ?? (g.currentOpeningHours?.openNow === false ? [] : undefined);
  const halalText = `${name} ${g.editorialSummary?.text ?? ""}`;
  const p: Place = {
    id: g.id,
    name,
    cuisine,
    ...(guess.also.length ? { also: guess.also } : {}),
    ...(guess.menu?.length ? { menu: guess.menu } : {}),
    lat: g.location.latitude,
    lng: g.location.longitude,
    rating: g.rating,
    ratings: g.userRatingCount,
    price: start ?? level?.[0],
    priceTo: start !== undefined ? end : undefined,
    priceLabel: level?.[1],
    dishes: orNone(dishesFor(name, typesOf(g), cuisine)),
    openNow: g.currentOpeningHours?.openNow,
    closesAt: Number.isFinite(close) ? close : undefined,
    opensNext: Number.isFinite(opens) ? opens : undefined,
    hours,
    hoursTo: hours && datedUntil(now),
    week: weekFrom(g.regularOpeningHours?.periods),
    reservable: g.reservable,
    traits: traitsFrom(g),
    veg: g.servesVegetarianFood,
    // Its name or description says so, or Google calls it a halal restaurant.
    halal: /halal|清真|حلال/i.test(halalText) || g.types?.includes("halal_restaurant") ? "yes" : undefined,
    about: g.editorialSummary?.text?.trim().slice(0, 160) || undefined,
    summary: summaryFrom(g.generativeSummary),
    waitQuote: queueQuote(g.reviews),
    phone: g.nationalPhoneNumber,
    mapsUrl: g.googleMapsUri,
    address: g.shortFormattedAddress,
    ...curatedFor(name, g.shortFormattedAddress),
  };
  return { p, guess };
}

const orNone = <T>(xs: T[]) => (xs.length ? xs : undefined);

/**
 * Google usually answers within a second. A call that hangs fails instead, so a table never sits on
 * "searching" (round 1 has nothing to go back to there): the search uses the calls that came back,
 * or says it failed and the host can try again.
 */
const GOOGLE_TIMEOUT = 10_000;

async function google(key: string, url: string, init: RequestInit & { fields: string }): Promise<unknown> {
  const res = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": init.fields },
    signal: AbortSignal.timeout(GOOGLE_TIMEOUT),
  });
  if (!res.ok) throw new Error(`google ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

export interface SearchOptions {
  /** The cuisines round 1 liked, most liked first: searches are spent on them (see searchPlan). */
  liked?: CuisineId[];
  /** What the meal is for, and when: a search of its own, and what the others leave out (see searchPlan). */
  occasion?: OccasionId;
  at?: number;
  /** Turns the parts of the area each time (see searchPlan); fixed without it, as in tests. */
  random?: () => number;
  /** Someone at the table eats halal only: a search for halal places (see searchPlan). */
  halal?: boolean;
  /** The food someone typed, in their own words. */
  words?: string;
  /** The meal is now, not planned. */
  now?: boolean;
}

/** What Google answers a search: at most PAGE places, and by words a token when there are more. */
interface GAnswer {
  places?: GPlace[];
  nextPageToken?: string;
}

/** One search: Nearby (by types) or Text (by words; the next page is the same search with its token). */
function call(key: string, c: SearchCall, lang: Lang): Promise<GAnswer> {
  const common = { languageCode: languageCode(lang), regionCode: "CA" };
  if (c.text) {
    const [s, w, n, e] = boxOf(c);
    return google(key, "https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      body: JSON.stringify({ textQuery: c.text, pageSize: PAGE, rankPreference: "RELEVANCE", ...(c.openNow ? { openNow: true } : {}), locationRestriction: { rectangle: { low: { latitude: s, longitude: w }, high: { latitude: n, longitude: e } } }, ...common, ...(c.page ? { pageToken: c.page } : {}) }),
      fields: `${SEARCH_FIELDS},nextPageToken`,
    }) as Promise<GAnswer>;
  }
  return google(key, "https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    body: JSON.stringify({
      includedTypes: c.types,
      maxResultCount: PAGE,
      ...(c.exclude?.length ? { excludedPrimaryTypes: c.exclude } : {}),
      rankPreference: c.rank,
      locationRestriction: { circle: { center: { latitude: c.center.lat, longitude: c.center.lng }, radius: Math.round(c.radius) } },
      ...common,
    }),
    fields: SEARCH_FIELDS,
  }) as Promise<GAnswer>;
}

/** A name or some words with only their letters left, to look for one in the other. */
const bare = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g, "");
/** Words that are in more names than this are no one place's name. */
const NAMED_MOST = 4;
/** This far down its answer, Google's search for a cuisine is still about that cuisine. */
const FOUND_SURE = 10;
/** A search that was cut short with fewer than this many of what they want on its last page had come to the end of them. */
const FEW_MORE = 3;
/** How many places to show from further away, when nothing wanted is inside. */
const FAR_MOST = 8;

/** One search and what Google said to it. */
interface Heard {
  c: SearchCall;
  places: GPlace[];
  /** It has more. */
  token?: string;
}

/** Several searches at once. One that fails (a daily cap running out, a hiccup) doesn't lose the others; all of them failing is thrown. */
async function ask(key: string, calls: SearchCall[], lang: Lang): Promise<Heard[]> {
  const got = await Promise.allSettled(calls.map((c) => call(key, c, lang)));
  const failed = got.flatMap((g) => (g.status === "rejected" ? [g.reason] : []));
  if (failed.length && failed.length === got.length) throw failed[0];
  if (failed.length) console.error("places", `${failed.length} of ${got.length} searches failed`, String(failed[0]));
  return calls.flatMap((c, i) => {
    const g = got[i];
    return g.status === "fulfilled" ? [{ c, places: g.value.places ?? [], ...(g.value.nextPageToken ? { token: g.value.nextPageToken } : {}) }] : [];
  });
}

/** What a search came back with. */
export interface Found {
  places: Place[];
  /** What had more to give, for 接着找. */
  leads: Lead[];
  /** Nothing had: this is all of what they want that Google knows there. */
  all: boolean;
  /** What their cards show once they're at the top or opened, by place. */
  kept: Record<string, Kept>;
}

/** What to keep on the side for these places, of what the searches brought. */
function keptFor(places: Place[], heard: Heard[]): Record<string, Kept> {
  const missing = new Set(places.map((p) => p.id));
  const out: Record<string, Kept> = {};
  for (const g of heard.flatMap((h) => h.places)) {
    if (!missing.delete(g.id)) continue;
    const people = saidFrom(g.reviews);
    const photo = photoFrom(g.photos);
    if (people.length || photo) out[g.id] = { ...(people.length ? { said: people } : {}), ...(photo ? { photo } : {}) };
  }
  return out;
}

/** Is a place what the table asked for? With a cuisine to go by, Google's answer to the words isn't enough: asked for 东北菜 where there is none, it lists whatever Chinese food there is. */
const wanted = (o: SearchOptions) => (p: Place) => (o.liked?.length ? !!p.named || cuisinesOf(p).some((c) => o.liked!.includes(c)) : o.words ? !!p.asked : true);

/**
 * Restaurants for one pick: the searches searchPlan() lays out, merged, and only the ones inside what the
 * table asked for: in Richmond means in Richmond. A search that came back full of what they want is asked
 * for its next page, with the searches that are left (at most SEARCHES_PER_PICK in all), before anything
 * else around is. When nothing they want is inside, the nearest ones outside, marked `far`, with one more
 * search if none came up already.
 */
export async function searchGoogle(key: string, center: Center, range: RangeId, lang: Lang, opts: SearchOptions = {}): Promise<Found> {
  const o = { liked: opts.liked, words: opts.words, now: opts.now, occasion: opts.occasion, at: opts.at, halal: opts.halal };
  const plan = searchPlan(center, range, o, opts.random ?? (() => 0));
  const something = !!(opts.liked?.length || opts.words);
  const wants = wanted(opts);
  const spare = plan.length === SEARCHES_PER_PICK ? plan.find((c) => c.spare) : undefined;
  const heard = await ask(key, plan.filter((c) => c !== spare), lang);

  /** The searches for what they want that Google cut short, the fullest of it first: how much of it each had, and what to ask next. */
  const unfinished = () => {
    const good = new Set(merge(heard).filter((p) => inReach(p, center, range) && wants(p)).map((p) => p.id));
    /** Asked for by words as well: that search goes on, page by page. */
    const said = new Set(heard.flatMap((h) => (h.c.text && h.c.foods) || []));
    return heard
      .filter((h) => (something ? h.c.foods || h.c.words : h.c.text && !h.c.openNow))
      .map((h) => ({ c: h.c, n: h.places.filter((x) => good.has(x.id)).length, next: nextOf(h.c, { places: h.places.length, token: h.token }) }))
      .filter(({ c, next }) => next && (c.text ? !heard.some((h) => h.c.page === next.page) : !c.foods!.every((f) => said.has(f))))
      .sort((a, b) => b.n - a.n);
  };
  // (After its first dozen, the answer to words of their own is whatever else is around: nothing to go on with.)
  const onTopic = ({ c, n }: { c: SearchCall; n: number }) => n >= ON_TOPIC && !c.words;
  const more = unfinished().filter(onTopic).slice(0, SEARCHES_PER_PICK - plan.length + (spare ? 1 : 0)).map((x) => x.next!);
  if (spare && !more.length) more.push(spare);
  // These add to a list that is there already: without them it's a shorter one.
  if (more.length) heard.push(...(await ask(key, more, lang).catch((e): Heard[] => (console.error("places", "more", String(e)), []))));

  const all = merge(heard);
  const inside = all.filter((p) => inReach(p, center, range));
  const cut = unfinished();
  const leads = cut.filter(onTopic).map((x) => leadOf(x.c)).filter((l, i, ls) => ls.findIndex((m) => m.text === l.text) === i);
  // With nothing in particular wanted, what filled up is the whole area.
  if (!something && !leads.length && heard.some((h) => h.places.length >= PAGE)) leads.push({ text: "restaurant", box: boxOf(plan.find((c) => c.box) ?? plan[0]) });
  if (!something || inside.some(wants)) return { places: inside, leads, all: !leads.length && cut.every((x) => x.n < FEW_MORE && !x.c.words), kept: keptFor(inside, heard) };
  let outside = all.filter((p) => wants(p) && !inside.includes(p));
  if (!outside.length) {
    const further = furtherSearch(center, range, o);
    const got = further ? await ask(key, [further], lang).catch((e): Heard[] => (console.error("places", "further", String(e)), [])) : [];
    outside = merge(got).filter((p) => wants(p) && !inside.some((x) => x.id === p.id));
    heard.push(...got);
  }
  const from = reachOf(center, range).area ?? center;
  outside.sort((a, b) => distanceMeters(from, a) - distanceMeters(from, b));
  const places = [...inside, ...outside.slice(0, FAR_MOST).map((p) => ({ ...p, far: true }))];
  return { places, leads: [], all: false, kept: keptFor(places, heard) };
}

/** 接着找: one more go at what the last search left, in smaller parts of the area. Only what they want, and only what isn't `known`. */
export async function digGoogle(key: string, center: Center, range: RangeId, lang: Lang, leads: Lead[], known: Pick<Place, "id" | "lat" | "lng">[], opts: SearchOptions = {}): Promise<Found> {
  const { calls, later } = digPlan(leads, known);
  const heard = await ask(key, calls, lang);
  const wants = wanted(opts);
  const good = merge(heard).filter((p) => inReach(p, center, range) && wants(p));
  const ids = new Set(good.map((p) => p.id));
  const left = heard.filter((h) => h.token && splits(h.c.box!) && h.places.filter((x) => ids.has(x.id)).length >= ON_TOPIC).map((h) => leadOf(h.c));
  const next = [...left, ...later];
  const places = good.filter((p) => !known.some((k) => k.id === p.id));
  return { places, leads: next, all: !next.length, kept: keptFor(places, heard) };
}

/** What several searches found, each place once, with everything those searches say about it. */
function merge(results: Heard[]): Place[] {
  const seen = new Map<string, { p: Place; guess: CuisineGuess; g: GPlace }>();
  /** Places a Text Search for a cuisine found ("Sichuan restaurant"), whichever search found them first, and whether to take its word for it. */
  const found: [string, CuisineId, boolean][] = [];
  /** Places the search for halal places found: likely halal, even where the name doesn't say. */
  const halal = new Set<string>();
  /** Places the search for the table's own words found, in Google's order. */
  const asked = new Map<string, number>();
  let named = new Set<string>();
  for (const { c, places, token } of results) {
    // A search for one cuisine; or for any Chinese restaurant, which says that much of a name that says nothing.
    const about = !c.text || c.page || !c.foods ? undefined : c.foods.length === 1 ? c.foods[0] : c.foods.includes("chinese") ? "chinese" : undefined;
    // With more of them than fit, the top of the answer is about that cuisine: where Google has no type for it.
    // Where it has one (hot pot), a place without it is a neighbour, unless someone who ate there says so.
    const full = !!about && !!token && !CUISINES[about].search?.types;
    places.forEach((x, i) => {
      const it = seen.get(x.id) ?? placeFrom(x);
      if (!it) return;
      if (!seen.has(x.id)) seen.set(x.id, { ...it, g: x });
      if (about && i < FOUND_SURE) found.push([x.id, about, full || about === "chinese" || speaksOf(said(x), about)]);
      if (c.halal) halal.add(x.id);
      if (c.words) asked.set(x.id, i + 1);
    });
    if (c.words && !isFoodWord(c.text!)) {
      const said = bare(c.text!);
      const same = said.length < 2 ? [] : places.filter((x) => bare(x.displayName?.text ?? "").includes(said));
      if (same.length <= NAMED_MOST) named = new Set(same.map((x) => x.id));
    }
  }
  // What those searches say about places nothing else said much about (foundBy).
  for (const [id, c, sure] of found) {
    const it = seen.get(id)!;
    it.guess = foundBy(it.guess, c, sure);
  }
  return [...seen.values()].map(({ p, guess, g }) => {
    const extra: Partial<Place> = {
      ...(halal.has(p.id) && p.halal !== "yes" ? { halal: "maybe" as const } : {}),
      ...(asked.has(p.id) ? { asked: asked.get(p.id) } : {}),
      ...(named.has(p.id) ? { named: true } : {}),
    };
    if (guess.cuisine === p.cuisine && guess.also.join() === (p.also ?? []).join()) return { ...p, ...extra };
    const { also: _also, ...rest } = p;
    return { ...rest, ...extra, cuisine: guess.cuisine, ...(guess.also.length ? { also: guess.also } : {}), dishes: orNone(dishesFor(p.name, typesOf(g), guess.cuisine)) };
  });
}

interface GDetails {
  photos?: GPhoto[];
  reviews?: GReview[];
  editorialSummary?: { text?: string };
  generativeSummary?: GSummary;
}

/** Its picture, as an address phones can open: skipHttpRedirect gives one without our key in it. */
async function picture(key: string, photo: NonNullable<Kept["photo"]>): Promise<Pick<Place, "photo" | "photoBy"> | undefined> {
  const res = await fetch(`https://places.googleapis.com/v1/${photo.name}/media?maxWidthPx=480&skipHttpRedirect=true&key=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(GOOGLE_TIMEOUT) });
  const uri = res.ok ? ((await res.json()) as { photoUri?: string }).photoUri : undefined;
  return uri ? { photo: uri, photoBy: { name: photo.by, uri: photo.uri } } : undefined;
}

/**
 * The rest of one card: its picture and what people say, from what the search brought (`kept`). Only when that
 * has no picture, or Google's name for it has run out (they don't last), is Google asked about the place itself:
 * that costs as much as everything else about a card together.
 */
export async function detailsGoogle(key: string, id: string, lang: Lang, kept: Kept = {}): Promise<Partial<Place>> {
  const out: Partial<Place> = kept.said ? { said: kept.said } : {};
  const known = kept.photo && (await picture(key, kept.photo).catch(() => undefined));
  if (known) return { ...out, ...known };
  const d = (await google(key, `https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=${languageCode(lang)}`, { fields: DETAIL_FIELDS })) as GDetails;
  // (what the search gave comes first: Room.enrich)
  const about = d.editorialSummary?.text?.trim().slice(0, 160);
  if (about) out.about = about;
  const summary = summaryFrom(d.generativeSummary);
  if (summary) out.summary = summary;
  const queue = queueQuote(d.reviews);
  if (queue) out.waitQuote = queue;
  const people = saidFrom(d.reviews);
  if (!out.said && people.length) out.said = people;
  const photo = photoFrom(d.photos);
  return { ...out, ...(photo && (await picture(key, photo))) };
}

/** The sentence around the queue mention, at most ~90 characters. */
function excerpt(text: string): string {
  const parts = text.split(/(?<=[。！？!?.\n])/);
  const hit = parts.find((s) => mentionsQueue(s)) ?? text;
  const s = hit.trim();
  return s.length > 90 ? `${s.slice(0, 88)}…` : s;
}

// ---- demo data: clearly made up, for local development, tests, and before the key is set ----

/**
 * Names in the table's language, as Google gives them: a Chinese place has its Chinese name for a
 * Chinese-speaking host and its English one otherwise, the rest the same in both.
 */
const DEMO: [string | [zh: string, en: string], string, number, number, string, boolean?][] = [
  [["金满楼点心", "Golden Bowl Dim Sum"], "chinese_restaurant", 4.3, 1800, "PRICE_LEVEL_MODERATE", true],
  [["港记茶餐厅", "Kong Kee HK Café"], "chinese_restaurant", 4.1, 650, "PRICE_LEVEL_INEXPENSIVE"],
  [["蜀香川菜", "Shu Xiang Sichuan"], "chinese_restaurant", 4.4, 900, "PRICE_LEVEL_MODERATE"],
  [["小肥羊火锅", "Little Lamb Hot Pot"], "hot_pot_restaurant", 4.2, 1200, "PRICE_LEVEL_MODERATE", true],
  [["台北牛肉面", "Taipei Beef Noodle"], "taiwanese_restaurant", 4.5, 420, "PRICE_LEVEL_INEXPENSIVE"],
  ["Ramen Hinoki", "ramen_restaurant", 4.6, 2100, "PRICE_LEVEL_INEXPENSIVE"],
  ["Sushi Kaze", "sushi_restaurant", 4.4, 760, "PRICE_LEVEL_EXPENSIVE", true],
  ["Seoul Table BBQ", "korean_restaurant", 4.3, 980, "PRICE_LEVEL_MODERATE", true],
  ["Pho Lotus", "vietnamese_restaurant", 4.2, 540, "PRICE_LEVEL_INEXPENSIVE"],
  ["Bangkok Basil", "thai_restaurant", 4.3, 610, "PRICE_LEVEL_MODERATE"],
  ["Spice Route Halal Grill", "middle_eastern_restaurant", 4.5, 330, "PRICE_LEVEL_INEXPENSIVE"],
  ["Tandoor House", "indian_restaurant", 4.4, 700, "PRICE_LEVEL_MODERATE", true],
  ["Nonna's Pasta", "italian_restaurant", 4.2, 880, "PRICE_LEVEL_MODERATE", true],
  ["Taco Loco", "mexican_restaurant", 4.1, 450, "PRICE_LEVEL_INEXPENSIVE"],
  ["Harbour Oyster Bar", "seafood_restaurant", 4.6, 1300, "PRICE_LEVEL_EXPENSIVE", true],
  ["Green Leaf Kitchen", "vegan_restaurant", 4.5, 390, "PRICE_LEVEL_MODERATE"],
  ["Laksa King", "malaysian_restaurant", 4.3, 520, "PRICE_LEVEL_INEXPENSIVE"],
  ["Burger Lab", "hamburger_restaurant", 4.0, 1100, "PRICE_LEVEL_INEXPENSIVE"],
  [["老上海小笼馆", "Old Shanghai Xiaolongbao"], "chinese_restaurant", 4.4, 860, "PRICE_LEVEL_MODERATE"],
  [["兰州牛肉面", "Lanzhou Beef Noodles"], "chinese_restaurant", 4.3, 1500, "PRICE_LEVEL_INEXPENSIVE"],
  [["老王面馆", "Lao Wang Noodle House"], "chinese_restaurant", 4.2, 380, "PRICE_LEVEL_INEXPENSIVE"],
  [["新疆烤串", "Xinjiang Skewers"], "chinese_restaurant", 4.1, 520, "PRICE_LEVEL_MODERATE"],
  ["Izakaya Tora", "japanese_izakaya_restaurant", 4.5, 940, "PRICE_LEVEL_MODERATE", true],
  ["Gogi House Korean BBQ", "korean_barbecue_restaurant", 4.4, 1300, "PRICE_LEVEL_MODERATE", true],
  ["Manila Lechon House", "filipino_restaurant", 4.3, 410, "PRICE_LEVEL_INEXPENSIVE"],
  ["Prime Cut Steakhouse", "steak_house", 4.6, 2200, "PRICE_LEVEL_EXPENSIVE", true],
  ["Petit Bistro", "french_restaurant", 4.5, 620, "PRICE_LEVEL_EXPENSIVE", true],
  ["Santorini Taverna", "greek_restaurant", 4.4, 790, "PRICE_LEVEL_MODERATE", true],
  ["Sunrise Brunch Co.", "brunch_restaurant", 4.5, 1700, "PRICE_LEVEL_MODERATE"],
  ["Moonlight Dessert Café", "dessert_restaurant", 4.3, 560, "PRICE_LEVEL_INEXPENSIVE"],
  [["巴蜀印象", "Bashu Sichuan Impressions"], "chinese_restaurant", 4.6, 1400, "PRICE_LEVEL_MODERATE", true],
  ["Kopitiam Penang", "malaysian_restaurant", 4.4, 610, "PRICE_LEVEL_INEXPENSIVE"],
];

/** The ones that are closed right now, whenever "now" is: a better Sichuan place than the open one, and a Penang café. */
const DEMO_SHUT = new Set([16, 30, 31]);

/** Made-up "atmosphere" for a few demo places, so the occasion, parking and a patio show in demo mode too. */
const DEMO_TRAITS: Record<number, Partial<GPlace>> = {
  0: { goodForGroups: true, goodForChildren: true, menuForChildren: true },
  3: { goodForGroups: true, servesBeer: true, parkingOptions: { paidStreetParking: true } },
  5: { parkingOptions: { freeParkingLot: false } },
  6: { servesWine: true, servesCocktails: true, parkingOptions: { freeParkingLot: true, paidStreetParking: true } },
  12: { servesWine: true, goodForChildren: true, menuForChildren: true, servesDessert: true, outdoorSeating: true, allowsDogs: true },
  14: { servesWine: true, servesCocktails: true, goodForGroups: true, servesDinner: true, outdoorSeating: true, parkingOptions: { valetParking: true } },
  17: { types: ["hamburger_restaurant", "fast_food_restaurant", "restaurant"] },
  22: { goodForGroups: true, servesBeer: true, servesCocktails: true },
  23: { goodForGroups: true, servesBeer: true },
  25: { servesWine: true, servesCocktails: true, goodForGroups: true, servesDessert: true, servesDinner: true },
  26: { types: ["french_restaurant", "fine_dining_restaurant", "restaurant"], servesWine: true, servesCocktails: true, servesDinner: true },
  28: { servesBreakfast: true, servesBrunch: true, servesLunch: true, servesDinner: false },
  29: { servesDessert: true },
};

/**
 * Made-up opening hours for the coming week, so planning ahead works in demo mode too: most places
 * 11:00–22:00; the dim sum place 9:00–15:00 and 17:00–22:00; every fourth place shut on Mondays. And
 * whatever the time is now, open for the next few hours, but for the few that are shut until the next
 * day (DEMO_SHUT).
 */
function demoHours(i: number, now: number): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < 7; k++) {
    const day = vancouverDay(now, k);
    const dow = new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay();
    if (DEMO_SHUT.has(i) ? k === 0 : i % 4 === 3 && dow === 1) continue;
    const spans: [number, number][] = i === 0 ? [[9, 15], [17, 22]] : [[11, 22]];
    for (const [a, b] of spans) out.push([vancouverMs(day, a * 60), vancouverMs(day, b * 60)]);
  }
  if (!DEMO_SHUT.has(i)) out.push([now - 3600_000, Math.ceil(now / 3600_000) * 3600_000 + (2 + (i % 4)) * 3600_000]);
  return out;
}

/** Their usual week: the same without the holidays and the hours made up for right now. */
const demoWeek = (i: number): GPeriod[] =>
  [0, 1, 2, 3, 4, 5, 6].filter((day) => !(i % 4 === 3 && day === 1)).flatMap((day) => (i === 0 ? [[9, 15], [17, 22]] : [[11, 22]]).map(([a, b]) => ({ open: { day, hour: a }, close: { day, hour: b } })));

/** The same as Google writes them. */
function demoPeriods(i: number, now: number): GPeriod[] {
  const point = (ms: number): GPoint => {
    const { y, m, d } = vancouverDay(ms);
    const minutes = Math.round((ms - vancouverMs({ y, m, d }, 0)) / 60_000);
    return { date: { year: y, month: m, day: d }, hour: Math.floor(minutes / 60), minute: minutes % 60 };
  };
  return demoHours(i, now).map(([a, b]) => ({ open: point(a), close: point(b) }));
}

/**
 * Made-up restaurants scattered around the starting point, or over the area the table eats in, open
 * for the next few hours (but for a few), in the table's language like Google's: "示例 · 金满楼点心" for
 * a Chinese-speaking host, "Demo · Golden Bowl Dim Sum" otherwise.
 */
export function demoPlaces(center: Center, range: RangeId, now: number, lang: Lang = "zh"): Place[] {
  const reach = reachOf(center, range);
  const r = reach.area ? reach.meters * 0.55 : reach.meters;
  const from = reach.area ?? center;
  const city = reach.area?.cities ? reach.area.short.en : "Vancouver";
  return DEMO.map(([names, type, rating, count, level, reservable], i) => {
    const name = typeof names === "string" ? names : names[lang === "zh" ? 0 : 1];
    const angle = (i * 137.5 * Math.PI) / 180;
    const dist = r * (0.15 + ((i * 37) % 80) / 100);
    // What it is comes from its own name and description, as Google's would: "示例" in front would
    // make every place look Chinese.
    const about = DEMO_ABOUT[i]?.[lang];
    const p = fromGoogle({
      id: `demo-${i}`,
      displayName: { text: name },
      ...(about ? { editorialSummary: { text: about } } : {}),
      primaryType: type,
      location: { latitude: from.lat + (dist * Math.cos(angle)) / 111_320, longitude: from.lng + (dist * Math.sin(angle)) / (111_320 * Math.cos((from.lat * Math.PI) / 180)) },
      rating,
      userRatingCount: count,
      priceLevel: level,
      currentOpeningHours: { openNow: !DEMO_SHUT.has(i), periods: demoPeriods(i, now) },
      regularOpeningHours: { periods: demoWeek(i) },
      reservable: reservable ?? false,
      shortFormattedAddress: `${1200 + i * 35} Demo St, ${city}`,
      servesVegetarianFood: type === "vegan_restaurant" || type === "indian_restaurant" || type === "italian_restaurant" ? true : undefined,
      ...DEMO_TRAITS[i],
    }, now)!;
    const said = DEMO_SAID[i]?.map(([by, stars, months, text, more]): Said => ({ by: by[lang], stars, at: now - months * 30.5 * DAY, text: text[lang], ...more }));
    return { ...p, ...(said ? { said } : {}), name: `${lang === "zh" ? "示例" : "Demo"} · ${name}`, demo: true, phone: "604-555-0" + String(100 + i), mapsUrl: `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`, ...DEMO_EXTRA[i] };
  });
}

/**
 * The demo's answer to a search. In a whole city there is more than one search brings, as there is with
 * Google: the other branches of the first dozen, one 接着找 later.
 */
export function demoFound(center: Center, range: RangeId, now: number, lang: Lang, dig: boolean): Found {
  const places = demoPlaces(center, range, now, lang);
  const area = reachOf(center, range).area;
  if (dig) return { kept: {}, places: places.slice(0, 12).map((p, i) => ({ ...p, id: `${p.id}b`, name: `${p.name}${lang === "zh" ? " 分店" : " (2nd branch)"}`, ratings: Math.round((p.ratings ?? 0) / 3), lat: p.lat + 0.004 * ((i % 3) - 1), lng: p.lng + 0.005 * ((i % 5) - 2) })), leads: [], all: true };
  const leads = area?.cities && area.box ? [{ text: "demo", box: area.box }] : [];
  return { places, leads, all: !leads.length, kept: {} };
}

/** Made-up descriptions in both languages: a search gives them in the table's language. */
const DEMO_ABOUT: Record<number, Text> = {
  0: { zh: "示例：推车点心，周末一早就满座", en: "Demo: dim sum from carts, full early at weekends" },
  2: { zh: "示例：水煮鱼和口水鸡，辣度可以选", en: "Demo: boiled fish and mouth-watering chicken, as spicy as you like" },
  5: { zh: "示例：浓郁的豚骨拉面，吧台位出餐快", en: "Demo: rich tonkotsu ramen at a quick counter" },
  8: { zh: "示例：河粉和越南法包，开到很晚", en: "Demo: pho and banh mi, open late" },
  14: { zh: "示例：高档海鲜餐厅，有包间", en: "Demo: an upscale seafood room with a private dining room" },
  23: { zh: "示例：韩国烤肉放题，两小时任点", en: "Demo: all-you-can-eat Korean BBQ, two hours to order" },
  26: { zh: "示例：浪漫的法式小酒馆，酒单很长", en: "Demo: an intimate French bistro with a long wine list" },
  28: { zh: "示例：休闲的早午餐店，班尼迪克蛋和松饼", en: "Demo: a casual spot for eggs benedict and pancakes" },
};

/** Made-up reviews, so a card shows what people say in demo mode too. */
const DEMO_SAID: Record<number, [by: Text, stars: number, monthsAgo: number, text: Text, more?: Partial<Said>][]> = {
  0: [
    [{ zh: "小林（示例）", en: "Lin (demo)" }, 5, 2, { zh: "示例点评：虾饺皮薄馅大，凤爪也很入味。推车转到我们这桌的时候还是烫的，老人家特别喜欢。", en: "Demo review: thin-skinned har gow, tender chicken feet. The carts were still steaming when they got to us, and my grandparents loved it." }],
    [{ zh: "Maya（示例）", en: "Maya (demo)" }, 4, 7, { zh: "示例点评：周末十一点到，排队等了 40 分钟。点心是真的好吃，就是有点吵。", en: "Demo review: got there at eleven on a Sunday and waited 40 minutes. The dim sum is really good, just loud." }, { translated: true, queue: true }],
    [{ zh: "老陈（示例）", en: "Chan (demo)" }, 5, 98, { zh: "示例点评：从小吃到大的一家，味道没变过。", en: "Demo review: I grew up eating here, and it still tastes the same." }],
  ],
  2: [
    [{ zh: "阿辣（示例）", en: "Al (demo)" }, 5, 1, { zh: "示例点评：水煮鱼又麻又辣，鱼片很嫩，两个人吃一份刚好。", en: "Demo review: the boiled fish is numbing and hot, the slices tender. One is right for two." }],
    [{ zh: "Jon（示例）", en: "Jon (demo)" }, 3, 5, { zh: "示例点评：菜不错，上得有点慢。", en: "Demo review: good food, a bit slow to come." }, { translated: true }],
  ],
  5: [[{ zh: "Kenji（示例）", en: "Kenji (demo)" }, 5, 3, { zh: "示例点评：汤底很浓，面偏硬，正合我意。吧台坐下十分钟就吃上了。", en: "Demo review: a rich broth and firm noodles, just how I like them. Ten minutes from sitting down at the counter to eating." }, { translated: true }]],
};

/** A made-up list badge, opening year, pick and AI summary, so the cards show every part in demo mode too. */
const DEMO_EXTRA: Record<number, Partial<Place>> = {
  0: {
    recommend: {
      note: { zh: "示例推荐：虾饺皮薄，周末早点去", en: "Demo pick: thin-skinned har gow; go early at weekends" },
      by: "Steve",
      links: [{ platform: "小红书", url: "https://www.xiaohongshu.com/", title: "示例探店" }],
    },
    since: { year: 1988 },
  },
  5: {
    badges: [{ source: "demo", label: { zh: "示例榜单 · 必吃拉面", en: "Demo list · must-try ramen" }, year: 2026 }],
  },
  8: {
    // Where Google's AI summary would be (English only, as Google's is); made up, and labelled so.
    summary: { text: "Demo: a made-up summary in the place of Google's AI one, which comes in English.", disclosure: "Demo, not from Google" },
  },
};
