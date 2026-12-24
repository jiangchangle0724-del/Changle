// When to eat: now, the next lunch or dinner, or another day and time in the four weeks ahead. Places are
// then checked against their hours at that time (Google's for that very day in the coming week, holidays
// and all; their usual ones after that, and the picker says so).
import { useState } from "preact/hooks";
import { DINNER, PLANNED_FROM, PLAN_DAYS, holidayOn, mealSlots, planUntil, vancouverDay, vancouverMs, type Day } from "../../engine";
import { t, tx, type Key } from "../i18n";
import { dayLabel, hoursNote, timeLabel, weekday } from "../when";
import { Btn } from "./common";

/** A day's night goes on until five: one in the morning is still that evening's 宵夜 (2026-12-22; 「凌晨一点」 used to be 23:30). */
const NIGHT_ENDS = 5 * 60;
/** The times on offer for another day: every half hour from 5:00 to 4:30 the next morning. */
const TIMES = Array.from({ length: 48 }, (_, i) => NIGHT_ENDS + i * 30);
/** The day whose evening a time belongs to. */
const eveningOf = (at: number): Day => vancouverDay(at - NIGHT_ENDS * 60_000);
const same = (a: Day, b: Day) => a.y === b.y && a.m === b.m && a.d === b.d;
/** "今天", "周六", "周五 · 圣诞节", "12月31日周四 · 跨年夜". */
function dayName(d: Day, k: number, now: number): string {
  const at = vancouverMs(d, 12 * 60);
  const holiday = holidayOn(d);
  const name = k > 1 && k < 7 ? weekday(at) : dayLabel(at, now, k > 6);
  return holiday ? `${name} · ${tx(holiday)}` : name;
}

/** `onPick`: one of the ready-made times was tapped (another day still needs its time). */
export function WhenPicker({ value, onChange, onPick }: { value: number | null; onChange: (at: number | null) => void; onPick?: () => void }) {
  const now = Date.now();
  const slots = mealSlots(now);
  const [other, setOther] = useState(value !== null && !slots.some((s) => s.at === value));
  const days = Array.from({ length: PLAN_DAYS }, (_, k) => vancouverDay(now, k));
  const [day, setDay] = useState(() => Math.max(0, value ? days.findIndex((d) => same(d, eveningOf(value))) : 0));
  // Times still ahead on that day; just after midnight, the rest of this night too.
  const times = (k: number) => [...(k ? [] : TIMES.filter((m) => m >= 1440).map((m) => m - 1440)), ...TIMES].map((m) => vancouverMs(days[k], m)).filter((at) => at - now >= 2 * PLANNED_FROM && at < planUntil(now));
  const pickDay = (k: number) => {
    setDay(k);
    const list = times(k);
    // Keep the same time of day when that day has it; else dinner, or the first time there still is.
    const keep = value ? list.find((at) => timeLabel(at) === timeLabel(value)) : undefined;
    onChange(keep ?? list.find((at) => at === vancouverMs(days[k], DINNER)) ?? list[0] ?? null);
  };
  return (
    <div class="when">
      <div class="times">
        <button class="time press" type="button" aria-pressed={value === null && !other} onClick={() => (setOther(false), onChange(null), onPick?.())}>
          {t("whenNow")}
        </button>
        {slots.map((s) => (
          <button class="time press" key={s.id} type="button" aria-pressed={!other && value === s.at} onClick={() => (setOther(false), onChange(s.at), onPick?.())}>
            {t(`when_${s.id}` as Key)} <small class="num">{timeLabel(s.at)}</small>
          </button>
        ))}
        <button class="time press" type="button" aria-pressed={other} onClick={() => (setOther(true), pickDay(day))}>
          {t("whenOther")}
        </button>
      </div>
      {other && (
        <div class="whenother">
          <label class="field">
            <span>{t("whenDay")}</span>
            <select value={day} onChange={(e) => pickDay(Number((e.target as HTMLSelectElement).value))}>
              {days.map((d, k) =>
                times(k).length ? (
                  <option key={k} value={k}>
                    {dayName(d, k, now)}
                  </option>
                ) : null,
              )}
            </select>
          </label>
          <label class="field">
            <span>{t("whenTime")}</span>
            <select value={value ?? ""} onChange={(e) => onChange(Number((e.target as HTMLSelectElement).value))}>
              {times(day).map((at) => (
                <option key={at} value={at}>
                  {same(vancouverDay(at), days[day]) ? timeLabel(at) : t("nextDay", { time: timeLabel(at, true) })}
                </option>
              ))}
            </select>
          </label>
          {hoursNote(value, now) && <p class="muted small hours-note">{hoursNote(value, now)}</p>}
          <Btn kind="primary" wide onClick={onPick}>{t("done")}</Btn>
        </div>
      )}
    </div>
  );
}
