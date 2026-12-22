// 在线预约 (T80): the days a shop can be booked on, and every time one could start, each showing how
// much of the kind is left. For whoever books (Book.tsx), and for the shop when someone calls and it
// puts them on its own board (Board.tsx).
import "../i18n-book";
import { useLayoutEffect, useRef } from "preact/hooks";
import { hoursOn, lengthsOf, momentOf, startTimes, type BookingKind, type BookingPlan, type Held, type StartTime } from "../../engine/booking";
import { clockOf } from "../../engine/slots";
import { slotDayWords, t, type Key } from "../i18n";
import { longText } from "./BookCard";
import { Stepper } from "./common";

const DAY_MINUTES = 24 * 60;

/** The parts of a day its times are read in. */
const PARTS: readonly { key: Key; from: number }[] = [
  { key: "bookMorning", from: 0 },
  { key: "bookAfternoon", from: 12 * 60 },
  { key: "bookEvening", from: 18 * 60 },
  { key: "bookNight", from: DAY_MINUTES },
];
function partsOf(times: readonly StartTime[], day: string): { key: Key; times: StartTime[] }[] {
  const start = momentOf(day, 0);
  return PARTS.map(({ key, from }, at) => ({
    key,
    times: times.filter((time) => {
      const minute = (time.at - start) / 60_000;
      return minute >= from && minute < (PARTS[at + 1]?.from ?? Infinity);
    }),
  })).filter((part) => part.times.length > 0);
}

/** The day a time is said with: 周六, or 周六夜里 for one after its midnight. */
export const dayWord = (day: string, date: string, today: string): string => {
  const { top } = slotDayWords(day, today);
  return day === date ? top : t("bookNightOf", { day: top });
};

/** Why a day has nothing to pick: it's closed, it's over for today, or all of it is taken. */
export type DayState = "shut" | "over" | "full" | null;
export function dayState(plan: BookingPlan, kind: BookingKind, day: string, minutes: number, held: readonly Held[], now: number): DayState {
  if (!hoursOn(plan, day)) return "shut";
  const times = startTimes(plan, kind, day, minutes, held, now);
  return !times.length ? "over" : times.some((time) => time.free > 0) ? null : "full";
}
const STATE_WORDS: Record<Exclude<DayState, null>, Key> = { shut: "bookShut", over: "bookOver", full: "bookFull" };

/** The days in a row, each with its date, or why there's nothing on it; the one picked is brought into sight. */
export function DayStrip({ days, day, today, stateOf, onPick }: { days: readonly string[]; day: string; today: string; stateOf: (day: string) => DayState; onPick: (day: string) => void }) {
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const picked = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row.current && picked && (picked.offsetLeft < row.current.scrollLeft || picked.offsetLeft + picked.offsetWidth > row.current.scrollLeft + row.current.clientWidth)) row.current.scrollLeft = picked.offsetLeft - picked.offsetWidth / 2;
  }, [day]);
  return (
    <div class="slot-days" role="group" aria-label={t("slotDays")} data-scroll-row="days" ref={row}>
      {days.map((one) => {
        const { top, date } = slotDayWords(one, today);
        const state = stateOf(one);
        return (
          <button type="button" key={one} class="slot-day" aria-pressed={one === day} data-shut={state ? "" : undefined} disabled={state === "shut"} onClick={() => onPick(one)}>
            <strong>{top}</strong>
            <span>{state ? t(STATE_WORDS[state]) : date}</span>
          </button>
        );
      })}
    </div>
  );
}

/** One time to start at: how much of the kind is free, as a line under it; struck through once none is. */
function TimeChoice({ time, count, on, onPick }: { time: StartTime; count: number; on: boolean; onPick: () => void }) {
  const full = time.free === 0;
  const few = !full && count > 2 && time.free <= 2;
  return (
    <button type="button" class="slot book-slot" aria-pressed={on} disabled={full} aria-label={`${clockOf(time.at)} ${full ? t("bookFull") : t("bookLeft", { n: time.free })}`} onClick={onPick}>
      <span class="slot-time">{clockOf(time.at)}</span>
      {full ? <span class="slot-full">{t("bookFull")}</span> : few ? <span class="book-few">{t("bookLeft", { n: time.free })}</span> : count > 1 && <span class="book-room" style={{ "--room": time.free / count }} aria-hidden="true" />}
    </button>
  );
}

/** A day's times to start at, by the part of the day. `count`: how many of the kind there are. */
export function Times({ times, day, count, at, onPick }: { times: readonly StartTime[]; day: string; count: number; at: number | null; onPick: (at: number) => void }) {
  return (
    <>
      {partsOf(times, day).map((part) => (
        <div class="book-part" key={part.key}>
          <h3 class="field-label">{t(part.key)}</h3>
          <div class="book-times">
            {part.times.map((one) => (
              <TimeChoice key={one.at} time={one} count={count} on={one.at === at && one.free > 0} onPick={() => onPick(one.at)} />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

/** How long: a step shorter or longer; nothing to pick where the kind takes a set time. */
export function LongStepper({ plan, kind, minutes, onPick }: { plan: BookingPlan; kind: BookingKind; minutes: number; onPick: (minutes: number) => void }) {
  const lengths = lengthsOf(plan, kind);
  if (lengths.length < 2) return null;
  const [least, most] = [lengths[0], lengths[lengths.length - 1]];
  return (
    <div class="book-long">
      <span class="field-label">{t("bookLong")}</span>
      <Stepper
        text={longText(minutes)}
        lessLabel={t("bookBriefer")}
        moreLabel={t("bookLonger")}
        onLess={() => onPick(Math.max(least, minutes - plan.step))}
        onMore={() => onPick(Math.min(most, minutes + plan.step))}
        canLess={minutes > least}
        canMore={minutes < most}
        large
      />
    </div>
  );
}

/** How many people: − and +, none said until it's touched. */
export function PeopleStepper({ kind, people, onPick }: { kind: BookingKind; people: number; onPick: (people: number) => void }) {
  if (kind.seats === 1) return null;
  return (
    <div class="book-long">
      <span>
        <span class="field-label">{t("bookPeople")}</span>
        {kind.seats > 1 && <span class="hint">{t("bookSeats", { n: kind.seats })}</span>}
      </span>
      <Stepper text={String(people || "–")} lessLabel={t("bookFewer")} moreLabel={t("bookOneMore")} onLess={() => onPick(Math.max(0, people - 1))} onMore={() => onPick(people + 1)} canLess={people > 0} canMore={people < (kind.seats || 99)} large />
    </div>
  );
}
