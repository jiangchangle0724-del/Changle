// When to answer by: a moment, shown and picked in Vancouver time like everything else here (in a
// call between places by the reader's own clock: `tz`). It marks who is still to answer, and is when
// the time sets itself where the host asked for that (src/room/event.ts); answers are taken after it
// as before.
import { clock, dateLabel, dayLabel, weekdayLabel } from "./slots";
import { addDays, daysBetween } from "./time";
import type { Day, Lang } from "./types";
import { momentAt, VANCOUVER, wallAt } from "./zone";

/** How far into its Vancouver day a moment is, in minutes. */
export const vancouverMinutes = (ms: number): number => wallAt(VANCOUVER, ms).minutes;

/** "11月19日 周四 20:00", "Thu, Nov 19, 8 pm": the words the page and the group messages use. */
export function deadlineLabel(ms: number, lang: Lang, tz: string = VANCOUVER): string {
  const { day, minutes } = wallAt(tz, ms);
  return lang === "zh" ? `${dayLabel(day, lang)} ${clock(minutes, lang)}` : `${dayLabel(day, lang)}, ${clock(minutes, lang)}`;
}

/** The same, as short as a person would say it: "今天 22:00", "周四 20:00", "tomorrow, 8 pm". */
export function deadlineSoon(ms: number, now: number, lang: Lang, tz: string = VANCOUVER): string {
  const { day, minutes } = wallAt(tz, ms);
  const at = clock(minutes, lang);
  const zh = lang === "zh";
  const ahead = daysBetween(wallAt(tz, now).day, day);
  const when = ahead === 0 ? (zh ? "今天" : "today") : ahead === 1 ? (zh ? "明天" : "tomorrow") : ahead > 1 && ahead < 7 ? weekdayLabel(day, lang) : dateLabel(day, lang);
  return zh ? `${when} ${at}` : `${when}, ${at}`;
}

/** The days a deadline can fall on: today to the last day asked about. */
export function deadlineDays(today: Day, days: readonly Day[]): Day[] {
  const last = days[days.length - 1] ?? today;
  const n = Math.max(0, daysBetween(today, last));
  return Array.from({ length: n + 1 }, (_, i) => addDays(today, i));
}

/** A day and a time of it as a moment. */
export const deadlineAt = (day: Day, minutes: number, tz: string = VANCOUVER): number => momentAt(tz, day, minutes);

/** One of the moments offered for a deadline: `in` is how many days from today, and `minutes` its time. */
export interface DeadlinePick {
  at: number;
  in: 0 | 1 | 2;
  day: Day;
  minutes: number;
}
/** What most people mean by a deadline: tonight at ten, tomorrow evening or the one after, as far as the days asked about go. */
export function deadlinePicks(now: number, days: readonly Day[], tz: string = VANCOUVER): DeadlinePick[] {
  const today = wallAt(tz, now).day;
  const last = days[days.length - 1] ?? today;
  return ([0, 1, 2] as const)
    .map((ahead) => {
      const day = addDays(today, ahead);
      const minutes = (ahead === 0 ? 22 : 20) * 60;
      return { at: deadlineAt(day, minutes, tz), in: ahead, day, minutes };
    })
    .filter((pick) => pick.day <= last && pick.at - now >= 3_600_000);
}
