/**
 * Finding a city by what people call it: its own name, its country's (日本 is Tokyo here), its province's
 * (四川 is Chengdu), and as Hong Kong and Taiwan say and write them. 约时间 looks for the cities of a call
 * by the same names and is built on its own (tools/when/src/engine/places.ts): what changes here changes
 * there, and its tests say so.
 */
import { CITIES, type City } from "../tz";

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
/** All of those names, once each. */
export const NAMES = [...new Set(CITIES.flatMap(namesOf))];
/** The cities that go by those words, the ones whose own name begins with them first. */
export function findCities(words: string): City[] {
  const want = plain(words);
  if (!want) return [];
  const own = ({ zh, en }: City) => zh.startsWith(want) || plain(en).startsWith(want);
  return CITIES.filter((city) => namesOf(city).some((name) => goesBy(name, want))).sort((a, b) => Number(own(b)) - Number(own(a)));
}
