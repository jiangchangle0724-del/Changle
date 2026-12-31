import { expect, it } from "vitest";
import {
  averageOf, changeOf, goodsCsv, periodOf, periodsCsv, quartersOf, reportFrom, reportOf, reportSince,
  type ReportDay, type ReportWords,
} from "../src/engine/report";
import { vancouverTime } from "../src/engine/time";

const now = vancouverTime("2026-12-12", 13);
const zero = { sales: 0, orders: 0 };
const empty = { ...zero, paid: 0, off: 0, refunded: 0, fee: 0, cancelled: 0 };

it.each([
  ["day", 30, "2026-11-13", "2026-12-12", "2026-10-14"],
  ["week", 12, "2026-09-21", "2026-12-07", "2026-06-29"],
  ["month", 12, "2026-01-01", "2026-12-01", "2025-01-01"],
] as const)("fills an empty %s report and finds both midnights", (by, count, first, last, since) => {
  expect(periodOf("2026-12-12", by)).toBe(last);
  expect(reportFrom(by, now)).toBe(vancouverTime(first, 0));
  expect(reportSince(by, now)).toBe(vancouverTime(since, 0));
  const report = reportOf([], by, now);
  expect(report.periods).toHaveLength(count);
  expect(report.periods[0].day).toBe(first);
  expect(report.periods.at(-1)?.day).toBe(last);
  for (const period of report.periods) expect(period).toMatchObject(zero);
  expect(report.total).toEqual(empty);
  expect(report.before).toEqual(zero);
  expect(report.how).toEqual({ pickup: zero, delivery: zero });
});

it("changes weeks at Vancouver midnight on Monday", () => {
  const monday = vancouverTime("2026-03-02", 0);
  expect(periodOf("2026-03-01", "week")).toBe("2026-02-23");
  expect(reportOf([], "week", monday - 1).periods.at(-1)?.day).toBe("2026-02-23");
  expect(reportOf([], "week", monday).periods.at(-1)?.day).toBe("2026-03-02");
});

it("counts calendar months across New Year and days through leap day", () => {
  const months = reportOf([], "month", vancouverTime("2027-01-01", 0)).periods;
  expect(months[0].day).toBe("2026-02-01");
  expect(months.at(-1)?.day).toBe("2027-01-01");
  const days = reportOf([], "day", vancouverTime("2028-02-29", 23)).periods;
  expect(days).toHaveLength(30);
  expect(days[0].day).toBe("2028-01-31");
  expect(days.at(-1)?.day).toBe("2028-02-29");
});

const row = (day: string): ReportDay => ({
  day, how: "pickup", sales: 101, orders: 2, paid: 80, off: 5, refunded: 3, fee: 0, cancelled: 1,
});

it("separates the previous stretch and ignores older days and tomorrow", () => {
  const report = reportOf([
    row("2026-12-12"), { ...row("2026-12-12"), how: "delivery", sales: 205, fee: 25 },
    row("2026-12-07"), row("2026-09-21"), row("2026-09-20"), row("2026-06-29"),
    row("2026-06-28"), row("2026-12-13"),
  ], "week", now);
  expect(report.periods[0]).toEqual({ day: "2026-09-21", sales: 101, orders: 2 });
  expect(report.periods.at(-1)).toEqual({ day: "2026-12-07", sales: 407, orders: 6 });
  expect(report.total).toEqual({ sales: 508, orders: 8, paid: 320, off: 20, refunded: 12, fee: 25, cancelled: 4 });
  expect(report.how).toEqual({ pickup: { sales: 303, orders: 6 }, delivery: { sales: 205, orders: 2 } });
  expect(report.before).toEqual({ sales: 202, orders: 4 });
});

it("rounds averages and percentage changes only for display", () => {
  expect(averageOf(101, 2)).toBe(51);
  expect(averageOf(0, 0)).toBe(0);
  expect(changeOf(10, 0)).toBeNull();
  expect(changeOf(9, 8)).toBe(13);
  expect(changeOf(7, 8)).toBe(-12);
});

const words: ReportWords = {
  periods: ["period", "orders", "sales", "average"],
  taxes: ["GST", "PST", "tip"],
  goods: ["item", "unit", "sold", "orders", "amount"],
  costs: ["cost", "earned"],
  unit: { each: "件", box: "盒", bag: "袋", pack: "包", portion: "份", lb: "磅", kg: "公斤", g: "克", oz: "盎司" },
};

it("writes every month in order, including empty months", () => {
  const lines = periodsCsv(reportOf([row("2026-12-12")], "month", now), words).split("\r\n");
  expect(lines).toHaveLength(14);
  expect(lines[0]).toBe("\uFEFFperiod,orders,sales,average");
  expect(lines[1]).toBe("2026-01,0,0.00,0.00");
  expect(lines[12]).toBe("2026-12,2,1.01,0.51");
  expect(lines[13]).toBe("");
  expect(periodsCsv(reportOf([], "week", now), words)).toContain("2026-12-07,0,0.00,0.00\r\n");
});

it("reports quantities in the displayed weight unit", () => {
  const good = { name: "Tea", orders: 1, amount: 305 };
  expect(goodsCsv([
    { ...good, unit: "kg", qty: 1500 },
    { ...good, unit: "g", qty: 2500 },
    { ...good, unit: "oz", qty: 4000 },
  ], words)).toContain("Tea,公斤,1.5,1,3.05\r\nTea,克,250,1,3.05\r\nTea,盎司,4,1,3.05");
});

it("quotes fields and protects spreadsheet formulas without changing goods order", () => {
  const good = { unit: "bag", qty: 2000, orders: 1, amount: 305 } as const;
  expect(goodsCsv([
    { ...good, name: 'Tea, "A"', unit: "lb", qty: 1500 },
    { ...good, name: "=1+2" }, { ...good, name: " a\nb " },
  ], words)).toBe('\uFEFFitem,unit,sold,orders,amount\r\n"Tea, ""A""",磅,1.5,1,3.05\r\n' +
    "'=1+2,袋,2,1,3.05\r\n\" a\nb \",袋,2,1,3.05\r\n");
  for (const prefix of ["+", "-", "@", "\t", "\r"]) {
    expect(goodsCsv([{ ...good, name: prefix + "x" }], words)).toContain("'" + prefix + "x");
  }
});

it("赚了多少 (T151): what stays of each period and of them all, of the goods with a cost; nothing till one has", () => {
  const days: ReportDay[] = [{ ...row("2026-12-12"), sales: 5000, off: 300, refunded: 200 }, { ...row("2026-12-11"), sales: 900, off: 100, refunded: 0 }];
  expect(reportOf(days, "day", now)).not.toHaveProperty("earned");
  const costs = [{ day: "2026-12-12", sold: 4000, cost: 2500, lackSold: 1500 }, { day: "2026-12-10", sold: 0, cost: 0, lackSold: 700 }, { day: "2020-01-01", sold: 9, cost: 9, lackSold: 9 }];
  const report = reportOf(days, "day", now, costs, 2);
  // (a day whose goods have none says nothing, and its deals are nobody's loss)
  expect(report.earned).toEqual({ sold: 4000, cost: 2500, less: 500, lacks: 2, lackSold: 2200 });
  expect(report.periods.filter((one) => one.earned !== undefined).map((one) => [one.day, one.earned])).toEqual([["2026-12-12", 1000]]);
  // (a week's deals count once, however many of its days have sales)
  const week = reportOf(days, "week", now, [costs[0], { day: "2026-12-11", sold: 900, cost: 500, lackSold: 0 }]);
  expect(week.periods.at(-1)!.earned).toBe(1500 - 500 + 400 - 100);
});

it("puts what goods cost, and what stayed, in the file once one has a cost", () => {
  const goods = [{ name: "大米", unit: "bag" as const, qty: 2000, orders: 2, amount: 7600, known: { sold: 7600, cost: 5000 } }, { name: "饺子", unit: "bag" as const, qty: 1000, orders: 1, amount: 2200 }];
  expect(goodsCsv(goods, words).split("\r\n").slice(0, 3)).toEqual(["\uFEFFitem,unit,sold,orders,amount,cost,earned", "大米,袋,2,2,76.00,50.00,26.00", "饺子,袋,1,1,22.00,,"]);
  expect(goodsCsv([goods[1]], words).split("\r\n")[0]).toBe("\uFEFFitem,unit,sold,orders,amount");
});

it("代收的税和小费 (T195): with each period and in all, by quarter where it goes by month, and in the spreadsheet; nothing where none was charged", () => {
  const taxed = (day: string, sales: number, gst: number, pst = 0, tip = 0): ReportDay => ({ ...row(day), sales, taxes: { gst, pst, tip } });
  const days = [taxed("2026-12-12", 10_000, 500, 700, 150), row("2026-12-11"), taxed("2026-10-03", 4_000, 200), taxed("2026-09-30", 6_000, 300, 420), taxed("2026-07-01", 2_000, 100), taxed("2026-01-31", 1_000, 50), taxed("2025-12-31", 9_000, 450)];
  const month = reportOf(days, "month", now);
  expect(month.taxes).toEqual({ gst: 1_150, pst: 1_120, tip: 150 });
  expect(month.periods.at(-1)).toEqual({ day: "2026-12-01", sales: 10_101, orders: 4, taxes: { gst: 500, pst: 700, tip: 150 } });
  expect(quartersOf(month).map(({ year, quarter, sales, taxes: { gst, pst, tip }, now: soFar }) => [year, quarter, sales, gst, pst, tip, soFar])).toEqual([
    [2026, 4, 14_101, 700, 700, 150, true],
    [2026, 3, 8_000, 400, 420, 0, false],
    [2026, 2, 0, 0, 0, 0, false],
    [2026, 1, 1_000, 50, 0, 0, false],
  ]);
  const lines = periodsCsv(month, words).split("\r\n");
  expect([lines[0], lines[9], lines[12]]).toEqual(["\uFEFFperiod,orders,sales,average,GST,PST,tip", "2026-09,2,60.00,30.00,3.00,4.20,0.00", "2026-12,4,101.01,25.25,5.00,7.00,1.50"]);
  // (in February the first months shown are the end of a quarter whose start isn't: that one's left out)
  expect(quartersOf(reportOf([], "month", vancouverTime("2027-02-10", 9 * 60))).map(({ year, quarter, now: soFar }) => [year, quarter, soFar])).toEqual([[2027, 1, true], [2026, 4, false], [2026, 3, false], [2026, 2, false]]);
  expect(quartersOf(reportOf(days, "week", now))).toEqual([]);
  expect(reportOf([row("2026-12-12")], "month", now)).not.toHaveProperty("taxes");
});
