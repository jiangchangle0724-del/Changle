// New Year goes round the world, and the board with it. As the real clocks of a city on the board come to
// midnight on December 31, that city has its New Year on every screen: ten seconds counted down, the room
// going dark, the city's landmark up on its island and fireworks over it (ui/Midnight.tsx, the 3D board's
// world3d/year.ts), and the sun comes up on the new year. Sydney has it early in a Vancouver morning; a
// party in Vancouver sees Rio and Buenos Aires at eight, New York at ten, Mexico City at eleven, its own,
// and Las Vegas an hour later. It changes nothing in the game.
//
// When each has it is worked out from UTC, not asked of the phone, whose tables may be old (British
// Columbia stopped changing its clocks in 2026). None of these places changes its clock near the day.
import { CITIES } from "../engine";
import { DAWN, SHOW } from "./world3d/year";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

/** How far each city's clock is ahead of UTC as its New Year comes (minutes). */
export const AHEAD: Record<string, number> = {
  sydney: 660,
  tokyo: 540,
  seoul: 540,
  beijing: 480,
  shanghai: 480,
  hongkong: 480,
  singapore: 480,
  bangkok: 420,
  mumbai: 330,
  dubai: 240,
  istanbul: 180,
  cairo: 120,
  capetown: 120,
  venice: 60,
  paris: 60,
  london: 0,
  rio: -180,
  buenosaires: -180,
  newyork: -300,
  mexicocity: -360,
  vancouver: -420,
  lasvegas: -480,
};

/** "Happy New Year" as it's said there. */
export const WISH: Record<string, string> = {
  sydney: "Happy New Year",
  tokyo: "あけましておめでとう",
  seoul: "새해 복 많이 받으세요",
  beijing: "新年快乐",
  shanghai: "新年快乐",
  hongkong: "新年快樂",
  singapore: "Happy New Year",
  bangkok: "สวัสดีปีใหม่",
  mumbai: "नया साल मुबारक",
  dubai: "كل عام وأنتم بخير",
  istanbul: "Mutlu yıllar",
  cairo: "كل سنة وأنتم طيبين",
  capetown: "Gelukkige Nuwejaar",
  venice: "Buon anno",
  paris: "Bonne année",
  london: "Happy New Year",
  rio: "Feliz Ano Novo",
  buenosaires: "Feliz Año Nuevo",
  newyork: "Happy New Year",
  mexicocity: "Feliz Año Nuevo",
  vancouver: "Happy New Year",
  lasvegas: "Happy New Year",
};

/** One midnight: when (UTC ms), the year it brings, and the cities of the board that have it then. */
export interface Midnight {
  at: number;
  year: number;
  cities: string[];
}

/** The midnights that bring in `year`, the first (Sydney's) first. */
export function midnights(year: number): Midnight[] {
  const by = new Map<number, string[]>();
  for (const { id } of CITIES) {
    const at = Date.UTC(year, 0, 1) - AHEAD[id] * MINUTE;
    by.set(at, [...(by.get(at) ?? []), id]);
  }
  return [...by].map(([at, cities]) => ({ at, year, cities })).sort((a, b) => a.at - b.at);
}

/** How long before a midnight it's counted down (ms). */
export const LEAD = 10 * SECOND;

/** The year the coming (or just gone) December 31 brings. */
const yearNear = (now: number) => new Date(now + 30 * 24 * HOUR).getUTCFullYear();

/** The midnight on the screens at `now`: from the countdown to the end of its show. */
export function midnightAt(now: number, home: (m: Midnight) => boolean): Midnight | null {
  return midnights(yearNear(now)).find((m) => now >= m.at - LEAD && now < m.at + (home(m) ? SHOW.home : SHOW.away) + DAWN) ?? null;
}

/** The next midnight to come, from half a day before the first; or null. */
export function midnightNext(now: number): Midnight | null {
  const all = midnights(yearNear(now));
  return now >= all[0].at - 12 * HOUR ? (all.find((m) => m.at > now) ?? null) : null;
}

/** Whether the people at this screen have that midnight themselves: `zone` and `behind` are what their
 * device says (its time zone's name, and how many minutes UTC is ahead of it then: getTimezoneOffset). */
export function atHome(m: Midnight, zone: string, behind: number): boolean {
  if (zone === "America/Vancouver") return m.cities.includes("vancouver");
  return m.cities.some((id) => AHEAD[id] === -behind);
}

/** A city's own New Year from `now`: how long until it (ms; 0 or less: it has been, that long ago), and the
 * year. Only within a day of it either way. */
export function yearIn(id: string, now: number): { ms: number; year: number } | null {
  const year = yearNear(now);
  const ahead = AHEAD[id];
  if (ahead === undefined) return null;
  const ms = Date.UTC(year, 0, 1) - ahead * MINUTE - now;
  return Math.abs(ms) < 24 * HOUR ? { ms, year } : null;
}

/** Hours and whole minutes left, the minute under way counted: "0 h 1 min" until the very end. */
export function leftOf(ms: number): { h: number; m: number } {
  const all = Math.max(1, Math.ceil(ms / MINUTE));
  return { h: Math.floor(all / 60), m: all % 60 };
}
