// A month at a time, to pick a day from (定制, T83): when a cake is needed is a date someone already knows,
// often weeks away, so it's a calendar and not a strip of days. A day that can't be had says why in a word:
// the shop is off, it's full, or it's too close to be made in time.
import "../i18n-custom";
import { useState } from "preact/hooks";
import type { CustomDay } from "../../engine/custom";
import { dayWords } from "../../engine/slots";
import { getLang, t, type Key } from "../i18n";
import { IconBack, IconNext } from "./common";

const inLang = (options: Intl.DateTimeFormatOptions, at: number): string => new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-CA", { ...options, timeZone: "UTC" }).format(new Date(at));
const noon = (day: string): number => Date.parse(`${day}T12:00:00Z`);
/** "2026-12" and so many months on */
function monthAfter(month: string, by: number): string {
  const [year, at] = month.split("-").map(Number);
  return new Date(Date.UTC(year, at - 1 + by, 1)).toISOString().slice(0, 7);
}
const WHY: Record<Exclude<CustomDay["state"], "open">, Key> = { full: "calFull", shut: "calShut", soon: "calSoon" };

/** `days`: every day from today to as far as can be asked for, one after another. */
export function Calendar({ days, day, onPick, label }: { days: readonly CustomDay[]; day: string | null; onPick: (day: string) => void; label: string }) {
  const [first, last] = [days[0].day.slice(0, 7), days[days.length - 1].day.slice(0, 7)];
  const [month, setMonth] = useState(() => (day && days.some((one) => one.day === day) ? day : (days.find((one) => one.state === "open") ?? days[0]).day).slice(0, 7));
  const states = new Map(days.map((one) => [one.day, one.state]));
  const start = Date.parse(`${month}-01T12:00:00Z`);
  const blank = new Date(start).getUTCDay();
  const long = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
  // (this month begins with this week: the ones gone by only push the rest down)
  const from = month === first ? Math.max(1, Number(days[0].day.slice(8)) - new Date(noon(days[0].day)).getUTCDay()) : 1;
  const lang = getLang();
  return (
    <div class="cal" role="group" aria-label={label}>
      <div class="cal-head">
        <button type="button" class="icon-btn" aria-label={t("calBefore")} disabled={month <= first} onClick={() => setMonth(monthAfter(month, -1))}>
          <IconBack />
        </button>
        <strong class="cal-month" aria-live="polite">
          {inLang({ year: "numeric", month: "long" }, start)}
        </strong>
        <button type="button" class="icon-btn" aria-label={t("calNext")} disabled={month >= last} onClick={() => setMonth(monthAfter(month, 1))}>
          <IconNext size={20} />
        </button>
      </div>
      <div class="cal-week" aria-hidden="true">
        {/* (2026-02-01 was a Sunday) */}
        {Array.from({ length: 7 }, (_, at) => (
          <span key={at}>{inLang({ weekday: "narrow" }, noon("2026-02-01") + at * 86_400_000)}</span>
        ))}
      </div>
      <div class="cal-days" key={month}>
        {Array.from({ length: long - from + 1 }, (_, at) => {
          const one = `${month}-${String(from + at).padStart(2, "0")}`;
          const state = states.get(one);
          const why = state && state !== "open" ? t(WHY[state]) : "";
          // (read out whole, "12月30日 周三"; seen, its number)
          const words = dayWords(one, lang);
          const cut = (lang === "zh" ? words.indexOf("月") : words.lastIndexOf(" ")) + 1;
          return (
            <button
              type="button"
              key={one}
              class="cal-day"
              style={at === 0 ? { gridColumnStart: from === 1 ? blank + 1 : 1 } : undefined}
              aria-pressed={one === day}
              data-state={state}
              disabled={state !== "open"}
              onClick={() => onPick(one)}
            >
              <span>
                <span class="hidden-words">{words.slice(0, cut)}</span>
                {from + at}
                <span class="hidden-words">
                  {words.slice(cut + String(from + at).length)} {state === "soon" && why}
                </span>
              </span>
              {/* (too close, or past: its paler number says it) */}
              {state === "full" || state === "shut" ? <small>{why}</small> : one === days[0].day && <small>{t("slotToday")}</small>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
