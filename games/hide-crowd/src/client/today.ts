// 今日一关 on this phone (room/daily.ts has the levels, room/challenge.ts what's sent to a friend): what each day
// came to (hc.today), and how many days running. Nothing breaks without storage: the next visit starts from none.
import { challengeCode, type Challenge } from "../room/challenge";
import { FIRST_DAY } from "../room/daily";
import { BASE } from "./base";

const KEPT = "hc.today";
/** days are forgotten after this many */
const KEEP_DAYS = 90;

/** A day so far: how quick the quickest go was (ms; 0: not through yet), the stars earned (a bit each), how many goes, and whether it was first got through on a later day. */
export interface DayRecord {
  ms: number;
  stars: number;
  goes: number;
  late?: boolean;
}
export type Days = Readonly<Record<number, DayRecord>>;
const NONE: DayRecord = { ms: 0, stars: 0, goes: 0 };
export const recordOf = (days: Days, day: number): DayRecord => days[day] ?? NONE;

const whole = (value: unknown, most: number): number => (Number.isInteger(value) && (value as number) >= 0 ? Math.min(value as number, most) : 0);

export function loadDays(): Days {
  let kept: unknown = null;
  try {
    kept = JSON.parse(localStorage.getItem(KEPT) ?? "null");
  } catch {
    // private mode, or something else wrote there: no days yet
  }
  const days: Record<number, DayRecord> = {};
  if (kept && typeof kept === "object")
    for (const [day, record] of Object.entries(kept)) {
      if (!/^\d{5}$/.test(day) || !Array.isArray(record)) continue;
      const [ms, stars, goes, late] = record as unknown[];
      const known = whole(stars, 7);
      // (through is the first star, and takes some time)
      const through = !!(known & 1) && whole(ms, 3_600_000) > 0;
      days[Number(day)] = { ms: through ? whole(ms, 3_600_000) : 0, stars: through ? known : 0, goes: whole(goes, 9_999), ...(through && late === 1 ? { late: true } : {}) };
    }
  return days;
}

/** A go at a day's level begins (it counts from here, given up or not: the next one meets another crowd). */
export const beginGo = (days: Days, day: number): Days => keep(days, day, { ...recordOf(days, day), goes: recordOf(days, day).goes + 1 });

/** One go at a day's level is over, on `today`. The quickest one through stays, and a star once earned. */
export function afterGo(days: Days, day: number, end: { passed: boolean; stars: readonly boolean[]; ms: number }, today: number): Days {
  const before = recordOf(days, day);
  if (!end.passed) return days;
  const bits = end.stars.reduce((sum, star, index) => sum | (star ? 1 << index : 0), 0);
  const ms = Math.max(1, Math.round(end.ms));
  const late = before.ms ? before.late : day !== today;
  return keep(days, day, { ms: before.ms ? Math.min(before.ms, ms) : ms, stars: before.stars | bits, goes: Math.max(1, before.goes), ...(late ? { late } : {}) });
}

function keep(days: Days, day: number, record: DayRecord): Days {
  const next: Record<number, DayRecord> = { ...days, [day]: record };
  for (const old of Object.keys(next)) if (Number(old) <= day - KEEP_DAYS) delete next[Number(old)];
  try {
    localStorage.setItem(KEPT, JSON.stringify(Object.fromEntries(Object.entries(next).map(([when, { ms, stars, goes, late }]) => [when, late ? [ms, stars, goes, 1] : [ms, stars, goes]]))));
  } catch {
    // private mode: forgotten next time
  }
  return next;
}

/** How many days running, up to today, each got through on its own day; today still to come doesn't break it. */
export function streakOf(days: Days, today: number): number {
  const kept = (day: number) => recordOf(days, day).ms > 0 && !recordOf(days, day).late;
  let day = kept(today) ? today : today - 1;
  let running = 0;
  while (kept(day)) {
    running++;
    day--;
  }
  return running;
}

/** The seven days its page shows: the last of them today, or, in the first week there was, from the first on. */
export const weekOf = (today: number): number[] => Array.from({ length: 7 }, (_, index) => Math.max(FIRST_DAY, today - 6) + index);

/** the page's own address, and one with a friend's time to beat */
export const TODAY = `${BASE}/today`;
export const challengeLink = (challenge: Challenge, from: "friend" | "poster" = "friend"): string => `${TODAY}?c=${challengeCode(challenge)}&from=${from}`;
