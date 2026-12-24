// A small made-up Greater Vancouver that answers like Google Places: real neighbourhoods, hours, kinds
// of place and habits (a bowling alley tagged "restaurant", a chain tagged with everything, search by
// words that fills up with whatever is around), and invented names. For checking a whole pick, from the
// line someone types to the list they get, at any hour and in any area.
import { distanceMeters, vancouverDay, vancouverMs } from "../../src/engine";

/** Opening hours for a day as [from, to] in hours; past 24 runs into the next day. "all": around the clock. */
type Hours = [number, number][] | "all";

export interface Spot {
  id: string;
  name: string;
  main: string;
  types: string[];
  at: [number, number];
  address: string;
  rating: number;
  n: number;
  /** Lowest and highest price a person, in dollars. */
  price?: [number, number];
  hours?: Hours;
  /** Days it's shut, 0 = Sunday. */
  off?: number[];
  about?: string;
  /** What people type to find it. */
  words: string;
  /** What people write about it. */
  said?: string[];
  book?: boolean;
  /** Anything else Google says about it, in its own names. */
  more?: object;
}

const LUNCH_DINNER: Hours = [[11, 15], [17, 21.5]];
const DAY: Hours = [[11, 21.5]];
const NIGHT: Hours = [[11, 23]];
const LATE: Hours = [[16, 26]];
const MORNING: Hours = [[8, 16]];

let n = 0;
export const spot = (name: string, main: string, at: [number, number], address: string, rating: number, count: number, words: string, o: Partial<Spot> = {}): Spot => ({
  id: `g${(n += 1)}`,
  name,
  main,
  types: [main, ...(o.types ?? []), "restaurant", "food", "point_of_interest", "establishment"],
  at,
  address,
  rating,
  n: count,
  words,
  hours: DAY,
  price: [20, 30],
  ...o,
  ...(o.types ? { types: [main, ...o.types, "food", "point_of_interest", "establishment"] } : {}),
});

/** Near Brentwood and Holdom, where Steve's phone was on 2026-12-21; Metrotown; the rest of the region. */
export const SPOTS: Spot[] = [
  // ---- Burnaby, around Brentwood ----
  spot("REVS Lanes", "bowling_alley", [49.2648, -122.9826], "5502 Lougheed Hwy, Burnaby", 3.8, 2743, "bowling pub", { types: ["amusement_center", "restaurant", "bar"], hours: [[10, 25]], price: undefined }),
  spot("Shu Yuan Szechuan House 蜀园", "chinese_restaurant", [49.2668, -122.9905], "5011 Hastings St, Burnaby", 4.3, 610, "sichuan 川菜", { types: ["sichuan_restaurant", "chinese_restaurant", "restaurant"] }),
  spot("Chili Garden 川味园", "chinese_restaurant", [49.2676, -123.0051], "4555 Lougheed Hwy, Burnaby", 4.1, 1200, "sichuan 川菜"),
  spot("Red Lantern Kitchen", "chinese_restaurant", [49.2811, -122.9985], "4088 Hastings St, Burnaby", 4.4, 380, "sichuan 川菜", { hours: LUNCH_DINNER, said: ["Real Sichuan cooking: the boiled fish is numbing and hot.", "Lovely room, slow service."] }),
  spot("Yu Xiang Hunan", "chinese_restaurant", [49.2591, -122.9861], "5152 Canada Way, Burnaby", 4.5, 240, "sichuan hunan 川菜 湘菜", { hours: [[11, 22]] }),
  spot("Mama's Dessert Lab", "dessert_shop", [49.2682, -123.0008], "4567 Lougheed Hwy, Burnaby", 4.6, 900, "dessert cafe", { types: ["cafe"], hours: [[12, 24]], price: [5, 15] }),
  spot("Tim's Donuts & Coffee", "coffee_shop", [49.2715, -123.0127], "4120 Lougheed Hwy, Burnaby", 3.6, 700, "coffee cafe breakfast", { types: ["cafe", "breakfast_restaurant", "restaurant"], hours: "all", price: [1, 10] }),
  spot("Golden M Burgers", "fast_food_restaurant", [49.2705, -122.9993], "4410 Still Creek Dr, Burnaby", 3.4, 2600, "burger fast food breakfast", { types: ["hamburger_restaurant", "breakfast_restaurant", "american_restaurant", "restaurant"], hours: "all", price: [10, 20] }),
  spot("Wanda's Old Fashioned", "fast_food_restaurant", [49.2768, -123.0102], "4207 Hastings St, Burnaby", 3.6, 1500, "burger fast food", { types: ["hamburger_restaurant", "american_restaurant", "restaurant"], hours: [[10, 25]], price: [10, 20] }),
  spot("Super 8 Bowl Grocery", "grocery_store", [49.2664, -122.9999], "4501 Lougheed Hwy, Burnaby", 4.2, 3000, "grocery", { types: ["supermarket", "restaurant"], hours: [[8, 23]] }),
  // ---- Burnaby, around Metrotown ----
  spot("The Skewer Up BBQ", "barbecue_restaurant", [49.2219, -122.9935], "5137 Kingsway, Burnaby", 4.8, 6700, "bbq skewers hot pot 烧烤 串串 火锅 all you can eat 自助", { types: ["buffet_restaurant", "hot_pot_restaurant", "restaurant"], hours: [[11, 25]], price: [40, 60], about: "Chinese BBQ skewers and hot pot, all you can eat.", book: true }),
  spot("Denise's Diner Kingsway", "diner", [49.2247, -122.9828], "5605 Kingsway, Burnaby", 4.6, 10683, "diner american breakfast", { types: ["american_restaurant", "breakfast_restaurant", "restaurant"], hours: "all" }),
  spot("Big Pot 大锅火锅", "hot_pot_restaurant", [49.2281, -123.0063], "4300 Kingsway #7, Burnaby", 4.2, 900, "hot pot 火锅", { types: ["chinese_restaurant", "restaurant"] }),
  spot("Metro Sushi", "sushi_restaurant", [49.2266, -123.0021], "4603 Kingsway #6, Burnaby", 4.3, 800, "sushi japanese 寿司 日料", { types: ["japanese_restaurant", "restaurant"] }),
  spot("Pearl Kitchen + Bar", "american_restaurant", [49.2262, -122.9994], "6070 Silver Dr, Burnaby", 4.6, 6000, "steak burger cocktails", { types: ["bar_and_grill", "seafood_restaurant", "sushi_restaurant", "steak_house", "restaurant"], hours: NIGHT, book: true }),
  // ---- Richmond ----
  spot("Han River Korean BBQ", "korean_barbecue_restaurant", [49.1745, -123.1372], "4151 Hazelbridge Way #1880, Richmond", 4.4, 2100, "korean bbq 韩国烤肉 烤肉 all you can eat 自助", { types: ["korean_restaurant", "barbecue_restaurant", "buffet_restaurant", "restaurant"], hours: NIGHT, price: [35, 50], about: "All-you-can-eat Korean BBQ with grills at every table.", book: true }),
  spot("Seoul Charcoal House", "korean_barbecue_restaurant", [49.1688, -123.1369], "8171 Ackroyd Rd #160, Richmond", 4.6, 1300, "korean bbq 韩国烤肉 烤肉", { types: ["korean_restaurant", "restaurant"], hours: NIGHT, price: [30, 60], book: true }),
  spot("K-Grill All You Can Eat", "korean_restaurant", [49.1829, -123.1331], "3700 No. 3 Rd, Richmond", 4.1, 1700, "korean bbq 烤肉 all you can eat 自助", { types: ["buffet_restaurant", "restaurant"], hours: NIGHT, price: [30, 45], about: "AYCE Korean barbecue." }),
  spot("Richmond Sushi Buffet", "sushi_restaurant", [49.1762, -123.1366], "8111 Ackroyd Rd, Richmond", 4.0, 2500, "sushi all you can eat 自助 寿司", { types: ["buffet_restaurant", "japanese_restaurant", "restaurant"], about: "All-you-can-eat sushi." }),
  spot("Dragon Boat Hot Pot 龙船火锅", "hot_pot_restaurant", [49.1711, -123.1389], "5951 Minoru Blvd, Richmond", 4.5, 1900, "hot pot 火锅", { types: ["chinese_restaurant", "restaurant"], hours: [[11.5, 24]], book: true, more: { parkingOptions: { freeParkingLot: false, paidStreetParking: true } } }),
  spot("Copper Pot 铜锅涮肉", "hot_pot_restaurant", [49.1815, -123.1302], "4540 No. 3 Rd, Richmond", 4.4, 700, "hot pot 火锅 涮羊肉", { types: ["chinese_restaurant", "restaurant"], hours: [[11, 23]], more: { parkingOptions: { freeParkingLot: true, paidStreetParking: true }, outdoorSeating: false } }),
  spot("Morning Steam Pot 晨火锅", "hot_pot_restaurant", [49.1662, -123.1361], "6551 No. 3 Rd, Richmond", 4.7, 500, "hot pot 火锅", { types: ["chinese_restaurant", "restaurant"], hours: [[11, 16]] }),
  spot("Harbour Court Seafood 海港阁酒家", "cantonese_restaurant", [49.1787, -123.1357], "8888 River Rd, Richmond", 4.2, 3400, "cantonese dim sum 粤菜 早茶 点心", { types: ["dim_sum_restaurant", "seafood_restaurant", "chinese_restaurant", "restaurant"], hours: [[9, 15], [17, 22]], price: [25, 50], book: true }),
  spot("Fisherman's Fry Co.", "fish_and_chips_restaurant", [49.1251, -123.1821], "3866 Bayview St, Richmond", 4.4, 5200, "fish and chips 炸鱼薯条 seafood", { types: ["seafood_restaurant", "restaurant"], hours: [[11, 20]] }),
  spot("Shu Xiang Ren 蜀香人", "chinese_restaurant", [49.1757, -123.1331], "4731 Garden City Rd, Richmond", 4.4, 800, "sichuan 川菜 酸菜鱼 水煮鱼", { hours: [[11, 22]] }),
  spot("Crawdaddy 虾掌门", "restaurant", [49.1779, -123.1301], "4600 No. 3 Rd, Richmond", 4.1, 330, "crawfish 小龙虾", { hours: [[17, 25]] }),
  // ---- just over the river from Richmond ----
  spot("Marpole K-BBQ", "korean_barbecue_restaurant", [49.2094, -123.1165], "8415 Granville St, Vancouver", 4.9, 5000, "korean bbq 韩国烤肉 烤肉 all you can eat 自助", { types: ["korean_restaurant", "buffet_restaurant", "restaurant"], hours: NIGHT, about: "All-you-can-eat Korean BBQ." }),
  // ---- Vancouver ----
  spot("Daebak House", "korean_barbecue_restaurant", [49.2488, -123.0702], "2100 Kingsway, Vancouver", 4.6, 5725, "korean bbq 韩国烤肉 烤肉 all you can eat 自助", { types: ["korean_restaurant", "buffet_restaurant", "restaurant"], hours: [[11, 23]], price: [30, 80], about: "All-you-can-eat Korean BBQ.", book: true }),
  spot("Robson Hot Pot House", "hot_pot_restaurant", [49.2869, -123.1277], "1423 Robson St, Vancouver", 4.6, 4000, "hot pot 火锅", { types: ["chinese_restaurant", "restaurant"], hours: [[12, 25]], book: true }),
  spot("Trattoria Nonno", "italian_restaurant", [49.2684, -123.1552], "1850 W 4th Ave, Vancouver", 4.6, 2300, "italian pasta 意大利菜", { hours: [[16, 23]], price: [30, 60], about: "Romantic, candlelit room with house-made pasta.", book: true }),
  spot("Le Petit Zinc", "french_restaurant", [49.2752, -123.1212], "1168 Hamilton St, Vancouver", 4.5, 1900, "french 法餐 bistro", { types: ["fine_dining_restaurant", "restaurant"], hours: [[17, 23]], price: [60, 100], book: true }),
  spot("Noodle Alley 巷子面馆", "chinese_noodle_restaurant", [49.2462, -123.101], "4250 Main St, Vancouver", 4.3, 650, "noodles 面 牛肉面", { types: ["chinese_restaurant", "restaurant"], price: [12, 20] }),
  spot("Pho Saigon Moon", "vietnamese_restaurant", [49.2571, -123.0909], "2450 Kingsway, Vancouver", 4.4, 1800, "pho vietnamese 越南粉", { price: [12, 20], hours: [[9, 21]] }),
  spot("Campus Ramen", "ramen_restaurant", [49.2665, -123.2437], "5990 University Blvd, Vancouver", 4.2, 900, "ramen 拉面", { types: ["japanese_restaurant", "restaurant"], price: [15, 22] }),
  spot("Sunrise Eggs Co.", "brunch_restaurant", [49.2821, -123.1186], "720 Beatty St, Vancouver", 4.5, 5200, "brunch breakfast 早午餐", { types: ["breakfast_restaurant", "cafe", "restaurant"], hours: MORNING }),
  spot("Yaletown Oyster Room", "seafood_restaurant", [49.2743, -123.1219], "1095 Hamilton St, Vancouver", 4.6, 3100, "seafood oysters 海鲜 生蚝", { hours: [[15, 24]], price: [50, 100], book: true }),
  spot("Midnight Chuan 夜串", "barbecue_restaurant", [49.2832, -123.1005], "123 E Pender St, Vancouver", 4.3, 420, "skewers 烧烤 串串", { types: ["chinese_restaurant", "restaurant"], hours: LATE }),
  spot("Halal Corner Lanzhou", "chinese_noodle_restaurant", [49.2502, -123.0999], "4100 Main St, Vancouver", 4.4, 520, "noodles halal 清真 兰州拉面", { types: ["halal_restaurant", "chinese_restaurant", "restaurant"], price: [14, 22] }),
  // ---- the rest ----
  spot("Dhaba on 128", "indian_restaurant", [49.1492, -122.8671], "8120 128 St, Surrey", 4.5, 2600, "indian 印度菜 curry", { hours: [[11, 23]] }),
  spot("Surrey K-Town BBQ", "korean_barbecue_restaurant", [49.1912, -122.8455], "10153 King George Blvd, Surrey", 4.4, 1500, "korean bbq 韩国烤肉 烤肉", { types: ["korean_restaurant", "restaurant"], hours: NIGHT }),
  spot("Langley Brunch Barn", "brunch_restaurant", [49.1042, -122.6604], "20559 Fraser Hwy, Langley", 4.5, 1700, "brunch 早午餐", { types: ["breakfast_restaurant", "restaurant"], hours: MORNING }),
  spot("Fort Family Chinese Food", "chinese_restaurant", [49.1181, -122.6693], "19705 Fraser Hwy, Langley", 3.9, 260, "chinese 中餐"),
  spot("Lonsdale Pasta Bar", "italian_restaurant", [49.3165, -123.0723], "140 E 14th St, North Vancouver", 4.6, 900, "italian pasta 意大利菜", { hours: [[16, 22]], price: [30, 50], book: true }),
  spot("Ambleside Grill", "steak_house", [49.3265, -123.152], "1590 Bellevue Ave, West Vancouver", 4.5, 800, "steak 牛排", { hours: [[16, 23]], price: [50, 90], book: true }),
  spot("North Road Gamjatang", "korean_restaurant", [49.2482, -122.8925], "4501 North Rd, Burnaby", 4.6, 2700, "korean 韩餐", { hours: "all" }),
  spot("Coquitlam Dongbei 东北人家", "chinese_restaurant", [49.2785, -122.7981], "2929 Barnet Hwy, Coquitlam", 4.3, 340, "northern chinese dongbei 东北菜 饺子"),
  spot("White Rock Fish House", "seafood_restaurant", [49.0205, -122.8027], "15077 Marine Dr, White Rock", 4.3, 2100, "seafood 海鲜", { hours: [[11, 21]] }),
];

const periods = (s: Spot, now: number) => {
  if (!s.hours) return undefined;
  if (s.hours === "all") return [{ open: { day: 0, hour: 0, minute: 0 } }];
  const point = (ms: number) => {
    const { y, m, d } = vancouverDay(ms);
    const minutes = Math.round((ms - vancouverMs({ y, m, d }, 0)) / 60_000);
    return { date: { year: y, month: m, day: d }, hour: Math.floor(minutes / 60), minute: minutes % 60 };
  };
  const out = [];
  // As Google does: today and the next six days, and last night's end if it runs past midnight.
  for (let k = -1; k < 7; k++) {
    const day = vancouverDay(now, k);
    if (s.off?.includes(new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay())) continue;
    for (const [a, b] of s.hours) {
      const from = Math.max(vancouverMs(day, a * 60), vancouverMs(vancouverDay(now), 0));
      const to = vancouverMs(day, b * 60);
      if (to > from) out.push({ open: point(from), close: point(to) });
    }
  }
  return out;
};

const openAt = (s: Spot, now: number): boolean | undefined => {
  if (!s.hours) return undefined;
  if (s.hours === "all") return true;
  return (s.hours as [number, number][]).some(([a, b]) =>
    [-1, 0].some((k) => {
      const day = vancouverDay(now, k);
      return !s.off?.includes(new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay()) && now >= vancouverMs(day, a * 60) && now < vancouverMs(day, b * 60);
    }),
  );
};

const asGoogle = (s: Spot, now: number) => ({
  id: s.id,
  displayName: { text: s.name },
  primaryType: s.main,
  types: s.types,
  location: { latitude: s.at[0], longitude: s.at[1] },
  rating: s.rating,
  userRatingCount: s.n,
  ...(s.price ? { priceRange: { startPrice: { units: String(s.price[0]), currencyCode: "CAD" }, endPrice: { units: String(s.price[1]), currencyCode: "CAD" } } } : {}),
  currentOpeningHours: s.hours ? { openNow: openAt(s, now), periods: periods(s, now) } : undefined,
  businessStatus: "OPERATIONAL",
  reservable: s.book,
  ...(s.about ? { editorialSummary: { text: s.about } } : {}),
  shortFormattedAddress: s.address,
  googleMapsUri: `https://maps.google.com/?cid=${s.id}`,
  ...(s.said ? { reviews: s.said.map((text) => ({ text: { text }, originalText: { text } })) } : {}),
  ...s.more,
});

/** What Google was asked, in order: for counting searches. */
export interface Asked {
  words?: string;
  types?: string[];
  openNow?: boolean;
  /** It asked for the page from this place on. */
  from?: number;
  /** Where a search by words looked: [south, west, north, east]. */
  box?: [number, number, number, number];
}

/** Answers like Google: put it in place of `fetch`. `spots`: another city, for a test of its own. */
export function fakeGoogle(now: () => number, spots: Spot[] = SPOTS): { fetch: typeof fetch; asked: Asked[] } {
  const asked: Asked[] = [];
  /** Twenty at a time. A search by words says when there are more, and gives at most sixty. */
  const answer = (list: Spot[], from = 0, pages = false) =>
    new Response(JSON.stringify(list.length > from ? { places: list.slice(from, from + 20).map((s) => asGoogle(s, now())), ...(pages && list.length > from + 20 && from < 40 ? { nextPageToken: `from ${from + 20}` } : {}) } : {}), { status: 200 });
  const fake = (async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    const q = init?.body ? JSON.parse(String(init.body)) : {};
    const popular = (a: Spot, b: Spot) => b.n * b.rating - a.n * a.rating;
    if (/places:searchNearby$/.test(url)) {
      asked.push({ types: q.includedTypes });
      const { center, radius } = q.locationRestriction.circle;
      const from = { lat: center.latitude, lng: center.longitude };
      const far = (s: Spot) => distanceMeters(from, { lat: s.at[0], lng: s.at[1] });
      const list = spots.filter((s) => far(s) <= radius && s.types.some((t) => q.includedTypes.includes(t)) && !q.excludedPrimaryTypes?.includes(s.main));
      return answer(list.sort(q.rankPreference === "DISTANCE" ? (a, b) => far(a) - far(b) : popular));
    }
    if (/places:searchText$/.test(url)) {
      const from = q.pageToken ? Number(String(q.pageToken).split(" ")[1]) : 0;
      const { low, high } = q.locationRestriction.rectangle;
      asked.push({ words: q.textQuery, box: [low.latitude, low.longitude, high.latitude, high.longitude], ...(q.openNow ? { openNow: true } : {}), ...(from ? { from } : {}) });
      const inside = spots.filter((s) => s.at[0] >= low.latitude && s.at[0] <= high.latitude && s.at[1] >= low.longitude && s.at[1] <= high.longitude && (!q.openNow || openAt(s, now()) !== false));
      const words: string[] = String(q.textQuery).toLowerCase().split(/\s+/).filter((w: string) => w !== "restaurant");
      const said = (s: Spot) => `${s.name} ${s.words} ${s.about ?? ""}`.toLowerCase();
      // Chinese words are matched in pairs of characters, as "自助烤肉" finds 自助 and 烤肉.
      const bits = words.flatMap((w) => (/[\u3400-\u9fff]/.test(w) && w.length > 2 ? Array.from({ length: w.length - 1 }, (_, i) => w.slice(i, i + 2)) : [w]));
      const hits = (s: Spot) => bits.filter((b) => said(s).includes(b)).length;
      const list = inside.map((s) => ({ s, h: hits(s) }));
      // It fills up with whatever else is around, as Google does.
      return answer(list.sort((a, b) => b.h - a.h || popular(a.s, b.s)).filter((x) => x.h > 0 || bits.length === 0 || x.s.types.includes("chinese_restaurant")).map((x) => x.s), from, true);
    }
    return new Response(JSON.stringify({}), { status: 200 });
  }) as typeof fetch;
  return { fetch: fake, asked };
}
