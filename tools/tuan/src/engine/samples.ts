// 示例店每天都像在开门 (T145, 2026-12-25). An example shop's sample orders (orders.sample, 0067) were all placed within one
// minute, once, and its back office went stale by the day: nothing sold today, booked times long past. Here is when each of
// them would have been placed had the shop been at work this week, the newest this very hour, and what its report has from the
// months before. Made up, every bit of it, and the same for the same day. Pure rules; src/server/demo.ts moves the orders.
import type { ReportCost, ReportDay, ReportGood } from "./report";
import { dayAfter, vancouverDay, vancouverHour, vancouverTime } from "./time";
import type { How, KeptSource, OfferKind, OrderStatus, Unit } from "./types";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

/** They move at nine in the morning and every two hours after, until nine at night (the timer's first run of the hour). */
export const samplesDue = (at: number): boolean => at % HOUR < 10 * MINUTE && vancouverHour(at) >= 9 && vancouverHour(at) <= 21 && vancouverHour(at) % 2 === 1;

/** So many minutes ago, counting only the hours people order in: nine in the morning to half past eight at night. */
export function awakeBack(now: number, minutes: number): number {
  let day = vancouverDay(now);
  let to = Math.min(now, vancouverTime(day, 20, 30));
  for (let left = minutes; ; day = dayAfter(day, -1), to = vancouverTime(day, 20, 30)) {
    const had = Math.max(0, (to - vancouverTime(day, 9)) / MINUTE);
    if (had >= left) return to - left * MINUTE;
    left -= had;
  }
}

export interface Sample {
  code: string;
  status: OrderStatus;
  paid: boolean;
  handed: boolean;
  /** the time it's booked for, where its list has times */
  slotAt: number | null;
  slotEnd: number | null;
}

/** When everything about a sample happened. (What it hasn't come to yet is said as well, and not kept.) */
export interface SampleTimes {
  code: string;
  at: number;
  confirmed: number;
  paid: number;
  handed: number;
  cancelled: number;
  /** the last that has happened to it */
  updated: number;
  slotAt: number | null;
  slotEnd: number | null;
}

/** The two newest, so many minutes ago; the ones before them, so many days ago at an hour of the day. A shelf's and a group buy's fall on different days, so between them hardly a day of the week stands empty. */
const LATELY: Record<OfferKind, readonly number[]> = { store: [35, 150], group: [75, 240] };
const BEFORE: Record<OfferKind, readonly (readonly [days: number, hour: number, minute: number])[]> = {
  store: [[1, 15, 20], [2, 11, 40], [4, 19, 5], [5, 13, 30]],
  group: [[1, 10, 10], [3, 16, 45], [4, 12, 25], [6, 18, 15]],
};

/** A number from 0 up to 1 that is always the same for the same words. */
export function lot(words: string): number {
  let n = 2_166_136_261;
  for (let i = 0; i < words.length; i++) n = Math.imul(n ^ words.charCodeAt(i), 16_777_619);
  n = Math.imul(n ^ (n >>> 15), 2_246_822_507);
  n = Math.imul(n ^ (n >>> 13), 3_266_489_909);
  return ((n ^ (n >>> 16)) >>> 0) / 4_294_967_296;
}

/** When a list's samples were placed, paid for and handed over, and the times they're booked for: the newest first, in and out. */
export function sampleTimes(offerId: string, kind: OfferKind, samples: readonly Sample[], now: number): SampleTimes[] {
  // (no two lists by the same minute)
  const later = Math.floor(lot(offerId) * 25);
  const today = vancouverDay(now);
  let next = now;
  return samples.map(({ code, status, paid, handed, slotAt, slotEnd }, n) => {
    const [days, hour, minute] = BEFORE[kind][n - 2] ?? [n + 1, 10 + ((n * 5) % 9), (n * 17) % 60];
    let at = n < 2 ? awakeBack(now, LATELY[kind][n] + later) : vancouverTime(dayAfter(today, -days), hour, minute) + later * MINUTE;
    let slot = slotAt;
    const long = slotAt !== null && slotEnd !== null ? slotEnd - slotAt : 0;
    if (slotAt !== null && handed) {
      // it was picked up at its time, the last one of its weekday there's been; so it was placed the day before that at the latest
      slot = slotAt + Math.floor((now - 20 * MINUTE - long - slotAt) / WEEK) * WEEK;
      at = Math.min(at, slot - 26 * HOUR);
    }
    at = Math.min(at, next - 20 * MINUTE);
    next = at;
    // it's to come: the next of its weekday, and nobody books for within the day
    if (slotAt !== null && !handed) slot = slotAt + Math.ceil((Math.max(now + 30 * MINUTE, at + 20 * HOUR) - slotAt) / WEEK) * WEEK;
    const by = (time: number) => Math.min(time, now - 5 * MINUTE);
    const [confirmed, money, gone, over] = [by(at + 12 * MINUTE), by(at + 45 * MINUTE), by(slot !== null ? slot + 10 * MINUTE : at + 23 * HOUR), by(at + 3 * HOUR)];
    return {
      code,
      at,
      confirmed,
      paid: money,
      handed: gone,
      cancelled: over,
      updated: Math.max(at, status === "confirmed" ? confirmed : 0, paid ? money : 0, handed ? gone : 0, status === "cancelled" ? over : 0),
      slotAt: slot,
      slotEnd: slot === null || slotEnd === null ? slotEnd : slot + long,
    };
  });
}

/** A sample as the report counts an order. */
export interface PastOrder {
  how: How;
  source: KeptSource | null;
  /** what it came to, and what of that was delivery; what deals took off */
  sales: number;
  fee: number;
  off: number;
  lines: readonly { name: string; unit: Unit; qty: number; amount: number; /** 成本 (T151): what it cost, where that's been said */ cost?: number }[];
}

/** Where orders came in from (src/api.ts ReportSource): how many, how many of them picked up, and what they came to. */
interface Way {
  source: KeptSource | null;
  handed: number;
  orders: number;
  sales: number;
}

/** An example shop has been open this long. */
const PAST_DAYS = 250;
/** Before the week its samples are in. */
const PAST_FROM = 7;
/** How likely each of a day's four orders is, Sunday first; and in how many days it was a third of that (e to the power of minus one). */
const BUSY = [0.42, 0.22, 0.24, 0.34, 0.4, 0.56, 0.62];
const GREW = 130;

/**
 * What an example shop sold before this week: its own samples over again, a few a day, more of them at weekends and fewer the
 * further back, so its report has a line that climbs. `since`: the first day asked for; `from`: the first of the periods shown,
 * which the goods and where the orders came from are counted from.
 */
export function soldBefore(shopId: string, orders: readonly PastOrder[], since: string, from: string, now: number): { days: ReportDay[]; costs: ReportCost[]; goods: ReportGood[]; sources: Way[] } {
  const days: ReportDay[] = [];
  const costs: ReportCost[] = [];
  const goods: ReportGood[] = [];
  const sources: Way[] = [];
  const today = vancouverDay(now);
  for (let back = PAST_FROM; orders.length > 0 && back <= PAST_DAYS; back++) {
    const day = dayAfter(today, -back);
    if (day < since) break;
    const noon = Date.parse(`${day}T12:00:00Z`);
    const busy = BUSY[new Date(noon).getUTCDay()] * Math.exp(-back / GREW);
    const sums = new Map<How, ReportDay>();
    const spent: ReportCost = { day, sold: 0, cost: 0, lackSold: 0 };
    for (let n = 0; n < 4; n++) {
      const of = `${shopId} ${day} ${n}`;
      if (lot(of) >= busy) continue;
      // (each of them in its turn, so no week is all dear ones)
      const one = orders[(Math.floor(noon / DAY) * 3 + n * 5) % orders.length];
      const sum = sums.get(one.how) ?? { day, how: one.how, orders: 0, sales: 0, paid: 0, off: 0, refunded: 0, fee: 0, cancelled: 0 };
      sums.set(one.how, sum);
      // (one in twenty-five was called off)
      if (lot(`${of} off`) < 0.04) {
        sum.cancelled += 1;
        continue;
      }
      sum.orders += 1;
      sum.sales += one.sales;
      sum.paid += one.sales;
      sum.off += one.off;
      sum.fee += one.fee;
      if (day < from) continue;
      for (const { cost, ...line } of one.lines) {
        if (cost === undefined) spent.lackSold += line.amount;
        else {
          spent.sold += line.amount;
          spent.cost += cost;
        }
        goods.push({ ...line, orders: 1, ...(cost !== undefined && { known: { sold: line.amount, cost } }) });
      }
      sources.push({ source: one.source, handed: one.how === "pickup" ? 1 : 0, orders: 1, sales: one.sales });
    }
    days.push(...sums.values());
    if (spent.sold || spent.lackSold) costs.push(spent);
  }
  return { days, costs, goods: goodsTogether(goods), sources: waysTogether(sources) };
}

/** Goods from more than one list, each once: what's said of it added up; the most money first. */
export function goodsTogether(goods: readonly ReportGood[]): ReportGood[] {
  const by = new Map<string, ReportGood>();
  for (const one of goods) {
    const key = `${one.name}\n${one.unit}`;
    const had = by.get(key);
    const known = had?.known && one.known ? { sold: had.known.sold + one.known.sold, cost: had.known.cost + one.known.cost } : (had?.known ?? one.known);
    by.set(key, had ? { ...had, qty: had.qty + one.qty, orders: had.orders + one.orders, amount: had.amount + one.amount, ...(known && { known }) } : { ...one });
  }
  return [...by.values()].sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
}
/** …and where orders came in from, the same: the most orders first. */
export function waysTogether<T extends Way>(ways: readonly T[]): T[] {
  const by = new Map<KeptSource | null, T>();
  for (const one of ways) {
    const had = by.get(one.source);
    by.set(one.source, had ? { ...had, handed: had.handed + one.handed, orders: had.orders + one.orders, sales: had.sales + one.sales } : { ...one });
  }
  return [...by.values()].sort((a, b) => b.orders - a.orders || b.sales - a.sales);
}
