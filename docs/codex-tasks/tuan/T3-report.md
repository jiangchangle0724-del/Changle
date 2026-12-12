# T3: a shop's sales report, by day, week and month (销售报表)

**Files:** `tools/tuan/src/engine/report.ts` (new), `tools/tuan/tests/report.test.ts` (new). Nothing else.
**Command:** in `tools/tuan`: `npx vitest run tests/report.test.ts`, then `npm run typecheck` and `npm test`.

A merchant wants to see how the shop sells: what came in and how many orders, a day, a week or a
month at a time, set against the stretch before; and which goods sell. The server adds the orders
up a day at a time (in the database, so a big shop costs it nothing). You write the plain rules
that turn those days into the report, and the two files a merchant can export. Claude Code reads
the database and builds the page afterwards; don't.

Read first: `src/engine/time.ts` (`vancouverDay`, `vancouverTime`: Vancouver is UTC-7 all year, use
them, don't write another offset), `src/engine/money.ts` (`amountText`), `src/engine/types.ts`
(`How`, `Unit`), and `src/engine/csv.ts` for how a CSV file is written here (its helpers aren't
exported: write the same three rules again in your file, see "The files").

## What it exports

```ts
import type { How, Unit } from "./types";

export type ReportBy = "day" | "week" | "month";
/** How many periods a report shows: 30 days, 12 weeks, 12 months. The one now is the last. */
export const REPORT_SPAN: Record<ReportBy, number> = { day: 30, week: 12, month: 12 };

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
}

export interface ReportPeriod {
  /** its first day: the day itself, the week's Monday, the month's first ("2026-12-12", "2026-12-07", "2026-12-01") */
  day: string;
  sales: number;
  orders: number;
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
}

/** The first day of the period a day is in: periodOf("2026-12-12", "week") is "2026-12-07". */
export function periodOf(day: string, by: ReportBy): string;
/** The moment the report's first period starts (midnight in Vancouver). */
export function reportFrom(by: ReportBy, now: number): number;
/** The moment the stretch before it starts: REPORT_SPAN[by] periods earlier. The server reads the days from here on. */
export function reportSince(by: ReportBy, now: number): number;

export function reportOf(days: readonly ReportDay[], by: ReportBy, now: number): Report;

/** What an order comes to on average: whole cents, 0 when there are none. */
export const averageOf: (sales: number, orders: number) => number;
/** How far sales moved from the stretch before, in whole percent (12, -30), or null when there was nothing before. */
export const changeOf: (sales: number, before: number) => number | null;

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
}

/** The words the files are written in. */
export interface ReportWords {
  /** 4 column names: period, orders, sales, average */
  periods: readonly string[];
  /** 5 column names: item, unit, sold, orders, comes to */
  goods: readonly string[];
  unit: Record<Unit, string>;
}
export function periodsCsv(report: Report, words: ReportWords): string;
export function goodsCsv(goods: readonly ReportGood[], words: ReportWords): string;
```

## The periods

- A week starts on Monday. A month starts on its first.
- `day`: the 30 days that end today (today is `vancouverDay(now)`). `week`: the 12 weeks that end
  with this week. `month`: the 12 months that end with this month.
- With `now = vancouverTime("2026-12-12", 13)` (a Saturday):

  | by | first period | last period | `reportFrom` | `reportSince` |
  | --- | --- | --- | --- | --- |
  | day | 2026-11-13 | 2026-12-12 | `vancouverTime("2026-11-13", 0)` | `vancouverTime("2026-10-14", 0)` |
  | week | 2026-09-21 | 2026-12-07 | `vancouverTime("2026-09-21", 0)` | `vancouverTime("2026-06-29", 0)` |
  | month | 2026-01-01 | 2026-12-01 | `vancouverTime("2026-01-01", 0)` | `vancouverTime("2025-01-01", 0)` |

- Days are counted on the calendar (`Date.UTC`), never by adding 24 hours to a moment and reading
  the day back.

## Adding up: `reportOf`

- A row counts toward the period `periodOf(row.day, by)`. Rows of the report's periods go into
  `periods`, `total` and `how`; rows of the stretch before go into `before`; any other row (older,
  or after today) counts for nothing.
- `periods[n].sales` and `.orders`: its rows' added up, both ways of getting it together.
- `total`: every field added up over the report's periods. `how[row.how]`: `sales` and `orders`
  the same, one way at a time (both are always there, with zeros when empty).
- Everything is whole cents and whole orders, added. Nothing is rounded here.
- `averageOf(sales, orders)`: `Math.round(sales / orders)`, 0 when `orders` is 0.
- `changeOf(sales, before)`: null when `before` is 0, else
  `Math.round(((sales - before) / before) * 100)`.

## The files

Both are the text of a CSV file, written as `src/engine/csv.ts` writes one:

- It starts with the byte-order mark `﻿`, and every row ends with `\r\n`, the last one too.
- A field is wrapped in double quotes when it holds a comma, a double quote, a line break (`\n` or
  `\r`) or starts or ends with a space; a double quote inside is written twice. Other fields bare.
- **Nothing a merchant or buyer typed may run as a formula**: an item's name that begins with
  `=`, `+`, `-`, `@`, a tab or a carriage return gets a single quote `'` put in front.
- Dollars: `(cents / 100).toFixed(2)`, no `$`, no thousands separator.

`periodsCsv`: the first row is `words.periods`; then a row a period, oldest first:

| Column | What goes in it |
| --- | --- |
| period | a day or a week: its `day` (`2026-12-07`); a month: its first seven characters (`2026-12`) |
| orders | `orders` |
| sales | `sales` in dollars |
| average | `averageOf(sales, orders)` in dollars |

`goodsCsv`: the first row is `words.goods`; then a row a good, in the order given:

| Column | What goes in it |
| --- | --- |
| item | `name` (guarded as above) |
| unit | `words.unit[unit]` |
| sold | `amountText(qty)`: `2`, `1.5` |
| orders | `orders` |
| comes to | `amount` in dollars |

## Done when

- `periodOf`, `reportFrom` and `reportSince` give the table above, and also: a `now` in the first
  minute of a Monday and in the last minute of a Sunday (Vancouver) land in the right weeks; a
  `now` on 2027-01-01 gives months 2026-02 to 2027-01; a `now` on 2028-02-29 (a leap day) gives 30
  days from 2028-01-31; 2026-03-01 by week is in the week of 2026-02-23.
- `reportOf` is tested with rows for both ways of getting an order on one day, rows in the stretch
  before, rows older than that, a row after today, and no rows at all (every period there, zeros).
- The files are tested for the byte-order mark, the line ends, a name with a comma and a double
  quote, a name that begins with `=`, a period with no orders (`0`, `0.00`, `0.00`) and a month's
  label.
- `npm run typecheck` and `npm test` pass. No new dependency.
