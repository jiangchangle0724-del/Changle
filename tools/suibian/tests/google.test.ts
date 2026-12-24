// The Google parts, against recorded-shape responses (no key in tests): Places search and details,
// photos with their author, and the sign-in round trip.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { finishLogin, sign, startLogin, verify } from "../src/server/auth";
import { PAGE, SEARCHES_PER_PICK, closingTime, doorOf, openingTime, vancouverClock, vancouverMs } from "../src/engine";
import { detailsGoogle, fromGoogle, hoursFrom, saidFrom, searchGoogle, weekFrom } from "../src/server/places";

type Call = { url: string; init?: RequestInit };
const realFetch = globalThis.fetch;
let calls: Call[] = [];

/** Answer each fetch with the first route whose test matches the URL. */
function mockFetch(routes: [RegExp, (c: Call) => Response][]) {
  calls = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const c = { url: String(input), init };
    calls.push(c);
    const r = routes.find(([re]) => re.test(c.url));
    if (!r) throw new Error(`unexpected fetch ${c.url}`);
    return r[1](c);
  }) as typeof fetch;
}
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

afterEach(() => {
  globalThis.fetch = realFetch;
});

const center = { lat: 49.1724, lng: -123.1366 };

const golden = {
  id: "ChIJgolden",
  displayName: { text: "金閣海鮮酒家 Golden Paramount Seafood Restaurant", languageCode: "zh" },
  primaryType: "chinese_restaurant",
  types: ["chinese_restaurant", "restaurant", "food", "point_of_interest", "establishment"],
  location: { latitude: 49.1701, longitude: -123.1371 },
  rating: 4.2,
  userRatingCount: 2310,
  priceLevel: "PRICE_LEVEL_MODERATE",
  priceRange: { startPrice: { currencyCode: "CAD", units: "20" }, endPrice: { currencyCode: "CAD", units: "40" } },
  currentOpeningHours: { openNow: true, nextCloseTime: "2026-10-23T05:00:00Z", weekdayDescriptions: [] },
  businessStatus: "OPERATIONAL",
  reservable: true,
  nationalPhoneNumber: "(604) 278-0873",
  googleMapsUri: "https://maps.google.com/?cid=123",
  generativeSummary: {
    overview: { text: "Big Cantonese banquet hall serving dim sum by day and seafood at night.", languageCode: "en-US" },
    overviewFlagContentUri: "https://www.google.com/local/review/rap/report?postId=x",
    disclosureText: { text: "Summarized with Gemini", languageCode: "en-US" },
  },
};

test("search: a short walk is two Nearby Search calls, the right headers and body, results merged", async () => {
  mockFetch([
    [
      /places:searchNearby$/,
      (c) => {
        const body = JSON.parse(String(c.init?.body));
        const extra = body.rankPreference === "DISTANCE" ? [{ ...golden }, { id: "ChIJclosed", displayName: { text: "Gone Café" }, location: { latitude: 49.17, longitude: -123.13 }, businessStatus: "CLOSED_PERMANENTLY" }] : [golden];
        return json({ places: extra });
      },
    ],
  ]);
  const { places } = await searchGoogle("KEY", center, "walk10", "en");
  assert.equal(calls.length, 2);
  for (const c of calls) {
    const h = new Headers(c.init?.headers);
    assert.equal(h.get("X-Goog-Api-Key"), "KEY");
    assert.match(h.get("X-Goog-FieldMask")!, /places\.currentOpeningHours/);
    // On every place of the list, at no extra cost: the mask already bills at Enterprise + Atmosphere.
    for (const f of ["places.generativeSummary", "places.nationalPhoneNumber", "places.googleMapsUri", "places.reservable", "places.servesDinner", "places.servesLunch", "places.dineIn", "places.parkingOptions", "places.allowsDogs", "places.goodForWatchingSports", "places.accessibilityOptions"]) assert.ok(h.get("X-Goog-FieldMask")!.split(",").includes(f), f);
    const body = JSON.parse(String(c.init?.body));
    assert.deepEqual(body.includedTypes, ["restaurant"]);
    assert.equal(body.maxResultCount, 20);
    assert.equal(body.languageCode, "en");
    assert.deepEqual(body.locationRestriction.circle, { center: { latitude: center.lat, longitude: center.lng }, radius: 800 });
  }
  assert.deepEqual(
    calls.map((c) => JSON.parse(String(c.init?.body)).rankPreference).sort(),
    ["DISTANCE", "POPULARITY"],
  );
  // Same place from both calls once; permanently closed dropped.
  assert.equal(places.length, 1);
  const p = places[0];
  assert.equal(p.cuisine, "cantonese");
  assert.equal(p.price, 20);
  assert.equal(p.priceTo, 40);
  assert.equal(p.priceLabel, "$$");
  assert.equal(p.phone, "(604) 278-0873");
  assert.equal(p.mapsUrl, "https://maps.google.com/?cid=123");
  assert.deepEqual(p.summary, {
    text: "Big Cantonese banquet hall serving dim sum by day and seafood at night.",
    disclosure: "Summarized with Gemini",
    flag: "https://www.google.com/local/review/rap/report?postId=x",
  });
  assert.deepEqual(p.dishes, ["seafood"]);
  assert.equal(p.closesAt, Date.parse("2026-10-23T05:00:00Z"));
  assert.equal(p.openNow, true);
  assert.equal(p.reservable, true);
  assert.equal(p.ratings, 2310);
});

test("search: Chinese names when the host uses Chinese", async () => {
  mockFetch([[/searchNearby/, () => json({})]]);
  assert.deepEqual(await searchGoogle("KEY", center, "walk10", "zh"), { places: [], leads: [], all: true, kept: {} });
  assert.equal(JSON.parse(String(calls[0].init?.body)).languageCode, "zh-CN");
});

test("search: a Google error (bad key, API not enabled) is thrown, for the room to report", async () => {
  mockFetch([[/searchNearby/, () => json({ error: { code: 403, message: "Places API (New) has not been used in project" } }, 403)]]);
  await assert.rejects(searchGoogle("KEY", center, "walk10", "zh"), /google 403/);
});

test("search: a drive asks the whole area and three parts of it, so more than the same 40 come in", async () => {
  mockFetch([
    [
      /searchNearby/,
      (c) => {
        // Each search finds its own place, as different corners of a big area would.
        const { latitude, longitude } = JSON.parse(String(c.init?.body)).locationRestriction.circle.center;
        return json({ places: [{ ...golden, id: `ChIJ${latitude.toFixed(5)}_${longitude.toFixed(5)}`, location: { latitude, longitude } }] });
      },
    ],
  ]);
  const { places } = await searchGoogle("KEY", center, "drive15", "en", { random: () => 0.25 });
  assert.equal(calls.length, 4);
  const bodies = calls.map((c) => JSON.parse(String(c.init?.body)));
  assert.deepEqual(bodies[0].locationRestriction.circle, { center: { latitude: center.lat, longitude: center.lng }, radius: 6000 });
  for (const b of bodies.slice(1)) {
    assert.equal(b.rankPreference, "POPULARITY");
    assert.equal(b.locationRestriction.circle.radius, 3300);
  }
  assert.equal(places.length, 4);
});

test("search: round 1's liked cuisines get their own searches: by Google's type, or by words where it has none", async () => {
  // A 川菜 place whose name and descriptions don't say so but its guests do, one nobody says it of, one
  // just outside the circle, and one found twice (its description says Cantonese: so it stays).
  const tony = { ...golden, id: "ChIJtony", displayName: { text: "Chef Tony" }, generativeSummary: undefined, location: { latitude: center.lat + 0.004, longitude: center.lng }, reviews: [{ text: { text: "正宗的川菜，水煮鱼很香" }, originalText: { text: "Proper Szechuan, great boiled fish" } }, { text: { text: "Friendly" } }] };
  const wok = { ...tony, id: "ChIJwok", displayName: { text: "Corner Wok" }, reviews: [{ text: { text: "Sweet and sour pork as I remember it" } }] };
  const far = { ...golden, id: "ChIJfar", displayName: { text: "Corner Spot" }, location: { latitude: center.lat + 0.0071, longitude: center.lng + 0.0105 } };
  const pot = { ...golden, id: "ChIJpot", displayName: { text: "Liuyishou" }, types: ["chinese_restaurant", "hot_pot_restaurant", "restaurant"] };
  mockFetch([
    [/places:searchText$/, () => json({ places: [tony, wok, far, golden] })],
    [/places:searchNearby$/, (c) => json({ places: JSON.parse(String(c.init?.body)).includedTypes[0] === "hot_pot_restaurant" ? [pot] : [golden] })],
  ]);
  const { places } = await searchGoogle("KEY", center, "walk10", "zh", { liked: ["sichuan", "hotpot"] });
  assert.equal(calls.length, 4);
  const text = calls.find((c) => /searchText$/.test(c.url))!;
  const body = JSON.parse(String(text.init?.body));
  assert.equal(body.textQuery, "Sichuan restaurant");
  assert.equal(body.pageSize, 20);
  assert.equal(body.languageCode, "zh-CN");
  // A Text Search takes only a rectangle: the square around the circle.
  const { low, high } = body.locationRestriction.rectangle;
  assert.ok(low.latitude < center.lat && high.latitude > center.lat && low.longitude < center.lng && high.longitude > center.lng);
  assert.ok(Math.abs(high.latitude - low.latitude - (2 * 800) / 111_320) < 1e-9);
  const around = calls.filter((c) => /searchNearby$/.test(c.url));
  const fields = (c: Call) => new Headers(c.init?.headers).get("X-Goog-FieldMask");
  assert.equal(fields(text), `${fields(around[0])},nextPageToken`, "the same fields, the same price tier, and whether there are more");
  const nearby = around.map((c) => JSON.parse(String(c.init?.body)));
  assert.deepEqual(nearby.map((b) => b.includedTypes), [["hot_pot_restaurant"], ["restaurant"]], "and one for everything else around");
  assert.deepEqual(places.map((p) => p.id).sort(), ["ChIJgolden", "ChIJpot", "ChIJtony", "ChIJwok"], "outside the circle dropped, the same place once");
  const by = (id: string) => places.find((p) => p.id === id)!;
  assert.equal(by("ChIJtony").cuisine, "sichuan", "found by the Sichuan search, and someone says so");
  assert.equal(by("ChIJwok").cuisine, "chinese", "found by it too, among the neighbours Google fills up with (2026-12-23)");
  assert.equal(by("ChIJgolden").cuisine, "cantonese", "its name says Cantonese");
  assert.equal(by("ChIJpot").cuisine, "hotpot", "Google's other types say hot pot");
});

test("search: a neighbour on a page of hot pots isn't one, unless someone who ate there says so (2026-12-23)", async () => {
  const plain = { ...golden, primaryType: "chinese_restaurant", types: ["chinese_restaurant", "restaurant"], generativeSummary: undefined };
  const wok = { ...plain, id: "ChIJwok", displayName: { text: "Corner Wok" } };
  const pot = { ...plain, id: "ChIJpot", displayName: { text: "Happy Table" }, reviews: [{ text: { text: "这家的火锅汤底很香" } }] };
  const box = { lat: 49.17, lng: -123.13, label: "Richmond" };
  const at = { ...wok, location: { latitude: 49.17, longitude: -123.13 }, shortFormattedAddress: "4000 No. 3 Rd, Richmond" };
  mockFetch([
    [/places:searchText$/, (c) => json(/hot pot/.test(JSON.parse(String(c.init?.body)).textQuery) ? { places: [at, { ...pot, location: at.location, shortFormattedAddress: "4100 No. 3 Rd, Richmond" }], nextPageToken: "more" } : {})],
    [/places:searchNearby$/, () => json({})],
  ]);
  const { places } = await searchGoogle("KEY", box, "area", "zh", { liked: ["hotpot"] });
  assert.deepEqual(places.map((p) => [p.name, p.cuisine]), [["Corner Wok", "chinese"], ["Happy Table", "hotpot"]]);
});

test("search: a page full of what they want is followed by its next one, the same search with its token, before anything else is asked", async () => {
  // Twenty hot pots a page, two pages of them. Around here a search by words gives them in pages; the one by type can't.
  const pots = (from: number) => Array.from({ length: PAGE }, (_, i) => ({ ...golden, id: `pot${from + i}`, displayName: { text: `Hot Pot No. ${from + i}` }, primaryType: "hot_pot_restaurant", types: ["hot_pot_restaurant", "restaurant"], generativeSummary: undefined }));
  const answers = (last: boolean) =>
    mockFetch([
      [/places:searchText$/, (c) => (JSON.parse(String(c.init?.body)).pageToken ? json({ places: pots(20), ...(last ? {} : { nextPageToken: "three" }) }) : json({ places: pots(0), nextPageToken: "two" }))],
      [/places:searchNearby$/, () => json({ places: pots(0).slice(0, 5) })],
    ]);
  answers(true);
  const all = await searchGoogle("KEY", center, "walk10", "en", { liked: ["hotpot"] });
  const body = (c: Call) => JSON.parse(String(c.init?.body));
  const texts = calls.filter((c) => /searchText$/.test(c.url)).map(body);
  assert.equal(calls.length, SEARCHES_PER_PICK);
  assert.deepEqual(texts.map((b) => b.pageToken), [undefined, "two"]);
  assert.deepEqual({ ...texts[1], pageToken: undefined }, { ...texts[0], pageToken: undefined }, "Google wants the rest of it the same");
  assert.equal(all.places.length, 40);
  assert.deepEqual([all.leads, all.all], [[], true]);
  answers(false);
  const some = await searchGoogle("KEY", center, "walk10", "en", { liked: ["hotpot"] });
  assert.deepEqual([some.leads.map((l) => l.text), some.all], [["火锅"], false], "more of them than the table's four searches bring");
  // The page that failed leaves what was there, and what's left to ask for.
  mockFetch([
    [/places:searchText$/, (c) => (body(c).pageToken ? json({ error: "busy" }, 503) : json({ places: pots(0), nextPageToken: "two" }))],
    [/places:searchNearby$/, () => json({ places: pots(0).slice(0, 5) })],
  ]);
  const half = await searchGoogle("KEY", center, "walk10", "en", { liked: ["hotpot"] });
  assert.deepEqual([half.places.length, half.leads.length, half.all], [20, 1, false]);
});

test("search: a place the cuisine search found counts as that cuisine, whichever search found it first (Steve, 2026-11-13)", async () => {
  // The Meat Up BBQ: an English name, Google's barbecue type, nothing more. The whole circle's most
  // popular finds it first; the search for Chinese barbecue skewers finds it too. American
  // barbecue whose description says so stays American, whatever finds it.
  const meatUp = { ...golden, id: "ChIJmeat", displayName: { text: "The Meat Up BBQ" }, primaryType: "barbecue_restaurant", types: ["barbecue_restaurant", "restaurant", "food"], generativeSummary: undefined };
  const memphis = { ...meatUp, id: "ChIJmemphis", displayName: { text: "Memphis Blues Barbeque House" }, generativeSummary: { overview: { text: "Southern-style BBQ: brisket, ribs and pulled pork." } } };
  mockFetch([
    [/places:searchText$/, () => json({ places: [meatUp, memphis] })],
    [/places:searchNearby$/, () => json({ places: [meatUp, memphis, golden] })],
  ]);
  const { places } = await searchGoogle("KEY", center, "walk10", "en", { liked: ["chinese_bbq"] });
  const by = (id: string) => places.find((p) => p.id === id)!;
  assert.equal(by("ChIJmeat").cuisine, "chinese_bbq");
  assert.deepEqual(by("ChIJmeat").dishes, ["skewers"], "what it mainly serves, for skewers");
  assert.equal(by("ChIJmemphis").cuisine, "steak");
  assert.equal(by("ChIJgolden").cuisine, "cantonese");
  assert.deepEqual(by("ChIJgolden").also, ["seafood"], "a Chinese seafood restaurant is a seafood place too");
});

test("search: one search failing (a daily cap running out) keeps what the others found", async () => {
  mockFetch([
    [
      /searchNearby/,
      (c) => (JSON.parse(String(c.init?.body)).rankPreference === "DISTANCE" ? json({ error: { code: 429 } }, 429) : json({ places: [golden] })),
    ],
  ]);
  const quiet = console.error;
  console.error = () => {};
  try {
    const { places } = await searchGoogle("KEY", center, "walk10", "en");
    assert.deepEqual(places.map((p) => p.id), [golden.id]);
  } finally {
    console.error = quiet;
  }
});

test("place from Google: missing fields stay missing, halal from the name or description", () => {
  const p = fromGoogle({ id: "x", displayName: { text: "Spice Hut" }, location: { latitude: 49.2, longitude: -123.1 }, editorialSummary: { text: "Halal Pakistani grill" } })!;
  assert.equal(p.halal, "yes");
  assert.equal(p.rating, undefined);
  assert.equal(p.price, undefined);
  assert.equal(p.closesAt, undefined);
  assert.equal(fromGoogle({ id: "y", location: { latitude: 1, longitude: 1 } }), null);
});

test("place from Google: what it says about groups, kids, drinks and the kind of place, for the occasion; halal from its type", () => {
  const base = { location: { latitude: 49.28, longitude: -123.12 }, displayName: { text: "Some Place" } };
  const p = fromGoogle({ ...base, id: "a", types: ["restaurant", "bar", "halal_restaurant"], goodForGroups: true, goodForChildren: false, servesWine: true, servesCocktails: true })!;
  assert.deepEqual(p.traits, { groups: true, kids: false, wine: true, cocktails: true, bar: true });
  assert.equal(p.halal, "yes");
  assert.deepEqual(fromGoogle({ ...base, id: "b", types: ["fast_food_restaurant", "restaurant"] })!.traits, { fastFood: true });
  assert.deepEqual(fromGoogle({ ...base, id: "c", types: ["fine_dining_restaurant", "restaurant"] })!.traits, { fineDining: true });
  assert.equal(fromGoogle({ ...base, id: "d" })!.traits, undefined, "nothing said, nothing guessed");
  // The kind of place, from its main type; the meals it serves; takeout only.
  const bagels = fromGoogle({ ...base, id: "e", primaryType: "bagel_shop", types: ["bagel_shop", "bakery", "restaurant"], servesBreakfast: true, servesDinner: true })!;
  assert.deepEqual(bagels.traits, { breakfast: true, dinner: true, kind: "breakfast" });
  assert.equal(fromGoogle({ ...base, id: "f", primaryType: "coffee_shop", types: ["coffee_shop", "cafe"] })!.traits?.kind, "cafe");
  assert.equal(fromGoogle({ ...base, id: "g", primaryType: "hamburger_restaurant", types: ["hamburger_restaurant", "fast_food_restaurant"] })!.traits?.kind, "fastFood");
  assert.equal(fromGoogle({ ...base, id: "h", primaryType: "chinese_restaurant", types: ["chinese_restaurant"], dineIn: false })!.traits?.kind, "counter");
  assert.equal(fromGoogle({ ...base, id: "i", primaryType: "wine_bar", types: ["wine_bar", "bar"] })!.traits?.kind, "bar");
  assert.equal(fromGoogle({ ...base, id: "j", primaryType: "steak_house", types: ["steak_house", "restaurant"] })!.traits, undefined, "a plain restaurant has no kind");
});

test("search: an occasion's searches leave out what it rules out; a liked cuisine's search doesn't", async () => {
  const cafe = { ...golden, id: "ChIJcafe", displayName: { text: "Corner Coffee" }, primaryType: "cafe", types: ["cafe", "restaurant"], generativeSummary: undefined };
  mockFetch([[/places:search(Nearby|Text)$/, () => json({ places: [golden, cafe] })]]);
  const dinner = Date.parse("2026-11-13T02:30:00Z"); // Thursday 6:30 pm in Vancouver
  await searchGoogle("KEY", center, "walk10", "zh", { occasion: "business", at: dinner, liked: ["cafe"] });
  const bodies = calls.filter((c) => /searchNearby$/.test(c.url)).map((c) => JSON.parse(String(c.init?.body)));
  assert.equal(bodies.length, 2);
  assert.deepEqual(bodies[1].includedTypes.slice(0, 2), ["fine_dining_restaurant", "steak_house"], "the occasion's own search");
  for (const b of bodies) {
    if (b.includedTypes.includes("coffee_shop")) assert.equal(b.excludedPrimaryTypes, undefined, "someone liked cafés");
    else assert.ok(b.excludedPrimaryTypes.includes("bagel_shop") && b.excludedPrimaryTypes.includes("cafe"));
  }
});

test("place from Google: hotels that Google also calls restaurants are left out", () => {
  const base = { location: { latitude: 49.28, longitude: -123.12 }, types: ["restaurant", "lodging"] };
  assert.equal(fromGoogle({ ...base, id: "h", displayName: { text: "Fairmont Hotel Vancouver" }, primaryType: "hotel" }), null);
  assert.equal(fromGoogle({ ...base, id: "l", displayName: { text: "Some Inn" }, primaryType: "lodging" }), null);
  assert.ok(fromGoogle({ ...base, id: "r", displayName: { text: "Hotel Bar & Grill" }, primaryType: "restaurant" }));
});

test("place from Google: somewhere to go and eat, not somewhere with food in it (Steve, 2026-12-21: REVS Bowling came fifth for 川菜)", () => {
  const at = (name: string, primaryType: string, types = ["restaurant"]) => fromGoogle({ id: name, displayName: { text: name }, location: { latitude: 49.28, longitude: -123.12 }, primaryType, types: [primaryType, ...types] });
  for (const [name, type] of [["REVS Bowling", "bowling_alley"], ["Grand Villa Casino", "casino"], ["T&T Supermarket", "supermarket"], ["7-Eleven", "convenience_store"], ["Cineplex Metropolis", "movie_theater"], ["Chevron", "gas_station"], ["The Rec Room", "amusement_center"]]) assert.equal(at(name, type), null, name);
  for (const [name, type] of [["Some Place", "chinese_restaurant"], ["Some Place", "steak_house"], ["Some Place", "noodle_shop"], ["Some Place", "pub"], ["Some Place", "bakery"], ["Some Place", "a_type_google_adds_restaurant"], ["Fraser Court 皇庭海鲜酒家", "banquet_hall"], ["Peninsula Seafood Restaurant", "event_venue"], ["Lao Sze Chuan", "catering_service"]]) assert.ok(at(name, type), `${name} (${type})`);
  assert.ok(fromGoogle({ id: "n", displayName: { text: "No type" }, location: { latitude: 49.2, longitude: -123 } }));
});

test("place from Google: its one-line description and short address come along", () => {
  const p = fromGoogle({
    id: "d",
    displayName: { text: "Kissa Tanto" },
    location: { latitude: 49.28, longitude: -123.1 },
    editorialSummary: { text: "  Italian-Japanese dishes in a moody 1960s-style room.  " },
    shortFormattedAddress: "263 E Pender St, Vancouver",
  })!;
  assert.equal(p.about, "Italian-Japanese dishes in a moody 1960s-style room.");
  assert.equal(p.address, "263 E Pender St, Vancouver");
  assert.equal(fromGoogle({ id: "e", displayName: { text: "X" }, location: { latitude: 49.2, longitude: -123.1 } })!.about, undefined);
});

const reviews = [
  { rating: 5, text: { text: "虾饺很好吃。", languageCode: "zh-CN" }, originalText: { text: "Great har gow.", languageCode: "en" }, publishTime: "2026-10-01T18:00:00Z", authorAttribution: { displayName: "Ana", uri: "https://www.google.com/maps/contrib/1/reviews", photoUri: "https://lh3.googleusercontent.com/a/ana" }, googleMapsUri: "https://www.google.com/maps/reviews/1" },
  { rating: 4, text: { text: "还不错", languageCode: "zh" }, originalText: { text: "還不錯", languageCode: "zh-Hant" }, authorAttribution: { displayName: "阿明" } },
  { rating: 1, text: { text: "没有署名的" } },
  { rating: 3, text: { text: "服务慢", languageCode: "zh" }, originalText: { text: "Slow service", languageCode: "en" }, authorAttribution: { displayName: "Bo" } },
  { rating: 4, text: { text: "点心很好吃。周末排了40分钟才进去！服务一般。", languageCode: "zh" }, originalText: { text: "点心很好吃。周末排了40分钟才进去！服务一般。", languageCode: "zh" }, authorAttribution: { displayName: "Lily W" } },
];

test("what people say: Google's first ones in its order, the one about the queue among them, each with who, when and the way to it", () => {
  const said = saidFrom(reviews);
  assert.deepEqual(said.map((x) => x.by), ["Ana", "阿明", "Lily W"], "none without its author; the last place for the one about the queue");
  assert.deepEqual(said[0], { by: "Ana", uri: "https://www.google.com/maps/contrib/1/reviews", face: "https://lh3.googleusercontent.com/a/ana", stars: 5, at: Date.parse("2026-10-01T18:00:00Z"), text: "虾饺很好吃。", translated: true, url: "https://www.google.com/maps/reviews/1" });
  assert.equal(said[1].translated, undefined, "traditional characters to simplified is no translation");
  assert.equal(said[2].queue, true);
  assert.equal(saidFrom([{ ...reviews[1], text: { text: "好".repeat(900) } }])[0].text.length, 400, "a long one is cut: all of it is on Google Maps");
  assert.deepEqual(saidFrom(undefined), []);
});

test("search: reviews and the picture's name come with it, on the side; a queue in a review is known before any card is opened", async () => {
  const photos = [{ name: "places/ChIJgolden/photos/AbC", authorAttributions: [{ displayName: "Ming L", uri: "https://maps.google.com/maps/contrib/1" }] }];
  mockFetch([[/places:search(Text|Nearby)$/, () => json({ places: [{ ...golden, reviews, photos }, { ...golden, id: "ChIJquiet", photos: [{ name: "places/ChIJquiet/photos/x" }] }] })]]);
  const { places, kept } = await searchGoogle("KEY", center, "walk10", "zh", { liked: ["cantonese"] });
  assert.match(new Headers(calls[0].init?.headers).get("X-Goog-FieldMask")!, /places\.reviews,.*places\.photos|places\.photos,.*places\.reviews/);
  const by = (id: string) => places.find((p) => p.id === id)!;
  assert.deepEqual(by("ChIJgolden").waitQuote, { text: "周末排了40分钟才进去！", author: "Lily W" });
  assert.equal(by("ChIJgolden").said, undefined, "not on the place itself: the table is written down on every tap");
  assert.deepEqual(Object.keys(kept), ["ChIJgolden"], "a picture nobody is credited for isn't kept");
  assert.equal(kept.ChIJgolden.said!.length, 3);
  assert.deepEqual(kept.ChIJgolden.photo, { name: "places/ChIJgolden/photos/AbC", by: "Ming L", uri: "https://maps.google.com/maps/contrib/1" });
});

test("search: a dish is asked for in the table's own words, and how high a place is in that answer is known; a cuisine's bare name is the cuisine's search", async () => {
  const shu = { ...golden, id: "ChIJshu", displayName: { text: "蜀九香川菜" }, generativeSummary: undefined };
  const look = async (words: string) => {
    mockFetch([[/places:search(Text|Nearby)$/, () => json({ places: [shu] })]]);
    const { places } = await searchGoogle("KEY", center, "walk10", "zh", { liked: ["sichuan"], words });
    return places[0].asked;
  };
  assert.equal(await look("酸菜鱼"), 1);
  assert.equal(await look("川菜"), undefined);
});

test("a card's picture and reviews come from what the search kept: only the picture is asked for", async () => {
  mockFetch([[/\/media\?/, () => json({ photoUri: "https://lh3.googleusercontent.com/places/AbC=s480" })]]);
  const said = saidFrom(reviews);
  const d = await detailsGoogle("KEY", "ChIJgolden", "zh", { said, photo: { name: "places/ChIJgolden/photos/AbC", by: "Ming L", uri: "https://maps.google.com/maps/contrib/1" } });
  assert.equal(calls.length, 1, "no Place Details, which cost more than the rest of the card");
  assert.deepEqual(d, { said, photo: "https://lh3.googleusercontent.com/places/AbC=s480", photoBy: { name: "Ming L", uri: "https://maps.google.com/maps/contrib/1" } });
  const media = calls[0];
  assert.match(media.url, /skipHttpRedirect=true/);
  // The key is in our server's request, never in what phones get.
  assert.ok(!JSON.stringify(d).includes("KEY"));
});

test("details: when the search kept no picture, or its name has run out, the place itself is asked about", async () => {
  mockFetch([
    [/photos\/old\/media\?/, () => json({ error: "gone" }, 404)],
    [/photos\/AbC\/media\?/, () => json({ photoUri: "https://lh3.googleusercontent.com/places/AbC=s480" })],
    [
      /\/v1\/places\/ChIJgolden\?/,
      () =>
        json({
          photos: [{ name: "places/ChIJgolden/photos/AbC", widthPx: 4032, heightPx: 3024, authorAttributions: [{ displayName: "Ming L", uri: "https://maps.google.com/maps/contrib/1" }] }],
          reviews,
          editorialSummary: { text: "粤式老字号，点心出名。" },
          // Google's own docs also spell it "disclaimerText".
          generativeSummary: { overview: { text: "Dim sum hall." }, disclaimerText: { text: "Summarized with Gemini" } },
        }),
    ],
  ]);
  const d = await detailsGoogle("KEY", "ChIJgolden", "zh");
  assert.deepEqual(d.summary, { text: "Dim sum hall.", disclosure: "Summarized with Gemini", flag: undefined });
  assert.deepEqual(d.waitQuote, { text: "周末排了40分钟才进去！", author: "Lily W" });
  assert.equal(d.about, "粤式老字号，点心出名。");
  assert.equal(d.said?.length, 3);
  assert.equal(d.photo, "https://lh3.googleusercontent.com/places/AbC=s480");
  assert.deepEqual(d.photoBy, { name: "Ming L", uri: "https://maps.google.com/maps/contrib/1" });
  const details = calls.find((c) => c.url.includes("/v1/places/ChIJgolden?"))!;
  assert.match(details.url, /languageCode=zh-CN/);
  assert.equal(new Headers(details.init?.headers).get("X-Goog-FieldMask"), "photos,reviews,editorialSummary,generativeSummary");
  // A name that has run out: asked again, what the search kept of the rest stays.
  const mine = [{ by: "Search", text: "From the search." }];
  const again = await detailsGoogle("KEY", "ChIJgolden", "en", { said: mine, photo: { name: "places/ChIJgolden/photos/old", by: "Ming L" } });
  assert.equal(again.photo, "https://lh3.googleusercontent.com/places/AbC=s480");
  assert.deepEqual(again.said, mine);
});

test("details: no photo when Google gives no author to credit", async () => {
  mockFetch([
    [/\/media\?/, () => json({ photoUri: "https://lh3.googleusercontent.com/x" })],
    [/\/v1\/places\//, () => json({ photos: [{ name: "places/p/photos/x" }] })],
  ]);
  const d = await detailsGoogle("KEY", "p", "en");
  assert.equal(d.photo, undefined);
  assert.equal(d.about, undefined);
});

test("place from Google: a summary never without its disclosure; a price range with both ends", () => {
  const base = { id: "s", displayName: { text: "X" }, location: { latitude: 49.2, longitude: -123.1 } };
  assert.equal(fromGoogle({ ...base, generativeSummary: { overview: { text: "  " } } })!.summary, undefined);
  assert.equal(fromGoogle({ ...base, generativeSummary: { overview: { text: "Cozy spot." } } })!.summary?.disclosure, "Summarized with Gemini");
  const open = fromGoogle({ ...base, priceRange: { startPrice: { units: "100" } }, priceLevel: "PRICE_LEVEL_VERY_EXPENSIVE" })!;
  assert.equal(open.price, 100);
  assert.equal(open.priceTo, undefined);
  assert.equal(fromGoogle({ ...base, priceLevel: "PRICE_LEVEL_MODERATE" })!.priceTo, undefined, "no range from a level alone");
});

// ---- sign-in ----

const env = { GOOGLE_CLIENT_ID: "client-123.apps.googleusercontent.com", GOOGLE_CLIENT_SECRET: "shh", SESSION_SECRET: "a-long-random-secret" };
const b64url = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const idToken = (claims: object) => `${b64url({ alg: "RS256" })}.${b64url(claims)}.sig`;

test("session cookie: signed, tamper-proof, expires", async () => {
  const tok = await sign(env.SESSION_SECRET, { sub: "1", name: "小明", exp: Date.now() + 1000 });
  assert.equal((await verify(env.SESSION_SECRET, tok))?.name, "小明");
  assert.equal(await verify("other-secret", tok), null);
  const [body, mac] = tok.split(".");
  const forged = b64url({ sub: "2", name: "x", exp: Date.now() + 1000 });
  assert.equal(await verify(env.SESSION_SECRET, `${forged}.${mac}`), null);
  assert.equal(await verify(env.SESSION_SECRET, `${body}.${mac}`, Date.now() + 5000), null);
});

/** Start a login, then come back from Google with `code` and the state Google echoes. */
async function roundTrip(o: { claims?: object; tokenStatus?: number; echoState?: (s: string) => string; back?: string }) {
  const start = startLogin(new Request(`https://changle.ca/eat/auth/google?back=${encodeURIComponent(o.back ?? "/eat/r/1234")}`), env);
  assert.equal(start.status, 302);
  const go = new URL(start.headers.get("location")!);
  assert.equal(go.origin, "https://accounts.google.com");
  assert.equal(go.searchParams.get("redirect_uri"), "https://changle.ca/eat/auth/callback");
  assert.equal(go.searchParams.get("scope"), "openid profile");
  const stateCookie = start.headers.get("set-cookie")!;
  assert.match(stateCookie, /Path=\/eat; HttpOnly; Secure/);
  const cookie = stateCookie.split(";")[0];
  const state = go.searchParams.get("state")!;
  mockFetch([
    [
      /oauth2\.googleapis\.com\/token/,
      (c) => {
        const form = new URLSearchParams(String(c.init?.body));
        assert.equal(form.get("code"), "the-code");
        assert.equal(form.get("redirect_uri"), "https://changle.ca/eat/auth/callback");
        return json({ id_token: idToken(o.claims ?? {}) }, o.tokenStatus ?? 200);
      },
    ],
  ]);
  const cb = new Request(`https://changle.ca/eat/auth/callback?code=the-code&state=${(o.echoState ?? ((s) => s))(state)}`, { headers: { cookie } });
  return finishLogin(cb, env);
}

test("sign-in: Google's answer becomes our session, and you land back where you were", async () => {
  const { res, session } = await roundTrip({ claims: { sub: "g-42", aud: env.GOOGLE_CLIENT_ID, given_name: "Changle", name: "Changle Jiang" } });
  assert.equal(res.headers.get("location"), "/eat/r/1234");
  assert.equal(session?.sub, "g-42");
  assert.equal(session?.name, "Changle");
  const set = res.headers.get("set-cookie")!;
  assert.match(set, /sb_session=[^;]+; Path=\/eat; HttpOnly; Secure; SameSite=Lax/);
});

test("sign-in: wrong state, wrong audience, or a failed token call all refuse", async () => {
  assert.equal((await roundTrip({ claims: { sub: "g", aud: env.GOOGLE_CLIENT_ID }, echoState: () => "forged" })).res.headers.get("location"), "/eat/?login=failed");
  assert.equal((await roundTrip({ claims: { sub: "g", aud: "someone-else" } })).res.headers.get("location"), "/eat/?login=failed");
  assert.equal((await roundTrip({ claims: { sub: "g", aud: env.GOOGLE_CLIENT_ID }, tokenStatus: 400 })).res.headers.get("location"), "/eat/?login=failed");
});

test("sign-in: 'back' can't send you to another site, or out of /eat", async () => {
  for (const back of ["//evil.example/x", "https://evil.example/x", "/trip/r/1234", "/eaten"]) {
    const { res } = await roundTrip({ claims: { sub: "g", aud: env.GOOGLE_CLIENT_ID }, back });
    assert.equal(res.headers.get("location"), "/eat/", back);
  }
});

/** The same trip for signing in to changle.ca itself: from its /signin page, and back there. */
async function siteTrip(o: { claims?: object; tokenStatus?: number; echoState?: (s: string) => string; error?: string; says?: string | null | Error; nonce?: string; bound?: boolean }) {
  const handed: unknown[] = [];
  const SIGNIN = {
    google: async (claims: unknown, nonce: string) => {
      handed.push({ claims, nonce });
      if (o.says instanceof Error) throw o.says;
      return o.says === undefined ? "the-site-code" : o.says;
    },
  };
  const e = o.bound === false ? env : { ...env, SIGNIN };
  const start = startLogin(new Request(`https://changle.ca/eat/auth/google?for=site&n=${encodeURIComponent(o.nonce ?? "n".repeat(32))}`), e);
  const go = new URL(start.headers.get("location")!, "https://changle.ca");
  if (go.origin === "https://changle.ca") return { to: start.headers.get("location"), handed, session: undefined, res: start };
  assert.equal(go.searchParams.get("scope"), "openid email profile");
  assert.equal(go.searchParams.get("redirect_uri"), "https://changle.ca/eat/auth/callback");
  mockFetch([[/oauth2\.googleapis\.com\/token/, () => json({ id_token: idToken(o.claims ?? {}) }, o.tokenStatus ?? 200)]]);
  const state = (o.echoState ?? ((s) => s))(go.searchParams.get("state")!);
  const cookie = start.headers.get("set-cookie")!.split(";")[0];
  const { res, session } = await finishLogin(new Request(`https://changle.ca/eat/auth/callback?${o.error ? `error=${o.error}` : "code=the-code"}&state=${state}`, { headers: { cookie } }), e);
  return { to: res.headers.get("location"), handed, session, res };
}

test("the site's sign-in: who Google says it is goes to the rooms server, and its code back to /signin", async () => {
  const claims = { sub: "42", aud: env.GOOGLE_CLIENT_ID, email: "ann@gmail.com", email_verified: true, given_name: "Ann", name: "Ann Lee" };
  const r = await siteTrip({ claims });
  assert.equal(r.to, "/signin#g=the-site-code");
  assert.deepEqual(r.handed, [{ claims: { sub: "42", email: "ann@gmail.com", verified: true, name: "Ann" }, nonce: "n".repeat(32) }]);
  assert.equal(r.session, undefined, "随便's own session isn't made on the way");
  assert.ok(!r.res.headers.get("set-cookie")!.includes("sb_session"));
  const unsure = await siteTrip({ claims: { ...claims, email_verified: "true" } });
  assert.equal((unsure.handed[0] as { claims: { verified: boolean } }).claims.verified, false, "only a plain true counts");
});

test("the site's sign-in: cancelled at Google, or anything that isn't right, says so on /signin", async () => {
  const claims = { sub: "42", aud: env.GOOGLE_CLIENT_ID, email: "ann@gmail.com", email_verified: true };
  assert.equal((await siteTrip({ error: "access_denied" })).to, "/signin#g=cancelled");
  assert.equal((await siteTrip({ claims, echoState: () => "forged" })).to, "/signin#g=failed");
  assert.equal((await siteTrip({ claims: { ...claims, aud: "someone-else" } })).to, "/signin#g=failed");
  assert.equal((await siteTrip({ claims, tokenStatus: 400 })).to, "/signin#g=failed");
  assert.equal((await siteTrip({ claims, says: null })).to, "/signin#g=failed");
  assert.equal((await siteTrip({ claims, says: new Error("down") })).to, "/signin#g=failed");
  for (const nonce of ["", "short", "x".repeat(65), "has a space in it, and more"]) assert.equal((await siteTrip({ claims, nonce })).to, "/signin#g=failed", nonce);
  assert.equal((await siteTrip({ claims, bound: false })).to, "/signin#g=failed", "no rooms server to tell");
  // a page to go back to that looks like the site's own mark is only a page
  const { res } = await roundTrip({ claims: { sub: "g", aud: env.GOOGLE_CLIENT_ID }, back: `site.${"n".repeat(32)}` });
  assert.equal(res.headers.get("location"), "/eat/");
});

test("opening hours: Google's dated periods for the coming week, past midnight and around the clock", () => {
  const d = (day: number) => ({ year: 2026, month: 11, day });
  const hours = hoursFrom([
    { open: { date: d(13), hour: 17, minute: 30 }, close: { date: d(14), hour: 1, minute: 0 } },
    { open: { date: d(12), hour: 11, minute: 0 }, close: { date: d(12), hour: 14, minute: 30 } },
    { open: { hour: 9 } },
  ])!;
  assert.equal(hours.length, 2, "a period with no date and no close that isn't midnight is skipped");
  assert.ok(hours[0][0] < hours[1][0], "in order");
  assert.equal(vancouverClock(hours[0][0]).minutes, 11 * 60);
  assert.equal(vancouverClock(hours[0][1]).minutes, 14 * 60 + 30);
  assert.equal(hours[1][1] - hours[1][0], 7.5 * 3600_000, "past midnight");
  assert.deepEqual(hoursFrom([{ open: { day: 0, hour: 0, minute: 0 } }]), [[0, Number.MAX_SAFE_INTEGER]]);
  assert.equal(hoursFrom(undefined), undefined);
  // One stretch to midnight and one from it are the same evening: it doesn't close in between.
  const night = hoursFrom([
    { open: { date: d(12), hour: 17, minute: 0 }, close: { date: d(12), hour: 23, minute: 59 } },
    { open: { date: d(13), hour: 0, minute: 0 }, close: { date: d(13), hour: 2, minute: 0 } },
  ])!;
  assert.equal(night.length, 1);
  assert.equal(night[0][1] - night[0][0], 9 * 3600_000);
  const p = fromGoogle({ ...golden, currentOpeningHours: { openNow: true, periods: [{ open: { date: d(12), hour: 11, minute: 0 }, close: { date: d(12), hour: 22, minute: 0 } }] } })!;
  assert.equal(p.hours?.length, 1);
});

test("opening hours: the coming week by its dates, after that the usual week, and shut all week is shut", () => {
  const now = vancouverMs({ y: 2026, m: 12, d: 22 }, 14 * 60);
  const on = (day: number, minutes: number, month = 12, year = 2026) => vancouverMs({ y: year, m: month, d: day }, minutes);
  const d = (day: number) => ({ year: 2026, month: 12, day });
  /** Every day 11:00 to 22:00, Friday and Saturday to 1 am, closed on Mondays. */
  const usual = [0, 2, 3, 4, 5, 6].map((day) => ({ open: { day, hour: 11 }, close: day >= 5 ? { day: (day + 1) % 7, hour: 1 } : { day, hour: 22 } }));
  // This week the 25th, a Friday, is missing: shut for Christmas.
  const dated = [22, 23, 24, 26, 27].map((x) => ({ open: { date: d(x), hour: 11 }, close: { date: d(x), hour: 22 } }));
  const p = fromGoogle({ ...golden, currentOpeningHours: { openNow: true, periods: dated }, regularOpeningHours: { periods: usual } }, now)!;
  const door = (at: number) => doorOf(p, now, at);
  assert.equal(door(on(24, 18 * 60)), "open");
  assert.equal(door(on(25, 18 * 60)), "closed", "Christmas, by its date");
  assert.equal(openingTime(p, now, on(25, 18 * 60)), on(26, 11 * 60));
  // From the 29th on nobody has dates yet: its usual week.
  assert.equal(door(on(29, 18 * 60)), "open", "a Tuesday");
  assert.equal(door(on(4, 18 * 60, 1, 2027)), "closed", "a Monday");
  assert.equal(openingTime(p, now, on(4, 18 * 60, 1, 2027)), on(5, 11 * 60, 1, 2027));
  assert.equal(door(on(2, 23 * 60, 1, 2027)), "open", "a Saturday, late");
  assert.equal(closingTime(p, now, on(2, 23 * 60, 1, 2027)), on(3, 60, 1, 2027), "into Sunday");
  assert.equal(door(on(3, 30, 1, 2027)), "closing", "still Saturday night");

  assert.deepEqual(weekFrom([{ open: { day: 0, hour: 0, minute: 0 } }]), [[0, 7 * 24 * 60]]);
  assert.equal(weekFrom([]), undefined);
  const always = fromGoogle({ ...golden, currentOpeningHours: { openNow: true, periods: [{ open: { date: d(22), hour: 0, truncated: true }, close: { date: d(28), hour: 23, minute: 59, truncated: true } }] }, regularOpeningHours: { periods: [{ open: { day: 0, hour: 0 } }] } }, now)!;
  assert.equal(doorOf(always, now, on(28, 23 * 60 + 30)), "open", "where Google's answer ends isn't where it closes");
  assert.equal(doorOf(always, now, on(2, 23 * 60 + 30, 1, 2027)), "open");

  // Google knows its hours, and there are none this week.
  const away = fromGoogle({ ...golden, currentOpeningHours: { openNow: false }, regularOpeningHours: { periods: usual } }, now)!;
  assert.equal(doorOf(away, now, on(24, 18 * 60)), "closed");
  assert.equal(doorOf(away, now, on(30, 18 * 60)), "open", "after that, as usual for all we know");
  // It says nothing at all about this one.
  const quiet = fromGoogle({ ...golden, currentOpeningHours: undefined }, now)!;
  assert.equal(doorOf(quiet, now, on(24, 18 * 60)), "unknown");
});

test("search: a halal table's search finds the place halal in its name; what it found that doesn't say so is likely halal (Steve, 2026-12-03)", async () => {
  const hui = { ...golden, id: "ChIJhui", displayName: { text: "Hui Flavor — Halal Restaurant" }, generativeSummary: undefined };
  const noodle = { ...golden, id: "ChIJnoodle", displayName: { text: "Lanzhou Beef Noodle" }, generativeSummary: undefined };
  mockFetch([
    [/places:searchText$/, () => json({ places: [hui, noodle] })],
    [/places:searchNearby$/, () => json({ places: [golden] })],
  ]);
  const { places } = await searchGoogle("KEY", center, "walk10", "zh", { halal: true });
  const text = calls.find((c) => /searchText$/.test(c.url))!;
  assert.equal(JSON.parse(String(text.init?.body)).textQuery, "halal restaurant");
  const by = (id: string) => places.find((p) => p.id === id)!;
  assert.equal(by("ChIJhui").halal, "yes");
  assert.equal(by("ChIJnoodle").halal, "maybe");
  assert.equal(by("ChIJgolden").halal, undefined, "the most popular search's places say nothing");
});
