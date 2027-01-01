// The times a question or a search can name (when.ts). Nothing here is anyone's.
import assert from "node:assert/strict";
import { test } from "node:test";
import { before, covers, endAt, numberOf, readWritten, whenAt, whenOf, written } from "../src/app/when";

// a Monday
const today = "2026-12-21";
const span = (text: string, day = today): string | undefined => {
  const when = whenOf(text, day);
  return when && `${when.from}..${when.to}`;
};

test("days, weeks from Monday, months, quarters and years, in both languages", () => {
  for (const [range, ...said] of [
    ["2026-12-21..2026-12-21", "今天", "today"], ["2026-12-20..2026-12-20", "昨天", "yesterday"], ["2026-12-19..2026-12-19", "前天", "the day before yesterday"],
    ["2026-12-21..2026-12-27", "这周", "本周", "这个星期", "这礼拜", "this week"], ["2026-12-14..2026-12-20", "上周", "上个星期", "上礼拜", "last week"], ["2026-12-07..2026-12-13", "上上周", "the week before last"],
    ["2026-12-01..2026-12-31", "这个月", "本月", "今个月", "this month"], ["2026-11-01..2026-11-30", "上个月", "上月", "last month", "11月", "11 月", "十一月", "november", "nov"],
    ["2026-10-01..2026-10-31", "上上个月", "10月份", "the month before last", "october 2026", "2026年10月"],
    ["2026-10-01..2026-12-31", "这个季度", "this quarter"], ["2026-07-01..2026-09-30", "上季度", "last quarter"],
    ["2026-01-01..2026-12-31", "今年", "今年以来", "this year", "year to date", "2026年"], ["2025-01-01..2025-12-31", "去年", "last year", "2025年"],
    ["2026-07-01..2026-12-31", "下半年"], ["2026-01-01..2026-06-30", "上半年"],
  ] as const) for (const text of said) assert.equal(span(text), range, text);
});

test("the last so many days, weeks, months and years end today", () => {
  for (const [range, ...said] of [
    ["2026-11-22..2026-12-21", "最近", "过去30天", "最近三十天", "last 30 days", "the past 30 days", "recently"],
    ["2026-12-15..2026-12-21", "最近一周", "过去7天", "近七天", "最近几天", "past week", "last 7 days", "over the last seven days"],
    ["2026-09-22..2026-12-21", "最近三个月", "近3个月", "过去的三个月", "最近几个月", "last 3 months", "the past three months", "last few months"],
    ["2026-06-22..2026-12-21", "最近半年", "过去6个月", "the last six months"], ["2025-12-22..2026-12-21", "最近一年", "过去一年", "past year", "last 12 months"],
    ["2026-12-07..2026-12-21", "最近半个月", "过去十五天"], ["2026-12-08..2026-12-21", "最近两周", "last couple of weeks"],
  ] as const) for (const text of said) assert.equal(span(text), range, text);
});

test("a named day, a stretch of months, and since a month", () => {
  for (const [range, ...said] of [
    ["2026-12-05..2026-12-05", "12月5号", "12月5日", "12 月 5 日", "december 5", "dec 5th", "5 december", "5号", "the 5th"],
    ["2025-12-25..2025-12-25", "12月25号", "dec 25"], ["2026-11-25..2026-11-25", "25号"],
    ["2026-10-01..2026-12-31", "10月到12月", "从10月到12月", "10月-12月", "october to december", "from october to december", "between october and december"], ["2025-11-01..2026-02-28", "11月到2月", "from november to february"],
    ["2026-11-22..2026-12-05", "11 月 22 日到 12 月 5 日", "11月22号到12月5号", "from november 22 to december 5", "between nov 22 and dec 5"], ["2025-12-25..2026-01-03", "12月25号到1月3号", "december 25 to january 3"],
    ["2026-10-01..2026-10-15", "10月1号到15号", "october 1 to 15", "from october 1st to 15th"], ["2026-10-03..2026-12-21", "10月3号到今天", "october 3 to today"],
    ["2025-03-01..2025-06-30", "2025年3月到6月", "from march 2025 to june"], ["2025-11-01..2026-02-28", "2025年11月到2月"], ["2025-03-01..2026-06-30", "from march 2025 to june 2026"],
    ["2025-01-01..2025-12-31", "in 2025"],
    ["2026-10-01..2026-12-21", "10月以来", "从10月开始", "since october"], ["2026-11-01..2026-12-21", "since last month"],
    ["2026-12-18..2026-12-18", "上周五", "last friday", "周五"], ["2026-12-20..2026-12-20", "上周日", "星期天", "sunday"],
    ["2026-12-19..2026-12-20", "这个周末", "上周末", "last weekend"],
  ] as const) for (const text of said) assert.equal(span(text), range, text);
  assert.equal(span("上周末", "2026-12-20"), "2026-12-12..2026-12-13", "on a Sunday, last weekend is the one before");
  // (two times beside each other are two, and one that is only near another is no end of it)
  for (const text of ["november and december", "上个月到这个月", "10月和12月", "2月30号到3月5号"]) assert.equal(span(text), undefined, text);
  assert.equal(span("2月30号"), undefined);
  assert.equal(span("13月"), undefined);
});

test("a named month is the latest there has been, and the month before crosses the year", () => {
  assert.equal(span("12月", "2026-01-03"), "2025-12-01..2025-12-31");
  assert.equal(span("上个月", "2026-01-31"), "2025-12-01..2025-12-31");
  assert.deepEqual(before(whenOf("上个月", today)!), { from: "2026-10-01", to: "2026-10-31", unit: "month", back: 2 });
  assert.deepEqual(before(whenOf("最近30天", today)!), { from: "2026-10-23", to: "2026-11-21" });
  assert.equal(whenOf("november", today)!.back, 1);
  assert.equal(whenOf("2025年11月", today)!.back, 13);
});

test("weekends and working days are days of whatever time is asked about", () => {
  const at = whenOf("周末", today)!, work = whenOf("weekdays", today)!;
  assert.deepEqual(["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"].map((d) => covers(at, d)), [false, true, true, false]);
  assert.deepEqual(["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"].map((d) => covers(work, d)), [true, false, false, true]);
});

test("the longest phrase is taken, and never the front of a longer word", () => {
  assert.deepEqual(whenAt("最近三个月花了多少", today)?.length, 5);
  assert.deepEqual(whenAt("last month's", today)?.length, 10);
  for (const text of ["marching", "decent", "maybe", "sundays off", "this monthly", "下雨", "周", "最", "1", "2026", "11-12", "in 20261"]) assert.equal(whenAt(text, today), undefined, text);
});

test("numbers in words, and a stretch of time written down and read back", () => {
  assert.deepEqual(["3", "三", "两", "十", "十二", "二十", "三十五", "twelve", "couple"].map(numberOf), [3, 3, 2, 10, 12, 20, 35, 12, 2]);
  for (const text of ["", "三五", "几", "many"]) assert.ok(Number.isNaN(numberOf(text)), text);
  for (const text of ["上个月", "周末", "last 30 days"]) {
    const { from, to, days } = whenOf(text, today)!;
    assert.deepEqual(readWritten(written({ from, to, days })), days ? { from, to, days } : { from, to });
  }
  assert.equal(readWritten("2026-12-01"), undefined);
});

test("a month or a day of a year that is said by where it stands", () => {
  for (const [range, ...said] of [
    ["2025-03-01..2025-03-31", "去年3月", "去年三月", "去年的3月份", "上年3月", "march last year", "march of last year"],
    ["2026-03-01..2026-03-31", "今年3月", "今年三月份", "march this year", "last march", "this march", "3月"],
    ["2024-03-01..2024-03-31", "前年3月", "march the year before last"],
    // (the month that is on is never the last one)
    ["2025-12-01..2025-12-31", "去年12月", "去年十二月", "last december", "december last year"], ["2026-12-01..2026-12-31", "今年12月", "this december", "12月"],
    ["2025-03-05..2025-03-05", "去年3月5号", "march 5 last year", "5 march last year"],
    ["2025-11-01..2026-01-31", "去年11月到今年1月", "去年11月到1月"], ["2025-09-01..2026-12-21", "去年9月以来", "since september last year"],
    ["2026-09-22..2026-12-21", "前三个月"],
  ] as const) for (const text of said) assert.equal(span(text), range, text);
  // in the first days of the next year
  for (const text of ["去年12月", "上个月", "12月", "last december", "december last year", "december"]) assert.equal(span(text, "2027-01-02"), "2026-12-01..2026-12-31", text);
  assert.equal(span("去年11月", "2027-01-02"), "2026-11-01..2026-11-30");
  assert.equal(endAt("去年12月底", today)?.day, "2025-12-31");
});
