/** The cities on this phone: which, in what order, and the names their owner gave them (中国 → 爸妈家). */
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
