// 一句话填: reading a sentence about when someone is free (src/engine/sentence.ts).
// Run with `npx tsx --test tests/sentence.test.ts`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyReading, daysSaid, heardLine, readSentence, sayDays, type SentenceContext } from "../src/engine/sentence";
import { addDays } from "../src/engine/time";
import type { Answers, Times } from "../src/engine/types";

// Wednesday 2 December 2026 to Tuesday the 15th: two weekends, two Wednesdays
const days = Array.from({ length: 14 }, (_, i) => addDays("2026-12-02", i));
const ctx: SentenceContext = { days, grain: "periods", today: "2026-12-02" };
const WEEKENDS = ["2026-12-05", "2026-12-06", "2026-12-12", "2026-12-13"];
const WEEKDAYS = days.filter((d) => !WEEKENDS.includes(d));
const DAYTIME = ["morning", "noon", "afternoon", "eve"];
const slots = (on: readonly string[], parts: readonly string[]) => on.flatMap((d) => parts.map((p) => `${d}:${p}`)).sort();
const marked = (answers: Answers, as: 1 | 2) =>
  Object.keys(answers)
    .filter((k) => answers[k] === as)
    .sort();
const fill = (text: string, answers: Answers = {}, times: Times = {}, on: SentenceContext = ctx) => applyReading(readSentence(text, on), on, answers, times);
const lines = (text: string, lang: "zh" | "en" = "zh", on: SentenceContext = ctx) => readSentence(text, on).heard.map((h) => `${h.said} ${heardLine(h, on, lang)}`);

test("周末都行，工作日晚上可以，周三不行", () => {
  const { answers } = fill("周末都行，工作日晚上可以，周三不行");
  const wednesdays = ["2026-12-02", "2026-12-09"];
  assert.deepEqual(
    marked(answers, 2),
    [
      ...slots(WEEKENDS, DAYTIME),
      ...slots(
        WEEKDAYS.filter((d) => !wednesdays.includes(d)),
        ["eve"],
      ),
    ].sort(),
  );
  assert.deepEqual(marked(answers, 1), []);
  assert.deepEqual(lines("周末都行，工作日晚上可以，周三不行"), ["yes 周末", "yes 工作日 晚上", "no 周三"]);
});

test("the same in English, with the 'not' before the day", () => {
  const zh = fill("周末都行，工作日晚上可以，周三不行").answers;
  assert.deepEqual(fill("Weekends work, weekday evenings too, but not Wednesday.").answers, zh);
  assert.deepEqual(lines("Weekends work, weekday evenings too, but not Wednesday.", "en"), ["yes weekends", "yes weekdays, evening", "no Wed"]);
  assert.deepEqual(fill("free after 6pm on weekdays").answers, Object.fromEntries(slots(WEEKDAYS, ["eve"]).map((k) => [k, 2])));
});

test("除了…都行, …除外, only, anything", () => {
  const notWed = days.filter((d) => d !== "2026-12-02" && d !== "2026-12-09");
  assert.deepEqual(marked(fill("除了周三都行").answers, 2), slots(notWed, DAYTIME));
  assert.deepEqual(marked(fill("周三除外，都可以").answers, 2), slots(notWed, DAYTIME));
  assert.deepEqual(lines("除了周三都行"), ["yes 每天（周三除外）"]);
  assert.equal(marked(fill("随时").answers, 2).length, 14 * 4);
  assert.equal(marked(fill("都行").answers, 2).length, 14 * 4);
  // 只有 starts from nothing; without it, what was there stays
  const before: Answers = { "2026-12-03:noon": 2 };
  assert.deepEqual(marked(fill("只有周六下午和周日晚上有空", before).answers, 2), [...slots(["2026-12-05", "2026-12-12"], ["afternoon"]), ...slots(["2026-12-06", "2026-12-13"], ["eve"])].sort());
  assert.deepEqual(
    marked(fill("周六下午和周日晚上有空", before).answers, 2),
    ["2026-12-03:noon", ...slots(["2026-12-05", "2026-12-12"], ["afternoon"]), ...slots(["2026-12-06", "2026-12-13"], ["eve"])].sort(),
  );
});

test("days by name, by date, and from today", () => {
  assert.deepEqual(fill("下周五晚上可能可以").answers, { "2026-12-11:eve": 1 });
  assert.deepEqual(lines("下周五晚上可能可以"), ["maybe 12月11日周五 晚上"]);
  assert.deepEqual(fill("今晚").answers, { "2026-12-02:eve": 2 });
  assert.deepEqual(fill("明天晚上没空", { "2026-12-03:eve": 2, "2026-12-03:noon": 2 }).answers, { "2026-12-03:noon": 2 });
  assert.deepEqual(fill("12月5号下午").answers, { "2026-12-05:afternoon": 2 });
  assert.deepEqual(marked(fill("5号到8号晚上").answers, 2), slots(["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08"], ["eve"]));
  assert.deepEqual(lines("5号到8号晚上"), ["yes 12月5日到12月8日 晚上"]);
  assert.deepEqual(marked(fill("周一三五晚上").answers, 2), slots(["2026-12-02", "2026-12-04", "2026-12-07", "2026-12-09", "2026-12-11", "2026-12-14"], ["eve"]));
  assert.deepEqual(
    marked(fill("周一到周四白天可以调").answers, 1),
    slots(["2026-12-02", "2026-12-03", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-14", "2026-12-15"], ["morning", "noon", "afternoon"]),
  );
  assert.deepEqual(lines("周一到周四白天可以调"), ["maybe 周一到周四 早上、中午、下午"]);
  assert.deepEqual(marked(fill("Dec 12-13 all day").answers, 2), slots(["2026-12-12", "2026-12-13"], DAYTIME));
  // a day the gathering doesn't ask about: said back, nothing filled
  assert.deepEqual(fill("12月20号可以").answers, {});
  assert.deepEqual(lines("12月20号可以"), ["yes （不在这次的日子里）"]);
});

test("hours: the part of a slot they give, kept as its time", () => {
  const after8 = fill("8点以后可以");
  assert.deepEqual(marked(after8.answers, 2), slots(days, ["eve"]));
  assert.deepEqual(after8.times["2026-12-04:eve"], [1200, 1439]);
  assert.deepEqual(lines("8点以后可以"), ["yes 每天 20:00 以后"]);
  // each language says it by its own clock
  assert.match(lines("Friday after 7pm works", "en")[0], /^yes Fri.*, after 7 pm$/);
  assert.match(lines("Friday 7pm to 10pm works", "en")[0], /, 7–10 pm$/);
  assert.match(lines("周五晚上7点到10点可以")[0], /19:00–22:00$/);
  assert.deepEqual(fill("周五晚上7点到10点可以").times, { "2026-12-04:eve": [1140, 1320], "2026-12-11:eve": [1140, 1320] });
  // 3 in the afternoon on: some of 下午 and all of 晚上
  const three = fill("周六下午3点以后");
  assert.deepEqual(marked(three.answers, 2), slots(["2026-12-05", "2026-12-12"], ["afternoon", "eve"]));
  assert.deepEqual(three.times, { "2026-12-05:afternoon": [900, 1080], "2026-12-12:afternoon": [900, 1080] });
  // before 10: the morning, not the small hours
  assert.deepEqual(fill("周日10点以前").times, { "2026-12-06:morning": [360, 600], "2026-12-13:morning": [360, 600] });
  assert.deepEqual(marked(fill("周六凌晨也行").answers, 2), slots(["2026-12-05", "2026-12-12"], ["dawn"]));
});

test("a clause without a how waits for the next; later clauses win", () => {
  assert.deepEqual(marked(fill("周末，周三不行").answers, 2), slots(WEEKENDS, DAYTIME));
  // the clause waiting comes first, so "not Wednesday" still holds
  assert.equal(fill("每天，周三不行").answers["2026-12-02:eve"], undefined);
  assert.equal(marked(fill("每天，周三不行").answers, 2).length, 12 * 4);
  assert.deepEqual(marked(fill("周末全天，工作日晚上，都可以").answers, 2), [...slots(WEEKENDS, DAYTIME), ...slots(WEEKDAYS, ["eve"])].sort());
  // a "how" right after another adds nothing: 不能来 isn't followed by "everything free"
  assert.deepEqual(fill("周三不能来").answers, {});
  assert.deepEqual(fill("not wednesday").answers, {});
  assert.deepEqual(fill("周三不行", { "2026-12-02:eve": 2, "2026-12-03:eve": 2 }).answers, { "2026-12-03:eve": 2 });
});

test("words it doesn't know are passed over; nothing known, nothing heard", () => {
  assert.deepEqual(readSentence("哈哈哈，看你们", ctx).heard, []);
  assert.deepEqual(readSentence("", ctx).heard, []);
  // "can" isn't "candy", "sun" isn't "sunny"
  assert.deepEqual(readSentence("candy is sunny", ctx).heard, []);
  assert.deepEqual(fill("我觉得周六晚上应该可以吧").answers, { "2026-12-05:eve": 2, "2026-12-12:eve": 2 });
});

test("asked by the day, or by the half day", () => {
  const byDay: SentenceContext = { ...ctx, grain: "day" };
  assert.deepEqual(
    marked(fill("周末都行，周三晚上不行", {}, {}, byDay).answers, 2),
    WEEKENDS.map((d) => `${d}:day`),
  );
  assert.deepEqual(lines("周六晚上", "zh", byDay), ["yes 周六"]);
  const byHalf: SentenceContext = { ...ctx, grain: "half" };
  assert.deepEqual(marked(fill("周六上午可以", {}, {}, byHalf).answers, 2), ["2026-12-05:am", "2026-12-12:am"]);
  assert.deepEqual(marked(fill("周日8点以后", {}, {}, byHalf).answers, 2), ["2026-12-06:eve", "2026-12-13:eve"]);
  assert.deepEqual(fill("周日8点以后", {}, {}, byHalf).times, {});
});

test("a weekday next to an hour: 周日10点以前, 周一三点以后", () => {
  assert.deepEqual(fill("周日10点以前").times, { "2026-12-06:morning": [360, 600], "2026-12-13:morning": [360, 600] });
  assert.deepEqual(marked(fill("周一三点以后").answers, 2), slots(["2026-12-07", "2026-12-14"], ["afternoon", "eve"]));
  assert.deepEqual(marked(fill("周1、3晚上").answers, 2), slots(["2026-12-02", "2026-12-07", "2026-12-09", "2026-12-14"], ["eve"]));
});

test("除了 after what it takes from, or before", () => {
  const notSun = days.filter((d) => d !== "2026-12-06" && d !== "2026-12-13");
  assert.deepEqual(marked(fill("全天都行除了周日").answers, 2), slots(notSun, DAYTIME));
  assert.deepEqual(marked(fill("全天都行，除了周日").answers, 2), slots(notSun, DAYTIME));
  assert.deepEqual(lines("全天都行，除了周日"), ["yes 每天 全天（周日除外）"]);
  assert.deepEqual(
    marked(fill("除了下周二，其他晚上都行").answers, 2),
    slots(
      days.filter((d) => d !== "2026-12-08"),
      ["eve"],
    ),
  );
  assert.deepEqual(
    marked(fill("除了周三，其他都行").answers, 2),
    slots(
      days.filter((d) => d !== "2026-12-02" && d !== "2026-12-09"),
      DAYTIME,
    ),
  );
  assert.deepEqual(marked(fill("everything works except sunday").answers, 2), slots(notSun, DAYTIME));
  assert.deepEqual(marked(fill("除了周日").answers, 2), slots(notSun, DAYTIME));
});

test("a date with 前 or 以后 runs to the first or last day", () => {
  assert.deepEqual(
    marked(fill("12月10号以后都行").answers, 2),
    slots(
      days.filter((d) => d >= "2026-12-10"),
      DAYTIME,
    ),
  );
  assert.deepEqual(marked(fill("5号前晚上可以").answers, 2), slots(["2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"], ["eve"]));
  assert.deepEqual(marked(fill("after Dec 13").answers, 2), slots(["2026-12-13", "2026-12-14", "2026-12-15"], DAYTIME));
  assert.deepEqual(lines("12月10号以后都行"), ["yes 12月10日到12月15日"]);
});

test("the days a title names, to ask about just those", () => {
  // the next eight weeks from Thursday 3 December, as the page that makes a gathering offers
  const ahead: SentenceContext = { days: Array.from({ length: 56 }, (_, i) => addDays("2026-12-03", i)), grain: "day", today: "2026-12-03" };
  assert.deepEqual(daysSaid("下周末去徒步", ahead), ["2026-12-12", "2026-12-13"]);
  assert.deepEqual(daysSaid("这周五或周六晚上唱K", ahead), ["2026-12-04", "2026-12-05"]);
  assert.deepEqual(
    daysSaid("12月20号前打羽毛球", ahead),
    ahead.days.filter((d) => d <= "2026-12-20"),
  );
  assert.equal(daysSaid("周五火锅局", ahead).length, 8);
  assert.deepEqual(daysSaid("Hike next weekend", ahead), ["2026-12-12", "2026-12-13"]);
  assert.deepEqual(
    daysSaid("badminton before Dec 20", ahead),
    ahead.days.filter((d) => d <= "2026-12-20"),
  );
  // no days named: nothing to offer
  assert.deepEqual(daysSaid("吃火锅", ahead), []);
  assert.deepEqual(daysSaid("晚上吃饭", ahead), []);
  assert.deepEqual(daysSaid("随时都行", ahead), []);
  assert.equal(sayDays(["2026-12-12", "2026-12-13"], ahead, "zh"), "12月12日周六、12月13日周日");
  assert.equal(sayDays(["2026-12-12", "2026-12-13"], ahead, "en"), "Sat Dec 12, Sun Dec 13");
});

test("这周五或周六: the week said once goes for both", () => {
  assert.deepEqual(marked(fill("这周五或周六晚上可以").answers, 2), slots(["2026-12-04", "2026-12-05"], ["eve"]));
  assert.deepEqual(marked(fill("下周一和周三").answers, 2), slots(["2026-12-07", "2026-12-09"], DAYTIME));
  assert.deepEqual(marked(fill("this fri or sat").answers, 2), slots(["2026-12-04", "2026-12-05"], DAYTIME));
  // a weekday with words between is every week's again
  assert.deepEqual(marked(fill("这周五可以，周六晚上也行").answers, 2), [...slots(["2026-12-04"], DAYTIME), ...slots(["2026-12-05", "2026-12-12"], ["eve"])].sort());
});
