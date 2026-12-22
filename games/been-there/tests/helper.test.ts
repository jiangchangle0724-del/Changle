// What a player is helped with (engine/helper.ts): raising the money for a debt, and where to build next.
// Played on states out of real games between computer teams, and on a few made by hand.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as E from "../src/engine";

const ids = Object.keys(E.STYLES) as E.StyleId[];

/** Games between four computer teams, looked at each time a team has something to decide about its money. */
function* states(games: number): Generator<[E.GameState, number]> {
  for (let seed = 1; seed <= games; seed++) {
    const s = E.newGame(E.defaultConfig(4), ["甲", "乙", "丙", "丁"], seed);
    const brains = [0, 1, 2, 3].map((i) => E.newBrain(E.STYLES[ids[(seed + i) % ids.length]], seed * 10 + i));
    const seen: [E.GameState, number][] = [];
    E.runBots(s, brains, (at, p, k) => {
      if ((k === "end" || k === "debt") && at.turns % 7 === 0) seen.push([JSON.parse(JSON.stringify(at)), p]);
    });
    yield* seen;
  }
}

test("a debt: the plan covers it with nothing done for nothing, in steps the rules allow; or everything goes and it still isn't enough", () => {
  let enough = 0;
  let short = 0;
  for (const [s, p] of states(30)) {
    for (const need of [s.ps[p].cash + 30, s.ps[p].cash + 240, s.ps[p].cash + 900]) {
      const before = JSON.stringify(s);
      const plan = E.raisePlan(s, p, need);
      assert.equal(JSON.stringify(s), before, "only looked at");
      // done for real, step by step
      const real: E.GameState = JSON.parse(before);
      for (const [i, op] of plan.ops.entries()) {
        assert.ok(real.ps[p].cash < need, `step ${i} was needed`);
        assert.ok(op.k === "sell" ? E.sell(real, p, op.at) : E.mortgage(real, p, op.at), `step ${i} is allowed`);
      }
      assert.equal(real.ps[p].cash, plan.cash);
      assert.equal(plan.enough, plan.cash >= need);
      if (plan.enough) enough++;
      else {
        short++;
        assert.ok(real.deeds.every((_, at) => !E.canSell(real, p, at) && !E.canMortgage(real, p, at)), "nothing left to raise it with");
      }
    }
  }
  assert.ok(enough > 200 && short > 20, `both kinds were seen (${enough}, ${short})`);
});

/** A state with these deeds owned by team 0: [space, buildings, mortgaged]. */
function owning(cash: number, deeds: [number, number, boolean?][]): E.GameState {
  const s = E.newGame(E.defaultConfig(3), ["甲", "乙", "丙"], 3, { events: true });
  s.ps[0].cash = cash;
  for (const [at, houses, mort] of deeds) Object.assign(s.deeds[at]!, { owner: 0, houses, mort: !!mort });
  return s;
}
const at = (id: string) => E.BOARD.findIndex((x) => "id" in x && x.id === id);

test("what goes first: a loose city that covers it, the smallest such; buildings only after; a full set's deeds last", () => {
  const [cairo, capetown, tokyo, rio] = [at("cairo"), at("capetown"), at("tokyo"), at("rio")];
  const s = owning(10, [[cairo, 2], [capetown, 2], [tokyo, 0], [rio, 0]]);
  const half = (x: number) => E.priceOf(s, x) / 2;
  assert.deepEqual(E.raisePlan(s, 0, 10 + half(rio)).ops, [{ k: "mortgage", at: rio }], "the smallest that's enough");
  assert.deepEqual(E.raisePlan(s, 0, 10 + half(rio) + 1).ops, [{ k: "mortgage", at: tokyo }]);
  const more = E.raisePlan(s, 0, 10 + half(rio) + half(tokyo) + 1).ops;
  assert.deepEqual(more.slice(0, 2).map((x) => x.at).sort(), [rio, tokyo].sort());
  assert.equal(more[2].k, "sell", "then a building");
  const all = E.raisePlan(s, 0, 99_999);
  assert.equal(all.enough, false);
  assert.deepEqual(all.ops.slice(-2).map((x) => x.k), ["mortgage", "mortgage"], "the set's own deeds at the very end");
  assert.equal(all.ops.filter((x) => x.k === "sell").length, 4);
});

test("a debt paid with 帮我凑钱: raised, paid, and told step by step; refused when it can't be enough", () => {
  const s = owning(20, [[at("tokyo"), 0], [at("rio"), 0]]);
  s.turn = 0;
  s.pending = { k: "debt", who: 0, amount: 100, to: 1 };
  const had = s.ps[1].cash;
  assert.equal(E.act(s, 0, { pay: true }), false, "not enough as it is");
  assert.equal(E.act(s, 0, { raise: true }), true);
  assert.equal(s.ps[1].cash, had + 100, "the other team has its money");
  assert.ok(s.ps[0].cash >= 0);
  const kinds = s.events!.map((e) => e.t);
  assert.ok(kinds.indexOf("manage") >= 0 && kinds.indexOf("manage") < kinds.indexOf("pay"), "what was mortgaged is told, then the payment");
  const broke = owning(20, [[at("cairo"), 0]]);
  broke.turn = 0;
  broke.pending = { k: "debt", who: 0, amount: 500, to: 1 };
  const before = JSON.stringify(broke);
  assert.equal(E.act(broke, 0, { raise: true }), false);
  assert.equal(JSON.stringify(broke), before, "nothing sold for nothing");
});

test("building a set, one button: always where the rules let it, evenly, until every city has its hotel; and why not when it can't", () => {
  const cities = E.GROUP_SPACES[E.groupAt(at("tokyo"))!];
  const group = E.groupAt(at("tokyo"))!;
  const s = owning(99_999, cities.map((x) => [x, 0] as [number, number]));
  for (let n = 0; n < cities.length * 5; n++) {
    const next = E.nextBuild(s, 0, group);
    assert.notEqual(next, null, `building ${n}`);
    assert.ok(E.build(s, 0, next!));
    const has = cities.map((x) => s.deeds[x]!.houses);
    assert.ok(Math.max(...has) - Math.min(...has) <= 1, "evenly");
  }
  assert.equal(E.nextBuild(s, 0, group), null);
  assert.deepEqual(E.whyNoBuild(s, 0, group), { why: "full" });
  const poor = owning(5, cities.map((x) => [x, 0] as [number, number]));
  assert.deepEqual(E.whyNoBuild(poor, 0, group), { why: "cash", short: E.buildCost(poor, cities[0]) - 5 });
  const mort = owning(5000, cities.map((x, i) => [x, 0, i === 0] as [number, number, boolean]));
  assert.deepEqual(E.whyNoBuild(mort, 0, group), { why: "mort" });
  assert.equal(E.whyNoBuild(owning(5000, [[cities[0], 0]]), 0, group), null, "not a set yet: nothing to explain");
});
