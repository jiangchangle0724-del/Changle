import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CUISINES, MENU, NEIGHBOURHOODS, cleanIntent, intentAt, readLine, vancouverMs, type Intent } from "../src/engine";

const NOW = vancouverMs({ y: 2026, m: 12, d: 12 }, 9 * 60);
type Fixture = { text: string; expect: Record<keyof Intent, unknown>; local?: boolean };
const fixtures: Fixture[] = readFileSync(new URL("./fixtures/intent-lines.jsonl", import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line));

for (const fixture of fixtures.filter((f) => f.local !== false)) {
  test(`local intent: ${fixture.text}`, () => {
    const got = readLine(fixture.text, NOW);
    const expected = cleanIntent(fixture.expect);
    for (const field of ["occasion", "hood", "range"] as const) assert.equal(got[field], expected[field], field);
    assert.deepEqual(new Set(got.likes), new Set(expected.likes));
    assert.equal(intentAt(got, NOW), intentAt(expected, NOW));
    assert.deepEqual(cleanIntent(got), got);
  });
}

test("local intent: all menu names and neighbourhoods are read from the engine", () => {
  for (const c of MENU) {
    for (const name of [CUISINES[c].zh, CUISINES[c].en]) assert.ok(readLine(name, NOW).likes?.includes(c), name);
  }
  for (const n of NEIGHBOURHOODS) {
    for (const name of [n.zh, n.en]) assert.equal(readLine(name, NOW).hood, n.en, name);
  }
});

test("local intent: aliases use whole English words and longer overlapping names", () => {
  assert.deepEqual(readLine("KOREAN BBQ 兰州拉面 意面 饺子 烧烤", NOW).likes, ["kbbq", "noodles", "italian", "northern", "chinese_bbq"]);
  assert.deepEqual(readLine("phone update salmon overdrive 18 min", NOW), {});
  assert.deepEqual(readLine("korean bbq and korean, ramen and 兰州拉面", NOW).likes, ["kbbq", "korean", "ramen", "noodles"]);
});

test("local intent: Vancouver weekdays, ambiguity and the planning week", () => {
  for (const [line, day] of [["周六", 0], ["星期日", 1], ["礼拜五", 6], ["这周三", 4], ["本周一", 2], ["下周三", 4], ["下周五", 6], ["MONDAY", 2], ["sun", 1]] as const) {
    assert.equal(readLine(line, NOW).day, day, line);
  }
  assert.deepEqual(readLine("今天明天中午都行", NOW), {});
  assert.deepEqual(readLine("下周六晚上7点", NOW), {});
  assert.equal(readLine("今晚明天", NOW).day, undefined);
  assert.equal(readLine("今天晚上今天吃", NOW).day, 0);
  // UTC is already Sunday, but Vancouver is still Saturday.
  assert.equal(readLine("周日", Date.parse("2026-12-13T02:00:00Z")).day, 1);
  assert.equal(readLine("下周三", vancouverMs({ y: 2026, m: 12, d: 13 }, 9 * 60)).day, 3);
});

test("local intent: clocks, meal words and Chinese numbers", () => {
  for (const [line, minutes] of [["下午两点", 840], ["中午1点", 780], ["中午12点", 720], ["晚上七点十五分", 1155], ["明天二十点四十分", 1240], ["明天7:05pm", 1145], ["12am", 0], ["12pm", 720], ["明天9am", 540], ["今晚", 1110], ["明天早午餐", 660], ["晚上七点一个人吃", 1140]] as const) {
    assert.equal(readLine(line, NOW).minutes, minutes, line);
  }
  for (const line of ["brunch", "早餐", "早茶", "半夜", "宵夜", "late night", "25:00", "13:99"]) assert.equal(readLine(line, NOW).minutes, undefined, line);
});

test("local intent: distance is explicit or nearby without an area", () => {
  for (const [line, range] of [["步行两分钟", "walk5"], ["走路三十分钟", "walk30"], ["驾车二十分钟", "drive15"], ["drive 23 min", "drive25"], ["drive 100 min", "drive40"], ["near me", "walk10"], ["远点也行", "any"], ["UBC walk 18 min", "walk20"]] as const) {
    assert.equal(readLine(line, NOW).range, range, line);
  }
  assert.equal(readLine("nearby Richmond", NOW).range, undefined);
});

test("local intent: empty, long and unrelated input stays clean", () => {
  for (const line of ["", " ", "嗯".repeat(300), "火锅".repeat(150), ...fixtures.map((f) => f.text)]) {
    const got = readLine(line, NOW);
    assert.deepEqual(cleanIntent(got), got);
  }
  assert.deepEqual(readLine("", NOW), {});
});
