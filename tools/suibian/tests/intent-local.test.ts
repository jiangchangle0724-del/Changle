import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { isCuisineName, CUISINES, MENU, NEIGHBOURHOODS, NO_LIMITS, cleanIntent, cleanWords, intentAt, readLine, vancouverMs, type Intent } from "../src/engine";

const NOW = vancouverMs({ y: 2026, m: 12, d: 12 }, 9 * 60);
type Fixture = { text: string; expect: Partial<Record<keyof Intent, unknown>> & { halal?: boolean }; local?: boolean };
const fixtures: Fixture[] = readFileSync(new URL("./fixtures/intent-lines.jsonl", import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line));

for (const fixture of fixtures.filter((f) => f.local !== false)) {
  test(`local intent: ${fixture.text}`, () => {
    const got = readLine(fixture.text, NOW);
    const expected = cleanIntent(fixture.expect);
    for (const field of ["occasion", "hood", "range", "near"] as const) assert.equal(got[field], expected[field], field);
    assert.equal(!!got.limits?.halal, !!fixture.expect.halal, "halal");
    assert.deepEqual(new Set(got.likes), new Set(expected.likes));
    assert.deepEqual(new Set(got.bans), new Set(expected.bans));
    if ("words" in fixture.expect) assert.equal(got.words, expected.words, "words");
    assert.equal(intentAt(got, NOW), intentAt(expected, NOW));
    assert.deepEqual(cleanIntent(got), got);
  });
}

// Nine hundred things people say here, read on Tuesday 22 December 2026 at 14:10 and each looked over by eye that
// day: dates and holidays, prices, what someone can't eat (never to be looked for), traditional characters and
// Cantonese, places we don't know, what people say about a place that is no food (有面子, "quiet place to talk"). The whole answer is compared, so nothing may creep in either.
const TUESDAY = vancouverMs({ y: 2026, m: 12, d: 22 }, 14 * 60 + 10);
const december = readFileSync(new URL("./fixtures/intent-lines-december.jsonl", import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line) as { text: string; intent: Record<string, unknown> });

test(`local intent: ${december.length} lines, a Tuesday in December`, () => {
  for (const { text, intent } of december) {
    const { likes, limits, ...rest } = intent;
    const expected = {
      ...rest,
      ...(likes ? { likes: likes === "chinese" ? MENU.filter((c) => CUISINES[c].group === "chinese") : likes } : {}),
      ...(limits ? { limits: { ...NO_LIMITS, ...(limits as object) } } : {}),
    };
    const got = readLine(text, TUESDAY);
    assert.deepEqual(got, expected, text);
    assert.deepEqual(cleanIntent(got), got, `${text}: the same after the server has looked at it`);
  }
});

test("local intent: 今天 by itself is the next meal, and at a mealtime it's now", () => {
  const at = (h: number, m = 0) => readLine("今天吃什么", vancouverMs({ y: 2026, m: 12, d: 22 }, h * 60 + m));
  assert.deepEqual(at(9), { day: 0, minutes: 12 * 60 });
  assert.deepEqual(at(12), { any: true }, "noon: now, anywhere good");
  assert.deepEqual(at(15), { day: 0, minutes: 18 * 60 + 30 });
  assert.deepEqual(at(18, 10), { any: true });
  assert.deepEqual(readLine("今晚吃什么", vancouverMs({ y: 2026, m: 12, d: 22 }, 12 * 60)), { day: 0, minutes: 18 * 60 + 30 }, "tonight is tonight");
});

test("local intent: all menu names and neighbourhoods are read from the engine", () => {
  for (const c of MENU) {
    for (const name of [CUISINES[c].zh, CUISINES[c].en]) assert.ok(readLine(name, NOW).likes?.includes(c), name);
  }
  for (const n of NEIGHBOURHOODS) {
    for (const name of [n.zh, n.en]) assert.equal(readLine(name, NOW).hood, n.en, name);
  }
});

test("local intent: aliases use whole English words and longer overlapping names", () => {
  assert.deepEqual(readLine("KOREAN BBQ 兰州拉面 意面 饺子 烧烤", NOW).likes, ["kbbq", "noodles", "italian", "northern", "chinese_bbq"], "饺子: a noodle and dumpling house, or a northern place");
  assert.deepEqual(readLine("phone update salmon overdrive 18 min", NOW), {});
  assert.deepEqual(readLine("korean bbq and korean, ramen and 兰州拉面", NOW).likes, ["kbbq", "korean", "ramen", "noodles"]);
});

test("local intent: Vancouver weekdays, the first of several, and the weeks after this one", () => {
  for (const [line, day] of [["周六", 0], ["星期日", 1], ["礼拜五", 6], ["这周三", 4], ["本周一", 2], ["下周三", 4], ["下周五", 6], ["MONDAY", 2], ["sun", 1]] as const) {
    assert.equal(readLine(line, NOW).day, day, line);
  }
  assert.deepEqual(readLine("今天明天中午都行", NOW), { day: 0, minutes: 720 });
  assert.deepEqual(readLine("下周六晚上7点", NOW), { day: 7, minutes: 1140 });
  assert.equal(readLine("今晚明天", NOW).day, 0);
  assert.equal(readLine("今天晚上今天吃", NOW).day, 0);
  // UTC is already Sunday, but Vancouver is still Saturday.
  assert.equal(readLine("周日", Date.parse("2026-12-13T02:00:00Z")).day, 1);
  assert.equal(readLine("下周三", vancouverMs({ y: 2026, m: 12, d: 13 }, 9 * 60)).day, 3);
});

test("local intent: clocks, meal words and Chinese numbers", () => {
  for (const [line, minutes] of [["下午两点", 840], ["中午1点", 780], ["中午12点", 720], ["晚上七点十五分", 1155], ["明天二十点四十分", 1240], ["明天7:05pm", 1145], ["12am", 0], ["12pm", 720], ["明天9am", 540], ["今晚", 1110], ["明天早午餐", 660], ["晚上七点一个人吃", 1140]] as const) {
    assert.equal(readLine(line, NOW).minutes, minutes, line);
  }
  for (const line of ["brunch", "早餐", "早茶", "25:00", "13:99"]) assert.equal(readLine(line, NOW).minutes, undefined, line);
});

test("local intent: late at night, and after midnight", () => {
  const when = (line: string, h: number, m = 0) => {
    const { day, minutes } = readLine(line, vancouverMs({ y: 2026, m: 12, d: 22 }, h * 60 + m));
    return minutes === undefined ? day : `${day} ${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
  };
  // Asked in the afternoon it's tonight's; late in the evening it's now.
  assert.equal(when("列治文 宵夜", 14), "0 22:30");
  assert.equal(when("列治文 宵夜", 22), undefined);
  assert.equal(when("宵夜", 0, 20), undefined);
  assert.equal(when("周六宵夜", 14), "4 22:30");
  assert.equal(when("今晚宵夜 烧烤", 14), "0 22:30", "not at dinner");
  // One in the morning is that night's, whatever day the calendar says.
  assert.equal(when("凌晨一点还开门的", 14), "1 1:00");
  assert.equal(when("凌晨一点还开门的", 22), "1 1:00");
  assert.equal(when("凌晨一点还开门的", 0, 20), "0 1:00");
  assert.equal(when("今晚一点 烧烤", 21), "1 1:00");
  assert.equal(when("周六晚上一点", 14), "5 1:00", "Saturday night's one o'clock is on Sunday");
  assert.equal(when("周六凌晨一点", 14), "4 1:00");
  assert.equal(when("晚上12点", 14), "1 0:00");
  assert.equal(when("friday 12am", 14), "4 0:00", "Friday night's midnight");
  assert.equal(when("friday 1am", 14), "3 1:00");
  assert.equal(when("半夜还开着的", 14), "1 0:00");
  assert.equal(when("跨年夜 十二点", 14), "10 0:00", "New Year's Eve at midnight");
});

test("local intent: distance is explicit or nearby without an area", () => {
  for (const [line, range] of [["步行两分钟", "walk5"], ["走路三十分钟", "walk30"], ["驾车二十分钟", "drive15"], ["drive 23 min", "drive25"], ["drive 100 min", "drive40"], ["远点也行", "any"], ["UBC walk 18 min", "walk20"]] as const) {
    assert.equal(readLine(line, NOW).range, range, line);
  }
  assert.equal(readLine("nearby Richmond", NOW).range, undefined);
  // 附近 is around the phone, unless an area was named: then it's that area.
  assert.deepEqual(readLine("near me", NOW), { near: true });
  assert.deepEqual(readLine("nearby Richmond", NOW), { hood: "Richmond" });
  assert.deepEqual(readLine("Metrotown 附近的火锅", NOW), { hood: "Burnaby Metrotown", likes: ["hotpot"], words: "火锅" });
});

test("local intent: empty, long and unrelated input stays clean", () => {
  for (const line of ["", " ", "嗯".repeat(300), "火锅".repeat(150), ...fixtures.map((f) => f.text)]) {
    const got = readLine(line, NOW);
    assert.deepEqual(cleanIntent(got), got);
  }
  assert.deepEqual(readLine("", NOW), {});
});

// Review fixes (2026-12-12): words that look like a time, an area or a distance but aren't.
test("local intent: 一点 is 'a bit' unless a day or part of the day comes first", () => {
  for (const line of ["近一点的火锅", "想吃一点点辣的", "便宜一点"]) assert.equal(readLine(line, NOW).minutes, undefined, line);
  assert.equal(readLine("明天一点吃饭", NOW).minutes, 13 * 60);
  assert.equal(readLine("中午一点", NOW).minutes, 13 * 60);
  assert.equal(readLine("明天一点半吃饭", NOW).minutes, 13 * 60 + 30);
});

test("local intent: a bare 1 to 9 o'clock meal is afternoon or evening, unless it's a morning meal", () => {
  assert.equal(readLine("七点吃饭", NOW).minutes, 19 * 60);
  assert.equal(readLine("9点吃早茶", NOW).minutes, 9 * 60);
  assert.equal(readLine("10点", NOW).minutes, 10 * 60);
});

test("local intent: halves of area names and 不限 about other things are not choices", () => {
  for (const line of ["main course", "city centre brunch", "St. Patrick's day dinner"]) assert.equal(readLine(line, NOW).hood, undefined, line);
  assert.equal(readLine("Burnaby", NOW).hood, "Burnaby", "the whole city, not one mall in it");
  assert.equal(readLine("metrotown, burnaby", NOW).hood, "Burnaby Metrotown", "one inside the other: the smaller");
  assert.equal(readLine("downtown vancouver", NOW).hood, "Downtown");
  assert.equal(readLine("downtown new west", NOW).hood, "New Westminster");
  assert.equal(readLine("north vancouver", NOW).hood, "North Vancouver");
  assert.equal(readLine("near commercial dr", NOW).hood, "Commercial Dr");
  assert.equal(readLine("预算不限吃海鲜", NOW).range, undefined);
  assert.deepEqual(readLine("想吃面包", NOW), { likes: ["cafe"], words: "面包" }, "面包 isn't 面");
  assert.deepEqual(readLine("上面的规则", NOW), {});
});

test("local intent: words that go to Google are only the food, never who or where (privacy.html says so)", () => {
  for (const line of ["跟小明和佳佳去吃酸菜鱼", "周五晚上七点去 Richmond 吃酸菜鱼 8个人", "带我妈吃酸菜鱼吧", "酸菜鱼"]) assert.equal(readLine(line, NOW).words, "酸菜鱼", line);
  for (const line of ["604-555-1234", "steve@example.com 吃饭", "去我家吃饭 1234 Main St", "帮我看看明天会不会下雨", "how are you", "今晚吃饭吗"]) assert.equal(readLine(line, NOW).words, undefined, line);
  assert.equal(cleanWords("https://example.com"), undefined);
  assert.equal(cleanWords("6045551234 pho"), undefined);
  assert.equal(cleanWords("x".repeat(31)), undefined);
  assert.equal(cleanWords("  bubble\n tea "), "bubble tea");
});

test("local intent: distance in either order, by the hour, and the weekend", () => {
  for (const [line, range] of [["10分钟走路吃面", "walk10"], ["车程15分钟吃火锅", "drive15"], ["走路半个小时", "walk30"], ["开车半小时", "drive25"], ["开车1小时", "drive40"]] as const) {
    assert.equal(readLine(line, NOW).range, range, line);
  }
  assert.equal(readLine("这周末去UBC", NOW).day, 0);
  assert.equal(readLine("周末", vancouverMs({ y: 2026, m: 12, d: 9 }, 9 * 60)).day, 3); // Wednesday → Saturday
  assert.equal(readLine("下周末", NOW).day, 7);
});

test("a cuisine's name, or a dish: only a dish's answer from Google says more of a place than its cuisine does (2026-12-23)", () => {
  for (const w of ["中餐", "川菜", "粵菜", "火锅", "日料", "韩餐", "日本料理", "上海菜", "Chinese food", "sushi", "Korean BBQ", "italian restaurant"]) assert.ok(isCuisineName(w), w);
  for (const w of ["酸菜鱼", "小龙虾", "小笼包", "烤鸭", "自助烤肉", "海底捞", "bubble tea", "din tai fung"]) assert.ok(!isCuisineName(w), w);
});
