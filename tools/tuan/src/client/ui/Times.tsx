// 在线预约 (T80): the days a shop can be booked on, and every time one could start, each showing how
// much of the kind is left. For whoever books (Book.tsx), and for the shop when someone calls and it
// puts them on its own board (Board.tsx).
import "../i18n-book";
import { Fragment, type ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { hoursOn, lengthsOf, momentOf, piecesOf, startTimes, type BookingKind, type BookingPlan, type Held, type StartTime } from "../../engine/booking";
import { plainDollars } from "../../engine/money";
import { clockText, getLang, type Key, slotDayWords, t } from "../i18n";
import { Facts, longText, priceLine } from "./BookCard";
import { IconBell, Stepper } from "./common";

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

/** 计费规则 (T89), in words: "不满 30 分钟按 30 分钟算，最少算 1 小时"; "" where time is charged by the minute. */
export const billText = ({ billStep = 1, billLeast = 0 }: Pick<BookingPlan, "billStep" | "billLeast">): string =>
  [billStep > 1 && t("billBy", { time: longText(billStep) }), billLeast > 0 && t("billLeast", { time: longText(billLeast) })].filter(Boolean).join(getLang() === "zh" ? "，" : ", ");
/** 分时段价格 (T90): what the hours of a day cost, where that isn't always the same: "18:00 前 $12 / 小时 · 18:00 后 $18 / 小时"; "$22 / 小时" where all of that day is one price. */
export function DayPrices({ plan, kind, day }: { plan: BookingPlan; kind: BookingKind; day: string }) {
  const hours = hoursOn(plan, day);
  if (!kind.rates || !hours) return null;
  const pieces = piecesOf(kind, momentOf(day, hours.from), hours.to - hours.from, plan);
  const m = (price: number) => priceLine({ price, minutes: kind.minutes });
  return (
    <Facts
      class="book-rates"
      parts={pieces.map(({ at, minutes, price }, n) =>
        pieces.length === 1 ? m(price) : n === 0 ? t("rateBefore", { time: clockText(pieces[1].at), m: m(price) }) : n === pieces.length - 1 ? t("rateFrom", { time: clockText(at), m: m(price) }) : t("rateBetween", { from: clockText(at), to: clockText(at + minutes * 60_000), m: m(price) }),
      )}
    />
  );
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

/**
 * One time to start at: how much of the kind is free, as a line under it; struck through once none is. `cost`: what it comes to from then, where that depends on when (分时段价格), the least of the day lit.
 * `onFull`: a full one can be tapped too, to hear if it frees up (有位告诉我, T128); `waits`: this phone waits for it.
 */
function TimeChoice({ time, count, cost, low, on, waits, onPick, onFull }: { time: StartTime; count: number; cost: string; low: boolean; on: boolean; waits: boolean; onPick: () => void; onFull?: () => void }) {
  const full = time.free === 0;
  const few = !full && count > 2 && time.free <= 2;
  return (
    <button type="button" class="slot book-slot" aria-pressed={on} disabled={full && !onFull} data-full={full && onFull ? "" : undefined} aria-label={[clockText(time.at), full ? t(waits ? "seatOn" : "bookFull") : t("bookLeft", { n: time.free }), !full && cost].filter(Boolean).join(" ")} onClick={full ? onFull : onPick}>
      {/* (with bigger words "10:30 pm" takes two lines of it) */}
      <span class="slot-time">{clockText(time.at).replace("\u00a0", " ")}</span>{" "}
      {full ? waits ? <IconBell /> : <span class="slot-full">{t("bookFull")}</span> : few ? <span class="book-few">{t("bookLeft", { n: time.free })}</span> : cost ? <span class="book-cost" data-low={low ? "" : undefined}>{cost}</span> : count > 1 && <span class="book-room" style={{ "--room": time.free / count }} aria-hidden="true" />}
    </button>
  );
}

/** A day's times to start at, by the part of the day. `count`: how many of the kind there are; `priceOf`: what it comes to from a time; `full`: a full one can be tapped too: the one that is, what's said of it right under its row, and the ones this phone waits for. */
export function Times({ times, day, count, at, priceOf, onPick, full }: { times: readonly StartTime[]; day: string; count: number; at: number | null; priceOf?: (at: number) => number | null; onPick: (at: number) => void; full?: { at: number | null; waits: readonly number[]; onPick: (at: number) => void; card: ComponentChildren } }) {
  const costs = new Map(priceOf ? times.map((one) => [one.at, priceOf(one.at)]) : []);
  const [least, most] = [Math.min(...[...costs.values()].map((cost) => cost ?? 0)), Math.max(...[...costs.values()].map((cost) => cost ?? 0))];
  const cost = (one: StartTime) => (least < most ? (costs.get(one.at) ?? 0) : null);
  return (
    <>
      {partsOf(times, day).map((part) => (
        <div class="book-part" key={part.key}>
          <h3 class="field-label">{t(part.key)}</h3>
          <div class="book-times">
            {part.times.map((one) => (
              <Fragment key={one.at}>
                <TimeChoice time={one} count={count} cost={cost(one) === null ? "" : plainDollars(cost(one)!)} low={cost(one) === least} on={one.free > 0 ? one.at === at : one.at === full?.at} waits={!!full?.waits.includes(one.at)} onPick={() => onPick(one.at)} onFull={full && (() => full.onPick(one.at))} />
                {full && one.at === full.at && full.card}
              </Fragment>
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
