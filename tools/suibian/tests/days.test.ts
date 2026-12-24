import assert from "node:assert/strict";
import { test } from "node:test";
import { HOLIDAYS, PLAN_DAYS, dayOf, daysSaid, holidayOn, readLine, vancouverDay, vancouverMs } from "../src/engine";

// A Tuesday afternoon, three days before Christmas.
const NOW = vancouverMs({ y: 2026, m: 12, d: 22 }, 14 * 60 + 10);
const day = (line: string, now = NOW) => dayOf(daysSaid(line, now));

test("a date in a line, however it's written", () => {
  for (const line of ["25号晚上", "12月25号", "12月25日", "十二月二十五号", "廿五号", "12/25 7pm", "25/12", "12.25晚上", "2026-12-25", "dec 25 7pm", "december 25th", "25 dec", "the 25th", "friday the 25th", "圣诞节吃什么", "christmas dinner", "大后天", "三天后", "in 3 days", "这周五"]) {
    assert.equal(day(line), 3, line);
  }
  for (const [line, d] of [["平安夜", 2], ["boxing day", 4], ["跨年", 9], ["nye", 9], ["31号", 9], ["元旦早上", 10], ["1月1号", 10], ["jan 1", 10], ["5号", 14], ["下个月5号", 14], ["下周三", 8], ["下下周三", 15], ["周三", 1], ["next friday", 10], ["the day after tomorrow", 2], ["tmr 7", 1], ["2027-01-03", 12]] as const) {
    assert.equal(day(line), d, line);
  }
});

test("numbers that aren't a day", () => {
  for (const line of ["3号路", "8号店", "5号桌", "24/7", "一日三餐", "2月30号", "上周三那家", "sun sui wah", "may 5 people", "6个人", "圣诞聚餐", "圣诞假期"]) assert.equal(day(line), undefined, line);
});

test("a date before a weekday before a holiday; 今晚 is tonight whatever else is said", () => {
  assert.equal(day("christmas party friday"), 3);
  assert.equal(day("元旦那周的6号"), 15);
  assert.equal(day("今天订圣诞节的位子"), 3);
  assert.equal(day("今晚吃圣诞大餐"), 0);
  // The last day of a month, and one the next month doesn't have.
  assert.equal(day("31号", vancouverMs({ y: 2026, m: 11, d: 30 }, 600)), 31);
  assert.equal(day("1月1号", vancouverMs({ y: 2026, m: 1, d: 1 }, 600)), 0);
});

test("a day too far ahead is said to be, not taken for tonight", () => {
  for (const line of ["情人节 牛排", "年夜饭 列治文", "2月14号晚上7点", "june 1"]) {
    const i = readLine(line, NOW);
    assert.equal(i.far, true, line);
    assert.equal(i.day, undefined, line);
  }
  assert.equal(readLine("1月18号", NOW).day, PLAN_DAYS - 1);
  assert.equal(readLine("1月19号", NOW).far, true);
});

test("holidays fall on the right days", () => {
  const on = (en: string, y: number) => HOLIDAYS.find((h) => h.en === en)!.on(y);
  assert.deepEqual([on("Easter", 2026), on("Easter", 2027), on("Easter", 2030)], [[4, 5], [3, 28], [4, 21]]);
  assert.deepEqual([on("Thanksgiving", 2026), on("Thanksgiving", 2027)], [[10, 12], [10, 11]]);
  assert.deepEqual([on("Victoria Day", 2026), on("Victoria Day", 2027), on("Victoria Day", 2030)], [[5, 18], [5, 24], [5, 20]]);
  assert.deepEqual([on("Family Day", 2027), on("B.C. Day", 2027), on("Labour Day", 2027)], [[2, 15], [8, 2], [9, 6]]);
  assert.deepEqual([on("Mother's Day", 2027), on("Father's Day", 2027)], [[5, 9], [6, 20]]);
  assert.equal(holidayOn({ y: 2026, m: 12, d: 25 })?.zh, "圣诞节");
  assert.equal(holidayOn({ y: 2026, m: 12, d: 22 }), undefined);
});

// The new moon that begins those two years comes minutes from midnight in Beijing (23:56 on 6 February 2027, 00:08 on
// 3 February 2030), and the computer's calendar puts it a day off. The Hong Kong Observatory's tables have the date.
const BY_MIDNIGHT = new Set([2027, 2030]);

test("the lunar holidays agree with the computer's Chinese calendar, for at least two more years", () => {
  const chinese = new Intl.DateTimeFormat("en-u-ca-chinese", { month: "numeric", day: "numeric", timeZone: "UTC" });
  const lunar: [string, string][] = [["Lunar New Year", "1/1"], ["Lantern Festival", "1/15"], ["Dragon Boat Festival", "5/5"], ["Qixi", "7/7"], ["Mid-Autumn Festival", "8/15"]];
  for (let y = 2026; y <= new Date().getUTCFullYear() + 2; y++) {
    for (const [en, date] of lunar) {
      const at = HOLIDAYS.find((h) => h.en === en)!.on(y);
      assert.ok(at, `${en} ${y}: add a year to LUNAR in days.ts`);
      const said = [-1, 0, 1].filter((k) => {
        const parts = Object.fromEntries(chinese.formatToParts(Date.UTC(y, at[0] - 1, at[1] + k)).map((p) => [p.type, p.value]));
        return `${parts.month}/${parts.day}` === date;
      });
      assert.ok(said[0] === 0 || (BY_MIDNIGHT.has(y) && said.length === 1 && /New Year|Lantern/.test(en)), `${en} ${y}: ${at.join("/")}`);
    }
    const eve = HOLIDAYS.find((h) => h.en === "Lunar New Year's Eve")!.on(y)!;
    const first = HOLIDAYS.find((h) => h.en === "Lunar New Year")!.on(y)!;
    assert.equal(Date.UTC(y, first[0] - 1, first[1]) - Date.UTC(y, eve[0] - 1, eve[1]), 86_400_000, `除夕 ${y}`);
  }
});

test("a day is counted in Vancouver", () => {
  // Already the 23rd in UTC.
  const evening = Date.parse("2026-12-23T03:00:00Z");
  assert.equal(vancouverDay(evening).d, 22);
  assert.equal(day("23号", evening), 1);
});
