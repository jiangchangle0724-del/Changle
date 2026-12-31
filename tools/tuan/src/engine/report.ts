import { vancouverDay, vancouverTime } from "./time";
import { quantity, type How, type Unit } from "./types";
import { earnedOf, type Earned } from "./cost";

export type ReportBy = "day" | "week" | "month";
/** How many periods a report shows: 30 days, 12 weeks, 12 months. The one now is the last. */
export const REPORT_SPAN: Record<ReportBy, number> = { day: 30, week: 12, month: 12 };

/** 代收的税和小费 (T195), in cents: what checkout put on top of the orders that stand (none of it is in `sales`). */
export interface Taxes {
  gst: number;
  pst: number;
  tip: number;
}

/** What one Vancouver day's orders come to, for one way of getting them: as the server adds them up. A day with no orders has no row. */
export interface ReportDay {
  /** "2026-12-12" */
  day: string;
  how: How;
  /** orders that stand (not cancelled), and the cents they come to */
  orders: number;
  sales: number;
  /** cents of those marked paid */
  paid: number;
  /** cents deals took off, cents given back for problems, cents of delivery fees (all three are already counted in `sales`) */
  off: number;
  refunded: number;
  fee: number;
  /** orders cancelled */
  cancelled: number;
  /** absent where none was charged */
  taxes?: Taxes;
}

/** 赚了多少 (T151, src/engine/cost.ts): a day's goods whose cost was known, what they came to before deals and what they cost; and what the rest came to. */
export interface ReportCost {
  day: string;
  sold: number;
  cost: number;
  lackSold: number;
}

export interface ReportPeriod {
  /** its first day: the day itself, the week's Monday, the month's first ("2026-12-12", "2026-12-07", "2026-12-01") */
  day: string;
  sales: number;
  orders: number;
  /** cents that stayed, of the goods whose cost is known; absent where none of those were sold */
  earned?: number;
  /** absent where none was charged */
  taxes?: Taxes;
}

export interface Report {
  by: ReportBy;
  /** oldest first, REPORT_SPAN[by] of them, the one now last; a period with no orders is there with zeros */
  periods: ReportPeriod[];
  /** the periods together */
  total: { sales: number; orders: number; paid: number; off: number; refunded: number; fee: number; cancelled: number };
  /** the same number of periods just before them */
  before: { sales: number; orders: number };
  how: Record<How, { sales: number; orders: number }>;
  /** 赚了多少 (T151): the periods' `earned` together, and the goods left out of it; absent till the shop has said what something costs */
  earned?: Earned;
  /** 代收的税和小费 (T195): the periods' together; absent where there was none */
  taxes?: Taxes;
}

/** One of the goods sold in the report's periods, as the server adds it up. */
export interface ReportGood {
  name: string;
  unit: Unit;
  /** how much was sold, in thousandths of the unit (what the scale said, where it was weighed) */
  qty: number;
  /** how many orders had it */
  orders: number;
  /** cents, before deals and what was given back */
  amount: number;
  /** 赚了多少 (T151): what the ones whose cost is known came to, and what they cost; absent: nobody has said */
  known?: { sold: number; cost: number };
}

/** The words the files are written in. */
export interface ReportWords {
  /** 4 column names: period, orders, sales, average; and three more where any was charged: GST, PST, tips */
  periods: readonly string[];
  taxes: readonly string[];
  /** 5 column names: item, unit, sold, orders, comes to; and two more where costs are known: what they cost, what stayed */
  goods: readonly string[];
  costs: readonly string[];
  unit: Record<Unit, string>;
}

function shift(start: string, by: ReportBy, count: number): string {
  const [year, month, day] = start.split("-").map(Number);
  const time = by === "month"
    ? Date.UTC(year, month - 1 + count, 1)
    : Date.UTC(year, month - 1, day + count * (by === "week" ? 7 : 1));
  return new Date(time).toISOString().slice(0, 10);
}

export function periodOf(day: string, by: ReportBy): string {
  if (by === "day") return day;
  if (by === "month") return day.slice(0, 7) + "-01";
  const daysSinceMonday = (new Date(day).getUTCDay() + 6) % 7;
  return shift(day, "day", -daysSinceMonday);
}

function startOf(by: ReportBy, now: number, spans: number): string {
  return shift(periodOf(vancouverDay(now), by), by, 1 - spans * REPORT_SPAN[by]);
}

/** The periods a report shows now, by their first days, oldest first; the first day of the same number before them; and which of them a day is in. */
export function stretchesOf(by: ReportBy, now: number): { today: string; first: string; since: string; starts: string[]; startOf: (day: string) => string } {
  const first = startOf(by, now, 1);
  return { today: vancouverDay(now), first, since: startOf(by, now, 2), starts: Array.from({ length: REPORT_SPAN[by] }, (_, i) => shift(first, by, i)), startOf: (day) => periodOf(day, by) };
}

export const reportFrom = (by: ReportBy, now: number): number => vancouverTime(startOf(by, now, 1), 0);
export const reportSince = (by: ReportBy, now: number): number => vancouverTime(startOf(by, now, 2), 0);

const sumOf = (one: Taxes | undefined, more: Taxes): Taxes => ({ gst: (one?.gst ?? 0) + more.gst, pst: (one?.pst ?? 0) + more.pst, tip: (one?.tip ?? 0) + more.tip });

export function reportOf(days: readonly ReportDay[], by: ReportBy, now: number, costs: readonly ReportCost[] = [], lacks = 0): Report {
  const { today, first, since, starts } = stretchesOf(by, now);
  const periods = starts.map((day): ReportPeriod => ({ day, sales: 0, orders: 0 }));
  const byDay = new Map(periods.map(period => [period.day, period]));
  const lessBy = new Map<string, number>();
  const total = { sales: 0, orders: 0, paid: 0, off: 0, refunded: 0, fee: 0, cancelled: 0 };
  const before = { sales: 0, orders: 0 };
  const how = { pickup: { sales: 0, orders: 0 }, delivery: { sales: 0, orders: 0 } };
  let taxes: Taxes | undefined;

  for (const row of days) {
    if (row.day < since || row.day > today) continue;
    if (row.day < first) {
      before.sales += row.sales;
      before.orders += row.orders;
      continue;
    }
    const period = byDay.get(periodOf(row.day, by))!;
    for (const sum of [period, total, how[row.how]]) {
      sum.sales += row.sales;
      sum.orders += row.orders;
    }
    if (row.taxes) {
      period.taxes = sumOf(period.taxes, row.taxes);
      taxes = sumOf(taxes, row.taxes);
    }
    lessBy.set(period.day, (lessBy.get(period.day) ?? 0) + row.off + row.refunded);
    total.paid += row.paid;
    total.off += row.off;
    total.refunded += row.refunded;
    total.fee += row.fee;
    total.cancelled += row.cancelled;
  }
  if (!costs.length) return { by, periods, total, before, how, ...(taxes && { taxes }) };
  // (what stayed of a period: its goods with a cost, less what its deals took off and what was given back)
  const earned: Earned = { sold: 0, cost: 0, less: 0, lacks, lackSold: 0 };
  for (const row of costs) {
    const period = row.day >= first && row.day <= today ? byDay.get(periodOf(row.day, by)) : undefined;
    if (!period) continue;
    earned.lackSold += row.lackSold;
    if (!row.sold) continue;
    const less = period.earned === undefined ? (lessBy.get(period.day) ?? 0) : 0;
    period.earned = (period.earned ?? 0) + earnedOf({ ...row, less });
    earned.sold += row.sold;
    earned.cost += row.cost;
    earned.less += less;
  }
  return { by, periods, total, before, how, earned, ...(taxes && { taxes }) };
}

/** A quarter of the calendar, as a return is filed for: 1 to 4. */
export interface Quarter {
  year: number;
  quarter: number;
  sales: number;
  orders: number;
  taxes: Taxes;
  /** it isn't over yet */
  now: boolean;
}
/** A report by month, by quarter: the one now first, whole ones only before it. */
export function quartersOf({ by, periods }: Pick<Report, "by" | "periods">): Quarter[] {
  if (by !== "month") return [];
  const out: (Quarter & { months: number })[] = [];
  for (const { day, sales, orders, taxes } of periods) {
    const [year, month] = day.split("-").map(Number);
    const quarter = Math.ceil(month / 3);
    const last = out[out.length - 1];
    if (last?.year === year && last.quarter === quarter) Object.assign(last, { sales: last.sales + sales, orders: last.orders + orders, taxes: sumOf(last.taxes, taxes ?? { gst: 0, pst: 0, tip: 0 }), months: last.months + 1 });
    else out.push({ year, quarter, sales, orders, taxes: sumOf(taxes, { gst: 0, pst: 0, tip: 0 }), now: false, months: 1 });
  }
  if (out.length) out[out.length - 1].now = true;
  return out.filter((one) => one.now || one.months === 3).reverse().map(({ months: _, ...one }) => one);
}

export const averageOf = (sales: number, orders: number): number => orders ? Math.round(sales / orders) : 0;
export const changeOf = (sales: number, before: number): number | null =>
  before ? Math.round(((sales - before) / before) * 100) : null;

export const moneyCell = (cents: number): string => (cents / 100).toFixed(2);
const text = (value: string): string => /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;

function field(value: string): string {
  return /[,"\n\r]|^ | $/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function csv(headers: readonly string[], rows: string[][]): string {
  return "\uFEFF" + [headers, ...rows].map(row => row.map(field).join(",")).join("\r\n") + "\r\n";
}

export function periodsCsv(report: Report, words: ReportWords): string {
  const taxed = !!report.taxes;
  return csv([...words.periods, ...(taxed ? words.taxes : [])], report.periods.map(({ day, orders, sales, taxes }) => [
    report.by === "month" ? day.slice(0, 7) : day,
    String(orders), moneyCell(sales), moneyCell(averageOf(sales, orders)),
    ...(taxed ? [taxes?.gst ?? 0, taxes?.pst ?? 0, taxes?.tip ?? 0].map(moneyCell) : []),
  ]));
}

export function goodsCsv(goods: readonly ReportGood[], words: ReportWords): string {
  const costs = goods.some(good => good.known);
  return csv([...words.goods, ...(costs ? words.costs : [])], goods.map(({ known, ...good }) => [
    text(good.name), words.unit[good.unit], quantity(good.unit, good.qty), String(good.orders), moneyCell(good.amount),
    ...(costs ? (known ? [moneyCell(known.cost), moneyCell(known.sold - known.cost)] : ["", ""]) : []),
  ]));
}
