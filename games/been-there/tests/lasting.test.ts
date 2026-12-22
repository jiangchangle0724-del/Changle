// What a player reads about the rules that are on just now, and why they paid: the cities' rules that last
// until somebody's next turn, a throw that counts for less, a pair of banned dice (which is no third
// doubles), and what a payment was for.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BOARD, act, configFor, newGame, type GameEvent, type GameState } from "../src/engine";
import type { FeedItem, RoomView } from "../src/room/protocol";
import { setLang } from "../src/client/i18n";
import { doublesKind } from "../src/client/ui/Doubles";
import { feedText } from "../src/client/ui/feedText";
import { rulesOn } from "../src/client/ui/lasting";

(globalThis as { document?: unknown }).document ??= { documentElement: {} };

const NAMES = ["红队", "蓝队", "绿队", "黄队"];
const game = (seed = 3): GameState => {
  const s = newGame(configFor({ n: 4, mode: "target" }), NAMES, seed, { events: true });
  s.turn = 0;
  s.pending = { k: "roll", who: 0, jail: false };
  return s;
};
/** The table as a phone sees it, with these events in its feed. */
const view = (s: GameState, events: GameEvent[]) => {
  const feed = events.map((e, i) => ({ id: i + 1, at: 0, t: "game", e })) as FeedItem[];
  const teams = NAMES.map((name, i) => ({ id: `t${i}`, name, color: i }));
  return { you: { seats: [0] }, teams, feed, game: { s, seats: teams.map((x) => x.id) } } as unknown as RoomView;
};
const lines = (s: GameState, events = s.events!) => {
  const v = view(s, events);
  return v.feed.map((f) => feedText(v, f)).filter((x): x is string => x !== null);
};
const at = (k: string, id?: string) => BOARD.findIndex((sp) => sp.k === k && (id === undefined || ("id" in sp && sp.id === id)));

test("the cities' rules that last are listed while they do, with what they do and whose turn ends them", () => {
  setLang("zh");
  const s = game();
  assert.deepEqual(rulesOn(s), []);
  s.fx.ban = { lo: 5, hi: 6, by: 1 };
  s.fx.typhoon = 2;
  s.fx.sales = 0;
  assert.deepEqual(
    rulesOn(s).map((r) => [r.city.id, r.by, r.does]),
    [
      ["mexicocity", 1, "5、6 不算步数"],
      ["hongkong", 2, "全场免租"],
      ["paris", 0, "盖房半价"],
    ],
  );
  setLang("en");
  assert.equal(rulesOn(s)[0].does, "5s and 6s don't count");
});

test("a banned die takes its number off the throw, and the line says how far it went", () => {
  setLang("zh");
  const s = game();
  s.fx.ban = { lo: 5, hi: 6, by: 1 };
  s.forced = [5, 2];
  s.events!.length = 0;
  assert.ok(act(s, 0, {}));
  assert.equal(lines(s)[0], "红队掷出 5 + 2，只走 2 步");
  // (an ordinary throw says only what it was)
  const plain = game();
  plain.forced = [5, 2];
  plain.events!.length = 0;
  act(plain, 0, {});
  assert.equal(lines(plain)[0], "红队掷出 5 + 2");
});

test("a pair of banned dice goes nowhere and throws again: that's no third doubles", () => {
  setLang("zh");
  const s = game();
  s.fx.ban = { lo: 5, hi: 6, by: 1 };
  s.forced = [5, 5];
  s.events!.length = 0;
  act(s, 0, {});
  const roll = s.events!.find((e) => e.t === "roll") as Extract<GameEvent, { t: "roll" }>;
  assert.equal(roll.steps, 0);
  assert.equal(doublesKind(roll), "again");
  assert.equal(lines(s)[0], "红队掷出 5 + 5，只走 0 步");
  assert.equal(s.ps[0].jail, false);

  // the third in a row is, and it says so
  const t = game();
  t.ps[0].dbl = 2;
  t.forced = [4, 4];
  t.events!.length = 0;
  act(t, 0, {});
  const third = t.events!.find((e) => e.t === "roll") as Extract<GameEvent, { t: "roll" }>;
  assert.equal(doublesKind(third), "speeding");
  assert.equal(lines(t)[0], "红队连掷三次双数，被送去入境审查");
  assert.equal(t.ps[0].jail, true);
});

test("a payment says what it was for: a tax, a card, Immigration's fee, a city's rule", () => {
  setLang("zh");
  const s = game();
  const tax = at("tax", "departure");
  assert.deepEqual(lines(s, [{ t: "roll", p: 0, dice: [1, 3], steps: 4 }, { t: "land", p: 0, at: tax }, { t: "pay", p: 0, amount: 200, to: -1 }]).at(-1), "红队付了 $200：离境税");
  const journey = at("journey");
  assert.equal(
    lines(s, [{ t: "land", p: 1, at: journey }, { t: "card", p: 1, deck: "journey", id: "luggage" }, { t: "pay", p: 1, amount: 50, to: -1 }]).at(-1),
    "蓝队付了 $50：行李寄错城市",
  );
  // (out of Immigration, onto a tax: the fee first, then the tax, each with its own name)
  const out = lines(s, [
    { t: "roll", p: 0, dice: [1, 3], steps: 4, jail: true },
    { t: "land", p: 0, at: tax },
    { t: "pay", p: 0, amount: 50, to: -1 },
    { t: "pay", p: 0, amount: 200, to: -1 },
  ]);
  assert.deepEqual(out.slice(-2), ["红队付了 $50：入境审查", "红队付了 $200：离境税"]);
  const rule = lines(s, [{ t: "land", p: 0, at: at("city", "capetown") }, { t: "rule", p: 0, city: "capetown", users: [0, 1, 2], dayZero: true }, { t: "pay", p: 3, amount: 50, to: -1 }]);
  assert.match(rule.at(-1)!, /^黄队付了 \$50：/);
  // (a debt, once there was money for it)
  assert.equal(lines(s, [{ t: "debt", p: 0, to: 2, amount: 220 }, { t: "manage", p: 0, k: "sell", at: 1 }, { t: "pay", p: 0, to: 2, amount: 220 }]).at(-1), "红队付清了欠绿队的 $220");
  // (nothing before it says why: it says only who paid whom)
  assert.equal(lines(s, [{ t: "turn", p: 0 }, { t: "pay", p: 0, amount: 30, to: 2 }]).at(-1), "红队付给绿队 $30");
});

test("a card that asked for a choice says what came of it", () => {
  setLang("zh");
  const s = game();
  const one = (e: Record<string, unknown>) => lines(s, [{ t: "rule", p: 0, city: "", ...e } as GameEvent])[0];
  assert.equal(one({ card: "classmate", player: 2 }), "红队碰到老同学绿队，各领 $50");
  assert.equal(one({ card: "review", at: at("city", "cairo") }), "五星好评：红队在开罗免费加了一栋");
  assert.equal(one({ card: "typhoon", at: at("city", "rio") }), "台风过境：红队在里约热内卢少了一栋");
  assert.equal(one({ card: "cash", at: at("city", "rio") }), "急需现金：红队卖掉了里约热内卢的一栋");
  assert.equal(one({ card: "koi", rent: 260 }), "锦鲤附体：红队免付 $260 租金");
});
