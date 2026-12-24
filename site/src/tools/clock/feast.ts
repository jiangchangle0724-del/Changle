/**
 * 跨年 and 除夕: the midnight a year begins at, place by place. A window has fireworks over it for the
 * first part of that hour (fireworks.ts), and in the two weeks before it a button takes the world
 * there: from the first place on the list to get to it, on to the last.
 */
import type { Lang } from "../../i18n";
import { offsetAt, zonedToUtc, type City } from "../tz";

const MINUTE = 60_000;
const DAY = 86_400_000;
/** how long the fireworks go on, in minutes */
export const PARTY = 45;
/** from how many days ahead it's offered */
const AHEAD = 14;

/**
 * Lunar New Year's day, from the Hong Kong Observatory's tables (read 2026-12-22). Not from the
 * browser: its own Chinese calendar is a day out in 2027 and 2030, when the new moon comes within
 * minutes of midnight in Beijing.
 */
export const LUNAR: Record<number, readonly [month: number, day: number]> = {
  2027: [2, 6],
  2028: [1, 26],
  2029: [2, 13],
  2030: [2, 3],
  2031: [1, 23],
  2032: [2, 11],
  2033: [1, 31],
  2034: [2, 19],
};
/** Where it's kept, by their zones: the places that have it as a holiday on that date (Seoul's own calendar can be a day later, and is in 2027), and Canada, where this page is read. */
const KEEPS = new Set(["Asia/Shanghai", "Asia/Hong_Kong", "Asia/Macau", "Asia/Taipei", "Asia/Singapore", "Asia/Kuala_Lumpur", "America/Vancouver", "America/Edmonton", "America/Winnipeg", "America/Toronto", "America/Halifax"]);

export type Kind = "year" | "lunar";
export type Feast = { kind: Kind; year: number };

/** What a place is celebrating at an instant, if anything. */
export function feastAt(city: City, ms: number): Feast | null {
  const d = new Date(ms + offsetAt(city.tz, ms) * MINUTE);
  if (d.getUTCHours() * 60 + d.getUTCMinutes() >= PARTY) return null;
  const [year, month, day] = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
  if (month === 1 && day === 1) return { kind: "year", year };
  const l = LUNAR[year];
  return l && l[0] === month && l[1] === day && KEEPS.has(city.tz) ? { kind: "lunar", year } : null;
}

export type Relay = Feast & {
  /** days from the reader's today to its eve: 0 on the eve itself, less once it has begun for them */
  days: number;
  /** the midnights still to come (or just gone), the first of them first, with the places each belongs to */
  stops: { at: number; ids: string[] }[];
};

/** The next one, if it's near; `here` is the reader's own zone. */
export function relayOf(cities: City[], now: number, here: string): Relay | null {
  const today = new Date(now + offsetAt(here, now) * MINUTE);
  const y = today.getUTCFullYear();
  const l = LUNAR[y];
  const coming: [Kind, number, number, number][] = [["year", y, 1, 1], ...(l ? [["lunar", y, ...l] as [Kind, number, number, number]] : []), ["year", y + 1, 1, 1]];
  for (const [kind, year, month, day] of coming) {
    const stops = new Map<number, string[]>();
    for (const c of cities) {
      if (kind === "lunar" && !KEEPS.has(c.tz)) continue;
      const at = zonedToUtc(c.tz, year, month, day, 0, 0);
      if (at + PARTY * MINUTE > now) stops.set(at, [...(stops.get(at) ?? []), c.id]);
    }
    if (!stops.size) continue;
    const days = Math.round((Date.UTC(year, month - 1, day) - Date.UTC(y, today.getUTCMonth(), today.getUTCDate())) / DAY) - 1;
    return days > AHEAD ? null : { kind, year, days, stops: [...stops].sort((a, b) => a[0] - b[0]).map(([at, ids]) => ({ at, ids })) };
  }
  return null;
}

/* ---------------- its words ---------------- */

const ANIMAL = "鼠牛虎兔龙蛇马羊猴鸡狗猪";

/** 中国、香港等 4 地; China, Hong Kong + 2 more: all of them while there are no more than `most` */
export const some = (names: string[], lang: Lang, most = 2) =>
  names.length <= most ? names.join(lang === "zh" ? "、" : names.length > 2 ? ", " : " and ") : lang === "zh" ? `${names.slice(0, 2).join("、")}等 ${names.length} 地` : `${names.slice(0, 2).join(", ")} + ${names.length - 2} more`;

/** on its button: 跨年还有 9 天 */
export function untilText({ kind, days }: Pick<Relay, "kind" | "days">, lang: Lang) {
  const lunar = kind === "lunar";
  if (lang === "zh") return days > 0 ? `${lunar ? "除夕" : "跨年"}还有 ${days} 天` : days === 0 ? `今天${lunar ? "除夕" : "跨年"}` : `正在${lunar ? "过年" : "跨年"}`;
  if (days < 0) return "Happy New Year";
  return days ? `${lunar ? "Lunar New Year" : "New Year"} in ${days + 1} days` : lunar ? "Lunar New Year's Eve" : "New Year's Eve";
}

/** at one of its stops: 悉尼最先跨年, 中国跨年了, 轮到你了，温哥华. `mine`: the reader's own place, by name, when this is its midnight */
export function stopText({ kind, year, stops }: Relay, i: number, names: string[], mine: string | undefined, lang: Lang) {
  const who = some(names, lang);
  const many = stops.length > 1;
  const last = many && i === stops.length - 1;
  if (lang === "zh") {
    if (last && mine) return `轮到你了，${mine}`;
    if (kind === "lunar") return `${who}过年了`;
    return many && !i ? `${who}最先跨年` : last ? `${who}最后跨年` : `${who}跨年了`;
  }
  if (last && mine) return `Your turn, ${mine}`;
  if (kind === "lunar") return `New Year in ${who}`;
  return many && !i ? `${who}, first into ${year}` : last ? `${who}, last into ${year}` : `It's ${year} in ${who}`;
}

/** in the window: 新年快乐, 羊年大吉 */
export const wishText = ({ kind, year }: Feast, lang: Lang) => (lang === "zh" ? (kind === "lunar" ? `${ANIMAL[(year - 4) % 12]}年大吉` : "新年快乐") : "Happy New Year");

/** over the picture people send: 中国跨年的那一刻 */
export function momentText({ kind, year }: Feast, names: string[], lang: Lang) {
  const who = some(names, lang);
  if (lang === "zh") return `${who}${kind === "lunar" ? "过年" : "跨年"}的那一刻`;
  return kind === "lunar" ? `Lunar New Year arrives in ${who}` : `The moment it's ${year} in ${who}`;
}
