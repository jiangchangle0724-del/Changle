// Where to eat: the cities of Greater Vancouver and the neighbourhoods people name. Each is an area,
// not a point (Steve, 2026-12-21: 「我都说了在 richmond，结果出来的餐厅到处都是」): naming Richmond means
// eating in Richmond. A whole city is checked by the city in a place's address, a neighbourhood by a
// circle around it. They used to be thirteen starting points, and how far to look from them was
// whatever the phone had chosen last, "any distance" included.
import { RANGES, distanceMeters } from "./clock";
import type { Center, RangeId, RangeMode, Text } from "./types";

/** [south, west, north, east], in degrees. */
export type Box = [number, number, number, number];

/** The picker shows the areas in these groups, in this order. */
export type AreaGroup = "vancouver" | "richmond" | "burnaby" | "east" | "north" | "south";

export const AREA_GROUPS: Record<AreaGroup, Text> = {
  vancouver: { zh: "温哥华", en: "Vancouver" },
  richmond: { zh: "列治文", en: "Richmond" },
  burnaby: { zh: "本拿比", en: "Burnaby" },
  east: { zh: "三联市 · 新西敏", en: "Tri-Cities · New West" },
  north: { zh: "北岸", en: "North Shore" },
  south: { zh: "素里 · 兰里", en: "Surrey · Langley" },
};

/** One area. Its English name is its id: a phone sends it, and keeps it for next time. */
export interface Area extends Text, Center {
  group: AreaGroup;
  /** In a word, for a capsule. */
  short: Text;
  /** It reaches this far from its middle (meters). */
  radius: number;
  /** A whole city: how it's written at the end of an address, in lower case. */
  cities?: string[];
  /** A whole city's edges: a search by words is held to them, and so is a place without an address. */
  box?: Box;
  /** Other names people type for it. */
  words?: string[];
}

export const NEIGHBOURHOODS: Area[] = [
  // ---- Vancouver ----
  { en: "Downtown", zh: "市中心 Downtown", short: { zh: "市中心", en: "Downtown" }, group: "vancouver", lat: 49.2827, lng: -123.1207, radius: 1900, words: ["yaletown", "耶鲁镇", "robson", "west end", "coal harbour", "denman", "davie", "canada place", "waterfront station", "near waterfront", "near the waterfront", "高豪港", "煤港", "granville street", "granville街", "false creek north", "bc place", "rogers arena", "stanley park", "史丹利公园"] },
  { en: "Chinatown / Gastown", zh: "唐人街 / 煤气镇", short: { zh: "唐人街", en: "Chinatown" }, group: "vancouver", lat: 49.2805, lng: -123.1025, radius: 1000, words: ["中国城", "strathcona", "science world", "科学馆"] },
  { en: "Kitsilano", zh: "Kitsilano", short: { zh: "Kitsilano", en: "Kitsilano" }, group: "vancouver", lat: 49.2684, lng: -123.1683, radius: 1900, words: ["kits", "west broadway", "point grey", "west 4th"] },
  // Between Granville and Cambie, from the water up: no area had it, and "VGH附近" is a thing people say (2026-12-22).
  { en: "Broadway / Olympic Village", zh: "Broadway / 奥运村", short: { zh: "Broadway", en: "Broadway" }, group: "vancouver", lat: 49.2645, lng: -123.1215, radius: 1500, words: ["奥运村", "olympic village", "broadway", "vgh", "south granville", "granville island", "固兰湖岛", "格兰维尔岛", "false creek", "fairview"] },
  { en: "Main St", zh: "Main St", short: { zh: "Main St", en: "Main St" }, group: "vancouver", lat: 49.2496, lng: -123.1009, radius: 1800, words: ["main street", "缅街", "main街", "mount pleasant", "fraser", "fraser st", "fraser street", "fraser街", "cambie village"] },
  { en: "Commercial Dr", zh: "Commercial Dr", short: { zh: "Commercial Dr", en: "Commercial Dr" }, group: "vancouver", lat: 49.2697, lng: -123.0697, radius: 1300, words: ["commercial drive", "the drive", "commercial街"] },
  { en: "Hastings-Sunrise", zh: "Hastings-Sunrise", short: { zh: "Hastings", en: "Hastings" }, group: "vancouver", lat: 49.281, lng: -123.044, radius: 1500, words: ["hastings", "hastings sunrise", "pne", "renfrew"] },
  { en: "Kingsway / Victoria Dr", zh: "东温 Kingsway / Victoria", short: { zh: "东温", en: "East Van" }, group: "vancouver", lat: 49.244, lng: -123.06, radius: 2400, words: ["东温", "東溫", "温东", "温哥华东区", "东区", "east van", "east vancouver", "joyce", "victoria drive", "victoria dr"] },
  { en: "Kerrisdale / Oakridge", zh: "Kerrisdale / Oakridge", short: { zh: "Kerrisdale", en: "Kerrisdale" }, group: "vancouver", lat: 49.2297, lng: -123.1267, radius: 2600, words: ["橡树岭", "marpole", "温西", "温哥华西区", "西区", "west side", "cambie"] },
  { en: "UBC", zh: "UBC", short: { zh: "UBC", en: "UBC" }, group: "vancouver", lat: 49.2606, lng: -123.246, radius: 2500, words: ["卑诗大学"] },
  { en: "Vancouver", zh: "整个温哥华", short: { zh: "温哥华", en: "Vancouver" }, group: "vancouver", lat: 49.2575, lng: -123.112, radius: 8000, cities: ["vancouver"], box: [49.2, -123.225, 49.316, -123.0225], words: ["温哥华", "溫哥華", "温市", "city of vancouver", "dunbar", "killarney", "champlain", "river district", "queen elizabeth park"] },
  // ---- Richmond ----
  { en: "Richmond", zh: "列治文 Richmond", short: { zh: "列治文", en: "Richmond" }, group: "richmond", lat: 49.1706, lng: -123.1368, radius: 6500, cities: ["richmond"], box: [49.1, -123.23, 49.2035, -122.955], words: ["列治文", "里士满", "richmond centre", "richmond center", "aberdeen", "时代坊", "lansdowne", "no. 3 road", "no 3 road", "三号路", "brighouse", "parker place", "百家店", "yaohan", "八佰伴", "union square", "river rock", "ironwood", "yvr", "机场", "飞机场", "airport"] },
  { en: "Steveston", zh: "Steveston 渔人码头", short: { zh: "Steveston", en: "Steveston" }, group: "richmond", lat: 49.1255, lng: -123.1815, radius: 1500, words: ["渔人码头", "史蒂夫斯顿"] },
  // ---- Burnaby ----
  // Metropolis at Metrotown, the mall. The point used to sit 550 m west of it, which put The Meat Up
  // BBQ (5137 Kingsway, 750 m from the mall) past walking 15 minutes (Steve, 2026-11-26).
  { en: "Burnaby Metrotown", zh: "本拿比 Metrotown", short: { zh: "Metrotown", en: "Metrotown" }, group: "burnaby", lat: 49.2273, lng: -123.0, radius: 1900, words: ["铁道镇", "丽晶", "crystal mall", "central park", "royal oak", "station square"] },
  { en: "Burnaby Brentwood", zh: "本拿比 Brentwood", short: { zh: "Brentwood", en: "Brentwood" }, group: "burnaby", lat: 49.2665, lng: -123.0016, radius: 2000, words: ["holdom", "the heights", "burnaby heights", "bcit"] },
  { en: "Lougheed / North Rd", zh: "Lougheed / North Rd 韩国街", short: { zh: "韩国街", en: "Lougheed" }, group: "burnaby", lat: 49.2492, lng: -122.8945, radius: 1900, words: ["韩国街", "韩国城", "koreatown", "k-town", "north road", "burquitlam"] },
  { en: "Burnaby", zh: "整个本拿比", short: { zh: "本拿比", en: "Burnaby" }, group: "burnaby", lat: 49.2445, lng: -122.973, radius: 7500, cities: ["burnaby"], box: [49.18, -123.0235, 49.296, -122.892], words: ["本拿比", "本那比", "伯纳比", "sfu", "simon fraser", "edmonds", "highgate", "deer lake", "big bend"] },
  // ---- the Tri-Cities and New Westminster ----
  { en: "Coquitlam", zh: "高贵林 Coquitlam", short: { zh: "高贵林", en: "Coquitlam" }, group: "east", lat: 49.2705, lng: -122.813, radius: 7500, cities: ["coquitlam"], box: [49.22, -122.894, 49.35, -122.68], words: ["高贵林", "三联市", "tri-cities", "tri cities", "tricities", "coquitlam centre", "coquitlam center", "burke mountain", "maillardville"] },
  { en: "Port Moody", zh: "满地宝 Port Moody", short: { zh: "满地宝", en: "Port Moody" }, group: "east", lat: 49.2815, lng: -122.845, radius: 4500, cities: ["port moody"], box: [49.255, -122.91, 49.34, -122.8], words: ["满地宝", "滿地寶"] },
  { en: "Port Coquitlam", zh: "高贵林港 Port Coquitlam", short: { zh: "高贵林港", en: "PoCo" }, group: "east", lat: 49.259, lng: -122.773, radius: 5000, cities: ["port coquitlam"], box: [49.215, -122.83, 49.295, -122.7], words: ["高贵林港", "poco"] },
  { en: "New Westminster", zh: "新西敏 New West", short: { zh: "新西敏", en: "New West" }, group: "east", lat: 49.2085, lng: -122.911, radius: 4500, cities: ["new westminster"], box: [49.17, -122.96, 49.24, -122.875], words: ["新西敏", "新威斯敏斯特", "new west", "new west quay", "westminster quay", "river market"] },
  { en: "Maple Ridge", zh: "枫树岭 Maple Ridge", short: { zh: "枫树岭", en: "Maple Ridge" }, group: "east", lat: 49.2195, lng: -122.625, radius: 9000, cities: ["maple ridge", "pitt meadows"], box: [49.17, -122.76, 49.3, -122.4], words: ["枫树岭", "pitt meadows"] },
  // ---- the North Shore ----
  { en: "North Vancouver", zh: "北温 North Vancouver", short: { zh: "北温", en: "North Van" }, group: "north", lat: 49.3235, lng: -123.0723, radius: 9000, cities: ["north vancouver"], box: [49.295, -123.14, 49.4, -122.92], words: ["北温", "北溫", "north van", "lonsdale", "lynn valley", "deep cove", "capilano", "edgemont"] },
  { en: "West Vancouver", zh: "西温 West Vancouver", short: { zh: "西温", en: "West Van" }, group: "north", lat: 49.333, lng: -123.17, radius: 9000, cities: ["west vancouver"], box: [49.318, -123.3, 49.42, -123.12], words: ["西温", "西溫", "west van", "ambleside", "dundarave", "park royal"] },
  // ---- south of the Fraser ----
  { en: "Surrey Central", zh: "素里 Surrey Central", short: { zh: "Surrey Central", en: "Surrey Central" }, group: "south", lat: 49.1897, lng: -122.849, radius: 2600, words: ["king george", "素里中央", "素里市中心", "surrey centre", "surrey center"] },
  { en: "Surrey", zh: "整个素里", short: { zh: "素里", en: "Surrey" }, group: "south", lat: 49.135, lng: -122.82, radius: 13500, cities: ["surrey"], box: [49.0, -122.91, 49.22, -122.68], words: ["素里", "guildford", "newton", "fleetwood", "cloverdale", "morgan crossing", "panorama"] },
  { en: "Langley", zh: "兰里 Langley", short: { zh: "兰里", en: "Langley" }, group: "south", lat: 49.105, lng: -122.655, radius: 10000, cities: ["langley", "langley twp", "langley city", "langley township", "township of langley"], box: [49.0, -122.69, 49.22, -122.45], words: ["兰里", "蘭里", "兰利", "willowbrook", "walnut grove", "fort langley"] },
  { en: "White Rock", zh: "白石 White Rock", short: { zh: "白石", en: "White Rock" }, group: "south", lat: 49.0325, lng: -122.8, radius: 4500, words: ["白石", "白石镇", "south surrey"] },
  { en: "Delta", zh: "三角洲 Delta", short: { zh: "三角洲", en: "Delta" }, group: "south", lat: 49.09, lng: -123.0, radius: 13000, cities: ["delta", "ladner", "tsawwassen", "north delta"], box: [49.0, -123.15, 49.185, -122.885], words: ["三角洲", "ladner", "tsawwassen"] },
];

/** Names areas had before (2026-12-21): a phone may still remember one. */
const WAS: Record<string, string> = {
  "Richmond Centre / Aberdeen": "Richmond",
  "Coquitlam Centre": "Coquitlam",
  "North Van Lonsdale": "North Vancouver",
};

/** The area a phone or a table names, if it is one we know. */
export function areaOf(label: unknown): Area | undefined {
  if (typeof label !== "string") return undefined;
  const en = Object.prototype.hasOwnProperty.call(WAS, label) ? WAS[label] : label;
  return NEIGHBOURHOODS.find((n) => n.en === en);
}

/** How far a table looks, in numbers: its range's circle, or its area's when it eats in one. */
export interface Reach {
  meters: number;
  drive: boolean;
  mode: RangeMode;
  minutes?: number;
  /** It eats in this area: no place outside it, and how far from its middle doesn't matter. */
  area?: Area;
}

/** "In the area" needs an area: from a phone's own position it's a ten-minute drive. */
export const usualRange = (range: RangeId, center: { label?: string }): RangeId => (range === "area" && !areaOf(center.label) ? "drive10" : range);

export function reachOf(center: { label?: string }, range: RangeId): Reach {
  const area = areaOf(center.label);
  if (range === "area" && area) return { meters: area.radius, drive: true, mode: "area", area };
  const { meters, drive, mode, minutes } = RANGES[usualRange(range, center)];
  return { meters, drive, mode, minutes };
}

/** Every city an address here can end with. */
const CITIES = new Set([...NEIGHBOURHOODS.flatMap((n) => n.cities ?? []), "white rock", "bowen island", "anmore", "belcarra", "lions bay", "abbotsford", "mission"]);

/** The city at the end of Google's short address ("8171 Ackroyd Rd #160, Richmond"), in lower case. */
export function cityOf(address: string | undefined): string | undefined {
  const last = address?.split(/[,，]/).pop()?.trim().toLowerCase();
  return last && CITIES.has(last) ? last : undefined;
}

/** The street in it, without the city: in an area, that's what tells one place from another ("8171 Ackroyd Rd #160"). */
export function streetOf(address: string | undefined): string | undefined {
  const parts = address?.split(/[,，]/).map((x) => x.trim()).filter(Boolean) ?? [];
  return (cityOf(address) ? parts.slice(0, -1) : parts).join(", ") || undefined;
}

const inBox = (p: { lat: number; lng: number }, [s, w, n, e]: Box) => p.lat >= s && p.lat <= n && p.lng >= w && p.lng <= e;

/** Would eating around here mean eating in that area: it's in it, or it's the city around it? */
export function shares(center: Center, area: Area): boolean {
  const there = areaOf(center.label);
  // (Two cities never do; their edges here are boxes, and those overlap.)
  if (there?.cities && area.cities) return there === area;
  return inReach(center, { lat: area.lat, lng: area.lng, label: area.en }, "area") || (!!there && inReach(area, center, "area"));
}

/** Is it within what the table asked for: in the area, or inside the range's circle? */
export function inReach(p: { lat: number; lng: number; address?: string }, center: Center, range: RangeId): boolean {
  const { area, meters } = reachOf(center, range);
  if (area?.cities) {
    const city = cityOf(p.address);
    return city ? area.cities.includes(city) : !area.box || inBox(p, area.box);
  }
  return distanceMeters(area ?? center, p) <= meters;
}
