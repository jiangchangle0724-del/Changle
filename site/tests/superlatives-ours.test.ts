/** 最佳称号 · AI 写你们的奖: what leaves the phone, and the order the titles come in. npx tsx tests/superlatives-ours.test.ts */
import assert from "node:assert/strict";
import { dealOut, HABITS, lettered, LIKE } from "../src/party/superlatives/oursLines";
import { twoLines } from "../src/party/superlatives/poster";
import { partsOf } from "../src/party/superlatives/words";
import { AWARDS_AI, BREAK } from "../src/shared/awardsAi";

const p = (id: string, name: string, line = "") => ({ id, name, line });
{
  const { sent, ids } = lettered([p("1", "Mia", "老说要请 Jay 吃饭，和jay借钱"), p("2", "阿强", " "), p("3", "Jay", "Mia is late, Miami too; 阿强 knows"), p("4", "小明", "小明明说小明和阿强一样"), p("5", "小明明")]);
  assert.deepEqual(sent, [
    { who: "A", line: "老说要请 B 吃饭，和B借钱" },
    { who: "B", line: "A is late, Miami too; 朋友 knows" },
    { who: "C", line: "朋友说C和朋友一样" },
  ]);
  assert.deepEqual(ids, { A: "1", B: "3", C: "4" });
  const words = JSON.stringify(sent);
  for (const name of ["Mia\"", "Jay", "阿强", "小明"]) assert.ok(!words.includes(name), `${name} stays on the phone`);
}
{
  // a name that is one letter, or has signs in it; English lines get an English friend; nothing over the length
  const { sent } = lettered([p("1", "J", "J.R. says hi to (Bo)"), p("2", "J.R.", "x".repeat(60)), p("3", "(Bo)")]);
  assert.deepEqual(sent.map((s) => s.line), ["B says hi to a friend", "x".repeat(AWARDS_AI.line)]);
}
console.log("ok   Names never leave the phone, inside a line either.");

const titles = ["A", "A", "B", "", "C", "B", "A"].map((who, i) => ({ who, zh: `第${i}个`, en: `Number ${i}` }));
const starts = new Set<string>();
for (let i = 0; i < 200; i++) {
  const made = dealOut(titles, { A: "1", B: "3", C: "4" });
  assert.equal(made.length, 7);
  assert.deepEqual(made.slice(0, 3).map((m) => m.about).sort(), ["1", "3", "4"], "one about each of them first");
  assert.equal(made.filter((m) => m.about === null).length, 1);
  starts.add(made[0].about!);
}
assert.equal(starts.size, 3, "and nobody can tell whose turn it is");
console.log("ok   One about each person first, in no order anybody could guess.");

for (const h of [...HABITS, ...LIKE]) for (const l of [h.zh, h.en]) assert.ok(Array.from(l).length <= AWARDS_AI.line, l);
assert.ok(HABITS.filter((h) => !h.grown).every((h) => !/酒|喝|恋|sip|love|drink/.test(h.zh + h.en)), "what a family table is offered");
console.log("ok   What can be tapped fits, and a family table is offered nothing about drinking or love.");

// where a title nobody has checked breaks: where it says so itself, or else never inside a word the dictionary stops in the middle of
assert.deepEqual(partsOf(`再见专业户，${BREAK}一小时起`), ["再见专业户，", "一小时起"].flatMap((h) => (h.length > 5 ? partsOf(h)! : [h])));
assert.equal(partsOf(`再见专业户，${BREAK}一小时起`)!.join(""), "再见专业户，一小时起", "and nothing of the mark is left");
for (const [title, word] of [["再见专业户，一小时起", "专业户，"], ["手机壳收藏家", "手机壳"], ["麦克风临时监护人", "麦克风"], ["六十秒语音连载作家", "六十秒"], ["办公室最后关灯的人", "办公室"], ["冰箱门常客", "冰箱门"], ["副驾驶点歌权持有者", "点歌权"], ["方向盘哲学家", "方向盘"], ["点单前要开会", "点单前"], ["结账时在洗手间", "结账时"], ["晚安说了三遍还在线", "还在线"]])
  assert.ok(partsOf(title)!.some((p) => p.endsWith(word) || p === word), `${title}: ${partsOf(title)!.join(" | ")}`);
assert.deepEqual(partsOf("年度戏精奖"), ["年度", "戏精奖"], "the game's own are cut as they always were");
const wide = (s: string) => Array.from(s).length;
assert.deepEqual(twoLines(`麻将桌上的${BREAK}慈善家`, 6, wide), ["麻将桌上的", "慈善家"]);
assert.deepEqual(twoLines(`麻将桌上的${BREAK}慈善家`, 20, wide), ["麻将桌上的慈善家"], "on one line in the photograph, without the mark");
console.log("ok   A title breaks where whoever wrote it said, or at least never inside a word.");
