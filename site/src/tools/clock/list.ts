/** The cities on this phone: which, in what order, and the names their owner gave them (中国 → 爸妈家). */
import type { Lang } from "../../i18n";
import { CITIES, CITY_BY_ID, DEFAULT_CITIES } from "../tz";

const IDS = "changle.clock.cities";
const NAMES = "changle.clock.names";
/** the longest of them: "Mum and Dad's", 爷爷奶奶家 and then some */
export const NAME_LONG = 16;

export const LOCAL_TZ = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Vancouver";
  } catch {
    return "America/Vancouver";
  }
})();

/** The city to call "here": the reader's own zone, the first of our cities in it. */
export const cityIn = (tz: string) => CITIES.find((c) => c.tz === tz)?.id;

/** What the cities to add are listed under, nearest to Vancouver first. */
const AREAS: [zh: string, en: string, has: (tz: string) => boolean][] = [
  ["北美", "North America", (tz) => (tz.startsWith("America/") && tz !== "America/Sao_Paulo") || tz === "Pacific/Honolulu"],
  ["中国内地", "Mainland China", (tz) => tz === "Asia/Shanghai"],
  ["港澳台", "Hong Kong, Macau and Taiwan", (tz) => ["Asia/Hong_Kong", "Asia/Macau", "Asia/Taipei"].includes(tz)],
  ["亚洲其他地方", "Elsewhere in Asia", (tz) => tz.startsWith("Asia/")],
  ["欧洲", "Europe", (tz) => tz.startsWith("Europe/")],
  ["其他地方", "Everywhere else", () => true],
];
/** The cities not on the list yet, area by area. */
export function toAdd(ids: string[], lang: Lang) {
  const area = (tz: string) => AREAS.findIndex(([, , has]) => has(tz));
  return CITIES.filter((c) => !ids.includes(c.id))
    .map((c) => ({ c, a: area(c.tz) }))
    .sort((x, y) => x.a - y.a)
    .map(({ c, a }) => ({ id: c.id, name: c[lang], other: c[lang === "zh" ? "en" : "zh"], find: `${c.zh} ${c.en}`, group: AREAS[a][lang === "zh" ? 0 : 1] }));
}

/** What a new phone starts with: its own city on top, then the usual ones. */
export function firstCities(tz: string) {
  const own = cityIn(tz);
  return own ? [own, ...DEFAULT_CITIES.filter((id) => id !== own)].slice(0, DEFAULT_CITIES.length) : DEFAULT_CITIES;
}

const known = (id: unknown): id is string => typeof id === "string" && Object.prototype.hasOwnProperty.call(CITY_BY_ID, id);

export function readCities(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(IDS) ?? "null");
    const list = Array.isArray(raw) ? [...new Set(raw.filter(known))] : [];
    if (list.length) return list;
  } catch {
    /* fine */
  }
  return firstCities(LOCAL_TZ);
}
export function readNames(): Record<string, string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(NAMES) ?? "null");
    if (raw && typeof raw === "object") return Object.fromEntries(Object.entries(raw).filter(([id, v]) => known(id) && typeof v === "string" && v.trim()).map(([id, v]) => [id, String(v).slice(0, NAME_LONG)]));
  } catch {
    /* fine */
  }
  return {};
}
const keep = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* a private window keeps nothing; the clock still works */
  }
};
export const keepCities = (ids: string[]) => keep(IDS, ids);
export const keepNames = (names: Record<string, string>) => keep(NAMES, names);
