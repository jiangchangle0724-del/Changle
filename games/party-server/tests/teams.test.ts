import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  dealTeams, joinTeam, leaveTeam, swapTeam, teamSizes, teamScore, type Danced,
} from "../src/server/teams";

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

describe("teams", () => {
  it("alternates in join order and keeps shuffled rooms balanced", () => {
    assert.deepEqual(dealTeams([]), {});
    for (let n = 0; n <= 15; n++) {
      const ids = Object.freeze(Array.from({ length: n }, (_, i) => String(i)));
      const ordered = dealTeams(ids);
      ids.forEach((id, i) => assert.equal(ordered[id], i % 2));
      const rand = seeded(42);
      let calls = 0;
      const shuffled = dealTeams(ids, () => {
        calls++;
        return rand();
      });
      assert.equal(calls, Math.max(0, n - 1));
      assert.deepEqual(shuffled, dealTeams(ids, seeded(42)));
      if (n === 8) assert.notDeepEqual(shuffled, dealTeams(ids, seeded(7)));
      for (const teams of [ordered, shuffled]) {
        assert.deepEqual(Object.keys(teams).sort(), [...ids].sort());
        assert.deepEqual(teamSizes(teams), [Math.ceil(n / 2), Math.floor(n / 2)]);
      }
    }
  });

  it("keeps the first occurrence before dealing or shuffling", () => {
    const ids = ["a", "a", "b", "c", "b"];
    assert.deepEqual(dealTeams(ids), { a: 0, b: 1, c: 0 });
    assert.deepEqual(dealTeams(ids, () => 0), { b: 0, c: 1, a: 0 });
  });

  it("joins the smaller side, favors Red on ties and returns fresh rosters", () => {
    const teams = Object.freeze({ a: 0, b: 1 });
    assert.deepEqual(teamSizes(teams), [1, 1]);
    assert.deepEqual(joinTeam(teams, "c"), { ...teams, c: 0 });
    assert.deepEqual(joinTeam({ a: 0 }, "c"), { a: 0, c: 1 });
    assert.deepEqual(joinTeam({ b: 1 }, "c"), { b: 1, c: 0 });
    assert.deepEqual(leaveTeam(teams, "a"), { b: 1 });
    assert.deepEqual(swapTeam(teams, "b"), { a: 0, b: 0 });
    assert.deepEqual(swapTeam(teams, "a"), { a: 1, b: 1 });
    for (const copy of [joinTeam(teams, "b"), leaveTeam(teams, "x"), swapTeam(teams, "x")]) {
      assert.deepEqual(copy, teams);
      assert.notEqual(copy, teams);
    }
  });
});

function dance(id: string, score: number, hitRate = 1, seenRate = 1): Danced {
  return Object.freeze({ id, score, hitRate, seenRate });
}

describe("teamScore", () => {
  const teams = Object.freeze({ a: 0, b: 1, c: 1, d: 1 });

  it("compares rounded averages even for one against three", () => {
    const danced = Object.freeze([dance("a", 81, 0), dance("b", 70), dance("c", 80), dance("d", 92)]);
    assert.deepEqual(teamScore(danced, teams), {
      scores: [81, 80.7], counted: [1, 3], winner: 0, by: "score",
    });
  });

  it("includes the threshold, skips outsiders and respects a custom minimum", () => {
    const danced = [dance("a", 20, 1, 0.5), dance("b", 90, 1, 0.49), dance("x", 100)];
    assert.deepEqual(teamScore(danced, teams), {
      scores: [20, null], counted: [1, 0], winner: null, by: "none",
    });
    assert.deepEqual(teamScore(danced, teams, 0.49), {
      scores: [20, 90], counted: [1, 1], winner: 1, by: "score",
    });
  });

  it("breaks rounded ties by mean timing to three decimals", () => {
    const blue = [dance("b", 79, 0.4), dance("c", 81, 0.8)];
    assert.deepEqual(teamScore([dance("a", 80.04, 0.5994), ...blue], teams), {
      scores: [80, 80], counted: [1, 2], winner: 1, by: "timing",
    });
    assert.deepEqual(teamScore([dance("a", 80.04, 0.6004), ...blue], teams), {
      scores: [80, 80], counted: [1, 2], winner: null, by: "draw",
    });
  });

  it("clamps before averaging and treats non-finite values as zero", () => {
    assert.deepEqual(teamScore([
      dance("a", Infinity, 2, 2), dance("b", -5, NaN), dance("c", 120), dance("d", 50, 1, Infinity),
    ], teams), { scores: [0, 50], counted: [1, 2], winner: 1, by: "score" });
    assert.deepEqual(teamScore([dance("a", 0, 2), dance("b", NaN), dance("c", 80, 1, -1)], teams), {
      scores: [0, 0], counted: [1, 1], winner: null, by: "draw",
    });
    assert.equal(teamScore([dance("a", 0, -1), dance("b", 0, Infinity)], teams).by, "draw");
  });
});
