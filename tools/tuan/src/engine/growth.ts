import { periodOf, reportOf, type ReportPeriod } from "./report";
import { vancouverDay } from "./time";

export type GrowthBy = "week" | "month";

interface Counts {
  buyers: number;
  newBuyers: number;
  shops: number;
  applied: number;
  opened: number;
  sold: number;
}

export interface Follow {
  week: { start: string; shops: number; retained: number; posted: number; real: number };
  cohorts: { week: string; shops: number; listed: number | null; first: number | null; second: number | null }[];
  ownerCreated: number;
  repeat: { from: string; through: string; eligible: number; returned: number };
}

export interface Growth {
  follow: Follow;
  by: GrowthBy;
  periods: (ReportPeriod & Counts)[];
  total: Counts & { orders: number; sales: number; again: number };
  now: { live: number; listed: number; sold: number; waiting: number };
}

/** D1 returns one aggregate per period and one for the entire span (day = null). */
export interface GrowthRows {
  days: { day: string; orders: number; sales: number }[];
  follow: Follow;
  buyers: { day: string | null; buyers: number; newBuyers: number; again: number }[];
  applied: { day: string; n: number }[];
  opened: { day: string; n: number }[];
  sold: { day: string; n: number }[];
  now: Growth["now"];
}

export function growthOf(rows: GrowthRows, by: GrowthBy, now: number): Growth {
  const today = vancouverDay(now);
  const periods = reportOf([], by, now).periods.map(period => ({
    ...period, buyers: 0, newBuyers: 0, shops: 0, applied: 0, opened: 0, sold: 0,
  }));
  const byDay = new Map(periods.map(period => [period.day, period]));
  const at = (day: string) => day <= today ? byDay.get(periodOf(day, by)) : undefined;
  const total = { orders: 0, sales: 0, buyers: 0, newBuyers: 0, again: 0, shops: 0, applied: 0, opened: 0, sold: 0 };

  for (const row of rows.days) {
    const period = at(row.day);
    if (!period) continue;
    period.orders += row.orders;
    period.sales += row.sales;
    total.orders += row.orders;
    total.sales += row.sales;
  }
  for (const stage of ["applied", "opened", "sold"] as const) {
    for (const { day, n } of rows[stage]) {
      const period = at(day);
      if (!period) continue;
      period[stage] += n;
      total[stage] += n;
    }
  }
  for (const period of periods) period.shops = period.opened;
  total.shops = total.opened;

  for (const row of rows.buyers) {
    if (row.day === null) {
      total.buyers = row.buyers;
      total.newBuyers = row.newBuyers;
      total.again = row.again;
    } else {
      const period = byDay.get(row.day);
      if (!period) continue;
      period.buyers = row.buyers;
      period.newBuyers = row.newBuyers;
    }
  }
  return { by, periods, total, now: rows.now, follow: rows.follow };
}
