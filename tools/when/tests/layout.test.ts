// The round-table design's rules (2026-12-21): what a title is about, how the days are laid out,
// and the days a new gathering starts with. Run with `npx tsx --test tests/layout.test.ts`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIVITIES, activityOf, activityTitle, dishOf } from "../src/engine/activity";
import { COLUMNS, columnsOf, gridBlocks, widest } from "../src/engine/blocks";
import { calendarWeeks, dayPicks, pickOf } from "../src/engine/picks";
import { daysRange, slotOver } from "../src/engine/slots";
import { addDays, instant, weekday } from "../src/engine/time";

const run = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));

test("every dish on the turntable is what its own title is about, in both languages", () => {
  assert.equal(ACTIVITIES.length, 13);
  assert.equal(new Set(ACTIVITIES).size, 13);
  for (const activity of ACTIVITIES) {
    if (activity === "own") continue;
    assert.equal(activityOf(activityTitle(activity, "zh")), activity);
    assert.equal(activityOf(activityTitle(activity, "en")), activity);
  }
  assert.equal(activityTitle("own", "zh"), "");
});

test("titles as people write them", () => {
  const said: Record<string, string[]> = {
    hotpot: ["周六吃火锅", "小龙坎火锅局", "hotpot @ mine", "Shabu night"],
    birthday: ["小李生日聚餐", "May's birthday dinner", "妈妈生日唱K"],
    karaoke: ["唱K喝酒", "周五KTV", "Karaoke & drinks"],
    games: ["狼人杀", "来我家打麻将", "Board game night", "剧本杀 6 缺 2"],
    hike: ["下周末去徒步", "Whistler 滑雪", "Picnic at Kits", "Tofino road trip"],
    movie: ["周日看电影", "movie night"],
    ball: ["12月20号前打羽毛球", "Pickleball", "一起去健身"],
    drinks: ["小酌", "Beers after work", "周五酒吧"],
    bbq: ["烤肉", "Backyard BBQ"],
    coffee: ["奶茶", "Coffee chat", "下午茶"],
    meal: ["年夜饭", "聚餐", "Dim sum", "包饺子", "Team lunch"],
    call: ["跟爸妈视频", "视频会议", "微信语音", "FaceTime with mum", "Zoom catch-up"],
    // (a video that's being made is no call)
    own: ["开会", "同学聚会", "Barbara's thing", "", "🎉", "周六拍视频", "一起剪个视频", "视频号拍摄"],
  };
  for (const [activity, titles] of Object.entries(said)) for (const title of titles) assert.equal(activityOf(title), activity, title);
  // a call between places has the phone when its title says nothing, and its title's dish when it does
  assert.equal(dishOf({ title: "跟爸妈聊天", places: ["vancouver", "china"] }), "call");
  assert.equal(dishOf({ title: "线上狼人杀", places: ["vancouver", "china"] }), "games");
  assert.equal(dishOf({ title: "同学聚会" }), "own");
  assert.equal(dishOf({ title: "同学聚会", places: [] }), "own");
});

test("a weekend, and a few days, are one block in order", () => {
  assert.deepEqual(gridBlocks([]), []);
  assert.deepEqual(gridBlocks(["2026-12-26", "2026-12-27"]), [[["2026-12-26", "2026-12-27"]]]);
  assert.deepEqual(gridBlocks(run("2026-12-21", 7)), [[run("2026-12-21", 7)]]);
  // Tuesday, Thursday, Saturday of one week stay together
  assert.deepEqual(gridBlocks(["2026-12-22", "2026-12-24", "2026-12-26"]), [[["2026-12-22", "2026-12-24", "2026-12-26"]]]);
});

test("two weekends stand apart in one block", () => {
  assert.deepEqual(gridBlocks(["2026-12-26", "2026-12-27", "2027-01-02", "2027-01-03"]), [
    [
      ["2026-12-26", "2026-12-27"],
      ["2027-01-02", "2027-01-03"],
    ],
  ]);
});

test("two weeks from any day are two blocks of seven, each weekday in its own column", () => {
  for (let i = 0; i < 7; i++) {
    const days = run(addDays("2026-12-21", i), 14);
    const blocks = gridBlocks(days);
    assert.equal(blocks.length, 2);
    for (const block of blocks) assert.equal(columnsOf(block).length, 7);
    columnsOf(blocks[0]).forEach((day, column) => assert.equal(weekday(day!), weekday(columnsOf(blocks[1])[column]!)));
    assert.deepEqual(blocks.flatMap(columnsOf), days);
  }
});

test("every weekend for a month: a weekend to a group, three side by side", () => {
  const days = ["2026-12-26", "2026-12-27", "2027-01-02", "2027-01-03", "2027-01-09", "2027-01-10", "2027-01-16", "2027-01-17"];
  const blocks = gridBlocks(days);
  assert.deepEqual(blocks, [
    [days.slice(0, 2), days.slice(2, 4), days.slice(4, 6)],
    [days.slice(6, 8)],
  ]);
  assert.equal(widest(blocks), 6);
});

test("a month of weekends that starts on a Sunday keeps each Saturday beside its Sunday", () => {
  const days = ["2026-12-27", "2027-01-02", "2027-01-03", "2027-01-09", "2027-01-10", "2027-01-16", "2027-01-17", "2027-01-23"];
  const blocks = gridBlocks(days);
  assert.deepEqual(blocks[0][0], [null, "2026-12-27"]);
  assert.deepEqual(blocks[0][1], ["2027-01-02", "2027-01-03"]);
  assert.deepEqual(blocks[1][1], ["2027-01-23", null]);
});

test("whatever is asked, every day is there once, in order, on seven columns at most", () => {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let round = 0; round < 300; round++) {
    const share = rand();
    const days = run(addDays("2026-12-21", Math.floor(rand() * 9)), 57).filter(() => rand() < share).slice(0, 31);
    const blocks = gridBlocks(days);
    assert.deepEqual(blocks.flatMap((block) => columnsOf(block).filter((day): day is string => day !== null)), days);
    for (const block of blocks) {
      assert.ok(columnsOf(block).length <= COLUMNS);
      assert.ok(block.every((group) => group.some(Boolean)), "no group is empty");
    }
  }
});

test("a new gathering starts with this weekend; on a Sunday, with the next one", () => {
  const monday = dayPicks("2026-12-21");
  assert.deepEqual(monday.map((pick) => pick.kind), ["weekend", "nextWeekend", "twoWeeks"]);
  assert.deepEqual(monday[0].days, ["2026-12-26", "2026-12-27"]);
  assert.deepEqual(monday[1].days, ["2027-01-02", "2027-01-03"]);
  assert.deepEqual(monday[2].days, run("2026-12-21", 14));
  assert.deepEqual(dayPicks("2026-12-26")[0].days, ["2026-12-26", "2026-12-27"], "a Saturday is part of its own weekend");
  const sunday = dayPicks("2026-12-27");
  assert.deepEqual(sunday.map((pick) => pick.kind), ["nextWeekend", "weekendAfter", "twoWeeks"]);
  assert.deepEqual(sunday[0].days, ["2027-01-02", "2027-01-03"]);
});

test("the quick choice that is on is the one with exactly those days", () => {
  const picks = dayPicks("2026-12-21");
  assert.equal(pickOf(picks, new Set(["2026-12-27", "2026-12-26"]))?.kind, "weekend");
  assert.equal(pickOf(picks, new Set(["2026-12-26"])), undefined);
  assert.equal(pickOf(picks, new Set(["2026-12-26", "2026-12-28"])), undefined);
});

test("the calendar runs in whole weeks from Monday and reaches as far as asked", () => {
  assert.deepEqual(calendarWeeks("2026-12-21", 13).map((week) => week[0]), ["2026-12-21", "2026-12-28"]);
  const friday = calendarWeeks("2026-12-25", 13);
  assert.deepEqual(friday.map((week) => week[0]), ["2026-12-21", "2026-12-28", "2027-01-04"]);
  for (const week of friday) assert.equal(weekday(week[0]), 1);
});

test("a time that has gone by", () => {
  const at = (hour: number, minute = 0) => instant("2026-12-26", hour, minute);
  assert.equal(slotOver("2026-12-26", "morning", "periods", at(10, 59)), false);
  assert.equal(slotOver("2026-12-26", "morning", "periods", at(11)), true);
  assert.equal(slotOver("2026-12-26", "eve", "periods", at(23, 58)), false);
  assert.equal(slotOver("2026-12-26", "eve", "periods", at(23, 59)), true);
  assert.equal(slotOver("2026-12-26", "am", "half", at(12)), true);
  assert.equal(slotOver("2026-12-26", "day", "day", at(23, 59)), false);
  assert.equal(slotOver("2026-12-26", "day", "day", at(24)), true);
});

test("from one day to another, the month said once when it is the same", () => {
  assert.equal(daysRange("2026-12-26", "2026-12-27", "zh"), "12月26日到27日");
  assert.equal(daysRange("2026-12-21", "2027-01-03", "zh"), "12月21日到1月3日");
  assert.equal(daysRange("2026-12-26", "2026-12-26", "zh"), "12月26日");
  assert.equal(daysRange("2026-12-26", "2026-12-27", "en"), "Dec 26–27");
  assert.equal(daysRange("2026-12-21", "2027-01-03", "en"), "Dec 21 – Jan 3");
});
