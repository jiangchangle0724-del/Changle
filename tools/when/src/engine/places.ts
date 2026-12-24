// Picking the places of a call (大家都在哪？): which cities there are and under which heading, finding
// one by its own name, its country's or its province's, which one this phone is in, and the hours of
// the day they share. The headings and the names to find them by are the world clock's
// (site/src/tools/clock/list.ts, find.ts), and tests hold them together, as with the cities themselves.
import { awakeHours, everMeet, readerZone, thereAt, type There } from "./call";
import { CITIES, CITY_BY_ID, type City } from "./cities";
import { instant } from "./time";
import type { Day, Lang } from "./types";
import { phoneZone, sameClock } from "./zone";

/** What the cities are listed under, nearest to Vancouver first. */
const AREAS: [zh: string, en: string, has: (tz: string) => boolean][] = [
  ["北美", "North America", (tz) => (tz.startsWith("America/") && tz !== "America/Sao_Paulo") || tz === "Pacific/Honolulu"],
  ["中国内地", "Mainland China", (tz) => tz === "Asia/Shanghai"],
  ["港澳台", "Hong Kong, Macau and Taiwan", (tz) => ["Asia/Hong_Kong", "Asia/Macau", "Asia/Taipei"].includes(tz)],
  ["亚洲其他地方", "Elsewhere in Asia", (tz) => tz.startsWith("Asia/")],
  ["欧洲", "Europe", (tz) => tz.startsWith("Europe/")],
  ["其他地方", "Everywhere else", () => true],
];
/** Every city, area by area. */
export function cityAreas(lang: Lang): { name: string; cities: City[] }[] {
  const area = (tz: string) => AREAS.findIndex(([, , has]) => has(tz));
  return AREAS.map(([zh, en], i) => ({ name: lang === "zh" ? zh : en, cities: CITIES.filter((city) => area(city.tz) === i) }));
}

/** What the place a zone is in is called: someone looks for 日本 and means Tokyo. */
const LANDS: Readonly<Record<string, string>> = {
  "America/Vancouver": "加拿大|Canada",
  "America/Toronto": "加拿大|Canada",
  "America/Edmonton": "加拿大|Canada",
  "America/Halifax": "加拿大|Canada",
  "America/Winnipeg": "加拿大|Canada",
  "America/New_York": "美国|USA|United States|America",
  "America/Chicago": "美国|USA|United States|America",
  "America/Los_Angeles": "美国|USA|United States|America",
  "Pacific/Honolulu": "夏威夷|Hawaii|美国|USA|United States|America",
  "America/Mexico_City": "墨西哥|Mexico",
  "America/Sao_Paulo": "巴西|Brazil",
  "Asia/Shanghai": "中国|China",
  "Asia/Taipei": "台湾|Taiwan",
  "Asia/Macau": "Macao",
  "Asia/Tokyo": "日本|Japan",
  "Asia/Seoul": "韩国|Korea",
  "Asia/Bangkok": "泰国|Thailand",
  "Asia/Kolkata": "印度|India",
  "Asia/Dubai": "阿联酋|Emirates|UAE",
  "Asia/Kuala_Lumpur": "马来西亚|Malaysia",
  "Europe/London": "英国|UK|Britain|England",
  "Europe/Paris": "法国|France",
  "Europe/Berlin": "德国|Germany",
  "Europe/Madrid": "西班牙|Spain",
  "Europe/Rome": "意大利|Italy",
  "Europe/Moscow": "俄罗斯|Russia",
  "Europe/Istanbul": "土耳其|Turkey",
  "Europe/Athens": "希腊|Greece",
  "Europe/Amsterdam": "荷兰|Netherlands|Holland",
  "Africa/Cairo": "埃及|Egypt",
  "Australia/Sydney": "澳大利亚|澳洲|Australia",
  "Australia/Melbourne": "澳大利亚|澳洲|Australia",
  "Pacific/Auckland": "新西兰|纽西兰|New Zealand",
};
/** What else a city is called: in Hong Kong, in Taiwan or for short; and in China its province, for someone whose own town isn't here. */
const ALSO: Readonly<Record<string, string>> = {
  newyork: "NYC",
  losangeles: "LA",
  sanfrancisco: "SF|三藩市|湾区|Bay Area",
  montreal: "满地可|蒙特娄",
  calgary: "卡加利|卡城|阿尔伯塔|Alberta",
  edmonton: "爱民顿|埃城|阿尔伯塔|Alberta",
  winnipeg: "温尼辟",
  sydney: "雪梨",
  dubai: "杜拜",
  istanbul: "伊斯坦堡",
  honolulu: "火奴鲁鲁",
  guangzhou: "广东",
  shenzhen: "广东",
  chengdu: "四川",
  wuhan: "湖北",
  hangzhou: "浙江",
  nanjing: "江苏",
  xian: "陕西",
  suzhou: "江苏",
  changsha: "湖南",
  zhengzhou: "河南",
  qingdao: "山东",
  dalian: "辽宁",
  shenyang: "辽宁",
  harbin: "黑龙江",
  fuzhou: "福建",
  xiamen: "福建",
  kunming: "云南",
  jinan: "山东",
  changchun: "吉林",
  nanning: "广西",
  hefei: "安徽",
  nanchang: "江西",
  taiyuan: "山西",
  shijiazhuang: "河北",
  guiyang: "贵州",
  haikou: "海南",
  lanzhou: "甘肃",
  hohhot: "内蒙古",
  urumqi: "新疆",
  yinchuan: "宁夏",
  xining: "青海",
  lhasa: "西藏",
};
/** The characters of those names as a keyboard from Hong Kong or Taiwan writes them, each before the one it is here. */
const OTHER_HAND = "東东紐纽約约倫伦蘭兰寧宁廣广慶庆蘇苏長长鄭郑島岛連连瀋沈陽阳爾尔濱滨門门濟济貴贵烏乌魯鲁齊齐銀银薩萨韓韩國国灣湾馬马來来亞亚羅罗溫温聖圣內内龍龙雲云陝陕肅肃莊庄遼辽臺台漢汉磯矶舊旧滿满婁娄愛爱頓顿奧奥開开圖图華华廈厦區区";
const HERE = new Map(Array.from({ length: OTHER_HAND.length / 2 }, (_, i) => [OTHER_HAND[i * 2], OTHER_HAND[i * 2 + 1]]));
/** Everything a city goes by. */
const namesOf = ({ id, tz, zh, en }: City): string[] => [zh, en, ALSO[id], LANDS[tz]].filter(Boolean).join("|").split("|");
/** As someone types it: no accents, no capitals, nothing between the letters (São Paulo is "sao paulo", Xi'an is "xian"; 溫哥華 is 温哥华). */
const plain = (words: string): string =>
  [...words.normalize("NFD").replace(/[\u0300-\u036f\s'’.·-]/g, "").toLowerCase()].map((x) => HERE.get(x) ?? x).join("");
/** Chinese is found by any part of it, English from the start of any word ("york", and not the "tai" in Britain). */
const goesBy = (name: string, want: string): boolean => (/[a-z]/i.test(name) ? name.split(" ").some((_, i, words) => plain(words.slice(i).join("")).startsWith(want)) : name.includes(want));
/** The cities that go by those words, the ones whose own name begins with them first. */
export function findCities(words: string): City[] {
  const want = plain(words);
  if (!want) return [];
  const own = ({ zh, en }: City) => zh.startsWith(want) || plain(en).startsWith(want);
  return CITIES.filter((city) => namesOf(city).some((name) => goesBy(name, want))).sort((a, b) => Number(own(b)) - Number(own(a)));
}

/**
 * The city whose clock this phone goes by: one of those picked if one of them does, or else the first
 * of its zone; a zone without one goes by a city whose clock reads the same on these days. Null when
 * the list has none (Nepal).
 */
export function homeCity(days: readonly Day[], picked: readonly string[] = [], own: string = phoneZone()): string | null {
  const tz = readerZone(picked, days, own);
  const here = [...picked, ...CITIES.map((city) => city.id)].find((id) => CITY_BY_ID[id].tz === tz);
  if (here) return here;
  const noon = days.map((day) => instant(day, 12));
  return CITIES.find((city) => sameClock(city.tz, own, noon))?.id ?? null;
}
/** What people in Vancouver ask for most often, as far as anybody can say beforehand. */
const USUAL = ["china", "hongkong", "taipei", "toronto", "calgary", "losangeles", "newyork", "london", "tokyo", "seoul", "singapore", "sydney"];
/** The first cities on offer, without the one this phone is in: those picked already, the ones on its world clock, then the usual ones. */
export function usualPlaces(home: string | null, picked: readonly string[], clock: readonly string[] = []): string[] {
  const ids = [...picked, ...clock, ...USUAL].filter((id) => id !== home && Object.hasOwn(CITY_BY_ID, id));
  return [...new Set(ids)].slice(0, Math.max(USUAL.length, picked.length));
}

const DAY = 1440;
/**
 * The hours a call between these places asks about, by the clock in one zone, in order; a stretch
 * that goes on past midnight counts on. `all`: everyone is awake in them. Otherwise there is no such
 * hour, and it's when the most of them are.
 */
export function awakeThere(places: readonly string[], days: readonly Day[], tz: string): { spans: Required<Omit<There, "day">>[]; all: boolean } {
  const spans: { from: number; to: number }[] = [];
  for (const [from, to] of Object.values(awakeHours(places, days))) {
    const at = thereAt(tz, days[0], from, to);
    const last = spans[spans.length - 1];
    // (the periods of a day follow one another: what goes on into the next one is one stretch)
    if (last && last.to % DAY === at.from) last.to += at.to! - at.from;
    else spans.push({ from: at.from, to: at.to! });
  }
  // the evening here goes on into the early hours
  if (spans.length > 1 && spans[spans.length - 1].to % DAY === spans[0].from) spans[0] = { from: spans[spans.length - 1].from, to: spans.pop()!.to + spans[0].to - spans[0].from };
  return { spans: spans.sort((a, b) => a.from - b.from), all: everMeet(places, days) };
}
