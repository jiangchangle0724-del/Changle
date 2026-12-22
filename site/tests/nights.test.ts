/** 最近的局 as evenings (src/account/me/nights.ts): npx tsx tests/nights.test.ts */
import assert from "node:assert/strict";
import type { HistoryRow } from "../src/account/History";
import { company, howLong, isSeat, nightName, nightsOf } from "../src/account/me/nights";

let n = 0;
const ok = (what: string) => console.log(`ok   ${String(++n).padStart(2)}. ${what}`);
let id = 0;
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m).getTime();
const row = (game: string, when: number, players: string[] = [], more: Partial<HistoryRow> = {}): HistoryRow => ({ id: ++id, game, mode: "single", room: "", players, drinks: 0, minutes: 10, at: when, ...more });

{
  const rows = [row("king", at(20, 21), ["常乐", "小美"]), row("king", at(20, 21, 40), ["常乐", "小美", "Leo"], { drinks: 2 }), row("dice", at(21, 0, 30), ["常乐", "小美", "3号"], { drinks: 1 }), row("tune", at(21, 20), ["1号", "2号", "3号", "4号"])].reverse();
  const [b, a] = nightsOf(rows, "常乐");
  assert.equal(nightsOf(rows).length, 2);
  assert.deepEqual(a.games, [{ id: "king", n: 2 }, { id: "dice", n: 1 }]);
  assert.deepEqual([a.people, a.crowd, a.drinks, a.rows.map((r) => r.game).join()], [["小美", "Leo"], 3, 3, "king,king,dice"]);
  assert.deepEqual([a.from, a.to], [at(20, 20, 50), at(21, 0, 30)]);
  assert.deepEqual([b.people, b.crowd, b.key], [[], 4, rows[0].id]);
  ok("one evening past midnight is one evening, and the next day's is another");
  assert.equal(company(a, "zh"), "小美、Leo");
  assert.equal(company(b, "zh"), "4 个人一起");
  assert.equal(company({ people: ["a", "b", "c", "d", "e", "f"], crowd: 7 }, "en"), "a, b, c, d and 2 more");
  assert.equal(company({ people: [], crowd: 1 }, "zh"), "");
  ok("who was there: names, or how many");
  assert.equal(howLong(a, "zh"), "3 小时 40 分");
  assert.equal(howLong({ from: 0, to: 45 * 60_000 }, "en"), "45 min");
  assert.equal(howLong({ from: 0, to: 60_000 }, "zh"), "");
  ok("how long it went on");
}
{
  const now = at(22, 23);
  const say = (from: number, lang: "zh" | "en" = "zh") => Object.values(nightName({ from }, lang, now)).join("|");
  assert.equal(say(at(22, 20)), "12月22日|今天晚上");
  assert.equal(say(at(22, 1)), "12月21日|昨天晚上");
  assert.equal(say(at(19, 15)), "12月19日|周六下午");
  assert.equal(say(at(21, 20), "en"), "Dec 21|Last night");
  assert.equal(say(at(18, 21), "en"), "Dec 18|Friday evening");
  assert.ok(say(new Date(2025, 10, 3, 21).getTime()).includes("2025"));
  ok("an evening's name, also just after midnight and last year");
}
{
  for (const s of ["1号", "12号", "玩家 3", "Player 1", "player2", "P4", "3"]) assert.ok(isSeat(s), s);
  for (const s of ["小美", "1号技师", "Player One", "Pam", "007 号特工"]) assert.ok(!isSeat(s), s);
  ok("a seat nobody named isn't a person");
  assert.deepEqual(nightsOf([]), []);
  ok("nothing played yet");
}
console.log(`\nall ${n} passed`);
