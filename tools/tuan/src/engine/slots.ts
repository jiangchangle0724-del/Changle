// 预约时间 (Steve's "继续", 2026-12-04): a group buy, or a shop's own goods, may let buyers book the
// time they pick up or get their order, as Uber Eats schedules one. The merchant says the days of the
// week, the hours, how long each time is, how many orders one takes, how soon it may be booked and
// how many days ahead; the buyer picks one at checkout. Times are Vancouver's (src/engine/time.ts).
// Pure rules: the server keeps the plan with its group buy and each order's time with the order.

import { isAway, type Away } from "./away";
import { dayAfter, vancouverClock, vancouverDay, vancouverHour, vancouverTime } from "./time";

export interface SlotPlan {
  /** the days of the week it runs: 0 Sunday to 6 Saturday */
  days: number[];
  /** minutes into the day the first time starts, and the last one ends */
  from: number;
  to: number;
  /** each time's length, in minutes; from the first hour to the last, there's one a day (oneADay) */
  length: number;
  /** the most orders one time takes (0: no limit) */
  cap: number;
  /** the least minutes from now to a time's start */
  lead: number;
  /** the days that can be booked, today the first */
  ahead: number;
}

/** A time a buyer may book: when it starts and ends, and whether it's taken up. */
export interface Slot {
  at: number;
  end: number;
  full: boolean;
  /** Spots remaining when requested for discovery and the plan has a cap. */
  left?: number;
  /** one that has begun and can still be come to (只选哪天): from when */
  from?: number;
}

/** A day's times (its date on Vancouver's clock: "2026-12-05"). */
export interface SlotDay {
  day: string;
  slots: Slot[];
}

export const SLOT_LENGTHS = [15, 30, 60, 120] as const;
/** 只选哪天 (T157): a plan whose one time runs from its first hour to its last. Buyers pick the day, and come any time between. */
export const oneADay = (plan: Pick<SlotPlan, "from" | "to" | "length">): boolean => plan.length === plan.to - plan.from;
/** A time longer than these is a stretch to come in, and is said whole: "14:00–18:00", not "from 14:00". */
export const isStretch = (slot: { at: number; end: number }): boolean => slot.end - slot.at > Math.max(...SLOT_LENGTHS) * 60_000;
/** 预约提醒: a buyer's phone is told this long before their time starts (src/server/push.ts remindSlots)... */
export const REMIND_MS = 60 * 60_000;
/** ...where they booked at least this long before it (one who booked nearer knows already). */
export const REMIND_BOOKED_MS = 90 * 60_000;
export const SLOT_CAP_MAX = 99;
export const SLOT_LEAD_MAX = 48 * 60;
export const SLOT_AHEAD_MAX = 14;
const QUARTER = 15 * 60_000;
/** The most times a plan makes in a day (fifteen minutes from midnight to midnight). */
const DAY_MINUTES = 24 * 60;

const whole = (value: unknown, least: number, most: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= least && value <= most;

/** A plan as the merchant's editor sends it: null for none (off), "bad" for one that doesn't hold. */
export function readSlotPlan(input: unknown): SlotPlan | null | "bad" {
  if (input === null || input === undefined || input === "") return null;
  if (typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  const days = Array.isArray(raw.days) ? [...new Set(raw.days)] : null;
  if (!days || !days.length || !days.every((day) => whole(day, 0, 6))) return "bad";
  if (!whole(raw.from, 0, DAY_MINUTES) || !whole(raw.to, 0, DAY_MINUTES) || raw.from % 15 || raw.to % 15) return "bad";
  if (!whole(raw.length, 15, DAY_MINUTES) || raw.to - raw.from < raw.length || !((SLOT_LENGTHS as readonly number[]).includes(raw.length) || raw.length === raw.to - raw.from)) return "bad";
  if (!whole(raw.cap, 0, SLOT_CAP_MAX) || !whole(raw.lead, 0, SLOT_LEAD_MAX) || !whole(raw.ahead, 1, SLOT_AHEAD_MAX)) return "bad";
  return { days: (days as number[]).sort((a, b) => a - b), from: raw.from, to: raw.to, length: raw.length, cap: raw.cap, lead: raw.lead, ahead: raw.ahead };
}

/** A plan as the database keeps it (JSON, "" for none): the same rules, and none for one that doesn't hold. */
export function slotPlanIn(kept: unknown): SlotPlan | null {
  if (typeof kept !== "string" || !kept) return null;
  try {
    const plan = readSlotPlan(JSON.parse(kept));
    return plan === "bad" ? null : plan;
  } catch {
    return null;
  }
}

const WEEK_ZH = "日一二三四五六";
const WEEK_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// Historical bookings can predate BC's last spring change. Only consult
// timezone data for those instants: older phones still fall back in Nov 2026.
const permanent = Date.UTC(2026, 2, 8, 10);
const historical = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Vancouver", hour: "2-digit", hourCycle: "h23" });
function onClock(ms: number): number {
  if (ms >= permanent) return ms;
  return Number(historical.format(ms)) === vancouverHour(ms) ? ms : ms - 3600000;
}

/** A time of day, as it's written in Chinese ("20:00") and as people here say it in English ("8 pm", "11:30 am"). `whole`: a clock's own face keeps its minutes ("8:00 pm"). */
export function timeText(hour: number, minute: number, lang: "zh" | "en", whole = false): string {
  const minutes = String(minute).padStart(2, "0");
  if (lang === "zh") return `${String(hour).padStart(2, "0")}:${minutes}`;
  return `${hour % 12 || 12}${minute || whole ? `:${minutes}` : ""} ${hour < 12 ? "am" : "pm"}`;
}
/** A moment's time on Vancouver's clock: "11:30", "11:30 am". */
export function clockOf(ms: number, lang: "zh" | "en", whole = false): string {
  const [hour, minute] = vancouverClock(onClock(ms)).slice(11, 16).split(":").map(Number);
  return timeText(hour, minute, lang, whole);
}
/** From one moment to another: "14:00–16:30"; "2–4:30 pm", "11 am–1 pm". */
export function spanOf(from: number, to: number, lang: "zh" | "en"): string {
  const [a, b] = [clockOf(from, lang), clockOf(to, lang)];
  return `${lang === "en" && to - from < 12 * 3_600_000 && a.slice(-3) === b.slice(-3) ? a.slice(0, -3) : a}–${b}`;
}

type Words = { zh: string; en: string };
type Booking = { at: number; end: number; words?: Words };

/** Older rows and the compact order list may carry only the two instants. */
export function slotOf(order: { slotAt?: number | null; slotEnd?: number | null; slotWords?: Words | null }): Booking | null {
  if (order.slotAt == null || order.slotEnd == null) return null;
  return { at: order.slotAt, end: order.slotEnd, ...(order.slotWords ? { words: order.slotWords } : {}) };
}

/** A booked time and its orders, as the merchant's list shows them under it (src/client/ui/MyOffer.tsx); none: those that booked no time. */
export interface SlotGroup<T> {
  slot: { at: number; end: number } | null;
  orders: T[];
}
type Booked = { slotAt?: number | null; slotEnd?: number | null; seq: number };

/** Orders by the time they booked, the soonest first and each time's in the order they came; those that booked none last. */
export function slotGroups<T extends Booked>(orders: readonly T[]): SlotGroup<T>[] {
  const byTime = new Map<string, SlotGroup<T>>();
  const none: T[] = [];
  for (const order of [...orders].sort((a, b) => a.seq - b.seq)) {
    const slot = slotOf(order);
    if (!slot) none.push(order);
    else {
      const interval = `${slot.at}/${slot.end}`;
      const group = byTime.get(interval);
      if (group) group.orders.push(order);
      else byTime.set(interval, { slot, orders: [order] });
    }
  }
  const timed = [...byTime.values()].sort((a, b) => a.slot!.at - b.slot!.at);
  return none.length ? [...timed, { slot: null, orders: none }] : timed;
}

/** The next booked time not yet over with orders still to hand over, and how many there are; null when there's none. */
export function nextSlot<T extends Booked & { status: string; pickedAt: number | null }>(orders: readonly T[], now: number): { slot: { at: number; end: number }; waiting: number } | null {
  for (const { slot, orders: theirs } of slotGroups(orders)) {
    if (!slot || slot.end <= now) continue;
    const waiting = theirs.filter((order) => order.status !== "cancelled" && order.pickedAt === null).length;
    if (waiting) return { slot, waiting };
  }
  return null;
}

/** A booked time as an order, a mail or a phone says it: "12月5日 周六 11:00–11:30", "Sat Dec 5, 11–11:30 am". */
export function slotText(slot: Booking, lang: "zh" | "en"): string {
  if (slot.words) return slot.words[lang];
  const day = vancouverDay(onClock(slot.at));
  const [, month, date] = day.split("-").map(Number);
  const week = weekdayOf(day);
  const time = spanOf(slot.at, slot.end, lang);
  return lang === "zh" ? `${month}月${date}日 周${WEEK_ZH[week]} ${time}` : `${WEEK_EN[week]} ${MONTH_EN[month - 1]} ${date}, ${time}`;
}

export const slotWords = (slot: { at: number; end: number }) => ({ zh: slotText(slot, "zh"), en: slotText(slot, "en") });

/** A moment on Vancouver's clock, with its day: "12月12日 周六 10:00", "Sat Dec 12, 10 am". */
export function momentText(at: number, lang: "zh" | "en"): string {
  const day = vancouverDay(onClock(at));
  const [, month, date] = day.split("-").map(Number);
  const week = weekdayOf(day);
  return lang === "zh" ? `${month}月${date}日 周${WEEK_ZH[week]} ${clockOf(at, lang)}` : `${WEEK_EN[week]} ${MONTH_EN[month - 1]} ${date}, ${clockOf(at, lang)}`;
}

/** A day of the week, 0 Sunday to 6: "周六", "Sat". */
export const weekdayName = (day: number, lang: "zh" | "en"): string => (lang === "zh" ? `周${WEEK_ZH[day]}` : WEEK_EN[day]);
/** A Vancouver day: "12月12日 周六", "Sat Dec 12". */
export function dayWords(day: string, lang: "zh" | "en"): string {
  const [, month, date] = day.split("-").map(Number);
  const week = weekdayOf(day);
  return lang === "zh" ? `${month}月${date}日 周${WEEK_ZH[week]}` : `${WEEK_EN[week]} ${MONTH_EN[month - 1]} ${date}`;
}

/** The weekday of a Vancouver date ("2026-12-05": 6, a Saturday). */
export const weekdayOf = (day: string): number => new Date(`${day}T12:00:00Z`).getUTCDay();

/** Today and the next seven dates on the same clock as checkout. */
export function pickupDays(now: number): string[] {
  const today = vancouverDay(onClock(now));
  return Array.from({ length: 8 }, (_, n) => dayAfter(today, n));
}

/**
 * The times that can be booked now, by day: from today for `ahead` days, on the plan's days of the
 * week, each starting at least `lead` minutes from now (with one a day, oneADay, there's still so long until it ends); a time
 * with as many orders as it takes is
 * full (`taken`: how many orders that stand each time has, by its start). Days with none are left out, and so are the days
 * its shop is away (`away`, src/engine/away.ts: a shop's own goods only).
 */
export function slotDays(plan: SlotPlan, now: number, taken: ReadonlyMap<number, number>, showSpots = false, away: Away | null = null): SlotDay[] {
  const out: SlotDay[] = [];
  const today = vancouverDay(onClock(now));
  for (let n = 0; n < plan.ahead; n++) {
    const day = dayAfter(today, n);
    if (!plan.days.includes(weekdayOf(day)) || isAway(away, now, day)) continue;
    const slots: Slot[] = [];
    for (let start = plan.from; start + plan.length <= plan.to; start += plan.length) {
      const wall = vancouverTime(day, Math.floor(start / 60), start % 60);
      const at = onClock(wall) === wall ? wall : wall + 3600000;
      if (onClock(at) !== wall) continue; // skipped spring hour
      const soonest = now + plan.lead * 60_000;
      const end = at + plan.length * 60_000;
      const begun = at < soonest;
      if (begun && (!oneADay(plan) || end <= soonest)) continue;
      const left = plan.cap ? Math.max(0, plan.cap - (taken.get(at) ?? 0)) : undefined;
      // (come any time from then, on the quarter)
      const from = Math.min(Math.ceil(soonest / QUARTER) * QUARTER, end - QUARTER);
      slots.push({ at, end, full: left === 0, ...(showSpots && left !== undefined ? { left } : {}), ...(begun ? { from } : {}) });
    }
    if (slots.length) out.push({ day, slots });
  }
  return out;
}

/**
 * The time a buyer picked, as the plan has it now: "slot" when the plan has no such time (or not
 * now), "slotfull" when it's taken up. `kept`: the time the order being changed already has, which
 * it keeps even once it's too soon to book.
 */
export function slotFor(plan: SlotPlan, at: unknown, now: number, taken: ReadonlyMap<number, number>, kept: number | null = null, away: Away | null = null): { at: number; end: number } | "slot" | "slotfull" {
  if (typeof at !== "number" || !Number.isSafeInteger(at)) return "slot";
  if (kept !== null && at === kept) return { at, end: at + plan.length * 60_000 };
  const slot = slotDays(plan, now, taken, false, away)
    .flatMap((day) => day.slots)
    .find((one) => one.at === at);
  if (!slot) return "slot";
  return slot.full ? "slotfull" : { at: slot.at, end: slot.end };
}
