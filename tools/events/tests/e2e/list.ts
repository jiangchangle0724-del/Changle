// The list the browser tests read: hand-made, seen on Tuesday 22 December 2026, one of everything the
// page treats differently (over, under way, soon, tonight, for weeks, a library's many, one name's several
// sessions, free, sold out, with and without a picture, a place on the map, a name in two languages).
import type { PublicEvent, Published } from "../../src/types";

const one = (id: string, title: string, start: string, o: Partial<PublicEvent> = {}): PublicEvent => ({
  id,
  title,
  titleZh: null,
  summaryZh: null,
  summaryEn: null,
  start: start.length > 10 ? `${start}:00-07:00` : start,
  end: null,
  allDay: start.length === 10,
  timeTBD: false,
  status: "scheduled",
  venue: null,
  address: null,
  area: "vancouver",
  areaCheck: false,
  category: "social",
  tags: [],
  priceMin: null,
  isFree: null,
  lang: "en",
  url: `https://example.com/${encodeURIComponent(id)}`,
  imageUrl: null,
  sourceName: "Ticketmaster",
  featured: false,
  updatedAt: "2026-12-22T13:00:00Z",
  ...o,
});
const pic = (n: string) => `https://img.example/${n}.jpg`;
const till = (iso: string) => `${iso}:00-07:00`;
const ORPHEUM = { venue: "Orpheum", address: "601 Smithe St, Vancouver, BC", lat: 49.2797, lon: -123.1205 };
const SHIPYARDS = { venue: "The Shipyards", address: "125 Victory Ship Way, North Vancouver, BC", area: "north-shore" as const, lat: 49.3096, lon: -123.0794 };
const BRIGHOUSE = { venue: "Brighouse", address: "100-7700 Minoru Gate, Richmond, BC", area: "richmond" as const, lat: 49.1626, lon: -123.1428 };

export const T0 = "2026-12-22T14:10";
const TODAY = "2026-12-22";

const events: PublicEvent[] = [
  // today
  one("vpl:am", "Morning Storytime", `${TODAY}T10:00`, { end: till(`${TODAY}T10:45`), category: "family", isFree: true, tags: ["free", "kids"], sourceName: "Vancouver Public Library" }),
  one("viff:now", "All of a Sudden", `${TODAY}T13:50`, { titleZh: "《突然之间》电影放映", summaryZh: "两个人在城市里走了一夜。", end: till(`${TODAY}T15:40`), category: "arts", venue: "VIFF Centre", address: "1181 Seymour St, Vancouver, BC", imageUrl: pic("film"), lat: 49.2768, lon: -123.1249 }),
  one("lec:skate", "Public Skate", `${TODAY}T15:00`, { titleZh: "公众溜冰", category: "outdoors", priceMin: 5, area: "langley", venue: "Langley Events Centre", imageUrl: pic("skate"), lat: 49.1407, lon: -122.6649 }),
  one("tm:nut", "The Nutcracker", `${TODAY}T19:30`, { titleZh: "胡桃夹子", category: "shows", priceMin: 37, imageUrl: pic("nut"), ...ORPHEUM }),
  one("tm:jazz", "Late Jazz", `${TODAY}T21:00`, { titleZh: "深夜爵士", end: till("2026-12-23T01:00"), category: "concerts", priceMin: 20, venue: "Frankie's", imageUrl: pic("jazz"), lat: 49.2799, lon: -123.1163 }),
  one("fsc:disco", "Disco Tuesday", `${TODAY}T22:00`, { category: "nightlife", venue: "Fortune Sound Club", imageUrl: pic("disco"), lat: 49.2804, lon: -123.1005 }),
  one("tm:gone", "Sold Out Gala", `${TODAY}T20:00`, { status: "soldout", category: "shows", venue: "The Annex", imageUrl: pic("gala") }),
  one("meet:board", "Board Games", `${TODAY}T18:30`, { titleZh: "桌游之夜", category: "social", isFree: true, tags: ["free"], venue: "Vancouver" }),
  ...["Central Library", "Kitsilano Branch", "Britannia Branch"].map((venue, i) => one(`vpl:lego${i}`, "LEGO Club", `${TODAY}T1${5 + i}:30`, { titleZh: "乐高俱乐部", category: "family", isFree: true, tags: ["free", "kids"], venue, sourceName: "Vancouver Public Library" })),
  one("rpl:tea", "Tea and Chat", TODAY, { titleZh: "中文茶话会", category: "social", isFree: true, lang: "zh", tags: ["free"], sourceName: "Richmond Public Library", ...BRIGHOUSE }),
  // on for weeks
  one("showpass-season:market", "Shipyards Christmas Market", "2026-11-20T12:00", { titleZh: "Shipyards 圣诞市集", end: till("2026-12-24T21:00"), category: "festivals", isFree: true, tags: ["free"], imageUrl: pic("market"), sourceName: "Showpass", ...SHIPYARDS }),
  one("showpass-season:lights", "Festival of Lights", "2026-11-27T16:00", { titleZh: "灯光节", end: till("2027-01-03T22:00"), category: "festivals", priceMin: 25, venue: "VanDusen Botanical Garden", imageUrl: pic("lights"), sourceName: "Showpass", lat: 49.2386, lon: -123.1288 }),
  one("moa:show", "Carved Stories", "2026-10-01", { titleZh: "木雕故事展", end: "2027-02-01", category: "arts", priceMin: 18, venue: "Museum of Anthropology", imageUrl: pic("moa"), lat: 49.2694, lon: -123.2594 }),
  one("sfu:series", "Reading Group", "2026-12-01", { titleZh: "读书小组", end: "2026-12-30", category: "arts", isFree: true, tags: ["free"], venue: "SFU Harbour Centre" }),
  // tomorrow, and Christmas Eve
  one("vpl:tom", "Family Storytime", "2026-12-23T10:30", { titleZh: "家庭故事时间", category: "family", isFree: true, tags: ["free", "kids"], sourceName: "Vancouver Public Library" }),
  one("tm:choir", "Candlelight Choir", "2026-12-23T19:00", { titleZh: "烛光合唱", category: "concerts", priceMin: 15, venue: "Christ Church Cathedral", imageUrl: pic("choir"), lat: 49.2845, lon: -123.1203 }),
  one("sp:buffet", "Christmas Eve Buffet", "2026-12-24T16:45", { titleZh: "平安夜自助餐", category: "food", priceMin: 35, imageUrl: pic("buffet"), ...SHIPYARDS, venue: "Pinnacle Hotel" }),
  // the weekend
  one("tm:nut2", "The Nutcracker", "2026-12-26T14:00", { titleZh: "胡桃夹子", category: "shows", priceMin: 37, imageUrl: pic("nut"), ...ORPHEUM }),
  one("rpl:kids", "Kids Carnival", "2026-12-26T17:30", { titleZh: "儿童嘉年华", category: "family", isFree: true, tags: ["free", "kids"], sourceName: "Richmond Public Library", ...BRIGHOUSE }),
  one("sp:crawl", "Boxing Day Crawl", "2026-12-26T12:00", { titleZh: "节礼日啤酒巡游", category: "food", priceMin: 3, imageUrl: pic("crawl"), ...SHIPYARDS }),
  one("tm:hockey", "Giants vs. Blazers", "2026-12-27T16:00", { titleZh: "巨人队对开拓者队", category: "outdoors", priceMin: 29.95, venue: "Langley Events Centre", area: "langley", imageUrl: pic("hockey"), lat: 49.1407, lon: -122.6649 }),
  // the last day of the year: a clinic in the morning, a ball at night
  one("workbc:cv", "Resume Clinic", "2026-12-31T10:00", { titleZh: "简历门诊", category: "career", isFree: true, tags: ["free"], area: "surrey", venue: "Semiahmoo Library", imageUrl: pic("cv") }),
  one("sp:ball", "Masquerade Ball", "2026-12-31T20:00", { titleZh: "跨年化妆舞会", end: till("2027-01-01T02:00"), category: "festivals", priceMin: 20, venue: "Greta Bar", imageUrl: pic("ball"), lat: 49.2826, lon: -123.1068 }),
];

export const pub: Published = { runId: TODAY, generatedAt: `${TODAY}T13:21:00Z`, from: TODAY, to: "2027-01-04", count: events.length, events };
/** The weather kept for it: cloudy today, rain tomorrow, snow on Christmas Eve; and none for the last days, which the forecast doesn't reach. */
export const weather = {
  fetchedAt: `${TODAY}T15:05:00Z`,
  days: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [new Date(Date.parse(`${TODAY}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10), { kind: (["cloudy", "rain", "snow", "clear", "cloudy", "partly"] as const)[i % 6], hi: 4 + (i % 3), lo: i % 3 }])),
};
