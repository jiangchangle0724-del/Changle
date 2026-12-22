// Restaurants from Google Places API (New), or made-up demo ones when no key is set.
//
// Google's terms: everything except the place id is fetched fresh for each room and dropped when
// the room ends; we only keep place ids next to our own numbers. Field masks keep each request to
// the fields we use (Google bills by the fields asked for).
import { RANGES, cuisineGuess, distanceMeters, dishesFor, foundBy, mentionsQueue, searchPlan, vancouverDay, vancouverMs, type Center, type CuisineGuess, type CuisineId, type Lang, type OccasionId, type Place, type PlaceKind, type RangeId, type SearchCall, type Text, type Traits } from "../engine";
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
  // Which meals it serves, and whether you can sit down (a business dinner at a takeout counter…).
  "places.servesBreakfast",
  "places.servesBrunch",
  "places.servesLunch",
  "places.servesDinner",
  "places.dineIn",
  // Tells branches of one name apart.
  "places.shortFormattedAddress",
].join(",");

// Only for the top of the list: photos and reviews (billed per place). Details are asked in English:
// Google has its descriptions and AI summaries mostly or only in English, the review we quote keeps
// its original language, and nothing else here depends on the language. The summaries ride along
// at no extra cost (reviews already bill this request at the Atmosphere tier).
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
  currentOpeningHours?: { openNow?: boolean; nextCloseTime?: string; periods?: GPeriod[] };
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
  servesBreakfast?: boolean;
  servesBrunch?: boolean;
  servesLunch?: boolean;
  servesDinner?: boolean;
  dineIn?: boolean;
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
}

/** A week, in ms: how long "open around the clock" lasts here. */
const WEEK = 7 * 24 * 3600_000;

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
    const b = at(x.close);
    if (Number.isFinite(a) && Number.isFinite(b) && b > a) out.push([a, b]);
  }
  return out.length ? out.sort((p, q) => p[0] - q[0]) : undefined;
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

export function fromGoogle(g: GPlace): Place | null {
  return placeFrom(g)?.p ?? null;
}

/** A place's Google types: its main one when Google gives no list. */
const typesOf = (g: GPlace) => g.types ?? (g.primaryType ? [g.primaryType] : []);

/** A place from Google, with what its name, types and descriptions say it is (see foundBy). */
function placeFrom(g: GPlace): { p: Place; guess: CuisineGuess } | null {
  if (!g.id || !g.location || !g.displayName?.text) return null;
  if (g.businessStatus && g.businessStatus !== "OPERATIONAL") return null;
  if (g.primaryType && LODGING.test(g.primaryType)) return null;
  const name = g.displayName.text;
  const level = g.priceLevel ? LEVEL_PRICE[g.priceLevel] : undefined;
  const start = g.priceRange?.startPrice?.units ? Number(g.priceRange.startPrice.units) : undefined;
  const end = g.priceRange?.endPrice?.units ? Number(g.priceRange.endPrice.units) : undefined;
  // Its name, its types, and Google's descriptions of it ("Chinese BBQ skewers and hot pot").
  const guess = cuisineGuess(name, g.primaryType, g.types, `${g.editorialSummary?.text ?? ""} ${g.generativeSummary?.overview?.text ?? ""}`);
  const cuisine = guess.cuisine;
  const close = g.currentOpeningHours?.nextCloseTime ? Date.parse(g.currentOpeningHours.nextCloseTime) : NaN;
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
    hours: hoursFrom(g.currentOpeningHours?.periods),
    reservable: g.reservable,
    traits: traitsFrom(g),
    veg: g.servesVegetarianFood,
    // Its name or description says so, or Google calls it a halal restaurant.
    halal: /halal|清真|حلال/i.test(halalText) || g.types?.includes("halal_restaurant") ? "yes" : undefined,
    about: g.editorialSummary?.text?.trim().slice(0, 160) || undefined,
    summary: summaryFrom(g.generativeSummary),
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
}

/** A Text Search can't take a circle: the square around it, and what lands outside the circle is dropped. */
function square(c: SearchCall) {
  const dLat = c.radius / 111_320;
  const dLng = c.radius / (111_320 * Math.cos((c.center.lat * Math.PI) / 180));
  return { low: { latitude: c.center.lat - dLat, longitude: c.center.lng - dLng }, high: { latitude: c.center.lat + dLat, longitude: c.center.lng + dLng } };
}

/** One search: Nearby (by types) or Text (by words). */
function call(key: string, c: SearchCall, lang: Lang): Promise<{ places?: GPlace[] }> {
  const common = { languageCode: languageCode(lang), regionCode: "CA" };
  if (c.text) {
    return google(key, "https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      body: JSON.stringify({ textQuery: c.text, pageSize: 20, rankPreference: "RELEVANCE", locationRestriction: { rectangle: square(c) }, ...common }),
      fields: SEARCH_FIELDS,
    }) as Promise<{ places?: GPlace[] }>;
  }
  return google(key, "https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    body: JSON.stringify({
      includedTypes: c.types,
      maxResultCount: 20,
      ...(c.exclude?.length ? { excludedPrimaryTypes: c.exclude } : {}),
      rankPreference: c.rank,
      locationRestriction: { circle: { center: { latitude: c.center.lat, longitude: c.center.lng }, radius: Math.round(c.radius) } },
      ...common,
    }),
    fields: SEARCH_FIELDS,
  }) as Promise<{ places?: GPlace[] }>;
}

/**
 * Restaurants for one pick: the searches searchPlan() lays out (at most four, Google returns 20 per
 * search), merged. A search that fails (a daily cap running out, a hiccup) doesn't lose the others;
 * all of them failing is thrown, for the room or the page to report.
 */
export async function searchGoogle(key: string, center: Center, range: RangeId, lang: Lang, opts: SearchOptions = {}): Promise<Place[]> {
  const plan = searchPlan(center, range, { liked: opts.liked, occasion: opts.occasion, at: opts.at, halal: opts.halal }, opts.random ?? (() => 0));
  const got = await Promise.allSettled(plan.map((c) => call(key, c, lang)));
  const failed = got.flatMap((g) => (g.status === "rejected" ? [g.reason] : []));
  if (failed.length === got.length) throw failed[0];
  if (failed.length) console.error("places", `${failed.length} of ${got.length} searches failed`, String(failed[0]));
  const seen = new Map<string, { p: Place; guess: CuisineGuess; g: GPlace }>();
  /** Places a Text Search for a cuisine found ("Sichuan restaurant"), whichever search found them first. */
  const found: [string, CuisineId][] = [];
  /** Places the search for halal places found: likely halal, even where the name doesn't say. */
  const halal = new Set<string>();
  got.forEach((r, i) => {
    if (r.status !== "fulfilled") return;
    const c = plan[i];
    for (const x of r.value.places ?? []) {
      const it = seen.get(x.id) ?? placeFrom(x);
      if (!it) continue;
      if (c.text && distanceMeters(c.center, it.p) > c.radius) continue;
      if (!seen.has(x.id)) seen.set(x.id, { ...it, g: x });
      if (c.text && c.cuisine) found.push([x.id, c.cuisine]);
      if (c.halal) halal.add(x.id);
    }
  });
  // What those searches say about places nothing else said much about (foundBy).
  for (const [id, c] of found) {
    const it = seen.get(id)!;
    it.guess = foundBy(it.guess, c);
  }
  for (const id of halal) {
    const it = seen.get(id)!;
    if (it.p.halal !== "yes") it.p = { ...it.p, halal: "maybe" };
  }
  return [...seen.values()].map(({ p, guess, g }) => {
    if (guess.cuisine === p.cuisine && guess.also.join() === (p.also ?? []).join()) return p;
    const { also: _also, ...rest } = p;
    return { ...rest, cuisine: guess.cuisine, ...(guess.also.length ? { also: guess.also } : {}), dishes: orNone(dishesFor(p.name, typesOf(g), guess.cuisine)) };
  });
}

interface GDetails {
  photos?: { name: string; authorAttributions?: { displayName?: string; uri?: string }[] }[];
  reviews?: { text?: { text?: string }; originalText?: { text?: string }; authorAttribution?: { displayName?: string } }[];
  editorialSummary?: { text?: string };
  generativeSummary?: GSummary;
}

/** One photo, any review that mentions queueing, and Google's descriptions in English, for one card. */
export async function detailsGoogle(key: string, id: string): Promise<Partial<Place>> {
  const d = (await google(key, `https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=en`, { fields: DETAIL_FIELDS })) as GDetails;
  const out: Partial<Place> = {};
  // Only used when the search (in the table's language) had none: see keepAbout().
  const about = d.editorialSummary?.text?.trim().slice(0, 160);
  if (about) out.about = about;
  const summary = summaryFrom(d.generativeSummary);
  if (summary) out.summary = summary;
  for (const r of d.reviews ?? []) {
    const text = r.originalText?.text ?? r.text?.text ?? "";
    if (mentionsQueue(text)) {
      out.waitQuote = { text: excerpt(text), author: r.authorAttribution?.displayName ?? "Google" };
      break;
    }
  }
  const photo = d.photos?.[0];
  if (photo?.name) {
    // skipHttpRedirect gives a photo URL without our key in it, safe to hand to phones.
    const res = await fetch(`https://places.googleapis.com/v1/${photo.name}/media?maxWidthPx=480&skipHttpRedirect=true&key=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(GOOGLE_TIMEOUT) });
    const uri = res.ok ? ((await res.json()) as { photoUri?: string }).photoUri : undefined;
    const by = photo.authorAttributions?.[0];
    // No photo without its author: Google's terms require showing who took it.
    if (uri && by?.displayName) {
      out.photo = uri;
      out.photoBy = { name: by.displayName, uri: by.uri };
    }
  }
  return out;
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
];

/** Made-up "atmosphere" for a few demo places, so the occasion shows in demo mode too. */
const DEMO_TRAITS: Record<number, Partial<GPlace>> = {
  0: { goodForGroups: true, goodForChildren: true, menuForChildren: true },
  3: { goodForGroups: true, servesBeer: true },
  6: { servesWine: true, servesCocktails: true },
  12: { servesWine: true, goodForChildren: true, menuForChildren: true, servesDessert: true },
  14: { servesWine: true, servesCocktails: true, goodForGroups: true, servesDinner: true },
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
 * 11:00–22:00; the dim sum place 9:00–15:00 and 17:00–22:00; every fourth place shut on Mondays.
 */
function demoHours(i: number, now: number): GPeriod[] {
  const out: GPeriod[] = [];
  for (let k = 0; k < 7; k++) {
    const day = vancouverDay(now, k);
    const date = { year: day.y, month: day.m, day: day.d };
    const dow = new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay();
    if (i % 4 === 3 && dow === 1) continue;
    const spans: [number, number][] = i === 0 ? [[9, 15], [17, 22]] : [[11, 22]];
    for (const [a, b] of spans) out.push({ open: { date, hour: a, minute: 0 }, close: { date, hour: b, minute: 0 } });
  }
  return out;
}

/**
 * Made-up restaurants scattered around the starting point, always open for the next few hours, in
 * the table's language like Google's: "示例 · 金满楼点心" for a Chinese-speaking host, "Demo · Golden
 * Bowl Dim Sum" otherwise.
 */
export function demoPlaces(center: Center, range: RangeId, now: number, lang: Lang = "zh"): Place[] {
  const r = RANGES[range].meters;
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
      location: { latitude: center.lat + (dist * Math.cos(angle)) / 111_320, longitude: center.lng + (dist * Math.sin(angle)) / (111_320 * Math.cos((center.lat * Math.PI) / 180)) },
      rating,
      userRatingCount: count,
      priceLevel: level,
      currentOpeningHours: { openNow: true, nextCloseTime: new Date(now + (2 + (i % 4)) * 3600_000).toISOString(), periods: demoHours(i, now) },
      reservable: reservable ?? false,
      servesVegetarianFood: type === "vegan_restaurant" || type === "indian_restaurant" || type === "italian_restaurant" ? true : undefined,
      ...DEMO_TRAITS[i],
    })!;
    return { ...p, name: `${lang === "zh" ? "示例" : "Demo"} · ${name}`, demo: true, phone: "604-555-0" + String(100 + i), mapsUrl: `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`, ...DEMO_EXTRA[i] };
  });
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

/** A made-up list badge, pick and AI summary, so the cards show every part in demo mode too. */
const DEMO_EXTRA: Record<number, Partial<Place>> = {
  0: {
    recommend: {
      note: { zh: "示例推荐：虾饺皮薄，周末早点去", en: "Demo pick: thin-skinned har gow; go early at weekends" },
      by: "Steve",
      links: [{ platform: "小红书", url: "https://www.xiaohongshu.com/", title: "示例探店" }],
    },
  },
  5: {
    badges: [{ source: "demo", label: { zh: "示例榜单 · 必吃拉面", en: "Demo list · must-try ramen" }, year: 2026 }],
  },
  8: {
    // Where Google's AI summary would be (English only, as Google's is); made up, and labelled so.
    summary: { text: "Demo: a made-up summary in the place of Google's AI one, which comes in English.", disclosure: "Demo, not from Google" },
  },
};

/** Details never replace a description or summary the search already gave in the table's own language. */
export function keepAbout(p: Place, details: Partial<Place>): Partial<Place> {
  const out = { ...details };
  if (p.about) out.about = p.about;
  if (p.summary) out.summary = p.summary;
  return out;
}
