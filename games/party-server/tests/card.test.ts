import assert from "node:assert/strict";
import test from "node:test";
import { cardText, type CardInput } from "../src/shared/card";

function card(changes: Partial<CardInput> = {}) {
  return cardText({
    zh: false, dance: "Shuffle", difficulty: "Hard", easy: false, name: " Jo ",
    score: 75, bestStreak: 3, gold: 0, golds: 0, awards: [], team: null,
    date: "2026-12-12", ...changes,
  });
}

test("poster destination and dance label", () => {
  assert.equal(card().qr, "https://changle.ca/g/dance-along?from=poster");
  assert.equal(card().dance, "Shuffle · Hard");
  assert.equal(card({ difficulty: "" }).dance, "Shuffle");
});

test("scores are rounded and bounded in both formats", () => {
  assert.equal(card({ score: 60.7 }).score, "Score 61");
  assert.equal(card({ zh: true, score: -3 }).score, "得分 0");
  assert.equal(card({ easy: true, score: 103 }).score, "Moved on 100% of the beats");
  assert.equal(card({ zh: true, easy: true, score: 45.2 }).score, "跟上了 45% 的拍子");
});

test("each star threshold and superstar in both languages", () => {
  const cases = [
    [0, 0, "重在参与，笑得最开心的就是你", "It's the taking part, and you had the most fun"],
    [15, 1, "动起来就是赢", "Moving is winning"],
    [35, 2, "热身完毕，下一首见真章", "Warmed up: the next one's the real thing"],
    [55, 3, "越跳越上头", "Getting hooked"],
    [75, 4, "节奏感拉满，再来一首", "Rhythm on point. One more?"],
    [90, 5, "这一首，你就是领舞", "On this one, you led the floor"],
    [95, 5, "舞王本王，全场为你尖叫", "Dance royalty: the whole room's cheering"],
  ] as const;
  for (const [score, stars, chinese, english] of cases) {
    for (const zh of [true, false]) {
      const result = card({ score, zh });
      assert.equal(result.stars, stars);
      assert.equal(result.caption, zh ? chinese : english);
      assert.equal(result.superstar, score === 95 ? (zh ? "超级巨星" : "SUPERSTAR") : null);
    }
  }
  assert.equal(card({ score: 94 }).superstar, null);
});

test("up to three highlights in order", () => {
  assert.deepEqual(card().lines, []);
  assert.deepEqual(card({ awards: ["A", "B", "C"], bestStreak: 4, golds: 2 }).lines,
    ["Won: A · B · C", "4 beats in a row on the beat", "Gold moves: 0 of 2"]);
  assert.deepEqual(card({ zh: true, awards: ["最稳"], gold: 1, golds: 2 }).lines,
    ["拿到：最稳", "金色动作 1 / 2"]);
});

test("trim, shorten by code point and supply a name", () => {
  assert.equal(card().name, "Jo");
  assert.equal(card({ name: "12345678901234567890" }).name, "123456789012345…");
  assert.equal(card({ name: "123456789012345😀" }).name, "123456789012345😀");
  assert.equal(card({ name: " " }).name, "Player");
  assert.equal(card({ name: "", zh: true }).name, "玩家");
});

test("team result and optional membership", () => {
  const team = { outcome: "Draw", score: "80 : 80", mine: null };
  assert.equal(card().team, null);
  assert.equal(card().teamMine, null);
  assert.deepEqual(card({ team }).team, team);
  assert.equal(card({ team }).teamMine, null);
  assert.equal(card({ team: { ...team, mine: "Red" } }).teamMine, "I was on Red");
  assert.equal(card({ zh: true, team: { ...team, mine: "蓝队" } }).teamMine, "我在蓝队");
});
