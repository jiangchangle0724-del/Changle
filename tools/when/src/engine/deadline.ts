// When to answer by: a moment, shown and picked in Vancouver time like everything else here. It
// marks who is still to answer, and is when the time sets itself where the host asked for that
// (src/room/event.ts); answers are taken after it as before.
import { clock, dateLabel, dayLabel, weekdayLabel } from "./slots";
import { addDays, daysBetween, instant, VANCOUVER_OFFSET_MS, vancouverDay } from "./time";
import type { Day, Lang } from "./types";

const DAY_MS = 86_400_000;
/** How far into its Vancouver day a moment is, in minutes. */
export const vancouverMinutes = (ms: number): number => Math.floor(((((ms + VANCOUVER_OFFSET_MS) % DAY_MS) + DAY_MS) % DAY_MS) / 60_000);

/** "11月19日 周四 20:00", "Thu, Nov 19, 8 pm": the words the page and the group messages use. */
export function deadlineLabel(ms: number, lang: Lang): string {
  const day = dayLabel(vancouverDay(ms), lang);
  const at = clock(vancouverMinutes(ms), lang);
  return lang === "zh" ? `${day} ${at}` : `${day}, ${at}`;
}

/** The same, as short as a person would say it: "今天 22:00", "周四 20:00", "tomorrow, 8 pm". */
export function deadlineSoon(ms: number, now: number, lang: Lang): string {
  const day = vancouverDay(ms);
  const at = clock(vancouverMinutes(ms), lang);
  const zh = lang === "zh";
  const ahead = daysBetween(vancouverDay(now), day);
  const when = ahead === 0 ? (zh ? "今天" : "today") : ahead === 1 ? (zh ? "明天" : "tomorrow") : ahead > 1 && ahead < 7 ? weekdayLabel(day, lang) : dateLabel(day, lang);
  return zh ? `${when} ${at}` : `${when}, ${at}`;
}

/** The days a deadline can fall on: today to the last day asked about. */
export function deadlineDays(today: Day, days: readonly Day[]): Day[] {
  const last = days[days.length - 1] ?? today;
  const n = Math.max(0, daysBetween(today, last));
  return Array.from({ length: n + 1 }, (_, i) => addDays(today, i));
}

/** A day and a time of it, in Vancouver, as a moment. */
export const deadlineAt = (day: Day, minutes: number): number => instant(day, 0, minutes);

/** One of the moments offered for a deadline: `in` is how many days from today, and `minutes` its time. */
export interface DeadlinePick {
  at: number;
  in: 0 | 1 | 2;
  day: Day;
  minutes: number;
}
/** What most people mean by a deadline: tonight at ten, tomorrow evening or the one after, as far as the days asked about go. */
export function deadlinePicks(now: number, days: readonly Day[]): DeadlinePick[] {
  const today = vancouverDay(now);
  const last = days[days.length - 1] ?? today;
  return ([0, 1, 2] as const)
    .map((ahead) => {
      const day = addDays(today, ahead);
      const minutes = (ahead === 0 ? 22 : 20) * 60;
      return { at: deadlineAt(day, minutes), in: ahead, day, minutes };
    })
    .filter((pick) => pick.day <= last && pick.at - now >= 3_600_000);
}
