import { periodOf, reportOf, type ReportPeriod } from "./report";
import { vancouverDay } from "./time";

export type GrowthBy = "week" | "month";

interface Counts {
  buyers: number;
  newBuyers: number;
  shops: number;
}

export interface Growth {
  by: GrowthBy;
  periods: (ReportPeriod & Counts)[];
  total: Counts & { orders: number; sales: number; again: number };
  now: { live: number; listed: number; sold: number };
}

/** Server input only. Each buyer has one row per Vancouver day they ordered. */
export interface GrowthRows {
  days: { day: string; orders: number; sales: number }[];
  buyers: { day: string; key: string; first: number }[];
  shops: { day: string; shops: number }[];
  now: Growth["now"];
}

export function growthOf(rows: GrowthRows, by: GrowthBy, now: number): Growth {
  const today = vancouverDay(now);
  const periods = reportOf([], by, now).periods.map(period => ({
    ...period, buyers: 0, newBuyers: 0, shops: 0,
  }));
  const byDay = new Map(periods.map(period => [period.day, period]));
  const at = (day: string) => day <= today ? byDay.get(periodOf(day, by)) : undefined;
  const total = { orders: 0, sales: 0, buyers: 0, newBuyers: 0, again: 0, shops: 0 };

  for (const row of rows.days) {
    const period = at(row.day);
    if (!period) continue;
    period.orders += row.orders;
    period.sales += row.sales;
    total.orders += row.orders;
    total.sales += row.sales;
  }
  for (const row of rows.shops) {
    const period = at(row.day);
    if (!period) continue;
    period.shops += row.shops;
    total.shops += row.shops;
  }

  const seen = new Map(periods.map(period => [period, new Set<string>()]));
  const days = new Map<string, number>();
  for (const { day, key, first } of rows.buyers) {
    const period = at(day);
    if (!period || !key) continue;
    const count = days.get(key) ?? 0;
    if (count === 1) total.again++;
    days.set(key, count + 1);
    const buyers = seen.get(period)!;
    if (buyers.has(key)) continue;
    buyers.add(key);
    period.buyers++;
    if (periodOf(vancouverDay(first), by) === period.day) {
      period.newBuyers++;
      total.newBuyers++;
    }
  }
  total.buyers = days.size;
  return { by, periods, total, now: rows.now };
}
