// 一眼看全部日子 (2026-12-03): above the grid of "everyone", once more than two weeks are asked about,
// the days as a small calendar, each as bright as the most people free in one of its slots (the
// grid's own colors), the best time's day starred and today marked. A tap goes to that day's row.
// Weeks with no day asked about are left out; the days around those asked about stay faint.
import { addDays, dateLabel, dayLabel, weekday } from "../../engine";
import type { Day, Lang } from "../../engine";
import { t } from "../i18n";
import { IconStar } from "./common";

/** One day asked about: the most people free in one of its slots, and how bright that is (0 to 4). */
export type GlanceDay = { day: Day; yes: number; heat: number };

/** More days than this, and "everyone" opens with the calendar. */
export const GLANCE_FROM = 15;

const WEEK_ZH = ["一", "二", "三", "四", "五", "六", "日"];
const WEEK_EN = ["M", "T", "W", "T", "F", "S", "S"];

export function Glance({ days, best, today, lang, onGo }: { days: GlanceDay[]; best: Day | null; today: Day; lang: Lang; onGo: (day: Day) => void }) {
  const of = new Map(days.map((d) => [d.day, d]));
  const first = days[0].day;
  const last = days[days.length - 1].day;
  const weeks: Day[][] = [];
  for (let monday = addDays(first, -((weekday(first) + 6) % 7)); monday <= last; monday = addDays(monday, 7)) {
    const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    if (week.some((day) => of.has(day))) weeks.push(week);
  }
  // the month over the first day shown and over each 1st; "today" over today
  const mark = (day: Day, i: number) => {
    if (day === today) return t("todayShort");
    if (i > 0 && !day.endsWith("-01")) return null;
    return lang === "zh" ? `${Number(day.slice(5, 7))}月` : dateLabel(day, "en").slice(0, 3);
  };
  return (
    <section class="glance" aria-label={t("glanceLabel")}>
      <p class="glance-hint">{t("glanceHint")}</p>
      <div class="glance-cal">
        {(lang === "zh" ? WEEK_ZH : WEEK_EN).map((name, i) => (
          <span class="glance-head" key={`h${i}`} aria-hidden="true">
            {name}
          </span>
        ))}
        {weeks.flat().map((day, i) => {
          const asked = of.get(day);
          const above = mark(day, i);
          const date = Number(day.slice(8, 10));
          if (!asked)
            return (
              <span class="glance-gap" key={day} aria-hidden="true">
                {above && <small>{above}</small>}
                <b>{date}</b>
              </span>
            );
          const said = t(asked.yes > 0 ? "glanceDay" : "glanceNobody", { day: dayLabel(day, lang), n: asked.yes });
          return (
            <button
              type="button"
              class="glance-day"
              key={day}
              data-heat={asked.heat}
              data-today={day === today ? "" : undefined}
              data-best={day === best ? "" : undefined}
              aria-label={day === best ? `${said}${t("glanceBest")}` : said}
              onClick={() => onGo(day)}
            >
              {above && <small>{above}</small>}
              <b>{date}</b>
              {day === best && <IconStar size={10} />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
