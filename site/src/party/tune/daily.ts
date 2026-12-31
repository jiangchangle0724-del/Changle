import { seeded } from "../../shared/songs";

/**
 * 今日唱片: five songs a day, the same for everyone, worked out from the date alone (nothing kept on a
 * server). Every song on the record has its turn before any comes round again. A phone keeps its own
 * score for the day, and how many days running it has played.
 */
export const DAILY_SONGS = 5;
/** what the day's songs are drawn from, by the page's language */
export const dailyPool = (zh: boolean) => (zh ? "#hits" : "#hits-en");

/** the date on this phone, "2026-12-21": its own midnight is when a new record comes out */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayNumber = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000) - Math.floor(Date.UTC(2026, 11, 1) / 86_400_000);
};

/** the day's songs, from a record's ids in their order */
export function dailyIds(ids: number[], key: string): number[] {
  const per = Math.floor(ids.length / DAILY_SONGS);
  if (!per) return ids.slice(0, DAILY_SONGS);
  const day = Math.max(0, dayNumber(key));
  const dice = seeded(20261201, Math.floor(day / per));
  const deck = [...ids];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(dice() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const at = (day % per) * DAILY_SONGS;
  return deck.slice(at, at + DAILY_SONGS);
}
/** the four titles' shuffle: the day's own */
export const dailySeed = (key: string) => 7 + dayNumber(key) * 104_729;

export type DailyDone = { day: string; zh: boolean; pts: number[]; /** days running, this one counted */ run: number };
const KEY = "changle.tune.daily";
export function readDaily(): DailyDone | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "null") as DailyDone | null;
    return d && typeof d.day === "string" && Array.isArray(d.pts) ? d : null;
  } catch {
    return null;
  }
}
/** Today's score, once a day: the first go is the one that counts. */
export function keepDaily(day: string, zh: boolean, pts: number[]): DailyDone {
  const was = readDaily();
  if (was?.day === day && was.zh === zh) return was;
  const run = was && dayNumber(day) - dayNumber(was.day) === 1 ? was.run + 1 : was?.day === day ? was.run : 1;
  const now: DailyDone = { day, zh, pts, run };
  try {
    localStorage.setItem(KEY, JSON.stringify(now));
  } catch {
    /* private mode: it just isn't kept */
  }
  return now;
}
